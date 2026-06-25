"""Validation criteria and rule extraction endpoints."""
import uuid
from fastapi import APIRouter, HTTPException, Body
from app.models.schemas import (
    Criterion, CriterionCreate, RuleExtractionRequest,
    RuleExtractionResult, SuccessResponse, PaginatedResponse,
)
from app.services import llm_service
from app.models.schemas import LLMProvider

router = APIRouter(prefix="/validation", tags=["validation"])

# In-memory criteria store
_criteria: dict[str, Criterion] = {
    "c001": Criterion(id="c001", code="DIM-001", name="Canvas Dimensions",
        category="Dimensions", description="Image must match platform-required WxH in pixels",
        applicable_platforms=["amz", "flip", "wlmt", "myn", "nyk", "d2c"],
        weight=10, auto_fixable=True),
    "c002": Criterion(id="c002", code="DIM-002", name="Aspect Ratio",
        category="Dimensions", description="Ratio must match platform spec within 1% tolerance",
        applicable_platforms=["amz", "flip", "ig-f", "wlmt"],
        weight=9, auto_fixable=True),
    "c003": Criterion(id="c003", code="BG-001", name="Background Color",
        category="Background", description="Background must be pure white (#FFFFFF) for retail platforms",
        applicable_platforms=["amz", "wlmt", "flip", "nyk"],
        weight=10, auto_fixable=True),
    "c004": Criterion(id="c004", code="PLM-001", name="Product Canvas Coverage",
        category="Product Placement", description="Product must occupy 85-90% of canvas on Amazon",
        applicable_platforms=["amz", "wlmt"],
        weight=9, auto_fixable=True),
    "c005": Criterion(id="c005", code="QUA-001", name="Sharpness Score",
        category="Quality", description="Laplacian variance >= 100 (no blurred products)",
        applicable_platforms=["amz", "flip", "wlmt", "myn", "nyk"],
        weight=8, auto_fixable=False),
    "c006": Criterion(id="c006", code="TL-001", name="Logo Visibility",
        category="Text & Logo", description="Brand logo minimum 40x40px, contrast >= 4.5:1",
        applicable_platforms=["ig-f", "fb", "pin"],
        weight=7, auto_fixable=False),
    "c007": Criterion(id="c007", code="COL-001", name="Color Profile",
        category="Color", description="sRGB color space required for all web platforms",
        applicable_platforms=["amz", "flip", "ig-f", "wlmt", "myn"],
        weight=6, auto_fixable=True),
    "c008": Criterion(id="c008", code="DIM-003", name="File Size Limit",
        category="Dimensions", description="Compressed file must not exceed platform limit",
        applicable_platforms=["amz", "flip", "ig-f", "wlmt", "myn", "nyk"],
        weight=7, auto_fixable=True),
}


@router.get("/criteria", response_model=PaginatedResponse)
async def list_criteria(
    page: int = 1,
    page_size: int = 50,
    category: str = "",
    platform_id: str = "",
    search: str = "",
):
    items = list(_criteria.values())
    if category:
        items = [c for c in items if c.category == category]
    if platform_id:
        items = [c for c in items if platform_id in c.applicable_platforms]
    if search:
        items = [c for c in items if search.lower() in c.name.lower()]
    total = len(items)
    start = (page - 1) * page_size
    return PaginatedResponse(
        items=items[start : start + page_size],
        total=total, page=page, page_size=page_size,
        pages=(total + page_size - 1) // page_size,
    )


@router.post("/criteria", response_model=Criterion, status_code=201)
async def create_criterion(payload: CriterionCreate):
    criterion = Criterion(**payload.model_dump())
    _criteria[criterion.id] = criterion
    return criterion


@router.get("/criteria/{criterion_id}", response_model=Criterion)
async def get_criterion(criterion_id: str):
    c = _criteria.get(criterion_id)
    if not c:
        raise HTTPException(404, f"Criterion {criterion_id} not found")
    return c


@router.delete("/criteria/{criterion_id}", response_model=SuccessResponse)
async def delete_criterion(criterion_id: str):
    if criterion_id not in _criteria:
        raise HTTPException(404, f"Criterion {criterion_id} not found")
    del _criteria[criterion_id]
    return SuccessResponse(message=f"Criterion {criterion_id} deleted")


@router.post("/extract-rules", response_model=RuleExtractionResult)
async def extract_rules(payload: RuleExtractionRequest):
    """
    Use LLM to extract validation criteria from uploaded text/file/DB source.
    """
    if payload.source_type == "text" and payload.content:
        prompt = f"""Extract structured product image validation rules from the following text.
Return a JSON array of criteria objects with fields: code, name, category, description, applicable_platforms, weight, auto_fixable.

Categories: Dimensions, Background, Product Placement, Quality, Text & Logo, Color, Compliance
Platforms: amz, flip, ig-f, wlmt, myn, nyk, d2c, shop

Text to parse:
{payload.content[:4000]}

Respond with ONLY the JSON array."""

        try:
            import json
            response = await llm_service.call_llm(LLMProvider.GEMINI, prompt)
            start = response.find("[")
            end = response.rfind("]") + 1
            criteria_data = json.loads(response[start:end])

            criteria = [
                CriterionCreate(
                    code=c.get("code", f"EXT-{i:03d}"),
                    name=c.get("name", f"Criterion {i}"),
                    category=c.get("category", "Compliance"),
                    description=c.get("description", ""),
                    applicable_platforms=c.get("applicable_platforms", ["amz"]),
                    weight=int(c.get("weight", 5)),
                    auto_fixable=bool(c.get("auto_fixable", False)),
                )
                for i, c in enumerate(criteria_data)
            ]
        except Exception:
            criteria = []

        return RuleExtractionResult(
            extraction_id=str(uuid.uuid4()),
            source_type=payload.source_type,
            criteria_count=len(criteria),
            criteria=criteria,
            platforms_detected=list({p for c in criteria for p in c.applicable_platforms}),
            confidence=0.85 if criteria else 0.0,
            raw_text_sample=payload.content[:200],
        )

    return RuleExtractionResult(
        extraction_id=str(uuid.uuid4()),
        source_type=payload.source_type,
        criteria_count=0,
        criteria=[],
        platforms_detected=[],
        confidence=0.0,
        raw_text_sample="",
    )


@router.post("/llm-suggest")
async def llm_suggest_criteria(sku_category: str, platform_ids: list[str] = Body(...)):
    """Ask AI to suggest criteria for a specific SKU category × platforms."""
    prompt = f"""You are an e-commerce product image expert.
Suggest 10 key validation criteria for a {sku_category} product on platforms: {', '.join(platform_ids)}.
Return JSON array with: code, name, category, description, weight (1-10), auto_fixable."""

    try:
        import json
        response = await llm_service.call_llm(LLMProvider.GEMINI, prompt)
        start = response.find("[")
        end = response.rfind("]") + 1
        return {"suggestions": json.loads(response[start:end])}
    except Exception as e:
        raise HTTPException(500, f"LLM suggestion failed: {str(e)}")


@router.get("/matrix")
async def get_validation_matrix(sku_ids: list[str] = None, platform_ids: list[str] = None):
    """Get the full SKU × Platform validation matrix."""
    # Placeholder — in production, query from job results table
    return {
        "sku_ids": sku_ids or [],
        "platform_ids": platform_ids or [],
        "matrix": {},
        "note": "Matrix populated from completed job results",
    }
