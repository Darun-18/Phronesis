import os
from typing import List, Optional
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel
from app.pdf_processor import decode_and_chunk_pdf
from app.embeddings import index_chunks, retrieve_relevant_chunks
from app.rag import build_context_and_sources
from app.gemini import generate_with_gemini
from app.document_classifier import classify_document

app = FastAPI(title="Smart College Notebook AI Service", version="1.0.0")


def _verify_secret(x_ai_service_secret: Optional[str]):
    expected = os.getenv("AI_SERVICE_SHARED_SECRET", "dev-ai-shared-secret")
    if expected and x_ai_service_secret != expected:
        raise HTTPException(status_code=401, detail="Invalid AI service shared secret")


class BaseDocRequest(BaseModel):
    resource_id: int
    version: int = 1
    file_base64: Optional[str] = None


class AskRequest(BaseDocRequest):
    question: str
    history: List[dict] = []


class SummariseRequest(BaseDocRequest):
    mode: str = "short"


class QuizRequest(BaseDocRequest):
    question_type: str = "mcq"
    difficulty: str = "medium"
    count: int = 5


class FlashcardsRequest(BaseDocRequest):
    count: int = 8


def _ensure_indexed(req: BaseDocRequest):
    if req.file_base64:
        chunks = decode_and_chunk_pdf(req.resource_id, req.version, req.file_base64)
        index_chunks(req.resource_id, req.version, chunks)
        return chunks
    return retrieve_relevant_chunks(req.resource_id, req.version, "", top_k=12)


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "smart-college-notebook-ai",
        "gemini_configured": bool(os.getenv("GEMINI_API_KEY", "").strip()),
    }


@app.post("/ask")
def ask_pdf(
    req: AskRequest,
    x_ai_service_secret: Optional[str] = Header(default=None),
):
    _verify_secret(x_ai_service_secret)
    _ensure_indexed(req)
    relevant = retrieve_relevant_chunks(req.resource_id, req.version, req.question, top_k=5)
    if not relevant:
        raise HTTPException(status_code=422, detail="Could not extract readable text from PDF")

    context, sources = build_context_and_sources(relevant)
    history_text = "\n".join(
        f"{m.get('role', 'user')}: {m.get('content', '')}" for m in req.history[-4:]
    )
    prompt = (
        "You are an academic study assistant. Answer the student's question strictly using the provided PDF excerpts. "
        "Cite page numbers like [Page X]. If the answer is not in the excerpts, state that clearly.\n\n"
        f"Conversation history:\n{history_text}\n\n"
        f"Document excerpts:\n{context}\n\n"
        f"Question: {req.question}"
    )
    gen = generate_with_gemini(prompt, expect_json=False)
    return {"answer": gen["result"], "sources": sources, "usage": gen["usage"]}


@app.post("/summarise")
def summarise_pdf(
    req: SummariseRequest,
    x_ai_service_secret: Optional[str] = Header(default=None),
):
    _verify_secret(x_ai_service_secret)
    chunks = _ensure_indexed(req)[:12]
    context, _ = build_context_and_sources(chunks)
    prompt = (
        f"Create a {req.mode} academic summary of these document excerpts. "
        'Return JSON with keys: "summary" (string) and "key_concepts" (array of strings).\n\n'
        f"{context}"
    )
    gen = generate_with_gemini(prompt, expect_json=True)
    res = gen["result"] if isinstance(gen["result"], dict) else {"summary": str(gen["result"]), "key_concepts": []}
    return {
        "summary": res.get("summary", ""),
        "key_concepts": res.get("key_concepts", []),
        "usage": gen["usage"],
    }


@app.post("/generate-quiz")
def generate_quiz(
    req: QuizRequest,
    x_ai_service_secret: Optional[str] = Header(default=None),
):
    _verify_secret(x_ai_service_secret)
    chunks = _ensure_indexed(req)[:12]
    context, _ = build_context_and_sources(chunks)
    prompt = (
        f"Generate {req.count} {req.difficulty} difficulty {req.question_type} exam questions from this material. "
        'Return JSON with key "questions": array of objects {question, options (if mcq), answer, explanation}.\n\n'
        f"{context}"
    )
    gen = generate_with_gemini(prompt, expect_json=True)
    res = gen["result"] if isinstance(gen["result"], dict) else {"questions": []}
    return {"questions": res.get("questions", []), "usage": gen["usage"]}


@app.post("/generate-flashcards")
def generate_flashcards(
    req: FlashcardsRequest,
    x_ai_service_secret: Optional[str] = Header(default=None),
):
    _verify_secret(x_ai_service_secret)
    chunks = _ensure_indexed(req)[:12]
    context, _ = build_context_and_sources(chunks)
    prompt = (
        f"Generate {req.count} concise revision flashcards from this material. "
        'Return JSON with key "flashcards": array of objects {question, answer}.\n\n'
        f"{context}"
    )
    gen = generate_with_gemini(prompt, expect_json=True)
    res = gen["result"] if isinstance(gen["result"], dict) else {"flashcards": []}
    return {"flashcards": res.get("flashcards", []), "usage": gen["usage"]}


@app.post("/analyse-pyp")
def analyse_pyp(
    req: BaseDocRequest,
    x_ai_service_secret: Optional[str] = Header(default=None),
):
    _verify_secret(x_ai_service_secret)
    chunks = _ensure_indexed(req)[:16]
    context, _ = build_context_and_sources(chunks)
    doc_type = classify_document(context)
    prompt = (
        "Analyse this previous-year exam paper or question bank. Identify repeated topics, topic frequency, "
        "unit-wise distribution, and historical question patterns. Do NOT claim to predict future exam questions with certainty. "
        'Return JSON with keys: "document_type", "repeated_topics" (array), "unit_distribution" (array of {unit, count}), "patterns_summary" (string).\n\n'
        f"{context}"
    )
    gen = generate_with_gemini(prompt, expect_json=True)
    analysis = (
        gen["result"]
        if isinstance(gen["result"], dict)
        else {"document_type": doc_type, "patterns_summary": str(gen["result"])}
    )
    analysis.setdefault("document_type", doc_type)
    return {"analysis": analysis, "usage": gen["usage"]}
