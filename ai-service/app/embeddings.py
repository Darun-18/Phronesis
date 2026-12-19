
import logging
import os
import re
import uuid
from typing import Dict, List

from app.pdf_processor import PageChunk


logger = logging.getLogger(__name__)

_MEMORY_INDEX: Dict[str, List[PageChunk]] = {}
_EMBEDDER = None
_QDRANT_CLIENT = None

COLLECTION_NAME = "phronesis_documents"


def _index_key(resource_id: int, version: int) -> str:
    return f"{resource_id}:v{version}"


# --------------------------------------------------
# EMBEDDING MODEL
# --------------------------------------------------

def _get_embedder():
    global _EMBEDDER

    if _EMBEDDER is not None:
        return _EMBEDDER

    try:
        from sentence_transformers import SentenceTransformer

        model_name = os.getenv(
            "EMBEDDING_MODEL",
            "all-MiniLM-L6-v2",
        )

        _EMBEDDER = SentenceTransformer(model_name)
        return _EMBEDDER

    except Exception:
        logger.exception("Failed to load embedding model")
        return None


# --------------------------------------------------
# QDRANT CONNECTION
# --------------------------------------------------

def _get_qdrant():
    global _QDRANT_CLIENT

    if _QDRANT_CLIENT is not None:
        return _QDRANT_CLIENT

    qdrant_url = os.getenv("QDRANT_URL", "").strip()

    if not qdrant_url:
        return None

    try:
        from qdrant_client import QdrantClient

        _QDRANT_CLIENT = QdrantClient(
            url=qdrant_url,
            api_key=os.getenv("QDRANT_API_KEY") or None,
            timeout=10.0,
        )

        return _QDRANT_CLIENT

    except Exception:
        logger.exception("Failed to connect to Qdrant")
        return None


# --------------------------------------------------
# COLLECTION MANAGEMENT
# --------------------------------------------------

def _ensure_collection(client, vector_size: int):
    from qdrant_client.models import Distance, VectorParams

    if not client.collection_exists(COLLECTION_NAME):
        client.create_collection(
            collection_name=COLLECTION_NAME,
            vectors_config=VectorParams(
                size=vector_size,
                distance=Distance.COSINE,
            ),
        )
        return

    info = client.get_collection(COLLECTION_NAME)
    existing_size = info.config.params.vectors.size

    if existing_size != vector_size:
        raise RuntimeError(
            f"Qdrant collection vector size is {existing_size}; "
            f"the configured embedding model produces {vector_size}. "
            "Use a new collection name or recreate the collection."
        )


# --------------------------------------------------
# POINT ID GENERATION
# --------------------------------------------------

def _point_id(
    resource_id: int,
    version: int,
    chunk_index: int,
) -> str:
    value = f"{resource_id}:{version}:{chunk_index}"

    return str(
        uuid.uuid5(
            uuid.NAMESPACE_URL,
            value,
        )
    )


# --------------------------------------------------
# DOCUMENT INDEXING
# --------------------------------------------------

def index_chunks(
    resource_id: int,
    version: int,
    chunks: List[PageChunk],
    require_persistent: bool = False,
) -> int:

    if not chunks:
        if require_persistent:
            raise RuntimeError("No document chunks were provided")

        _MEMORY_INDEX[_index_key(resource_id, version)] = []
        return 0

    embedder = _get_embedder()
    client = _get_qdrant()

    # Persistent indexing is mandatory for background PDF indexing.
    if require_persistent and (embedder is None or client is None):
        raise RuntimeError(
            "Persistent indexing requires both an embedding model "
            "and a configured Qdrant connection."
        )

    # Local memory fallback is allowed only for non-persistent indexing.
    if embedder is None or client is None:
        if require_persistent:
            raise RuntimeError(
                "Embedding model or Qdrant connection is unavailable."
            )

        _MEMORY_INDEX[_index_key(resource_id, version)] = chunks

        logger.warning(
            "Using in-memory document indexing for resource %s version %s",
            resource_id,
            version,
        )

        return len(chunks)

    try:
        from qdrant_client.models import (
            FieldCondition,
            Filter,
            MatchValue,
            PointStruct,
        )

        # Generate embeddings.
        vectors = embedder.encode(
            [chunk.text for chunk in chunks],
            normalize_embeddings=True,
        ).tolist()

        if len(vectors) != len(chunks):
            raise RuntimeError(
                "Embedding count does not match document chunk count."
            )

        if not vectors or not vectors[0]:
            raise RuntimeError("Embedding model returned empty vectors.")

        vector_size = len(vectors[0])

        if any(len(vector) != vector_size for vector in vectors):
            raise RuntimeError(
                "Embedding vectors have inconsistent dimensions."
            )

        # Ensure the Qdrant collection exists.
        _ensure_collection(
            client,
            vector_size,
        )

        # Remove existing points for this exact document version.
        document_filter = Filter(
            must=[
                FieldCondition(
                    key="resource_id",
                    match=MatchValue(value=resource_id),
                ),
                FieldCondition(
                    key="version",
                    match=MatchValue(value=version),
                ),
            ]
        )

        client.delete(
            collection_name=COLLECTION_NAME,
            points_selector=document_filter,
            wait=True,
        )

        # Prepare Qdrant points.
        points = []

        for chunk, vector in zip(chunks, vectors):
            points.append(
                PointStruct(
                    id=_point_id(
                        resource_id,
                        version,
                        chunk.chunk_index,
                    ),
                    vector=vector,
                    payload={
                        "resource_id": resource_id,
                        "version": version,
                        "page_number": chunk.page_number,
                        "chunk_index": chunk.chunk_index,
                        "text": chunk.text,
                    },
                )
            )

        # Save points permanently in Qdrant.
        client.upsert(
            collection_name=COLLECTION_NAME,
            points=points,
            wait=True,
        )

        # Verify that the indexed points were stored.
        count_result = client.count(
            collection_name=COLLECTION_NAME,
            count_filter=document_filter,
            exact=True,
        )

        if count_result.count != len(chunks):
            raise RuntimeError(
                f"Qdrant stored {count_result.count} points, "
                f"but {len(chunks)} were expected."
            )

        # Keep memory copy only after persistent indexing succeeds.
        _MEMORY_INDEX[_index_key(resource_id, version)] = chunks

        logger.info(
            "Indexed %s chunks for resource %s version %s in Qdrant",
            len(chunks),
            resource_id,
            version,
        )

        return len(chunks)

    except Exception as exc:
        logger.exception(
            "Qdrant indexing failed for resource %s version %s",
            resource_id,
            version,
        )

        if require_persistent:
            raise RuntimeError(
                "Persistent Qdrant indexing failed."
            ) from exc

        # Memory fallback is permitted for non-persistent requests.
        _MEMORY_INDEX[_index_key(resource_id, version)] = chunks

        return len(chunks)


# --------------------------------------------------
# IN-MEMORY SEARCH FALLBACK
# --------------------------------------------------

def _memory_search(
    resource_id: int,
    version: int,
    query: str,
    top_k: int,
) -> List[PageChunk]:

    key = _index_key(resource_id, version)
    chunks = _MEMORY_INDEX.get(key, [])

    if not chunks:
        return []

    if not query.strip():
        return chunks[:top_k]

    query_tokens = set(
        re.findall(r"[a-z0-9]+", query.lower())
    )

    scored = []

    for chunk in chunks:
        chunk_tokens = set(
            re.findall(r"[a-z0-9]+", chunk.text.lower())
        )

        overlap = len(query_tokens & chunk_tokens)

        scored.append(
            (overlap, -chunk.page_number, chunk)
        )

    scored.sort(
        key=lambda item: (item[0], item[1]),
        reverse=True,
    )

    return [
        item[2]
        for item in scored[:top_k]
        if item[0] > 0
    ]


# --------------------------------------------------
# RETRIEVE RELEVANT DOCUMENT CHUNKS
# --------------------------------------------------

def retrieve_relevant_chunks(
    resource_id: int,
    version: int,
    query: str,
    top_k: int = 5,
) -> List[PageChunk]:

    client = _get_qdrant()
    embedder = _get_embedder()

    if client is not None and embedder is not None:
        try:
            from qdrant_client.models import (
                FieldCondition,
                Filter,
                MatchValue,
            )

            document_filter = Filter(
                must=[
                    FieldCondition(
                        key="resource_id",
                        match=MatchValue(value=resource_id),
                    ),
                    FieldCondition(
                        key="version",
                        match=MatchValue(value=version),
                    ),
                ]
            )

            if query.strip():
                vector = embedder.encode(
                    query,
                    normalize_embeddings=True,
                ).tolist()

                response = client.query_points(
                    collection_name=COLLECTION_NAME,
                    query=vector,
                    query_filter=document_filter,
                    limit=top_k,
                    with_payload=True,
                )

                points = response.points

            else:
                points, _ = client.scroll(
                    collection_name=COLLECTION_NAME,
                    scroll_filter=document_filter,
                    limit=top_k,
                    with_payload=True,
                )

            results = []

            for point in points:
                payload = point.payload or {}

                if not all(
                    key in payload
                    for key in (
                        "page_number",
                        "chunk_index",
                        "text",
                    )
                ):
                    continue

                results.append(
                    PageChunk(
                        resource_id=resource_id,
                        version=version,
                        page_number=int(payload["page_number"]),
                        chunk_index=int(payload["chunk_index"]),
                        text=str(payload["text"]),
                    )
                )

            if results:
                return results

        except Exception:
            logger.exception(
                "Qdrant retrieval failed for resource %s version %s",
                resource_id,
                version,
            )

    # Fallback for locally indexed documents.
    return _memory_search(
        resource_id,
        version,
        query,
        top_k,
    )
