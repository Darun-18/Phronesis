# API Documentation – Smart College Notebook

Base URL (Development): `http://localhost:5000/api`

## System
- `GET /api/health`
- `GET /api/meta`

## Authentication (`/api/auth`)
- `POST /api/auth/register` — Register student (`STUDENT` role enforced server-side)
- `POST /api/auth/login` — Issue HTTP-only JWT cookie
- `POST /api/auth/logout` — Clear session cookie
- `GET /api/auth/me` — Current authenticated user + membership
- `POST /api/auth/verify-email` — Verify email token
- `POST /api/auth/forgot-password` — Generate reset token & send email
- `POST /api/auth/reset-password` — Reset password using token
- `POST /api/auth/change-password` — Authenticated password update

## Users & Notifications (`/api/users`)
- `GET /api/users/me`
- `PATCH /api/users/profile`
- `GET /api/users/dashboard` — Real DB aggregates, recent uploads, recently opened, folders, favourites, notifications
- `DELETE /api/users/me`
- `GET /api/users/notifications`
- `PATCH /api/users/notifications/read-all`
- `PATCH /api/users/notifications/:id/read`

## Academic Structures (`/api`)
- `GET /api/colleges` (active institutions only; supports `q`, `institutionType`)
- `GET /api/departments` (active only; supports `collegeId`)
- `GET /api/programmes` (active only; supports `collegeId`, `departmentId`)
- `GET /api/courses` (active only; supports `departmentId`, `programmeId`)
- `GET /api/semesters` (active only; supports `programmeId`)
- `GET /api/syllabus-versions` (active only; supports `collegeId`, `programmeId`)
- `GET /api/subjects` (active only; supports `collegeId`, `courseId`, `semesterId`)
- `GET /api/subjects/:id/units` (active only)

## Folders (`/api/folders`)
- `POST /api/folders`
- `GET /api/folders`
- `PATCH /api/folders/:id`
- `DELETE /api/folders/:id`

## Resources & Sharing (`/api/resources`)
- `POST /api/resources/upload` — Validate file & issue upload target (`PENDING`, `PRIVATE`)
- `PUT /api/resources/local-upload/:id` — Binary stream upload for dev local storage adapter
- `POST /api/resources/:id/complete` — Compute SHA-256, create v1, activate resource, detect duplicates
- `GET /api/resources/mine` — Owned uploads + saved library references
- `GET /api/resources/shared` — Paginated search & academic filter across `PUBLIC` and user's `COLLEGE` resources
- `GET /api/resources/share/:token` — Resolve link-shared resource
- `GET /api/resources/:id` — Resource metadata + versions + rating summary (enforces visibility)
- `GET /api/resources/:id/file` — Authorized inline stream or attachment download (or S3 signed redirect)
- `PATCH /api/resources/:id`
- `DELETE /api/resources/:id` — Mark `REMOVED`, revoke share links & saved reference access
- `PATCH /api/resources/:id/visibility` — `PRIVATE | COLLEGE | PUBLIC | LINK`
- `POST /api/resources/:id/versions` & `POST /api/resources/:id/versions/complete` — Publish new version & notify savers
- `POST /api/resources/:id/save` & `DELETE /api/resources/:id/save` — Reference-based saving
- `POST /api/resources/:id/share-links`
- `POST /api/resources/:id/bookmark`
- `GET/POST/DELETE /api/resources/:id/page-bookmarks`

## Collaboration, Moderation & Admin
- `GET/POST /api/resources/:id/comments`
- `POST /api/resources/:id/rate`
- `POST /api/resources/:id/report`
- `GET /api/moderation/reports`, `PATCH /api/moderation/reports/:id`, `PATCH /api/moderation/resources/:id/status`
- `GET /api/admin/stats`, `GET/PATCH /api/admin/users`, `POST /api/admin/plans`, `GET/PATCH /api/admin/settings`
- Academic CRUD (`GET/POST /api/admin/<entity>`, `PATCH /api/admin/<entity>/:id`, `PATCH /api/admin/<entity>/:id/status`) for: `colleges` (`SUPER_ADMIN` write), `departments`, `programmes`, `courses`, `semesters`, `syllabus-versions`, `subjects`, `units` (`SUPER_ADMIN` global or `COLLEGE_ADMIN` institution-scoped)

## AI Assistant (`/api/ai`)
- `POST /api/ai/ask` (1 credit)
- `POST /api/ai/summarise` (2 credits)
- `POST /api/ai/generate-quiz` (3 credits)
- `POST /api/ai/generate-flashcards` (2 credits)
- `POST /api/ai/analyse-pyp` (5 credits)
- `GET /api/ai/usage`
- `GET /api/ai/flashcards`, `PATCH /api/ai/flashcards/:id/mastered`

## Subscriptions & Razorpay (`/api/subscriptions`, `/api/payments`)
- `GET /api/subscriptions/plans`
- `GET /api/subscriptions/me`
- `POST /api/payments/checkout`
- `POST /api/payments/verify`
- `POST /api/payments/webhook`
- `GET /api/payments/history`
