import os
import faiss
import numpy as np
from pathlib import Path
from app.config import settings
from app.search.embedder import embedder
from app.utils.logger import logger
from typing import List, Tuple

class FaissIndex:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(FaissIndex, cls).__new__(cls)
            cls._instance.initialized = False
        return cls._instance

    def __init__(self):
        if self.initialized:
            return
        
        self.index_path = settings.DATA_DIR / "faiss.index"
        self.dimension = embedder.dimension
        self.index = None
        self.load()
        self.initialized = True

    def load(self):
        """Load the FAISS index from disk or create a new one."""
        if self.index_path.exists():
            try:
                self.index = faiss.read_index(str(self.index_path))
                logger.info(f"Loaded existing FAISS index from {self.index_path} with {self.index.ntotal} vectors.")
            except Exception as e:
                logger.error(f"Error loading FAISS index: {e}. Recreating a new index.")
                self._create_new_index()
        else:
            self._create_new_index()

    def _create_new_index(self):
        """Create a new FAISS index with ID mapping support."""
        # IndexFlatIP uses Inner Product (Cosine similarity when vectors are normalized)
        flat_index = faiss.IndexFlatIP(self.dimension)
        self.index = faiss.IndexIDMap2(flat_index)
        logger.info("Created a new FAISS index.")
        self.save()

    def save(self):
        """Save the FAISS index to disk."""
        try:
            faiss.write_index(self.index, str(self.index_path))
            logger.debug(f"Saved FAISS index to {self.index_path} with {self.index.ntotal} vectors.")
        except Exception as e:
            logger.error(f"Failed to save FAISS index: {e}")

    def add_vectors(self, ids: List[int], vectors: np.ndarray):
        """Add vectors to the FAISS index with matching IDs. Vectors are assumed to be normalized."""
        if len(ids) != len(vectors):
            raise ValueError("Size mismatch between IDs and vectors.")
        
        if len(ids) == 0:
            return
        
        # Ensure vectors are float32 and normalized
        vectors = vectors.astype(np.float32)
        norms = np.linalg.norm(vectors, axis=1, keepdims=True)
        # Avoid division by zero
        norms[norms == 0] = 1e-10
        normalized_vectors = vectors / norms
        
        ids_np = np.array(ids, dtype=np.int64)
        
        self.index.add_with_ids(normalized_vectors, ids_np)
        self.save()

    def remove_vectors(self, ids: List[int]):
        """Remove vectors from the index by IDs."""
        if not ids:
            return
        ids_np = np.array(ids, dtype=np.int64)
        try:
            self.index.remove_ids(ids_np)
            self.save()
            logger.debug(f"Removed {len(ids)} vectors from FAISS index.")
        except Exception as e:
            logger.error(f"Failed to remove vectors from FAISS index: {e}")

    def search(self, query_vector: np.ndarray, top_k: int = 100) -> Tuple[List[int], List[float]]:
        """Search the FAISS index. Returns (ids, similarities)."""
        if self.index.ntotal == 0:
            return [], []
        
        # Reshape to 2D
        query_vector = query_vector.astype(np.float32).reshape(1, -1)
        norm = np.linalg.norm(query_vector)
        if norm > 0:
            query_vector = query_vector / norm
            
        k = min(top_k, self.index.ntotal)
        similarities, indices = self.index.search(query_vector, k)
        
        # Extract flat lists
        return indices[0].tolist(), similarities[0].tolist()

    def clear(self):
        """Clear all vectors from the index."""
        self._create_new_index()

faiss_index = FaissIndex()
