
import os
import unittest
from unittest.mock import patch

os.environ.setdefault(
    "AI_SERVICE_SHARED_SECRET",
    "dev-ai-shared-secret",
)

from fastapi.testclient import TestClient

from app.main import app
from app.pdf_processor import chunk_pages
from app.document_classifier import classify_document
from app.embeddings import (
    index_chunks,
    retrieve_relevant_chunks,
    _MEMORY_INDEX,
)


class AiServiceTests(unittest.TestCase):

    def setUp(self):
        self.client = TestClient(app)
        _MEMORY_INDEX.clear()

    def test_health_endpoint(self):
        response = self.client.get("/health")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "ok")
        self.assertEqual(
            response.json()["service"],
            "phronesis-ai",
        )

    def test_rejects_invalid_shared_secret(self):
        response = self.client.post(
            "/ask",
            json={
                "resource_id": 1,
                "question": "What is deadlock?",
            },
            headers={
                "X-AI-Service-Secret": "wrong-secret",
            },
        )

        self.assertEqual(response.status_code, 401)

    def test_rejects_missing_shared_secret_configuration(self):
        with patch.dict(os.environ, {
            "AI_SERVICE_SHARED_SECRET": "",
        }):
            response = self.client.post(
                "/ask",
                json={
                    "resource_id": 1,
                    "question": "What is deadlock?",
                },
            )

        self.assertEqual(response.status_code, 503)

    @patch("app.embeddings._get_qdrant", return_value=None)
    @patch("app.embeddings._get_embedder", return_value=None)
    def test_chunking_and_memory_retrieval(
        self,
        mock_embedder,
        mock_qdrant,
    ):
        pages = [
            (
                1,
                "Process scheduling allocates CPU time among ready processes.",
            ),
            (
                2,
                "Deadlock prevention breaks circular wait and other conditions.",
            ),
        ]

        chunks = chunk_pages(
            resource_id=99,
            version=1,
            pages=pages,
            chunk_size=200,
            overlap=20,
        )

        self.assertEqual(len(chunks), 2)
        self.assertEqual(chunks[1].page_number, 2)

        index_chunks(99, 1, chunks)

        found = retrieve_relevant_chunks(
            99,
            1,
            "circular wait deadlock",
            top_k=1,
        )

        self.assertEqual(len(found), 1)
        self.assertEqual(found[0].page_number, 2)

    def test_document_classifier(self):
        self.assertEqual(
            classify_document(
                "University Examination Part A Max. Marks 100"
            ),
            "PREVIOUS_YEAR_PAPER",
        )

        self.assertEqual(
            classify_document(
                "Experiment 1 Aim: Study of flip flops Apparatus"
            ),
            "LAB_MANUAL",
        )

        self.assertEqual(
            classify_document(
                "Course outcomes and syllabus Unit I Credits"
            ),
            "SYLLABUS",
        )

    @patch("app.main.generate_with_gemini")
    @patch("app.embeddings._get_qdrant", return_value=None)
    @patch("app.embeddings._get_embedder", return_value=None)
    def test_ask_pdf_with_mocked_gemini(
        self,
        mock_embedder,
        mock_qdrant,
        mock_gemini,
    ):
        mock_gemini.return_value = {
            "result": (
                "Deadlock prevention eliminates one of the four "
                "Coffman conditions [Page 2]."
            ),
            "usage": {
                "input_tokens": 50,
                "output_tokens": 20,
                "estimated_cost_usd": 0.000013,
            },
        }

        chunks = chunk_pages(
            resource_id=77,
            version=1,
            pages=[
                (
                    2,
                    "Deadlock prevention eliminates mutual exclusion, "
                    "hold and wait, no preemption, or circular wait.",
                )
            ],
        )

        index_chunks(77, 1, chunks)

        response = self.client.post(
            "/ask",
            json={
                "resource_id": 77,
                "version": 1,
                "question": "How does deadlock prevention work?",
            },
            headers={
                "X-AI-Service-Secret": "dev-ai-shared-secret",
            },
        )

        self.assertEqual(response.status_code, 200)

        data = response.json()

        self.assertIn("Page 2", data["answer"])
        self.assertEqual(data["sources"][0]["page"], 2)

    def test_rejects_invalid_quiz_count(self):
        response = self.client.post(
            "/generate-quiz",
            json={
                "resource_id": 1,
                "count": 1000,
            },
            headers={
                "X-AI-Service-Secret": "dev-ai-shared-secret",
            },
        )

        self.assertEqual(response.status_code, 422)

    def test_document_not_indexed(self):
        response = self.client.post(
            "/summarise",
            json={
                "resource_id": 999,
                "version": 1,
            },
            headers={
                "X-AI-Service-Secret": "dev-ai-shared-secret",
            },
        )

        self.assertEqual(response.status_code, 404)


if __name__ == "__main__":
    unittest.main()
