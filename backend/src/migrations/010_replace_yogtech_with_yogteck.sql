-- Migration: 010_replace_yogtech_with_yogteck.sql
-- Description: Replaces YogTech / yogtech branding and email with YogTeck / yogteck across all stored WhatsApp chatbot templates

UPDATE whatsapp_chatbot_templates
SET
  name = REPLACE(REPLACE(name, 'YogTech', 'YogTeck'), 'yogtech', 'yogteck'),
  website_flow_blueprint = REPLACE(REPLACE(website_flow_blueprint, 'YogTech', 'YogTeck'), 'yogtech', 'yogteck'),
  message_template = REPLACE(REPLACE(message_template, 'YogTech', 'YogTeck'), 'yogtech', 'yogteck'),
  chatbot_menu_json = REPLACE(REPLACE(chatbot_menu_json::text, 'YogTech', 'YogTeck'), 'yogtech', 'yogteck')::jsonb,
  updated_at = CURRENT_TIMESTAMP
WHERE message_template ILIKE '%yogtech%'
   OR website_flow_blueprint ILIKE '%yogtech%'
   OR chatbot_menu_json::text ILIKE '%yogtech%'
   OR name ILIKE '%yogtech%';
