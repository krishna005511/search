import contextlib
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.api.router import api_router
from app.database import engine, Base
from app.services.watcher import watcher_service
from app.utils.logger import logger

@contextlib.asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup actions
    logger.info("Creating metadata database tables...")
    Base.metadata.create_all(bind=engine)
    
    logger.info("Starting background file system watcher...")
    watcher_service.start()
    
    yield
    
    # Shutdown actions
    logger.info("Stopping background file system watcher...")
    watcher_service.stop()

app = FastAPI(
    title=settings.APP_NAME,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    lifespan=lifespan
)

# Configure CORS for Next.js web application requests
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Adjust for production strictness if needed
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount APIRouter
app.include_router(api_router, prefix=settings.API_V1_STR)

@app.get("/")
def read_root():
    return {
        "status": "online",
        "message": f"Welcome to the local {settings.APP_NAME} API. Access docs at /docs."
    }
