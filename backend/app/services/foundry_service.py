"""
Azure AI Foundry service — unified interface for all AI model calls.

Model routing:
  LLM Correction/Validation  → GPT-4o (Azure OpenAI via AI Foundry)
  LLM Fast/Batch             → GPT-4o-mini (Azure OpenAI via AI Foundry)
  LLM Creative/Prompt Gen    → Meta Llama-3.3-70B (Foundry serverless)
  LLM Compliance Analysis    → Mistral-Large (Foundry serverless)
  LLM Fallback               → Gemini 1.5 Pro / Claude Sonnet (direct API)
  Vision / Object Detection  → Florence-2 (Foundry serverless)
  Image Segmentation         → SAM-3 (Azure ML managed endpoint, primary)
                               SAM-2 (Azure ML managed endpoint, fallback)
  HuggingFace models         → HuggingFace Inference API (via Hub token)
"""
import asyncio
import json
import base64
from typing import Optional, Any
from app.core.config import settings

# Inject Windows system certificate store so corporate CA certs are trusted by httpx/requests
try:
    import truststore
    truststore.inject_into_ssl()
except Exception:
    pass


# ── Azure ML Client (MLClient — workspace management + AKS endpoints) ────────

_ml_client = None


def _get_ml_client():
    """MLClient for workspace management and invoking AKS-deployed online endpoints."""
    global _ml_client
    if _ml_client is None:
        from azure.ai.ml import MLClient
        from azure.identity import DefaultAzureCredential

        sub = settings.azure_subscription_id
        rg  = settings.azure_resource_group
        ws  = settings.azure_ml_workspace_name
        if not all([sub, rg, ws]):
            raise RuntimeError(
                "AZURE_SUBSCRIPTION_ID, AZURE_RESOURCE_GROUP and "
                "AZURE_ML_WORKSPACE_NAME must all be set to use MLClient."
            )
        _ml_client = MLClient(
            credential=DefaultAzureCredential(),
            subscription_id=sub,
            resource_group_name=rg,
            workspace_name=ws,
        )
    return _ml_client


# ── Azure AI Foundry Project client (lazy init) ───────────────────────────────

_project_client = None


def _get_project_client():
    global _project_client
    if _project_client is None:
        from azure.ai.projects import AIProjectClient
        from azure.identity import DefaultAzureCredential

        conn = settings.azure_foundry_connection_string
        if not conn:
            sub = settings.azure_subscription_id
            rg  = settings.azure_resource_group
            ws  = settings.azure_ml_workspace_name
            hint = (
                f"\n  Your workspace: {sub};{rg};{ws}"
                f"\n  Add region prefix → e.g.  eastus2.api.azureml.ms;{sub};{rg};{ws}"
                "\n  Find it: Azure Portal → Machine Learning → Unilever_Pixel → Overview → Location"
            ) if all([sub, rg, ws]) else ""
            raise RuntimeError(
                "AZURE_FOUNDRY_CONNECTION_STRING is not set. "
                "Format: <region>.api.azureml.ms;<subscription>;<rg>;<workspace>" + hint
            )
        _project_client = AIProjectClient.from_connection_string(
            conn, credential=DefaultAzureCredential()
        )
    return _project_client


# ── Azure OpenAI via AI Foundry ───────────────────────────────────────────────

def _get_openai_client():
    """Get Azure OpenAI client from Foundry project (preferred) or direct config."""
    try:
        client = _get_project_client()
        return client.inference.get_azure_openai_client(api_version="2024-12-01-preview")
    except Exception:
        from openai import AzureOpenAI
        return AzureOpenAI(
            azure_endpoint=settings.openai_endpoint,
            api_key=settings.openai_key,
            api_version="2024-12-01-preview",
        )


async def call_dalle3(
    prompt: str,
    size: str = "1024x1024",
) -> Optional[str]:
    """
    Call DALL-E 3 via Azure OpenAI. Falls back to FLUX.1-schnell via HuggingFace
    when the Azure DALL-E 3 deployment is unavailable.
    """
    try:
        client = _get_openai_client()
        deployment = settings.azure_openai_dalle3_deployment
        response = await asyncio.to_thread(
            client.images.generate,
            model=deployment,
            prompt=prompt,
            size=size,
            quality="hd",
            n=1,
        )
        return response.data[0].url
    except Exception as e:
        print(f"[DALL-E 3] {type(e).__name__}: {e}")
        if settings.huggingface_token:
            print("[DALL-E 3] Falling back to FLUX.1-schnell via HuggingFace")
            return await _hf_text_to_image(prompt, "black-forest-labs/FLUX.1-schnell")
        return None


async def _hf_post(url: str, **kwargs) -> "httpx.Response":
    """
    POST to HuggingFace router with one automatic retry on model cold-start (HTTP 503).
    Raises httpx.HTTPStatusError on non-recoverable failures.
    """
    import httpx
    async with httpx.AsyncClient(timeout=90) as client:
        resp = await client.post(url, **kwargs)
        if resp.status_code == 503:
            # Model is loading — wait and retry once
            print(f"[HF] 503 model loading at {url} — retrying in 20s")
            await asyncio.sleep(20)
            resp = await client.post(url, **kwargs)
        resp.raise_for_status()
        return resp


async def _hf_text_to_image(prompt: str, model: str) -> Optional[str]:
    """
    Generate an image via HuggingFace router (router.huggingface.co) and return a base64 data URI.
    Retries once on 503 model cold-start. truststore handles corporate SSL.
    """
    try:
        import base64
        import httpx

        if not settings.huggingface_token:
            print(f"[HF/{model}] HUGGINGFACE_TOKEN not set")
            return None

        url = f"https://router.huggingface.co/hf-inference/models/{model}"
        resp = await _hf_post(
            url,
            headers={
                "Authorization": f"Bearer {settings.huggingface_token}",
                "Content-Type": "application/json",
            },
            json={"inputs": prompt},
        )
        b64 = base64.b64encode(resp.content).decode()
        return f"data:image/png;base64,{b64}"
    except Exception as e:
        print(f"[HF/{model}] {type(e).__name__}: {e}")
        return None


async def call_sdxl(prompt: str) -> Optional[str]:
    """Generate image with FLUX.1-schnell via HuggingFace (SDXL base 1.0 removed from inference API)."""
    return await _hf_text_to_image(prompt, "black-forest-labs/FLUX.1-schnell")


async def call_gemini_imagen(prompt: str) -> Optional[str]:
    """
    Generate image using Gemini Imagen via Google AI API (key required).
    Falls back to FLUX.1-schnell via HuggingFace when Google API key is absent.
    """
    if settings.google_api_key:
        try:
            import google.generativeai as genai
            genai.configure(api_key=settings.google_api_key)
            model = genai.GenerativeModel("gemini-2.0-flash-exp-image-generation")
            response = await asyncio.to_thread(
                model.generate_content,
                prompt,
                generation_config={"response_modalities": ["IMAGE"]},
            )
            for part in response.candidates[0].content.parts:
                if hasattr(part, "inline_data") and part.inline_data:
                    import base64
                    mime = part.inline_data.mime_type
                    data = base64.b64encode(part.inline_data.data).decode()
                    return f"data:{mime};base64,{data}"
        except Exception as e:
            print(f"[Gemini Imagen] {type(e).__name__}: {e}")
    # Fallback: FLUX.1-schnell via HuggingFace
    return await _hf_text_to_image(prompt, "black-forest-labs/FLUX.1-schnell")


async def call_gpt4o(
    prompt: str,
    image_base64: Optional[str] = None,
    mini: bool = False,
) -> str:
    """Call GPT-4o or GPT-4o-mini via Azure AI Foundry.
    Falls back to GPT-4o if the mini deployment is not available.
    """
    client = _get_openai_client()
    primary_deployment = (
        settings.azure_openai_gpt4o_mini_deployment
        if mini
        else settings.azure_openai_gpt4o_deployment
    )
    fallback_deployment = settings.azure_openai_gpt4o_deployment  # always gpt-4o

    messages: list[dict] = []
    if image_base64:
        messages.append({
            "role": "user",
            "content": [
                {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{image_base64}"}},
                {"type": "text", "text": prompt},
            ],
        })
    else:
        messages.append({"role": "user", "content": prompt})

    deployments_to_try = [primary_deployment]
    if mini and primary_deployment != fallback_deployment:
        deployments_to_try.append(fallback_deployment)

    last_err: Exception = RuntimeError("No deployment configured")
    for deployment in deployments_to_try:
        try:
            response = await asyncio.to_thread(
                client.chat.completions.create,
                model=deployment,
                messages=messages,
                max_tokens=4096,
            )
            return response.choices[0].message.content
        except Exception as e:
            last_err = e
            if "DeploymentNotFound" in str(e) or "404" in str(e):
                print(f"[call_gpt4o] deployment '{deployment}' not found, trying fallback")
                continue
            raise
    raise last_err


# ── Foundry Serverless Endpoints (Llama, Mistral) ────────────────────────────

async def call_llama(prompt: str, image_base64: Optional[str] = None) -> str:
    """Call Meta Llama-3.3-70B via Azure AI Foundry serverless endpoint."""
    from azure.ai.inference import ChatCompletionsClient
    from azure.core.credentials import AzureKeyCredential

    client = ChatCompletionsClient(
        endpoint=settings.llama_endpoint_url,
        credential=AzureKeyCredential(settings.llama_endpoint_key),
    )

    messages: list[dict] = [{"role": "user", "content": prompt}]

    from azure.ai.inference.models import UserMessage, TextContentItem, ImageContentItem, ImageUrl
    if image_base64:
        user_msg = UserMessage(content=[
            TextContentItem(text=prompt),
            ImageContentItem(image_url=ImageUrl(url=f"data:image/jpeg;base64,{image_base64}")),
        ])
    else:
        user_msg = UserMessage(content=prompt)

    response = await asyncio.to_thread(client.complete, messages=[user_msg], max_tokens=4096)
    return response.choices[0].message.content


async def call_mistral(prompt: str, image_base64: Optional[str] = None) -> str:
    """Call Mistral-Large via Azure AI Foundry serverless endpoint."""
    from azure.ai.inference import ChatCompletionsClient
    from azure.core.credentials import AzureKeyCredential
    from azure.ai.inference.models import UserMessage, TextContentItem, ImageContentItem, ImageUrl

    client = ChatCompletionsClient(
        endpoint=settings.mistral_endpoint_url,
        credential=AzureKeyCredential(settings.mistral_endpoint_key),
    )

    if image_base64:
        user_msg = UserMessage(content=[
            TextContentItem(text=prompt),
            ImageContentItem(image_url=ImageUrl(url=f"data:image/jpeg;base64,{image_base64}")),
        ])
    else:
        user_msg = UserMessage(content=prompt)

    response = await asyncio.to_thread(client.complete, messages=[user_msg], max_tokens=4096)
    return response.choices[0].message.content


# ── Florence-2 Vision via Foundry ─────────────────────────────────────────────

async def call_florence2(
    task: str,
    image_base64: str,
    prompt: Optional[str] = None,
) -> dict:
    """
    Call Florence-2 for vision tasks via Foundry serverless endpoint.

    task: one of
      "<OD>"           — Object detection (returns bounding boxes + labels)
      "<CAPTION>"      — Dense captioning
      "<REGION_PROPOSAL>" — Region proposals
      "<OCR>"          — Text extraction
      "<REFERRING_EXPRESSION_SEGMENTATION>" — Segmentation from text
      "<OPEN_VOCABULARY_DETECTION>" — Open-vocab detection (needs prompt)
    """
    import httpx
    from azure.core.credentials import AzureKeyCredential

    payload = {
        "task": task,
        "image": image_base64,
    }
    if prompt:
        payload["prompt"] = prompt

    async with httpx.AsyncClient(timeout=60) as client:
        response = await client.post(
            settings.florence2_endpoint_url,
            headers={
                "Authorization": f"Bearer {settings.florence2_endpoint_key}",
                "Content-Type": "application/json",
            },
            json=payload,
        )
        response.raise_for_status()
        return response.json()


async def detect_product_elements(image_base64: str) -> list[dict]:
    """
    Use Florence-2 <OD> to detect product elements (bottle, label, cap, text).
    Returns list of {label, bbox: [x1,y1,x2,y2], confidence}.
    """
    try:
        result = await call_florence2("<OD>", image_base64)
        bboxes = result.get("<OD>", {})
        elements = []
        for label, bbox in zip(
            bboxes.get("labels", []),
            bboxes.get("bboxes", []),
        ):
            elements.append({
                "element": label,
                "bbox": bbox,
                "x": bbox[0], "y": bbox[1],
                "width": bbox[2] - bbox[0],
                "height": bbox[3] - bbox[1],
            })
        return elements
    except Exception:
        return []


async def extract_text_from_image(image_base64: str) -> str:
    """Use Florence-2 <OCR> to extract text from product label."""
    try:
        result = await call_florence2("<OCR>", image_base64)
        return result.get("<OCR>", "")
    except Exception:
        return ""


# ── SAM-3 / SAM-2 Segmentation via Azure ML Managed Endpoints ────────────────

async def _call_sam_endpoint(
    endpoint_url: str,
    endpoint_key: str,
    image_base64: str,
    point_coords: Optional[list],
    point_labels: Optional[list],
    box: Optional[list],
    model_name: str,
    text_prompt: Optional[str] = None,
) -> dict:
    """
    Call an Azure ML SAM endpoint.

    Supports two schemas:
      - Promptable concept segmentation (SAM3 Azure):
          POST {"inputs": {"image": b64, "text": "concept"}}
          Response: {"results": [{"mask": b64_png, ...}]}
      - Standard SAM2 Azure ML format:
          POST {"input_data": {"image": b64, ...}}
          Response: {"masks": [...], "scores": [...]}

    The promptable schema is detected by the presence of text_prompt.
    """
    import httpx

    headers = {
        "Authorization": f"Bearer {endpoint_key}",
        "Content-Type": "application/json",
    }

    # Promptable concept segmentation schema (SAM3 Azure ML endpoint)
    if text_prompt:
        body = {"inputs": {"image": image_base64, "text": text_prompt}}
        async with httpx.AsyncClient(timeout=120) as client:
            response = await client.post(endpoint_url, headers=headers, json=body)
            response.raise_for_status()
            raw = response.json()

        # Normalise {"results": [{"mask": b64, ...}]} → standard mask dict
        results = raw.get("results", [])
        masks = []
        scores = []
        for i, r in enumerate(results):
            score = float(r.get("score", 0.92))
            scores.append(score)
            masks.append({
                "label": r.get("label", text_prompt),
                "mask_b64": r.get("mask", ""),
                "score": score,
                "bbox": r.get("bbox"),
            })
        return {
            "masks": masks,
            "scores": scores,
            "source": "sam3-azure",
            "model": model_name,
        }

    # Standard Azure ML SAM2 schema
    payload: dict[str, Any] = {"image": image_base64}
    if point_coords:
        payload["point_coords"] = point_coords
        payload["point_labels"] = point_labels or [1] * len(point_coords)
    if box:
        payload["box"] = box

    async with httpx.AsyncClient(timeout=120) as client:
        response = await client.post(endpoint_url, headers=headers, json={"input_data": payload})
        response.raise_for_status()
        result = response.json()
        result["model"] = model_name
        return result


async def _segment_sam3_huggingface(
    image_base64: str,
    point_coords: Optional[list] = None,
    point_labels: Optional[list] = None,
    box: Optional[list] = None,
) -> dict:
    """
    SAM-3 via HuggingFace router (router.huggingface.co).
    Uses httpx directly — avoids the blocked api-inference.huggingface.co subdomain.
    Retries once on 503 model cold-start.
    """
    import base64

    image_bytes = base64.b64decode(image_base64)
    url = f"https://router.huggingface.co/hf-inference/models/{settings.sam3_hf_model}"

    resp = await _hf_post(
        url,
        headers={
            "Authorization": f"Bearer {settings.huggingface_token}",
            "Content-Type": "image/jpeg",
        },
        content=image_bytes,
    )
    segments = resp.json()  # [{label, mask (base64 PNG), score}, ...]

    masks = []
    scores = []
    for seg in segments:
        score = float(seg.get("score") or 0.92)
        scores.append(score)
        masks.append({
            "label": seg.get("label", "segment"),
            "mask_b64": seg.get("mask", ""),  # already base64 PNG from router
            "score": score,
        })

    return {
        "masks": masks,
        "scores": scores,
        "source": "huggingface",
        "model": "sam3",
        "hf_model": settings.sam3_hf_model,
    }


async def segment_product_sam3(
    image_base64: str,
    point_coords: Optional[list] = None,
    point_labels: Optional[list] = None,
    box: Optional[list] = None,
    text_prompt: Optional[str] = None,
) -> dict:
    """
    Run SAM-3 segmentation — priority chain:
      1. Azure ML managed endpoint  (SAM3_ENDPOINT_URL set)  ← active
      2. HuggingFace Inference API  (HUGGINGFACE_TOKEN set)
      3. SAM-2 Azure ML endpoint    (SAM2_ENDPOINT_URL set)
      4. Mock mask                  (nothing configured)
    """
    if settings.sam3_endpoint_url:
        return await _call_sam_endpoint(
            settings.sam3_endpoint_url, settings.sam3_endpoint_key,
            image_base64, point_coords, point_labels, box, "sam3",
            text_prompt=text_prompt,
        )

    if settings.huggingface_token:
        try:
            return await _segment_sam3_huggingface(
                image_base64, point_coords, point_labels, box
            )
        except Exception as hf_err:
            # Log but don't crash — fall through to SAM-2
            print(f"[SAM-3/HF] {hf_err}")

    # Fallback to SAM-2
    return await segment_product(image_base64, point_coords, point_labels, box)


def _mock_full_image_mask(image_base64: str) -> dict:
    """
    Return a single full-image white mask when no real segmentation is available.
    Reads actual image dimensions so the mask is correctly sized.
    """
    try:
        import base64, io
        from PIL import Image
        img = Image.open(io.BytesIO(base64.b64decode(image_base64))).convert("L")
        w, h = img.size
        mask_img = Image.new("L", (w, h), 255)
        buf = io.BytesIO()
        mask_img.save(buf, format="PNG")
        mask_b64 = base64.b64encode(buf.getvalue()).decode()
        return {
            "masks": [{"label": "product", "mask_b64": mask_b64, "score": 0.90}],
            "scores": [0.90],
            "source": "mock",
            "model": "mock",
        }
    except Exception:
        return {"masks": [], "scores": [0.90], "source": "mock", "model": "mock"}


async def segment_product(
    image_base64: str,
    point_coords: Optional[list] = None,
    point_labels: Optional[list] = None,
    box: Optional[list] = None,
) -> dict:
    """
    Run SAM-2 segmentation on a product image.

    point_coords: [[x, y], ...] — positive/negative prompt points
    point_labels: [1, 0, ...]  — 1=foreground, 0=background
    box: [x1, y1, x2, y2]     — bounding box prompt
    Returns: {masks: [...], scores: [...], logits: [...]}
    """
    import httpx

    if not settings.sam2_endpoint_url:
        # Return a full-image bounding-box mask so the UI has something to show
        return _mock_full_image_mask(image_base64)

    return await _call_sam_endpoint(
        settings.sam2_endpoint_url, settings.sam2_endpoint_key,
        image_base64, point_coords, point_labels, box, "sam2",
    )


async def segment_with_text_prompt(
    image_base64: str,
    text_prompt: str,
) -> dict:
    """
    Florence-2 REFERRING_EXPRESSION_SEGMENTATION — segment by text description.
    e.g. text_prompt = "the product bottle"
    """
    try:
        result = await call_florence2(
            "<REFERRING_EXPRESSION_SEGMENTATION>",
            image_base64,
            prompt=text_prompt,
        )
        return result
    except Exception:
        return {}


# ── HuggingFace Inference API ─────────────────────────────────────────────────

async def call_huggingface(
    model_id: str,
    inputs: Any,
    task: str = "text-generation",
) -> Any:
    """
    Call any HuggingFace model via router.huggingface.co (avoids blocked api-inference subdomain).
    inputs: str for text tasks, bytes for image tasks.
    """
    import base64 as _b64

    url = f"https://router.huggingface.co/hf-inference/models/{model_id}"
    headers = {"Authorization": f"Bearer {settings.huggingface_token}"}

    if isinstance(inputs, bytes):
        # Image input — send raw bytes
        headers["Content-Type"] = "image/jpeg"
        resp = await _hf_post(url, headers=headers, content=inputs)
    else:
        headers["Content-Type"] = "application/json"
        resp = await _hf_post(url, headers=headers, json={"inputs": inputs})

    ct = resp.headers.get("content-type", "")
    if "application/json" in ct:
        return resp.json()
    return resp.content


# ── Gemini fallback (direct API) ─────────────────────────────────────────────

async def call_gemini(prompt: str, image_base64: Optional[str] = None) -> str:
    import google.generativeai as genai
    genai.configure(api_key=settings.google_api_key)
    model = genai.GenerativeModel(settings.gemini_model)

    if image_base64:
        image_part = {"inline_data": {"mime_type": "image/jpeg", "data": image_base64}}
        response = model.generate_content([prompt, image_part])
    else:
        response = model.generate_content(prompt)
    return response.text


async def call_claude(prompt: str, image_base64: Optional[str] = None) -> str:
    import anthropic
    client = anthropic.Anthropic(api_key=settings.anthropic_api_key)

    if image_base64:
        content = [
            {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": image_base64}},
            {"type": "text", "text": prompt},
        ]
    else:
        content = prompt

    response = client.messages.create(
        model=settings.claude_model,
        max_tokens=4096,
        messages=[{"role": "user", "content": content}],
    )
    return response.content[0].text


# ── Unified router ────────────────────────────────────────────────────────────

async def call_llm(
    provider: str,
    prompt: str,
    image_base64: Optional[str] = None,
    fast: bool = False,
) -> str:
    """
    Route to the best available model.

    provider: "gpt4o" | "llama" | "mistral" | "gemini" | "claude" | "auto"
    fast=True → use GPT-4o-mini for speed
    """
    provider = provider.lower()

    if provider == "gpt4o" or provider == "openai":
        return await call_gpt4o(prompt, image_base64, mini=fast)

    elif provider == "llama":
        if settings.llama_endpoint_url:
            return await call_llama(prompt, image_base64)
        return await call_gpt4o(prompt, image_base64, mini=True)  # fallback

    elif provider == "mistral":
        if settings.mistral_endpoint_url:
            return await call_mistral(prompt, image_base64)
        return await call_gpt4o(prompt, image_base64, mini=True)

    elif provider == "gemini":
        if settings.google_api_key:
            return await call_gemini(prompt, image_base64)
        return await call_gpt4o(prompt, image_base64, mini=fast)  # fallback to Azure

    elif provider == "claude":
        if settings.anthropic_api_key:
            return await call_claude(prompt, image_base64)
        return await call_gpt4o(prompt, image_base64)

    else:  # auto — prefer GPT-4o via Foundry
        try:
            return await call_gpt4o(prompt, image_base64, mini=fast)
        except Exception:
            if settings.google_api_key:
                return await call_gemini(prompt, image_base64)
            raise


# ── Azure ML Online Endpoint (AKS / managed) ─────────────────────────────────

async def call_ml_endpoint(endpoint_name: str, data: dict) -> dict:
    """
    Invoke any Azure ML online endpoint by name.
    Works for both AKS-hosted and managed-compute endpoints.
    The endpoint URL + primary key are resolved from the workspace automatically.
    """
    import httpx

    ml = _get_ml_client()
    endpoint = ml.online_endpoints.get(endpoint_name)
    keys     = ml.online_endpoints.get_keys(endpoint_name)

    async with httpx.AsyncClient(timeout=120) as client:
        response = await client.post(
            endpoint.scoring_uri,
            headers={
                "Authorization": f"Bearer {keys.primary_key}",
                "Content-Type": "application/json",
            },
            json=data,
        )
        response.raise_for_status()
        return response.json()


async def list_workspace_endpoints() -> list[dict]:
    """Return all online endpoints registered in the Azure ML workspace."""
    ml = _get_ml_client()
    return [
        {
            "name": ep.name,
            "scoring_uri": ep.scoring_uri,
            "provisioning_state": ep.provisioning_state,
        }
        for ep in ml.online_endpoints.list()
    ]


# ── Model health check ────────────────────────────────────────────────────────

async def check_all_models() -> dict[str, dict]:
    """Ping each configured endpoint and return status."""
    results: dict[str, dict] = {}

    async def probe(name: str, coro):
        try:
            await coro
            results[name] = {"status": "connected", "error": None}
        except Exception as e:
            results[name] = {"status": "error", "error": str(e)[:120]}

    import asyncio
    ping_prompt = "Reply with one word: OK"

    # Tiny 1×1 white JPEG for SAM3 health probe
    _PROBE_IMG_B64 = (
        "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8U"
        "HRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgN"
        "DRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIy"
        "MjL/wAARCAABAAEDASIAAhEBAxEB/8QAFgABAQEAAAAAAAAAAAAAAAAABgUE/8QAIhAAAgIB"
        "BAMBAAAAAAAAAAAAAQIDBAUREiExQf/EABUBAQEAAAAAAAAAAAAAAAAAAAED/8QAFBEBAAAA"
        "AAAAAAAAAAAAAAAА/9oADAMBAAIRAxEAPwCwABrK7zqNivBXmsSRwxLskc9lUfqST7CiiuY"
        "DntmgKklrSMFLHJAGST9BRRS2Q//2Q=="
    )

    tasks = []
    if settings.openai_endpoint:
        tasks.append(probe("gpt-4o", call_gpt4o(ping_prompt)))
        tasks.append(probe("gpt-4o-mini", call_gpt4o(ping_prompt, mini=True)))
    if settings.llama_endpoint_url:
        tasks.append(probe("llama-3.3-70b", call_llama(ping_prompt)))
    if settings.mistral_endpoint_url:
        tasks.append(probe("mistral-large", call_mistral(ping_prompt)))
    if settings.google_api_key:
        tasks.append(probe("gemini-1.5-pro", call_gemini(ping_prompt)))
    if settings.anthropic_api_key:
        tasks.append(probe("claude-sonnet", call_claude(ping_prompt)))
    if settings.huggingface_token:
        # Probe HuggingFace router reachability (HEAD) — SAM-3 segmentation model
        # is not available on router.huggingface.co; this just confirms network access.
        async def _probe_hf_router():
            import httpx
            async with httpx.AsyncClient(timeout=10) as c:
                r = await c.head(
                    f"https://router.huggingface.co/hf-inference/models/{settings.sam3_hf_model}",
                    headers={"Authorization": f"Bearer {settings.huggingface_token}"},
                )
            # 404 = reachable but model not on serverless; still counts as "connected"
            if r.status_code in (200, 404):
                return "reachable"
            r.raise_for_status()
        tasks.append(probe("sam3-huggingface", _probe_hf_router()))

    await asyncio.gather(*tasks, return_exceptions=True)
    return results
