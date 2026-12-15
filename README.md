# Smart College Notebook

Multi-college academic resource management, collaboration, and AI-powered study platform where every student is both a learner and a contributor.

## Project Structure

```
smart-college-notebook/
├── frontend/          # React + Vite + Tailwind CSS + Lucide + PDF.js
├── backend/           # Node.js + Express + Prisma ORM + MySQL 8.x
├── ai-service/        # Python + FastAPI + Gemini + PyMuPDF + Qdrant (Phase 7)
├── docs/              # Architecture, Database ERD, API & Deployment docs
├── DEVELOPMENT_STATUS.md
└── README.md
```

## Technology Stack

- **Frontend:** React.js, Vite, JavaScript, Tailwind CSS, React Router, Axios, Lucide React, PDF.js / React-PDF
- **Backend:** Node.js, Express.js, JavaScript, REST APIs, Prisma ORM
- **Database:** MySQL 8.x
- **Storage:** S3-compatible abstraction (local adapter in dev, Cloudflare R2 / S3 in prod)
- **AI Service (Phase 7):** Python 3.12, FastAPI, Google Gemini API, PyMuPDF, Sentence Transformers, Qdrant, PaddleOCR
- **Payments (Phase 8):** Razorpay with server-side signature & webhook verification

## Getting Started (Phase 1)

### 1. Backend
```bash
cd backend
cp .env.example .env
# On Windows behind a local/system root CA, set: $env:NODE_OPTIONS="--use-system-ca"
npm install
npm test
npm run dev
```
Runs on `http://localhost:5000` (health check: `GET /api/health`).

### 2. Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Runs on `http://localhost:5173`.

## Documentation

- [Architecture](docs/architecture.md)
- [Database Design & ERD](docs/database-design.md)
- [API Documentation](docs/api-documentation.md)
- [Deployment Guide](docs/deployment.md)
- [Development Status](DEVELOPMENT_STATUS.md)
