"""
LLM service — thin wrapper over foundry_service.
All model calls go through Azure AI Foundry.
"""
import json
from typing import Optional
from app.models.schemas import LLMProvider, ValidationResult, ValidationStatus
from app.services import foundry_service


# Map our internal LLMProvider enum → foundry_service provider string
_PROVIDER_MAP = {
    LLMProvider.GEMINI: "gemini",
    LLMProvider.CLAUDE: "claude",
    LLMProvider.OPENAI: "gpt4o",
    LLMProvider.HUGGINGFACE: "llama",   # route HF requests to Llama serverless
    LLMProvider.AUTO: "auto",
}


async def call_llm(
    provider: LLMProvider,
    prompt: str,
    image_base64: Optional[str] = None,
    fast: bool = False,
) -> str:
    return await foundry_service.call_llm(
        provider=_PROVIDER_MAP.get(provider, "auto"),
        prompt=prompt,
        image_base64=image_base64,
        fast=fast,
    )


async def validate_image_against_criteria(
    image_base64: str,
    criteria: list[dict],
    platform_name: str,
    provider: LLMProvider = LLMProvider.AUTO,
) -> list[ValidationResult]:
    """Run all criteria checks using GPT-4o vision via Azure AI Foundry."""
    criteria_text = "\n".join(
        [f"- [{c.get('code', c.get('id', ''))}] {c['name']}: {c.get('description', '')}"
         for c in criteria]
    )

    prompt = f"""You are an expert e-commerce image quality validator for {platform_name}.

Evaluate the provided product image against these criteria and respond with a JSON array.

CRITERIA:
{criteria_text}

For each criterion return:
{{
  "criterion_id": "...",
  "criterion_name": "...",
  "status": "pass" | "fail" | "warning",
  "score": 0-100,
  "actual_value": "what you observe",
  "expected_value": "what is required",
  "message": "brief explanation",
  "auto_fixed": false
}}

Respond with ONLY the JSON array, no other text."""

    # Always use GPT-4o for vision validation (best accuracy)
    response_text = await foundry_service.call_gpt4o(prompt, image_base64)

    try:
        start = response_text.find("[")
        end = response_text.rfind("]") + 1
        data = json.loads(response_text[start:end])
        return [
            ValidationResult(
                criterion_id=item.get("criterion_id", ""),
                criterion_name=item.get("criterion_name", ""),
                status=ValidationStatus(item.get("status", "pending")),
                score=float(item.get("score", 0)),
                actual_value=item.get("actual_value"),
                expected_value=item.get("expected_value"),
                message=item.get("message"),
                auto_fixed=item.get("auto_fixed", False),
                llm_explanation=f"Validated by GPT-4o (Azure OpenAI)",
            )
            for item in data
        ]
    except Exception:
        return [
            ValidationResult(
                criterion_id=c.get("id", ""),
                criterion_name=c.get("name", ""),
                status=ValidationStatus.PENDING,
                score=0.0,
                message="LLM response parsing failed",
            )
            for c in criteria
        ]


async def recommend_llm_for_task(
    sku_category: str,
    platform: str,
    criteria_categories: list[str],
    historical_data: Optional[dict] = None,
) -> dict:
    """Ask Llama-3.3 (fast) to recommend the best LLM+SAM combo."""
    prompt = f"""You are the Pixel AI Orchestrator. Recommend the best LLM and segmentation model.

Task Context:
- SKU Category: {sku_category}
- Platform: {platform}
- Criteria categories: {', '.join(criteria_categories)}
- Available history: {json.dumps(historical_data or {})}

Available LLMs: gpt4o, llama, mistral, gemini, claude
Available SEG models: sam3, sam2, florence2_od, grounded_sam, mobile_sam

Respond with JSON only:
{{"recommended_llm":"...","recommended_seg_model":"...","confidence":0.0,"reasoning":"..."}}"""

    try:
        response_text = await foundry_service.call_llm("llama", prompt, fast=True)
        start = response_text.find("{")
        end = response_text.rfind("}") + 1
        return json.loads(response_text[start:end])
    except Exception:
        # Deterministic fallback rules
        if "Text & Logo" in criteria_categories:
            return {"recommended_llm": "gpt4o", "recommended_seg_model": "florence2_od",
                    "confidence": 0.88, "reasoning": "GPT-4o + Florence-2 best for text/logo compliance."}
        elif "Color" in criteria_categories:
            return {"recommended_llm": "gemini", "recommended_seg_model": "sam3",
                    "confidence": 0.87, "reasoning": "Gemini excels at color analysis; SAM-3 provides superior boundary detection."}
        elif "Background" in criteria_categories or "Product Placement" in criteria_categories:
            return {"recommended_llm": "gpt4o", "recommended_seg_model": "sam3",
                    "confidence": 0.90, "reasoning": "SAM-3 delivers highest-precision masks for background removal and placement."}
        return {"recommended_llm": "gpt4o", "recommended_seg_model": "sam3",
                "confidence": 0.85, "reasoning": "Default: GPT-4o + SAM-3 — best overall segmentation accuracy."}


async def generate_correction_prompts(
    sku_name: str,
    platform: str,
    failing_criteria: list[dict],
    provider: LLMProvider = LLMProvider.AUTO,
) -> list[str]:
    """Use Mistral-Large for creative correction prompt generation."""
    criteria_text = "\n".join(
        [f"- {c.get('name', '')}: {c.get('message', '')}" for c in failing_criteria]
    )

    prompt = f"""Generate specific image correction instructions for AI editing.

Product: {sku_name}
Platform: {platform}
Failing criteria:
{criteria_text}

Write 3-5 specific, actionable correction prompts (one per item) as a JSON string array.
Each prompt should be a direct instruction to an image editing model."""

    # Use Mistral for creative prompt writing
    try:
        response_text = await foundry_service.call_llm("mistral", prompt)
    except Exception:
        response_text = await foundry_service.call_gpt4o(prompt, mini=True)

    try:
        start = response_text.find("[")
        end = response_text.rfind("]") + 1
        return json.loads(response_text[start:end])
    except Exception:
        return [f"Apply corrections for {sku_name} to meet {platform} requirements."]
