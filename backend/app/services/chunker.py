from transformers import AutoTokenizer
from app.config import settings
from app.utils.logger import logger
from typing import List, Dict, Any

class Chunker:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(Chunker, cls).__new__(cls)
            cls._instance.initialized = False
        return cls._instance

    def __init__(self):
        if self.initialized:
            return
        
        logger.info(f"Initializing Chunker tokenizer for: {settings.EMBEDDING_MODEL}")
        try:
            self.tokenizer = AutoTokenizer.from_pretrained(settings.EMBEDDING_MODEL)
            logger.info("Chunker tokenizer loaded successfully.")
        except Exception as e:
            logger.error(f"Failed to load tokenizer: {e}")
            raise e
            
        self.initialized = True

    def chunk_document(self, text: str, chunk_size: int = None, overlap: int = None) -> List[Dict[str, Any]]:
        """Split a document text into sliding-window chunks with character offsets.
        
        Returns a list of dicts:
        {
            "chunk_index": int,
            "content": str,
            "start_char": int,
            "end_char": int
        }
        """
        if not text or not text.strip():
            return []

        if chunk_size is None:
            chunk_size = settings.CHUNK_SIZE
        if overlap is None:
            overlap = settings.CHUNK_OVERLAP

        # Safety boundary: overlap must be smaller than chunk size
        if overlap >= chunk_size:
            overlap = chunk_size // 8
            logger.warning(f"Overlap was >= chunk_size. Adjusted overlap to {overlap}")

        try:
            # Encode text with offset mapping (requires Fast tokenizer, standard for MiniLM)
            encoded = self.tokenizer(text, return_offsets_mapping=True, add_special_tokens=False)
            tokens = encoded["input_ids"]
            offsets = encoded["offset_mapping"]
        except Exception as e:
            logger.warning(f"Fast Tokenizer offset mapping failed: {e}. Using fallback tokenizer chunking.")
            return self._fallback_chunking(text, chunk_size, overlap)

        chunks = []
        start = 0
        chunk_index = 0

        while start < len(tokens):
            end = min(start + chunk_size, len(tokens))
            chunk_tokens = tokens[start:end]
            
            # Decode chunk back to text
            chunk_content = self.tokenizer.decode(chunk_tokens, skip_special_tokens=True)
            
            # Calculate offsets
            start_char = offsets[start][0]
            end_char = offsets[end - 1][1]
            
            chunks.append({
                "chunk_index": chunk_index,
                "content": chunk_content,
                "start_char": start_char,
                "end_char": end_char
            })
            
            chunk_index += 1
            
            # Slide window
            if end == len(tokens):
                break
            start += (chunk_size - overlap)

        return chunks

    def _fallback_chunking(self, text: str, chunk_size: int, overlap: int) -> List[Dict[str, Any]]:
        """Simpler token estimation chunking when offset mapping is unavailable."""
        words = text.split()
        chunks = []
        chunk_index = 0
        
        # Estimate ~1.3 tokens per word
        words_per_chunk = int(chunk_size / 1.3)
        words_overlap = int(overlap / 1.3)
        
        if words_per_chunk <= 0:
            words_per_chunk = 100
        if words_overlap >= words_per_chunk:
            words_overlap = words_per_chunk // 8

        start = 0
        while start < len(words):
            end = min(start + words_per_chunk, len(words))
            chunk_words = words[start:end]
            chunk_content = " ".join(chunk_words)
            
            # Re-estimate character offsets in the original document
            # Find approximate substring position
            try:
                start_char = text.find(chunk_words[0])
                end_char = text.find(chunk_words[-1], start_char) + len(chunk_words[-1])
                if start_char == -1 or end_char == -1:
                    raise ValueError
            except Exception:
                # Fallback to crude estimation
                start_char = start * 5
                end_char = end * 5
                
            chunks.append({
                "chunk_index": chunk_index,
                "content": chunk_content,
                "start_char": max(0, start_char),
                "end_char": min(len(text), end_char)
            })
            
            chunk_index += 1
            if end == len(words):
                break
            start += (words_per_chunk - words_overlap)
            
        return chunks

chunker = Chunker()
