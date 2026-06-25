"""
Pixel | Image Correction Platform — FastAPI Backend
Azure-native, LLM-orchestrated product image correction pipeline.
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.routers import (
    images, jobs, skus, validation, platforms, review,
    storage, orchestrator, analytics, foundry_config, generation,
)
try:
    from app.routers import segment as _segment_router
    _segment_ok = True
except Exception as _seg_err:
    print(f"[startup] segment router failed to load — segmentation endpoints disabled: {_seg_err}")
    _segment_ok = False

app = FastAPI(
    title="Pixel | Image Correction Platform",
    description=(
        "Enterprise API for AI-powered product image correction. "
        "Supports 16 e-commerce platforms, 100+ validation criteria, "
        "and orchestrates Gemini / Claude / GPT-4o + SAM-2 pipelines."
    ),
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# CORS — allow frontend dev server
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register all routers
app.include_router(images.router, prefix="/api/v1")
app.include_router(jobs.router, prefix="/api/v1")
app.include_router(skus.router, prefix="/api/v1")
app.include_router(validation.router, prefix="/api/v1")
app.include_router(platforms.router, prefix="/api/v1")
app.include_router(review.router, prefix="/api/v1")
app.include_router(storage.router, prefix="/api/v1")
app.include_router(orchestrator.router, prefix="/api/v1")
app.include_router(analytics.router, prefix="/api/v1")
app.include_router(foundry_config.router, prefix="/api/v1")
app.include_router(generation.router, prefix="/api/v1")
if _segment_ok:
    app.include_router(_segment_router.router, prefix="/api/v1")


@app.get("/", tags=["health"])
async def root():
    return {
        "service": "Pixel Image Correction Platform",
        "version": "1.0.0",
        "status": "healthy",
        "docs": "/docs",
    }


@app.get("/health", tags=["health"])
async def health():
    return {
        "status": "healthy",
        "environment": settings.app_env,
        "storage_account": settings.azure_storage_account_name,
        "llm_providers": ["gemini", "claude", "openai"],
        "platforms_supported": 16,
        "criteria_library": 100,
    }


@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    return JSONResponse(
        status_code=500,
        content={"detail": f"Internal server error: {str(exc)}"},
    )
