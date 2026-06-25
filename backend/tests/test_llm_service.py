"""Unit tests for app.services.llm_service (all LLM calls mocked)."""
import pytest
from unittest.mock import AsyncMock, patch
from app.models.schemas import LLMProvider, ValidationStatus
from app.services import llm_service

# ── shared mock data ─────────────────────────────────────────────────────────

VALID_VALIDATION_JSON = """[
  {
    "criterion_id": "DIM001",
    "criterion_name": "Image Dimensions",
    "status": "pass",
    "score": 95,
    "actual_value": "2000x2000",
    "expected_value": "2000x2000",
    "message": "OK",
    "auto_fixed": false
  },
  {
    "criterion_id": "BG001",
    "criterion_name": "Background",
    "status": "fail",
    "score": 20,
    "actual_value": "grey",
    "expected_value": "white",
    "message": "Background not white",
    "auto_fixed": false
  }
]"""

VALID_RECOMMENDATION_JSON = """{
  "recommended_llm": "gpt4o",
  "recommended_seg_model": "florence2_od",
  "confidence": 0.92,
  "reasoning": "Best for text/logo compliance"
}"""

VALID_CORRECTION_JSON = '["Replace background with white", "Increase product contrast"]'


# ── call_llm (provider routing) ───────────────────────────────────────────────

class TestCallLLM:
    @pytest.mark.asyncio
    async def test_routes_to_foundry_service(self):
        with patch("app.services.foundry_service.call_llm", new_callable=AsyncMock,
                   return_value="hello") as mock_call:
            result = await llm_service.call_llm(LLMProvider.OPENAI, "test prompt")
            mock_call.assert_awaited_once()
            assert result == "hello"

    @pytest.mark.asyncio
    async def test_gemini_provider_mapped(self):
        with patch("app.services.foundry_service.call_llm", new_callable=AsyncMock,
                   return_value="gemini response") as mock_call:
            await llm_service.call_llm(LLMProvider.GEMINI, "prompt")
            call_kwargs = mock_call.call_args
            assert call_kwargs[1]["provider"] == "gemini" or call_kwargs[0][0] == "gemini"

    @pytest.mark.asyncio
    async def test_claude_provider_mapped(self):
        with patch("app.services.foundry_service.call_llm", new_callable=AsyncMock,
                   return_value="claude response") as mock_call:
            await llm_service.call_llm(LLMProvider.CLAUDE, "prompt")
            args = mock_call.call_args
            provider_arg = args[1].get("provider") or args[0][0]
            assert provider_arg == "claude"

    @pytest.mark.asyncio
    async def test_huggingface_mapped_to_llama(self):
        with patch("app.services.foundry_service.call_llm", new_callable=AsyncMock,
                   return_value="llama response") as mock_call:
            await llm_service.call_llm(LLMProvider.HUGGINGFACE, "prompt")
            args = mock_call.call_args
            provider_arg = args[1].get("provider") or args[0][0]
            assert provider_arg == "llama"

    @pytest.mark.asyncio
    async def test_passes_image_base64(self):
        with patch("app.services.foundry_service.call_llm", new_callable=AsyncMock,
                   return_value="ok") as mock_call:
            await llm_service.call_llm(LLMProvider.AUTO, "prompt", image_base64="abc123")
            args = mock_call.call_args
            b64 = args[1].get("image_base64") or args[0][2]
            assert b64 == "abc123"


# ── validate_image_against_criteria ──────────────────────────────────────────

class TestValidateImageAgainstCriteria:
    @pytest.mark.asyncio
    async def test_returns_list_of_validation_results(self, sample_criteria, tiny_jpeg_b64):
        with patch("app.services.foundry_service.call_gpt4o", new_callable=AsyncMock,
                   return_value=VALID_VALIDATION_JSON):
            results = await llm_service.validate_image_against_criteria(
                image_base64=tiny_jpeg_b64,
                criteria=sample_criteria,
                platform_name="Amazon",
            )
        assert isinstance(results, list)
        assert len(results) == 2

    @pytest.mark.asyncio
    async def test_pass_result_parsed_correctly(self, sample_criteria, tiny_jpeg_b64):
        with patch("app.services.foundry_service.call_gpt4o", new_callable=AsyncMock,
                   return_value=VALID_VALIDATION_JSON):
            results = await llm_service.validate_image_against_criteria(
                image_base64=tiny_jpeg_b64,
                criteria=sample_criteria,
                platform_name="Amazon",
            )
        pass_result = next(r for r in results if r.criterion_id == "DIM001")
        assert pass_result.status == ValidationStatus.PASS
        assert pass_result.score == 95.0

    @pytest.mark.asyncio
    async def test_fail_result_parsed_correctly(self, sample_criteria, tiny_jpeg_b64):
        with patch("app.services.foundry_service.call_gpt4o", new_callable=AsyncMock,
                   return_value=VALID_VALIDATION_JSON):
            results = await llm_service.validate_image_against_criteria(
                image_base64=tiny_jpeg_b64,
                criteria=sample_criteria,
                platform_name="Amazon",
            )
        fail_result = next(r for r in results if r.criterion_id == "BG001")
        assert fail_result.status == ValidationStatus.FAIL
        assert fail_result.actual_value == "grey"

    @pytest.mark.asyncio
    async def test_malformed_json_returns_pending_fallback(self, sample_criteria, tiny_jpeg_b64):
        with patch("app.services.foundry_service.call_gpt4o", new_callable=AsyncMock,
                   return_value="This is not JSON at all"):
            results = await llm_service.validate_image_against_criteria(
                image_base64=tiny_jpeg_b64,
                criteria=sample_criteria,
                platform_name="Amazon",
            )
        assert len(results) == len(sample_criteria)
        for r in results:
            assert r.status == ValidationStatus.PENDING
            assert "parsing failed" in (r.message or "")

    @pytest.mark.asyncio
    async def test_extra_text_around_json_handled(self, sample_criteria, tiny_jpeg_b64):
        wrapped = "Here is the JSON: " + VALID_VALIDATION_JSON + " End of response."
        with patch("app.services.foundry_service.call_gpt4o", new_callable=AsyncMock,
                   return_value=wrapped):
            results = await llm_service.validate_image_against_criteria(
                image_base64=tiny_jpeg_b64,
                criteria=sample_criteria,
                platform_name="Flipkart",
            )
        assert len(results) == 2

    @pytest.mark.asyncio
    async def test_llm_explanation_set(self, sample_criteria, tiny_jpeg_b64):
        with patch("app.services.foundry_service.call_gpt4o", new_callable=AsyncMock,
                   return_value=VALID_VALIDATION_JSON):
            results = await llm_service.validate_image_against_criteria(
                image_base64=tiny_jpeg_b64,
                criteria=sample_criteria,
                platform_name="Walmart",
            )
        for r in results:
            assert r.llm_explanation is not None


# ── recommend_llm_for_task ────────────────────────────────────────────────────

class TestRecommendLLMForTask:
    @pytest.mark.asyncio
    async def test_returns_dict_with_required_keys(self):
        with patch("app.services.foundry_service.call_llm", new_callable=AsyncMock,
                   return_value=VALID_RECOMMENDATION_JSON):
            result = await llm_service.recommend_llm_for_task(
                sku_category="Soap",
                platform="Amazon",
                criteria_categories=["Dimensions", "Background"],
            )
        assert "recommended_llm" in result
        assert "recommended_seg_model" in result
        assert "confidence" in result
        assert "reasoning" in result

    @pytest.mark.asyncio
    async def test_text_logo_fallback_returns_gpt4o(self):
        with patch("app.services.foundry_service.call_llm",
                   new_callable=AsyncMock, side_effect=Exception("LLM down")):
            result = await llm_service.recommend_llm_for_task(
                sku_category="Shampoo",
                platform="Amazon",
                criteria_categories=["Text & Logo", "Dimensions"],
            )
        assert result["recommended_llm"] == "gpt4o"
        assert result["recommended_seg_model"] == "florence2_od"

    @pytest.mark.asyncio
    async def test_color_fallback_returns_gemini(self):
        with patch("app.services.foundry_service.call_llm",
                   new_callable=AsyncMock, side_effect=Exception("timeout")):
            result = await llm_service.recommend_llm_for_task(
                sku_category="Detergent",
                platform="Flipkart",
                criteria_categories=["Color"],
            )
        assert result["recommended_llm"] == "gemini"
        assert result["recommended_seg_model"] == "sam2"

    @pytest.mark.asyncio
    async def test_default_fallback_returns_gpt4o_sam2(self):
        with patch("app.services.foundry_service.call_llm",
                   new_callable=AsyncMock, side_effect=Exception("timeout")):
            result = await llm_service.recommend_llm_for_task(
                sku_category="Generic",
                platform="Walmart",
                criteria_categories=["Dimensions"],
            )
        assert result["recommended_llm"] == "gpt4o"
        assert result["recommended_seg_model"] == "sam2"

    @pytest.mark.asyncio
    async def test_malformed_json_uses_fallback(self):
        with patch("app.services.foundry_service.call_llm",
                   new_callable=AsyncMock, return_value="Not a JSON response"):
            result = await llm_service.recommend_llm_for_task(
                sku_category="Soap",
                platform="Amazon",
                criteria_categories=["Background"],
            )
        assert "recommended_llm" in result


# ── generate_correction_prompts ───────────────────────────────────────────────

class TestGenerateCorrectionPrompts:
    @pytest.mark.asyncio
    async def test_returns_list_of_strings(self):
        failing = [{"name": "Background Color", "message": "Not white"}]
        with patch("app.services.foundry_service.call_llm", new_callable=AsyncMock,
                   return_value=VALID_CORRECTION_JSON):
            result = await llm_service.generate_correction_prompts(
                sku_name="Dove Soap",
                platform="Amazon",
                failing_criteria=failing,
            )
        assert isinstance(result, list)
        assert len(result) == 2
        assert all(isinstance(p, str) for p in result)

    @pytest.mark.asyncio
    async def test_fallback_on_mistral_failure(self):
        failing = [{"name": "Background", "message": "not white"}]
        with patch("app.services.foundry_service.call_llm",
                   new_callable=AsyncMock, side_effect=Exception("Mistral unavailable")), \
             patch("app.services.foundry_service.call_gpt4o",
                   new_callable=AsyncMock, return_value=VALID_CORRECTION_JSON):
            result = await llm_service.generate_correction_prompts(
                sku_name="Test Soap",
                platform="Flipkart",
                failing_criteria=failing,
            )
        assert isinstance(result, list)

    @pytest.mark.asyncio
    async def test_malformed_json_returns_generic_prompt(self):
        failing = [{"name": "Background", "message": "not white"}]
        with patch("app.services.foundry_service.call_llm", new_callable=AsyncMock,
                   return_value="Not valid JSON"), \
             patch("app.services.foundry_service.call_gpt4o", new_callable=AsyncMock,
                   return_value="Also not JSON"):
            result = await llm_service.generate_correction_prompts(
                sku_name="MyProduct",
                platform="Myntra",
                failing_criteria=failing,
            )
        assert isinstance(result, list)
        assert len(result) == 1
        assert "MyProduct" in result[0]

    @pytest.mark.asyncio
    async def test_empty_failing_criteria_handled(self):
        with patch("app.services.foundry_service.call_llm", new_callable=AsyncMock,
                   return_value='["No corrections needed"]'):
            result = await llm_service.generate_correction_prompts(
                sku_name="Perfect Product",
                platform="Amazon",
                failing_criteria=[],
            )
        assert isinstance(result, list)
