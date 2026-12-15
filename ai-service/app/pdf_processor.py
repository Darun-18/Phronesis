import base64
import io
from dataclasses import dataclass
from typing import List


@dataclass
class PageChunk:
    resource_id: int
    version: int
    page_number: int
    chunk_index: int
    text: str


def extract_pages_from_pdf_bytes(pdf_bytes: bytes) -> List[tuple[int, str]]:
    """Extract text per page using PyMuPDF (fitz), preserving 1-based page numbers."""
    try:
        import fitz  # PyMuPDF
    except ImportError as exc:
        raise RuntimeError("PyMuPDF (pymupdf) is required to parse PDFs") from exc

    pages: List[tuple[int, str]] = []
    with fitz.open(stream=io.BytesIO(pdf_bytes), filetype="pdf") as doc:
        for idx, page in enumerate(doc, start=1):
            text = page.get_text("text").strip()
            if not text:
                text = _try_ocr_page(page)
            if text:
                pages.append((idx, text))
    return pages


def _try_ocr_page(page) -> str:
    """Optional PaddleOCR fallback for scanned PDF pages when installed."""
    try:
        from paddleocr import PaddleOCR  # type: ignore
        import numpy as np
        from PIL import Image

        pix = page.get_pixmap(dpi=150)
        img = Image.open(io.BytesIO(pix.tobytes("png")))
        ocr = PaddleOCR(use_angle_cls=True, lang="en", show_log=False)
        result = ocr.ocr(np.array(img), cls=True)
        lines = []
        for block in result or []:
            for line in block or []:
                if line and len(line) >= 2:
                    lines.append(line[1][0])
        return "\n".join(lines).strip()
    except Exception:
        return ""


def chunk_pages(
    resource_id: int,
    version: int,
    pages: List[tuple[int, str]],
    chunk_size: int = 900,
    overlap: int = 150,
) -> List[PageChunk]:
    """Split extracted page text into overlapping chunks while preserving page numbers."""
    chunks: List[PageChunk] = []
    chunk_idx = 0
    for page_num, text in pages:
        cleaned = " ".join(text.split())
        if not cleaned:
            continue
        start = 0
        while start < len(cleaned):
            end = min(len(cleaned), start + chunk_size)
            piece = cleaned[start:end].strip()
            if piece:
                chunks.append(
                    PageChunk(
                        resource_id=resource_id,
                        version=version,
                        page_number=page_num,
                        chunk_index=chunk_idx,
                        text=piece,
                    )
                )
                chunk_idx += 1
            if end >= len(cleaned):
                break
            start = max(0, end - overlap)
    return chunks


def decode_and_chunk_pdf(resource_id: int, version: int, file_base64: str) -> List[PageChunk]:
    pdf_bytes = base64.b64decode(file_base64)
    pages = extract_pages_from_pdf_bytes(pdf_bytes)
    return chunk_pages(resource_id=resource_id, version=version, pages=pages)
