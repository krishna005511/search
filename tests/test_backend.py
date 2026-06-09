import os
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.main import app
from app.database import Base, get_db
from app.config import settings

# Setup isolated database for testing
TEST_DB_FILE = "./test_metadata_temp.db"
SQLALCHEMY_DATABASE_URL = f"sqlite:///{TEST_DB_FILE}"
engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

@pytest.fixture(scope="module", autouse=True)
def test_db():
    # Setup: Create tables
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    yield db
    # Teardown
    db.close()
    Base.metadata.drop_all(bind=engine)
    if os.path.exists(TEST_DB_FILE):
        try:
            # Check if WAL files exist and remove them
            os.remove(TEST_DB_FILE)
            if os.path.exists(f"{TEST_DB_FILE}-wal"):
                os.remove(f"{TEST_DB_FILE}-wal")
            if os.path.exists(f"{TEST_DB_FILE}-shm"):
                os.remove(f"{TEST_DB_FILE}-shm")
        except Exception:
            pass

@pytest.fixture(scope="module")
def client(test_db):
    def override_get_db():
        try:
            yield test_db
        finally:
            pass
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()

def test_read_root(client):
    """Verify that root endpoint is accessible and returns welcome status."""
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["status"] == "online"

def test_get_config(client):
    """Verify system config retrieval API."""
    response = client.get("/api/v1/config")
    assert response.status_code == 200
    data = response.json()
    assert "monitored_dir" in data
    assert "embedding_model" in data

def test_get_stats(client):
    """Verify stats dashboard values."""
    response = client.get("/api/v1/stats")
    assert response.status_code == 200
    data = response.json()
    assert "indexed_files_count" in data
    assert "vector_count" in data
