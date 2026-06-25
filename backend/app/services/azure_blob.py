import asyncio
import uuid
from typing import Optional
from azure.storage.blob import BlobServiceClient, ContentSettings
from azure.identity import DefaultAzureCredential
from app.core.config import settings


def _get_client() -> BlobServiceClient:
    if settings.azure_client_id and settings.azure_client_secret:
        credential = DefaultAzureCredential()
        return BlobServiceClient(
            account_url=f"https://{settings.azure_storage_account_name}.blob.core.windows.net",
            credential=credential,
        )
    return BlobServiceClient.from_connection_string(
        f"DefaultEndpointsProtocol=https;AccountName={settings.azure_storage_account_name};"
        "AccountKey=devkey;EndpointSuffix=core.windows.net"
    )


def _upload_sync(data: bytes, filename: str, container: str, content_type: str) -> str:
    client = _get_client()
    blob_name = f"{uuid.uuid4()}/{filename}"
    container_client = client.get_container_client(container)
    container_client.upload_blob(
        name=blob_name,
        data=data,
        overwrite=True,
        content_settings=ContentSettings(content_type=content_type),
    )
    return (
        f"https://{settings.azure_storage_account_name}.blob.core.windows.net"
        f"/{container}/{blob_name}"
    )


def _download_sync(blob_url: str) -> bytes:
    client = _get_client()
    parts = blob_url.split(f"{settings.azure_storage_account_name}.blob.core.windows.net/")
    path = parts[1]
    container, *blob_parts = path.split("/")
    blob_name = "/".join(blob_parts)
    blob_client = client.get_blob_client(container=container, blob=blob_name)
    return blob_client.download_blob().readall()


def _delete_sync(blob_url: str) -> None:
    client = _get_client()
    parts = blob_url.split(f"{settings.azure_storage_account_name}.blob.core.windows.net/")
    path = parts[1]
    container, *blob_parts = path.split("/")
    blob_name = "/".join(blob_parts)
    blob_client = client.get_blob_client(container=container, blob=blob_name)
    blob_client.delete_blob()


def _list_sync(container: str, prefix: Optional[str]) -> list[dict]:
    client = _get_client()
    container_client = client.get_container_client(container)
    blobs = []
    for blob in container_client.list_blobs(name_starts_with=prefix):
        blobs.append({
            "name": blob.name,
            "size": blob.size,
            "last_modified": blob.last_modified,
            "url": (
                f"https://{settings.azure_storage_account_name}.blob.core.windows.net"
                f"/{container}/{blob.name}"
            ),
        })
    return blobs


async def upload_image(
    data: bytes,
    filename: str,
    container: str,
    content_type: str = "image/jpeg",
) -> str:
    return await asyncio.to_thread(_upload_sync, data, filename, container, content_type)


async def download_image(blob_url: str) -> bytes:
    return await asyncio.to_thread(_download_sync, blob_url)


async def delete_blob(blob_url: str) -> None:
    await asyncio.to_thread(_delete_sync, blob_url)


async def list_blobs(container: str, prefix: Optional[str] = None) -> list[dict]:
    return await asyncio.to_thread(_list_sync, container, prefix)
