from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from main import app as api

dist = Path(__file__).resolve().parents[1] / "frontend" / "dist"
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.mount("/api", api)
app.mount("/assets", StaticFiles(directory=dist / "assets"), name="assets")


@app.get("/favicon.svg")
def favicon():
    return FileResponse(dist / "favicon.svg")


@app.get("/{route:path}")
def frontend(route: str):
    return FileResponse(dist / "index.html", headers={"Cache-Control": "no-cache"})
