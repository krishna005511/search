import torch
from sentence_transformers import SentenceTransformer
from app.config import settings
from app.utils.logger import logger
from typing import List
import numpy as np

class Embedder:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(Embedder, cls).__new__(cls)
            cls._instance.initialized = False
        return cls._instance

    def __init__(self):
        if self.initialized:
            return
        
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        logger.info(f"Initializing Embedder on device: {self.device}")
        
        # Load the model locally. Will download on first run and cache
        try:
            self.model = SentenceTransformer(settings.EMBEDDING_MODEL, device=self.device)
            self.dimension = self.model.get_sentence_embedding_dimension()
            logger.info(f"Loaded embedding model: {settings.EMBEDDING_MODEL} (Dim: {self.dimension})")
        except Exception as e:
            logger.error(f"Failed to load embedding model: {e}")
            raise e
            
        self.initialized = True

    def embed_text(self, text: str) -> np.ndarray:
        """Embed a single text string."""
        embedding = self.model.encode(text, convert_to_numpy=True, show_progress_bar=False)
        return embedding

    def embed_batch(self, texts: List[str]) -> np.ndarray:
        """Embed a batch of text strings."""
        if not texts:
            return np.empty((0, self.dimension), dtype=np.float32)
        embeddings = self.model.encode(texts, convert_to_numpy=True, show_progress_bar=False)
        return embeddings.astype(np.float32)

embedder = Embedder()
