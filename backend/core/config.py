from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # Real values come from backend/.env. Never hardcode secrets here.
    DATABASE_URL: str = "postgresql://postgres:postgres@localhost:5432/helpdesk_db"
    JWT_SECRET_KEY: str = "change-me-in-env"
    AI_API_KEY: str = ""
    AI_MODEL: str = "qwen/qwen3.8-27b"
    PINECONE_API_KEY: str = ""
    PINECONE_INDEX_NAME: str = "it-helpdesk-runbooks"
    PINECONE_NAMESPACE: str = "runbooks"
    PORT: int = 8000
    HOST: str = "0.0.0.0"
    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    @property
    def cors_origin_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]


settings = Settings()
