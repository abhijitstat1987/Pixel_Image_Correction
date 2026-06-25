# GitHub Actions Secrets Required

Go to: GitHub repo → Settings → Secrets and variables → Actions → New repository secret

## Infrastructure & Container Registry
| Secret | Description |
|--------|-------------|
| `AZURE_CREDENTIALS` | JSON output of `az ad sp create-for-rbac --sdk-auth` |
| `RESOURCE_GROUP` | Resource group name, e.g. `pixel-prod-rg` |
| `ACR_NAME` | ACR name without `.azurecr.io`, e.g. `pixelprodacr` |
| `ACR_USERNAME` | ACR admin username (from `az acr credential show`) |
| `ACR_PASSWORD` | ACR admin password (from `az acr credential show`) |

## Frontend
| Secret | Description |
|--------|-------------|
| `AZURE_STATIC_WEB_APPS_API_TOKEN` | From Azure Portal → Static Web App → Manage deployment token |
| `VITE_API_BASE_URL` | Full URL of deployed API, e.g. `https://pixel-prod-api.eastus2.azurecontainerapps.io` |

## LLM API Keys (set in Container App env vars via Key Vault refs)
| Secret | Description |
|--------|-------------|
| `GOOGLE_API_KEY` | Google AI Studio API key for Gemini |
| `ANTHROPIC_API_KEY` | Anthropic API key for Claude |
| `AZURE_OPENAI_KEY` | Azure OpenAI resource key |
| `AZURE_OPENAI_ENDPOINT` | Azure OpenAI endpoint URL |

## How to create the Azure service principal

```bash
az ad sp create-for-rbac \
  --name "pixel-github-actions" \
  --role Contributor \
  --scopes /subscriptions/<YOUR_SUBSCRIPTION_ID>/resourceGroups/pixel-prod-rg \
  --sdk-auth
```

Copy the full JSON output as the `AZURE_CREDENTIALS` secret.
