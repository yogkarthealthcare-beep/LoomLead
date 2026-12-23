-- Migration: 011_excel_import_batches.sql
-- Description: Adds import_batches tracking table, normalized_email deduplication index, import_batch_id FK, and nullable phone for email-only Excel leads

CREATE TABLE IF NOT EXISTS import_batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    file_name VARCHAR(255) NOT NULL,
    total_rows INTEGER NOT NULL DEFAULT 0,
    new_saved INTEGER NOT NULL DEFAULT 0,
    duplicates_skipped INTEGER NOT NULL DEFAULT 0,
    invalid_rows INTEGER NOT NULL DEFAULT 0,
    imported_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_import_batches_tenant ON import_batches(tenant_id, imported_at DESC);

ALTER TABLE leads ALTER COLUMN phone DROP NOT NULL;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS normalized_email VARCHAR(255);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS import_batch_id UUID REFERENCES import_batches(id) ON DELETE SET NULL;

UPDATE leads
SET normalized_email = LOWER(TRIM(email))
WHERE email IS NOT NULL AND TRIM(email) != '' AND normalized_email IS NULL;

CREATE INDEX IF NOT EXISTS idx_leads_tenant_normalized_email
ON leads (tenant_id, normalized_email)
WHERE normalized_email IS NOT NULL AND normalized_email != '' AND is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_leads_import_batch ON leads(import_batch_id);
