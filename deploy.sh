#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# Pixel | Image Correction Platform — One-shot Azure deployment script
# Usage:  bash deploy.sh [RESOURCE_GROUP] [LOCATION]
# Example: bash deploy.sh pixel-rg eastus2
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

RG="${1:-pixel-prod-rg}"
LOCATION="${2:-eastus2}"
APP_NAME="pixel"
ENV="prod"

echo "▶  Logging in to Azure..."
az login --only-show-errors

echo "▶  Creating resource group: $RG ($LOCATION)"
az group create --name "$RG" --location "$LOCATION" --tags app=pixel --output none

echo "▶  Deploying Bicep infrastructure..."
DEPLOY=$(az deployment group create \
  --resource-group "$RG" \
  --template-file infra/main.bicep \
  --parameters infra/parameters.json \
  --parameters environment="$ENV" location="$LOCATION" appName="$APP_NAME" \
  --output json)

ACR=$(echo "$DEPLOY" | jq -r '.properties.outputs.acrLoginServer.value')
API_URL=$(echo "$DEPLOY" | jq -r '.properties.outputs.backendApiUrl.value')
WEB_URL=$(echo "$DEPLOY" | jq -r '.properties.outputs.staticWebAppUrl.value')
SWA_TOKEN=$(echo "$DEPLOY" | jq -r '.properties.outputs.staticWebAppDeploymentToken.value')

echo ""
echo "✅  Infrastructure deployed:"
echo "    ACR:     $ACR"
echo "    API:     $API_URL"
echo "    Web:     $WEB_URL"
echo ""

# ── Build & push Docker image ─────────────────────────────────────────────────
echo "▶  Building and pushing backend Docker image..."
az acr login --name "${ACR%%.*}"

IMAGE="$ACR/pixel-api:latest"
docker build -t "$IMAGE" ./backend
docker push "$IMAGE"

echo "▶  Deploying backend to Container Apps..."
az containerapp update \
  --name "${APP_NAME}-${ENV}-api" \
  --resource-group "$RG" \
  --image "$IMAGE" \
  --output none

# ── Build & deploy frontend ───────────────────────────────────────────────────
echo "▶  Building frontend..."
cd "Image Correction Application"
echo "VITE_API_BASE_URL=$API_URL" > .env
npm ci
npm run build
cd ..

echo "▶  Deploying frontend to Static Web Apps..."
npx @azure/static-web-apps-cli deploy \
  "Image Correction Application/dist" \
  --deployment-token "$SWA_TOKEN" \
  --env "production"

echo ""
echo "🚀  Deployment complete!"
echo "    Frontend: $WEB_URL"
echo "    API:      $API_URL"
echo "    API Docs: $API_URL/docs"
