-- Audit trail for admin "view as user" impersonation.
-- One row per impersonation session start, so support actions can be traced back
-- to the admin who performed them. Read-only sessions end when the signed token
-- expires (no explicit stop row is written).
CREATE TABLE IF NOT EXISTS "admin_impersonation_log" (
    "id" TEXT NOT NULL,
    "admin_user_id" TEXT NOT NULL,
    "target_user_id" TEXT NOT NULL,
    "reason" TEXT,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_impersonation_log_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "admin_impersonation_log_admin_user_id_idx"
    ON "admin_impersonation_log" ("admin_user_id");

CREATE INDEX "admin_impersonation_log_target_user_id_idx"
    ON "admin_impersonation_log" ("target_user_id");
