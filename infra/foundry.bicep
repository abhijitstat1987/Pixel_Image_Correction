// Azure AI Foundry — Hub, Project, Model Deployments
// Manages: GPT-4o, Phi-4, Florence-2, Llama-3.3, Mistral, Cohere, HuggingFace endpoints

@description('Environment: dev | staging | prod')
param environment string = 'prod'

@description('Azure region')
param location string = resourceGroup().location

@description('App prefix')
param appName string = 'pixel'

@description('Storage account resource ID (from main.bicep)')
param storageAccountId string

@description('Key Vault resource ID (from main.bicep)')
param keyVaultId string

var prefix = '${appName}-${environment}'

// ── Azure AI Services (unified cognitive account) ─────────────────────────────
resource aiServices 'Microsoft.CognitiveServices/accounts@2024-10-01' = {
  name: '${prefix}-ai-services'
  location: location
  kind: 'AIServices'
  sku: { name: 'S0' }
  properties: {
    customSubDomainName: '${prefix}-ai-services'
    publicNetworkAccess: 'Enabled'
    disableLocalAuth: false
  }
  identity: { type: 'SystemAssigned' }
}

// ── Azure OpenAI Deployments (via AI Services) ────────────────────────────────
resource gpt4oDeployment 'Microsoft.CognitiveServices/accounts/deployments@2024-10-01' = {
  parent: aiServices
  name: 'gpt-4o'
  sku: { name: 'GlobalStandard', capacity: 10 }
  properties: {
    model: { format: 'OpenAI', name: 'gpt-4o', version: '2024-11-20' }
    versionUpgradeOption: 'OnceCurrentVersionExpired'
  }
}

resource gpt4oMiniDeployment 'Microsoft.CognitiveServices/accounts/deployments@2024-10-01' = {
  parent: aiServices
  name: 'gpt-4o-mini'
  sku: { name: 'GlobalStandard', capacity: 20 }
  properties: {
    model: { format: 'OpenAI', name: 'gpt-4o-mini', version: '2024-07-18' }
    versionUpgradeOption: 'OnceCurrentVersionExpired'
  }
  dependsOn: [gpt4oDeployment]
}

// ── AI Foundry Hub ────────────────────────────────────────────────────────────
resource foundryHub 'Microsoft.MachineLearningServices/workspaces@2024-10-01' = {
  name: '${prefix}-foundry-hub'
  location: location
  kind: 'Hub'
  identity: { type: 'SystemAssigned' }
  sku: { name: 'Basic', tier: 'Basic' }
  properties: {
    friendlyName: 'Pixel AI Foundry Hub'
    storageAccount: storageAccountId
    keyVault: keyVaultId
    hbiWorkspace: false
    publicNetworkAccess: 'Enabled'
  }
}

// ── AI Services connection to Hub ─────────────────────────────────────────────
resource aiServicesConnection 'Microsoft.MachineLearningServices/workspaces/connections@2024-10-01' = {
  parent: foundryHub
  name: 'azure-ai-services'
  properties: {
    category: 'AIServices'
    target: aiServices.properties.endpoint
    authType: 'ApiKey'
    isSharedToAll: true
    credentials: {
      key: aiServices.listKeys().key1
    }
    metadata: {
      ApiType: 'Azure'
      ResourceId: aiServices.id
    }
  }
}

// ── AI Foundry Project ────────────────────────────────────────────────────────
resource foundryProject 'Microsoft.MachineLearningServices/workspaces@2024-10-01' = {
  name: '${prefix}-foundry-project'
  location: location
  kind: 'Project'
  identity: { type: 'SystemAssigned' }
  sku: { name: 'Basic', tier: 'Basic' }
  properties: {
    friendlyName: 'Pixel Image Correction'
    hubResourceId: foundryHub.id
    publicNetworkAccess: 'Enabled'
  }
}

// ── Serverless Endpoints — Llama 3.3 (Meta) ──────────────────────────────────
resource llamaEndpoint 'Microsoft.MachineLearningServices/workspaces/serverlessEndpoints@2024-10-01' = {
  parent: foundryProject
  name: 'meta-llama-3-3-70b'
  location: location
  sku: { name: 'Consumption' }
  properties: {
    authMode: 'Key'
    modelSettings: {
      modelId: 'azureml://registries/azureml-meta/models/Meta-Llama-3.3-70B-Instruct'
    }
  }
}

// ── Serverless Endpoints — Mistral Large ─────────────────────────────────────
resource mistralEndpoint 'Microsoft.MachineLearningServices/workspaces/serverlessEndpoints@2024-10-01' = {
  parent: foundryProject
  name: 'mistral-large'
  location: location
  sku: { name: 'Consumption' }
  properties: {
    authMode: 'Key'
    modelSettings: {
      modelId: 'azureml://registries/azureml-mistral/models/Mistral-Large-2411'
    }
  }
}

// ── Serverless Endpoints — Florence-2 (Microsoft vision model) ───────────────
resource florence2Endpoint 'Microsoft.MachineLearningServices/workspaces/serverlessEndpoints@2024-10-01' = {
  parent: foundryProject
  name: 'florence-2-large'
  location: location
  sku: { name: 'Consumption' }
  properties: {
    authMode: 'Key'
    modelSettings: {
      modelId: 'azureml://registries/azureml/models/Florence-2-large'
    }
  }
}

// ── Managed Online Endpoint — SAM-2 (HuggingFace via Azure ML) ───────────────
resource sam2Endpoint 'Microsoft.MachineLearningServices/workspaces/onlineEndpoints@2024-10-01' = {
  parent: foundryProject
  name: 'sam2-segmentation'
  location: location
  kind: 'Managed'
  identity: { type: 'SystemAssigned' }
  properties: {
    authMode: 'Key'
    publicNetworkAccess: 'Enabled'
    description: 'SAM-2 image segmentation from HuggingFace (facebook/sam2-hiera-large)'
  }
}

resource sam2Deployment 'Microsoft.MachineLearningServices/workspaces/onlineEndpoints/deployments@2024-10-01' = {
  parent: sam2Endpoint
  name: 'sam2-hiera-large'
  location: location
  sku: { name: 'Standard', capacity: 1 }
  properties: {
    endpointComputeType: 'Managed'
    instanceType: 'Standard_DS3_v2'
    model: 'azureml://registries/azureml/models/sam2-hiera-large/versions/1'
    scaleSettings: {
      scaleType: 'Default'
    }
    requestSettings: {
      requestTimeout: 'PT90S'
      maxQueueWait: 'PT2M'
      maxConcurrentRequestsPerInstance: 4
    }
  }
}

// ── Store all keys in Key Vault ───────────────────────────────────────────────
resource kvAiServicesKey 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  name: '${last(split(keyVaultId, '/'))}/ai-services-key'
  properties: {
    value: aiServices.listKeys().key1
    attributes: { enabled: true }
  }
}

resource kvFoundryEndpoint 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  name: '${last(split(keyVaultId, '/'))}/foundry-project-endpoint'
  properties: {
    value: 'https://${foundryProject.name}.api.azureml.ms'
    attributes: { enabled: true }
  }
}

// ── Outputs ───────────────────────────────────────────────────────────────────
output aiServicesEndpoint string = aiServices.properties.endpoint
output aiServicesKey string = aiServices.listKeys().key1

output foundryHubName string = foundryHub.name
output foundryProjectName string = foundryProject.name
output foundryProjectEndpoint string = 'https://${foundryProject.name}.api.azureml.ms'
output foundryProjectConnectionString string = '${foundryProject.location}.api.azureml.ms;${subscription().subscriptionId};${resourceGroup().name};${foundryProject.name}'

output gpt4oDeploymentName string = gpt4oDeployment.name
output gpt4oMiniDeploymentName string = gpt4oMiniDeployment.name

output llamaEndpointUrl string = llamaEndpoint.properties.inferenceEndpoint.uri
output llamaEndpointKey string = llamaEndpoint.listKeys().primaryKey

output mistralEndpointUrl string = mistralEndpoint.properties.inferenceEndpoint.uri
output mistralEndpointKey string = mistralEndpoint.listKeys().primaryKey

output florence2EndpointUrl string = florence2Endpoint.properties.inferenceEndpoint.uri
output florence2EndpointKey string = florence2Endpoint.listKeys().primaryKey

output sam2EndpointUrl string = sam2Endpoint.properties.scoringUri
output sam2EndpointKey string = sam2Endpoint.listKeys().primaryKey
