
from typing import Dict, List

from app.pdf_processor import PageChunk


def build_context_and_sources(
    chunks: List[PageChunk],
) -> tuple[str, List[Dict]]:
    context_parts = []
    sources = []
    seen_pages = set()

    for chunk in chunks:
        context_parts.append(
            f"[Page {chunk.page_number}] {chunk.text}"
        )

        if chunk.page_number not in seen_pages:
            seen_pages.add(chunk.page_number)

            sources.append({
                "page": chunk.page_number,
                "excerpt": (
                    chunk.text[:180]
                    + ("..." if len(chunk.text) > 180 else "")
                ),
            })

    return "\n\n".join(context_parts), sources
