import uvicorn

if __name__ == "__main__":
    # Host on 0.0.0.0 for containerized/external routing compatibility
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=False)
