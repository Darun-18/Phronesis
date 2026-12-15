# API Documentation – Smart College Notebook

Base URL (Development): `http://localhost:5000/api`

## Phase 1 Endpoints (Implemented)
- `GET /api/health` — Returns service health, uptime, environment, and module readiness status.
- `GET /api/meta` — Returns platform capabilities, supported file types, and phased module status.

## Planned Endpoints (Phases 2–8)

### Authentication (Phase 2)
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `POST /api/auth/verify-email`
- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password`

### Academic Data (Phase 3)
- `GET /api/colleges`
- `GET /api/departments`
- `GET /api/courses`
- `GET /api/subjects`
- `GET /api/subjects/:id/units`

### Users (Phase 2–3)
- `GET /api/users/me`
- `PATCH /api/users/profile`

### Folders & Personal Notebook (Phase 4)
- `POST /api/folders`
- `GET /api/folders`
- `PATCH /api/folders/:id`
- `DELETE /api/folders/:id`

### Resources & Sharing (Phase 4–5)
- `POST /api/resources/upload`
- `POST /api/resources/:id/complete`
- `GET /api/resources/mine`
- `GET /api/resources/shared`
- `GET /api/resources/:id`
- `PATCH /api/resources/:id`
- `DELETE /api/resources/:id`
- `PATCH /api/resources/:id/visibility`
- `POST /api/resources/:id/save`
- `DELETE /api/resources/:id/save`
- `POST /api/resources/:id/share-links`

### Collaboration & Moderation (Phase 6)
- `POST /api/resources/:id/comments`
- `GET /api/resources/:id/comments`
- `POST /api/resources/:id/report`

### AI Study Assistant (Phase 7)
- `POST /api/ai/ask`
- `POST /api/ai/summarise`
- `POST /api/ai/generate-quiz`
- `POST /api/ai/generate-flashcards`
- `GET /api/ai/usage`

### Subscriptions & Payments (Phase 8)
- `GET /api/subscriptions/plans`
- `GET /api/subscriptions/me`
- `POST /api/payments/checkout`
- `POST /api/payments/verify`
- `POST /api/payments/webhook`
