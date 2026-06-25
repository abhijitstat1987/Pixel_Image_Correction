"""Platform configuration and specifications endpoints."""
from fastapi import APIRouter, HTTPException
from app.models.schemas import PlatformSpec, SuccessResponse

router = APIRouter(prefix="/platforms", tags=["platforms"])

_platforms: dict[str, PlatformSpec] = {
    p["id"]: PlatformSpec(**p)
    for p in [
        {"id": "amz", "name": "Amazon", "abbr": "AMZ", "color": "#FF9900",
         "dimensions": "2000×2000", "max_file_size_mb": 10, "bg_rule": "Pure white (#FFFFFF)", "aspect_ratio": "1:1"},
        {"id": "flip", "name": "Flipkart", "abbr": "FLIP", "color": "#2874F0",
         "dimensions": "1000×1000", "max_file_size_mb": 5, "bg_rule": "White or light grey", "aspect_ratio": "1:1"},
        {"id": "ig-f", "name": "Instagram Feed", "abbr": "IG-F", "color": "#E1306C",
         "dimensions": "1080×1080", "max_file_size_mb": 8, "bg_rule": "Brand aesthetic", "aspect_ratio": "1:1"},
        {"id": "ig-s", "name": "Instagram Story", "abbr": "IG-S", "color": "#C13584",
         "dimensions": "1080×1920", "max_file_size_mb": 8, "bg_rule": "Full bleed", "aspect_ratio": "9:16"},
        {"id": "fb", "name": "Facebook", "abbr": "FB", "color": "#1877F2",
         "dimensions": "1200×628", "max_file_size_mb": 10, "bg_rule": "Flexible", "aspect_ratio": "1.91:1"},
        {"id": "shop", "name": "Shopify", "abbr": "SHOP", "color": "#96BF48",
         "dimensions": "2048×2048", "max_file_size_mb": 20, "bg_rule": "Flexible", "aspect_ratio": "1:1"},
        {"id": "d2c", "name": "D2C Website", "abbr": "D2C", "color": "#6366F1",
         "dimensions": "1200×1200", "max_file_size_mb": 15, "bg_rule": "Brand", "aspect_ratio": "1:1"},
        {"id": "wlmt", "name": "Walmart", "abbr": "WLMT", "color": "#0071CE",
         "dimensions": "2000×2000", "max_file_size_mb": 5, "bg_rule": "Pure white", "aspect_ratio": "1:1"},
        {"id": "tgrt", "name": "Target", "abbr": "TGRT", "color": "#CC0000",
         "dimensions": "1500×1500", "max_file_size_mb": 5, "bg_rule": "White", "aspect_ratio": "1:1"},
        {"id": "myn", "name": "Myntra", "abbr": "MYN", "color": "#FF3F6C",
         "dimensions": "1080×1440", "max_file_size_mb": 5, "bg_rule": "White/light", "aspect_ratio": "3:4"},
        {"id": "nyk", "name": "Nykaa", "abbr": "NYK", "color": "#FC2779",
         "dimensions": "800×800", "max_file_size_mb": 3, "bg_rule": "White", "aspect_ratio": "1:1"},
        {"id": "bgb", "name": "BigBasket", "abbr": "BGB", "color": "#84C225",
         "dimensions": "800×800", "max_file_size_mb": 3, "bg_rule": "White", "aspect_ratio": "1:1"},
        {"id": "yt", "name": "YouTube", "abbr": "YT", "color": "#FF0000",
         "dimensions": "1280×720", "max_file_size_mb": 10, "bg_rule": "Brand", "aspect_ratio": "16:9"},
        {"id": "tktk", "name": "TikTok", "abbr": "TKTK", "color": "#010101",
         "dimensions": "1080×1920", "max_file_size_mb": 10, "bg_rule": "Full bleed", "aspect_ratio": "9:16"},
        {"id": "pin", "name": "Pinterest", "abbr": "PIN", "color": "#E60023",
         "dimensions": "1000×1500", "max_file_size_mb": 20, "bg_rule": "Lifestyle", "aspect_ratio": "2:3"},
        {"id": "snap", "name": "Snapchat", "abbr": "SNAP", "color": "#FFFC00",
         "dimensions": "1080×1920", "max_file_size_mb": 10, "bg_rule": "Full bleed", "aspect_ratio": "9:16"},
    ]
}


@router.get("", response_model=list[PlatformSpec])
async def list_platforms(enabled_only: bool = False):
    platforms = list(_platforms.values())
    if enabled_only:
        platforms = [p for p in platforms if p.enabled]
    return platforms


@router.get("/{platform_id}", response_model=PlatformSpec)
async def get_platform(platform_id: str):
    p = _platforms.get(platform_id)
    if not p:
        raise HTTPException(404, f"Platform {platform_id} not found")
    return p


@router.patch("/{platform_id}/toggle", response_model=SuccessResponse)
async def toggle_platform(platform_id: str):
    p = _platforms.get(platform_id)
    if not p:
        raise HTTPException(404, f"Platform {platform_id} not found")
    p.enabled = not p.enabled
    return SuccessResponse(
        message=f"Platform {p.name} {'enabled' if p.enabled else 'disabled'}",
        data={"enabled": p.enabled},
    )
