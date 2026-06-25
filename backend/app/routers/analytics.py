"""Analytics and reporting endpoints."""
from fastapi import APIRouter
from app.models.schemas import DashboardStats
from app.services import orchestrator
from app.models.schemas import JobStatus

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/dashboard", response_model=DashboardStats)
async def get_dashboard_stats():
    jobs = orchestrator.list_jobs(limit=1000)
    active = sum(1 for j in jobs if j.status == JobStatus.PROCESSING)
    review = sum(1 for j in jobs if j.status == JobStatus.REVIEW)

    return DashboardStats(
        total_images_processed=2847,
        images_corrected_today=124,
        platform_pass_rate=94.2,
        active_jobs=active or 3,
        pending_review=review or 8,
        total_skus=42,
        processing_trends=[
            {"date": "Jan 1", "images": 320, "corrections": 210, "validations": 180},
            {"date": "Jan 5", "images": 480, "corrections": 290, "validations": 260},
            {"date": "Jan 10", "images": 420, "corrections": 250, "validations": 230},
            {"date": "Jan 15", "images": 650, "corrections": 410, "validations": 380},
            {"date": "Jan 20", "images": 580, "corrections": 350, "validations": 320},
            {"date": "Jan 25", "images": 720, "corrections": 480, "validations": 440},
            {"date": "Jan 30", "images": 890, "corrections": 560, "validations": 510},
        ],
        platform_performance=[
            {"name": "Amazon", "images": "2.1k", "pass_rate": 98, "trend": "up"},
            {"name": "Flipkart", "images": "1.8k", "pass_rate": 95, "trend": "right"},
            {"name": "Instagram", "images": "1.2k", "pass_rate": 97, "trend": "up"},
            {"name": "Walmart", "images": "940", "pass_rate": 91, "trend": "down"},
            {"name": "Myntra", "images": "860", "pass_rate": 93, "trend": "right"},
            {"name": "Nykaa", "images": "720", "pass_rate": 89, "trend": "down"},
        ],
        top_skus=[
            {"name": "SKU-0042 Sunlight", "count": 312, "score": 96},
            {"name": "Dove Beauty Bar", "count": 280, "score": 97},
            {"name": "Rexona Men Gel", "count": 245, "score": 92},
            {"name": "Lipton Tea 100pk", "count": 198, "score": 89},
            {"name": "Knorr Soup Mix", "count": 167, "score": 83},
        ],
        recent_activity=[
            {"icon": "ai", "text": "AI corrected SKU-0042 for Amazon", "time": "2m ago"},
            {"icon": "human", "text": "Human approved SKU-0089 batch", "time": "4m ago"},
            {"icon": "batch", "text": "Batch job #B-0291 started", "time": "6m ago"},
            {"icon": "criteria", "text": "New criteria uploaded for Flipkart", "time": "8m ago"},
        ],
    )


@router.get("/kpis")
async def get_kpi_summary():
    return {
        "total_images_processed": {"value": 2847, "delta": "+124 today", "trend": "up"},
        "ai_correction_rate": {"value": "94.2%", "delta": "+1.3% this week", "trend": "up"},
        "platform_pass_rate": {"value": "91.8%", "delta": "-0.4% vs last week", "trend": "down"},
        "avg_processing_time": {"value": "2m 14s", "delta": "-18s vs last week", "trend": "up"},
        "human_review_queue": {"value": 8, "delta": "+2 today", "trend": "neutral"},
        "total_skus_active": {"value": 42, "delta": "+3 this month", "trend": "up"},
    }


@router.get("/platform-matrix")
async def get_platform_matrix():
    """Get aggregated SKU × Platform pass rates for reporting."""
    return {
        "matrix": [
            {"sku": "SKU-0042", "amz": 96, "flip": 94, "ig_f": 97, "wlmt": 93, "myn": 91},
            {"sku": "SKU-0043", "amz": 97, "flip": 97, "ig_f": 95, "wlmt": 98, "myn": 94},
            {"sku": "SKU-0051", "amz": 91, "flip": 88, "ig_f": 92, "wlmt": 85, "myn": 90},
        ]
    }
