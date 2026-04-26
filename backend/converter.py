import base64
import os
from pathlib import Path
from typing import Callable

import fitz  # PyMuPDF
from openai import OpenAI

VLLM_HOST = os.getenv("VLLM_HOST", "localhost")
VLLM_PORT = os.getenv("VLLM_PORT", "8000")
MODEL_NAME = os.getenv("MODEL_NAME", "model")

PROMPT = (
    "Read the document image carefully. Extract all content including text, "
    "tables, formulas, and layout structure. Output in Markdown format, "
    "preserving the document structure as accurately as possible."
)


def _image_to_b64(img_bytes: bytes) -> str:
    return base64.b64encode(img_bytes).decode("utf-8")


def _extract_page_images(page: fitz.Page, assets_dir: Path, page_num: int) -> list[str]:
    """
    Estrae le immagini embedded nella pagina e le salva in assets/.
    Restituisce una lista di path relativi da inserire nel markdown.
    """
    refs = []
    img_list = page.get_images(full=True)

    for img_index, img_info in enumerate(img_list):
        xref = img_info[0]
        try:
            base_image = page.parent.extract_image(xref)
        except Exception:
            continue

        ext = base_image.get("ext", "png")
        img_bytes = base_image.get("image")
        if not img_bytes:
            continue

        # Salta immagini troppo piccole (icone, decorazioni)
        if len(img_bytes) < 2048:
            continue

        filename = f"page-{page_num + 1}-img-{img_index + 1}.{ext}"
        img_path = assets_dir / filename
        img_path.write_bytes(img_bytes)

        refs.append(f"assets/{filename}")

    return refs


def convert_pdf_to_markdown(
    pdf_path: Path,
    output_dir: Path,
    on_progress: Callable[[int, int], None] | None = None,
) -> Path:
    client = OpenAI(
        base_url=f"http://{VLLM_HOST}:{VLLM_PORT}/v1",
        api_key="not-needed",
    )

    assets_dir = output_dir / "assets"
    assets_dir.mkdir(parents=True, exist_ok=True)

    doc = fitz.open(str(pdf_path))
    total = len(doc)
    pages_md: list[str] = []

    for page_num in range(total):
        page = doc[page_num]

        # 1. Render pagina → modello OCR
        mat = fitz.Matrix(150 / 72, 150 / 72)
        pix = page.get_pixmap(matrix=mat)
        img_bytes = pix.tobytes("png")
        b64 = _image_to_b64(img_bytes)

        response = client.chat.completions.create(
            model=MODEL_NAME,
            messages=[
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "image_url",
                            "image_url": {"url": f"data:image/png;base64,{b64}"},
                        },
                        {"type": "text", "text": PROMPT},
                    ],
                }
            ],
            temperature=0.1,
            max_tokens=4096,
        )

        page_md = response.choices[0].message.content or ""

        # 2. Estrai immagini embedded e aggiungi riferimenti in fondo alla pagina
        img_refs = _extract_page_images(page, assets_dir, page_num)
        if img_refs:
            img_block = "\n\n".join(
                f"![{Path(ref).stem}]({ref})" for ref in img_refs
            )
            page_md = f"{page_md}\n\n{img_block}"

        pages_md.append(f"<!-- page {page_num + 1} -->\n{page_md}")

        if on_progress:
            on_progress(page_num + 1, total)

    doc.close()

    md_content = "\n\n---\n\n".join(pages_md)
    md_path = output_dir / (pdf_path.stem + ".md")
    md_path.write_text(md_content, encoding="utf-8")

    return md_path
