import os
import hashlib
import time
from datetime import datetime
from pathlib import Path
from sqlalchemy.orm import Session
from app.config import settings
from app.database import SessionLocal
from app.models import FileModel, ChunkModel
from app.services.extractor import document_extractor
from app.services.chunker import chunker
from app.search.embedder import embedder
from app.search.faiss_search import faiss_index
from app.search.bm25_search import bm25_search
from app.utils.logger import logger
from typing import List, Set, Tuple

class Indexer:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(Indexer, cls).__new__(cls)
            cls._instance.initialized = False
        return cls._instance

    def __init__(self):
        if self.initialized:
            return
        self.status = "idle"  # "idle" or "indexing"
        self.last_index_time = None
        self.supported_extensions = {
            ".pdf", ".docx", ".doc", ".pptx", ".ppt", ".xlsx", ".xls",
            ".png", ".jpg", ".jpeg", ".tiff", ".bmp",
            ".txt", ".csv", ".md", ".json", ".xml", ".html",
            ".py", ".java", ".cpp", ".js", ".ts"
        }
        self.document_extensions = {
            ".pdf", ".docx", ".doc", ".pptx", ".ppt", ".xlsx", ".xls",
            ".txt", ".md"
        }
        self.initialized = True

    @staticmethod
    def get_file_hash(filepath: str) -> str:
        """Calculate SHA-256 hash of a file."""
        hasher = hashlib.sha256()
        try:
            with open(filepath, "rb") as f:
                # Read in chunks of 64kb
                for chunk in iter(lambda: f.read(65536), b""):
                    hasher.update(chunk)
            return hasher.hexdigest()
        except Exception as e:
            logger.error(f"Error calculating hash for {filepath}: {e}")
            return ""

    def get_all_local_files(self) -> List[str]:
        """Recursively get all supported files across either the entire PC (all logical drives) or the configured monitored directory."""
        import string
        
        excluded_dirs = {
            "windows", "program files", "program files (x86)", "programdata", 
            "appdata", "node_modules", "venv", ".venv", ".git", ".svn", 
            "$recycle.bin", "system volume information", "recovery", 
            "cache", "tmp", "temp", "library", "bin", "obj", "msocache",
            "intel", "nvidia", "amd", "boot", "documents and settings",
            "packages", "dist", "build", "out", "target"
        }
        
        drives = []
        scan_all = (settings.MONITORED_DIR == "Entire PC (All Drives)")
        
        if scan_all:
            for letter in string.ascii_uppercase:
                drive = f"{letter}:\\"
                if os.path.exists(drive):
                    drives.append(drive)
            logger.info(f"Scanning entire PC for documents. Found drives: {drives}")
        else:
            monitored_path = Path(settings.MONITORED_DIR)
            if monitored_path.exists():
                drives.append(str(monitored_path))
                logger.info(f"Scanning configured monitored directory: {settings.MONITORED_DIR}")
            else:
                logger.error(f"Monitored directory does not exist: {settings.MONITORED_DIR}")
                return []
                
        local_files = []
        
        for drive in drives:
            if scan_all:
                logger.info(f"Scanning drive {drive}...")
            try:
                for root, dirs, files in os.walk(drive, topdown=True):
                    # Prune system/excluded directories in-place to optimize crawl speed
                    dirs[:] = [d for d in dirs if d.lower() not in excluded_dirs and not d.startswith('.')]
                    
                    for file in files:
                        ext = os.path.splitext(file)[1].lower()
                        # Restrict drive sweeps to user document extensions for speed and memory protection
                        allowed_extensions = self.document_extensions if scan_all else self.supported_extensions
                        if ext in allowed_extensions:
                            # Skip temp / hidden files
                            if file.startswith(".") or file.startswith("~"):
                                continue
                            filepath = os.path.join(root, file)
                            
                            # Avoid circular loops indexing project database or system app folder
                            if "semantic" in filepath.lower() or "metadata.db" in filepath.lower():
                                continue
                                
                            local_files.append(filepath)
            except Exception as e:
                logger.error(f"Error scanning path/drive {drive}: {e}")
                
        logger.info(f"Completed scan. Found {len(local_files)} candidate documents.")
        return local_files

    def run_crawl_cycle(self):
        """Run a single crawl and indexing cycle. Checks for additions, changes, and deletions."""
        if self.status == "indexing":
            logger.warning("Crawler cycle requested but indexer is already busy indexing.")
            return

        db = SessionLocal()
        try:
            self.status = "indexing"
            logger.info("Starting crawl cycle...")
            
            local_files = self.get_all_local_files()
            local_filepaths_set = set(local_files)
            
            # 1. Handle Deleted Files
            # Find files in DB that no longer exist locally
            db_files = db.query(FileModel).all()
            files_to_delete = []
            
            for db_file in db_files:
                if db_file.filepath not in local_filepaths_set:
                    files_to_delete.append(db_file)
                    
            if files_to_delete:
                logger.info(f"Detected {len(files_to_delete)} deleted files. Removing from indexes...")
                for f in files_to_delete:
                    self._remove_file_from_index(db, f)
                db.commit()
            
            # 2. Handle Added or Modified Files
            files_to_process: List[Tuple[str, FileModel]] = [] # list of (filepath, db_file_object_if_exists)
            
            for filepath in local_files:
                # Find if file already in database
                db_file = db.query(FileModel).filter(FileModel.filepath == filepath).first()
                
                # Check modified time & size first (quick check)
                try:
                    stat = os.stat(filepath)
                    local_mtime = datetime.fromtimestamp(stat.st_mtime)
                    local_size = stat.st_size
                except Exception as e:
                    logger.error(f"Failed to read stats for {filepath}: {e}")
                    continue
                
                if not db_file:
                    # New file
                    files_to_process.append((filepath, None))
                else:
                    # Potential modified file - check hash for precision
                    local_hash = self.get_file_hash(filepath)
                    if db_file.hash != local_hash:
                        files_to_process.append((filepath, db_file))
            
            if files_to_process:
                logger.info(f"Detected {len(files_to_process)} new or modified files. Ingesting...")
                # Get start faiss_id
                max_faiss_id_row = db.query(ChunkModel.faiss_id).order_by(ChunkModel.faiss_id.desc()).first()
                next_faiss_id = (max_faiss_id_row[0] + 1) if max_faiss_id_row else 0
                
                count = 0
                for filepath, db_file in files_to_process:
                    # Throttle background execution slightly to prevent CPU spikes
                    time.sleep(0.05)
                    try:
                        next_faiss_id = self._index_file(db, filepath, db_file, next_faiss_id)
                        db.commit()
                        count += 1
                        if count % 20 == 0 or count == len(files_to_process):
                            logger.info(f"Committed {count}/{len(files_to_process)} files to DB.")
                    except Exception as e:
                        logger.error(f"Error indexing/committing file {filepath}: {e}")
                        db.rollback()
                
                # Rebuild BM25 after any insertions
                bm25_search.rebuild_index(db)
            else:
                # If no changes were detected, still initialize BM25 if not already built
                if bm25_search.bm25 is None:
                    bm25_search.rebuild_index(db)

            self.last_index_time = datetime.now()
            logger.info("Crawl cycle completed successfully.")
            
        except Exception as e:
            logger.error(f"Error during crawl cycle: {e}")
            db.rollback()
        finally:
            db.close()
            self.status = "idle"

    def _remove_file_from_index(self, db: Session, file_model: FileModel):
        """Remove file details from Database and corresponding vectors from FAISS."""
        # Get all chunk FAISS IDs
        chunk_faiss_ids = [c.faiss_id for c in file_model.chunks]
        if chunk_faiss_ids:
            faiss_index.remove_vectors(chunk_faiss_ids)
            
        # Delete the file record (cascades to chunk records)
        db.delete(file_model)
        logger.info(f"Removed file from index: {file_model.filepath}")

    def _index_file(self, db: Session, filepath: str, db_file: FileModel, next_faiss_id: int) -> int:
        """Extract content, chunk, generate embeddings, and insert/update DB and FAISS."""
        try:
            # If it's a modified file, clean its old representations first
            if db_file:
                self._remove_file_from_index(db, db_file)
                db.flush()
            
            # Get metadata
            stat = os.stat(filepath)
            filename = os.path.basename(filepath)
            ext = os.path.splitext(filepath)[1].lower()
            
            # Extract content
            content = document_extractor.extract_text(filepath)
            if not content.strip():
                logger.info(f"No content extracted from {filepath}. Skipping indexing.")
                return next_faiss_id
                
            # Chunk content
            chunks = chunker.chunk_document(content)
            if not chunks:
                logger.info(f"Document {filepath} yielded 0 chunks. Skipping indexing.")
                return next_faiss_id
                
            # Embed chunks in batches
            chunk_contents = [c["content"] for c in chunks]
            embeddings = embedder.embed_batch(chunk_contents)
            
            # Create new File row
            new_file = FileModel(
                filepath=filepath,
                filename=filename,
                extension=ext.replace('.', ''),
                size=stat.st_size,
                hash=self.get_file_hash(filepath),
                created_at=datetime.fromtimestamp(stat.st_ctime),
                modified_at=datetime.fromtimestamp(stat.st_mtime)
            )
            db.add(new_file)
            db.flush()  # Populates new_file.id
            
            # Prepare vectors and chunk records
            faiss_ids_to_add = []
            vectors_to_add = []
            
            for i, chunk in enumerate(chunks):
                current_faiss_id = next_faiss_id
                next_faiss_id += 1
                
                db_chunk = ChunkModel(
                    file_id=new_file.id,
                    chunk_index=chunk["chunk_index"],
                    content=chunk["content"],
                    start_char=chunk["start_char"],
                    end_char=chunk["end_char"],
                    faiss_id=current_faiss_id
                )
                db.add(db_chunk)
                
                faiss_ids_to_add.append(current_faiss_id)
                vectors_to_add.append(embeddings[i])
                
            # Add to FAISS index
            if faiss_ids_to_add:
                faiss_index.add_vectors(faiss_ids_to_add, embeddings)
                
            logger.info(f"Successfully indexed file: {filepath} ({len(chunks)} chunks).")
            
        except Exception as e:
            logger.error(f"Failed to index file {filepath}: {e}")
            
        return next_faiss_id

indexer = Indexer()
