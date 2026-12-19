-- Migration: 009_remove_asterisks_from_whatsapp_templates.sql
-- Description: Removes markdown asterisks (*) from WhatsApp chatbot templates and blueprints for clean plain-text messages

UPDATE whatsapp_chatbot_templates
SET
  message_template = REPLACE(message_template, '*', ''),
  website_flow_blueprint = REPLACE(website_flow_blueprint, '*', ''),
  updated_at = CURRENT_TIMESTAMP
WHERE message_template LIKE '%*%' OR website_flow_blueprint LIKE '%*%';
