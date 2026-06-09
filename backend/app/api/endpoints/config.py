import os
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from app.database import get_db
from app.config import settings
from app.schemas import SystemConfigResponse, FolderWatchConfig
from app.search.embedder import embedder
from app.search.faiss_search import faiss_index
from app.search.bm25_search import bm25_search
from app.services.indexer import indexer
from app.models import FileModel, ChunkModel
from app.utils.logger import logger

router = APIRouter()

@router.get("", response_model=SystemConfigResponse)
def get_config():
    """Retrieve the current server system settings."""
    try:
        return SystemConfigResponse(
            monitored_dir=settings.MONITORED_DIR,
            embedding_model=settings.EMBEDDING_MODEL,
            rerank_model=settings.RERANK_MODEL,
            chunk_size=settings.CHUNK_SIZE,
            chunk_overlap=settings.CHUNK_OVERLAP,
            device=embedder.device
        )
    except Exception as e:
        logger.error(f"Error fetching config: {e}")
        raise HTTPException(status_code=500, detail="Failed to retrieve config.")

@router.post("/folder")
def update_folder(config: FolderWatchConfig, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    """Change the monitored folder path. Wipes all current indexes and triggers a fresh crawl."""
    target_path = Path(config.monitored_dir)
    
    if not target_path.exists():
        try:
            target_path.mkdir(parents=True, exist_ok=True)
        except Exception as e:
            raise HTTPException(
                status_code=400, 
                detail=f"Target directory does not exist and cannot be created: {e}"
            )
            
    if indexer.status == "indexing":
        raise HTTPException(
            status_code=400, 
            detail="System is currently indexing. Please wait until completion before changing directories."
        )
        
    try:
        logger.info(f"Changing monitored directory to: {config.monitored_dir}")
        
        # 1. Update settings
        settings.MONITORED_DIR = str(target_path)
        # Update system environment/variable for persistence
        os.environ["MONITORED_DIR"] = str(target_path)
        
        # 2. Clear Database (cascades to chunks)
        logger.info("Wiping metadata DB index records...")
        db.query(FileModel).delete()
        db.commit()
        
        # 3. Clear FAISS index
        logger.info("Wiping FAISS vector index...")
        faiss_index.clear()
        
        # 4. Clear BM25 index
        bm25_search.rebuild_index(db)
        
        # 5. Trigger new crawl in the background
        background_tasks.add_task(indexer.run_crawl_cycle)
        
        return {
            "status": "success", 
            "message": "Monitored folder updated successfully. Vector database wiped and indexing started."
        }
    except Exception as e:
        logger.error(f"Failed to change monitored folder: {e}")
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to update folder: {str(e)}")
