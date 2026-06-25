"""Unit tests for Pydantic schema models in app.models.schemas."""
import pytest
from datetime import datetime
from pydantic import ValidationError
from app.models.schemas import (
    SKU, SKUCreate, SKUBase,
    PlatformSpec,
    CriterionBase, CriterionCreate, Criterion,
    ValidationResult, ValidationStatus,
    Job, JobCreate, JobStatus,
    LLMProvider, SegmentationModel, ProcessingMode,
    BatchJob, BatchJobCreate,
    ImageUploadResponse,
    ReviewItem, ReviewDecision, ReviewAction,
    GenerationRequest, GeneratedImage,
    DashboardStats,
    SuccessResponse, PaginatedResponse,
    OrchestrationRequest,
    ElementMeasurement, MeasurementReport,
    RuleExtractionRequest,
)


# ── Enums ─────────────────────────────────────────────────────────────────────

class TestEnums:
    def test_job_status_values(self):
        assert JobStatus.PENDING == "pending"
        assert JobStatus.COMPLETED == "completed"
        assert JobStatus.FAILED == "failed"

    def test_validation_status_values(self):
        assert ValidationStatus.PASS == "pass"
        assert ValidationStatus.FAIL == "fail"
        assert ValidationStatus.WARNING == "warning"
        assert ValidationStatus.PENDING == "pending"

    def test_llm_provider_values(self):
        assert LLMProvider.GEMINI == "gemini"
        assert LLMProvider.CLAUDE == "claude"
        assert LLMProvider.OPENAI == "openai"
        assert LLMProvider.AUTO == "auto"

    def test_processing_mode_values(self):
        assert ProcessingMode.SINGLE == "single"
        assert ProcessingMode.BATCH == "batch"

    def test_review_action_values(self):
        assert ReviewAction.APPROVE == "approve"
        assert ReviewAction.REJECT == "reject"
        assert ReviewAction.REQUEST_CHANGES == "request_changes"


# ── SKU ───────────────────────────────────────────────────────────────────────

class TestSKUSchema:
    def test_sku_create_minimal(self):
        sku = SKUCreate(sku_id="SKU001", name="Dove Soap", brand="Dove", category="Personal Care")
        assert sku.sku_id == "SKU001"
        assert sku.tags == []

    def test_sku_with_all_fields(self):
        sku = SKUCreate(
            sku_id="SKU002",
            name="Lifebuoy Bar",
            brand="Lifebuoy",
            category="Soap",
            description="Antibacterial soap",
            tags=["soap", "antibacterial"],
        )
        assert "soap" in sku.tags

    def test_sku_model_has_auto_id(self):
        sku = SKU(sku_id="SKU003", name="Test", brand="Brand", category="Cat")
        assert sku.id is not None
        assert len(sku.id) > 0

    def test_sku_model_defaults(self):
        sku = SKU(sku_id="SKU004", name="T", brand="B", category="C")
        assert sku.master_version == "v0.0"
        assert sku.ai_score == 0
        assert sku.status == "active"

    def test_sku_requires_name(self):
        with pytest.raises(ValidationError):
            SKUCreate(sku_id="X", brand="B", category="C")


# ── PlatformSpec ──────────────────────────────────────────────────────────────

class TestPlatformSpec:
    def _make_platform(self, **overrides):
        defaults = dict(
            id="amz", name="Amazon", abbr="AMZ", color="#FF9900",
            dimensions="2000×2000", max_file_size_mb=10,
            bg_rule="Pure white", aspect_ratio="1:1",
        )
        defaults.update(overrides)
        return PlatformSpec(**defaults)

    def test_basic_platform(self):
        p = self._make_platform()
        assert p.id == "amz"
        assert p.enabled is True

    def test_default_file_formats(self):
        p = self._make_platform()
        assert "jpg" in p.file_formats
        assert "png" in p.file_formats

    def test_custom_file_formats(self):
        p = self._make_platform(file_formats=["jpg"])
        assert p.file_formats == ["jpg"]


# ── Criterion ─────────────────────────────────────────────────────────────────

class TestCriterionSchema:
    def _base_data(self, **overrides):
        d = dict(
            code="DIM-001",
            name="Canvas Dimensions",
            category="Dimensions",
            description="Must match platform WxH",
            applicable_platforms=["amz"],
            weight=10,
        )
        d.update(overrides)
        return d

    def test_criterion_create(self):
        c = CriterionCreate(**self._base_data())
        assert c.weight == 10
        assert c.auto_fixable is False

    def test_weight_bounds(self):
        with pytest.raises(ValidationError):
            CriterionCreate(**self._base_data(weight=0))
        with pytest.raises(ValidationError):
            CriterionCreate(**self._base_data(weight=11))

    def test_criterion_model_auto_id(self):
        c = Criterion(**self._base_data())
        assert c.id is not None

    def test_auto_fixable_true(self):
        c = CriterionCreate(**self._base_data(auto_fixable=True))
        assert c.auto_fixable is True


# ── ValidationResult ──────────────────────────────────────────────────────────

class TestValidationResult:
    def test_minimal_result(self):
        r = ValidationResult(
            criterion_id="c001",
            criterion_name="Dimensions",
            status=ValidationStatus.PASS,
        )
        assert r.score == 0.0
        assert r.auto_fixed is False

    def test_full_result(self):
        r = ValidationResult(
            criterion_id="c002",
            criterion_name="Background",
            status=ValidationStatus.FAIL,
            score=30.0,
            actual_value="grey",
            expected_value="white",
            message="Background not white",
            auto_fixed=False,
            llm_explanation="GPT-4o detected grey background",
        )
        assert r.score == 30.0
        assert r.actual_value == "grey"

    def test_invalid_status_rejected(self):
        with pytest.raises(ValidationError):
            ValidationResult(criterion_id="x", criterion_name="y", status="invalid_status")


# ── Job ───────────────────────────────────────────────────────────────────────

class TestJobSchema:
    def test_job_create_defaults(self):
        jc = JobCreate(sku_id="SKU001", platform_ids=["amz"])
        assert jc.mode == ProcessingMode.SINGLE
        assert jc.llm_provider == LLMProvider.AUTO
        assert jc.auto_fix is True

    def test_job_create_custom(self):
        jc = JobCreate(
            sku_id="SKU002",
            platform_ids=["amz", "flip"],
            mode=ProcessingMode.BATCH,
            llm_provider=LLMProvider.CLAUDE,
            seg_model=SegmentationModel.SAM2,
        )
        assert jc.llm_provider == LLMProvider.CLAUDE

    def test_job_model_auto_id(self):
        j = Job(
            sku_id="SKU001",
            sku_name="Test SKU",
            platform_ids=["amz"],
            mode=ProcessingMode.SINGLE,
            llm_provider=LLMProvider.AUTO,
            seg_model=SegmentationModel.AUTO,
        )
        assert j.id is not None
        assert j.status == JobStatus.PENDING
        assert j.progress == 0.0

    def test_job_status_transition(self):
        j = Job(
            sku_id="SKU001",
            sku_name="Test SKU",
            platform_ids=["amz"],
            mode=ProcessingMode.SINGLE,
            llm_provider=LLMProvider.AUTO,
            seg_model=SegmentationModel.AUTO,
        )
        j.status = JobStatus.COMPLETED
        assert j.status == JobStatus.COMPLETED


# ── BatchJob ──────────────────────────────────────────────────────────────────

class TestBatchJobSchema:
    def test_batch_job_create(self):
        b = BatchJobCreate(sku_ids=["SKU1", "SKU2"], platform_ids=["amz", "flip"])
        assert b.auto_fix is True
        assert b.priority == "normal"

    def test_batch_job_model_defaults(self):
        b = BatchJob(sku_ids=["SKU1"], platform_ids=["amz"])
        assert b.progress == 0.0
        assert b.total_images == 0
        assert b.job_ids == []


# ── ImageUploadResponse ───────────────────────────────────────────────────────

class TestImageUploadResponse:
    def test_required_fields(self):
        r = ImageUploadResponse(
            upload_id="uid-123",
            blob_url="https://storage.example.com/img.jpg",
            filename="img.jpg",
            size_bytes=12345,
            width=2000,
            height=2000,
            format="JPEG",
        )
        assert r.width == 2000
        assert r.format == "JPEG"


# ── ReviewDecision ────────────────────────────────────────────────────────────

class TestReviewDecision:
    def test_approve_decision(self):
        d = ReviewDecision(action=ReviewAction.APPROVE, reviewer_id="user-1")
        assert d.action == ReviewAction.APPROVE
        assert d.comments is None

    def test_reject_with_comments(self):
        d = ReviewDecision(
            action=ReviewAction.REJECT,
            comments="Background is not white",
            reviewer_id="user-2",
        )
        assert d.comments == "Background is not white"


# ── GenerationRequest ─────────────────────────────────────────────────────────

class TestGenerationRequest:
    def test_defaults(self):
        r = GenerationRequest(sku_id="SKU001", prompt="Product on white background")
        assert r.style == "Product Photo"
        assert r.model == "DALL-E 3"
        assert r.num_variations == 4

    def test_custom_fields(self):
        r = GenerationRequest(
            sku_id="SKU002",
            prompt="Lifestyle shot",
            style="Lifestyle",
            num_variations=2,
            platform_ids=["ig-f"],
        )
        assert r.num_variations == 2


# ── OrchestrationRequest ──────────────────────────────────────────────────────

class TestOrchestrationRequest:
    def test_basic(self):
        r = OrchestrationRequest(
            sku_id="SKU001",
            platform_ids=["amz"],
            image_url="https://blob.example.com/raw.jpg",
            criteria_ids=["c001", "c002"],
        )
        assert r.llm_provider == LLMProvider.AUTO

    def test_requires_image_url(self):
        with pytest.raises(ValidationError):
            OrchestrationRequest(sku_id="X", platform_ids=["amz"], criteria_ids=["c1"])


# ── SuccessResponse / PaginatedResponse ──────────────────────────────────────

class TestGenericResponses:
    def test_success_response_defaults(self):
        r = SuccessResponse(message="Done")
        assert r.success is True
        assert r.data is None

    def test_success_response_with_data(self):
        r = SuccessResponse(message="Created", data={"id": "123"})
        assert r.data == {"id": "123"}

    def test_paginated_response(self):
        r = PaginatedResponse(items=["a", "b"], total=10, page=1, page_size=2, pages=5)
        assert r.total == 10
        assert r.pages == 5


# ── RuleExtractionRequest ─────────────────────────────────────────────────────

class TestRuleExtractionRequest:
    def test_text_source(self):
        r = RuleExtractionRequest(source_type="text", content="Image must be 2000x2000")
        assert r.source_type == "text"

    def test_excel_source_no_content(self):
        r = RuleExtractionRequest(source_type="excel", file_url="https://example.com/rules.xlsx")
        assert r.content is None


# ── DashboardStats ────────────────────────────────────────────────────────────

class TestDashboardStats:
    def test_construct(self):
        s = DashboardStats(
            total_images_processed=100,
            images_corrected_today=10,
            platform_pass_rate=0.85,
            active_jobs=3,
            pending_review=5,
            total_skus=50,
            processing_trends=[],
            platform_performance=[],
            top_skus=[],
            recent_activity=[],
        )
        assert s.total_images_processed == 100
        assert s.platform_pass_rate == 0.85
