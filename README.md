# AI Semantic File Search Engine

A production-grade, local, 100% offline AI-powered semantic search engine for files on your hard drive. Find files by conceptual meaning, synonyms, and natural language statements instead of exact filenames.

## Core Features
- **Semantic + Lexical Search**: Combines Dense Vector ANN search (FAISS + SentenceTransformers) with Sparse BM25 Search (rank_bm25).
- **RRF & Re-ranking**: Merges dense and lexical rankings using Reciprocal Rank Fusion (RRF) and re-ranks candidate passages with a Cross-Encoder (`ms-marco-MiniLM-L-6-v2`).
- **WordNet Query Expansion**: Broadens user search queries automatically using NLTK WordNet synonyms.
- **Unified Document Extraction**: Supports PDF, Word, Excel, PowerPoint, JSON, CSV, Text, Markdown, and Images (OCR via Tesseract).
- **Incremental Indexing**: Uses SHA256 hashing to scan for added, modified, or deleted files. Unchanged files are skipped to conserve CPU.
- **Desktop Companion Options**: Directly open files or show them in Windows Explorer/Finder from the search results page.
- **Dashboard Metrics**: Monitors vector count, storage sizes, indexing speeds, and index states.

---

## Quick Start (Docker Compose)

The easiest way to run the entire system offline is using Docker Compose. Models and databases are pre-packaged.

1. **Install Docker** and **Docker Compose** on your system.
2. Clone/move this project to your directory.
3. Open a terminal in the root folder and run:
   ```bash
   docker-compose up --build
   ```
4. Access the search interface at: [http://localhost:3000](http://localhost:3000)
5. Access the backend API documentation at: [http://localhost:8000/docs](http://localhost:8000/docs)

*Note: Files to be indexed should be placed inside the `./monitored_files` directory in the root of the project. You can change this path in `docker-compose.yml` to point to any host directory.*

---

## Local Development & Manual Setup

To run the application natively on your host machine (especially for Windows):

### 1. Prerequisites
- **Python 3.12**
- **Node.js 20+**
- **Tesseract OCR** (for image text extraction):
  - Download and install Tesseract for Windows.
  - Set the path in a `.env` file in the backend folder:
    `TESSERACT_CMD=C:\Program Files\Tesseract-OCR\tesseract.exe`

### 2. Backend Setup
1. Create a virtual environment and activate it:
   ```bash
   cd backend
   python -m venv venv
   # On Windows:
   .\venv\Scripts\activate
   # On macOS/Linux:
   source venv/bin/activate
   ```
2. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Start the backend:
   ```bash
   python run.py
   ```
   *The server will run on [http://localhost:8000](http://localhost:8000). A default `monitored_files` folder is created in the backend root to start scanning.*

### 3. Frontend Setup
1. Open a new terminal in the `frontend` directory:
   ```bash
   cd frontend
   npm install --legacy-peer-deps
   ```
2. Start the development server:
   ```bash
   npm run dev
   ```
3. Open your browser and go to [http://localhost:3000](http://localhost:3000).

---

## Folder Structure

```
d:\Scrap\semantic/
├── backend/
│   ├── app/
│   │   ├── api/          # FastAPI Routes (Search, Config, Stats, Files)
│   │   ├── search/       # Embedder, BM25, FAISS, Query Expansion, Reranker
│   │   ├── services/     # Extractor (PyMuPDF/OCR), Chunker, Indexer, Watcher
│   │   ├── config.py     # Configurations
│   │   ├── database.py   # SQLAlchemy Engine Setup
│   │   └── models.py     # Chunks and Files Database schemas
│   ├── requirements.txt
│   └── run.py            # Uvicorn entrypoint launcher
├── frontend/
│   ├── app/              # Next.js Pages and layouts
│   ├── components/       # UI Components (SearchBar, ResultsList, Preview, Dashboard)
│   ├── hooks/            # React Query hooks
│   └── store/            # Zustand stores
├── docker-compose.yml
├── README.md
└── tests/                # Pytest unit and integration test scripts
```

---

## Testing

To run the unit and integration tests for the search engine:
1. Ensure the backend virtual environment is active.
2. Run pytest in the root directory:
   ```bash
   pytest
   ```
