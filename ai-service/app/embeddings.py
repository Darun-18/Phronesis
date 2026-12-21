
import logging
import os
import re
import uuid
from typing import Dict, List

from app.pdf_processor import PageChunk

logger = logging.getLogger(__name__)

_MEMORY_INDEX: Dict[str, List[PageChunk]] = {}
_EMBEDDER = None
_MILVUS_CLIENT = None

COLLECTION_NAME = "phronesis_documents"


def _index_key(resource_id: int, version: int) -> str:
    return f"{resource_id}:v{version}"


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


def _get_milvus():
    global _MILVUS_CLIENT

    if _MILVUS_CLIENT is not None:
        return _MILVUS_CLIENT

    uri = os.getenv("ZILLIZ_URI", "").strip()
    token = os.getenv("ZILLIZ_TOKEN", "").strip()

    if not uri or not token:
        logger.error("ZILLIZ_URI or ZILLIZ_TOKEN is missing.")
        return None

    try:
        from pymilvus import MilvusClient

        _MILVUS_CLIENT = MilvusClient(
            uri=uri,
            token=token,
            timeout=30,
        )

        logger.info("Connected to Zilliz Cloud successfully.")
        return _MILVUS_CLIENT

    except Exception as exc:
        print("ZILLIZ CONNECTION ERROR:", repr(exc))
        logger.exception("Failed to connect to Zilliz Cloud.")
        return None

def _ensure_collection(client, vector_size: int):
    from pymilvus import DataType

    if client.has_collection(COLLECTION_NAME):
        description = client.describe_collection(COLLECTION_NAME)

        fields = {
            field["name"]: field
            for field in description.get("fields", [])
        }

        vector_field = fields.get("vector")

        if not vector_field:
            raise RuntimeError(
                "Existing Milvus collection has no vector field."
            )

        params = vector_field.get("params", {})
        existing_size = params.get("dim")

        if existing_size is not None and int(existing_size) != vector_size:
            raise RuntimeError(
                f"Collection vector dimension is {existing_size}; "
                f"the embedding model produces {vector_size}. "
                "Use a new collection or recreate the collection."
            )

        return

    schema = client.create_schema(
        auto_id=False,
        enable_dynamic_field=False,
    )

    schema.add_field(
        field_name="id",
        datatype=DataType.INT64,
        is_primary=True,
    )

    schema.add_field(
        field_name="vector",
        datatype=DataType.FLOAT_VECTOR,
        dim=vector_size,
    )

    schema.add_field(
        field_name="resource_id",
        datatype=DataType.INT64,
    )

    schema.add_field(
        field_name="version",
        datatype=DataType.INT64,
    )

    schema.add_field(
        field_name="page_number",
        datatype=DataType.INT64,
    )

    schema.add_field(
        field_name="chunk_index",
        datatype=DataType.INT64,
    )

    schema.add_field(
        field_name="text",
        datatype=DataType.VARCHAR,
        max_length=65535,
    )

    index_params = client.prepare_index_params()

    index_params.add_index(
        field_name="vector",
        index_type="AUTOINDEX",
        metric_type="COSINE",
    )

    client.create_collection(
        collection_name=COLLECTION_NAME,
        schema=schema,
        index_params=index_params,
        consistency_level="Strong",
    )

    logger.info(
        "Created Milvus collection %s with dimension %s",
        COLLECTION_NAME,
        vector_size,
    )


def _point_id(
    resource_id: int,
    version: int,
    chunk_index: int,
) -> int:
    value = f"{resource_id}:{version}:{chunk_index}"

    generated = uuid.uuid5(
        uuid.NAMESPACE_URL,
        value,
    )

    return generated.int & ((1 << 63) - 1)


def _document_filter(resource_id: int, version: int) -> str:
    return (
        f"resource_id == {int(resource_id)} "
        f"and version == {int(version)}"
    )


def index_chunks(
    resource_id: int,
    version: int,
    chunks: List[PageChunk],
    require_persistent: bool = False,
) -> int:

    if not chunks:
        if require_persistent:
            raise RuntimeError("No document chunks were provided.")

        _MEMORY_INDEX[_index_key(resource_id, version)] = []
        return 0

    embedder = _get_embedder()
    client = _get_milvus()

    if require_persistent and (embedder is None or client is None):
        raise RuntimeError(
            "Persistent indexing requires the embedding model "
            "and a configured Zilliz Cloud connection."
        )

    if embedder is None or client is None:
        if require_persistent:
            raise RuntimeError(
                "Embedding model or Zilliz Cloud connection is unavailable."
            )

        _MEMORY_INDEX[_index_key(resource_id, version)] = chunks

        logger.warning(
            "Using in-memory indexing for resource %s version %s",
            resource_id,
            version,
        )

        return len(chunks)

    try:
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

        _ensure_collection(client, vector_size)

        expression = _document_filter(resource_id, version)

        # Remove previous indexing for this exact document version.
        client.delete(
            collection_name=COLLECTION_NAME,
            filter=expression,
        )

        records = []

        for chunk, vector in zip(chunks, vectors):
            records.append({
                "id": _point_id(
                    resource_id,
                    version,
                    chunk.chunk_index,
                ),
                "vector": vector,
                "resource_id": int(resource_id),
                "version": int(version),
                "page_number": int(chunk.page_number),
                "chunk_index": int(chunk.chunk_index),
                "text": chunk.text,
            })

        result = client.insert(
            collection_name=COLLECTION_NAME,
            data=records,
        )

        inserted_count = result.get("insert_count", 0)

        if inserted_count != len(chunks):
            raise RuntimeError(
                f"Zilliz inserted {inserted_count} records, "
                f"but {len(chunks)} were expected."
            )

        # Verify stored records.
        stored = client.query(
            collection_name=COLLECTION_NAME,
            filter=expression,
            output_fields=["id"],
            limit=len(chunks) + 1,
        )

        if len(stored) != len(chunks):
            raise RuntimeError(
                f"Zilliz stored {len(stored)} records, "
                f"but {len(chunks)} were expected."
            )

        _MEMORY_INDEX[_index_key(resource_id, version)] = chunks

        logger.info(
            "Indexed %s chunks for resource %s version %s in Zilliz",
            len(chunks),
            resource_id,
            version,
        )

        return len(chunks)

    except Exception as exc:
        logger.exception(
            "Zilliz indexing failed for resource %s version %s",
            resource_id,
            version,
        )

        if require_persistent:
            raise RuntimeError(
                "Persistent Zilliz indexing failed."
            ) from exc

        _MEMORY_INDEX[_index_key(resource_id, version)] = chunks
        return len(chunks)


def _memory_search(
    resource_id: int,
    version: int,
    query: str,
    top_k: int,
) -> List[PageChunk]:

    chunks = _MEMORY_INDEX.get(
        _index_key(resource_id, version),
        [],
    )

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


def retrieve_relevant_chunks(
    resource_id: int,
    version: int,
    query: str,
    top_k: int = 5,
) -> List[PageChunk]:

    client = _get_milvus()
    embedder = _get_embedder()

    if client is not None and embedder is not None:
        try:
            expression = _document_filter(
                resource_id,
                version,
            )

            if query.strip():
                vector = embedder.encode(
                    query,
                    normalize_embeddings=True,
                ).tolist()

                response = client.search(
                    collection_name=COLLECTION_NAME,
                    data=[vector],
                    filter=expression,
                    limit=top_k,
                    output_fields=[
                        "resource_id",
                        "version",
                        "page_number",
                        "chunk_index",
                        "text",
                    ],
                    search_params={
                        "metric_type": "COSINE",
                        "params": {},
                    },
                )

                rows = response[0] if response else []

            else:
                rows = client.query(
                    collection_name=COLLECTION_NAME,
                    filter=expression,
                    output_fields=[
                        "resource_id",
                        "version",
                        "page_number",
                        "chunk_index",
                        "text",
                    ],
                    limit=top_k,
                )

            results = []

            for row in rows:
                entity = row.get("entity", row)

                if not all(
                    key in entity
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
                        page_number=int(entity["page_number"]),
                        chunk_index=int(entity["chunk_index"]),
                        text=str(entity["text"]),
                    )
                )

            if results:
                return results

        except Exception:
            logger.exception(
                "Zilliz retrieval failed for resource %s version %s",
                resource_id,
                version,
            )

    return _memory_search(
        resource_id,
        version,
        query,
        top_k,
    )
