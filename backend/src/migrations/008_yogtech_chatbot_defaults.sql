-- Migration: 008_yogtech_chatbot_defaults.sql
-- Description: Refreshes built-in default WhatsApp chatbot templates with YogTech Business Solution branding (Phone/WhatsApp: 8299 209905, Email: yogtech@gmail.com)

UPDATE whatsapp_chatbot_templates
SET
  website_flow_blueprint =
    E'1. Domain, DNS & SSL Renewal Shield (No Expiry Risk)\n' ||
    E'2. Server / Hosting Speed Optimization & Downtime Fix\n' ||
    E'3. Website UI Changes, Content Updates & Bug Resolution\n' ||
    E'4. Monthly Backup, Security Patching & Management Tasks\n' ||
    E'5. WhatsApp AI Lead Chatbot Integration on {{domain_name}}',
  message_template =
    E'Namaste {{business_name}} Team! 👋\n\n' ||
    E'*YogTech Business Solution* aapko aapki website *{{domain_name}}* ke liye best & reasonable price par complete *Web Solutions* provide karata hai ({{category}}, {{city}}).\n\n' ||
    E'Agar aapki website mein koi bhi problem aa rahi hai — jaise *Domain/Server issue, Website Renewal, Slow Loading, ya Design/Content Changes* — toh hum complete Maintenance & Management support dete hain:\n\n' ||
    E'🛠️ *YogTech Web Solutions for {{domain_name}}:*\n{{website_flow}}\n\n' ||
    E'📞 Call / 📱 WhatsApp: *8299 209905*\n' ||
    E'📧 Email: *yogtech@gmail.com*\n\n' ||
    E'🤖 *Reply karein ya apni requirement likhein:*\n{{chatbot_menu}}',
  chatbot_menu_json = '[
    {"key":"1","label":"Domain / Server / Hosting Issue Fix Karwana Hai","reply":"Bilkul! YogTech Business Solution {{domain_name}} ke Domain DNS, SSL aur Server speed/downtime issues ko best price mein fix kar dega. Call/WhatsApp: 8299 209905 | Email: yogtech@gmail.com"},
    {"key":"2","label":"Website Renewal, Updates ya Design Changes Chahiye","reply":"Great! Hum {{domain_name}} ka yearly renewal management, design changes aur monthly maintenance AMC uchit keemat par karte hain. Contact: 8299 209905"},
    {"key":"3","label":"YogTech Team se Call / Free Website Audit Book Karein","reply":"Done! YogTech Business Solution se hamare Web Architect aaj aapko 8299 209905 se call/WhatsApp karke {{domain_name}} par discuss karenge."}
  ]'::jsonb,
  updated_at = CURRENT_TIMESTAMP
WHERE name = 'Existing Website Maintenance, Domain/Server & Renewal Care';

UPDATE whatsapp_chatbot_templates
SET
  message_template =
    E'Namaste {{business_name}}! 🙏\n\n' ||
    E'*YogTech Business Solution* aapko aapki pharma/medical website *{{domain_name}}* ke liye uchit keemat (best price) par complete *Web Solutions, Domain/Server Support & Maintenance* provide karata hai.\n\n' ||
    E'🔧 *Maintenance & Upgrade Plan for {{domain_name}}:*\n{{website_flow}}\n\n' ||
    E'📞 Call / 📱 WhatsApp: *8299 209905*\n' ||
    E'📧 Email: *yogtech@gmail.com*\n\n' ||
    E'🤖 *Reply karke turant help paayein:*\n{{chatbot_menu}}',
  updated_at = CURRENT_TIMESTAMP
WHERE name = 'Pharma & Medical Existing Website AMC & Upgrades';

UPDATE whatsapp_chatbot_templates
SET
  website_flow_blueprint =
    E'1. Free Premade Starter Website OR Custom Brand Website\n' ||
    E'2. Medicine / Product Catalog & Stock Showcase\n' ||
    E'3. Instant WhatsApp Order & Prescription Inquiry Bot\n' ||
    E'4. Mobile & Internet Services + Google Maps Integration\n' ||
    E'5. Complete Domain, Hosting & Ongoing Support',
  message_template =
    E'Namaste {{business_name}} Team! 🙏\n\n' ||
    E'{{city}} mein apne {{category}} business ko tezi se grow karne ke liye *YogTech Business Solution* ke saath judein!\n' ||
    E'Hum aapke liye *Free Premade Website* aur *Custom Website* dono banate hain, aur saath hi *Mobile & Internet Services* aur complete Web Solutions uchit keemat par provide karate hain:\n\n' ||
    E'🌐 *Recommended Website Flow for {{business_name}}:*\n{{website_flow}}\n\n' ||
    E'📞 Call / 📱 WhatsApp: *8299 209905*\n' ||
    E'📧 Email: *yogtech@gmail.com*\n\n' ||
    E'🤖 *Quick Chatbot Menu (Reply with number):*\n{{chatbot_menu}}',
  updated_at = CURRENT_TIMESTAMP
WHERE name = 'Pharma & Medical Website Architect (New Build)';

UPDATE whatsapp_chatbot_templates
SET
  website_flow_blueprint =
    E'1. Free Premade Website OR Custom Business Website\n' ||
    E'2. Core Services / Products Showcase & Trust Badges\n' ||
    E'3. Smart Lead Capture + Direct WhatsApp Inquiry Button\n' ||
    E'4. Mobile & Internet Services + City SEO Integration\n' ||
    E'5. Best Price Web Solutions + Ongoing Support',
  message_template =
    E'Namaste {{business_name}}! 👋\n\n' ||
    E'Apne {{category}} business ko {{city}} mein tezi se grow karne ke liye *YogTech Business Solution* ke saath judein!\n' ||
    E'Hum *Free Premade Website* aur *Custom Website* dono banate hain, aur iske alawa *Mobile & Internet Services* bhi uchit keemat par provide karate hain:\n\n' ||
    E'📐 *Suggested Website Flow:*\n{{website_flow}}\n\n' ||
    E'📞 Call / 📱 WhatsApp: *8299 209905*\n' ||
    E'📧 Email: *yogtech@gmail.com*\n\n' ||
    E'🤖 *Reply with 1, 2 or 3:*\n{{chatbot_menu}}',
  updated_at = CURRENT_TIMESTAMP
WHERE name = 'Universal B2B Website Development Architect';

UPDATE whatsapp_chatbot_templates
SET
  message_template =
    E'Hello {{business_name}}! 🏥\n\n' ||
    E'{{city}} mein apne {{category}} business ko online grow karne ke liye *YogTech Business Solution* ke saath judein!\n' ||
    E'Hum *Free Premade Website* aur *Custom Website* dono banate hain, aur *Mobile & Internet Services* ke saath complete Web Solutions uchit keemat par dete hain:\n\n' ||
    E'{{website_flow}}\n\n' ||
    E'📞 Call / 📱 WhatsApp: *8299 209905*\n' ||
    E'📧 Email: *yogtech@gmail.com*\n\n' ||
    E'🤖 *Reply karke turant details paayein:*\n{{chatbot_menu}}',
  updated_at = CURRENT_TIMESTAMP
WHERE name = 'Hospital, Clinic & Dental Care Flow';

UPDATE whatsapp_chatbot_templates
SET
  message_template =
    E'Namaste {{business_name}}! 🎓\n\n' ||
    E'{{city}} mein apne coaching business ko grow karne ke liye *YogTech Business Solution* ke saath judein!\n' ||
    E'Hum *Free Premade Website* aur *Custom Website* dono banate hain, saath hi *Mobile & Internet Services* bhi provide karate hain:\n\n' ||
    E'🚀 *{{business_name}} Website & Admission Flow:*\n{{website_flow}}\n\n' ||
    E'📞 Call / 📱 WhatsApp: *8299 209905*\n' ||
    E'📧 Email: *yogtech@gmail.com*\n\n' ||
    E'🤖 *Chatbot Options (Number reply karein):*\n{{chatbot_menu}}',
  updated_at = CURRENT_TIMESTAMP
WHERE name = 'Coaching Institute & Education Portal';

UPDATE whatsapp_chatbot_templates
SET
  message_template =
    E'Hello {{business_name}} Team! 🏢\n\n' ||
    E'{{city}} mein apne Real Estate business ko grow karne ke liye *YogTech Business Solution* ke saath judein! Hum *Free Premade Website* aur *Custom Website* dono banate hain, aur *Mobile & Internet Services* bhi provide karate hain:\n\n' ||
    E'🏗️ *Recommended Architecture Flow:*\n{{website_flow}}\n\n' ||
    E'📞 Call / 📱 WhatsApp: *8299 209905*\n' ||
    E'📧 Email: *yogtech@gmail.com*\n\n' ||
    E'🤖 *Reply karein:*\n{{chatbot_menu}}',
  updated_at = CURRENT_TIMESTAMP
WHERE name = 'Real Estate & Property Lead Funnel';
