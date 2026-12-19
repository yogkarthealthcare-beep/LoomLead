-- Migration: 007_whatsapp_ai_maintenance_projects.sql
-- Description: Adds website mode targeting (has_website vs no_website) to chatbot templates and project conversion tracking to campaign logs

ALTER TABLE whatsapp_chatbot_templates
  ADD COLUMN IF NOT EXISTS target_website_mode VARCHAR(30) NOT NULL DEFAULT 'any';

ALTER TABLE whatsapp_campaign_logs
  ADD COLUMN IF NOT EXISTS project_type VARCHAR(120),
  ADD COLUMN IF NOT EXISTS project_status VARCHAR(50),
  ADD COLUMN IF NOT EXISTS converted_lead_id UUID REFERENCES leads(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_wa_templates_mode ON whatsapp_chatbot_templates(tenant_id, target_website_mode);
