import asyncio
import io
import os
import shutil
import zipfile
from pathlib import Path

import aiofiles
import fitz
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse

from converter import convert_pdf_to_markdown
from jobs import JobStatus, store

JOBS_DIR = Path(os.getenv("JOBS_DIR", "/shared/jobs"))

app = FastAPI(title="nispa-ocr", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.post("/convert")
async def convert(file: UploadFile = File(...)):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(400, "Solo file PDF accettati")

    job = store.create(file.filename)
    job_dir = JOBS_DIR / job.id
    job_dir.mkdir(parents=True, exist_ok=True)

    pdf_path = job_dir / file.filename
    async with aiofiles.open(pdf_path, "wb") as f:
        await f.write(await file.read())

    doc = fitz.open(str(pdf_path))
    store.update(job.id, pages_total=len(doc))
    doc.close()

    asyncio.create_task(_run_conversion(job.id, pdf_path, job_dir))

    return {"job_id": job.id}


@app.get("/jobs/{job_id}")
async def job_status(job_id: str):
    job = store.get(job_id)
    if not job:
        raise HTTPException(404, "Job non trovato")
    return {
        "id": job.id,
        "filename": job.filename,
        "status": job.status,
        "pages_total": job.pages_total,
        "pages_done": job.pages_done,
        "error": job.error,
        "created_at": job.created_at,
        "updated_at": job.updated_at,
    }


@app.get("/jobs/{job_id}/result")
async def job_result(job_id: str):
    """
    Scarica il risultato:
      - .md direttamente se non ci sono immagini estratte
      - .zip con md + assets/ se ci sono immagini
    """
    job = store.get(job_id)
    if not job:
        raise HTTPException(404, "Job non trovato")
    if job.status != JobStatus.DONE:
        raise HTTPException(400, f"Job non completato: {job.status}")

    job_dir = JOBS_DIR / job_id
    stem = Path(job.filename).stem
    md_path = job_dir / f"{stem}.md"
    assets_dir = job_dir / "assets"

    if not md_path.exists():
        raise HTTPException(500, "File markdown non trovato")

    assets = sorted(assets_dir.iterdir()) if assets_dir.exists() else []

    if not assets:
        return FileResponse(
            path=str(md_path),
            media_type="text/markdown",
            filename=f"{stem}.md",
        )

    # Zip con md + immagini
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.write(md_path, arcname=f"{stem}/{stem}.md")
        for asset in assets:
            zf.write(asset, arcname=f"{stem}/assets/{asset.name}")
    buf.seek(0)

    return StreamingResponse(
        buf,
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="{stem}.zip"'},
    )


@app.delete("/jobs/{job_id}")
async def delete_job(job_id: str):
    job = store.get(job_id)
    if not job:
        raise HTTPException(404, "Job non trovato")

    job_dir = JOBS_DIR / job_id
    if job_dir.exists():
        shutil.rmtree(job_dir)

    store.delete(job_id)
    return {"deleted": job_id}


@app.get("/jobs/{job_id}/preview")
async def job_preview(job_id: str):
    job = store.get(job_id)
    if not job:
        raise HTTPException(404, "Job non trovato")
    if job.status != JobStatus.DONE:
        raise HTTPException(400, f"Job non completato: {job.status}")

    stem = Path(job.filename).stem
    md_path = JOBS_DIR / job_id / f"{stem}.md"
    if not md_path.exists():
        raise HTTPException(500, "File markdown non trovato")

    async with aiofiles.open(md_path, "r", encoding="utf-8") as f:
        content = await f.read()

    # Conta le immagini estratte
    assets_dir = JOBS_DIR / job_id / "assets"
    image_count = len(list(assets_dir.iterdir())) if assets_dir.exists() else 0

    return JSONResponse({"content": content, "image_count": image_count})


async def _run_conversion(job_id: str, pdf_path: Path, job_dir: Path):
    store.update(job_id, status=JobStatus.PROCESSING)

    loop = asyncio.get_event_loop()

    def on_progress(done: int, total: int):
        store.update(job_id, pages_done=done, pages_total=total)

    try:
        await loop.run_in_executor(
            None, convert_pdf_to_markdown, pdf_path, job_dir, on_progress
        )
        store.update(job_id, status=JobStatus.DONE)
    except Exception as e:
        store.update(job_id, status=JobStatus.ERROR, error=str(e)[:500])
