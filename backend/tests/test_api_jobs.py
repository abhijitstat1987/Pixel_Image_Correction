"""Tests for /api/v1/jobs endpoints."""
import pytest
from unittest.mock import AsyncMock, patch, MagicMock
from httpx import AsyncClient, ASGITransport
from main import app
from app.models.schemas import JobStatus


@pytest.fixture
async def client():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c


def _mock_orchestrator_run():
    """Mock orchestrator.run_job to be a no-op."""
    return patch("app.services.orchestrator.run_job", new_callable=AsyncMock)


def _job_payload(**overrides):
    base = {"sku_id": "SKU001", "platform_ids": ["amz"]}
    base.update(overrides)
    return base


# ── Create Job ────────────────────────────────────────────────────────────────

class TestCreateJob:
    async def test_create_returns_201(self, client):
        with _mock_orchestrator_run():
            resp = await client.post("/api/v1/jobs", json=_job_payload())
        assert resp.status_code == 201

    async def test_create_returns_job_with_id(self, client):
        with _mock_orchestrator_run():
            resp = await client.post("/api/v1/jobs", json=_job_payload())
        data = resp.json()
        assert "id" in data
        assert data["id"] is not None

    async def test_create_job_status_is_queued(self, client):
        with _mock_orchestrator_run():
            resp = await client.post("/api/v1/jobs", json=_job_payload())
        assert resp.json()["status"] == "queued"

    async def test_create_job_sets_sku_id(self, client):
        with _mock_orchestrator_run():
            resp = await client.post("/api/v1/jobs", json=_job_payload(sku_id="MY-SKU"))
        assert resp.json()["sku_id"] == "MY-SKU"

    async def test_create_job_with_multiple_platforms(self, client):
        with _mock_orchestrator_run():
            resp = await client.post("/api/v1/jobs",
                                      json=_job_payload(platform_ids=["amz", "flip", "ig-f"]))
        assert resp.status_code == 201
        assert resp.json()["platform_ids"] == ["amz", "flip", "ig-f"]

    async def test_create_job_with_claude_provider(self, client):
        with _mock_orchestrator_run():
            resp = await client.post("/api/v1/jobs",
                                      json=_job_payload(llm_provider="claude"))
        assert resp.json()["llm_provider"] == "claude"

    async def test_create_job_missing_sku_id_returns_422(self, client):
        resp = await client.post("/api/v1/jobs", json={"platform_ids": ["amz"]})
        assert resp.status_code == 422

    async def test_create_job_missing_platforms_returns_422(self, client):
        resp = await client.post("/api/v1/jobs", json={"sku_id": "SKU001"})
        assert resp.status_code == 422


# ── Get Job ───────────────────────────────────────────────────────────────────

class TestGetJob:
    async def test_get_existing_job(self, client):
        with _mock_orchestrator_run():
            create_resp = await client.post("/api/v1/jobs", json=_job_payload())
        job_id = create_resp.json()["id"]

        get_resp = await client.get(f"/api/v1/jobs/{job_id}")
        assert get_resp.status_code == 200
        assert get_resp.json()["id"] == job_id

    async def test_get_nonexistent_job_returns_404(self, client):
        resp = await client.get("/api/v1/jobs/nonexistent-job-id")
        assert resp.status_code == 404

    async def test_get_job_has_all_expected_fields(self, client):
        with _mock_orchestrator_run():
            create_resp = await client.post("/api/v1/jobs", json=_job_payload())
        job_id = create_resp.json()["id"]

        resp = await client.get(f"/api/v1/jobs/{job_id}")
        data = resp.json()
        required_fields = ["id", "sku_id", "platform_ids", "status", "progress",
                           "llm_provider", "seg_model", "created_at"]
        for field in required_fields:
            assert field in data, f"Missing field: {field}"


# ── List Jobs ─────────────────────────────────────────────────────────────────

class TestListJobs:
    async def test_list_returns_200(self, client):
        resp = await client.get("/api/v1/jobs")
        assert resp.status_code == 200

    async def test_list_returns_array(self, client):
        resp = await client.get("/api/v1/jobs")
        assert isinstance(resp.json(), list)

    async def test_created_job_appears_in_list(self, client):
        with _mock_orchestrator_run():
            create_resp = await client.post("/api/v1/jobs", json=_job_payload(sku_id="LIST-SKU"))
        job_id = create_resp.json()["id"]

        list_resp = await client.get("/api/v1/jobs")
        job_ids = [j["id"] for j in list_resp.json()]
        assert job_id in job_ids

    async def test_list_filter_by_status(self, client):
        resp = await client.get("/api/v1/jobs?status=queued")
        assert resp.status_code == 200
        for job in resp.json():
            assert job["status"] == "queued"

    async def test_list_limit_parameter(self, client):
        # Create 3 jobs
        with _mock_orchestrator_run():
            for _ in range(3):
                await client.post("/api/v1/jobs", json=_job_payload())

        resp = await client.get("/api/v1/jobs?limit=2")
        assert len(resp.json()) <= 2


# ── Cancel Job ────────────────────────────────────────────────────────────────

class TestCancelJob:
    async def test_cancel_queued_job(self, client):
        with _mock_orchestrator_run():
            create_resp = await client.post("/api/v1/jobs", json=_job_payload())
        job_id = create_resp.json()["id"]

        cancel_resp = await client.delete(f"/api/v1/jobs/{job_id}")
        assert cancel_resp.status_code == 200
        assert cancel_resp.json()["success"] is True

    async def test_cancel_sets_status_to_failed(self, client):
        with _mock_orchestrator_run():
            create_resp = await client.post("/api/v1/jobs", json=_job_payload())
        job_id = create_resp.json()["id"]

        await client.delete(f"/api/v1/jobs/{job_id}")
        get_resp = await client.get(f"/api/v1/jobs/{job_id}")
        assert get_resp.json()["status"] == "failed"
        assert get_resp.json()["error_message"] == "Cancelled by user"

    async def test_cancel_nonexistent_job_returns_404(self, client):
        resp = await client.delete("/api/v1/jobs/no-such-job")
        assert resp.status_code == 404


# ── Agent Log ─────────────────────────────────────────────────────────────────

class TestAgentLog:
    async def test_agent_log_returns_200(self, client):
        with _mock_orchestrator_run():
            create_resp = await client.post("/api/v1/jobs", json=_job_payload())
        job_id = create_resp.json()["id"]

        resp = await client.get(f"/api/v1/jobs/{job_id}/agent-log")
        assert resp.status_code == 200

    async def test_agent_log_has_job_id(self, client):
        with _mock_orchestrator_run():
            create_resp = await client.post("/api/v1/jobs", json=_job_payload())
        job_id = create_resp.json()["id"]

        resp = await client.get(f"/api/v1/jobs/{job_id}/agent-log")
        data = resp.json()
        assert "job_id" in data
        assert data["job_id"] == job_id


# ── Batch Jobs ────────────────────────────────────────────────────────────────

class TestBatchJobs:
    def _batch_payload(self, **overrides):
        base = {"sku_ids": ["SKU001", "SKU002"], "platform_ids": ["amz", "flip"]}
        base.update(overrides)
        return base

    async def test_create_batch_returns_201(self, client):
        resp = await client.post("/api/v1/jobs/batch", json=self._batch_payload())
        assert resp.status_code == 201

    async def test_create_batch_returns_batch_id(self, client):
        resp = await client.post("/api/v1/jobs/batch", json=self._batch_payload())
        assert "id" in resp.json()

    async def test_create_batch_total_images_set(self, client):
        resp = await client.post("/api/v1/jobs/batch",
                                  json=self._batch_payload(sku_ids=["A", "B", "C"]))
        assert resp.json()["total_images"] == 3

    async def test_create_batch_spawns_individual_jobs(self, client):
        resp = await client.post("/api/v1/jobs/batch",
                                  json=self._batch_payload(sku_ids=["X1", "X2"]))
        data = resp.json()
        assert len(data["job_ids"]) == 2

    async def test_get_batch_job(self, client):
        create_resp = await client.post("/api/v1/jobs/batch", json=self._batch_payload())
        batch_id = create_resp.json()["id"]

        get_resp = await client.get(f"/api/v1/jobs/batch/{batch_id}")
        assert get_resp.status_code == 200
        assert get_resp.json()["id"] == batch_id

    async def test_get_nonexistent_batch_returns_404(self, client):
        resp = await client.get("/api/v1/jobs/batch/no-such-batch")
        assert resp.status_code == 404

    async def test_batch_estimated_completion(self, client):
        resp = await client.post("/api/v1/jobs/batch",
                                  json=self._batch_payload(sku_ids=["S1", "S2"]))
        data = resp.json()
        assert data.get("estimated_completion_seconds") is not None
        assert data["estimated_completion_seconds"] == 2 * 30  # 2 jobs × 30s
