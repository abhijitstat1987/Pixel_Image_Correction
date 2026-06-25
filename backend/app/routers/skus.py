"""SKU management endpoints."""
import uuid
from fastapi import APIRouter, HTTPException
from app.models.schemas import SKU, SKUCreate, PaginatedResponse, SuccessResponse

router = APIRouter(prefix="/skus", tags=["skus"])

# In-memory store (replace with Azure SQL / PostgreSQL in production)
_skus: dict[str, SKU] = {
    "SKU-0042": SKU(
        id="SKU-0042", sku_id="SKU-0042", name="Sunlight Dish 500ml",
        brand="Unilever", category="Homecare",
        master_image_url="https://images.unsplash.com/photo-1585232350449-a2f57cde3515?w=300&h=300&fit=crop",
        master_version="v1.3", ai_score=96, platform_coverage=87,
    ),
    "SKU-0043": SKU(
        id="SKU-0043", sku_id="SKU-0043", name="Dove Beauty Bar",
        brand="Unilever", category="Personal Care",
        master_image_url="https://images.unsplash.com/photo-1556228578-0d85b1a4d571?w=300&h=300&fit=crop",
        master_version="v3.1", ai_score=97, platform_coverage=100,
    ),
    "SKU-0051": SKU(
        id="SKU-0051", sku_id="SKU-0051", name="Dove Body Wash 500ml",
        brand="Unilever", category="Personal Care",
        master_image_url="https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=300&h=300&fit=crop",
        master_version="v1.0", ai_score=91, platform_coverage=75,
    ),
    "SKU-0061": SKU(
        id="SKU-0061", sku_id="SKU-0061", name="Rexona Women",
        brand="Unilever", category="Deodorant",
        master_image_url="https://images.unsplash.com/photo-1526947425960-945c6e72858f?w=300&h=300&fit=crop",
        master_version="v2.1", ai_score=78, platform_coverage=44,
    ),
    "SKU-0071": SKU(
        id="SKU-0071", sku_id="SKU-0071", name="Lipton Tea 100pk",
        brand="Unilever", category="Food & Bev",
        master_image_url="https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=300&h=300&fit=crop",
        master_version="v1.0", ai_score=89, platform_coverage=62,
    ),
}


@router.get("", response_model=PaginatedResponse)
async def list_skus(page: int = 1, page_size: int = 20, search: str = ""):
    items = list(_skus.values())
    if search:
        search_lower = search.lower()
        items = [s for s in items if search_lower in s.name.lower() or search_lower in s.sku_id.lower()]
    total = len(items)
    start = (page - 1) * page_size
    return PaginatedResponse(
        items=items[start : start + page_size],
        total=total,
        page=page,
        page_size=page_size,
        pages=(total + page_size - 1) // page_size,
    )


@router.post("", response_model=SKU, status_code=201)
async def create_sku(payload: SKUCreate):
    if payload.sku_id in _skus:
        raise HTTPException(409, f"SKU {payload.sku_id} already exists")
    sku = SKU(**payload.model_dump())
    _skus[sku.sku_id] = sku
    return sku


@router.get("/{sku_id}", response_model=SKU)
async def get_sku(sku_id: str):
    sku = _skus.get(sku_id)
    if not sku:
        raise HTTPException(404, f"SKU {sku_id} not found")
    return sku


@router.put("/{sku_id}", response_model=SKU)
async def update_sku(sku_id: str, payload: SKUCreate):
    if sku_id not in _skus:
        raise HTTPException(404, f"SKU {sku_id} not found")
    existing = _skus[sku_id]
    updated_data = existing.model_dump()
    updated_data.update(payload.model_dump())
    _skus[sku_id] = SKU(**updated_data)
    return _skus[sku_id]


@router.delete("/{sku_id}", response_model=SuccessResponse)
async def delete_sku(sku_id: str):
    if sku_id not in _skus:
        raise HTTPException(404, f"SKU {sku_id} not found")
    del _skus[sku_id]
    return SuccessResponse(message=f"SKU {sku_id} deleted")


@router.get("/{sku_id}/versions")
async def get_sku_versions(sku_id: str):
    """Get version history for a SKU."""
    return {
        "sku_id": sku_id,
        "versions": [
            {"version": "v1.3", "score": 96, "author": "AI Auto", "is_final": True, "created_at": "2024-06-20"},
            {"version": "v1.2", "score": 88, "author": "AI Auto", "is_final": False, "created_at": "2024-06-19"},
            {"version": "v1.1", "score": 72, "author": "Sarah K.", "is_final": False, "created_at": "2024-06-18"},
            {"version": "v1.0", "score": 0, "author": "Upload", "is_final": False, "created_at": "2024-06-17"},
        ],
    }
