# Pixel | Image Correction Platform — Azure Deployment (PowerShell)
# Usage:  .\deploy.ps1 [-ResourceGroup pixel-rg] [-Location eastus2]
param(
    [string]$ResourceGroup = "pixel-prod-rg",
    [string]$Location = "eastus2",
    [string]$AppName = "pixel",
    [string]$Environment = "prod",
    [string]$PostgresPassword = ""
)

$ErrorActionPreference = "Stop"

# Prompt for postgres password securely if not supplied
if (-not $PostgresPassword) {
    $secPwd = Read-Host "Enter PostgreSQL admin password (min 8 chars, upper+lower+digit+symbol)" -AsSecureString
    $PostgresPassword = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
        [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secPwd)
    )
}

Write-Host "▶  Logging in to Azure..." -ForegroundColor Cyan
az login --only-show-errors

Write-Host "▶  Creating resource group: $ResourceGroup ($Location)" -ForegroundColor Cyan
az group create --name $ResourceGroup --location $Location --tags app=pixel --output none

Write-Host "▶  Deploying Bicep infrastructure..." -ForegroundColor Cyan
$deploy = az deployment group create `
    --resource-group $ResourceGroup `
    --template-file infra/main.bicep `
    --parameters infra/parameters.json `
    --parameters environment=$Environment location=$Location appName=$AppName `
    --parameters postgresAdminPassword=$PostgresPassword `
    --output json | ConvertFrom-Json

$acr       = $deploy.properties.outputs.acrLoginServer.value
$apiUrl    = $deploy.properties.outputs.backendApiUrl.value
$webUrl    = $deploy.properties.outputs.staticWebAppUrl.value
$swaToken  = $deploy.properties.outputs.staticWebAppDeploymentToken.value
$acrName   = $acr.Split('.')[0]

Write-Host ""
Write-Host "✅  Infrastructure deployed:" -ForegroundColor Green
Write-Host "    ACR:  $acr"
Write-Host "    API:  $apiUrl"
Write-Host "    Web:  $webUrl"
Write-Host ""

# ── Build & push Docker image ─────────────────────────────────────────────────
Write-Host "▶  Building Docker image..." -ForegroundColor Cyan
az acr login --name $acrName

$image = "$acr/pixel-api:latest"
docker build -t $image ./backend
docker push $image

Write-Host "▶  Updating Container App with new image..." -ForegroundColor Cyan
az containerapp update `
    --name "$AppName-$Environment-api" `
    --resource-group $ResourceGroup `
    --image $image `
    --output none

# ── Build & deploy frontend ───────────────────────────────────────────────────
Write-Host "▶  Building frontend..." -ForegroundColor Cyan
Set-Location "Image Correction Application"
"VITE_API_BASE_URL=$apiUrl" | Out-File -FilePath .env -Encoding utf8
npm ci
npm run build
Set-Location ..

Write-Host "▶  Deploying frontend to Static Web Apps..." -ForegroundColor Cyan
npx @azure/static-web-apps-cli deploy `
    "Image Correction Application/dist" `
    --deployment-token $swaToken `
    --env "production"

Write-Host ""
Write-Host "🚀  Deployment complete!" -ForegroundColor Green
Write-Host "    Frontend: $webUrl" -ForegroundColor Yellow
Write-Host "    API:      $apiUrl" -ForegroundColor Yellow
Write-Host "    API Docs: $apiUrl/docs" -ForegroundColor Yellow
