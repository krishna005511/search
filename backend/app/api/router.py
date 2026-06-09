from fastapi import APIRouter
from app.api.endpoints import search, files, stats, config

api_router = APIRouter()

api_router.include_router(search.router, prefix="/search", tags=["Search"])
api_router.include_router(files.router, prefix="/files", tags=["Files"])
api_router.include_router(stats.router, prefix="/stats", tags=["Stats"])
api_router.include_router(config.router, prefix="/config", tags=["Config"])
