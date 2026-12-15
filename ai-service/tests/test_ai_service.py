import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient
from app.main import app
from app.pdf_processor import chunk_pages
from app.document_classifier import classify_document
from app.embeddings import index_chunks, retrieve_relevant_chunks


class AiServiceTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_health_endpoint(self):
        res = self.client.get("/health")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["status"], "ok")

    def test_rejects_invalid_shared_secret(self):
        res = self.client.post(
            "/ask",
            json={"resource_id": 1, "question": "What is deadlock?"},
            headers={"X-AI-Service-Secret": "wrong-secret"},
        )
        self.assertEqual(res.status_code, 401)

    def test_chunk_pages_preserves_page_numbers_and_retrieves(self):
        pages = [
            (1, "Process scheduling allocates CPU time among ready processes."),
            (2, "Deadlock prevention breaks mutual exclusion, hold and wait, no preemption, or circular wait."),
        ]
        chunks = chunk_pages(resource_id=99, version=1, pages=pages, chunk_size=200, overlap=20)
        self.assertEqual(len(chunks), 2)
        self.assertEqual(chunks[1].page_number, 2)

        index_chunks(99, 1, chunks)
        found = retrieve_relevant_chunks(99, 1, "circular wait deadlock", top_k=1)
        self.assertEqual(found[0].page_number, 2)

    def test_document_classifier(self):
        self.assertEqual(
            classify_document("University Examination Part A Max. Marks 100"),
            "PREVIOUS_YEAR_PAPER",
        )
        self.assertEqual(
            classify_document("Experiment 1 Aim: Study of flip flops Apparatus"),
            "LAB_MANUAL",
        )

    @patch("app.main.generate_with_gemini")
    def test_ask_pdf_with_mocked_gemini(self, mock_gemini):
        mock_gemini.return_value = {
            "result": "Deadlock prevention eliminates one of the four Coffman conditions [Page 2].",
            "usage": {"input_tokens": 50, "output_tokens": 20, "estimated_cost_usd": 0.000013},
        }
        pages = [
            (2, "Deadlock prevention eliminates mutual exclusion, hold and wait, no preemption, or circular wait.")
        ]
        chunks = chunk_pages(resource_id=77, version=1, pages=pages)
        index_chunks(77, 1, chunks)

        res = self.client.post(
            "/ask",
            json={"resource_id": 77, "version": 1, "question": "How does deadlock prevention work?"},
            headers={"X-AI-Service-Secret": "dev-ai-shared-secret"},
        )
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("Page 2", data["answer"])
        self.assertEqual(data["sources"][0]["page"], 2)


if __name__ == "__main__":
    unittest.main()
