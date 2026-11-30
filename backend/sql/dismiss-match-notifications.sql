-- MANUAL, OPT-IN migration. Never run against an unidentified database.
-- Requires a verified restorable backup, user approval and a maintenance window.
-- dev (ddl-auto=update) adds this column on startup. Run this only when
-- JPA_DDL_AUTO=validate and the column is absent. Existing rows stay visible
-- because dismissed_at is nullable and current rows are NULL.
-- MySQL DDL auto-commits.

SELECT DATABASE();
SELECT column_name, column_type, is_nullable
FROM information_schema.columns
WHERE table_schema = DATABASE()
  AND table_name = 'match_notifications'
  AND column_name = 'dismissed_at';

ALTER TABLE match_notifications
  ADD COLUMN dismissed_at DATETIME(6) NULL;

-- Recheck the nullable DATETIME(6) column, then deploy the backend with ddl-auto=validate.
-- Do not DROP the column on rollback: the previous backend can ignore it.
