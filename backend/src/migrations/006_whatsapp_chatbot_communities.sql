-- Migration: 006_whatsapp_chatbot_communities.sql
-- Description: Adds multi-tenant WhatsApp Communities, Customizable Website Architect Chatbot Templates, and Zero-API Outreach Logs

-- 1. WhatsApp Communities / Target Broadcast Groups (e.g. Pharma Community, Medical Community)
CREATE TABLE IF NOT EXISTS whatsapp_communities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    category_tag VARCHAR(100) DEFAULT 'General',
    description TEXT,
    default_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_wa_communities_tenant ON whatsapp_communities(tenant_id);

-- 2. Members assigned to a WhatsApp Community (works for both Google Maps prospects and imported CRM leads)
CREATE TABLE IF NOT EXISTS whatsapp_community_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    community_id UUID NOT NULL REFERENCES whatsapp_communities(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    lead_id UUID REFERENCES leads(id) ON DELETE SET NULL,
    business_name VARCHAR(255) NOT NULL,
    phone VARCHAR(50) NOT NULL,
    normalized_phone VARCHAR(50) NOT NULL,
    category VARCHAR(120) DEFAULT 'Business',
    city VARCHAR(120),
    website TEXT,
    added_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(community_id, normalized_phone)
);

CREATE INDEX IF NOT EXISTS idx_wa_community_members_comm ON whatsapp_community_members(community_id);
CREATE INDEX IF NOT EXISTS idx_wa_community_members_tenant ON whatsapp_community_members(tenant_id);

-- 3. Customizable Chatbot & Website Architecture Templates per Tenant
CREATE TABLE IF NOT EXISTS whatsapp_chatbot_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    category_match VARCHAR(120) NOT NULL DEFAULT 'All',
    website_flow_blueprint TEXT NOT NULL,
    message_template TEXT NOT NULL,
    chatbot_menu_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_wa_templates_tenant ON whatsapp_chatbot_templates(tenant_id);

-- 4. Zero-API WhatsApp Campaign & Chatbot Launch Logs
CREATE TABLE IF NOT EXISTS whatsapp_campaign_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    community_id UUID REFERENCES whatsapp_communities(id) ON DELETE SET NULL,
    lead_id UUID REFERENCES leads(id) ON DELETE SET NULL,
    business_name VARCHAR(255),
    phone VARCHAR(50) NOT NULL,
    category VARCHAR(120),
    rendered_message TEXT NOT NULL,
    launch_method VARCHAR(50) NOT NULL DEFAULT 'whatsapp_web',
    status VARCHAR(30) NOT NULL DEFAULT 'launched',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_wa_campaign_logs_tenant ON whatsapp_campaign_logs(tenant_id, created_at DESC);
