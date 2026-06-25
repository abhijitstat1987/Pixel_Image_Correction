"""Tests for /api/v1/platforms endpoints."""
import pytest
from httpx import AsyncClient, ASGITransport
from main import app

KNOWN_PLATFORMS = ["amz", "flip", "ig-f", "ig-s", "fb", "shop", "d2c",
                   "wlmt", "tgrt", "myn", "nyk", "bgb", "yt", "tktk", "pin", "snap"]


@pytest.fixture
async def client():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c


class TestListPlatforms:
    async def test_returns_200(self, client):
        resp = await client.get("/api/v1/platforms")
        assert resp.status_code == 200

    async def test_returns_list(self, client):
        resp = await client.get("/api/v1/platforms")
        assert isinstance(resp.json(), list)

    async def test_returns_all_16_platforms(self, client):
        resp = await client.get("/api/v1/platforms")
        assert len(resp.json()) == 16

    async def test_each_platform_has_required_fields(self, client):
        resp = await client.get("/api/v1/platforms")
        for platform in resp.json():
            assert "id" in platform
            assert "name" in platform
            assert "dimensions" in platform
            assert "max_file_size_mb" in platform
            assert "bg_rule" in platform
            assert "aspect_ratio" in platform

    async def test_known_platform_ids_present(self, client):
        resp = await client.get("/api/v1/platforms")
        ids = {p["id"] for p in resp.json()}
        for pid in ["amz", "flip", "ig-f", "shop"]:
            assert pid in ids

    async def test_enabled_only_filter(self, client):
        resp = await client.get("/api/v1/platforms?enabled_only=true")
        assert resp.status_code == 200
        # All platforms are enabled by default
        assert len(resp.json()) == 16


class TestGetPlatform:
    async def test_amazon_platform(self, client):
        resp = await client.get("/api/v1/platforms/amz")
        assert resp.status_code == 200
        data = resp.json()
        assert data["id"] == "amz"
        assert data["name"] == "Amazon"

    async def test_amazon_dimensions(self, client):
        resp = await client.get("/api/v1/platforms/amz")
        assert resp.json()["dimensions"] == "2000×2000"

    async def test_amazon_bg_rule(self, client):
        resp = await client.get("/api/v1/platforms/amz")
        assert "white" in resp.json()["bg_rule"].lower()

    async def test_flipkart_platform(self, client):
        resp = await client.get("/api/v1/platforms/flip")
        assert resp.status_code == 200
        assert resp.json()["name"] == "Flipkart"

    async def test_instagram_feed_platform(self, client):
        resp = await client.get("/api/v1/platforms/ig-f")
        assert resp.status_code == 200
        data = resp.json()
        assert data["dimensions"] == "1080×1080"

    async def test_instagram_story_portrait_ratio(self, client):
        resp = await client.get("/api/v1/platforms/ig-s")
        assert resp.status_code == 200
        assert resp.json()["aspect_ratio"] == "9:16"

    async def test_myntra_portrait_ratio(self, client):
        resp = await client.get("/api/v1/platforms/myn")
        assert resp.status_code == 200
        assert resp.json()["aspect_ratio"] == "3:4"

    async def test_not_found_returns_404(self, client):
        resp = await client.get("/api/v1/platforms/nonexistent")
        assert resp.status_code == 404

    @pytest.mark.parametrize("platform_id", KNOWN_PLATFORMS)
    async def test_all_platforms_individually_accessible(self, client, platform_id):
        resp = await client.get(f"/api/v1/platforms/{platform_id}")
        assert resp.status_code == 200


class TestTogglePlatform:
    async def test_toggle_disables_platform(self, client):
        resp = await client.patch("/api/v1/platforms/bgb/toggle")
        assert resp.status_code == 200
        data = resp.json()
        assert "enabled" in data.get("data", {})

    async def test_toggle_twice_re_enables(self, client):
        await client.patch("/api/v1/platforms/yt/toggle")
        resp2 = await client.patch("/api/v1/platforms/yt/toggle")
        assert resp2.status_code == 200
        assert resp2.json()["data"]["enabled"] is True

    async def test_toggle_nonexistent_returns_404(self, client):
        resp = await client.patch("/api/v1/platforms/fake/toggle")
        assert resp.status_code == 404

    async def test_toggle_response_has_message(self, client):
        resp = await client.patch("/api/v1/platforms/snap/toggle")
        data = resp.json()
        assert "message" in data
        # Restore state
        await client.patch("/api/v1/platforms/snap/toggle")
