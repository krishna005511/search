import re
import nltk
from app.utils.logger import logger

# Initialize WordNet download
try:
    from nltk.corpus import wordnet
    # Check if loaded, if not, it throws LookupError
    wordnet.ensure_loaded()
except (LookupError, ImportError):
    logger.info("WordNet not found. Downloading...")
    try:
        nltk.download("wordnet", quiet=True)
        nltk.download("omw-1.4", quiet=True)
        from nltk.corpus import wordnet
    except Exception as e:
        logger.error(f"Failed to download WordNet: {e}")
        wordnet = None

class QueryExpansion:
    def __init__(self):
        self.wordnet = wordnet

    def expand(self, query: str, terms_per_word: int = 3) -> str:
        """Expand user query with synonyms from WordNet."""
        if not self.wordnet:
            return query
            
        words = re.findall(r"\b\w+\b", query.lower())
        expanded = set(words)
        
        # Stop words list to avoid expanding common pronouns/prepositions
        stop_words = {
            "the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for", 
            "with", "by", "about", "against", "between", "into", "through", 
            "during", "before", "after", "above", "below", "from", "up", "down", 
            "of", "is", "are", "was", "were", "be", "been", "being", "have", 
            "has", "had", "having", "do", "does", "did", "doing", "i", "you", 
            "he", "she", "it", "we", "they", "this", "that", "these", "those"
        }
        
        for word in words:
            if word in stop_words or len(word) < 3:
                continue
                
            try:
                synsets = self.wordnet.synsets(word)
                added = 0
                for syn in synsets:
                    for lemma in syn.lemmas():
                        syn_name = lemma.name().replace("_", " ").lower()
                        # Avoid adding the original word, phrases that are too long, or duplicates
                        if syn_name != word and syn_name not in expanded and len(syn_name.split()) <= 2:
                            expanded.add(syn_name)
                            added += 1
                            if added >= terms_per_word:
                                break
                    if added >= terms_per_word:
                        break
            except Exception as e:
                logger.debug(f"Failed to expand word '{word}': {e}")
                
        # Return expanded query joined by space
        result = " ".join(list(expanded))
        logger.info(f"Query '{query}' expanded to: '{result}'")
        return result

query_expansion = QueryExpansion()
