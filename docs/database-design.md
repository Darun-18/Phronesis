# Database Design & ERD – Smart College Notebook

Target RDBMS: **MySQL 8.x** managed via **Prisma ORM** (`backend/prisma/schema.prisma`, implemented in Phase 2+).

## 1. Entity Relationship Diagram

```mermaid
erDiagram
    COLLEGES ||--o{ DEPARTMENTS : has
    COLLEGES ||--o{ ACADEMIC_PROGRAMMES : offers
    COLLEGES ||--o{ COLLEGE_MEMBERSHIPS : includes
    COLLEGES ||--o{ SYLLABUS_VERSIONS : defines

    DEPARTMENTS ||--o{ COURSES : contains
    ACADEMIC_PROGRAMMES ||--o{ SEMESTERS : structures
    COURSES ||--o{ SUBJECTS : includes
    SEMESTERS ||--o{ SUBJECTS : schedules
    SUBJECTS ||--o{ SUBJECT_UNITS : divides_into

    USERS ||--o{ COLLEGE_MEMBERSHIPS : belongs_to
    USERS ||--o{ FOLDERS : owns
    USERS ||--o{ RESOURCES : uploads
    USERS ||--o{ SAVED_RESOURCES : saves
    USERS ||--o{ BOOKMARKS : creates
    USERS ||--o{ COMMENTS : writes
    USERS ||--o{ RESOURCE_RATINGS : rates
    USERS ||--o{ REPORTS : files
    USERS ||--o{ NOTIFICATIONS : receives
    USERS ||--o{ SUBSCRIPTIONS : subscribes
    USERS ||--o{ AI_USAGE : consumes
    USERS ||--o{ AI_CREDIT_TRANSACTIONS : tracks
    USERS ||--o{ PAYMENT_TRANSACTIONS : pays

    FOLDERS ||--o{ FOLDERS : parent_of
    FOLDERS ||--o{ RESOURCES : organizes
    FOLDERS ||--o{ SAVED_RESOURCES : groups

    SUBJECTS ||--o{ RESOURCES : tagged_with
    SUBJECT_UNITS ||--o{ RESOURCES : tagged_with

    RESOURCES ||--o{ RESOURCE_VERSIONS : tracks
    RESOURCES ||--o{ SAVED_RESOURCES : referenced_by
    RESOURCES ||--o{ SHARE_LINKS : shared_via
    RESOURCES ||--o{ BOOKMARKS : bookmarked_in
    RESOURCES ||--o{ RESOURCE_PAGE_BOOKMARKS : page_marked
    RESOURCES ||--o{ COMMENTS : receives
    RESOURCES ||--o{ RESOURCE_RATINGS : rated_by
    RESOURCES ||--o{ REPORTS : reported_in
    RESOURCES ||--o{ DOCUMENT_PROCESSING_JOBS : indexed_by

    PLANS ||--o{ SUBSCRIPTIONS : defines
```

## 2. Planned Table Groups

### A. Users & Academic Structure
- `users`: `id`, `name`, `email` (unique), `password_hash`, `role` (`STUDENT`, `MODERATOR`, `COLLEGE_ADMIN`, `SUPER_ADMIN`), `profile_image`, `email_verified`, `status`, `created_at`, `updated_at`
- `colleges`: `id`, `name`, `location`, `website`, `verification_status`, `created_at`
- `departments`: `id`, `college_id`, `name`, `code`, `created_at`
- `academic_programmes`: `id`, `college_id`, `department_id`, `name`, `degree_type`, `duration_years`
- `courses`: `id`, `department_id`, `programme_id`, `name`, `code`
- `college_memberships`: `id`, `user_id`, `college_id`, `department_id`, `programme_id`, `current_semester`, `verification_status`, `is_primary`
- `semesters`: `id`, `programme_id`, `number`, `label`
- `syllabus_versions`: `id`, `college_id`, `programme_id`, `effective_year`, `title`
- `subjects`: `id`, `course_id`, `semester_id`, `syllabus_version_id`, `name`, `code`
- `subject_units`: `id`, `subject_id`, `unit_number`, `title`, `description`

### B. Notebook & Resources
- `folders`: `id`, `user_id`, `parent_id`, `name`, `created_at`, `updated_at`
- `resources`: `id`, `owner_id`, `folder_id`, `college_id`, `subject_id`, `unit_id`, `title`, `description`, `original_filename`, `storage_key`, `file_type`, `file_size`, `sha256_hash`, `visibility` (`PRIVATE`, `COLLEGE`, `PUBLIC`, `LINK`), `status` (`PENDING`, `ACTIVE`, `RESTRICTED`, `REMOVED`), `current_version_id`, `created_at`, `updated_at`
- `resource_versions`: `id`, `resource_id`, `version_number`, `storage_key`, `file_size`, `sha256_hash`, `change_note`, `uploaded_at`
- `saved_resources`: `id`, `user_id`, `resource_id`, `folder_id`, `last_seen_version`, `saved_at` — **UNIQUE(`user_id`, `resource_id`)**
- `share_links`: `id`, `resource_id`, `created_by`, `token` (unique), `expires_at`, `is_active`, `created_at`
- `bookmarks`: `id`, `user_id`, `resource_id`, `created_at` — **UNIQUE(`user_id`, `resource_id`)**
- `resource_page_bookmarks`: `id`, `user_id`, `resource_id`, `page_number`, `note`, `created_at`
- `comments`: `id`, `resource_id`, `user_id`, `parent_id`, `body`, `is_helpful_count`, `created_at`, `updated_at`
- `resource_ratings`: `id`, `resource_id`, `user_id`, `rating`, `helpful`, `created_at` — **UNIQUE(`user_id`, `resource_id`)**
- `reports`: `id`, `resource_id`, `reporter_id`, `reason`, `details`, `status`, `reviewed_by`, `resolution_note`, `created_at`, `resolved_at`
- `notifications`: `id`, `user_id`, `type`, `title`, `message`, `metadata_json`, `is_read`, `created_at`
- `user_activity`: `id`, `user_id`, `resource_id`, `action`, `created_at`

### C. Subscriptions, Payments & AI
- `plans`: `id`, `name`, `slug`, `price_inr`, `monthly_credits`, `storage_limit_mb`, `features_json`, `is_active`
- `subscriptions`: `id`, `user_id`, `plan_id`, `status`, `start_date`, `end_date`, `payment_reference`, `created_at`
- `ai_usage`: `id`, `user_id`, `resource_id`, `operation_type`, `input_tokens`, `output_tokens`, `credits_used`, `estimated_cost`, `status`, `created_at`
- `ai_credit_transactions`: `id`, `user_id`, `delta`, `balance_after`, `reason`, `reference_id`, `created_at`
- `payment_transactions`: `id`, `user_id`, `plan_id`, `razorpay_order_id`, `razorpay_payment_id`, `amount_inr`, `currency`, `status`, `created_at`
- `document_processing_jobs`: `id`, `resource_id`, `version_id`, `status`, `chunk_count`, `error_message`, `created_at`, `completed_at`
