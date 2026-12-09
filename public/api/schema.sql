-- ============================================================================
-- Homeopathic Clinic Management System — MySQL / MariaDB Schema (cPanel)
-- ============================================================================
-- Optional: You can import this file in cPanel phpMyAdmin, OR let api/index.php
-- auto-create these tables automatically on its first database connection.

CREATE TABLE IF NOT EXISTS `organizations` (
  `id` VARCHAR(128) NOT NULL,
  `name` VARCHAR(160) NOT NULL,
  `owner_email` VARCHAR(160) NOT NULL,
  `license_status` ENUM('active', 'suspended', 'expired') NOT NULL DEFAULT 'active',
  `license_plan` ENUM('6_months', '1_year', 'custom') NOT NULL DEFAULT '1_year',
  `license_duration_days` INT NOT NULL DEFAULT 365,
  `license_start_date` VARCHAR(64) NOT NULL,
  `license_expiry_date` VARCHAR(64) NOT NULL,
  `license_expiry_ms` BIGINT NOT NULL,
  `clinic_settings_json` LONGTEXT NOT NULL,
  `created_by` VARCHAR(128) NOT NULL,
  `created_at` VARCHAR(64) NOT NULL,
  `updated_at` VARCHAR(64) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `users` (
  `id` VARCHAR(128) NOT NULL,
  `org_id` VARCHAR(128) NOT NULL,
  `email` VARCHAR(160) NOT NULL,
  `display_name` VARCHAR(120) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('super_admin', 'head_doctor', 'assistant') NOT NULL DEFAULT 'assistant',
  `status` ENUM('active', 'disabled') NOT NULL DEFAULT 'active',
  `token_version` INT NOT NULL DEFAULT 1,
  `created_by` VARCHAR(128) NOT NULL,
  `created_at` VARCHAR(64) NOT NULL,
  `updated_at` VARCHAR(64) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_users_email` (`email`),
  KEY `idx_users_org` (`org_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `clinical_records` (
  `org_id` VARCHAR(128) NOT NULL,
  `collection_name` VARCHAR(32) NOT NULL,
  `record_id` VARCHAR(128) NOT NULL,
  `data_json` LONGTEXT NOT NULL,
  `created_by` VARCHAR(128) NOT NULL,
  `created_by_name` VARCHAR(120) NOT NULL DEFAULT '',
  `created_by_role` VARCHAR(32) NOT NULL DEFAULT 'head_doctor',
  `updated_by` VARCHAR(128) NOT NULL,
  `created_at` VARCHAR(64) NOT NULL,
  `updated_at` VARCHAR(64) NOT NULL,
  PRIMARY KEY (`org_id`, `collection_name`, `record_id`),
  KEY `idx_records_org_col` (`org_id`, `collection_name`),
  KEY `idx_records_org_creator` (`org_id`, `created_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `server_backups` (
  `id` VARCHAR(128) NOT NULL,
  `org_id` VARCHAR(128) NOT NULL,
  `label` VARCHAR(160) NOT NULL,
  `snapshot_json` LONGTEXT NOT NULL,
  `patient_count` INT NOT NULL DEFAULT 0,
  `case_count` INT NOT NULL DEFAULT 0,
  `appointment_count` INT NOT NULL DEFAULT 0,
  `invoice_count` INT NOT NULL DEFAULT 0,
  `expense_count` INT NOT NULL DEFAULT 0,
  `approx_size_bytes` INT NOT NULL DEFAULT 0,
  `created_by` VARCHAR(128) NOT NULL,
  `created_by_name` VARCHAR(120) NOT NULL DEFAULT '',
  `created_at` VARCHAR(64) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_backups_org_created` (`org_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
