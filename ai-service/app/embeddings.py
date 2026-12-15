import os
import re
from typing import Dict, List
from app.pdf_processor import PageChunk

# In-memory fallback index when Qdrant/SentenceTransformers are unavailable in local dev
_MEMORY_INDEX: Dict[str, List[PageChunk]] = {}
_EMBEDDER = None


def _get_embedder():
    global _EMBEDDER
    if _EMBEDDER is not None:
        return _EMBEDDER
    try:
        from sentence_transformers import SentenceTransformer

        model_name = os.getenv("EMBEDDING_MODEL", "all-MiniLM-L6-v2")
        _EMBEDDER = SentenceTransformer(model_name)
        return _EMBEDDER
    except Exception:
        return None


def _index_key(resource_id: int, version: int) -> str:
    return f"{resource_id}:v{version}"


def index_chunks(resource_id: int, version: int, chunks: List[PageChunk]) -> int:
    key = _index_key(resource_id, version)
    _MEMORY_INDEX[key] = chunks

    qdrant_url = os.getenv("QDRANT_URL", "").strip()
    embedder = _get_embedder()
    if qdrant_url and embedder and chunks:
        try:
            from qdrant_client import QdrantClient
            from qdrant_client.models import Distance, PointStruct, VectorParams

            client = QdrantClient(
                url=qdrant_url,
                api_key=os.getenv("QDRANT_API_KEY") or None,
                timeout=5.0,
            )
            collection = "scn_documents"
            vectors = embedder.encode([c.text for c in chunks]).tolist()
            if not client.collection_exists(collection):
                client.create_collection(
                    collection_name=collection,
                    vectors_config=VectorParams(size=len(vectors[0]), distance=Distance.COSINE),
                )
            points = [
                PointStruct(
                    id=abs(hash(f"{key}:{c.chunk_index}")) % (2**63 - 1),
                    vector=vec,
                    payload={
                        "resource_id": resource_id,
                        "version": version,
                        "page_number": c.page_number,
                        "chunk_index": c.chunk_index,
                        "text": c.text,
                    },
                )
                for c, vec in zip(chunks, vectors)
            ]
            client.upsert(collection_name=collection, points=points)
        except Exception:
            # Keep local memory index working if Qdrant server isn't running yet
            pass

    return len(chunks)


def retrieve_relevant_chunks(
    resource_id: int, version: int, query: str, top_k: int = 5
) -> List[PageChunk]:
    key = _index_key(resource_id, version)
    chunks = _MEMORY_INDEX.get(key, [])
    if not chunks:
        return []

    q_tokens = set(re.findall(r"[a-z0-9]+", query.lower()))
    if not q_tokens:
        return chunks[:top_k]

    scored = []
    for c in chunks:
        c_tokens = set(re.findall(r"[a-z0-9]+", c.text.lower()))
        overlap = len(q_tokens & c_tokens)
        scored.append((overlap, -c.page_number, c))

    scored.sort(key=lambda item: (item[0], item[1]), reverse=True)
    return [item[2] for item in scored[:top_k]]
