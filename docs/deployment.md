# Deployment Guide – Smart College Notebook

## Planned Production Topology

- **Frontend (`frontend/`)**: Vercel (or static CDN host) serving the Vite production build (`npm run build`).
- **Main Backend (`backend/`)**: Render / Railway / Cloud Run running Node.js + Express with `DATABASE_URL` pointing to managed MySQL 8.x.
- **Object Storage**: Cloudflare R2 or AWS S3 via the storage adapter (`STORAGE_PROVIDER=s3`).
- **AI Service (`ai-service/`)**: Separate Python FastAPI container with `GEMINI_API_KEY` and `QDRANT_URL` / `QDRANT_API_KEY`.
- **Payments**: Razorpay live keys + verified webhook endpoint (`/api/payments/webhook`).

## Manual Credentials Checklist

Credentials are never stored in Git. Configure these locally in `.env` files (and in hosting provider secrets for production):

1. MySQL 8.x connection string (`DATABASE_URL`) — Phase 2
2. JWT & cookie signing secrets (`JWT_SECRET`, `COOKIE_SECRET`) — Phase 2
3. SMTP / transactional email credentials — Phase 2
4. Cloudflare R2 / S3 bucket & keys (optional in dev; local storage adapter used by default) — Phase 4
5. Google Gemini API key (`GEMINI_API_KEY`) & Qdrant URL/key — Phase 7
6. Razorpay key ID, secret, and webhook secret — Phase 8
