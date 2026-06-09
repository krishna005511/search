import os
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent

class Settings(BaseSettings):
    # App Settings
    APP_NAME: str = "Semantic File Search Engine"
    API_V1_STR: str = "/api/v1"
    
    # Storage & DB
    DATA_DIR: Path = BASE_DIR / "data"
    DATABASE_URL: str = ""  # Will be dynamically set if not provided
    
    # Search Engine Settings
    MONITORED_DIR: str = os.getenv("MONITORED_DIR", "Entire PC (All Drives)")
    EMBEDDING_MODEL: str = "sentence-transformers/all-MiniLM-L6-v2"
    RERANK_MODEL: str = "cross-encoder/ms-marco-MiniLM-L-6-v2"
    
    # Chunking
    CHUNK_SIZE: int = 512
    CHUNK_OVERLAP: int = 64
    
    # Ranks & Fusion
    RRF_K: int = 60
    
    # OCR
    TESSERACT_CMD: str = os.getenv("TESSERACT_CMD", "")
    
    # Watchdog & Indexer
    INDEX_INTERVAL_SECONDS: int = 5  # Time to wait between crawl rounds / batch updates
    
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

    def __init__(self, **values):
        super().__init__(**values)
        # Ensure directories exist
        self.DATA_DIR.mkdir(parents=True, exist_ok=True)
        if self.MONITORED_DIR != "Entire PC (All Drives)":
            try:
                Path(self.MONITORED_DIR).mkdir(parents=True, exist_ok=True)
            except Exception:
                pass
        
        if not self.DATABASE_URL:
            db_path = self.DATA_DIR / "metadata.db"
            self.DATABASE_URL = f"sqlite:///{db_path}"

settings = Settings()
