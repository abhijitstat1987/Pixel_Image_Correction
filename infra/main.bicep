// Pixel | Image Correction Platform — Azure Infrastructure
// Deploys: Storage, Container Registry, Container Apps, Static Web App,
//          PostgreSQL, Redis, Service Bus, AI Search, Key Vault

@description('Environment: dev | staging | prod')
param environment string = 'prod'

@description('Azure region for all resources')
param location string = resourceGroup().location

@description('Short app name used in resource naming (lowercase, no spaces)')
param appName string = 'pixel'

@description('Your public container image tag to deploy')
param backendImageTag string = 'latest'

@description('PostgreSQL administrator password')
@secure()
param postgresAdminPassword string

// ── Naming ────────────────────────────────────────────────────────────────────
var prefix = '${appName}-${environment}'
var acrName = replace('${appName}${environment}acr', '-', '')
var storageName = replace('${appName}${environment}stor', '-', '')

// ── Key Vault ─────────────────────────────────────────────────────────────────
resource keyVault 'Microsoft.KeyVault/vaults@2023-07-01' = {
  name: '${prefix}-kv'
  location: location
  properties: {
    sku: { family: 'A', name: 'standard' }
    tenantId: subscription().tenantId
    enableRbacAuthorization: true
    enableSoftDelete: true
    softDeleteRetentionInDays: 7
  }
}

// ── Azure Container Registry ──────────────────────────────────────────────────
resource acr 'Microsoft.ContainerRegistry/registries@2023-07-01' = {
  name: acrName
  location: location
  sku: { name: 'Basic' }
  properties: { adminUserEnabled: true }
}

// ── Storage Account ───────────────────────────────────────────────────────────
resource storage 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: storageName
  location: location
  sku: { name: 'Standard_LRS' }
  kind: 'StorageV2'
  properties: {
    minimumTlsVersion: 'TLS1_2'
    allowBlobPublicAccess: false
    supportsHttpsTrafficOnly: true
  }
}

resource blobService 'Microsoft.Storage/storageAccounts/blobServices@2023-05-01' = {
  parent: storage
  name: 'default'
}

resource containerRaw 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = {
  parent: blobService
  name: 'raw-images'
  properties: { publicAccess: 'None' }
}

resource containerProcessed 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = {
  parent: blobService
  name: 'processed-images'
  properties: { publicAccess: 'None' }
}

resource containerMaster 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = {
  parent: blobService
  name: 'master-images'
  properties: { publicAccess: 'None' }
}

// ── PostgreSQL Flexible Server ────────────────────────────────────────────────
resource postgres 'Microsoft.DBforPostgreSQL/flexibleServers@2023-06-01-preview' = {
  name: '${prefix}-postgres'
  location: location
  sku: { name: 'Standard_B1ms', tier: 'Burstable' }
  properties: {
    version: '16'
    administratorLogin: 'pixeladmin'
    administratorLoginPassword: postgresAdminPassword
    storage: { storageSizeGB: 32 }
    backup: { backupRetentionDays: 7, geoRedundantBackup: 'Disabled' }
    highAvailability: { mode: 'Disabled' }
  }
}

resource pixelDb 'Microsoft.DBforPostgreSQL/flexibleServers/databases@2023-06-01-preview' = {
  parent: postgres
  name: 'pixel_db'
}

// ── Redis Cache ───────────────────────────────────────────────────────────────
resource redis 'Microsoft.Cache/redis@2023-08-01' = {
  name: '${prefix}-redis'
  location: location
  properties: {
    sku: { name: 'Basic', family: 'C', capacity: 0 }
    enableNonSslPort: false
    minimumTlsVersion: '1.2'
  }
}

// ── Service Bus ───────────────────────────────────────────────────────────────
resource serviceBus 'Microsoft.ServiceBus/namespaces@2022-10-01-preview' = {
  name: '${prefix}-bus'
  location: location
  sku: { name: 'Standard' }
}

resource processingQueue 'Microsoft.ServiceBus/namespaces/queues@2022-10-01-preview' = {
  parent: serviceBus
  name: 'image-processing-queue'
  properties: {
    lockDuration: 'PT5M'
    maxDeliveryCount: 3
    enablePartitioning: false
  }
}

// ── Azure AI Search ───────────────────────────────────────────────────────────
resource aiSearch 'Microsoft.Search/searchServices@2023-11-01' = {
  name: '${prefix}-search'
  location: location
  sku: { name: 'free' }
  properties: {
    replicaCount: 1
    partitionCount: 1
    hostingMode: 'default'
  }
}

// ── Container Apps Environment ────────────────────────────────────────────────
resource logAnalytics 'Microsoft.OperationalInsights/workspaces@2022-10-01' = {
  name: '${prefix}-logs'
  location: location
  properties: {
    sku: { name: 'PerGB2018' }
    retentionInDays: 30
  }
}

resource caEnvironment 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: '${prefix}-cae'
  location: location
  properties: {
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: logAnalytics.properties.customerId
        sharedKey: logAnalytics.listKeys().primarySharedKey
      }
    }
  }
}

// ── Azure AI Foundry Module (deployed before Container App so outputs are available) ──
module foundry 'foundry.bicep' = {
  name: 'foundry-deployment'
  params: {
    environment: environment
    location: location
    appName: appName
    storageAccountId: storage.id
    keyVaultId: keyVault.id
  }
}

// ── Backend Container App (FastAPI) ───────────────────────────────────────────
resource backendApp 'Microsoft.App/containerApps@2024-03-01' = {
  name: '${prefix}-api'
  location: location
  properties: {
    managedEnvironmentId: caEnvironment.id
    configuration: {
      ingress: {
        external: true
        targetPort: 8000
        transport: 'http'
        corsPolicy: {
          allowedOrigins: ['*']
          allowedMethods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS']
          allowedHeaders: ['*']
        }
      }
      registries: [
        {
          server: acr.properties.loginServer
          username: acr.listCredentials().username
          passwordSecretRef: 'acr-password'
        }
      ]
      secrets: [
        {
          name: 'acr-password'
          value: acr.listCredentials().passwords[0].value
        }
        {
          name: 'storage-key'
          value: storage.listKeys().keys[0].value
        }
        {
          name: 'redis-key'
          value: redis.listKeys().primaryKey
        }
        {
          name: 'ai-services-key'
          value: foundry.outputs.aiServicesKey
        }
        {
          name: 'llama-key'
          value: foundry.outputs.llamaEndpointKey
        }
        {
          name: 'mistral-key'
          value: foundry.outputs.mistralEndpointKey
        }
        {
          name: 'florence2-key'
          value: foundry.outputs.florence2EndpointKey
        }
        {
          name: 'sam2-key'
          value: foundry.outputs.sam2EndpointKey
        }
      ]
    }
    template: {
      containers: [
        {
          name: 'pixel-api'
          image: '${acr.properties.loginServer}/pixel-api:${backendImageTag}'
          resources: { cpu: json('0.5'), memory: '1Gi' }
          env: [
            { name: 'APP_ENV', value: environment }
            { name: 'AZURE_STORAGE_ACCOUNT_NAME', value: storageName }
            { name: 'DATABASE_URL', value: 'postgresql+asyncpg://pixeladmin:${postgresAdminPassword}@${postgres.properties.fullyQualifiedDomainName}:5432/pixel_db?ssl=require' }
            { name: 'REDIS_URL', secretRef: 'redis-key' }
            { name: 'AZURE_SEARCH_ENDPOINT', value: 'https://${aiSearch.name}.search.windows.net' }
            { name: 'AZURE_SERVICEBUS_CONNECTION', value: listKeys('${serviceBus.id}/AuthorizationRules/RootManageSharedAccessKey', serviceBus.apiVersion).primaryConnectionString }
            { name: 'AZURE_FOUNDRY_PROJECT_ENDPOINT', value: foundry.outputs.foundryProjectEndpoint }
            { name: 'AZURE_FOUNDRY_CONNECTION_STRING', value: foundry.outputs.foundryProjectConnectionString }
            { name: 'AZURE_AI_SERVICES_ENDPOINT', value: foundry.outputs.aiServicesEndpoint }
            { name: 'AZURE_OPENAI_ENDPOINT', value: foundry.outputs.aiServicesEndpoint }
            { name: 'AZURE_OPENAI_GPT4O_DEPLOYMENT', value: foundry.outputs.gpt4oDeploymentName }
            { name: 'AZURE_OPENAI_GPT4O_MINI_DEPLOYMENT', value: foundry.outputs.gpt4oMiniDeploymentName }
            { name: 'LLAMA_ENDPOINT_URL', value: foundry.outputs.llamaEndpointUrl }
            { name: 'MISTRAL_ENDPOINT_URL', value: foundry.outputs.mistralEndpointUrl }
            { name: 'FLORENCE2_ENDPOINT_URL', value: foundry.outputs.florence2EndpointUrl }
            { name: 'SAM2_ENDPOINT_URL', value: foundry.outputs.sam2EndpointUrl }
            { name: 'AZURE_AI_SERVICES_KEY', secretRef: 'ai-services-key' }
            { name: 'AZURE_OPENAI_KEY', secretRef: 'ai-services-key' }
            { name: 'LLAMA_ENDPOINT_KEY', secretRef: 'llama-key' }
            { name: 'MISTRAL_ENDPOINT_KEY', secretRef: 'mistral-key' }
            { name: 'FLORENCE2_ENDPOINT_KEY', secretRef: 'florence2-key' }
            { name: 'SAM2_ENDPOINT_KEY', secretRef: 'sam2-key' }
          ]
        }
      ]
      scale: {
        minReplicas: 1
        maxReplicas: 10
        rules: [
          {
            name: 'http-scale'
            http: { metadata: { concurrentRequests: '50' } }
          }
        ]
      }
    }
  }
}

// ── Static Web App (React frontend) ──────────────────────────────────────────
resource staticWebApp 'Microsoft.Web/staticSites@2023-01-01' = {
  name: '${prefix}-web'
  location: 'eastus2'  // Static Web Apps availability varies by region
  sku: { name: 'Standard', tier: 'Standard' }
  properties: {
    stagingEnvironmentPolicy: 'Enabled'
    allowConfigFileUpdates: true
    enterpriseGradeCdnStatus: 'Disabled'
  }
}

// ── Outputs ───────────────────────────────────────────────────────────────────
output staticWebAppUrl string = 'https://${staticWebApp.properties.defaultHostname}'
output backendApiUrl string = 'https://${backendApp.properties.configuration.ingress.fqdn}'
output acrLoginServer string = acr.properties.loginServer
output storageAccountName string = storage.name
output postgresHost string = postgres.properties.fullyQualifiedDomainName
output redisHost string = redis.properties.hostName
output staticWebAppDeploymentToken string = staticWebApp.listSecrets().properties.apiKey

output foundryProjectEndpoint string = foundry.outputs.foundryProjectEndpoint
output foundryConnectionString string = foundry.outputs.foundryProjectConnectionString
output aiServicesEndpoint string = foundry.outputs.aiServicesEndpoint
output sam2EndpointUrl string = foundry.outputs.sam2EndpointUrl
output florence2EndpointUrl string = foundry.outputs.florence2EndpointUrl
