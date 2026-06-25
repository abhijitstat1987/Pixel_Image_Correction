"""Single-image and batch processing job endpoints."""
import asyncio
import uuid
from datetime import datetime
from fastapi import APIRouter, HTTPException, BackgroundTasks, UploadFile, File, Form
from app.models.schemas import (
    Job, JobCreate, JobStatus, BatchJob, BatchJobCreate,
    LLMProvider, SegmentationModel, ProcessingMode, SuccessResponse,
)
from app.services import orchestrator, azure_blob, image_processor

router = APIRouter(prefix="/jobs", tags=["jobs"])

# In-memory batch store
_batch_jobs: dict[str, BatchJob] = {}

# Static platform specs (replace with DB lookup in production)
PLATFORM_SPECS = [
    {"id": "amz", "name": "Amazon", "dimensions": "2000×2000", "bg_rule": "Pure white"},
    {"id": "flip", "name": "Flipkart", "dimensions": "1000×1000", "bg_rule": "White/light"},
    {"id": "ig-f", "name": "Instagram Feed", "dimensions": "1080×1080", "bg_rule": "Brand"},
    {"id": "wlmt", "name": "Walmart", "dimensions": "2000×2000", "bg_rule": "Pure white"},
    {"id": "myn", "name": "Myntra", "dimensions": "1080×1440", "bg_rule": "White/light"},
    {"id": "nyk", "name": "Nykaa", "dimensions": "800×800", "bg_rule": "White"},
    {"id": "d2c", "name": "D2C Website", "dimensions": "1200×1200", "bg_rule": "Brand"},
    {"id": "shop", "name": "Shopify", "dimensions": "2048×2048", "bg_rule": "Flexible"},
]

MOCK_CRITERIA = [
    {"id": "c001", "code": "DIM-001", "name": "Canvas Dimensions", "category": "Dimensions",
     "description": "Image must match platform-required WxH", "weight": 10},
    {"id": "c002", "code": "BG-001", "name": "Background Color", "category": "Background",
     "description": "Background must be pure white (#FFFFFF)", "weight": 10},
    {"id": "c003", "code": "PLM-001", "name": "Product Coverage", "category": "Product Placement",
     "description": "Product must occupy 85-90% of canvas", "weight": 9},
    {"id": "c004", "code": "QUA-001", "name": "Sharpness", "category": "Quality",
     "description": "Laplacian variance >= 100", "weight": 8},
    {"id": "c005", "code": "TL-001", "name": "Logo Visibility", "category": "Text & Logo",
     "description": "Brand logo minimum 40x40px, contrast >= 4.5:1", "weight": 7},
]


def _get_platform_specs(platform_ids: list[str]) -> list[dict]:
    return [p for p in PLATFORM_SPECS if p["id"] in platform_ids] or PLATFORM_SPECS[:3]


async def _run_job_background(job: Job, raw_image_bytes: bytes) -> None:
    platform_specs = _get_platform_specs(job.platform_ids)
    try:
        await orchestrator.run_job(job, raw_image_bytes, MOCK_CRITERIA, platform_specs)
    except Exception as e:
        job.status = JobStatus.FAILED
        job.error_message = str(e)
        orchestrator._jobs[job.id] = job


@router.post("", response_model=Job, status_code=201)
async def create_job(payload: JobCreate, background_tasks: BackgroundTasks):
    """Create and queue a single-image processing job."""
    job = Job(
        id=str(uuid.uuid4()),
        sku_id=payload.sku_id,
        sku_name=payload.sku_id,  # Replace with SKU lookup in production
        platform_ids=payload.platform_ids,
        mode=payload.mode,
        llm_provider=payload.llm_provider,
        seg_model=payload.seg_model,
        status=JobStatus.QUEUED,
        started_at=datetime.utcnow(),
    )
    orchestrator._jobs[job.id] = job

    # Queue background processing with a placeholder 1×1 white pixel
    placeholder = (
        b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00"
        b"\xff\xdb\x00C\x00\x08\x06\x06\x07\x06\x05\x08\x07\x07\x07\t\t"
        b"\x08\n\x0c\x14\r\x0c\x0b\x0b\x0c\x19\x12\x13\x0f\x14\x1d\x1a"
        b"\x1f\x1e\x1d\x1a\x1c\x1c $.' \",#\x1c\x1c(7),01444\x1f'9=82<.342\x1e"
        b"\xff\xc0\x00\x0b\x08\x00\x01\x00\x01\x01\x01\x11\x00\xff\xc4\x00"
        b"\x1f\x00\x00\x01\x05\x01\x01\x01\x01\x01\x01\x00\x00\x00\x00\x00"
        b"\x00\x00\x00\x01\x02\x03\x04\x05\x06\x07\x08\t\n\x0b\xff\xc4\x00"
        b"\xb5\x10\x00\x02\x01\x03\x03\x02\x04\x03\x05\x05\x04\x04\x00\x00"
        b"\x01}\x01\x02\x03\x00\x04\x11\x05\x12!1A\x06\x13Qa\x07"
        b'"2\x81\x08\x14B\x91\xa1\xb1\xc1\t#3R\xf0\x15br\xd1'
        b"\n\x16$4\xe1%\xf1\x17\x18\x19\x1a&'()*56789:CDEFGHIJSTUVWXYZcdefghijst"
        b"uvwxyz\x83\x84\x85\x86\x87\x88\x89\x8a\x92\x93\x94\x95\x96\x97\x98"
        b"\x99\x9a\xa2\xa3\xa4\xa5\xa6\xa7\xa8\xa9\xaa\xb2\xb3\xb4\xb5\xb6"
        b"\xb7\xb8\xb9\xba\xc2\xc3\xc4\xc5\xc6\xc7\xc8\xc9\xca\xd2\xd3\xd4"
        b"\xd5\xd6\xd7\xd8\xd9\xda\xe2\xe3\xe4\xe5\xe6\xe7\xe8\xe9\xea\xf2"
        b"\xf3\xf4\xf5\xf6\xf7\xf8\xf9\xfa\xff\xda\x00\x08\x01\x01\x00\x00"
        b"?\x00\xfb\xd5P\x00\x00\x00\x1f\xff\xd9"
    )
    background_tasks.add_task(_run_job_background, job, placeholder)
    return job


@router.get("", response_model=list[Job])
async def list_jobs(status: str = None, limit: int = 50):
    """List all jobs, optionally filtered by status."""
    status_enum = JobStatus(status) if status else None
    return orchestrator.list_jobs(limit=limit, status=status_enum)


@router.get("/{job_id}", response_model=Job)
async def get_job(job_id: str):
    """Get a specific job by ID."""
    job = orchestrator.get_job(job_id)
    if not job:
        raise HTTPException(404, f"Job {job_id} not found")
    return job


@router.get("/{job_id}/agent-log")
async def get_agent_log(job_id: str):
    """Get the AI orchestrator decision log for a job."""
    return {"job_id": job_id, "log": orchestrator.get_agent_log(job_id)}


@router.delete("/{job_id}", response_model=SuccessResponse)
async def cancel_job(job_id: str):
    """Cancel a queued or processing job."""
    job = orchestrator.get_job(job_id)
    if not job:
        raise HTTPException(404, f"Job {job_id} not found")
    if job.status in (JobStatus.COMPLETED, JobStatus.FAILED):
        raise HTTPException(400, "Cannot cancel a completed or failed job")
    job.status = JobStatus.FAILED
    job.error_message = "Cancelled by user"
    orchestrator._jobs[job_id] = job
    return SuccessResponse(message=f"Job {job_id} cancelled")


# ── Batch Jobs ────────────────────────────────────────────────────────────────

@router.post("/batch", response_model=BatchJob, status_code=201)
async def create_batch_job(payload: BatchJobCreate, background_tasks: BackgroundTasks):
    """Create a batch processing job for multiple SKUs × platforms."""
    batch_id = str(uuid.uuid4())
    job_ids: list[str] = []

    # Create individual jobs for each SKU × platform combination
    for sku_id in payload.sku_ids:
        job = Job(
            id=str(uuid.uuid4()),
            sku_id=sku_id,
            sku_name=sku_id,
            platform_ids=payload.platform_ids,
            mode=ProcessingMode.BATCH,
            llm_provider=payload.llm_provider,
            seg_model=payload.seg_model,
            status=JobStatus.QUEUED,
            started_at=datetime.utcnow(),
        )
        orchestrator._jobs[job.id] = job
        job_ids.append(job.id)

    batch = BatchJob(
        id=batch_id,
        sku_ids=payload.sku_ids,
        platform_ids=payload.platform_ids,
        status=JobStatus.PROCESSING,
        total_images=len(payload.sku_ids),
        job_ids=job_ids,
        estimated_completion_seconds=len(job_ids) * 30,
    )
    _batch_jobs[batch_id] = batch
    return batch


@router.post("/process-image")
async def process_image_with_criteria(
    file: UploadFile = File(...),
    sku_id: str = Form("SKU-0042"),
    sku_name: str = Form(""),
    criteria_text: str = Form(""),
    platform_ids: str = Form("amz,flip,ig-f,d2c"),
    llm_provider: str = Form("auto"),
    seg_model: str = Form("sam2"),
):
    """
    Accept a real product image and free-text criteria from the user.
    Run the full LLM validation pipeline and return actual results.
    """
    ALLOWED = {"image/jpeg", "image/png", "image/webp", "image/tiff"}
    if file.content_type not in ALLOWED:
        raise HTTPException(400, f"Unsupported file type: {file.content_type}")

    image_bytes = await file.read()
    if len(image_bytes) > 50 * 1024 * 1024:
        raise HTTPException(413, "Image exceeds 50 MB limit")

    # Parse criteria text into structured criterion dicts
    def _parse_criteria(text: str) -> list[dict]:
        if not text.strip():
            return MOCK_CRITERIA
        lines = [s.strip() for s in text.replace(";", ".").split(".") if len(s.strip()) > 8]
        categories = ["Background", "Dimensions", "Product Placement", "Quality", "Text & Logo", "Color"]
        result = []
        for i, line in enumerate(lines[:12]):
            cat = categories[i % len(categories)]
            result.append({
                "id": f"u{i+1:03d}",
                "code": f"USR-{i+1:03d}",
                "name": line[:60] if len(line) > 60 else line,
                "category": cat,
                "description": line,
                "weight": 8,
            })
        return result or MOCK_CRITERIA

    pid_list = [p.strip() for p in platform_ids.split(",") if p.strip()]
    criteria = _parse_criteria(criteria_text)
    platform_specs = _get_platform_specs(pid_list)

    job = Job(
        id=str(uuid.uuid4()),
        sku_id=sku_id,
        sku_name=sku_name or sku_id,
        platform_ids=pid_list,
        mode=ProcessingMode.SINGLE,
        llm_provider=LLMProvider(llm_provider) if llm_provider in [e.value for e in LLMProvider] else LLMProvider.AUTO,
        seg_model=SegmentationModel(seg_model) if seg_model in [e.value for e in SegmentationModel] else SegmentationModel.SAM2,
        status=JobStatus.QUEUED,
        started_at=datetime.utcnow(),
    )
    orchestrator._jobs[job.id] = job

    # Run synchronously so the caller gets real results immediately
    try:
        result = await orchestrator.run_job(job, image_bytes, criteria, platform_specs)
    except Exception as e:
        raise HTTPException(500, f"Processing failed: {str(e)}")

    return {
        "job_id": result.job_id,
        "sku_id": result.sku_id,
        "overall_score": result.overall_score,
        "selected_llm": result.selected_llm,
        "processing_time_seconds": result.processing_time_seconds,
        "correction_prompts": result.correction_prompts,
        "platform_results": [
            {
                "platform_id": pv.platform_id,
                "platform_name": pv.platform_name,
                "overall_score": pv.overall_score,
                "status": pv.status,
                "pass_count": pv.pass_count,
                "fail_count": pv.fail_count,
                "warning_count": pv.warning_count,
                "results": [
                    {
                        "criterion_name": r.criterion_name,
                        "status": r.status,
                        "score": r.score,
                        "actual_value": r.actual_value,
                        "expected_value": r.expected_value,
                        "message": r.message,
                    }
                    for r in pv.results
                ],
            }
            for pv in result.platform_results
        ],
        "agent_log": result.agent_log,
    }


@router.get("/batch/{batch_id}", response_model=BatchJob)
async def get_batch_job(batch_id: str):
    batch = _batch_jobs.get(batch_id)
    if not batch:
        raise HTTPException(404, f"Batch {batch_id} not found")

    # Update progress from individual jobs
    jobs = [orchestrator.get_job(jid) for jid in batch.job_ids if orchestrator.get_job(jid)]
    if jobs:
        completed = sum(1 for j in jobs if j.status == JobStatus.COMPLETED)
        failed = sum(1 for j in jobs if j.status == JobStatus.FAILED)
        batch.processed_images = completed
        batch.failed_images = failed
        batch.progress = completed / len(jobs)
        if completed + failed == len(jobs):
            batch.status = JobStatus.COMPLETED
    return batch
