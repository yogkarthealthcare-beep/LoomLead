-- Migration: 012_google_auth_and_99_plan.sql
-- Description: Adds Google OAuth columns to users, creates subscription_orders GST ledger, unlocks Free starter access, and adds ₹99/mo (₹1,188/yr + 18% GST) Pro plan

-- 1. Google Auth support on users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_provider VARCHAR(30) NOT NULL DEFAULT 'local';
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_id
ON users(google_id)
WHERE google_id IS NOT NULL;

-- 2. Unlock core capabilities on Free plan so anyone registering can use LoomLead
UPDATE plans
SET
  limits_json = '{"max_users": 2, "max_leads": 500, "max_gmap_searches": 50, "max_custom_fields": 10, "max_ai_queries_daily": 50}'::jsonb,
  features_json = '{"pipeline": true, "reports": true, "import_export": true, "automation": true, "quotations": false, "invoicing": false, "ai_copilot": true, "whatsapp_chatbot": true, "excel_import": true}'::jsonb
WHERE code = 'free';

-- 3. Upsert ₹99/month All-Access Pro Plan (Annual: ₹99 x 12 = ₹1,188 + 18% GST)
INSERT INTO plans (code, name, price_monthly, price_yearly, currency, limits_json, features_json, is_active)
VALUES (
  'pro_99',
  'LoomLead All-Access Pro',
  99.00,
  1188.00,
  'INR',
  '{"max_users": 10, "max_leads": 100000, "max_gmap_searches": 5000, "max_custom_fields": 100, "max_ai_queries_daily": 1000}'::jsonb,
  '{"pipeline": true, "reports": true, "import_export": true, "automation": true, "quotations": true, "invoicing": true, "ai_copilot": true, "whatsapp_chatbot": true, "excel_import": true}'::jsonb,
  TRUE
)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  price_monthly = EXCLUDED.price_monthly,
  price_yearly = EXCLUDED.price_yearly,
  limits_json = EXCLUDED.limits_json,
  features_json = EXCLUDED.features_json,
  is_active = TRUE;

-- 4. Subscription Orders / GST Billing Ledger
CREATE TABLE IF NOT EXISTS subscription_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    plan_code VARCHAR(50) NOT NULL,
    billing_cycle VARCHAR(30) NOT NULL DEFAULT 'yearly',
    base_amount NUMERIC(10, 2) NOT NULL,
    gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 18.00,
    gst_amount NUMERIC(10, 2) NOT NULL,
    total_amount NUMERIC(10, 2) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'paid',
    invoice_number VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_sub_orders_tenant ON subscription_orders(tenant_id, created_at DESC);
