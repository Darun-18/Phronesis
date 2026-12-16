-- AlterTable
ALTER TABLE `academic_programmes` ADD COLUMN `is_active` BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE `college_memberships` ADD COLUMN `course_id` INTEGER NULL;

-- AlterTable
ALTER TABLE `colleges` ADD COLUMN `institution_type` VARCHAR(32) NOT NULL DEFAULT 'COLLEGE',
    ADD COLUMN `is_active` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `parent_university_id` INTEGER NULL;

-- AlterTable
ALTER TABLE `courses` ADD COLUMN `is_active` BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE `departments` ADD COLUMN `is_active` BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE `semesters` ADD COLUMN `is_active` BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE `subject_units` ADD COLUMN `is_active` BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE `subjects` ADD COLUMN `is_active` BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE `syllabus_versions` ADD COLUMN `is_active` BOOLEAN NOT NULL DEFAULT true;

-- CreateIndex
CREATE INDEX `colleges_is_active_idx` ON `colleges`(`is_active`);

-- CreateIndex
CREATE INDEX `colleges_parent_university_id_idx` ON `colleges`(`parent_university_id`);

-- AddForeignKey
ALTER TABLE `colleges` ADD CONSTRAINT `colleges_parent_university_id_fkey` FOREIGN KEY (`parent_university_id`) REFERENCES `colleges`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `college_memberships` ADD CONSTRAINT `college_memberships_course_id_fkey` FOREIGN KEY (`course_id`) REFERENCES `courses`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
