"""Shared pytest fixtures for the Pixel backend test suite."""
import base64
import io
import os
import sys
import pytest
import pytest_asyncio
from unittest.mock import AsyncMock, MagicMock, patch

# ── Force test environment so config.py doesn't pick up real .env secrets ──────
os.environ.setdefault("APP_ENV", "test")

# ── Stub out Azure SDK modules that import native DLLs unavailable in test env ─
# This must happen BEFORE any app module is imported (conftest runs first).
def _make_mock_module(name: str) -> MagicMock:
    m = MagicMock()
    m.__name__ = name
    m.__spec__ = MagicMock()
    return m

_azure_stubs = [
    "azure.storage.blob",
    "azure.storage",
    "azure.identity",
    "azure.servicebus",
    "azure.search.documents",
    "azure.search",
    "azure.cosmos",
    "azure.keyvault.secrets",
    "azure.keyvault",
    "azure.ai.projects",
    "azure.ai.inference",
    "azure.ai.evaluation",
    "azure.ai.ml",
    "azure.ai",
    "azure",
]

for _mod in _azure_stubs:
    if _mod not in sys.modules:
        sys.modules[_mod] = _make_mock_module(_mod)

# Stub heavy optional deps that may not be installed in CI
for _opt in ["google.generativeai", "google", "anthropic",
             "openai", "huggingface_hub", "redis", "celery",
             "sqlalchemy", "asyncpg", "alembic"]:
    if _opt not in sys.modules:
        sys.modules[_opt] = _make_mock_module(_opt)
os.environ.setdefault("AZURE_OPENAI_ENDPOINT", "https://fake-openai.openai.azure.com/")
os.environ.setdefault("AZURE_OPENAI_KEY", "fake-openai-key-for-tests")
os.environ.setdefault("AZURE_OPENAI_GPT4O_DEPLOYMENT", "gpt-4o")
os.environ.setdefault("AZURE_OPENAI_GPT4O_MINI_DEPLOYMENT", "gpt-4o-mini")
os.environ.setdefault("LLAMA_ENDPOINT_URL", "https://fake-llama.eastus.models.ai.azure.com")
os.environ.setdefault("LLAMA_ENDPOINT_KEY", "fake-llama-key")
os.environ.setdefault("HUGGINGFACE_TOKEN", "hf_fake_token")


# ── Minimal 1×1 white JPEG bytes ───────────────────────────────────────────────
@pytest.fixture
def tiny_jpeg_bytes() -> bytes:
    from PIL import Image
    img = Image.new("RGB", (100, 100), color=(255, 255, 255))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()


@pytest.fixture
def tiny_jpeg_b64(tiny_jpeg_bytes) -> str:
    return base64.b64encode(tiny_jpeg_bytes).decode()


# ── Mock LLM response helpers ──────────────────────────────────────────────────
MOCK_VALIDATION_JSON = """[
  {
    "criterion_id": "DIM001",
    "criterion_name": "Image Dimensions",
    "status": "pass",
    "score": 95,
    "actual_value": "2000x2000",
    "expected_value": "2000x2000",
    "message": "Dimensions meet requirements.",
    "auto_fixed": false
  },
  {
    "criterion_id": "BG001",
    "criterion_name": "White Background",
    "status": "fail",
    "score": 40,
    "actual_value": "Grey gradient",
    "expected_value": "Pure white (#FFFFFF)",
    "message": "Background is not pure white.",
    "auto_fixed": false
  }
]"""

MOCK_CORRECTION_JSON = """[
  "Replace the background with a pure white (#FFFFFF) color",
  "Increase contrast to make the product stand out against white"
]"""

MOCK_RECOMMENDATION_JSON = """{
  "recommended_llm": "gpt4o",
  "recommended_seg_model": "florence2_od",
  "confidence": 0.92,
  "reasoning": "GPT-4o excels at text and logo compliance checks."
}"""


@pytest.fixture
def mock_gpt4o_validation():
    """Patch foundry_service.call_gpt4o to return mock validation JSON."""
    with patch(
        "app.services.foundry_service.call_gpt4o",
        new_callable=AsyncMock,
        return_value=MOCK_VALIDATION_JSON,
    ) as m:
        yield m


@pytest.fixture
def mock_gpt4o_correction():
    with patch(
        "app.services.foundry_service.call_gpt4o",
        new_callable=AsyncMock,
        return_value=MOCK_CORRECTION_JSON,
    ) as m:
        yield m


@pytest.fixture
def mock_call_llm_auto():
    """Patch foundry_service.call_llm to return generic text."""
    with patch(
        "app.services.foundry_service.call_llm",
        new_callable=AsyncMock,
        return_value=MOCK_RECOMMENDATION_JSON,
    ) as m:
        yield m


# ── Sample criteria dicts ──────────────────────────────────────────────────────
@pytest.fixture
def sample_criteria():
    return [
        {
            "id": "DIM001",
            "code": "DIM001",
            "name": "Image Dimensions",
            "category": "Dimensions",
            "description": "Image must be exactly 2000×2000 px.",
        },
        {
            "id": "BG001",
            "code": "BG001",
            "name": "White Background",
            "category": "Background",
            "description": "Background must be pure white (#FFFFFF).",
        },
    ]


@pytest.fixture
def sample_platform_specs():
    return [
        {"id": "amazon", "name": "Amazon", "dimensions": "2000×2000"},
        {"id": "tesco", "name": "Tesco", "dimensions": "1000×1000"},
    ]
