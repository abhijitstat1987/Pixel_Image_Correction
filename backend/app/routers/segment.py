"""Image segmentation with LLM-assisted prompt refinement and pixel-level correction."""
import asyncio
import base64
import io
import json
from fastapi import APIRouter, Form, UploadFile, File
from app.services import foundry_service
from app.core.config import settings

router = APIRouter(prefix="/segment", tags=["segmentation"])

_ACTION_COLORS = {
    "isolate":   (59,  130, 246, 90),
    "remove":    (239,  68,  68, 90),
    "highlight": (16,  185, 129, 90),
    "mask":      (139,  92, 246, 90),
}


@router.post("/refine-prompt")
async def refine_prompt(
    user_prompt: str = Form(),
    sku_name: str = Form("product"),
):
    """
    Use GPT-4o-mini to convert a natural-language instruction into a structured
    segmentation spec that SAM / GroundingDINO can act on.
    Returns: {refined_prompt, object_label, action, text_query}
    """
    gpt_prompt = (
        "You are an expert at writing prompts for image segmentation AI models "
        "(SAM2, GroundingDINO). Convert the user's intent into precise, structured "
        "segmentation instructions.\n\n"
        f"Product context: '{sku_name}'\n"
        f"User instruction: \"{user_prompt}\"\n\n"
        "Return ONLY a valid JSON object (no markdown fences, no extra text):\n"
        "{\n"
        '  "refined_prompt": "1-2 sentence precise description for the segmentation model",\n'
        '  "object_label": "short label for the region (e.g. product bottle, background, label area)",\n'
        '  "action": "one of: isolate | remove | highlight | mask",\n'
        '  "text_query": "3-5 word phrase for GroundingDINO (e.g. shampoo bottle)"\n'
        "}"
    )
    try:
        raw = await foundry_service.call_gpt4o(gpt_prompt, mini=True)
        # Strip possible markdown code fences
        clean = raw.strip()
        if clean.startswith("```"):
            clean = clean.split("\n", 1)[1].rsplit("```", 1)[0].strip()
        result = json.loads(clean)
        for k in ("refined_prompt", "object_label", "action", "text_query"):
            if k not in result:
                raise ValueError(f"Missing key: {k}")
        # Normalise action
        if result["action"] not in _ACTION_COLORS:
            result["action"] = "highlight"
        return result
    except Exception as e:
        print(f"[refine-prompt] LLM error: {e}")
        # Fallback — return structured version of original prompt
        return {
            "refined_prompt": user_prompt,
            "object_label": "product",
            "action": "highlight",
            "text_query": user_prompt[:60],
        }


@router.post("/run")
async def run_segmentation(
    image: UploadFile = File(),
    text_query: str = Form("product"),
    action: str = Form("highlight"),
    label: str = Form("product"),
):
    """
    Run text-prompted segmentation on the uploaded image.

    Pipeline:
      1. GroundingDINO via HuggingFace router  (text-prompted bounding box)
      2. Estimated centre-crop bbox             (fallback when model unavailable)

    Returns the original image with a semi-transparent colour overlay drawn
    over the detected region, plus mask metadata.
    """
    image_bytes = await image.read()
    image_b64 = base64.b64encode(image_bytes).decode()

    annotated_b64, masks, source = await _run_pipeline(
        image_bytes, image_b64, text_query, action, label
    )
    return {
        "annotated_image_b64": annotated_b64,
        "masks": masks,
        "source": source,
        "label": label,
        "action": action,
    }


async def _run_pipeline(image_bytes: bytes, image_b64: str, text_query: str, action: str, label: str):
    from PIL import Image, ImageDraw
    from app.services import foundry_service as fs

    bbox = None
    pixel_mask_b64 = None  # raw PNG mask from SAM3
    source = "estimated"
    sam3_masks = None

    # ── 1. Try SAM-3 Azure ML endpoint (primary — real segmentation) ──────────
    if settings.sam3_endpoint_url:
        try:
            result = await fs.segment_product_sam3(
                image_b64,
                text_prompt=text_query,
            )
            masks = result.get("masks", [])
            if masks:
                best = max(masks, key=lambda m: m.get("score", 0))
                # Prefer pixel mask; fall back to bbox rectangle
                pixel_mask_b64 = best.get("mask_b64") or best.get("mask") or None
                if best.get("bbox"):
                    bbox = best["bbox"]
                source = result.get("source", "sam3-azure")
                sam3_masks = masks
                print(f"[SAM3/Azure] {len(masks)} mask(s), pixel_mask={bool(pixel_mask_b64)}, bbox={bbox}, source={source}")
        except Exception as e:
            print(f"[SAM3/Azure] {type(e).__name__}: {e}")

    # ── 2. Build overlay with Pillow ─────────────────────────────────────────
    img = Image.open(io.BytesIO(image_bytes)).convert("RGBA")
    w, h = img.size

    color = _ACTION_COLORS.get(action, (16, 185, 129, 90))
    border_color = color[:3] + (220,)

    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    used_pixel_mask = False

    if pixel_mask_b64:
        try:
            import numpy as np
            mask_bytes = base64.b64decode(pixel_mask_b64)
            mask_img = Image.open(io.BytesIO(mask_bytes)).convert("L")
            mask_img = mask_img.resize((w, h), Image.LANCZOS)
            mask_arr = np.array(mask_img, dtype=np.float32) / 255.0  # 0.0–1.0

            # Build RGBA overlay: solid colour tinted by mask intensity
            rgba = np.zeros((h, w, 4), dtype=np.uint8)
            rgba[:, :, 0] = color[0]
            rgba[:, :, 1] = color[1]
            rgba[:, :, 2] = color[2]
            rgba[:, :, 3] = (mask_arr * color[3]).astype(np.uint8)

            overlay = Image.fromarray(rgba, mode="RGBA")

            # Thin contour border: erode mask and XOR to find edges
            from PIL import ImageFilter
            eroded = mask_img.filter(ImageFilter.MinFilter(5))
            edge_arr = np.array(mask_img, dtype=np.int16) - np.array(eroded, dtype=np.int16)
            edge_arr = np.clip(edge_arr, 0, 255).astype(np.uint8)
            border_rgba = np.zeros((h, w, 4), dtype=np.uint8)
            border_rgba[:, :, 0] = border_color[0]
            border_rgba[:, :, 1] = border_color[1]
            border_rgba[:, :, 2] = border_color[2]
            border_rgba[:, :, 3] = edge_arr
            border_layer = Image.fromarray(border_rgba, mode="RGBA")
            overlay = Image.alpha_composite(overlay, border_layer)

            # Derive bbox from mask for badge placement
            if bbox is None:
                ys, xs = np.where(mask_arr > 0.3)
                if len(xs) and len(ys):
                    bbox = [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())]

            used_pixel_mask = True
        except Exception as me:
            print(f"[SAM3/mask-composite] {me} — falling back to bbox rectangle")
            pixel_mask_b64 = None

    if not used_pixel_mask:
        # Rectangle fallback
        if bbox is None:
            mx, my = int(w * 0.12), int(h * 0.08)
            bbox = [mx, my, w - mx, h - my]
        draw = ImageDraw.Draw(overlay)
        draw.rectangle(bbox, fill=color)
        draw.rectangle(bbox, outline=border_color, width=4)

    # Label badge — anchored to top-left of detected region
    badge_x = (bbox[0] if bbox else 10) + 6
    badge_y = max((bbox[1] if bbox else 10) - 22, 2)
    badge_text = f"  {label}  "
    draw2 = ImageDraw.Draw(overlay)
    draw2.rectangle([badge_x - 2, badge_y, badge_x + len(badge_text) * 7, badge_y + 18],
                    fill=border_color)
    try:
        draw2.text((badge_x, badge_y + 2), badge_text, fill=(255, 255, 255, 255))
    except Exception:
        pass

    annotated = Image.alpha_composite(img, overlay).convert("RGB")
    buf = io.BytesIO()
    annotated.save(buf, format="JPEG", quality=92)
    annotated_b64 = base64.b64encode(buf.getvalue()).decode()

    if sam3_masks:
        for m in sam3_masks:
            m["source"] = source
        return_masks = sam3_masks
    else:
        return_masks = [{
            "label": label,
            "bbox": bbox,
            "score": 0.70,
            "source": source,
        }]
    return annotated_b64, return_masks, source


# ── Color helpers ──────────────────────────────────────────────────────────────
_COLOR_MAP = {
    "black": (0, 0, 0, 255),
    "white": (255, 255, 255, 255),
    "transparent": (0, 0, 0, 0),
    "gray": (128, 128, 128, 255),
    "grey": (128, 128, 128, 255),
    "red": (220, 38, 38, 255),
    "blue": (37, 99, 235, 255),
    "green": (22, 163, 74, 255),
}

def _parse_color(color_str: str) -> tuple:
    s = color_str.strip().lower()
    if s in _COLOR_MAP:
        return _COLOR_MAP[s]
    if s.startswith("#"):
        h = s.lstrip("#")
        if len(h) == 6:
            return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)
    return (255, 255, 255, 255)  # default white


@router.post("/apply-correction")
async def apply_image_correction(
    image: UploadFile = File(),
    instruction: str = Form(""),
    text_query: str = Form("product"),
):
    """
    Apply pixel-level corrections to an image based on a natural-language instruction.

    Pipeline:
      1. LLM parses instruction → extracts background_color, center_product,
         remove_background, output_size flags
      2. SAM-3 Azure ML segments the product (if remove_background requested)
      3. Pillow applies: mask-based background removal, centering, background fill
      4. Returns corrected JPEG as base64
    """
    from PIL import Image as PILImage
    import numpy as np

    image_bytes = await image.read()
    image_b64 = base64.b64encode(image_bytes).decode()

    # ── 1. LLM parse the instruction ──────────────────────────────────────────
    correction_params: dict = {
        "background_color": "white",
        "center_product": True,
        "remove_background": True,
        "text_query": text_query,
        "output_size": None,
    }

    if instruction.strip():
        parse_prompt = (
            "You are an image correction parser. Extract correction parameters from the instruction.\n\n"
            f'Instruction: "{instruction}"\n\n'
            "Return ONLY valid JSON (no markdown):\n"
            "{\n"
            '  "background_color": "black" | "white" | "transparent" | "#hex",\n'
            '  "center_product": true | false,\n'
            '  "remove_background": true | false,\n'
            '  "text_query": "short description of the product to isolate (e.g. bottle, lotion bottle)",\n'
            '  "output_size": null | 2000\n'
            "}"
        )
        try:
            raw = await foundry_service.call_gpt4o(parse_prompt, mini=True)
            clean = raw.strip()
            if clean.startswith("```"):
                clean = clean.split("\n", 1)[1].rsplit("```", 1)[0].strip()
            parsed = json.loads(clean)
            correction_params.update({k: v for k, v in parsed.items() if v is not None})
            print(f"[apply-correction] params: {correction_params}")
        except Exception as e:
            print(f"[apply-correction] LLM parse failed: {e} — using defaults")

    # ── 2. SAM-3 segmentation for background removal ───────────────────────────
    product_mask = None
    seg_source = "none"

    if correction_params.get("remove_background") and settings.sam3_endpoint_url:
        try:
            seg_result = await foundry_service.segment_product_sam3(
                image_b64,
                text_prompt=correction_params.get("text_query", text_query),
            )
            masks = seg_result.get("masks", [])
            if masks:
                best = max(masks, key=lambda m: m.get("score", 0))
                mask_b64 = best.get("mask_b64") or best.get("mask") or ""
                if mask_b64:
                    m_img = PILImage.open(io.BytesIO(base64.b64decode(mask_b64))).convert("L")
                    product_mask = m_img
                    seg_source = seg_result.get("source", "sam3-azure")
                    print(f"[apply-correction] SAM3 mask: {m_img.size}, source={seg_source}")
        except Exception as e:
            print(f"[apply-correction] SAM3 failed: {e}")

    # ── 3. Apply corrections with Pillow ──────────────────────────────────────
    img = PILImage.open(io.BytesIO(image_bytes)).convert("RGBA")
    w, h = img.size

    if product_mask is not None:
        # Resize mask to image dimensions
        mask_resized = product_mask.resize((w, h), PILImage.LANCZOS)
        mask_np = np.array(mask_resized, dtype=np.float32) / 255.0

        # Smooth the mask edges (Gaussian-like via multiple box filters)
        from PIL import ImageFilter
        mask_smooth = mask_resized.filter(ImageFilter.GaussianBlur(radius=2))
        mask_np = np.array(mask_smooth, dtype=np.float32) / 255.0

        # Apply mask as alpha — pixels outside mask become transparent
        img_np = np.array(img, dtype=np.uint8)
        img_np[:, :, 3] = (mask_np * 255).astype(np.uint8)
        img = PILImage.fromarray(img_np, mode="RGBA")

    # ── 4. Crop tightly to non-transparent content ────────────────────────────
    if correction_params.get("center_product"):
        bbox = img.getbbox()
        if bbox:
            img = img.crop(bbox)

    # ── 5. Center on a square canvas with 10% padding ─────────────────────────
    if correction_params.get("center_product"):
        pw, ph = img.size
        max_dim = max(pw, ph)
        pad = int(max_dim * 0.12)
        canvas_dim = max_dim + 2 * pad
        canvas = PILImage.new("RGBA", (canvas_dim, canvas_dim), (0, 0, 0, 0))
        paste_x = (canvas_dim - pw) // 2
        paste_y = (canvas_dim - ph) // 2
        canvas.paste(img, (paste_x, paste_y), img)
        img = canvas

    # ── 6. Fill background ────────────────────────────────────────────────────
    bg_rgba = _parse_color(correction_params.get("background_color", "white"))
    background = PILImage.new("RGBA", img.size, bg_rgba)
    result = PILImage.alpha_composite(background, img)

    # ── 7. Optional resize to output_size ─────────────────────────────────────
    out_size = correction_params.get("output_size")
    if out_size and isinstance(out_size, int) and out_size > 0:
        result = result.resize((out_size, out_size), PILImage.LANCZOS)

    # ── 8. Encode as JPEG ─────────────────────────────────────────────────────
    result_rgb = result.convert("RGB")
    buf = io.BytesIO()
    result_rgb.save(buf, format="JPEG", quality=95)
    corrected_b64 = base64.b64encode(buf.getvalue()).decode()

    return {
        "corrected_image_b64": corrected_b64,
        "correction_params": correction_params,
        "used_sam3_mask": product_mask is not None,
        "seg_source": seg_source,
        "original_size": [w, h],
        "output_size": list(result_rgb.size),
    }
