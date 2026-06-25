from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from enum import Enum
from datetime import datetime
import uuid


# ── Enums ────────────────────────────────────────────────────────────────────

class JobStatus(str, Enum):
    PENDING = "pending"
    QUEUED = "queued"
    PROCESSING = "processing"
    REVIEW = "review"
    COMPLETED = "completed"
    FAILED = "failed"


class ValidationStatus(str, Enum):
    PASS = "pass"
    FAIL = "fail"
    WARNING = "warning"
    PENDING = "pending"
    SKIPPED = "skipped"


class LLMProvider(str, Enum):
    GEMINI = "gemini"
    CLAUDE = "claude"
    OPENAI = "openai"
    HUGGINGFACE = "huggingface"
    AUTO = "auto"


class SegmentationModel(str, Enum):
    SAM2 = "sam2"
    SAM3 = "sam3"
    EFFICIENT_SAM = "efficient_sam"
    MOBILE_SAM = "mobile_sam"
    GROUNDED_SAM = "grounded_sam"
    PIXEL_SAM = "pixel_sam"
    AUTO = "auto"


class ProcessingMode(str, Enum):
    SINGLE = "single"
    BATCH = "batch"


class ReviewAction(str, Enum):
    APPROVE = "approve"
    REJECT = "reject"
    REQUEST_CHANGES = "request_changes"


# ── SKU ──────────────────────────────────────────────────────────────────────

class SKUBase(BaseModel):
    sku_id: str
    name: str
    brand: str
    category: str
    description: Optional[str] = None
    tags: List[str] = []


class SKUCreate(SKUBase):
    pass


class SKU(SKUBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    master_image_url: Optional[str] = None
    master_version: str = "v0.0"
    ai_score: int = 0
    platform_coverage: int = 0
    variants: int = 0
    status: str = "active"
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    class Config:
        from_attributes = True


# ── Platform ─────────────────────────────────────────────────────────────────

class PlatformSpec(BaseModel):
    id: str
    name: str
    abbr: str
    color: str
    dimensions: str
    max_file_size_mb: int
    bg_rule: str
    aspect_ratio: str
    min_resolution: int = 72
    file_formats: List[str] = ["jpg", "png", "webp"]
    enabled: bool = True


# ── Validation Criteria ───────────────────────────────────────────────────────

class CriterionBase(BaseModel):
    code: str
    name: str
    category: str
    description: str
    applicable_platforms: List[str]
    weight: int = Field(ge=1, le=10)
    auto_fixable: bool = False
    target_value: Optional[str] = None
    tolerance: Optional[str] = None


class CriterionCreate(CriterionBase):
    pass


class Criterion(CriterionBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=datetime.utcnow)

    class Config:
        from_attributes = True


# ── Validation Result ─────────────────────────────────────────────────────────

class ValidationResult(BaseModel):
    criterion_id: str
    criterion_name: str
    status: ValidationStatus
    score: float = 0.0
    actual_value: Optional[str] = None
    expected_value: Optional[str] = None
    message: Optional[str] = None
    auto_fixed: bool = False
    llm_explanation: Optional[str] = None


class PlatformValidation(BaseModel):
    platform_id: str
    platform_name: str
    overall_score: float
    status: ValidationStatus
    results: List[ValidationResult] = []
    pass_count: int = 0
    fail_count: int = 0
    warning_count: int = 0


# ── Processing Job ────────────────────────────────────────────────────────────

class JobCreate(BaseModel):
    sku_id: str
    platform_ids: List[str]
    mode: ProcessingMode = ProcessingMode.SINGLE
    llm_provider: LLMProvider = LLMProvider.AUTO
    seg_model: SegmentationModel = SegmentationModel.AUTO
    criteria_set_id: Optional[str] = None
    auto_fix: bool = True
    send_to_review: bool = False
    notes: Optional[str] = None


class Job(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    sku_id: str
    sku_name: str
    platform_ids: List[str]
    mode: ProcessingMode
    status: JobStatus = JobStatus.PENDING
    progress: float = 0.0
    llm_provider: LLMProvider
    seg_model: SegmentationModel
    raw_image_url: Optional[str] = None
    processed_image_url: Optional[str] = None
    overall_score: Optional[float] = None
    platform_results: List[PlatformValidation] = []
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    error_message: Optional[str] = None

    class Config:
        from_attributes = True


# ── Image Upload ──────────────────────────────────────────────────────────────

class ImageUploadResponse(BaseModel):
    upload_id: str
    blob_url: str
    filename: str
    size_bytes: int
    width: int
    height: int
    format: str


# ── LLM Orchestration ────────────────────────────────────────────────────────

class LLMModelRecommendation(BaseModel):
    sku_id: str
    platform_id: str
    recommended_llm: LLMProvider
    recommended_seg_model: SegmentationModel
    confidence: float
    reasoning: str
    historical_pass_rate: float
    historical_job_count: int


class OrchestrationRequest(BaseModel):
    sku_id: str
    platform_ids: List[str]
    image_url: str
    criteria_ids: List[str]
    llm_provider: LLMProvider = LLMProvider.AUTO
    seg_model: SegmentationModel = SegmentationModel.AUTO


class OrchestrationResult(BaseModel):
    job_id: str
    sku_id: str
    selected_llm: LLMProvider
    selected_seg_model: SegmentationModel
    correction_prompts: List[str]
    agent_log: List[Dict[str, Any]]
    platform_results: List[PlatformValidation]
    overall_score: float
    processing_time_seconds: float
    corrected_image_b64: Optional[str] = None  # base64 JPEG of the corrected image


# ── Human Review ──────────────────────────────────────────────────────────────

class ReviewItem(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    job_id: str
    sku_id: str
    sku_name: str
    mode: ProcessingMode
    priority: str = "Medium"
    ai_score: float
    platform_count: int
    raw_image_url: Optional[str] = None
    processed_image_url: Optional[str] = None
    master_image_url: Optional[str] = None
    platform_results: List[PlatformValidation] = []
    reviewer_id: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)


class ReviewDecision(BaseModel):
    action: ReviewAction
    comments: Optional[str] = None
    correction_instructions: Optional[str] = None
    reviewer_id: str


# ── Batch Processing ─────────────────────────────────────────────────────────

class BatchJobCreate(BaseModel):
    sku_ids: List[str]
    platform_ids: List[str]
    llm_provider: LLMProvider = LLMProvider.AUTO
    seg_model: SegmentationModel = SegmentationModel.AUTO
    criteria_set_id: Optional[str] = None
    auto_fix: bool = True
    send_to_review: bool = False
    priority: str = "normal"


class BatchJob(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    sku_ids: List[str]
    platform_ids: List[str]
    status: JobStatus = JobStatus.PENDING
    total_images: int = 0
    processed_images: int = 0
    failed_images: int = 0
    progress: float = 0.0
    job_ids: List[str] = []
    created_at: datetime = Field(default_factory=datetime.utcnow)
    estimated_completion_seconds: Optional[int] = None


# ── Storage / Versioning ─────────────────────────────────────────────────────

class ImageVersion(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    sku_id: str
    platform_id: str
    version: int
    label: str
    blob_url: str
    blob_key: str
    size_bytes: int
    ai_score: Optional[float] = None
    status: ValidationStatus = ValidationStatus.PENDING
    author: str = "AI Auto"
    is_final: bool = False
    description: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)


# ── Master Image Generation ───────────────────────────────────────────────────

class GenerationRequest(BaseModel):
    sku_id: str
    prompt: str
    style: str = "Product Photo"
    model: str = "DALL-E 3"
    platform_ids: List[str] = []
    reference_image_urls: List[str] = []
    num_variations: int = 4


class GeneratedImage(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    sku_id: str
    prompt: str
    image_url: str
    model: str
    ai_score: Optional[float] = None
    platform_scores: Dict[str, float] = {}
    created_at: datetime = Field(default_factory=datetime.utcnow)


# ── Rule Extraction ───────────────────────────────────────────────────────────

class RuleExtractionRequest(BaseModel):
    source_type: str  # "excel", "csv", "text", "database"
    content: Optional[str] = None
    file_url: Optional[str] = None
    db_connection: Optional[str] = None
    db_query: Optional[str] = None


class RuleExtractionResult(BaseModel):
    extraction_id: str
    source_type: str
    criteria_count: int
    criteria: List[CriterionCreate]
    platforms_detected: List[str]
    confidence: float
    raw_text_sample: str


# ── Measurement ───────────────────────────────────────────────────────────────

class ElementMeasurement(BaseModel):
    element: str
    raw_value: str
    processed_value: str
    delta: str
    delta_pct: float
    status: ValidationStatus


class MeasurementReport(BaseModel):
    job_id: str
    sku_id: str
    platform_id: str
    raw_image_url: str
    processed_image_url: str
    overall_score: float
    measurements: List[ElementMeasurement]
    llm_insights: List[str]
    created_at: datetime = Field(default_factory=datetime.utcnow)


# ── Analytics / Reports ───────────────────────────────────────────────────────

class DashboardStats(BaseModel):
    total_images_processed: int
    images_corrected_today: int
    platform_pass_rate: float
    active_jobs: int
    pending_review: int
    total_skus: int
    processing_trends: List[Dict[str, Any]]
    platform_performance: List[Dict[str, Any]]
    top_skus: List[Dict[str, Any]]
    recent_activity: List[Dict[str, Any]]


# ── Generic Responses ─────────────────────────────────────────────────────────

class SuccessResponse(BaseModel):
    success: bool = True
    message: str
    data: Optional[Any] = None


class PaginatedResponse(BaseModel):
    items: List[Any]
    total: int
    page: int
    page_size: int
    pages: int
