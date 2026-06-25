"""Tests for /api/v1/images endpoints (Azure Blob mocked)."""
import io
import pytest
from unittest.mock import AsyncMock, patch
from httpx import AsyncClient, ASGITransport
from PIL import Image
from main import app

MOCK_BLOB_URL = "https://pixelstorage.blob.core.windows.net/raw-images/test/img.jpg"


def _make_jpeg_bytes(w: int = 100, h: int = 100) -> bytes:
    img = Image.new("RGB", (w, h), color=(200, 200, 200))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()


def _make_png_bytes(w: int = 100, h: int = 100) -> bytes:
    img = Image.new("RGB", (w, h), color=(100, 150, 200))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


@pytest.fixture
async def client():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c


@pytest.fixture
def mock_blob_upload():
    with patch("app.services.azure_blob.upload_image",
               new_callable=AsyncMock, return_value=MOCK_BLOB_URL) as m:
        yield m


@pytest.fixture
def mock_blob_download():
    return patch("app.services.azure_blob.download_image", new_callable=AsyncMock)


# ── Upload Image ──────────────────────────────────────────────────────────────

class TestUploadImage:
    async def test_jpeg_upload_returns_200(self, client, mock_blob_upload):
        resp = await client.post(
            "/api/v1/images/upload",
            files={"file": ("product.jpg", _make_jpeg_bytes(), "image/jpeg")},
        )
        assert resp.status_code == 200

    async def test_upload_response_has_blob_url(self, client, mock_blob_upload):
        resp = await client.post(
            "/api/v1/images/upload",
            files={"file": ("product.jpg", _make_jpeg_bytes(), "image/jpeg")},
        )
        data = resp.json()
        assert "blob_url" in data
        assert data["blob_url"] == MOCK_BLOB_URL

    async def test_upload_response_has_dimensions(self, client, mock_blob_upload):
        resp = await client.post(
            "/api/v1/images/upload",
            files={"file": ("product.jpg", _make_jpeg_bytes(200, 300), "image/jpeg")},
        )
        data = resp.json()
        assert data["width"] == 200
        assert data["height"] == 300

    async def test_upload_response_has_upload_id(self, client, mock_blob_upload):
        resp = await client.post(
            "/api/v1/images/upload",
            files={"file": ("product.jpg", _make_jpeg_bytes(), "image/jpeg")},
        )
        assert "upload_id" in resp.json()
        assert resp.json()["upload_id"] is not None

    async def test_upload_png_accepted(self, client, mock_blob_upload):
        resp = await client.post(
            "/api/v1/images/upload",
            files={"file": ("product.png", _make_png_bytes(), "image/png")},
        )
        assert resp.status_code == 200

    async def test_upload_preserves_filename(self, client, mock_blob_upload):
        resp = await client.post(
            "/api/v1/images/upload",
            files={"file": ("my_product.jpg", _make_jpeg_bytes(), "image/jpeg")},
        )
        assert resp.json()["filename"] == "my_product.jpg"

    async def test_upload_invalid_type_returns_400(self, client):
        resp = await client.post(
            "/api/v1/images/upload",
            files={"file": ("document.pdf", b"%PDF-1.4", "application/pdf")},
        )
        assert resp.status_code == 400

    async def test_upload_text_file_rejected(self, client):
        resp = await client.post(
            "/api/v1/images/upload",
            files={"file": ("data.csv", b"a,b,c", "text/csv")},
        )
        assert resp.status_code == 400

    async def test_upload_size_bytes_correct(self, client, mock_blob_upload):
        img_bytes = _make_jpeg_bytes(50, 50)
        resp = await client.post(
            "/api/v1/images/upload",
            files={"file": ("small.jpg", img_bytes, "image/jpeg")},
        )
        assert resp.json()["size_bytes"] == len(img_bytes)

    async def test_upload_format_returned(self, client, mock_blob_upload):
        resp = await client.post(
            "/api/v1/images/upload",
            files={"file": ("product.jpg", _make_jpeg_bytes(), "image/jpeg")},
        )
        assert "format" in resp.json()


# ── Upload Master Image ───────────────────────────────────────────────────────

class TestUploadMasterImage:
    async def test_master_upload_returns_200(self, client):
        master_url = "https://pixelstorage.blob.core.windows.net/master-images/test/img.jpg"
        with patch("app.services.azure_blob.upload_image",
                   new_callable=AsyncMock, return_value=master_url):
            resp = await client.post(
                "/api/v1/images/upload-master",
                files={"file": ("master.jpg", _make_jpeg_bytes(), "image/jpeg")},
            )
        assert resp.status_code == 200

    async def test_master_upload_invalid_type_rejected(self, client):
        resp = await client.post(
            "/api/v1/images/upload-master",
            files={"file": ("file.txt", b"hello", "text/plain")},
        )
        assert resp.status_code == 400

    async def test_master_upload_has_blob_url(self, client):
        master_url = "https://pixelstorage.blob.core.windows.net/master-images/m.jpg"
        with patch("app.services.azure_blob.upload_image",
                   new_callable=AsyncMock, return_value=master_url):
            resp = await client.post(
                "/api/v1/images/upload-master",
                files={"file": ("master.jpg", _make_jpeg_bytes(), "image/jpeg")},
            )
        assert resp.json()["blob_url"] == master_url


# ── Get Image Metadata ────────────────────────────────────────────────────────

class TestGetImageMetadata:
    async def test_metadata_returned_for_valid_image(self, client):
        with patch("app.services.azure_blob.download_image",
                   new_callable=AsyncMock, return_value=_make_jpeg_bytes(400, 600)):
            resp = await client.get(
                "/api/v1/images/metadata",
                params={"blob_url": MOCK_BLOB_URL},
            )
        assert resp.status_code == 200
        data = resp.json()
        assert data["width"] == 400
        assert data["height"] == 600

    async def test_metadata_has_format_field(self, client):
        with patch("app.services.azure_blob.download_image",
                   new_callable=AsyncMock, return_value=_make_jpeg_bytes()):
            resp = await client.get(
                "/api/v1/images/metadata",
                params={"blob_url": MOCK_BLOB_URL},
            )
        assert "format" in resp.json()

    async def test_metadata_blob_not_found_returns_404(self, client):
        with patch("app.services.azure_blob.download_image",
                   new_callable=AsyncMock, side_effect=Exception("Not found")):
            resp = await client.get(
                "/api/v1/images/metadata",
                params={"blob_url": "https://example.com/missing.jpg"},
            )
        assert resp.status_code == 404


# ── Measure Image ─────────────────────────────────────────────────────────────

class TestMeasureImage:
    async def test_measure_returns_200(self, client):
        with patch("app.services.azure_blob.download_image",
                   new_callable=AsyncMock, return_value=_make_jpeg_bytes(500, 500)):
            resp = await client.get(
                "/api/v1/images/measure",
                params={"blob_url": MOCK_BLOB_URL},
            )
        assert resp.status_code == 200

    async def test_measure_returns_measurements_list(self, client):
        with patch("app.services.azure_blob.download_image",
                   new_callable=AsyncMock, return_value=_make_jpeg_bytes(500, 500)):
            resp = await client.get(
                "/api/v1/images/measure",
                params={"blob_url": MOCK_BLOB_URL},
            )
        data = resp.json()
        assert "measurements" in data
        assert isinstance(data["measurements"], list)
        assert len(data["measurements"]) > 0

    async def test_measure_returns_sharpness_score(self, client):
        with patch("app.services.azure_blob.download_image",
                   new_callable=AsyncMock, return_value=_make_jpeg_bytes(200, 200)):
            resp = await client.get(
                "/api/v1/images/measure",
                params={"blob_url": MOCK_BLOB_URL},
            )
        assert "sharpness_score" in resp.json()

    async def test_measure_returns_image_dimensions(self, client):
        with patch("app.services.azure_blob.download_image",
                   new_callable=AsyncMock, return_value=_make_jpeg_bytes(300, 400)):
            resp = await client.get(
                "/api/v1/images/measure",
                params={"blob_url": MOCK_BLOB_URL},
            )
        data = resp.json()
        assert data["width"] == 300
        assert data["height"] == 400

    async def test_measure_blob_error_returns_500(self, client):
        with patch("app.services.azure_blob.download_image",
                   new_callable=AsyncMock, side_effect=Exception("Download failed")):
            resp = await client.get(
                "/api/v1/images/measure",
                params={"blob_url": "https://example.com/broken.jpg"},
            )
        assert resp.status_code == 500
