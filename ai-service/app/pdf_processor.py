
import base64
import binascii
import io
from dataclasses import dataclass
from typing import List, Tuple


MAX_PDF_SIZE = 50 * 1024 * 1024


@dataclass
class PageChunk:
    resource_id: int
    version: int
    page_number: int
    chunk_index: int
    text: str


def extract_pages_from_pdf_bytes(
    pdf_bytes: bytes,
) -> List[Tuple[int, str]]:
    try:
        import fitz
    except ImportError as exc:
        raise RuntimeError(
            "PyMuPDF is required to process PDFs"
        ) from exc

    if not pdf_bytes or len(pdf_bytes) > MAX_PDF_SIZE:
        raise ValueError("PDF is empty or exceeds the 50 MB limit")

    if not pdf_bytes.startswith(b"%PDF-"):
        raise ValueError("Uploaded file is not a valid PDF")

    pages = []

    try:
        with fitz.open(
            stream=pdf_bytes,
            filetype="pdf",
        ) as doc:
            if doc.is_encrypted:
                raise ValueError("Password-protected PDFs are not supported")

            ocr = None

            for page_number, page in enumerate(doc, start=1):
                text = page.get_text("text").strip()

                if not text:
                    if ocr is None:
                        ocr = _get_ocr_engine()

                    if ocr:
                        text = _try_ocr_page(page, ocr)

                if text:
                    pages.append((page_number, text))

    except ValueError:
        raise
    except Exception as exc:
        raise ValueError("Unable to read this PDF") from exc

    return pages


def _get_ocr_engine():
    try:
        from paddleocr import PaddleOCR

        return PaddleOCR(
            use_angle_cls=True,
            lang="en",
        )
    except Exception:
        return None


def _try_ocr_page(page, ocr) -> str:
    try:
        import numpy as np
        from PIL import Image

        pix = page.get_pixmap(
            dpi=150,
            alpha=False,
        )

        image = Image.open(
            io.BytesIO(pix.tobytes("png"))
        )

        result = ocr.ocr(
            np.array(image),
            cls=True,
        )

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
    pages: List[Tuple[int, str]],
    chunk_size: int = 900,
    overlap: int = 150,
) -> List[PageChunk]:
    if chunk_size <= 0 or overlap < 0 or overlap >= chunk_size:
        raise ValueError("Invalid chunk size or overlap")

    chunks = []
    chunk_index = 0

    for page_number, text in pages:
        cleaned = " ".join(text.split())

        if not cleaned:
            continue

        start = 0

        while start < len(cleaned):
            end = min(
                len(cleaned),
                start + chunk_size,
            )

            piece = cleaned[start:end].strip()

            if piece:
                chunks.append(
                    PageChunk(
                        resource_id=resource_id,
                        version=version,
                        page_number=page_number,
                        chunk_index=chunk_index,
                        text=piece,
                    )
                )

                chunk_index += 1

            if end >= len(cleaned):
                break

            start = end - overlap

    return chunks


def decode_and_chunk_pdf(
    resource_id: int,
    version: int,
    file_base64: str,
) -> List[PageChunk]:
    try:
        pdf_bytes = base64.b64decode(
            file_base64,
            validate=True,
        )
    except (binascii.Error, ValueError) as exc:
        raise ValueError("Invalid base64 PDF data") from exc

    pages = extract_pages_from_pdf_bytes(pdf_bytes)

    return chunk_pages(
        resource_id=resource_id,
        version=version,
        pages=pages,
    )
