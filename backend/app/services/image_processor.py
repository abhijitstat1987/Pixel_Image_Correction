"""Image processing utilities — resize, crop, background removal, measurements."""
import io
import base64
import re
from typing import Tuple, Optional, List
from PIL import Image, ImageFilter, ImageEnhance

# Pillow 10+ uses Image.Resampling.LANCZOS; older versions expose it as Image.LANCZOS
_LANCZOS = getattr(Image, "Resampling", Image).LANCZOS  # type: ignore[attr-defined]


def load_image_from_bytes(data: bytes) -> Image.Image:
    return Image.open(io.BytesIO(data)).convert("RGBA")


def image_to_bytes(img: Image.Image, fmt: str = "JPEG") -> bytes:
    buf = io.BytesIO()
    if fmt == "JPEG":
        img = img.convert("RGB")
    img.save(buf, format=fmt, quality=95)
    return buf.getvalue()


def image_to_base64(img: Image.Image) -> str:
    return base64.b64encode(image_to_bytes(img)).decode("utf-8")


def bytes_to_base64(data: bytes) -> str:
    return base64.b64encode(data).decode("utf-8")


def resize_to_platform(
    img: Image.Image,
    target_width: int,
    target_height: int,
    maintain_aspect: bool = True,
) -> Image.Image:
    """Resize image to target dimensions, maintaining aspect ratio with padding."""
    if maintain_aspect:
        img.thumbnail((target_width, target_height), _LANCZOS)
        # Pad to exact size with white background
        background = Image.new("RGBA", (target_width, target_height), (255, 255, 255, 255))
        offset = (
            (target_width - img.width) // 2,
            (target_height - img.height) // 2,
        )
        background.paste(img, offset)
        return background
    else:
        return img.resize((target_width, target_height), _LANCZOS)


def remove_background_simple(img: Image.Image) -> Image.Image:
    """Simple white background removal using alpha thresholding."""
    img = img.convert("RGBA")
    data = img.getdata()
    new_data = []
    for pixel in data:
        r, g, b, a = pixel
        # Make near-white pixels transparent
        if r > 240 and g > 240 and b > 240:
            new_data.append((255, 255, 255, 0))
        else:
            new_data.append(pixel)
    img.putdata(new_data)
    return img


def apply_white_background(img: Image.Image) -> Image.Image:
    """Composite image onto pure white background."""
    background = Image.new("RGBA", img.size, (255, 255, 255, 255))
    background.paste(img, mask=img.split()[3] if img.mode == "RGBA" else None)
    return background.convert("RGB")


def enhance_sharpness(img: Image.Image, factor: float = 1.5) -> Image.Image:
    enhancer = ImageEnhance.Sharpness(img)
    return enhancer.enhance(factor)


def enhance_contrast(img: Image.Image, factor: float = 1.1) -> Image.Image:
    enhancer = ImageEnhance.Contrast(img)
    return enhancer.enhance(factor)


def get_image_metadata(data: bytes) -> dict:
    """Extract metadata from image bytes."""
    img = Image.open(io.BytesIO(data))
    return {
        "width": img.width,
        "height": img.height,
        "format": img.format or "UNKNOWN",
        "mode": img.mode,
        "size_bytes": len(data),
        "aspect_ratio": f"{img.width}:{img.height}",
        "megapixels": round(img.width * img.height / 1_000_000, 2),
    }


def crop_to_product(
    img: Image.Image,
    margin_pct: float = 0.05,
) -> Image.Image:
    """
    Attempt to crop tightly around the product using simple bounding-box detection.
    Falls back to original if detection fails.
    """
    try:
        import numpy as np

        arr = np.array(img.convert("RGB"))
        # Find non-white pixels
        mask = ~(
            (arr[:, :, 0] > 245)
            & (arr[:, :, 1] > 245)
            & (arr[:, :, 2] > 245)
        )
        rows = np.any(mask, axis=1)
        cols = np.any(mask, axis=0)
        if not rows.any() or not cols.any():
            return img
        rmin, rmax = np.where(rows)[0][[0, -1]]
        cmin, cmax = np.where(cols)[0][[0, -1]]

        margin_w = int(img.width * margin_pct)
        margin_h = int(img.height * margin_pct)

        left = max(0, cmin - margin_w)
        top = max(0, rmin - margin_h)
        right = min(img.width, cmax + margin_w)
        bottom = min(img.height, rmax + margin_h)

        return img.crop((left, top, right, bottom))
    except ImportError:
        return img


def measure_elements(img: Image.Image) -> list[dict]:
    """
    Return bounding-box measurements of detected visual elements.
    Real implementation would use Florence-2 / GroundingDINO.
    """
    w, h = img.width, img.height
    return [
        {
            "element": "Product Body",
            "x": int(w * 0.15),
            "y": int(h * 0.10),
            "width": int(w * 0.70),
            "height": int(h * 0.75),
            "coverage_pct": round(0.70 * 0.75 * 100, 1),
        },
        {
            "element": "Label",
            "x": int(w * 0.20),
            "y": int(h * 0.30),
            "width": int(w * 0.60),
            "height": int(h * 0.20),
            "coverage_pct": round(0.60 * 0.20 * 100, 1),
        },
    ]


def compute_sharpness_score(data: bytes) -> float:
    """Compute Laplacian variance as a sharpness proxy (higher = sharper)."""
    try:
        import numpy as np
        from PIL import ImageFilter as F

        img = Image.open(io.BytesIO(data)).convert("L")
        lap = img.filter(F.Kernel(size=(3, 3), kernel=[-1, -1, -1, -1, 8, -1, -1, -1, -1]))  # type: ignore[arg-type]
        arr = np.array(lap, dtype=float)
        return float(arr.var())
    except Exception:
        return 0.0


def parse_dimensions_string(dimensions: str) -> Tuple[int, int]:
    """Parse '2000×2000' or '2000x2000' into (width, height)."""
    sep = "×" if "×" in dimensions else "x"
    parts = dimensions.split(sep)
    return int(parts[0].strip()), int(parts[1].strip())


def validate_dimensions(
    img_width: int,
    img_height: int,
    required_width: int,
    required_height: int,
    tolerance_pct: float = 1.0,
) -> Tuple[bool, str]:
    w_ok = abs(img_width - required_width) / required_width * 100 <= tolerance_pct
    h_ok = abs(img_height - required_height) / required_height * 100 <= tolerance_pct
    if w_ok and h_ok:
        return True, f"Dimensions {img_width}×{img_height} match required {required_width}×{required_height}"
    return (
        False,
        f"Dimensions {img_width}×{img_height} do not match required {required_width}×{required_height}",
    )


# ── Correction engine ─────────────────────────────────────────────────────────

def _remove_background_advanced(img: Image.Image) -> Image.Image:
    """
    Remove background using edge-aware flood-fill from all four corners.
    Works well for product images with solid/near-solid backgrounds.
    """
    img = img.convert("RGBA")
    w, h = img.size
    pixels = img.load()

    # Sample the background colour from corners
    corners = [pixels[0, 0], pixels[w - 1, 0], pixels[0, h - 1], pixels[w - 1, h - 1]]
    bg_r = int(sum(c[0] for c in corners) / 4)
    bg_g = int(sum(c[1] for c in corners) / 4)
    bg_b = int(sum(c[2] for c in corners) / 4)
    threshold = 40

    # BFS flood-fill from every edge pixel that resembles the background
    from collections import deque
    visited = [[False] * h for _ in range(w)]
    queue: deque = deque()

    for x in range(w):
        for y in [0, h - 1]:
            r, g, b = pixels[x, y][:3]
            if abs(r - bg_r) < threshold and abs(g - bg_g) < threshold and abs(b - bg_b) < threshold:
                queue.append((x, y))
                visited[x][y] = True
    for y in range(h):
        for x in [0, w - 1]:
            r, g, b = pixels[x, y][:3]
            if abs(r - bg_r) < threshold and abs(g - bg_g) < threshold and abs(b - bg_b) < threshold:
                if not visited[x][y]:
                    queue.append((x, y))
                    visited[x][y] = True

    while queue:
        cx, cy = queue.popleft()
        pixels[cx, cy] = (255, 255, 255, 0)
        for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
            nx, ny = cx + dx, cy + dy
            if 0 <= nx < w and 0 <= ny < h and not visited[nx][ny]:
                r, g, b = pixels[nx, ny][:3]
                if abs(r - bg_r) < threshold and abs(g - bg_g) < threshold and abs(b - bg_b) < threshold:
                    visited[nx][ny] = True
                    queue.append((nx, ny))

    return img


def _fit_product_to_coverage(img: Image.Image, target_pct: float = 0.70) -> Image.Image:
    """
    Scale the product (non-white content) so it fills target_pct of the canvas height.
    """
    try:
        import numpy as np
        arr = img.convert("RGB")
        data = list(arr.getdata())
        w, h = arr.size
        non_white = [(i % w, i // w) for i, p in enumerate(data)
                     if not (p[0] > 240 and p[1] > 240 and p[2] > 240)]
        if not non_white:
            return img
        xs = [p[0] for p in non_white]
        ys = [p[1] for p in non_white]
        bbox = (min(xs), min(ys), max(xs), max(ys))
        prod_h = bbox[3] - bbox[1]
        if prod_h <= 0:
            return img
        scale = (h * target_pct) / prod_h
        new_w = int(img.width * scale)
        new_h = int(img.height * scale)
        resized = img.resize((new_w, new_h), Image.LANCZOS)
        canvas = Image.new("RGBA", img.size, (255, 255, 255, 255))
        paste_x = (img.width - new_w) // 2
        paste_y = (img.height - new_h) // 2
        canvas.paste(resized, (paste_x, paste_y))
        return canvas
    except Exception:
        return img


def _center_product(img: Image.Image) -> Image.Image:
    """Move the product to the exact centre of the canvas."""
    try:
        import numpy as np
        arr = img.convert("RGB")
        data = list(arr.getdata())
        w, h = arr.size
        non_white = [(i % w, i // w) for i, p in enumerate(data)
                     if not (p[0] > 235 and p[1] > 235 and p[2] > 235)]
        if not non_white:
            return img
        xs = [p[0] for p in non_white]
        ys = [p[1] for p in non_white]
        cx_prod = (min(xs) + max(xs)) // 2
        cy_prod = (min(ys) + max(ys)) // 2
        cx_canvas = w // 2
        cy_canvas = h // 2
        dx = cx_canvas - cx_prod
        dy = cy_canvas - cy_prod
        shifted = Image.new("RGBA", img.size, (255, 255, 255, 255))
        shifted.paste(img, (dx, dy))
        return shifted
    except Exception:
        return img


def apply_corrections_from_criteria(
    image_bytes: bytes,
    failing_criteria: list[dict],
    correction_prompts: list[str],
    seg_masks: list[dict] | None = None,
) -> bytes:
    """
    Apply PIL corrections driven by the failing criteria names and GPT-4o correction prompts.
    Returns corrected JPEG bytes.

    failing_criteria: list of {criterion_name, message, status}
    correction_prompts: list of natural-language instructions from GPT-4o
    seg_masks: optional SAM mask dicts (ignored in pure-PIL path)
    """
    img = Image.open(io.BytesIO(image_bytes)).convert("RGBA")
    applied: list[str] = []

    # Build a lowercased combined text of everything GPT-4o told us to fix
    all_text = " ".join(
        [c.get("criterion_name", "") + " " + c.get("message", "") for c in failing_criteria]
        + correction_prompts
    ).lower()

    # ── 1. Background correction ──────────────────────────────────────────────
    bg_keywords = ["background", "white background", "pure white", "#ffffff", "bg color",
                   "background color", "remove background", "background must"]
    if any(kw in all_text for kw in bg_keywords):
        img = _remove_background_advanced(img)
        # Composite onto white
        white = Image.new("RGBA", img.size, (255, 255, 255, 255))
        white.paste(img, mask=img.split()[3])
        img = white
        applied.append("white-background")

    # ── 2. Shadow / reflection removal ──────────────────────────────────────
    shadow_keywords = ["shadow", "reflection", "drop shadow", "no shadow", "remove shadow"]
    if any(kw in all_text for kw in shadow_keywords):
        rgb = img.convert("RGB")
        enhancer = ImageEnhance.Brightness(rgb)
        rgb = enhancer.enhance(1.12)
        enhancer = ImageEnhance.Contrast(rgb)
        rgb = enhancer.enhance(1.08)
        img = rgb.convert("RGBA")
        applied.append("shadow-removal")

    # ── 3. Product coverage / fill percentage ────────────────────────────────
    fill_keywords = ["fill", "coverage", "frame height", "% of frame", "product size",
                     "product must fill", "product coverage", "resize product"]
    if any(kw in all_text for kw in fill_keywords):
        # Parse target % if mentioned (e.g. "70%", "65-75%")
        pct_match = re.search(r'(\d{2,3})\s*[-–]?\s*\d*\s*%', all_text)
        target_pct = float(pct_match.group(1)) / 100.0 if pct_match else 0.70
        target_pct = max(0.5, min(0.95, target_pct))
        img = _fit_product_to_coverage(img.convert("RGBA"), target_pct)
        applied.append(f"product-coverage-{int(target_pct*100)}pct")

    # ── 4. Centering ─────────────────────────────────────────────────────────
    center_keywords = ["center", "centre", "centered", "centred", "positioning",
                       "reposition", "product placement", "equal padding"]
    if any(kw in all_text for kw in center_keywords):
        img = _center_product(img.convert("RGBA"))
        applied.append("centered")

    # ── 5. Sharpness ─────────────────────────────────────────────────────────
    sharp_keywords = ["sharp", "sharpness", "blur", "blurry", "laplacian", "focus"]
    if any(kw in all_text for kw in sharp_keywords):
        rgb = img.convert("RGB")
        rgb = rgb.filter(ImageFilter.UnsharpMask(radius=1.5, percent=120, threshold=3))
        img = rgb.convert("RGBA")
        applied.append("sharpness")

    # ── 6. Contrast / brightness enhancement ─────────────────────────────────
    contrast_keywords = ["contrast", "brightness", "exposure", "label visibility",
                         "text contrast", "font", "readable", "legible"]
    if any(kw in all_text for kw in contrast_keywords):
        rgb = img.convert("RGB")
        rgb = ImageEnhance.Contrast(rgb).enhance(1.15)
        rgb = ImageEnhance.Sharpness(rgb).enhance(1.1)
        img = rgb.convert("RGBA")
        applied.append("contrast")

    # ── 7. Colour cast correction (yellowing / tinting) ──────────────────────
    color_keywords = ["color cast", "colour cast", "yellow", "tint", "color balance",
                      "white balance", "color correction"]
    if any(kw in all_text for kw in color_keywords):
        r, g, b, a = img.split()
        r = ImageEnhance.Brightness(r).enhance(1.05)
        b = ImageEnhance.Brightness(b).enhance(1.05)
        img = Image.merge("RGBA", (r, g, b, a))
        applied.append("color-correction")

    # ── Fallback: if nothing was applied still return image (always corrected) ─
    if not applied:
        # Apply mild universal enhancement even when no explicit criteria match
        rgb = img.convert("RGB")
        rgb = ImageEnhance.Contrast(rgb).enhance(1.05)
        rgb = ImageEnhance.Sharpness(rgb).enhance(1.05)
        img = rgb.convert("RGBA")

    # Final: composite onto white and encode as JPEG
    result = Image.new("RGB", img.size, (255, 255, 255))
    if img.mode == "RGBA":
        result.paste(img, mask=img.split()[3])
    else:
        result = img.convert("RGB")

    buf = io.BytesIO()
    result.save(buf, format="JPEG", quality=92)
    return buf.getvalue()
