import time
from sqlalchemy.orm import Session
from app.config import settings
from app.search.embedder import embedder
from app.search.faiss_search import faiss_index
from app.search.bm25_search import bm25_search
from app.search.reranker import reranker
from app.search.query_expansion import query_expansion
from app.models import ChunkModel, FileModel
from app.utils.logger import logger
from typing import List, Dict, Any

class HybridSearch:
    def search(self, db: Session, query: str, filters: Dict[str, Any] = None, limit: int = 20) -> List[Dict[str, Any]]:
        start_time = time.time()
        
        # 1. Query Expansion (WordNet)
        expanded_query = query_expansion.expand(query)
        
        # 2. Dense Vector Search (FAISS)
        # Generate embedding for expanded query
        query_vector = embedder.embed_text(expanded_query)
        faiss_ids, faiss_scores = faiss_index.search(query_vector, top_k=100)
        
        # Map FAISS ID back to DB Chunk ID
        # In our implementation, FAISS ID maps 1:1 to ChunkModel.faiss_id (which is same as chunk_id or mapped faiss_id)
        # We query the database to map faiss_ids to chunk_ids
        dense_results = []
        if faiss_ids:
            # Fetch mapping in one database query
            chunks = db.query(ChunkModel.id, ChunkModel.faiss_id).filter(ChunkModel.faiss_id.in_(faiss_ids)).all()
            faiss_to_chunk = {faiss_id: chunk_id for chunk_id, faiss_id in chunks}
            for fid in faiss_ids:
                if fid in faiss_to_chunk:
                    dense_results.append(faiss_to_chunk[fid])
        
        # 3. Sparse Lexical Search (BM25)
        # BM25 is searched using the expanded query or original query (let's use expanded query)
        sparse_raw = bm25_search.search(expanded_query, top_k=100)
        sparse_results = [chunk_id for chunk_id, _ in sparse_raw]
        
        # 4. Reciprocal Rank Fusion (RRF)
        rrf_scores = {}
        k = settings.RRF_K
        
        # Dense ranking
        for rank, chunk_id in enumerate(dense_results):
            rrf_scores[chunk_id] = rrf_scores.get(chunk_id, 0.0) + (1.0 / (k + rank + 1))
            
        # Sparse ranking
        for rank, chunk_id in enumerate(sparse_results):
            rrf_scores[chunk_id] = rrf_scores.get(chunk_id, 0.0) + (1.0 / (k + rank + 1))
            
        # Sort chunks by RRF score descending
        sorted_chunks = sorted(rrf_scores.items(), key=lambda x: x[1], reverse=True)
        top_chunk_ids = [chunk_id for chunk_id, _ in sorted_chunks[:100]]
        
        if not top_chunk_ids:
            return []
            
        # 5. Fetch passages and metadata from Database with filters
        query_db = db.query(
            ChunkModel.id.label("chunk_id"),
            ChunkModel.content.label("passage"),
            ChunkModel.chunk_index.label("chunk_index"),
            FileModel.id.label("file_id"),
            FileModel.filename.label("filename"),
            FileModel.filepath.label("filepath"),
            FileModel.extension.label("extension"),
            FileModel.size.label("size"),
            FileModel.modified_at.label("modified_at")
        ).join(FileModel, ChunkModel.file_id == FileModel.id).filter(ChunkModel.id.in_(top_chunk_ids))
        
        # Apply Filters
        if filters:
            if filters.get("file_types"):
                query_db = query_db.filter(FileModel.extension.in_(filters["file_types"]))
            if filters.get("date_start"):
                query_db = query_db.filter(FileModel.modified_at >= filters["date_start"])
            if filters.get("date_end"):
                query_db = query_db.filter(FileModel.modified_at <= filters["date_end"])
            if filters.get("min_size"):
                query_db = query_db.filter(FileModel.size >= filters["min_size"])
            if filters.get("max_size"):
                query_db = query_db.filter(FileModel.size <= filters["max_size"])
            if filters.get("folder_scope"):
                # Case-insensitive path prefix check
                scope = filters["folder_scope"].replace('\\', '/')
                query_db = query_db.filter(FileModel.filepath.like(f"{scope}%"))
                
        chunks_data = query_db.all()
        
        # Create a dict for easy lookup to retain RRF sort order
        chunks_map = {c.chunk_id: c for c in chunks_data}
        
        candidates = []
        for cid in top_chunk_ids:
            if cid in chunks_map:
                c = chunks_map[cid]
                candidates.append({
                    "chunk_id": c.chunk_id,
                    "passage": c.passage,
                    "chunk_index": c.chunk_index,
                    "file_id": c.file_id,
                    "filename": c.filename,
                    "filepath": c.filepath,
                    "extension": c.extension,
                    "size": c.size,
                    "modified_at": c.modified_at,
                    "score": rrf_scores[cid]  # Store original RRF score
                })
                
        if not candidates:
            return []
            
        # 6. Re-ranking Layer (Cross-Encoder)
        # Reranks top 100 to get final top 20
        reranked_results = reranker.rerank(query, candidates, top_k=limit)
        
        # Format the final output
        final_results = []
        for cand, score in reranked_results:
            cand["score"] = score  # Replace RRF score with Cross-Encoder score
            final_results.append(cand)
            
        latency = (time.time() - start_time) * 1000
        logger.info(f"Search completed in {latency:.2f} ms with {len(final_results)} results.")
        return final_results

hybrid_search = HybridSearch()
