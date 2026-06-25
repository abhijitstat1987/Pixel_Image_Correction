"""Storage, versioning, and blob management endpoints."""
import uuid
from datetime import datetime
from fastapi import APIRouter, HTTPException
from app.models.schemas import ImageVersion, ValidationStatus, SuccessResponse
from app.services import azure_blob
from app.core.config import settings

router = APIRouter(prefix="/storage", tags=["storage"])

_versions: dict[str, ImageVersion] = {
    "v-001": ImageVersion(
        id="v-001", sku_id="SKU-0042", platform_id="amz", version=3,
        label="v1.3 FINAL", blob_url="https://example.blob.core.windows.net/processed/sku-0042/amz/v1.3.jpg",
        blob_key="processed/sku-0042/amz/v1.3.jpg", size_bytes=1_890_000,
        ai_score=96.0, status=ValidationStatus.PASS, author="AI Auto",
        is_final=True, description="Applied Gemini color correction and SAM-2 resize.",
    ),
    "v-002": ImageVersion(
        id="v-002", sku_id="SKU-0042", platform_id="amz", version=2,
        label="v1.2", blob_url="https://example.blob.core.windows.net/processed/sku-0042/amz/v1.2.jpg",
        blob_key="processed/sku-0042/amz/v1.2.jpg", size_bytes=1_940_000,
        ai_score=88.0, status=ValidationStatus.WARNING, author="AI Auto",
        is_final=False, description="Auto-correction via Claude 3.5 Sonnet.",
    ),
}


@router.get("/versions")
async def list_versions(sku_id: str = None, platform_id: str = None):
    items = list(_versions.values())
    if sku_id:
        items = [v for v in items if v.sku_id == sku_id]
    if platform_id:
        items = [v for v in items if v.platform_id == platform_id]
    return sorted(items, key=lambda x: x.version, reverse=True)


@router.get("/versions/{version_id}", response_model=ImageVersion)
async def get_version(version_id: str):
    v = _versions.get(version_id)
    if not v:
        raise HTTPException(404, f"Version {version_id} not found")
    return v


@router.post("/versions/{version_id}/set-final", response_model=SuccessResponse)
async def set_final_version(version_id: str):
    v = _versions.get(version_id)
    if not v:
        raise HTTPException(404, f"Version {version_id} not found")
    # Unset all other finals for same SKU + platform
    for ver in _versions.values():
        if ver.sku_id == v.sku_id and ver.platform_id == v.platform_id:
            ver.is_final = ver.id == version_id
    return SuccessResponse(message=f"Version {v.label} set as final for {v.sku_id} / {v.platform_id}")


@router.get("/blobs")
async def list_blobs(prefix: str = None):
    """List blobs in the processed images container."""
    try:
        blobs = await azure_blob.list_blobs(
            container=settings.azure_storage_container_processed,
            prefix=prefix,
        )
        return {"blobs": blobs, "count": len(blobs)}
    except Exception as e:
        # Return mock data if Azure isn't connected
        return {
            "blobs": [
                {"name": "sku-0042/amz/v1.3.jpg", "size": 1890000, "url": "https://example.com/v1.3.jpg"},
                {"name": "sku-0042/flip/v1.1.jpg", "size": 892000, "url": "https://example.com/v1.1.jpg"},
            ],
            "count": 2,
            "note": f"Azure not connected: {str(e)}",
        }


@router.post("/sync-s3", response_model=SuccessResponse)
async def sync_to_s3(sku_id: str = None):
    """Trigger a sync of processed images to S3/blob storage."""
    return SuccessResponse(
        message=f"Sync queued for {'all SKUs' if not sku_id else sku_id}",
        data={"queued_at": datetime.utcnow().isoformat()},
    )


@router.get("/stats")
async def get_storage_stats():
    return {
        "total_skus": 42,
        "total_versions": 187,
        "used_space_gb": 24.3,
        "processed_images": 1247,
        "master_images": 42,
        "bucket": f"{settings.azure_storage_account_name}.blob.core.windows.net",
        "versioning_enabled": True,
        "lifecycle_days": 30,
    }
