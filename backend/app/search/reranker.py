import torch
from sentence_transformers import CrossEncoder
from app.config import settings
from app.utils.logger import logger
from typing import List, Dict, Any, Tuple

class Reranker:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(Reranker, cls).__new__(cls)
            cls._instance.initialized = False
        return cls._instance

    def __init__(self):
        if self.initialized:
            return
        
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        logger.info(f"Initializing Reranker on device: {self.device}")
        
        try:
            self.model = CrossEncoder(settings.RERANK_MODEL, device=self.device)
            logger.info(f"Loaded Cross-Encoder model: {settings.RERANK_MODEL}")
        except Exception as e:
            logger.error(f"Failed to load Cross-Encoder model: {e}")
            raise e
            
        self.initialized = True

    def rerank(self, query: str, candidates: List[Dict[str, Any]], top_k: int = 20) -> List[Tuple[Dict[str, Any], float]]:
        """Rerank candidates using CrossEncoder. Returns list of (candidate, score)."""
        if not candidates:
            return []
            
        # Prepare pairs for cross-encoder
        # candidates contains dictionaries with a "content" or "passage" key representing document text
        pairs = []
        for cand in candidates:
            # Prefer passage or content key
            text = cand.get("content") or cand.get("passage", "")
            pairs.append([query, text])
            
        # Predict scores
        try:
            scores = self.model.predict(pairs, convert_to_numpy=True, show_progress_bar=False)
            
            # Pair candidates with their new scores
            scored_candidates = []
            for i, cand in enumerate(candidates):
                scored_candidates.append((cand, float(scores[i])))
                
            # Sort by score descending
            scored_candidates.sort(key=lambda x: x[1], reverse=True)
            
            # Select top K
            return scored_candidates[:top_k]
        except Exception as e:
            logger.error(f"Error during rerank: {e}. Falling back to original ranks.")
            # Fallback to original rank sorting (highest original score first)
            candidates_sorted = sorted(candidates, key=lambda x: x.get("score", 0), reverse=True)
            return [(cand, float(cand.get("score", 0))) for cand in candidates_sorted[:top_k]]

reranker = Reranker()
