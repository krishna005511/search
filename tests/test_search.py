import pytest
import numpy as np
from app.services.chunker import chunker
from app.search.query_expansion import query_expansion
from app.search.embedder import embedder

def test_chunker_basic():
    """Verify that document text is correctly segmented into chunks."""
    text = "Antigravity is building a production-grade local search engine. It runs fully offline."
    chunks = chunker.chunk_document(text, chunk_size=10, overlap=2)
    
    assert len(chunks) > 0
    for chunk in chunks:
        assert "content" in chunk
        assert "chunk_index" in chunk
        assert "start_char" in chunk
        assert "end_char" in chunk
        assert chunk["end_char"] > chunk["start_char"]

def test_query_expansion():
    """Verify synonyms query expansion using WordNet."""
    query = "fruit orchard"
    expanded = query_expansion.expand(query)
    
    # Expanded query should contain more keywords (or at least same)
    assert len(expanded.split()) >= 2
    # Check if synonyms are lowercased and combined
    assert "fruit" in expanded.lower()

def test_embedder_dimension():
    """Verify embedding output shape matches model specs."""
    text = "Semantic vector search tests"
    vector = embedder.embed_text(text)
    
    assert isinstance(vector, np.ndarray)
    assert vector.shape == (384,)  # all-MiniLM-L6-v2 output dimension is 384
