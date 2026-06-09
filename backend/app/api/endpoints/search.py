import time
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.schemas import SearchRequest, SearchResponse, SearchResultItem
from app.search.hybrid import hybrid_search
from app.utils.logger import logger

router = APIRouter()

@router.post("", response_model=SearchResponse)
def search_files(request: SearchRequest, db: Session = Depends(get_db)):
    """Search files using hybrid search, applying filters and Cross-Encoder re-ranking."""
    if not request.query.strip():
        return SearchResponse(results=[], query=request.query, total_results=0, latency_ms=0.0)
        
    start_time = time.time()
    try:
        filters = {
            "file_types": request.file_types,
            "date_start": request.date_start,
            "date_end": request.date_end,
            "min_size": request.min_size,
            "max_size": request.max_size,
            "folder_scope": request.folder_scope
        }
        
        # Execute search
        search_results = hybrid_search.search(
            db=db,
            query=request.query,
            filters=filters,
            limit=request.limit
        )
        
        # Format results
        results_formatted = []
        for res in search_results:
            results_formatted.append(SearchResultItem(
                file_id=res["file_id"],
                filename=res["filename"],
                filepath=res["filepath"],
                extension=res["extension"],
                size=res["size"],
                modified_at=res["modified_at"],
                score=res["score"],
                passage=res["passage"],
                chunk_index=res["chunk_index"]
            ))
            
        latency = (time.time() - start_time) * 1000
        
        return SearchResponse(
            results=results_formatted,
            query=request.query,
            total_results=len(results_formatted),
            latency_ms=latency
        )
    except Exception as e:
        logger.error(f"Search API error: {e}")
        raise HTTPException(status_code=500, detail=f"Search failed: {str(e)}")
