import os
import time
import threading
from pathlib import Path
from watchdog.observers import Observer
from watchdog.events import FileSystemEventHandler
from app.config import settings
from app.services.indexer import indexer
from app.utils.logger import logger

class FileWatcherHandler(FileSystemEventHandler):
    """Handles Watchdog events, debouncing them before triggering indexer."""
    def __init__(self, debounce_delay: float = 3.0):
        self.debounce_delay = debounce_delay
        self.last_event_time = 0.0
        self.timer = None

    def on_any_event(self, event):
        if event.is_directory:
            return
            
        # Filter for file changes we care about (ignore temporary files, hidden files, logs)
        filename = Path(event.src_path).name
        if filename.startswith(".") or filename.startswith("~") or filename.endswith(".tmp"):
            return

        current_time = time.time()
        # Debounce implementation
        if current_time - self.last_event_time > self.debounce_delay:
            self.last_event_time = current_time
            logger.info(f"Watcher detected activity: {event.event_type} on {event.src_path}. Scheduling crawl.")
            
            # Cancel active timer if present
            if self.timer and self.timer.is_alive():
                self.timer.cancel()
                
            # Run crawl cycle after debounce delay
            self.timer = threading.Timer(self.debounce_delay, self._trigger_crawl)
            self.timer.daemon = True
            self.timer.start()

    def _trigger_crawl(self):
        logger.info("Watchdog timer expired. Launching crawl cycle...")
        indexer.run_crawl_cycle()


class WatcherService:
    def __init__(self):
        self.observer = None
        self.running = False
        self.monitored_path = Path(settings.MONITORED_DIR)

    def start(self):
        if self.running:
            return
            
        if self.monitored_path != Path("Entire PC (All Drives)"):
            try:
                self.monitored_path.mkdir(parents=True, exist_ok=True)
            except Exception:
                pass
        
        # 1. Run initial crawl on startup to align status
        logger.info("Starting initial crawl cycle on system boot...")
        threading.Thread(target=indexer.run_crawl_cycle, daemon=True).start()

        # 2. Get key user folders to watch
        user_dirs = []
        if settings.MONITORED_DIR == "Entire PC (All Drives)":
            user_profile = os.environ.get("USERPROFILE")
            if user_profile:
                folders = ["Documents", "Desktop", "Downloads"]
                for f in folders:
                    p = Path(user_profile) / f
                    if p.exists():
                        user_dirs.append(p)
        else:
            # Add custom monitored dir if it exists
            if self.monitored_path.exists():
                user_dirs.append(self.monitored_path)

        # 3. Setup watchdog observer for folders
        self.observer = Observer()
        event_handler = FileWatcherHandler()
        
        for path in user_dirs:
            try:
                logger.info(f"Starting file system watcher on: {path}")
                self.observer.schedule(event_handler, path=str(path), recursive=True)
            except Exception as e:
                logger.error(f"Failed to schedule watcher for path {path}: {e}")
        
        try:
            self.observer.start()
            self.running = True
            
            # 4. Periodically run standard crawl to catch missed events (every 10 minutes)
            threading.Thread(target=self._periodic_crawl_loop, daemon=True).start()
        except Exception as e:
            logger.error(f"Failed to start filesystem observer: {e}")

    def stop(self):
        if self.observer:
            self.observer.stop()
            self.observer.join()
        self.running = False
        logger.info("Filesystem watcher stopped.")

    def _periodic_crawl_loop(self):
        while self.running:
            # Sleep 10 minutes (600s)
            time.sleep(600)
            if indexer.status == "idle":
                logger.info("Running standard periodic crawl check...")
                indexer.run_crawl_cycle()

watcher_service = WatcherService()
