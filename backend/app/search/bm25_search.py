import re
from typing import List, Tuple, Dict
from rank_bm25 import BM25Okapi
from sqlalchemy.orm import Session
from app.models import ChunkModel
from app.utils.logger import logger

class BM25Search:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(BM25Search, cls).__new__(cls)
            cls._instance.initialized = False
        return cls._instance

    def __init__(self):
        if self.initialized:
            return
        self.bm25 = None
        self.chunk_ids: List[int] = []
        self.initialized = True

    @staticmethod
    def tokenize(text: str) -> List[str]:
        """Simple regex-based tokenizer that does not require downloading external models."""
        text = text.lower()
        return re.findall(r'\b\w+\b', text)

    def rebuild_index(self, db: Session):
        """Load all chunks from the database and rebuild the BM25 index."""
        logger.info("Rebuilding BM25 index...")
        try:
            chunks = db.query(ChunkModel.id, ChunkModel.content).all()
            if not chunks:
                self.bm25 = None
                self.chunk_ids = []
                logger.info("BM25 index is empty (no chunks in database).")
                return
            
            corpus = []
            self.chunk_ids = []
            
            for chunk_id, content in chunks:
                corpus.append(self.tokenize(content))
                self.chunk_ids.append(chunk_id)
            
            self.bm25 = BM25Okapi(corpus)
            logger.info(f"Rebuilt BM25 index with {len(self.chunk_ids)} chunks.")
        except Exception as e:
            logger.error(f"Error rebuilding BM25 index: {e}")

    def search(self, query: str, top_k: int = 100) -> List[Tuple[int, float]]:
        """Search the BM25 index. Returns list of (chunk_id, score)."""
        if not self.bm25 or not self.chunk_ids:
            return []
        
        tokenized_query = self.tokenize(query)
        scores = self.bm25.get_scores(tokenized_query)
        
        # Find indices of top K scores
        top_k = min(top_k, len(scores))
        if top_k == 0:
            return []
            
        # Get sorted indexes by score descending
        top_indices = sorted(range(len(scores)), key=lambda i: scores[i], reverse=True)[:top_k]
        
        results = []
        for idx in top_indices:
            score = float(scores[idx])
            if score > 0:  # Only return matching documents
                results.append((self.chunk_ids[idx], score))
                
        return results

bm25_search = BM25Search()
