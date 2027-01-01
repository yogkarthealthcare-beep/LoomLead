-- =====================================================================
-- Migration: 013_email_outreach_campaigns.sql
-- Description: Automated Outreach / Email Campaigns with Multi-Sender
--   Secret Vault, Website-Based Conditional Routing (Branch A & B),
--   Campaign Batches, and Outreach Audit Logs.
-- =====================================================================

-- 1. Multi-Sender Email Accounts with Encrypted / Env-Referenced Secrets
CREATE TABLE IF NOT EXISTS email_sender_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    sender_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    provider VARCHAR(50) NOT NULL DEFAULT 'smtp', -- 'smtp', 'gmail_smtp', 'resend', 'sendgrid', 'brevo', 'custom_api'
    smtp_host VARCHAR(255),
    smtp_port INTEGER DEFAULT 587,
    smtp_secure BOOLEAN NOT NULL DEFAULT FALSE,
    smtp_user VARCHAR(255),
    api_endpoint VARCHAR(500),
    secret_source VARCHAR(30) NOT NULL DEFAULT 'encrypted', -- 'encrypted' | 'env_ref'
    secret_env_key VARCHAR(120),
    encrypted_secret TEXT,
    secret_hint VARCHAR(64) NOT NULL DEFAULT '••••',
    daily_limit INTEGER NOT NULL DEFAULT 100,
    sent_today INTEGER NOT NULL DEFAULT 0,
    last_sent_date DATE DEFAULT CURRENT_DATE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_verified_at TIMESTAMP WITH TIME ZONE,
    last_error TEXT,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_email_sender_tenant_email UNIQUE (tenant_id, email)
);

CREATE INDEX IF NOT EXISTS idx_email_senders_tenant ON email_sender_accounts(tenant_id, is_active);

-- 2. Conditional Branch Email Templates per Tenant
CREATE TABLE IF NOT EXISTS email_campaign_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    branch_key VARCHAR(50) NOT NULL, -- 'has_website' | 'no_website'
    name VARCHAR(255) NOT NULL,
    subject VARCHAR(500) NOT NULL,
    body_html TEXT NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_email_tpl_tenant_branch UNIQUE (tenant_id, branch_key)
);

CREATE INDEX IF NOT EXISTS idx_email_tpl_tenant ON email_campaign_templates(tenant_id);

-- 3. Automated Email Campaigns
CREATE TABLE IF NOT EXISTS email_campaigns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    sender_mode VARCHAR(30) NOT NULL DEFAULT 'explicit', -- 'explicit' | 'round_robin'
    sender_id UUID REFERENCES email_sender_accounts(id) ON DELETE SET NULL,
    fallback_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    source_filter VARCHAR(100) NOT NULL DEFAULT 'All',
    status_filter VARCHAR(50) NOT NULL DEFAULT 'All',
    website_check_live BOOLEAN NOT NULL DEFAULT FALSE,
    allow_resend BOOLEAN NOT NULL DEFAULT FALSE,
    delay_seconds INTEGER NOT NULL DEFAULT 3,
    batch_limit INTEGER NOT NULL DEFAULT 50,
    status VARCHAR(40) NOT NULL DEFAULT 'draft', -- 'draft', 'scheduled', 'queued', 'running', 'completed', 'paused', 'failed'
    total_targets INTEGER NOT NULL DEFAULT 0,
    queued_count INTEGER NOT NULL DEFAULT 0,
    sent_count INTEGER NOT NULL DEFAULT 0,
    failed_count INTEGER NOT NULL DEFAULT 0,
    skipped_count INTEGER NOT NULL DEFAULT 0,
    scheduled_at TIMESTAMP WITH TIME ZONE,
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_email_campaigns_tenant ON email_campaigns(tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_campaigns_status ON email_campaigns(status, scheduled_at);

-- 4. Email Outreach Queue & Audit Logs
CREATE TABLE IF NOT EXISTS email_outreach_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    campaign_id UUID REFERENCES email_campaigns(id) ON DELETE CASCADE,
    lead_id UUID REFERENCES leads(id) ON DELETE SET NULL,
    recipient_email VARCHAR(255) NOT NULL,
    recipient_name VARCHAR(255),
    company_name VARCHAR(255),
    detected_website TEXT,
    website_status VARCHAR(50) NOT NULL DEFAULT 'no_website', -- 'valid_website' | 'unreachable_website' | 'no_website'
    routing_branch VARCHAR(50) NOT NULL, -- 'has_website' | 'no_website'
    template_name VARCHAR(255) NOT NULL,
    sender_id UUID REFERENCES email_sender_accounts(id) ON DELETE SET NULL,
    sender_email VARCHAR(255),
    subject VARCHAR(500),
    rendered_body TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'Queued', -- 'Queued', 'Sent', 'Failed', 'Skipped'
    retry_count INTEGER NOT NULL DEFAULT 0,
    max_retries INTEGER NOT NULL DEFAULT 2,
    provider_message_id VARCHAR(255),
    error_reason TEXT,
    next_attempt_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    sent_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_email_logs_tenant_created ON email_outreach_logs(tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_logs_campaign ON email_outreach_logs(campaign_id, status);
CREATE INDEX IF NOT EXISTS idx_email_logs_queue ON email_outreach_logs(status, next_attempt_at);
CREATE INDEX IF NOT EXISTS idx_email_logs_dedup ON email_outreach_logs(tenant_id, LOWER(recipient_email), routing_branch, status);

-- 5. Seed Default Conditional Branch Templates for All Existing Tenants
INSERT INTO email_campaign_templates (tenant_id, branch_key, name, subject, body_html)
SELECT
    id,
    'has_website',
    'Growth, UI & Marketing Pitch',
    'Quick UI, Growth & Digital Marketing Ideas for {{company_name}}',
    '<div style="font-family: Inter, Arial, sans-serif; color: #1e293b; line-height: 1.65; max-width: 600px;">
  <p>Hi {{contact_name}},</p>
  <p>I reviewed <strong>{{company_name}}</strong> and checked your website (<strong>{{website}}</strong>). You have a solid foundation, and with targeted UX &amp; marketing upgrades you can turn more visitors into daily inquiries.</p>
  <p>Our team helps businesses like yours accelerate growth across:</p>
  <ul>
    <li><strong>UI/UX &amp; Conversion Optimization:</strong> Modern layout polish, faster mobile load speed, and clearer lead-capture funnels.</li>
    <li><strong>Digital Marketing &amp; Performance Ads:</strong> Google Search, Maps visibility, and ROI-focused lead generation campaigns.</li>
    <li><strong>Social Media Marketing (SMM):</strong> High-converting reels, creative brand storytelling, and consistent audience growth.</li>
    <li><strong>Automation &amp; CRM Integrations:</strong> Instant WhatsApp/Email follow-ups so zero inquiries slip away.</li>
  </ul>
  <p>Would you be open to a quick 10-minute complimentary UI &amp; growth audit for <strong>{{website}}</strong> this week?</p>
  <p style="margin-top: 20px;">Best regards,<br/><strong>{{sender_name}}</strong></p>
  <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;"/>
  <p style="font-size: 12px; color: #64748b;">{{unsubscribe_note}}</p>
</div>'
FROM tenants
ON CONFLICT (tenant_id, branch_key) DO NOTHING;

INSERT INTO email_campaign_templates (tenant_id, branch_key, name, subject, body_html)
SELECT
    id,
    'no_website',
    'Web Development & Digital Launch Pitch',
    'Launch a High-Converting Website & Online Presence for {{company_name}}',
    '<div style="font-family: Inter, Arial, sans-serif; color: #1e293b; line-height: 1.65; max-width: 600px;">
  <p>Hi {{contact_name}},</p>
  <p>I came across <strong>{{company_name}}</strong> while researching growing businesses in {{city}} and noticed you currently do not have a dedicated website.</p>
  <p>Today, customers check Google and websites before calling or visiting. We help local and B2B businesses launch fast with our complete digital launch package:</p>
  <ul>
    <li><strong>Custom Website Development:</strong> Mobile-first, SEO-ready business website with WhatsApp &amp; Lead capture built in.</li>
    <li><strong>Digital Marketing &amp; Local SEO:</strong> Rank higher on Google Search &amp; Maps to drive consistent inbound calls.</li>
    <li><strong>Social Media Launch (SMM):</strong> Professional branding, social setup, and targeted local campaigns.</li>
    <li><strong>Ongoing Maintenance &amp; Support:</strong> Domain, SSL, hosting optimization, and rapid updates.</li>
  </ul>
  <p>Reply to this email if you would like to see 2–3 live website demos tailored for <strong>{{category}}</strong> businesses.</p>
  <p style="margin-top: 20px;">Best regards,<br/><strong>{{sender_name}}</strong></p>
  <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;"/>
  <p style="font-size: 12px; color: #64748b;">{{unsubscribe_note}}</p>
</div>'
FROM tenants
ON CONFLICT (tenant_id, branch_key) DO NOTHING;
