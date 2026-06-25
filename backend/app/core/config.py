from pydantic_settings import BaseSettings
from typing import List


class Settings(BaseSettings):
    # ── App ───────────────────────────────────────────────────────────────────
    app_env: str = "development"
    secret_key: str = "dev-secret-change-in-production"
    cors_origins: str = "http://localhost:5173,http://localhost:5176"
    max_upload_size_mb: int = 50

    # ── Azure Core ────────────────────────────────────────────────────────────
    azure_tenant_id: str = ""
    azure_client_id: str = ""
    azure_client_secret: str = ""
    azure_subscription_id: str = ""
    azure_resource_group: str = ""         # e.g. AksDeployment
    azure_ml_workspace_name: str = ""      # e.g. Unilever_Pixel

    # ── Azure AI Foundry ──────────────────────────────────────────────────────
    # Primary connection — use this for all Foundry SDK calls
    azure_foundry_connection_string: str = ""
    # e.g. eastus2.api.azureml.ms;<subscription_id>;<resource_group>;<project_name>

    # AI Services unified endpoint (backs both OpenAI + vision models)
    azure_ai_services_endpoint: str = ""
    azure_ai_services_key: str = ""

    # ── Azure OpenAI (via AI Foundry / AI Services) ───────────────────────────
    azure_openai_endpoint: str = ""   # same as azure_ai_services_endpoint
    azure_openai_key: str = ""        # same as azure_ai_services_key
    azure_openai_gpt4o_deployment: str = "gpt-4o"
    azure_openai_gpt4o_mini_deployment: str = "gpt-4o-mini"
    azure_openai_dalle3_deployment: str = "dall-e-3"

    # ── Foundry Serverless Endpoints ──────────────────────────────────────────
    llama_endpoint_url: str = ""      # Meta Llama-3.3-70B
    llama_endpoint_key: str = ""
    mistral_endpoint_url: str = ""    # Mistral-Large
    mistral_endpoint_key: str = ""
    florence2_endpoint_url: str = ""  # Florence-2 (vision/detection)
    florence2_endpoint_key: str = ""

    # ── Managed ML Endpoints (SAM-2, SAM-3, GroundingDINO) ──────────────────
    sam2_endpoint_url: str = ""       # SAM-2 segmentation
    sam2_endpoint_key: str = ""
    sam3_endpoint_url: str = ""       # SAM-3 segmentation (next-gen)
    sam3_endpoint_key: str = ""
    grounding_dino_endpoint_url: str = ""
    grounding_dino_endpoint_key: str = ""

    # ── External LLM APIs (fallback / direct) ────────────────────────────────
    google_api_key: str = ""          # Gemini 1.5 Pro
    gemini_model: str = "gemini-1.5-pro"
    anthropic_api_key: str = ""       # Claude Sonnet
    claude_model: str = "claude-sonnet-4-6"
    huggingface_token: str = ""       # HuggingFace Hub token
    sam3_hf_model: str = "facebook/sam2-hiera-large"   # HuggingFace model for SAM-3

    # ── HuggingFace via Azure AI Foundry Serverless (no HF credits used) ─────
    # Deploy any text-to-image model from Azure AI Foundry model catalog,
    # then paste the endpoint URL and key here.
    hf_azure_image_endpoint_url: str = ""   # e.g. https://<name>.inference.ai.azure.com/score
    hf_azure_image_endpoint_key: str = ""

    # ── Azure Blob Storage ────────────────────────────────────────────────────
    azure_storage_account_name: str = "pixelstorage"
    azure_storage_container_images: str = "raw-images"
    azure_storage_container_processed: str = "processed-images"
    azure_storage_container_master: str = "master-images"

    # ── Azure AI Search ───────────────────────────────────────────────────────
    azure_search_endpoint: str = ""
    azure_search_key: str = ""
    azure_search_index: str = "pixel-criteria-index"

    # ── Azure Service Bus ─────────────────────────────────────────────────────
    azure_servicebus_connection: str = ""
    azure_servicebus_queue: str = "image-processing-queue"

    # ── Database ──────────────────────────────────────────────────────────────
    database_url: str = "postgresql+asyncpg://pixel:pixel@localhost:5432/pixel_db"

    # ── Redis ─────────────────────────────────────────────────────────────────
    redis_url: str = "redis://localhost:6379"

    @property
    def allowed_origins(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",")]

    @property
    def openai_endpoint(self) -> str:
        return self.azure_openai_endpoint or self.azure_ai_services_endpoint

    @property
    def openai_key(self) -> str:
        return self.azure_openai_key or self.azure_ai_services_key

    class Config:
        env_file = ".env"
        case_sensitive = False


settings = Settings()
