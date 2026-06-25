"""AI Orchestrator — coordinates LLM + segmentation for a processing job."""
import asyncio
import time
import uuid
from typing import Optional
from app.models.schemas import (
    Job, JobStatus, LLMProvider, SegmentationModel,
    PlatformValidation, ValidationStatus, OrchestrationResult,
)
from app.services import llm_service, image_processor


# In-memory job store (replace with Redis/DB in production)
_jobs: dict[str, Job] = {}
_agent_logs: dict[str, list[dict]] = {}


def get_job(job_id: str) -> Optional[Job]:
    return _jobs.get(job_id)


def get_agent_log(job_id: str) -> list[dict]:
    return _agent_logs.get(job_id, [])


def list_jobs(limit: int = 50, status: Optional[JobStatus] = None) -> list[Job]:
    jobs = list(_jobs.values())
    if status:
        jobs = [j for j in jobs if j.status == status]
    return sorted(jobs, key=lambda j: j.created_at, reverse=True)[:limit]


def _log(job_id: str, step: str, detail: str, entry_type: str = "info") -> None:
    from datetime import datetime
    if job_id not in _agent_logs:
        _agent_logs[job_id] = []
    _agent_logs[job_id].append(
        {
            "time": datetime.utcnow().strftime("%H:%M:%S"),
            "step": step,
            "detail": detail,
            "type": entry_type,
        }
    )


async def select_models(
    sku_category: str,
    platform_id: str,
    criteria_categories: list[str],
    preferred_llm: LLMProvider = LLMProvider.AUTO,
    preferred_seg: SegmentationModel = SegmentationModel.AUTO,
) -> tuple[LLMProvider, SegmentationModel]:
    """Select optimal LLM + segmentation model combination."""
    if preferred_llm != LLMProvider.AUTO and preferred_seg != SegmentationModel.AUTO:
        return preferred_llm, preferred_seg

    # Rule-based selection when no preference given
    llm = preferred_llm
    seg = preferred_seg

    if llm == LLMProvider.AUTO:
        if "Text & Logo" in criteria_categories or "Compliance" in criteria_categories:
            llm = LLMProvider.OPENAI
        elif "Color" in criteria_categories:
            llm = LLMProvider.OPENAI
        else:
            llm = LLMProvider.OPENAI  # Default to GPT-4o (Azure OpenAI configured)

    if seg == SegmentationModel.AUTO:
        if "Text & Logo" in criteria_categories:
            seg = SegmentationModel.GROUNDED_SAM
        elif sku_category in ("Personal Care", "Food & Bev"):
            seg = SegmentationModel.SAM3  # SAM-3 for highest-accuracy categories
        elif "Background" in criteria_categories or "Product Placement" in criteria_categories:
            seg = SegmentationModel.SAM3  # SAM-3 for precise boundary detection
        else:
            seg = SegmentationModel.SAM2

    return llm, seg


async def run_job(
    job: Job,
    image_bytes: bytes,
    criteria: list[dict],
    platform_specs: list[dict],
) -> OrchestrationResult:
    """Full orchestration pipeline for a single/batch image job."""
    job_id = job.id
    start_time = time.time()

    # Update status to processing
    job.status = JobStatus.PROCESSING
    job.progress = 0.05
    _jobs[job_id] = job

    _log(job_id, "CONTEXT LOADED", f"Starting job for {job.sku_name}. {len(criteria)} criteria, {len(platform_specs)} platforms.")

    # Step 1: Select models
    criteria_categories = list({c.get("category", "") for c in criteria})
    llm, seg = await select_models(
        sku_category="",
        platform_id=job.platform_ids[0] if job.platform_ids else "",
        criteria_categories=criteria_categories,
        preferred_llm=job.llm_provider,
        preferred_seg=job.seg_model,
    )
    job.llm_provider = llm
    job.seg_model = seg
    job.progress = 0.15

    _log(job_id, "MODEL ASSIGNMENT", f"Selected LLM: {llm.value}, Segmentation: {seg.value}. Rationale: best for {', '.join(criteria_categories[:3])}.")

    # Step 2: Analyze image
    _log(job_id, "IMAGE ANALYSIS", "Analyzing image dimensions, color profile, and product placement.")
    metadata = image_processor.get_image_metadata(image_bytes)
    img_b64 = image_processor.bytes_to_base64(image_bytes)
    job.progress = 0.30

    # Step 3: Validate per platform
    platform_results: list[PlatformValidation] = []
    total_score = 0.0

    for i, spec in enumerate(platform_specs):
        _log(
            job_id,
            "EXECUTING",
            f"Running {len(criteria)} criteria checks for {spec.get('name', spec.get('id', ''))} using {llm.value}.",
            "active",
        )

        try:
            validation_results = await llm_service.validate_image_against_criteria(
                image_base64=img_b64,
                criteria=criteria,
                platform_name=spec.get("name", spec.get("id", "")),
                provider=llm,
            )
        except Exception as e:
            _log(job_id, "ERROR", f"Validation failed for {spec.get('name', '')}: {str(e)}", "error")
            validation_results = []

        pass_count = sum(1 for r in validation_results if r.status == ValidationStatus.PASS)
        fail_count = sum(1 for r in validation_results if r.status == ValidationStatus.FAIL)
        warn_count = sum(1 for r in validation_results if r.status == ValidationStatus.WARNING)

        if validation_results:
            plat_score = (
                sum(r.score for r in validation_results) / len(validation_results)
            )
        else:
            plat_score = 0.0

        overall_status = (
            ValidationStatus.PASS
            if fail_count == 0
            else ValidationStatus.WARNING
            if fail_count <= 2
            else ValidationStatus.FAIL
        )

        platform_results.append(
            PlatformValidation(
                platform_id=spec.get("id", ""),
                platform_name=spec.get("name", spec.get("id", "")),
                overall_score=plat_score,
                status=overall_status,
                results=validation_results,
                pass_count=pass_count,
                fail_count=fail_count,
                warning_count=warn_count,
            )
        )
        total_score += plat_score
        job.progress = 0.30 + 0.55 * ((i + 1) / len(platform_specs))
        _jobs[job_id] = job

    # Step 4: Generate correction prompts for any failures
    all_failures = [
        {"name": r.criterion_name, "message": r.message}
        for pv in platform_results
        for r in pv.results
        if r.status == ValidationStatus.FAIL
    ]

    correction_prompts: list[str] = []
    if all_failures:
        _log(job_id, "CORRECTION", f"Generating correction prompts for {len(all_failures)} failures.")
        try:
            correction_prompts = await llm_service.generate_correction_prompts(
                sku_name=job.sku_name,
                platform=platform_specs[0].get("name", "") if platform_specs else "",
                failing_criteria=all_failures[:10],
                provider=llm,
            )
        except Exception:
            correction_prompts = []

    # Finalise
    overall_score = total_score / len(platform_results) if platform_results else 0.0
    job.platform_results = platform_results
    job.overall_score = overall_score
    job.status = JobStatus.REVIEW if all_failures else JobStatus.COMPLETED
    job.progress = 1.0
    from datetime import datetime
    job.completed_at = datetime.utcnow()
    _jobs[job_id] = job

    _log(
        job_id,
        "COMPLETED",
        f"Job finished. Overall score: {overall_score:.1f}/100. Platforms: {len(platform_results)}. Failures: {len(all_failures)}.",
    )

    return OrchestrationResult(
        job_id=job_id,
        sku_id=job.sku_id,
        selected_llm=llm,
        selected_seg_model=seg,
        correction_prompts=correction_prompts,
        agent_log=get_agent_log(job_id),
        platform_results=platform_results,
        overall_score=overall_score,
        processing_time_seconds=time.time() - start_time,
    )
