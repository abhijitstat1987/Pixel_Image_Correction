"""Tests for /api/v1/validation endpoints."""
import pytest
from unittest.mock import AsyncMock, patch
from httpx import AsyncClient, ASGITransport
from main import app


@pytest.fixture
async def client():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c


# ── List Criteria ─────────────────────────────────────────────────────────────

class TestListCriteria:
    async def test_returns_200(self, client):
        resp = await client.get("/api/v1/validation/criteria")
        assert resp.status_code == 200

    async def test_returns_paginated_response(self, client):
        resp = await client.get("/api/v1/validation/criteria")
        data = resp.json()
        assert "items" in data
        assert "total" in data
        assert "page" in data
        assert "pages" in data

    async def test_returns_seeded_criteria(self, client):
        resp = await client.get("/api/v1/validation/criteria")
        data = resp.json()
        assert data["total"] >= 8  # 8 seeded criteria

    async def test_filter_by_category(self, client):
        resp = await client.get("/api/v1/validation/criteria?category=Dimensions")
        items = resp.json()["items"]
        assert len(items) > 0
        for item in items:
            assert item["category"] == "Dimensions"

    async def test_filter_by_platform(self, client):
        resp = await client.get("/api/v1/validation/criteria?platform_id=amz")
        items = resp.json()["items"]
        assert len(items) > 0
        for item in items:
            assert "amz" in item["applicable_platforms"]

    async def test_search_by_name(self, client):
        resp = await client.get("/api/v1/validation/criteria?search=background")
        items = resp.json()["items"]
        assert len(items) > 0
        for item in items:
            assert "background" in item["name"].lower()

    async def test_pagination_page_size(self, client):
        resp = await client.get("/api/v1/validation/criteria?page_size=3")
        data = resp.json()
        assert len(data["items"]) <= 3

    async def test_empty_category_returns_all(self, client):
        resp_all = await client.get("/api/v1/validation/criteria")
        resp_filtered = await client.get("/api/v1/validation/criteria?category=")
        assert resp_all.json()["total"] == resp_filtered.json()["total"]

    async def test_default_page_is_1(self, client):
        resp = await client.get("/api/v1/validation/criteria")
        assert resp.json()["page"] == 1


# ── Get Criterion ─────────────────────────────────────────────────────────────

class TestGetCriterion:
    async def test_get_existing_criterion(self, client):
        resp = await client.get("/api/v1/validation/criteria/c001")
        assert resp.status_code == 200
        data = resp.json()
        assert data["id"] == "c001"
        assert data["code"] == "DIM-001"

    async def test_get_background_criterion(self, client):
        resp = await client.get("/api/v1/validation/criteria/c003")
        assert resp.status_code == 200
        assert resp.json()["category"] == "Background"

    async def test_get_nonexistent_returns_404(self, client):
        resp = await client.get("/api/v1/validation/criteria/nonexistent")
        assert resp.status_code == 404

    async def test_criterion_has_weight_field(self, client):
        resp = await client.get("/api/v1/validation/criteria/c001")
        assert "weight" in resp.json()
        assert resp.json()["weight"] == 10


# ── Create Criterion ──────────────────────────────────────────────────────────

class TestCreateCriterion:
    def _payload(self, **overrides):
        base = {
            "code": "TEST-001",
            "name": "Test Criterion",
            "category": "Quality",
            "description": "Test description",
            "applicable_platforms": ["amz", "flip"],
            "weight": 5,
            "auto_fixable": False,
        }
        base.update(overrides)
        return base

    async def test_create_returns_201(self, client):
        resp = await client.post("/api/v1/validation/criteria", json=self._payload())
        assert resp.status_code == 201

    async def test_create_returns_criterion_with_id(self, client):
        resp = await client.post("/api/v1/validation/criteria", json=self._payload(code="NEW-001"))
        data = resp.json()
        assert "id" in data
        assert data["code"] == "NEW-001"

    async def test_create_auto_fixable_criterion(self, client):
        resp = await client.post("/api/v1/validation/criteria",
                                  json=self._payload(auto_fixable=True, code="AF-001"))
        assert resp.json()["auto_fixable"] is True

    async def test_create_persisted_and_retrievable(self, client):
        resp = await client.post("/api/v1/validation/criteria", json=self._payload(code="PERSIST-001"))
        created_id = resp.json()["id"]
        get_resp = await client.get(f"/api/v1/validation/criteria/{created_id}")
        assert get_resp.status_code == 200
        assert get_resp.json()["id"] == created_id

    async def test_create_missing_required_field_returns_422(self, client):
        resp = await client.post("/api/v1/validation/criteria", json={"code": "X"})
        assert resp.status_code == 422

    async def test_create_weight_out_of_range_returns_422(self, client):
        resp = await client.post("/api/v1/validation/criteria",
                                  json=self._payload(weight=0, code="BAD-001"))
        assert resp.status_code == 422


# ── Delete Criterion ──────────────────────────────────────────────────────────

class TestDeleteCriterion:
    async def test_delete_existing(self, client):
        # Create first
        create_resp = await client.post("/api/v1/validation/criteria", json={
            "code": "DEL-001", "name": "To Delete", "category": "Quality",
            "description": "Will be deleted", "applicable_platforms": ["amz"],
            "weight": 3, "auto_fixable": False,
        })
        cid = create_resp.json()["id"]

        del_resp = await client.delete(f"/api/v1/validation/criteria/{cid}")
        assert del_resp.status_code == 200
        assert del_resp.json()["success"] is True

    async def test_delete_then_get_returns_404(self, client):
        create_resp = await client.post("/api/v1/validation/criteria", json={
            "code": "DEL-002", "name": "To Delete 2", "category": "Color",
            "description": "Will be deleted", "applicable_platforms": ["flip"],
            "weight": 4, "auto_fixable": False,
        })
        cid = create_resp.json()["id"]
        await client.delete(f"/api/v1/validation/criteria/{cid}")
        get_resp = await client.get(f"/api/v1/validation/criteria/{cid}")
        assert get_resp.status_code == 404

    async def test_delete_nonexistent_returns_404(self, client):
        resp = await client.delete("/api/v1/validation/criteria/does_not_exist")
        assert resp.status_code == 404


# ── Extract Rules ─────────────────────────────────────────────────────────────

class TestExtractRules:
    async def test_non_text_source_returns_empty(self, client):
        resp = await client.post("/api/v1/validation/extract-rules", json={
            "source_type": "excel",
            "file_url": "https://example.com/rules.xlsx",
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["criteria_count"] == 0

    async def test_text_source_with_mocked_llm(self, client):
        mock_criteria = """[
            {"code":"EXT-001","name":"Test Rule","category":"Dimensions",
             "description":"Must be 2000x2000","applicable_platforms":["amz"],"weight":8,"auto_fixable":true}
        ]"""
        with patch("app.services.foundry_service.call_llm",
                   new_callable=AsyncMock, return_value=mock_criteria):
            resp = await client.post("/api/v1/validation/extract-rules", json={
                "source_type": "text",
                "content": "Image must be 2000x2000 pixels with pure white background.",
            })
        assert resp.status_code == 200
        data = resp.json()
        assert "extraction_id" in data
        assert data["criteria_count"] >= 0

    async def test_text_source_llm_failure_returns_zero_criteria(self, client):
        with patch("app.services.foundry_service.call_llm",
                   new_callable=AsyncMock, side_effect=Exception("LLM down")):
            resp = await client.post("/api/v1/validation/extract-rules", json={
                "source_type": "text",
                "content": "Some rules text",
            })
        assert resp.status_code == 200
        data = resp.json()
        assert data["criteria_count"] == 0
        assert data["confidence"] == 0.0


# ── Validation Matrix ─────────────────────────────────────────────────────────

class TestValidationMatrix:
    async def test_matrix_returns_200(self, client):
        resp = await client.get("/api/v1/validation/matrix")
        assert resp.status_code == 200

    async def test_matrix_has_expected_keys(self, client):
        resp = await client.get("/api/v1/validation/matrix")
        data = resp.json()
        assert "sku_ids" in data
        assert "platform_ids" in data
        assert "matrix" in data
