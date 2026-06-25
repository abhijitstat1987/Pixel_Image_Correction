# Pixel | Image Correction Platform — Deployment Guide

## Infrastructure Overview

| Resource | Name | Type | Region |
|---|---|---|---|
| Resource Group | `AksDeployment` | Azure | West Europe |
| Backend | `unilever-pixel-app` | App Service (Python 3.12 Linux) | West Europe |
| Frontend | `pixel-image-correction` | Azure Static Web Apps | West Europe |
| ML Workspace | `Unilever-Pixel` | Azure ML | East US |
| OpenAI | `unilever-pixel-openai` | Azure OpenAI | East US |
| Storage | `unileverstorage1b65836c6` | Azure Blob Storage | East US |
| Key Vault | `unileverkeyvault8b79b343` | Azure Key Vault | East US |

**Live URLs:**
- Frontend: https://purple-sky-04eae6a03.7.azurestaticapps.net
- Backend API: https://unilever-pixel-app.azurewebsites.net
- API Docs (Swagger): https://unilever-pixel-app.azurewebsites.net/docs
- API Docs (ReDoc): https://unilever-pixel-app.azurewebsites.net/redoc

**Azure Subscription:** `Automation Factory-03` (`9d8604d1-0912-431a-8eb4-ae6499d583f3`)

---

## Prerequisites

- Azure CLI (`az`) — logged in with `az login`
- pnpm (v10+)
- Python 3.x (for ZIP packaging script)
- `swa` CLI v2+ installed globally: `npm install -g @azure/static-web-apps-cli`
- Docker (only needed for Container Apps migration — not current setup)

Verify logins:
```powershell
az account show
swa --version
python --version
```

---

## Step 1 — Clean Previous Artifacts

Remove all previous build outputs and cached bytecode before a fresh deploy.

```powershell
$root = "c:\Projects\Unilever - Pixel\Unilever_Pixel_Image_Correction"

# Frontend
Remove-Item -Recurse -Force "$root\Image Correction Application\dist" -ErrorAction SilentlyContinue

# Backend
Remove-Item -Force "$root\backend_deploy.zip" -ErrorAction SilentlyContinue

# Python bytecode
Get-ChildItem -Path "$root\backend" -Recurse -Directory -Filter "__pycache__" | Remove-Item -Recurse -Force
Get-ChildItem -Path "$root\backend" -Recurse -Directory -Filter ".pytest_cache" | Remove-Item -Recurse -Force
```

For a truly clean frontend install (removes node_modules):
```bash
# Use bash/git-bash — PowerShell Remove-Item fails on deep pnpm paths
rm -rf "c:/Projects/Unilever - Pixel/Unilever_Pixel_Image_Correction/Image Correction Application/node_modules"
```

---

## Step 2 — Build Frontend

```powershell
$frontendDir = "c:\Projects\Unilever - Pixel\Unilever_Pixel_Image_Correction\Image Correction Application"
$apiUrl = "https://unilever-pixel-app.azurewebsites.net"

# Set the API base URL for the build
"VITE_API_BASE_URL=$apiUrl" | Out-File -FilePath "$frontendDir\.env" -Encoding utf8

Set-Location $frontendDir
pnpm install
pnpm run build
```

Expected output: `dist/` folder created, ~842 KB JS bundle, built in ~4s.

### Known Issue: pnpm build script block
pnpm v10 blocks native build scripts by default. If you see:
```
[ERR_PNPM_IGNORED_BUILDS] Ignored build scripts: @tailwindcss/oxide, esbuild
```
This is already fixed in `pnpm-workspace.yaml`:
```yaml
allowBuilds:
  '@tailwindcss/oxide': true
  esbuild: true
```
If it recurs after updating pnpm, run `pnpm approve-builds` interactively.

---

## Step 3 — Deploy Frontend to Static Web Apps

Get the deployment token (one-time lookup, save securely):
```powershell
az staticwebapp secrets list --name "pixel-image-correction" --resource-group AksDeployment --query "properties.apiKey" -o tsv
```
Current token (rotate if compromised):
```
b741ecd826a700a3a2f1f328366f8fb5df9cb18d5d5c5563a85a26cc2c2d787f07-0aaa5276-1dd5-4251-8ba4-3cbbbd4dc4c6003092404eae6a03
```

Deploy:
```powershell
$SWA_TOKEN = "<token-from-above>"
$distPath  = "c:\Projects\Unilever - Pixel\Unilever_Pixel_Image_Correction\Image Correction Application\dist"

swa deploy $distPath --deployment-token $SWA_TOKEN --env "production"
```

> **Do not use `npx @azure/static-web-apps-cli`** — npm's lock integrity check
> (`ERR_PNPM_IGNORED_BUILDS` / `ECOMPROMISED`) blocks it. Use the globally
> installed `swa` command directly.

Expected output:
```
√ Project deployed to https://purple-sky-04eae6a03.7.azurestaticapps.net
```

---

## Step 4 — Package Backend

The ZIP **must use forward-slash paths** — `Compress-Archive` (PowerShell) produces
backslash paths which cause rsync to fail (`Invalid argument (22)`) on the Linux
App Service container. Use the provided Python script instead.

```powershell
python "c:\Projects\Unilever - Pixel\Unilever_Pixel_Image_Correction\make_zip.py"
```

`make_zip.py` excludes: `__pycache__/`, `.pytest_cache/`, `tests/`, `.env`

Verify the output shows forward-slash paths:
```
app/__init__.py        ✓
app/core/config.py     ✓  (not app\core\config.py)
```

---

## Step 5 — Deploy Backend to App Service

```powershell
az webapp deploy `
    --resource-group AksDeployment `
    --name unilever-pixel-app `
    --src-path "c:\Projects\Unilever - Pixel\Unilever_Pixel_Image_Correction\backend_deploy.zip" `
    --type zip `
    --async true `
    --output json
```

Successful output ends with `"status": 4` (Kudu status for Success).

**App Service startup command** (already configured, no action needed):
```
cd /home/site/wwwroot && pip install -r requirements.txt -q && uvicorn main:app --host 0.0.0.0 --port 8000
```

---

## Step 6 — Verify Deployment

The container takes ~2 minutes to start (pip install runs on each cold start).
Poll until healthy:

```powershell
$api = "https://unilever-pixel-app.azurewebsites.net"
for ($i = 1; $i -le 8; $i++) {
    try {
        $r = Invoke-WebRequest -Uri "$api/health" -UseBasicParsing -TimeoutSec 45
        Write-Host "OK $($r.StatusCode): $($r.Content)"; break
    } catch {
        Write-Host "Attempt $i — $($_.Exception.Message)"
        if ($i -lt 8) { Start-Sleep -Seconds 20 }
    }
}
```

Expected healthy response:
```json
{
  "status": "healthy",
  "environment": "production",
  "storage_account": "unileverstorage1b65836c6",
  "llm_providers": ["gemini", "claude", "openai"],
  "platforms_supported": 16,
  "criteria_library": 100
}
```

---

## Troubleshooting

### Backend 503 after deployment
Download and inspect startup logs:
```powershell
az webapp log download --name unilever-pixel-app --resource-group AksDeployment --log-file logs.zip
# Unzip and check LogFiles/StartupLogs/*_failure.log
```

#### Pillow / azure-ai-evaluation conflict
**Symptom in logs:**
```
ERROR: Cannot install Pillow==11.1.0 and azure-ai-evaluation because these package versions have conflicting dependencies.
```
**Fix:** `azure-ai-evaluation==1.3.0` requires `Pillow<11`. Use `Pillow==10.4.0` in `requirements.txt`. Already applied.

#### rsync Invalid argument (22)
**Symptom in logs:**
```
recv_generator: failed to stat "/home/site/wwwroot/app\core\config.py": Invalid argument (22)
```
**Cause:** ZIP was created with Windows backslash paths (via PowerShell `Compress-Archive`).  
**Fix:** Always use `make_zip.py` to package the backend.

### Frontend not updating
- Check that `dist/` was rebuilt after source changes
- Verify `.env` has the correct `VITE_API_BASE_URL` before building
- Confirm `swa deploy` output shows the expected Static Web Apps URL

### pnpm install blocked
Run `pnpm approve-builds` in the `Image Correction Application/` directory and approve `@tailwindcss/oxide` and `esbuild`.

---

## Quick Reference — Full Redeploy Checklist

```
[ ] az account show  →  confirm correct subscription
[ ] Clean dist/, node_modules (if full clean), __pycache__, backend_deploy.zip
[ ] pnpm install  (in Image Correction Application/)
[ ] pnpm run build
[ ] swa deploy dist/ --deployment-token <token> --env production
[ ] python make_zip.py
[ ] az webapp deploy ... --type zip
[ ] Poll /health until 200
```
