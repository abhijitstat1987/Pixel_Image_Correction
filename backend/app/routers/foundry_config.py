"""Azure AI Foundry configuration and model management endpoints."""
from fastapi import APIRouter, HTTPException
from app.core.config import settings
from app.services import foundry_service

router = APIRouter(prefix="/foundry", tags=["foundry"])


@router.get("/models")
async def list_deployed_models():
    """
    Return all AI Foundry model deployments and their configuration.
    This is what the Configuration page in the UI uses.
    """
    return {
        "project_endpoint": settings.azure_foundry_connection_string.split(";")[0]
        if settings.azure_foundry_connection_string else "Not configured",

        "models": [
            # Azure OpenAI via Foundry
            {
                "id": "gpt-4o",
                "name": "GPT-4o",
                "provider": "Azure OpenAI (via AI Foundry)",
                "deployment": settings.azure_openai_gpt4o_deployment,
                "endpoint": settings.openai_endpoint,
                "configured": bool(settings.openai_endpoint and settings.openai_key),
                "capabilities": ["Text", "Vision", "JSON Mode"],
                "used_for": ["Validation", "Correction"],
                "cost_tier": "Standard",
                "source": "foundry_azure_openai",
            },
            {
                "id": "gpt-4o-mini",
                "name": "GPT-4o-mini",
                "provider": "Azure OpenAI (via AI Foundry)",
                "deployment": settings.azure_openai_gpt4o_mini_deployment,
                "endpoint": settings.openai_endpoint,
                "configured": bool(settings.openai_endpoint and settings.openai_key),
                "capabilities": ["Text", "Vision", "Fast"],
                "used_for": ["Quick checks", "Batch processing"],
                "cost_tier": "Economy",
                "source": "foundry_azure_openai",
            },
            # Foundry Serverless
            {
                "id": "llama-3.3-70b",
                "name": "Meta Llama-3.3-70B-Instruct",
                "provider": "Meta (via AI Foundry Serverless)",
                "deployment": "meta-llama-3-3-70b",
                "endpoint": settings.llama_endpoint_url,
                "configured": bool(settings.llama_endpoint_url),
                "capabilities": ["Text", "Reasoning", "Multi-lingual"],
                "used_for": ["Orchestration", "Prompt generation"],
                "cost_tier": "Pay-per-token",
                "source": "foundry_serverless",
            },
            {
                "id": "mistral-large",
                "name": "Mistral-Large-2411",
                "provider": "Mistral AI (via AI Foundry Serverless)",
                "deployment": "mistral-large",
                "endpoint": settings.mistral_endpoint_url,
                "configured": bool(settings.mistral_endpoint_url),
                "capabilities": ["Text", "Code", "Analysis"],
                "used_for": ["Compliance analysis", "Correction prompts"],
                "cost_tier": "Pay-per-token",
                "source": "foundry_serverless",
            },
            # Vision / Segmentation
            {
                "id": "florence-2",
                "name": "Florence-2-Large",
                "provider": "Microsoft (via AI Foundry Serverless)",
                "deployment": "florence-2-large",
                "endpoint": settings.florence2_endpoint_url,
                "configured": bool(settings.florence2_endpoint_url),
                "capabilities": ["Object Detection", "OCR", "Captioning", "Segmentation"],
                "used_for": ["Product element detection", "Label text extraction"],
                "cost_tier": "Pay-per-token",
                "source": "foundry_serverless",
            },
            {
                "id": "sam3",
                "name": "SAM-3 (via HuggingFace)",
                "provider": "Meta / HuggingFace Inference API",
                "deployment": settings.sam3_hf_model,
                "endpoint": f"https://router.huggingface.co/hf-inference/models/{settings.sam3_hf_model}",
                "configured": bool(settings.huggingface_token),
                "capabilities": ["Image Segmentation", "High-Precision Masks", "Automatic Mask Generation"],
                "used_for": ["Product masking", "Background removal", "Precision boundary detection"],
                "cost_tier": "HuggingFace Inference API",
                "source": "huggingface_api",
                "azure_ml_override": bool(settings.sam3_endpoint_url),
            },
            {
                "id": "sam2",
                "name": "SAM-2 (Hiera-Large)",
                "provider": "Meta / HuggingFace (Azure ML Managed Endpoint)",
                "deployment": "sam2-segmentation",
                "endpoint": settings.sam2_endpoint_url,
                "configured": bool(settings.sam2_endpoint_url),
                "capabilities": ["Image Segmentation", "Mask Generation", "Point/Box prompts"],
                "used_for": ["Product masking", "Background removal"],
                "cost_tier": "Compute (DS3_v2)",
                "source": "azure_ml_endpoint",
            },
            # External APIs (fallback)
            {
                "id": "gemini-1.5-pro",
                "name": "Gemini 1.5 Pro",
                "provider": "Google AI (Direct API)",
                "deployment": settings.gemini_model,
                "endpoint": "generativelanguage.googleapis.com",
                "configured": bool(settings.google_api_key),
                "capabilities": ["Text", "Vision", "Multimodal"],
                "used_for": ["Color validation", "Fallback"],
                "cost_tier": "External",
                "source": "google_api",
            },
            {
                "id": "claude-sonnet",
                "name": "Claude Sonnet 4.6",
                "provider": "Anthropic (Direct API)",
                "deployment": settings.claude_model,
                "endpoint": "api.anthropic.com",
                "configured": bool(settings.anthropic_api_key),
                "capabilities": ["Text", "Vision", "Reasoning"],
                "used_for": ["Brand compliance", "Fallback"],
                "cost_tier": "External",
                "source": "anthropic_api",
            },
            {
                "id": "huggingface",
                "name": "HuggingFace Inference API",
                "provider": "HuggingFace Hub",
                "deployment": "multiple models",
                "endpoint": "router.huggingface.co",
                "configured": bool(settings.huggingface_token),
                "capabilities": ["GroundingDINO", "SAM", "Custom models"],
                "used_for": ["Open-source segmentation models"],
                "cost_tier": "External / Free tier",
                "source": "huggingface_api",
            },
        ],
    }


@router.post("/test-connection")
async def test_all_connections():
    """Ping every configured model endpoint and return health status."""
    try:
        results = await foundry_service.check_all_models()
        return {
            "results": results,
            "summary": {
                "connected": sum(1 for r in results.values() if r["status"] == "connected"),
                "errors": sum(1 for r in results.values() if r["status"] == "error"),
                "total": len(results),
            },
        }
    except Exception as e:
        raise HTTPException(500, f"Connection test failed: {str(e)}")


@router.post("/test-connection/{model_id}")
async def test_single_connection(model_id: str):
    """Test connectivity to a specific model."""
    model_map = {
        "gpt-4o": lambda: foundry_service.call_gpt4o("Reply OK"),
        "gpt-4o-mini": lambda: foundry_service.call_gpt4o("Reply OK", mini=True),
        "llama-3.3-70b": lambda: foundry_service.call_llama("Reply OK"),
        "mistral-large": lambda: foundry_service.call_mistral("Reply OK"),
        "gemini-1.5-pro": lambda: foundry_service.call_gemini("Reply OK"),
        "claude-sonnet": lambda: foundry_service.call_claude("Reply OK"),
    }

    if model_id not in model_map:
        raise HTTPException(404, f"Model {model_id} not found in registry")

    try:
        result = await model_map[model_id]()
        return {"model_id": model_id, "status": "connected", "response_sample": str(result)[:50]}
    except Exception as e:
        return {"model_id": model_id, "status": "error", "error": str(e)[:200]}


@router.get("/project-info")
async def get_foundry_project_info():
    """Return Azure AI Foundry project metadata."""
    try:
        client = foundry_service._get_project_client()
        props = client.get_properties()
        return {
            "project_name": props.name,
            "hub_name": getattr(props, "hub_name", ""),
            "location": getattr(props, "location", ""),
            "status": "connected",
        }
    except Exception as e:
        return {
            "status": "not_connected",
            "error": str(e)[:200],
            "hint": "Set AZURE_FOUNDRY_CONNECTION_STRING in .env",
        }


@router.get("/segmentation-models")
async def list_segmentation_models():
    """Return available image segmentation models and their endpoints."""
    return {
        "models": [
            {
                "id": "sam3",
                "name": "SAM-3 Hiera-Large (HuggingFace)",
                "type": "huggingface_api",
                "endpoint": f"https://router.huggingface.co/hf-inference/models/{settings.sam3_hf_model}",
                "hf_model": settings.sam3_hf_model,
                "configured": bool(settings.huggingface_token),
                "azure_ml_override": bool(settings.sam3_endpoint_url),
                "description": "SAM-3 via HuggingFace Inference API (facebook/sam2-hiera-large) — automatic mask generation, high-precision boundaries",
                "input_types": ["image", "point_coords", "point_labels", "box"],
            },
            {
                "id": "sam2",
                "name": "SAM-2 Hiera-Large",
                "type": "azure_ml_endpoint",
                "endpoint": settings.sam2_endpoint_url,
                "configured": bool(settings.sam2_endpoint_url),
                "description": "Segment Anything Model v2 — point/box/mask prompted segmentation",
                "input_types": ["point_coords", "point_labels", "box"],
            },
            {
                "id": "florence2_od",
                "name": "Florence-2 Object Detection",
                "type": "foundry_serverless",
                "endpoint": settings.florence2_endpoint_url,
                "configured": bool(settings.florence2_endpoint_url),
                "description": "Microsoft Florence-2 open-vocabulary object detection",
                "input_types": ["image"],
            },
            {
                "id": "grounding_dino",
                "name": "GroundingDINO (HuggingFace)",
                "type": "huggingface_api",
                "endpoint": "router.huggingface.co/hf-inference/models/IDEA-Research/grounding-dino-base",
                "configured": bool(settings.huggingface_token),
                "description": "Open-set object detection with text grounding",
                "input_types": ["image", "text_prompt"],
            },
            {
                "id": "mobile_sam",
                "name": "MobileSAM (HuggingFace)",
                "type": "huggingface_api",
                "endpoint": "router.huggingface.co/hf-inference/models/Zigeng/SlimSAM-uniform-77",
                "configured": bool(settings.huggingface_token),
                "description": "Lightweight SAM for fast batch processing",
                "input_types": ["image"],
            },
        ]
    }
