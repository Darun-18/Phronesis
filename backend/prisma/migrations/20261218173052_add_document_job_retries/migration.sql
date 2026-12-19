-- AlterTable
ALTER TABLE `document_processing_jobs` ADD COLUMN `attempt_count` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `started_at` DATETIME(3) NULL;
