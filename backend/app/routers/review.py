"""Human expert review queue endpoints."""
import uuid
from datetime import datetime
from fastapi import APIRouter, HTTPException
from app.models.schemas import (
    ReviewItem, ReviewDecision, ReviewAction, JobStatus, SuccessResponse, ProcessingMode,
)
from app.services import orchestrator

router = APIRouter(prefix="/review", tags=["review"])

# In-memory review queue
_review_queue: dict[str, ReviewItem] = {
    "rev-001": ReviewItem(
        id="rev-001", job_id="JOB-2847", sku_id="SKU-0042",
        sku_name="Sunlight Dish 500ml", mode=ProcessingMode.SINGLE,
        priority="High", ai_score=96, platform_count=16,
        raw_image_url="https://images.unsplash.com/photo-1585232350449-a2f57cde3515?w=400&h=400&fit=crop",
    ),
    "rev-002": ReviewItem(
        id="rev-002", job_id="JOB-2846", sku_id="SKU-0043",
        sku_name="Dove Beauty Bar", mode=ProcessingMode.BATCH,
        priority="Medium", ai_score=92, platform_count=12,
    ),
    "rev-003": ReviewItem(
        id="rev-003", job_id="JOB-2845", sku_id="SKU-0051",
        sku_name="Dove Body Wash", mode=ProcessingMode.SINGLE,
        priority="High", ai_score=88, platform_count=16,
    ),
}

_audit_trail: dict[str, list[dict]] = {}


@router.get("", response_model=list[ReviewItem])
async def list_review_items(
    mode: str = None,
    priority: str = None,
):
    items = list(_review_queue.values())
    if mode:
        items = [i for i in items if i.mode.value == mode]
    if priority:
        items = [i for i in items if i.priority == priority]
    return sorted(items, key=lambda x: {"High": 0, "Medium": 1, "Low": 2}.get(x.priority, 3))


@router.get("/{review_id}", response_model=ReviewItem)
async def get_review_item(review_id: str):
    item = _review_queue.get(review_id)
    if not item:
        raise HTTPException(404, f"Review item {review_id} not found")
    return item


@router.post("/{review_id}/decide", response_model=SuccessResponse)
async def submit_review_decision(review_id: str, decision: ReviewDecision):
    """Submit an approve / reject / request-changes decision."""
    item = _review_queue.get(review_id)
    if not item:
        raise HTTPException(404, f"Review item {review_id} not found")

    # Record audit trail entry
    if review_id not in _audit_trail:
        _audit_trail[review_id] = []

    _audit_trail[review_id].append(
        {
            "action": decision.action.value,
            "reviewer_id": decision.reviewer_id,
            "comments": decision.comments,
            "timestamp": datetime.utcnow().isoformat(),
        }
    )

    # Update related job status
    job = orchestrator.get_job(item.job_id)
    if job:
        if decision.action == ReviewAction.APPROVE:
            job.status = JobStatus.COMPLETED
        elif decision.action == ReviewAction.REJECT:
            job.status = JobStatus.FAILED
            job.error_message = decision.comments
        orchestrator._jobs[job.id] = job

    if decision.action == ReviewAction.APPROVE:
        del _review_queue[review_id]
        return SuccessResponse(message="Image approved and moved to storage.")
    elif decision.action == ReviewAction.REJECT:
        del _review_queue[review_id]
        return SuccessResponse(message="Image rejected.")
    else:
        item.reviewer_id = decision.reviewer_id
        _review_queue[review_id] = item
        return SuccessResponse(message="Changes requested. Item remains in queue.")


@router.get("/{review_id}/audit")
async def get_audit_trail(review_id: str):
    return {"review_id": review_id, "trail": _audit_trail.get(review_id, [])}


@router.post("/{review_id}/assign", response_model=SuccessResponse)
async def assign_reviewer(review_id: str, reviewer_id: str):
    item = _review_queue.get(review_id)
    if not item:
        raise HTTPException(404, f"Review item {review_id} not found")
    item.reviewer_id = reviewer_id
    _review_queue[review_id] = item
    return SuccessResponse(message=f"Assigned to {reviewer_id}")
