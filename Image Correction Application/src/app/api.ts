// ─────────────────────────────────────────────────────────────────────────────
// API client for the Pixel backend (FastAPI).
// Base URL comes from VITE_API_BASE_URL. When the backend is unreachable,
// callers fall back to local mock data (see hooks.ts), so the app keeps working.
// ─────────────────────────────────────────────────────────────────────────────

export const API_BASE_URL: string =
  (import.meta as any).env?.VITE_API_BASE_URL?.replace(/\/$/, "") || "";

export const API_PREFIX = "/api/v1";

/**
 * True when the backend is reachable:
 *  - VITE_API_BASE_URL is explicitly set (direct Container App URL), OR
 *  - running in a production build (SWA proxies /api/v1/* to the linked backend)
 */
export const API_CONFIGURED =
  API_BASE_URL.length > 0 || (import.meta as any).env?.PROD === true;

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
    this.name = "ApiError";
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  timeoutMs = 12000,
): Promise<T> {
  if (!API_CONFIGURED) {
    throw new ApiError("No API_BASE_URL configured", 0);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${API_BASE_URL}${API_PREFIX}${path}`, {
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
      signal: controller.signal,
      ...options,
    });

    if (!res.ok) {
      const text = await res.text().catch(() => res.statusText);
      throw new ApiError(text || `Request failed: ${res.status}`, res.status);
    }
    // Some endpoints (DELETE) may return empty body
    const ct = res.headers.get("content-type") || "";
    if (ct.includes("application/json")) return (await res.json()) as T;
    return (await res.text()) as unknown as T;
  } finally {
    clearTimeout(timer);
  }
}

// ── Health ────────────────────────────────────────────────────────────────────
export const health = () =>
  fetch(`${API_BASE_URL}/health`).then((r) => r.json());

// ── Analytics ─────────────────────────────────────────────────────────────────
export const getDashboard = () => request<any>("/analytics/dashboard");
export const getKpis = () => request<any>("/analytics/kpis");
export const getPlatformMatrix = () => request<any>("/analytics/platform-matrix");

// ── SKUs ──────────────────────────────────────────────────────────────────────
export const listSkus = (page = 1, pageSize = 20, search = "") =>
  request<any>(`/skus?page=${page}&page_size=${pageSize}&search=${encodeURIComponent(search)}`);
export const getSku = (id: string) => request<any>(`/skus/${id}`);
export const getSkuVersions = (id: string) => request<any>(`/skus/${id}/versions`);
export const createSku = (body: any) =>
  request<any>("/skus", { method: "POST", body: JSON.stringify(body) });

// ── Platforms ─────────────────────────────────────────────────────────────────
export const listPlatforms = (enabledOnly = false) =>
  request<any>(`/platforms?enabled_only=${enabledOnly}`);
export const togglePlatform = (id: string) =>
  request<any>(`/platforms/${id}/toggle`, { method: "PATCH" });

// ── Validation criteria ───────────────────────────────────────────────────────
export const listCriteria = (category = "", search = "", page = 1, pageSize = 50) =>
  request<any>(
    `/validation/criteria?category=${encodeURIComponent(category)}&search=${encodeURIComponent(
      search,
    )}&page=${page}&page_size=${pageSize}`,
  );
export const llmSuggestCriteria = (skuCategory: string, platformIds: string[]) =>
  request<any>(
    `/validation/llm-suggest?sku_category=${encodeURIComponent(skuCategory)}`,
    { method: "POST", body: JSON.stringify(platformIds) },
  );
export const extractRules = (body: any) =>
  request<any>("/validation/extract-rules", { method: "POST", body: JSON.stringify(body) });

// ── Jobs ──────────────────────────────────────────────────────────────────────
export const listJobs = (status = "", limit = 50) =>
  request<any>(`/jobs?status=${status}&limit=${limit}`);
export const getJob = (id: string) => request<any>(`/jobs/${id}`);
export const createJob = (body: any) =>
  request<any>("/jobs", { method: "POST", body: JSON.stringify(body) });
export const cancelJob = (id: string) =>
  request<any>(`/jobs/${id}`, { method: "DELETE" });
export const createBatchJob = (body: any) =>
  request<any>("/jobs/batch", { method: "POST", body: JSON.stringify(body) });
export const getBatchJob = (id: string) => request<any>(`/jobs/batch/${id}`);
export const getAgentLog = (id: string) => request<any>(`/jobs/${id}/agent-log`);

// ── Human review ──────────────────────────────────────────────────────────────
export const listReview = (mode = "", priority = "") =>
  request<any>(`/review?mode=${mode}&priority=${priority}`);
export const getReviewItem = (id: string) => request<any>(`/review/${id}`);
export const decideReview = (id: string, body: any) =>
  request<any>(`/review/${id}/decide`, { method: "POST", body: JSON.stringify(body) });
export const getAuditTrail = (id: string) => request<any>(`/review/${id}/audit`);

// ── Storage / versioning ──────────────────────────────────────────────────────
export const listVersions = (skuId = "", platformId = "") =>
  request<any>(`/storage/versions?sku_id=${skuId}&platform_id=${platformId}`);
export const getStorageStats = () => request<any>("/storage/stats");
export const setFinalVersion = (id: string) =>
  request<any>(`/storage/versions/${id}/set-final`, { method: "POST" });
export const syncToS3 = (skuId = "") =>
  request<any>(`/storage/sync-s3?sku_id=${skuId}`, { method: "POST" });

// ── Orchestrator ──────────────────────────────────────────────────────────────
export const getRlMetrics = (skuId = "") =>
  request<any>(`/orchestrator/rl-metrics?sku_id=${skuId}`);
export const getOrchestratorAgentLog = (jobId: string) =>
  request<any>(`/orchestrator/agent-log/${jobId}`);
export const getRecommendations = (skuId = "") =>
  request<any>(`/orchestrator/recommendations?sku_id=${skuId}`);
export const recommendModels = (skuId: string, platformId: string, skuCategory = "General") =>
  request<any>(
    `/orchestrator/recommend?sku_id=${skuId}&platform_id=${platformId}&sku_category=${encodeURIComponent(
      skuCategory,
    )}`,
    { method: "POST" },
  );

// ── Orchestrator chat ─────────────────────────────────────────────────────────
export const chatWithLLM = (body: { message: string; model: string; sku_name?: string; step?: string }) =>
  request<{ response: string; model: string }>("/orchestrator/chat", {
    method: "POST",
    body: JSON.stringify(body),
  });

// ── Azure AI Foundry (model config) ──────────────────────────────────────────
export const getFoundryModels = () => request<any>("/foundry/models");
export const getSegmentationModels = () => request<any>("/foundry/segmentation-models");
export const testAllConnections = () =>
  request<any>("/foundry/test-connection", { method: "POST" });
export const testConnection = (modelId: string) =>
  request<any>(`/foundry/test-connection/${modelId}`, { method: "POST" });
export const getFoundryProjectInfo = () => request<any>("/foundry/project-info");

// ── Segmentation: prompt refinement + run ────────────────────────────────────
export interface RefinedSegmentation {
  refined_prompt: string;
  object_label: string;
  action: "isolate" | "remove" | "highlight" | "mask";
  text_query: string;
}

export async function refineSegmentationPrompt(
  userPrompt: string,
  skuName: string,
): Promise<RefinedSegmentation> {
  if (!API_CONFIGURED) throw new ApiError("No API_BASE_URL configured", 0);
  const form = new FormData();
  form.append("user_prompt", userPrompt);
  form.append("sku_name", skuName);
  const res = await fetch(`${API_BASE_URL}${API_PREFIX}/segment/refine-prompt`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) throw new ApiError(`Refine failed: ${res.status}`, res.status);
  return res.json();
}

export async function runSegmentation(
  imageFile: File,
  textQuery: string,
  action: string,
  label: string,
): Promise<{ annotated_image_b64: string; masks: any[]; source: string; label: string; action: string }> {
  if (!API_CONFIGURED) throw new ApiError("No API_BASE_URL configured", 0);
  const form = new FormData();
  form.append("image", imageFile);
  form.append("text_query", textQuery);
  form.append("action", action);
  form.append("label", label);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90000);
  try {
    const res = await fetch(`${API_BASE_URL}${API_PREFIX}/segment/run`, {
      method: "POST",
      body: form,
      signal: controller.signal,
    });
    if (!res.ok) throw new ApiError(`Segmentation failed: ${res.status}`, res.status);
    return res.json();
  } finally {
    clearTimeout(timer);
  }
}

// ── Image correction pipeline (real image + user criteria) ───────────────────
export async function processImageWithCriteria(params: {
  file: File;
  skuId: string;
  skuName: string;
  criteriaText: string;
  platformIds: string[];
  llmProvider?: string;
  segModel?: string;
}): Promise<any> {
  if (!API_CONFIGURED) throw new ApiError("No API_BASE_URL configured", 0);
  const form = new FormData();
  form.append("file", params.file);
  form.append("sku_id", params.skuId);
  form.append("sku_name", params.skuName);
  form.append("criteria_text", params.criteriaText);
  form.append("platform_ids", params.platformIds.join(","));
  form.append("llm_provider", params.llmProvider ?? "auto");
  form.append("seg_model", params.segModel ?? "sam2");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 120000); // 2 min timeout
  try {
    const res = await fetch(`${API_BASE_URL}${API_PREFIX}/jobs/process-image`, {
      method: "POST",
      body: form,
      signal: controller.signal,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => res.statusText);
      throw new ApiError(text || `Failed: ${res.status}`, res.status);
    }
    return res.json();
  } finally {
    clearTimeout(timer);
  }
}

// ── Pixel-level image correction (background removal, centering, BG replace) ──
export async function applyImageCorrection(params: {
  file: File;
  instruction: string;
  textQuery?: string;
}): Promise<{ corrected_image_b64: string; correction_params: any; used_sam3_mask: boolean; seg_source: string; output_size: number[] }> {
  if (!API_CONFIGURED) throw new ApiError("No API_BASE_URL configured", 0);
  const form = new FormData();
  form.append("image", params.file);
  form.append("instruction", params.instruction);
  form.append("text_query", params.textQuery ?? "product");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 180000);
  try {
    const res = await fetch(`${API_BASE_URL}${API_PREFIX}/segment/apply-correction`, {
      method: "POST",
      body: form,
      signal: controller.signal,
    });
    if (!res.ok) throw new ApiError(`Correction failed: ${res.status}`, res.status);
    return res.json();
  } finally {
    clearTimeout(timer);
  }
}

// ── Master image generation ───────────────────────────────────────────────────
export const generateMasterImage = (body: {
  prompt: string;
  style: string;
  model: string;
  sku_id?: string;
  sku_name?: string;
  platform_ids?: string[];
  num_variants?: number;
}) =>
  request<any>("/generation/generate", {
    method: "POST",
    body: JSON.stringify(body),
  }, 60000); // 60s timeout — DALL-E 3 generation can be slow

// ── Image upload ──────────────────────────────────────────────────────────────
export async function uploadImage(file: File): Promise<any> {
  if (!API_CONFIGURED) throw new ApiError("No API_BASE_URL configured", 0);
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${API_BASE_URL}${API_PREFIX}/images/upload`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) throw new ApiError(await res.text(), res.status);
  return res.json();
}
