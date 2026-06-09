import threading
import os
import subprocess
import platform
from fastapi import APIRouter, Depends, BackgroundTasks, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from app.database import get_db
from app.models import FileModel
from app.schemas import FileResponse
from app.services.indexer import indexer
from app.utils.logger import logger
from typing import List

router = APIRouter()

class OpenFileRequest(BaseModel):
    filepath: str

@router.get("", response_model=List[FileResponse])
def list_files(db: Session = Depends(get_db)):
    """Retrieve all files currently tracked and indexed."""
    try:
        files = db.query(FileModel).order_by(FileModel.modified_at.desc()).all()
        return files
    except Exception as e:
        logger.error(f"Error listing files: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch files list.")

@router.post("/scan")
def trigger_scan(background_tasks: BackgroundTasks):
    """Manually trigger a directory crawl and indexing cycle."""
    if indexer.status == "indexing":
        return {"status": "already_indexing", "message": "Indexer is already running."}
        
    try:
        # Trigger scan in background thread/task
        background_tasks.add_task(indexer.run_crawl_cycle)
        return {"status": "started", "message": "Scan cycle initiated in background."}
    except Exception as e:
        logger.error(f"Error triggering scan: {e}")
        raise HTTPException(status_code=500, detail="Failed to trigger scan.")

@router.post("/open")
def open_file_locally(request: OpenFileRequest):
    """Open a file locally using the default system application."""
    if not os.path.exists(request.filepath):
        raise HTTPException(status_code=404, detail="File not found locally.")
    try:
        if platform.system() == "Windows":
            os.startfile(request.filepath)
        elif platform.system() == "Darwin":
            subprocess.run(["open", request.filepath], check=True)
        else:
            subprocess.run(["xdg-open", request.filepath], check=True)
        return {"status": "success"}
    except Exception as e:
        logger.error(f"Failed to open file {request.filepath}: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to open file: {e}")

@router.post("/open-folder")
def open_folder_locally(request: OpenFileRequest):
    """Open containing folder and highlight the file."""
    if not os.path.exists(request.filepath):
        raise HTTPException(status_code=404, detail="File not found locally.")
    try:
        if platform.system() == "Windows":
            # /select allows opening the folder with the file highlighted
            subprocess.run(["explorer", "/select,", os.path.normpath(request.filepath)])
        elif platform.system() == "Darwin":
            subprocess.run(["open", "-R", request.filepath], check=True)
        else:
            # Linux fallback
            folder = os.path.dirname(request.filepath)
            subprocess.run(["xdg-open", folder], check=True)
        return {"status": "success"}
    except Exception as e:
        logger.error(f"Failed to open folder for {request.filepath}: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to open folder: {e}")

