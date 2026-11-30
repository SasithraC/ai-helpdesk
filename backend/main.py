from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from core.config import settings
from core.database import Base, engine
# Import models so SQLAlchemy metadata registers all tables
import modules.auth.models  # noqa: F401
import modules.documents.models  # noqa: F401
import modules.tickets.models  # noqa: F401
from routes.api import api_v1_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Runs once when the server starts
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="NextGen AI IT Helpdesk Automation API",
    description="Enterprise IT Support Desk API with Modular Architecture, RAG, MCP, HATEOAS, and RFC 6902 JSON Patch support.",
    version="1.0.0",
    lifespan=lifespan,
)

# Configure CORS for Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list or ["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount the unified API router with /api/v1 prefix
app.include_router(api_v1_router)


@app.get("/", tags=["Health Check"])
def root():
    return {"service": "AI IT Helpdesk Automation API", "status": "online", "docs_url": "/docs"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host=settings.HOST, port=settings.PORT, reload=True)
