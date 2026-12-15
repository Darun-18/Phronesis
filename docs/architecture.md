# System Architecture – Smart College Notebook

## 1. High-Level Overview

Smart College Notebook follows a clean three-service modular architecture:

1. **Frontend (`frontend/`)**: Responsive React + Vite SPA styled with Tailwind CSS. Communicates exclusively with the Express REST API using Axios (with credentials/HTTP-only cookies).
2. **Main Backend (`backend/`)**: Node.js + Express REST API backed by MySQL 8.x via Prisma ORM. Owns authentication, RBAC, academic structures, folder & resource metadata, visibility enforcement, sharing references, moderation, subscriptions, credit accounting, and signed storage access.
3. **AI Service (`ai-service/`)**: Isolated Python FastAPI microservice (introduced in Phase 7). Extracts PDF text with PyMuPDF (and PaddleOCR fallback), generates embeddings via Sentence Transformers, indexes chunks in Qdrant, and queries Google Gemini for RAG ("Ask My PDF"), summaries, quizzes, flashcards, and previous-paper analytics. Never directly trusts client requests — invoked and authorized through the main backend.

```
┌───────────────────────────┐
│   React + Vite Frontend   │
│   (Tailwind, PDF.js)      │
└─────────────┬─────────────┘
              │ HTTPS / REST (HTTP-only cookies + CSRF)
              ▼
┌───────────────────────────┐       ┌──────────────────────────┐
│   Express.js Main API     │◄─────►│   MySQL 8.x (Prisma)     │
│   Auth, RBAC, Resources,  │       └──────────────────────────┘
│   Credits, Razorpay       │
└──────┬─────────────┬──────┘
       │             │
       │             ▼
       │   ┌──────────────────────────┐
       │   │ Object Storage Adapter   │
       │   │ (Local Dev / S3 / R2)    │
       │   └──────────────────────────┘
       ▼
┌───────────────────────────┐       ┌──────────────────────────┐
│  FastAPI AI Service (P7)  │◄─────►│  Qdrant Vector DB        │
│  PyMuPDF, Gemini, OCR     │       └──────────────────────────┘
└───────────────────────────┘
```

## 2. Core Design Principles

- **Privacy by Default**: Every uploaded resource defaults to `PRIVATE`. Visibility (`PRIVATE`, `COLLEGE`, `PUBLIC`, `LINK`) is enforced server-side on every metadata fetch, download, and AI query.
- **Reference-Based Sharing**: Saving a shared resource creates a row in `saved_resources` referencing the original `resource_id`, avoiding physical file duplication while preserving attribution and version update notifications.
- **Immutable Version History**: Uploading an updated file creates a new `resource_versions` record instead of silently overwriting prior versions.
- **Freemium Core**: Full personal notebook, shared library, viewing, and collaboration work without AI or paid plans. AI features check active subscriptions and credit balances atomically in the backend before calling the AI service.
- **No Large BLOBs in MySQL**: Files live in object storage (local filesystem adapter in development, Cloudflare R2 / S3 in production); MySQL stores metadata, storage keys, SHA-256 hashes, and relationships.

## 3. Security Architecture

- **Authentication**: Argon2/bcrypt password hashing, JWT in secure HTTP-only cookies, email verification tokens, password reset tokens.
- **Authorization**: Middleware enforcing `STUDENT`, `MODERATOR`, `COLLEGE_ADMIN`, and `SUPER_ADMIN` roles plus per-resource ownership/visibility checks. Never allow self-assignment of elevated roles.
- **File Security**: Extension + MIME + magic-byte checks, safe generated storage keys, size caps, SHA-256 deduplication/integrity, signed/authorized download streaming, and malware scan hook.
- **API Hardening**: Helmet security headers, strict CORS, rate limiting, request validation, parameterized Prisma queries, and Razorpay HMAC signature/webhook verification.
