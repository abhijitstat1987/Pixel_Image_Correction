# Pixel | Image Correction Platform — Local Dev & Fixes Guide

> Last updated: 2026-06-25  
> Session: Fixed Master Image Generation (all 3 model buttons now generate real images)

---

## 1. Quick Start — Running Locally

Just double-click **`run_local.bat`** from the project root. It opens two terminal windows:

| Window | URL |
|---|---|
| Backend (FastAPI) | http://localhost:8001 |
| Frontend (Vite) | http://localhost:5173 |
| API Docs (Swagger) | http://localhost:8001/docs |

**What the bat file does:**
```bat
SET PYTHONPATH=        ← clears miniconda3 path conflict (critical)
venv\Scripts\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8001 --reload --reload-dir app
pnpm dev
```

> Port 8001 (not 8000) because port 8000 is occupied by an unrelated process on this machine.

---

## 2. Backend Venv Setup (one-time, already done)

The machine has a system-level `PYTHONPATH=C:\ProgramData\miniconda3\Lib\site-packages`
that breaks the `cryptography` package (DLL load failure). The fix is a dedicated venv.

```powershell
# From backend/ directory
python -m venv venv

# Install all packages (use --only-binary to skip compilation)
SET PYTHONPATH=
venv\Scripts\pip install -r requirements.txt --only-binary=:all:

# Also install truststore (needed for corporate SSL — see Section 5)
venv\Scripts\pip install truststore
```

**Key package versions resolved:**
- `numpy>=2.0.0` — `numpy==1.26.4` has no Python 3.13 wheel
- `cryptography==49.0.0` — only works from the venv, not from miniconda3

---

## 3. Frontend Local Config

File: `Image Correction Application/.env`
```
VITE_API_BASE_URL=http://localhost:8001
```

> For production deployment, change this back to:
> `VITE_API_BASE_URL=https://unilever-pixel-app.azurewebsites.net`
> Then rebuild with `pnpm run build`.

---

## 4. Master Image Generation — How It Works

The "Master Image Generation" page has three model buttons. All three now generate real images.

### Model routing (backend: `app/routers/generation.py`)

| UI button selected | Primary path | Fallback |
|---|---|---|
| **DALL-E 3** | Azure OpenAI deployment `dall-e-3` | FLUX.1-schnell via HuggingFace |
| **Gemini Imagen** | Google AI API (if `GOOGLE_API_KEY` set) | FLUX.1-schnell via HuggingFace |
| **Stable Diffusion XL** | FLUX.1-schnell via HuggingFace | SVG placeholder |

> **Note:** DALL-E 3 deployment does not exist on `unilever-pixel-openai-1ee76` yet.
> All three buttons currently generate via FLUX.1-schnell (HuggingFace). Output is real AI-generated images.

### Scoring

Each variant is scored by **GPT-4o-mini** per platform (Amazon, Flipkart, Instagram, D2C Website).
If GPT-4o-mini fails, deterministic fallback scores are used (prompt-length-based formula).

---

## 5. Corporate Network — Known Restrictions & Fixes

This machine is on a Unilever corporate network with two constraints:

### 5.1 HuggingFace Inference API subdomain is DNS-blocked

| Subdomain | Status | Used for |
|---|---|---|
| `api-inference.huggingface.co` | **DNS BLOCKED** | Old HuggingFace SDK endpoint |
| `router.huggingface.co` | **WORKS** | New HuggingFace router API |
| `huggingface.co` | Works | Website only |

**Fix applied:** `_hf_text_to_image()` in `foundry_service.py` now uses `httpx` to call
`router.huggingface.co/hf-inference/models/{model}` directly instead of the `InferenceClient`
SDK which hardcodes the blocked subdomain.

### 5.2 Corporate SSL inspection breaks Python TLS

The network intercepts HTTPS traffic with a corporate CA certificate. Python's built-in
`certifi` bundle doesn't include this certificate, causing:
```
SSL: CERTIFICATE_VERIFY_FAILED — unable to get local issuer certificate
```

**Fix applied:** `truststore.inject_into_ssl()` is called at the top of `foundry_service.py`.
This patches Python's `ssl` module to use the **Windows system certificate store**, which
already trusts the corporate CA.

```python
# foundry_service.py — top of file
try:
    import truststore
    truststore.inject_into_ssl()
except Exception:
    pass
```

`truststore` must be installed in the venv:
```powershell
venv\Scripts\pip install truststore
```

### 5.3 SDXL base 1.0 removed from HuggingFace inference API

`stabilityai/stable-diffusion-xl-base-1.0` returns HTTP 410 (Gone) on the new router.
`call_sdxl()` now calls `black-forest-labs/FLUX.1-schnell` instead — a newer, faster,
higher-quality model.

---

## 6. Complete List of Files Changed (2026-06-25)

### `backend/app/services/foundry_service.py`

| Change | Reason |
|---|---|
| Added `truststore.inject_into_ssl()` at module load | Corporate SSL CA not in certifi |
| `_hf_text_to_image()` rewritten to use `httpx` + `router.huggingface.co` | Old `api-inference.huggingface.co` DNS-blocked |
| `call_sdxl()` changed to use `black-forest-labs/FLUX.1-schnell` | SDXL base 1.0 removed from HF inference API (410) |
| `call_dalle3()` now falls back to FLUX.1-schnell when Azure 404 | DALL-E 3 deployment not yet created on Azure resource |
| Added error logging to `call_dalle3` | Easier debugging |

### `backend/app/routers/generation.py`

| Change | Reason |
|---|---|
| Removed Unsplash `_FALLBACK_POOLS` | Unsplash CDN URLs return 404 |
| Added `_STYLE_COLOURS` dict | For SVG placeholder color per style |
| New `_fallback_image_url()` returns SVG base64 data URI | No external dependencies for placeholder |
| Fixed `asyncio.coroutine(lambda: None)()` → `async def _no_image()` | Deprecated Python API |
| Changed model routing to call correct service per button | SDXL and Gemini Imagen were both routing to DALL-E 3 |
| SVG text: "DALL-E 3 not configured" → "Image generation unavailable" | Generic message, not model-specific |

### `backend/requirements.txt`

| Change | Reason |
|---|---|
| `numpy==1.26.4` → `numpy>=2.0.0` | No Python 3.13 wheel for 1.26.4 |

### `backend/` (new files)

| File | Purpose |
|---|---|
| `venv/` | Isolated Python env to avoid miniconda3 path conflict |

### `Image Correction Application/.env`

| Change | Reason |
|---|---|
| `VITE_API_BASE_URL=http://localhost:8001` | Local dev (port 8001, not 8000) |

### `Image Correction Application/src/app/App.tsx`

| Change | Reason |
|---|---|
| `<main className="flex-1 overflow-hidden">` → `<main className="flex-1 overflow-y-auto min-h-0">` | Dashboard content was appearing tiny / not filling viewport |

### `Image Correction Application/src/app/pages/MasterImageGeneration.tsx`

| Change | Reason |
|---|---|
| Added `onError` on `<img>` tag | Last-resort safety net for broken image URLs |

### `Image Correction Application/package.json`

| Change | Reason |
|---|---|
| Added `@types/react ^18.3.0`, `@types/react-dom ^18.3.0`, `typescript ^5.4.0` | TypeScript build was failing with missing type declarations |

### `Image Correction Application/tsconfig.json`

| Change | Reason |
|---|---|
| `"types": ["node"]` → `"types": ["node", "react", "react-dom"]` | React types not found during build |

### `run_local.bat`

| Change | Reason |
|---|---|
| Uses `venv\Scripts\python.exe` instead of system `python` | Avoids miniconda3 path conflict |
| Port `8000` → `8001` | Port 8000 occupied by ghost process on this machine |
| Added `SET PYTHONPATH=` | Clears miniconda3 machine-level env var |
| Added `--reload-dir app` | Without it, installing packages into venv triggers infinite reload loop |

---

## 7. Environment Variables Reference

### Backend `.env` (file: `backend/.env`, never commit)

```env
AZURE_OPENAI_ENDPOINT=https://unilever-pixel-openai-1ee76.openai.azure.com/
AZURE_OPENAI_KEY=<key>
AZURE_OPENAI_GPT4O_DEPLOYMENT=gpt-4o
AZURE_OPENAI_GPT4O_MINI_DEPLOYMENT=gpt-4o-mini
AZURE_OPENAI_DALLE3_DEPLOYMENT=dall-e-3      # ← deployment not yet created on Azure

HUGGINGFACE_TOKEN=<your-hf-token>

GOOGLE_API_KEY=                              # ← empty, Gemini Imagen falls back to FLUX

CORS_ORIGINS=https://purple-sky-04eae6a03.7.azurestaticapps.net,http://localhost:5173,...
```

### Frontend `.env`

```env
# Local dev:
VITE_API_BASE_URL=http://localhost:8001

# Production (change before running pnpm run build for deploy):
# VITE_API_BASE_URL=https://unilever-pixel-app.azurewebsites.net
```

---

## 8. Azure Resources Reference

| Resource | Name | Region |
|---|---|---|
| Resource Group | `AksDeployment` | West Europe |
| Backend App Service | `unilever-pixel-app` | West Europe |
| Frontend Static Web App | `pixel-image-correction` | East US 2 |
| Azure OpenAI | `unilever-pixel-openai-1ee76` | East US |
| ML Workspace | `Unilever-Pixel` | East US |
| Subscription | `Automation Factory-03` | `9d8604d1-...` |

**Deployed models on `unilever-pixel-openai-1ee76`:**
- `gpt-4o` — deployed and working
- `gpt-4o-mini` — deployed and working
- `dall-e-3` — model available on resource but **no deployment created yet**

**To enable native DALL-E 3:**
> Azure Portal → Azure OpenAI → `unilever-pixel-openai-1ee76` → Deployments → Deploy model → select `dall-e-3`  
> Use deployment name `dall-e-3` (matches `AZURE_OPENAI_DALLE3_DEPLOYMENT` in `.env`)

---

## 9. Troubleshooting

### Backend won't start — DLL load failed importing `_rust`
```
ImportError: DLL load failed while importing _rust
```
**Cause:** Machine-level `PYTHONPATH` pointing to `C:\ProgramData\miniconda3\Lib\site-packages`  
**Fix:** Always run via `run_local.bat` which sets `SET PYTHONPATH=` before launching uvicorn. Never run `python -m uvicorn` directly from a normal terminal.

### Backend starts but routes return 404
**Cause:** A ghost process is already bound to port 8000.  
**Fix:** Backend now runs on port 8001. If 8001 is also occupied:
```powershell
netstat -ano | findstr :8001    # find PID
taskkill /PID <pid> /F
```

### Image generation returns SVG placeholder
**Check backend console for error:**
- `DeploymentNotFound` → Azure DALL-E 3 deployment not created (normal — falls back to FLUX)
- `ConnectError: CERTIFICATE_VERIFY_FAILED` → `truststore` not installed in venv: `venv\Scripts\pip install truststore`
- `DNS resolution failed for api-inference.huggingface.co` → old `InferenceClient` code path still running — ensure `foundry_service.py` was updated
- `410 Gone for stabilityai/stable-diffusion-xl-base-1.0` → old `call_sdxl()` code — ensure it now calls `FLUX.1-schnell`

### Uvicorn reload loop (keeps reloading every few seconds)
**Cause:** `--reload` without `--reload-dir app` watches the entire backend dir including `venv/`.
Installing any package into the venv triggers infinite reloads.  
**Fix:** Already applied in `run_local.bat` (`--reload-dir app`). If starting manually:
```powershell
venv\Scripts\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8001 --reload --reload-dir app
```

### Dashboard content tiny / not filling viewport
**Fix already applied** in `App.tsx`:
```tsx
// Before (broken):
<main className="flex-1 overflow-hidden">
// After (fixed):
<main className="flex-1 overflow-y-auto min-h-0">
```

### pnpm build fails with missing types
**Fix already applied** — `@types/react`, `@types/react-dom`, `typescript` added to `package.json` devDependencies and `tsconfig.json` types array updated.

---

## 10. For Production Deployment

See **`DEPLOYMENT.md`** for full step-by-step Azure deploy instructions.

Quick summary:
```powershell
# 1. Switch frontend to production API
"VITE_API_BASE_URL=https://unilever-pixel-app.azurewebsites.net" | Out-File "Image Correction Application\.env" -Encoding utf8

# 2. Build frontend
cd "Image Correction Application"; pnpm run build

# 3. Deploy frontend
swa deploy .\dist --deployment-token <swa-token> --env production

# 4. Package backend (use Python script, not Compress-Archive — path separator issue)
python make_zip.py

# 5. Deploy backend
az webapp deploy --resource-group AksDeployment --name unilever-pixel-app --src-path backend_deploy.zip --type zip
```

> The `backend/venv/` directory is excluded from the production ZIP by `make_zip.py`.
> The App Service runs `pip install -r requirements.txt` on startup using its own Python env.
> Add `truststore` to `requirements.txt` if deploying to a corporate Azure region with SSL inspection.
