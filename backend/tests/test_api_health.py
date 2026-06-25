"""Tests for root and health endpoints."""
import pytest
from httpx import AsyncClient, ASGITransport
from main import app


@pytest.fixture
async def client():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c


class TestRootEndpoint:
    async def test_root_returns_200(self, client):
        resp = await client.get("/")
        assert resp.status_code == 200

    async def test_root_returns_service_name(self, client):
        data = resp = await client.get("/")
        data = resp.json()
        assert "service" in data
        assert "Pixel" in data["service"]

    async def test_root_returns_version(self, client):
        resp = await client.get("/")
        data = resp.json()
        assert "version" in data
        assert data["version"] == "1.0.0"

    async def test_root_returns_status(self, client):
        resp = await client.get("/")
        data = resp.json()
        assert data.get("status") == "healthy"

    async def test_root_returns_docs_url(self, client):
        resp = await client.get("/")
        data = resp.json()
        assert "docs" in data
        assert "/docs" in data["docs"]


class TestHealthEndpoint:
    async def test_health_returns_200(self, client):
        resp = await client.get("/health")
        assert resp.status_code == 200

    async def test_health_returns_status_healthy(self, client):
        resp = await client.get("/health")
        data = resp.json()
        assert data["status"] == "healthy"

    async def test_health_includes_environment(self, client):
        resp = await client.get("/health")
        data = resp.json()
        assert "environment" in data

    async def test_health_lists_llm_providers(self, client):
        resp = await client.get("/health")
        data = resp.json()
        assert "llm_providers" in data
        assert isinstance(data["llm_providers"], list)
        assert len(data["llm_providers"]) > 0

    async def test_health_reports_platform_count(self, client):
        resp = await client.get("/health")
        data = resp.json()
        assert data.get("platforms_supported") == 16

    async def test_health_reports_criteria_library(self, client):
        resp = await client.get("/health")
        data = resp.json()
        assert data.get("criteria_library") == 100


class TestOpenAPISpec:
    async def test_docs_endpoint_accessible(self, client):
        resp = await client.get("/docs")
        assert resp.status_code == 200

    async def test_openapi_json_accessible(self, client):
        resp = await client.get("/openapi.json")
        assert resp.status_code == 200
        spec = resp.json()
        assert spec["info"]["title"] == "Pixel | Image Correction Platform"
        assert spec["info"]["version"] == "1.0.0"
