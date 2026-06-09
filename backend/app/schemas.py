from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime

# File schemas
class FileBase(BaseModel):
    filepath: str
    filename: str
    extension: str
    size: int
    hash: str
    created_at: datetime
    modified_at: datetime

class FileCreate(FileBase):
    pass

class FileResponse(FileBase):
    id: int
    indexed_at: datetime

    class Config:
        from_attributes = True

# Chunk schemas
class ChunkBase(BaseModel):
    chunk_index: int
    content: str
    start_char: int
    end_char: int
    faiss_id: int

class ChunkResponse(ChunkBase):
    id: int
    file_id: int

    class Config:
        from_attributes = True

# Search schemas
class SearchRequest(BaseModel):
    query: str
    file_types: Optional[List[str]] = None
    date_start: Optional[datetime] = None
    date_end: Optional[datetime] = None
    min_size: Optional[int] = None
    max_size: Optional[int] = None
    folder_scope: Optional[str] = None
    limit: int = Field(default=20, ge=1, le=100)

class SearchResultItem(BaseModel):
    file_id: int
    filename: str
    filepath: str
    extension: str
    size: int
    modified_at: datetime
    score: float
    passage: str
    chunk_index: int

class SearchResponse(BaseModel):
    results: List[SearchResultItem]
    query: str
    total_results: int
    latency_ms: float

# Stats schema
class DashboardStats(BaseModel):
    indexed_files_count: int
    total_chunks_count: int
    vector_count: int
    storage_usage_bytes: int
    last_index_time: Optional[datetime] = None
    indexing_status: str  # "idle" or "indexing"

# Config settings schemas
class FolderWatchConfig(BaseModel):
    monitored_dir: str

class SystemConfigResponse(BaseModel):
    monitored_dir: str
    embedding_model: str
    rerank_model: str
    chunk_size: int
    chunk_overlap: int
    device: str
