-- AlterTable
ALTER TABLE `document_processing_jobs` ADD COLUMN `next_retry_at` DATETIME(3) NULL;

-- CreateIndex
CREATE INDEX `document_processing_jobs_status_next_retry_at_idx` ON `document_processing_jobs`(`status`, `next_retry_at`);
