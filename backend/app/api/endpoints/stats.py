from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.database import get_db
from app.models import FileModel, ChunkModel
from app.schemas import DashboardStats
from app.search.faiss_search import faiss_index
from app.services.indexer import indexer
from app.utils.logger import logger

router = APIRouter()

@router.get("", response_model=DashboardStats)
def get_stats(db: Session = Depends(get_db)):
    """Retrieve system metrics for the dashboard view."""
    try:
        files_count = db.query(FileModel).count()
        chunks_count = db.query(ChunkModel).count()
        
        # Calculate total storage size from database
        storage_sum = db.query(func.sum(FileModel.size)).scalar() or 0
        
        vector_count = faiss_index.index.ntotal if faiss_index.index else 0
        
        return DashboardStats(
            indexed_files_count=files_count,
            total_chunks_count=chunks_count,
            vector_count=vector_count,
            storage_usage_bytes=storage_sum,
            last_index_time=indexer.last_index_time,
            indexing_status=indexer.status
        )
    except Exception as e:
        logger.error(f"Error fetching stats: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch stats.")
