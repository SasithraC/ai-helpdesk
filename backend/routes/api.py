from fastapi import APIRouter

from modules.ai.router import chat_router, mcp_router
from modules.auth.router import router as auth_router, users_router
from modules.documents.router import router as documents_router
from modules.tickets.router import router as tickets_router

api_v1_router = APIRouter(prefix="/api/v1")

# Modular Feature Routers
api_v1_router.include_router(auth_router)
api_v1_router.include_router(users_router)
api_v1_router.include_router(tickets_router)
api_v1_router.include_router(documents_router)
api_v1_router.include_router(chat_router)
api_v1_router.include_router(mcp_router)
