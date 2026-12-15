from typing import Dict, List
from app.pdf_processor import PageChunk


def build_context_and_sources(chunks: List[PageChunk]) -> tuple[str, List[Dict]]:
    context_parts = []
    sources = []
    seen_pages = set()
    for c in chunks:
        context_parts.append(f"[Page {c.page_number}] {c.text}")
        if c.page_number not in seen_pages:
            seen_pages.add(c.page_number)
            sources.append(
                {
                    "page": c.page_number,
                    "excerpt": c.text[:180] + ("..." if len(c.text) > 180 else ""),
                }
            )
    return "\n\n".join(context_parts), sources
