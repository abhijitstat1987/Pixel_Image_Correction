"""Unit tests for app.services.image_processor."""
import io
import pytest
from PIL import Image
from app.services import image_processor


# ── helpers ──────────────────────────────────────────────────────────────────

def _make_rgb_image(w: int, h: int, color=(200, 100, 50)) -> Image.Image:
    img = Image.new("RGB", (w, h), color=color)
    return img


def _make_rgba_image(w: int, h: int, color=(200, 100, 50, 255)) -> Image.Image:
    return Image.new("RGBA", (w, h), color=color)


def _img_to_bytes(img: Image.Image, fmt: str = "JPEG") -> bytes:
    buf = io.BytesIO()
    if fmt == "JPEG":
        img = img.convert("RGB")
    img.save(buf, format=fmt)
    return buf.getvalue()


# ── load_image_from_bytes ─────────────────────────────────────────────────────

class TestLoadImageFromBytes:
    def test_loads_jpeg(self):
        data = _img_to_bytes(_make_rgb_image(100, 100))
        img = image_processor.load_image_from_bytes(data)
        assert img.mode == "RGBA"
        assert img.size == (100, 100)

    def test_loads_png(self):
        data = _img_to_bytes(_make_rgb_image(50, 80), fmt="PNG")
        img = image_processor.load_image_from_bytes(data)
        assert img.size == (50, 80)

    def test_invalid_bytes_raises(self):
        with pytest.raises(Exception):
            image_processor.load_image_from_bytes(b"not-an-image")


# ── image_to_bytes ────────────────────────────────────────────────────────────

class TestImageToBytes:
    def test_jpeg_output(self):
        img = _make_rgb_image(10, 10)
        data = image_processor.image_to_bytes(img, "JPEG")
        assert data[:3] == b"\xff\xd8\xff"  # JPEG magic bytes

    def test_png_output(self):
        img = _make_rgb_image(10, 10)
        data = image_processor.image_to_bytes(img, "PNG")
        assert data[:8] == b"\x89PNG\r\n\x1a\n"  # PNG magic bytes

    def test_rgba_converted_to_rgb_for_jpeg(self):
        img = _make_rgba_image(10, 10)
        data = image_processor.image_to_bytes(img, "JPEG")
        assert data[:3] == b"\xff\xd8\xff"


# ── image_to_base64 / bytes_to_base64 ────────────────────────────────────────

class TestBase64Helpers:
    def test_image_to_base64_is_string(self):
        img = _make_rgb_image(10, 10)
        b64 = image_processor.image_to_base64(img)
        assert isinstance(b64, str)
        assert len(b64) > 0

    def test_bytes_to_base64_roundtrip(self):
        import base64
        raw = b"hello world"
        b64 = image_processor.bytes_to_base64(raw)
        assert base64.b64decode(b64) == raw


# ── resize_to_platform ────────────────────────────────────────────────────────

class TestResizeToPlatform:
    def test_exact_resize_no_aspect(self):
        img = _make_rgba_image(400, 200)
        resized = image_processor.resize_to_platform(img, 100, 100, maintain_aspect=False)
        assert resized.size == (100, 100)

    def test_maintain_aspect_pads_to_exact_size(self):
        img = _make_rgba_image(400, 200)  # 2:1
        resized = image_processor.resize_to_platform(img, 200, 200, maintain_aspect=True)
        assert resized.size == (200, 200)

    def test_square_image_fills_target(self):
        img = _make_rgba_image(100, 100)
        resized = image_processor.resize_to_platform(img, 200, 200, maintain_aspect=True)
        assert resized.size == (200, 200)


# ── remove_background_simple ──────────────────────────────────────────────────

class TestRemoveBackground:
    def test_white_pixels_become_transparent(self):
        img = Image.new("RGBA", (10, 10), (255, 255, 255, 255))
        result = image_processor.remove_background_simple(img)
        px = result.getpixel((5, 5))
        assert px[3] == 0  # fully transparent

    def test_non_white_pixels_kept(self):
        img = Image.new("RGBA", (10, 10), (100, 50, 200, 255))
        result = image_processor.remove_background_simple(img)
        px = result.getpixel((5, 5))
        assert px[3] == 255  # still opaque


# ── apply_white_background ────────────────────────────────────────────────────

class TestApplyWhiteBackground:
    def test_output_is_rgb(self):
        img = _make_rgba_image(20, 20, (0, 0, 255, 128))
        result = image_processor.apply_white_background(img)
        assert result.mode == "RGB"

    def test_size_preserved(self):
        img = _make_rgba_image(30, 30)
        result = image_processor.apply_white_background(img)
        assert result.size == (30, 30)


# ── enhance_sharpness / enhance_contrast ─────────────────────────────────────

class TestEnhancements:
    def test_sharpen_returns_image(self):
        img = _make_rgb_image(20, 20)
        result = image_processor.enhance_sharpness(img, 2.0)
        assert result.size == img.size

    def test_contrast_returns_image(self):
        img = _make_rgb_image(20, 20)
        result = image_processor.enhance_contrast(img, 1.5)
        assert result.size == img.size


# ── get_image_metadata ────────────────────────────────────────────────────────

class TestGetImageMetadata:
    def test_returns_expected_keys(self):
        data = _img_to_bytes(_make_rgb_image(200, 300))
        meta = image_processor.get_image_metadata(data)
        assert meta["width"] == 200
        assert meta["height"] == 300
        assert "format" in meta
        assert "mode" in meta
        assert "size_bytes" in meta
        assert "aspect_ratio" in meta
        assert "megapixels" in meta

    def test_megapixels_calculation(self):
        data = _img_to_bytes(_make_rgb_image(1000, 1000))
        meta = image_processor.get_image_metadata(data)
        assert meta["megapixels"] == pytest.approx(1.0, abs=0.05)

    def test_aspect_ratio_format(self):
        data = _img_to_bytes(_make_rgb_image(100, 200))
        meta = image_processor.get_image_metadata(data)
        assert meta["aspect_ratio"] == "100:200"


# ── crop_to_product ───────────────────────────────────────────────────────────

class TestCropToProduct:
    def test_all_white_returns_original(self):
        img = Image.new("RGBA", (100, 100), (255, 255, 255, 255))
        result = image_processor.crop_to_product(img)
        assert result.size == img.size

    def test_crops_around_dark_region(self):
        img = Image.new("RGB", (100, 100), (255, 255, 255))
        # Draw a 20x20 dark square in the center
        for x in range(40, 60):
            for y in range(40, 60):
                img.putpixel((x, y), (0, 0, 0))
        img_rgba = img.convert("RGBA")
        result = image_processor.crop_to_product(img_rgba)
        # Cropped result should be smaller than the original
        assert result.width <= img.width
        assert result.height <= img.height


# ── measure_elements ──────────────────────────────────────────────────────────

class TestMeasureElements:
    def test_returns_list_of_dicts(self):
        img = _make_rgb_image(100, 100)
        measurements = image_processor.measure_elements(img)
        assert isinstance(measurements, list)
        assert len(measurements) > 0

    def test_each_element_has_required_keys(self):
        img = _make_rgb_image(200, 200)
        for elem in image_processor.measure_elements(img):
            assert "element" in elem
            assert "x" in elem
            assert "y" in elem
            assert "width" in elem
            assert "height" in elem
            assert "coverage_pct" in elem

    def test_coverage_pct_is_positive(self):
        img = _make_rgb_image(400, 400)
        for elem in image_processor.measure_elements(img):
            assert elem["coverage_pct"] > 0


# ── compute_sharpness_score ───────────────────────────────────────────────────

class TestComputeSharpnessScore:
    def test_returns_float(self):
        data = _img_to_bytes(_make_rgb_image(50, 50))
        score = image_processor.compute_sharpness_score(data)
        assert isinstance(score, float)

    def test_solid_image_low_sharpness(self):
        # A perfectly uniform image has zero Laplacian variance
        data = _img_to_bytes(_make_rgb_image(50, 50, color=(128, 128, 128)))
        score = image_processor.compute_sharpness_score(data)
        assert score >= 0.0


# ── parse_dimensions_string ───────────────────────────────────────────────────

class TestParseDimensionsString:
    def test_unicode_times(self):
        w, h = image_processor.parse_dimensions_string("2000×2000")
        assert w == 2000
        assert h == 2000

    def test_ascii_x(self):
        w, h = image_processor.parse_dimensions_string("1080x1920")
        assert w == 1080
        assert h == 1920

    def test_different_dimensions(self):
        w, h = image_processor.parse_dimensions_string("1200×628")
        assert w == 1200
        assert h == 628


# ── validate_dimensions ───────────────────────────────────────────────────────

class TestValidateDimensions:
    def test_exact_match_passes(self):
        ok, msg = image_processor.validate_dimensions(2000, 2000, 2000, 2000)
        assert ok is True
        assert "match" in msg

    def test_within_tolerance_passes(self):
        ok, msg = image_processor.validate_dimensions(2001, 2001, 2000, 2000, tolerance_pct=1.0)
        assert ok is True

    def test_outside_tolerance_fails(self):
        ok, msg = image_processor.validate_dimensions(1500, 1500, 2000, 2000, tolerance_pct=1.0)
        assert ok is False
        assert "do not match" in msg

    def test_zero_tolerance_exact_only(self):
        ok, _ = image_processor.validate_dimensions(2000, 2000, 2000, 2000, tolerance_pct=0.0)
        assert ok is True
        ok2, _ = image_processor.validate_dimensions(2001, 2000, 2000, 2000, tolerance_pct=0.0)
        assert ok2 is False
