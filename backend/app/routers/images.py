"""Image upload and processing endpoints."""
import uuid
from fastapi import APIRouter, UploadFile, File, HTTPException
from app.models.schemas import ImageUploadResponse
from app.services import azure_blob, image_processor
from app.core.config import settings

router = APIRouter(prefix="/images", tags=["images"])

ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp", "image/tiff"}
MAX_BYTES = settings.max_upload_size_mb * 1024 * 1024


@router.post("/upload", response_model=ImageUploadResponse)
async def upload_image(file: UploadFile = File(...)):
    """Upload a raw product image to Azure Blob Storage."""
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(400, f"File type {file.content_type} not supported. Use JPEG, PNG, or WebP.")

    data = await file.read()
    if len(data) > MAX_BYTES:
        raise HTTPException(413, f"File exceeds {settings.max_upload_size_mb} MB limit.")

    metadata = image_processor.get_image_metadata(data)
    blob_url = await azure_blob.upload_image(
        data=data,
        filename=file.filename or f"{uuid.uuid4()}.jpg",
        container=settings.azure_storage_container_images,
        content_type=file.content_type or "image/jpeg",
    )

    return ImageUploadResponse(
        upload_id=str(uuid.uuid4()),
        blob_url=blob_url,
        filename=file.filename or "upload.jpg",
        size_bytes=len(data),
        width=metadata["width"],
        height=metadata["height"],
        format=metadata["format"],
    )


@router.post("/upload-master", response_model=ImageUploadResponse)
async def upload_master_image(file: UploadFile = File(...)):
    """Upload a master reference image."""
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(400, "Unsupported file type.")

    data = await file.read()
    metadata = image_processor.get_image_metadata(data)

    blob_url = await azure_blob.upload_image(
        data=data,
        filename=file.filename or f"{uuid.uuid4()}.jpg",
        container=settings.azure_storage_container_master,
        content_type=file.content_type or "image/jpeg",
    )

    return ImageUploadResponse(
        upload_id=str(uuid.uuid4()),
        blob_url=blob_url,
        filename=file.filename or "master.jpg",
        size_bytes=len(data),
        width=metadata["width"],
        height=metadata["height"],
        format=metadata["format"],
    )


@router.get("/metadata")
async def get_image_metadata(blob_url: str):
    """Get metadata for an image stored in blob storage."""
    try:
        data = await azure_blob.download_image(blob_url)
        return image_processor.get_image_metadata(data)
    except Exception as e:
        raise HTTPException(404, f"Image not found: {str(e)}")


@router.get("/measure")
async def measure_image(blob_url: str):
    """Detect and return element bounding boxes for an image."""
    try:
        data = await azure_blob.download_image(blob_url)
        img = image_processor.load_image_from_bytes(data)
        measurements = image_processor.measure_elements(img)
        sharpness = image_processor.compute_sharpness_score(data)
        return {
            "measurements": measurements,
            "sharpness_score": sharpness,
            "width": img.width,
            "height": img.height,
        }
    except Exception as e:
        raise HTTPException(500, f"Measurement failed: {str(e)}")
