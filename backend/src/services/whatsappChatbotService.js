const axios = require('axios');
const db = require('../config/db');
const hygieneService = require('./hygieneService');
const suppressionService = require('./suppressionService');
const scoringService = require('./scoringService');
const scoringQueue = require('./scoringQueue');

const YOGTECH_CONTACT_BLOCK =
  '📞 Call / 📱 WhatsApp: *8299 209905*\n' +
  '📧 Email: *yogtech@gmail.com*';

const DEFAULT_BLUEPRINTS = [
  {
    name: 'Existing Website Maintenance, Domain/Server & Renewal Care',
    category_match: 'Existing Website',
    target_website_mode: 'has_website',
    website_flow_blueprint:
      '1. Domain, DNS & SSL Renewal Shield (No Expiry Risk)\n' +
      '2. Server / Hosting Speed Optimization & Downtime Fix\n' +
      '3. Website UI Changes, Content Updates & Bug Resolution\n' +
      '4. Monthly Backup, Security Patching & Management Tasks\n' +
      '5. WhatsApp AI Lead Chatbot Integration on {{domain_name}}',
    message_template:
      'Namaste {{business_name}} Team! 👋\n\n' +
      '*YogTech Business Solution* aapko aapki website *{{domain_name}}* ke liye best & reasonable price par complete *Web Solutions* provide karata hai ({{category}}, {{city}}).\n\n' +
      'Agar aapki website mein koi bhi problem aa rahi hai — jaise *Domain/Server issue, Website Renewal, Slow Loading, ya Design/Content Changes* — toh hum complete Maintenance & Management support dete hain:\n\n' +
      '🛠️ *YogTech Web Solutions for {{domain_name}}:*\n{{website_flow}}\n\n' +
      YOGTECH_CONTACT_BLOCK + '\n\n' +
      '🤖 *Reply karein ya apni requirement likhein:*\n{{chatbot_menu}}',
    chatbot_menu_json: [
      { key: '1', label: 'Domain / Server / Hosting Issue Fix Karwana Hai', reply: 'Bilkul! YogTech Business Solution {{domain_name}} ke Domain DNS, SSL aur Server speed/downtime issues ko best price mein fix kar dega. Call/WhatsApp: 8299 209905 | Email: yogtech@gmail.com' },
      { key: '2', label: 'Website Renewal, Updates ya Design Changes Chahiye', reply: 'Great! Hum {{domain_name}} ka yearly renewal management, design changes aur monthly maintenance AMC uchit keemat par karte hain. Contact: 8299 209905' },
      { key: '3', label: 'YogTech Team se Call / Free Website Audit Book Karein', reply: 'Done! YogTech Business Solution se hamare Web Architect aaj aapko 8299 209905 se call/WhatsApp karke {{domain_name}} par discuss karenge.' }
    ],
    is_default: true
  },
  {
    name: 'Pharma & Medical Existing Website AMC & Upgrades',
    category_match: 'Pharma / Medical',
    target_website_mode: 'has_website',
    website_flow_blueprint:
      '1. {{domain_name}} Domain & Hosting Renewal Protection\n' +
      '2. Medicine Catalog, Stock & Price Update Management\n' +
      '3. Server Speed Fix & SSL / Security Maintenance\n' +
      '4. WhatsApp Prescription Upload & Auto-Inquiry Bot\n' +
      '5. Monthly Backup & Best-Price Support SLA',
    message_template:
      'Namaste {{business_name}}! 🙏\n\n' +
      '*YogTech Business Solution* aapko aapki pharma/medical website *{{domain_name}}* ke liye uchit keemat (best price) par complete *Web Solutions, Domain/Server Support & Maintenance* provide karata hai.\n\n' +
      '🔧 *Maintenance & Upgrade Plan for {{domain_name}}:*\n{{website_flow}}\n\n' +
      YOGTECH_CONTACT_BLOCK + '\n\n' +
      '🤖 *Reply karke turant help paayein:*\n{{chatbot_menu}}',
    chatbot_menu_json: [
      { key: '1', label: 'Website Changes / Product Catalog Update', reply: 'YogTech Business Solution {{domain_name}} par naye medicines, distributor forms aur WhatsApp ordering feature 24-48 hours mein live kar deta hai. WhatsApp: 8299 209905' },
      { key: '2', label: 'Domain / Server Issue ya Renewal Support', reply: 'Hum aapke domain, hosting aur SSL renewal ka poora management reasonable price par handle karte hain. Call/WhatsApp: 8299 209905' },
      { key: '3', label: 'Agree & YogTech Project Call Schedule Karein', reply: 'Shukriya! YogTech Business Solution (8299 209905 / yogtech@gmail.com) aapke {{business_name}} maintenance project ke liye jald connect karega.' }
    ],
    is_default: false
  },
  {
    name: 'Pharma & Medical Website Architect (New Build)',
    category_match: 'Pharma / Medical',
    target_website_mode: 'no_website',
    website_flow_blueprint:
      '1. Free Premade Starter Website OR Custom Brand Website\n' +
      '2. Medicine / Product Catalog & Stock Showcase\n' +
      '3. Instant WhatsApp Order & Prescription Inquiry Bot\n' +
      '4. Mobile & Internet Services + Google Maps Integration\n' +
      '5. Complete Domain, Hosting & Ongoing Support',
    message_template:
      'Namaste {{business_name}} Team! 🙏\n\n' +
      '{{city}} mein apne {{category}} business ko tezi se grow karne ke liye *YogTech Business Solution* ke saath judein!\n' +
      'Hum aapke liye *Free Premade Website* aur *Custom Website* dono banate hain, aur saath hi *Mobile & Internet Services* aur complete Web Solutions uchit keemat par provide karate hain:\n\n' +
      '🌐 *Recommended Website Flow for {{business_name}}:*\n{{website_flow}}\n\n' +
      YOGTECH_CONTACT_BLOCK + '\n\n' +
      '🤖 *Quick Chatbot Menu (Reply with number):*\n{{chatbot_menu}}',
    chatbot_menu_json: [
      { key: '1', label: 'Free Premade Website / Custom Website Demo Dekhein', reply: 'Great! YogTech Business Solution aapke Pharma/Medical business ke liye Free Premade aur Custom Website dono options share kar raha hai. WhatsApp: 8299 209905' },
      { key: '2', label: 'Mobile, Internet Services & Website Pricing Jaanein', reply: 'Hum best reasonable price par Premade & Custom Websites ke saath Mobile & Internet Services provide karte hain. Contact: 8299 209905 | yogtech@gmail.com' },
      { key: '3', label: 'Call / WhatsApp Par Project Discuss Karein', reply: 'Done! YogTech Business Solution (8299 209905) se hamari team aaj aapko call karke {{business_name}} ke website flow par baat karegi.' }
    ],
    is_default: true
  },
  {
    name: 'Hospital, Clinic & Dental Care Flow',
    category_match: 'Healthcare / Clinic / Dental',
    target_website_mode: 'no_website',
    website_flow_blueprint:
      '1. Free Premade Clinic Layout OR Custom Hospital Website\n' +
      '2. Doctor Profile, Treatments & Specialization Showcase\n' +
      '3. 1-Click Appointment Slot Booking + WhatsApp Reminder\n' +
      '4. Mobile & Internet Services + Google Maps Integration\n' +
      '5. Patient Reviews & Complete Lead Follow-up Panel',
    message_template:
      'Hello {{business_name}}! 🏥\n\n' +
      '{{city}} mein apne {{category}} business ko online grow karne ke liye *YogTech Business Solution* ke saath judein!\n' +
      'Hum *Free Premade Website* aur *Custom Website* dono banate hain, aur *Mobile & Internet Services* ke saath complete Web Solutions uchit keemat par dete hain:\n\n' +
      '{{website_flow}}\n\n' +
      YOGTECH_CONTACT_BLOCK + '\n\n' +
      '🤖 *Reply karke turant details paayein:*\n{{chatbot_menu}}',
    chatbot_menu_json: [
      { key: '1', label: 'See Clinic Appointment Website Demo', reply: 'YogTech Business Solution aapke liye Free Premade aur Custom Clinic Appointment Website demo share kar raha hai! WhatsApp: 8299 209905' },
      { key: '2', label: 'Pricing, Mobile & Internet Services Info', reply: 'Best price par Clinic Website + Online Booking + Mobile & Internet Services available hain. Call: 8299 209905 | yogtech@gmail.com' },
      { key: '3', label: 'Talk to YogTech Web Expert', reply: 'Thank you! YogTech team (8299 209905) aapko jald hi call karegi.' }
    ],
    is_default: false
  },
  {
    name: 'Coaching Institute & Education Portal',
    category_match: 'Coaching / Education',
    target_website_mode: 'no_website',
    website_flow_blueprint:
      '1. Free Premade Coaching Template OR Custom Portal\n' +
      '2. Courses, Batches & Toppers Results Showcase\n' +
      '3. Free Demo Class Registration + WhatsApp Follow-up\n' +
      '4. Mobile & Internet Services + Student Lead Form\n' +
      '5. Campus Tour, Faculty Bio & Admission CRM',
    message_template:
      'Namaste {{business_name}}! 🎓\n\n' +
      '{{city}} mein apne coaching business ko grow karne ke liye *YogTech Business Solution* ke saath judein!\n' +
      'Hum *Free Premade Website* aur *Custom Website* dono banate hain, saath hi *Mobile & Internet Services* bhi provide karate hain:\n\n' +
      '🚀 *{{business_name}} Website & Admission Flow:*\n{{website_flow}}\n\n' +
      YOGTECH_CONTACT_BLOCK + '\n\n' +
      '🤖 *Chatbot Options (Number reply karein):*\n{{chatbot_menu}}',
    chatbot_menu_json: [
      { key: '1', label: 'View Coaching Website Demo (Premade / Custom)', reply: 'YogTech Business Solution ke paas Coaching Institutes ke liye Free Premade aur Custom Website dono options ready hain. WhatsApp: 8299 209905' },
      { key: '2', label: 'Check Best Price & Mobile/Internet Services', reply: 'Reasonable price par Coaching Website + Admission Bot + Mobile & Internet Services ke liye call karein: 8299 209905 | yogtech@gmail.com' },
      { key: '3', label: 'Book Free Strategy Call', reply: 'Shukriya! YogTech Business Solution (8299 209905) aapse jald connect karega.' }
    ],
    is_default: false
  },
  {
    name: 'Real Estate & Property Lead Funnel',
    category_match: 'Real Estate',
    target_website_mode: 'no_website',
    website_flow_blueprint:
      '1. Free Premade Property Showcase OR Custom Website\n' +
      '2. Interactive Floor Plan & Brochure Download Gate\n' +
      '3. Site Visit Booking + Instant WhatsApp Location Pin\n' +
      '4. Mobile & Internet Services + RERA Trust Badges\n' +
      '5. Automated Buyer Qualification & CRM Sync',
    message_template:
      'Hello {{business_name}} Team! 🏢\n\n' +
      '{{city}} mein apne Real Estate business ko grow karne ke liye *YogTech Business Solution* ke saath judein! Hum *Free Premade Website* aur *Custom Website* dono banate hain, aur *Mobile & Internet Services* bhi provide karate hain:\n\n' +
      '🏗️ *Recommended Architecture Flow:*\n{{website_flow}}\n\n' +
      YOGTECH_CONTACT_BLOCK + '\n\n' +
      '🤖 *Reply karein:*\n{{chatbot_menu}}',
    chatbot_menu_json: [
      { key: '1', label: 'See Real Estate Premade / Custom Website Demo', reply: 'YogTech Business Solution aapke liye Real Estate Website Demo bhej raha hai! WhatsApp: 8299 209905' },
      { key: '2', label: 'Website, Mobile & Internet Services Pricing', reply: 'Best price packages ke liye call/WhatsApp karein: 8299 209905 | yogtech@gmail.com' },
      { key: '3', label: 'Request Callback from YogTech', reply: 'Aapka callback schedule ho gaya hai! Contact: 8299 209905' }
    ],
    is_default: false
  },
  {
    name: 'Universal B2B Website Development Architect',
    category_match: 'All',
    target_website_mode: 'no_website',
    website_flow_blueprint:
      '1. Free Premade Website OR Custom Business Website\n' +
      '2. Core Services / Products Showcase & Trust Badges\n' +
      '3. Smart Lead Capture + Direct WhatsApp Inquiry Button\n' +
      '4. Mobile & Internet Services + City SEO Integration\n' +
      '5. Best Price Web Solutions + Ongoing Support',
    message_template:
      'Namaste {{business_name}}! 👋\n\n' +
      'Apne {{category}} business ko {{city}} mein tezi se grow karne ke liye *YogTech Business Solution* ke saath judein!\n' +
      'Hum *Free Premade Website* aur *Custom Website* dono banate hain, aur iske alawa *Mobile & Internet Services* bhi uchit keemat par provide karate hain:\n\n' +
      '📐 *Suggested Website Flow:*\n{{website_flow}}\n\n' +
      YOGTECH_CONTACT_BLOCK + '\n\n' +
      '🤖 *Reply with 1, 2 or 3:*\n{{chatbot_menu}}',
    chatbot_menu_json: [
      { key: '1', label: 'Free Premade & Custom Website Demo Dekhein', reply: 'Awesome! YogTech Business Solution aapke {{category}} business ke liye Free Premade aur Custom Website options bhej raha hai. WhatsApp: 8299 209905' },
      { key: '2', label: 'Mobile, Internet Services & Web Package Jaanein', reply: 'YogTech Business Solution uchit keemat par Web Solutions + Mobile & Internet Services provide karata hai. Email: yogtech@gmail.com | Call: 8299 209905' },
      { key: '3', label: 'YogTech Team se Call par Discuss Karein', reply: 'Zaroor! YogTech Business Solution (8299 209905) aapse jald sampark karega.' }
    ],
    is_default: false
  }
];

class WhatsappChatbotService {
  /**
   * Ensure tenant has all built-in templates (including both no_website & has_website modes)
   */
  async ensureTenantDefaults(tenantId) {
    if (!tenantId) return;
    const existingRes = await db.query(
      `SELECT name FROM whatsapp_chatbot_templates WHERE tenant_id = $1`,
      [tenantId]
    );
    const existingNames = new Set(existingRes.rows.map(r => r.name));

    for (const tpl of DEFAULT_BLUEPRINTS) {
      if (existingNames.has(tpl.name)) continue;
      await db.query(
        `INSERT INTO whatsapp_chatbot_templates 
         (tenant_id, name, category_match, target_website_mode, website_flow_blueprint, message_template, chatbot_menu_json, is_default)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          tenantId,
          tpl.name,
          tpl.category_match,
          tpl.target_website_mode || 'any',
          tpl.website_flow_blueprint,
          tpl.message_template,
          JSON.stringify(tpl.chatbot_menu_json),
          tpl.is_default
        ]
      );
    }
  }

  extractDomainName(websiteUrl) {
    if (!websiteUrl || websiteUrl === 'N/A') return '';
    try {
      const normalized = /^https?:\/\//i.test(websiteUrl) ? websiteUrl : `https://${websiteUrl}`;
      const host = new URL(normalized).hostname.replace(/^www\./i, '');
      return host || websiteUrl;
    } catch {
      return String(websiteUrl).replace(/^https?:\/\/(www\.)?/i, '').split('/')[0];
    }
  }

  formatWhatsappNumber(rawPhone) {
    if (!rawPhone) return '';
    const digits = String(rawPhone).replace(/[^\d]/g, '');
    if (digits.length === 10) return `91${digits}`;
    if (digits.startsWith('0') && digits.length === 11) return `91${digits.slice(1)}`;
    return digits;
  }

  /**
   * Smart template matcher that separates Existing Website (Maintenance/Domain/Renewal)
   * vs No Website (New Website Build & Architecture Pitch)
   */
  findMatchingTemplate(category = '', templates = [], hasWebsite = false) {
    const cat = (category || '').toLowerCase();
    const desiredMode = hasWebsite ? 'has_website' : 'no_website';

    // 1. Exact mode + matching category keywords
    const modeTemplates = templates.filter(
      t => t.target_website_mode === desiredMode || t.target_website_mode === 'any'
    );
    const pool = modeTemplates.length > 0 ? modeTemplates : templates;

    for (const tpl of pool) {
      if (tpl.target_website_mode !== desiredMode) continue;
      const keywords = (tpl.category_match || '')
        .toLowerCase()
        .split(/[/,&]+/)
        .map(s => s.trim())
        .filter(Boolean);
      if (keywords.some(k => !['all', 'existing website'].includes(k) && cat.includes(k))) {
        return tpl;
      }
    }

    // 2. If lead has website, fall back to Existing Website Maintenance template
    if (hasWebsite) {
      const maintTpl = templates.find(t => t.target_website_mode === 'has_website');
      if (maintTpl) return maintTpl;
    }

    // 3. Otherwise match category among all/no_website templates
    for (const tpl of pool) {
      const keywords = (tpl.category_match || '')
        .toLowerCase()
        .split(/[/,&]+/)
        .map(s => s.trim())
        .filter(Boolean);
      if (keywords.some(k => !['all', 'existing website'].includes(k) && cat.includes(k))) {
        return tpl;
      }
    }

    return templates.find(t => t.category_match === 'All') || templates[0] || DEFAULT_BLUEPRINTS[0];
  }

  renderContactMessage(contact, options = {}) {
    const businessName = contact.business_name || contact.company_name || contact.name || 'Business Partner';
    const category = contact.category || 'Business';
    const city = contact.city || 'your city';
    const phone = contact.phone || '';
    const hasWebsite = Boolean(contact.website && String(contact.website).trim() && contact.website !== 'N/A');
    const domainName = hasWebsite ? this.extractDomainName(contact.website) : 'your business website';
    const websiteStatus = hasWebsite
      ? `aapki website ${domainName} ke maintenance, domain/server & upgrades ke liye`
      : 'abhi aapki dedicated website list nahi hai';

    const menuItems = Array.isArray(options.chatbot_menu_json) ? options.chatbot_menu_json : [];
    const menuText = menuItems.length > 0
      ? menuItems.map(m => `*${m.key}.* ${m.label}`).join('\n')
      : '*1.* Website Flow & Demo Dekhein\n*2.* Package & Pricing\n*3.* Free Call Back';

    const flowBlueprint = options.website_flow_blueprint || DEFAULT_BLUEPRINTS[6].website_flow_blueprint;
    const rawTemplate = options.message_template || DEFAULT_BLUEPRINTS[6].message_template;

    return rawTemplate
      .replace(/\{\{website_flow\}\}/gi, flowBlueprint)
      .replace(/\{\{chatbot_menu\}\}/gi, menuText)
      .replace(/\{\{business_name\}\}/gi, businessName)
      .replace(/\{\{name\}\}/gi, businessName)
      .replace(/\{\{category\}\}/gi, category)
      .replace(/\{\{city\}\}/gi, city)
      .replace(/\{\{phone\}\}/gi, phone)
      .replace(/\{\{domain_name\}\}/gi, domainName)
      .replace(/\{\{website_status\}\}/gi, websiteStatus)
      .replace(/\{\{website\}\}/gi, hasWebsite ? contact.website : 'No Website');
  }

  buildWhatsappLinks(rawPhone, messageText) {
    const waPhone = this.formatWhatsappNumber(rawPhone);
    const encoded = encodeURIComponent(messageText || '');
    return {
      wa_phone: waPhone,
      whatsapp_web_url: waPhone ? `https://web.whatsapp.com/send?phone=${waPhone}&text=${encoded}` : '',
      wa_me_url: waPhone ? `https://wa.me/${waPhone}?text=${encoded}` : ''
    };
  }

  // =========================================================================
  // AI PITCH CUSTOMIZER & CONVERSATIONAL AI CHATBOT ENGINE
  // =========================================================================

  async aiCustomizePitch(contact = {}, goalPrompt = '') {
    const businessName = contact.business_name || contact.company_name || 'Your Business';
    const category = contact.category || 'Business';
    const city = contact.city || 'your city';
    const hasWebsite = Boolean(contact.website && String(contact.website).trim() && contact.website !== 'N/A');
    const domainName = hasWebsite ? this.extractDomainName(contact.website) : '';
    const goal = (goalPrompt || '').trim();

    // Try real LLM if AI_API_KEY is configured and not a placeholder
    const apiKey = process.env.AI_API_KEY;
    const apiEndpoint = process.env.AI_API_ENDPOINT;
    if (apiKey && !apiKey.includes('your_ai_api_key') && apiEndpoint) {
      try {
        const promptText = `You are a WhatsApp B2B Sales & Website Solutions Architect writing in natural Hinglish.
Business: ${businessName}, Category: ${category}, City: ${city}, Website: ${hasWebsite ? domainName : 'NONE (No Website)'}.
User Custom Goal: ${goal || (hasWebsite ? 'Website maintenance, domain/server fixes, renewal, and redesign changes' : 'Build a brand new website with business flow architecture and lead capture')}.
Return ONLY valid JSON with keys:
- "website_flow_blueprint": 5 numbered bullet lines
- "message_template": concise WhatsApp pitch using placeholders {{business_name}}, {{city}}, {{category}}, ${hasWebsite ? '{{domain_name}}, ' : ''}{{website_flow}}, {{chatbot_menu}}
- "chatbot_menu_json": array of 3 objects { "key": "1", "label": "...", "reply": "..." }`;

        const llmRes = await axios.post(`${apiEndpoint}?key=${apiKey}`, {
          contents: [{ parts: [{ text: promptText }] }]
        }, { timeout: 9000 });

        const rawText = llmRes.data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const jsonMatch = rawText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          if (parsed.message_template && parsed.website_flow_blueprint) {
            return {
              mode: hasWebsite ? 'has_website' : 'no_website',
              source: 'llm',
              ...parsed
            };
          }
        }
      } catch (err) {
        console.warn('AI external endpoint fallback to smart synthesizer:', err.message);
      }
    }

    // Smart Built-in AI Pitch Synthesizer (always works reliably with YogTech Business Solution branding)
    if (hasWebsite) {
      const focusNote = goal ? `\n🎯 *Special Focus:* ${goal}\n` : '';
      return {
        mode: 'has_website',
        source: 'smart_ai',
        website_flow_blueprint:
          `1. ${domainName} Domain, DNS & SSL Renewal Shield\n` +
          `2. Server / Hosting Performance & Error Resolution\n` +
          `3. Custom UI/Content Changes & New Feature Updates\n` +
          `4. Monthly Management Tasks, Backups & Uptime Monitoring\n` +
          `5. WhatsApp AI Lead Bot Setup for ${category}`,
        message_template:
          `Namaste {{business_name}} Team! 👋\n\n` +
          `*YogTech Business Solution* aapko aapki website *{{domain_name}}* ke liye best & reasonable price par complete *Web Solutions* provide karata hai.${focusNote}\n` +
          `Agar *{{domain_name}}* par Domain/Server issue, Website Renewal, speed slow hona, ya koi bhi design/content change karwana ho, toh hum complete *Website Maintenance & Management* cover karte hain:\n\n` +
          `🛠️ *YogTech Web Solutions for {{domain_name}}:*\n{{website_flow}}\n\n` +
          YOGTECH_CONTACT_BLOCK + `\n\n` +
          `🤖 *WhatsApp AI Assistant (Reply karein):*\n{{chatbot_menu}}`,
        chatbot_menu_json: [
          { key: '1', label: `Fix Domain / Server Issue on ${domainName}`, reply: `Sure! YogTech Business Solution ${domainName} ka DNS, SSL aur server log audit karke best price par fix kar dega. Call/WhatsApp: 8299 209905` },
          { key: '2', label: `Website Renewal & Monthly Maintenance (AMC)`, reply: `YogTech Business Solution uchit keemat par domain/hosting renewal tracking, backups aur unlimited content updates provide karata hai. Email: yogtech@gmail.com | Call: 8299 209905` },
          { key: '3', label: `Website Changes Discuss Karein (Agree / Book Call)`, reply: `Awesome! YogTech Business Solution (8299 209905) ${businessName} ke changes aur maintenance scope ko cover karne ke liye aaj call par connect karega.` }
        ]
      };
    }

    const focusNote = goal ? `\n🎯 *Custom Highlight:* ${goal}\n` : '';
    return {
      mode: 'no_website',
      source: 'smart_ai',
      website_flow_blueprint:
        `1. Free Premade Website OR Custom ${category} Website\n` +
        `2. Service / Catalog Pages Built for ${city} Customers\n` +
        `3. Direct WhatsApp Inquiry & Automated Lead Qualification\n` +
        `4. Mobile & Internet Services + Google Maps Integration\n` +
        `5. Best Price Web Solutions + Maintenance Support`,
      message_template:
        `Namaste {{business_name}}! 🚀\n\n` +
        `Apne {{category}} business ko {{city}} mein grow karne ke liye *YogTech Business Solution* ke saath judein!${focusNote}\n` +
        `Hum *Free Premade Website* aur *Custom Website* dono banate hain, aur iske alawa *Mobile & Internet Services* bhi uchit keemat par provide karate hain:\n\n` +
        `🌐 *Custom Website Flow:*\n{{website_flow}}\n\n` +
        YOGTECH_CONTACT_BLOCK + `\n\n` +
        `🤖 *AI Chatbot Options (Number reply karein):*\n{{chatbot_menu}}`,
      chatbot_menu_json: [
        { key: '1', label: 'Free Premade & Custom Website Demo Dekhein', reply: `YogTech Business Solution aapke ${category} business ke liye Free Premade aur Custom Website dono options share kar raha hai! WhatsApp: 8299 209905` },
        { key: '2', label: 'Mobile, Internet Services & Web Package Jaanein', reply: `Hum uchit keemat par Premade/Custom Websites ke saath Mobile & Internet Services bhi provide karate hain. Email: yogtech@gmail.com | Call: 8299 209905` },
        { key: '3', label: 'Yes, Interested! Book YogTech Project Call', reply: `Badhiya! YogTech Business Solution (8299 209905) ${businessName} ke project ko start karne ke liye aapse call par connect kar raha hai.` }
      ]
    };
  }

  /**
   * Conversational AI Chatbot Reply Engine:
   * Handles both numeric menu choices (1, 2, 3) and natural customer replies
   * about domain, server, renewal, changes, pricing, or agreement/conversion.
   */
  async aiChatReply(contact = {}, userMessage = '', menuOptions = []) {
    const msg = (userMessage || '').trim();
    const lower = msg.toLowerCase();
    const businessName = contact.business_name || 'your business';
    const hasWebsite = Boolean(contact.website && String(contact.website).trim() && contact.website !== 'N/A');
    const domainName = hasWebsite ? this.extractDomainName(contact.website) : 'your new website';

    // 1. Check agreement / project confirmation intent
    const agreeKeywords = ['yes', 'haan', 'ha', 'ok', 'okay', 'agree', 'done', 'start', 'interested', 'karna hai', 'banao', 'karwao', 'book', 'confirm', 'chahiye', 'proceed', 'finalize'];
    const isAgreed = agreeKeywords.some(k => lower.includes(k));

    // 2. Check exact menu key/label match
    const matchedOption = (Array.isArray(menuOptions) ? menuOptions : []).find(
      opt => String(opt.key).toLowerCase() === lower || (opt.label && opt.label.toLowerCase() === lower)
    );

    if (matchedOption) {
      const rendered = String(matchedOption.reply || '')
        .replace(/\{\{business_name\}\}/gi, businessName)
        .replace(/\{\{domain_name\}\}/gi, domainName)
        .replace(/\{\{category\}\}/gi, contact.category || 'Business')
        .replace(/\{\{city\}\}/gi, contact.city || 'your city')
        .replace(/\{\{phone\}\}/gi, contact.phone || '');

      return {
        reply: rendered,
        agreed: isAgreed || String(matchedOption.key) === '3',
        suggested_project_type: hasWebsite ? 'Website Maintenance & AMC' : 'New Website Development',
        suggested_budget: hasWebsite ? 5999 : 8999
      };
    }

    // 3. Topic-based intelligent AI responses (YogTech Business Solution)
    if (/(domain|dns|ssl|hosting|server|down|error|slow|expire|renewal)/i.test(lower)) {
      return {
        reply: `Samajh gaya! YogTech Business Solution ${domainName} ke Domain, Hosting/Server ya SSL Renewal issue ko priority par best price mein fix karega. Call/WhatsApp: 8299 209905 | Email: yogtech@gmail.com. Kya main aapka project confirm karke hamare engineer ka call schedule kar doon?`,
        agreed: isAgreed,
        suggested_project_type: 'Domain, Server & Renewal Fix',
        suggested_budget: 4999
      };
    }

    if (/(change|update|redesign|edit|maintain|maintenance|amc|support|manage|page|feature)/i.test(lower)) {
      return {
        reply: `Bilkul! YogTech Business Solution ${domainName} par design changes, content updates aur regular management tasks uchit keemat par Monthly AMC mein cover karta hai. Call/WhatsApp: 8299 209905. Kya hum iska scope finalize karein?`,
        agreed: isAgreed,
        suggested_project_type: 'Website Changes & Maintenance AMC',
        suggested_budget: 6999
      };
    }

    if (/(mobile|internet|premade|free|custom|service)/i.test(lower)) {
      return {
        reply: `YogTech Business Solution Free Premade Website aur Custom Business Website dono banata hai, aur saath hi Mobile & Internet Services bhi best price par provide karata hai! Direct sampark: 8299 209905 | yogtech@gmail.com`,
        agreed: isAgreed,
        suggested_project_type: 'Custom / Premade Website & Mobile/Internet Services',
        suggested_budget: 6999
      };
    }

    if (/(price|cost|kitna|rate|charge|package|budget|quote|fees)/i.test(lower)) {
      return {
        reply: hasWebsite
          ? `YogTech Business Solution ${domainName} ke liye uchit keemat (best price) par Web Solutions provide karata hai — One-Time Fix ya Monthly Maintenance AMC dono available hain. Direct baat karein: 8299 209905 | yogtech@gmail.com`
          : `YogTech Business Solution mein Free Premade Website starter option ke saath Custom Website & Mobile/Internet Services sabse uchit keemat par milte hain! Direct Call/WhatsApp: 8299 209905 | yogtech@gmail.com`,
        agreed: isAgreed,
        suggested_project_type: hasWebsite ? 'Website Maintenance & AMC' : 'New Website Development',
        suggested_budget: hasWebsite ? 5999 : 8999
      };
    }

    if (isAgreed) {
      return {
        reply: `Awesome ${businessName} Team! 🎉 YogTech Business Solution (8299 209905 / yogtech@gmail.com) ke saath aapka project confirm ho gaya hai. Hamare Web Architect aaj aapse connect karke kaam start karenge!`,
        agreed: true,
        suggested_project_type: hasWebsite ? 'Website Maintenance, Domain & Changes' : 'New Website Development',
        suggested_budget: hasWebsite ? 6999 : 9999
      };
    }

    return {
      reply: hasWebsite
        ? `Dhanyawad! YogTech Business Solution ${domainName} ke Domain/Server fixes, Website Renewal aur Maintenance uchit keemat par karta hai. Direct call/WhatsApp: 8299 209905 | yogtech@gmail.com`
        : `Dhanyawad! YogTech Business Solution aapke business ke liye Free Premade Website, Custom Website aur Mobile & Internet Services provide karata hai. Direct call/WhatsApp: 8299 209905 | yogtech@gmail.com`,
      agreed: false,
      suggested_project_type: hasWebsite ? 'Website Maintenance & AMC' : 'New Website Development',
      suggested_budget: hasWebsite ? 5999 : 8999
    };
  }

  // =========================================================================
  // CONVERT AGREED CUSTOMER TO CRM PROJECT / QUALIFIED LEAD + KICKOFF TASK
  // =========================================================================

  async convertToProject(tenantId, userId, payload) {
    const {
      lead_id = null,
      log_id = null,
      community_id = null,
      business_name,
      phone,
      email = null,
      category = 'Business',
      city = '',
      website = '',
      project_type = 'New Website Development',
      stage = 'Qualified',
      budget_value = 8999,
      requirements_notes = ''
    } = payload;

    if (!business_name || !phone) {
      throw new Error('Business name and phone are required to convert to a project.');
    }

    const validStage = ['New', 'Contacted', 'Qualified', 'Proposal', 'Negotiation', 'Won'].includes(stage)
      ? stage
      : 'Qualified';

    const noteSummary = `[WhatsApp AI Chatbot Agreed Project] Type: ${project_type}${website ? ` | Website: ${website}` : ' | Needs New Website'}${city ? ` | City: ${city}` : ''}${requirements_notes ? ` | Scope: ${requirements_notes}` : ''}`;

    let leadRecord;

    if (lead_id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(lead_id))) {
      const upd = await db.query(
        `UPDATE leads
         SET status = $1,
             score = 'Hot',
             budget_value = CASE WHEN $2::numeric > 0 THEN $2::numeric ELSE budget_value END,
             website = COALESCE(NULLIF($3, ''), website),
             notes = CONCAT(COALESCE(notes, ''), E'\n', $4::text),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $5 AND tenant_id = $6 AND is_deleted = FALSE
         RETURNING *`,
        [validStage, parseFloat(budget_value) || 0, website || '', noteSummary, lead_id, tenantId]
      );
      leadRecord = upd.rows[0];
    }

    if (!leadRecord) {
      const upsertRes = await hygieneService.upsertLead(
        db,
        tenantId,
        {
          name: business_name,
          company_name: business_name,
          phone,
          email: email || null,
          category,
          source: 'WhatsApp AI Chatbot',
          status: validStage,
          score: 'Hot',
          budget_value: parseFloat(budget_value) || 0,
          website: website || null,
          notes: noteSummary
        },
        null,
        userId
      );
      leadRecord = upsertRes.lead;
    }

    // Record WhatsApp reply engagement & re-score asynchronously
    try {
      await scoringService.recordEngagementEvent(tenantId, leadRecord.id, 'whatsapp_reply');
      scoringQueue.enqueue(tenantId, leadRecord.id);
    } catch (e) {
      console.warn('Scoring update warning on project convert:', e.message);
    }

    // Create a Project Kickoff Task for execution tracking
    const tomorrow = new Date(Date.now() + 86400000);
    const taskRes = await db.query(
      `INSERT INTO tasks (tenant_id, lead_id, assigned_to_user_id, title, type, priority, due_date, notes)
       VALUES ($1, $2, $3, $4, 'Project', 'High', $5, $6)
       RETURNING *`,
      [
        tenantId,
        leadRecord.id,
        userId,
        `Project Cover: ${business_name} (${project_type})`,
        tomorrow,
        noteSummary
      ]
    );

    // Update campaign log if provided, otherwise insert a converted log entry
    if (log_id) {
      await db.query(
        `UPDATE whatsapp_campaign_logs
         SET status = 'converted_project',
             project_type = $1,
             project_status = 'Agreed / Covered',
             converted_lead_id = $2
         WHERE id = $3 AND tenant_id = $4`,
        [project_type, leadRecord.id, log_id, tenantId]
      );
    } else {
      await db.query(
        `INSERT INTO whatsapp_campaign_logs
         (tenant_id, community_id, lead_id, converted_lead_id, business_name, phone, category, rendered_message, launch_method, status, project_type, project_status)
         VALUES ($1, $2, $3, $3, $4, $5, $6, $7, 'ai_chatbot_convert', 'converted_project', $8, 'Agreed / Covered')`,
        [tenantId, community_id, leadRecord.id, business_name, phone, category, noteSummary, project_type]
      );
    }

    return {
      lead: leadRecord,
      task: taskRes.rows[0],
      project_type,
      stage: validStage
    };
  }

  // =========================================================================
  // TEMPLATES CRUD
  // =========================================================================

  async getTemplates(tenantId) {
    await this.ensureTenantDefaults(tenantId);
    const tenantRes = await db.query(
      `SELECT * FROM whatsapp_chatbot_templates WHERE tenant_id = $1 ORDER BY is_default DESC, created_at ASC`,
      [tenantId]
    );
    return tenantRes.rows;
  }

  async createTemplate(tenantId, data) {
    const {
      name,
      category_match = 'All',
      target_website_mode = 'any',
      website_flow_blueprint,
      message_template,
      chatbot_menu_json = []
    } = data;

    if (!name || !message_template) {
      throw new Error('Template name and message content are required.');
    }

    const validMode = ['no_website', 'has_website', 'any'].includes(target_website_mode)
      ? target_website_mode
      : 'any';

    const res = await db.query(
      `INSERT INTO whatsapp_chatbot_templates 
       (tenant_id, name, category_match, target_website_mode, website_flow_blueprint, message_template, chatbot_menu_json, is_default)
       VALUES ($1, $2, $3, $4, $5, $6, $7, FALSE)
       RETURNING *`,
      [
        tenantId,
        name.trim(),
        category_match.trim(),
        validMode,
        website_flow_blueprint || DEFAULT_BLUEPRINTS[6].website_flow_blueprint,
        message_template,
        JSON.stringify(Array.isArray(chatbot_menu_json) ? chatbot_menu_json : [])
      ]
    );
    return res.rows[0];
  }

  async updateTemplate(tenantId, id, data) {
    const {
      name,
      category_match,
      target_website_mode,
      website_flow_blueprint,
      message_template,
      chatbot_menu_json
    } = data;

    const validMode = target_website_mode && ['no_website', 'has_website', 'any'].includes(target_website_mode)
      ? target_website_mode
      : null;

    const res = await db.query(
      `UPDATE whatsapp_chatbot_templates
       SET name = COALESCE($1, name),
           category_match = COALESCE($2, category_match),
           target_website_mode = COALESCE($3, target_website_mode),
           website_flow_blueprint = COALESCE($4, website_flow_blueprint),
           message_template = COALESCE($5, message_template),
           chatbot_menu_json = COALESCE($6, chatbot_menu_json),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $7 AND tenant_id = $8
       RETURNING *`,
      [
        name || null,
        category_match || null,
        validMode,
        website_flow_blueprint || null,
        message_template || null,
        chatbot_menu_json ? JSON.stringify(chatbot_menu_json) : null,
        id,
        tenantId
      ]
    );
    return res.rows[0] || null;
  }

  async deleteTemplate(tenantId, id) {
    const res = await db.query(
      `DELETE FROM whatsapp_chatbot_templates WHERE id = $1 AND tenant_id = $2 RETURNING id`,
      [id, tenantId]
    );
    return res.rows.length > 0;
  }

  // =========================================================================
  // COMMUNITIES CRUD & MEMBERS
  // =========================================================================

  async getCommunities(tenantId) {
    const res = await db.query(
      `SELECT c.*,
              COUNT(m.id)::int AS member_count
       FROM whatsapp_communities c
       LEFT JOIN whatsapp_community_members m ON c.id = m.community_id
       WHERE c.tenant_id = $1
       GROUP BY c.id
       ORDER BY c.created_at DESC`,
      [tenantId]
    );
    return res.rows;
  }

  async createCommunity(tenantId, data) {
    const { name, category_tag = 'General', description = '', default_message = '' } = data;
    if (!name || !name.trim()) {
      throw new Error('Community name is required (e.g. Pharma Community).');
    }

    const res = await db.query(
      `INSERT INTO whatsapp_communities (tenant_id, name, category_tag, description, default_message)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [tenantId, name.trim(), category_tag.trim(), description, default_message]
    );
    return { ...res.rows[0], member_count: 0 };
  }

  async deleteCommunity(tenantId, communityId) {
    const res = await db.query(
      `DELETE FROM whatsapp_communities WHERE id = $1 AND tenant_id = $2 RETURNING id`,
      [communityId, tenantId]
    );
    return res.rows.length > 0;
  }

  async getCommunityMembers(tenantId, communityId) {
    const commCheck = await db.query(
      `SELECT * FROM whatsapp_communities WHERE id = $1 AND tenant_id = $2`,
      [communityId, tenantId]
    );
    if (commCheck.rows.length === 0) return null;

    const membersRes = await db.query(
      `SELECT * FROM whatsapp_community_members
       WHERE community_id = $1 AND tenant_id = $2
       ORDER BY added_at DESC`,
      [communityId, tenantId]
    );

    return {
      community: commCheck.rows[0],
      members: membersRes.rows
    };
  }

  async addMembersToCommunity(tenantId, communityId, contacts = []) {
    const commCheck = await db.query(
      `SELECT id, name FROM whatsapp_communities WHERE id = $1 AND tenant_id = $2`,
      [communityId, tenantId]
    );
    if (commCheck.rows.length === 0) {
      throw new Error('Community not found.');
    }

    let added = 0;
    let skipped = 0;

    for (const c of contacts) {
      const phone = c.phone || '';
      const normPhone = hygieneService.normalizePhone(phone) || this.formatWhatsappNumber(phone);
      if (!normPhone) {
        skipped++;
        continue;
      }

      const businessName = c.business_name || c.company_name || c.name || 'Business';
      const res = await db.query(
        `INSERT INTO whatsapp_community_members 
         (community_id, tenant_id, lead_id, business_name, phone, normalized_phone, category, city, website)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (community_id, normalized_phone) DO NOTHING
         RETURNING id`,
        [
          communityId,
          tenantId,
          c.lead_id || c.id || null,
          businessName,
          phone,
          normPhone,
          c.category || 'Business',
          c.city || '',
          c.website || ''
        ]
      );
      if (res.rows.length > 0) added++;
      else skipped++;
    }

    return {
      community: commCheck.rows[0],
      added,
      skipped
    };
  }

  async removeCommunityMember(tenantId, communityId, memberId) {
    const res = await db.query(
      `DELETE FROM whatsapp_community_members 
       WHERE id = $1 AND community_id = $2 AND tenant_id = $3
       RETURNING id`,
      [memberId, communityId, tenantId]
    );
    return res.rows.length > 0;
  }

  // =========================================================================
  // QUEUE PREPARATION & ZERO-API LOGGING
  // =========================================================================

  async prepareQueue(tenantId, payload) {
    const {
      contacts = [],
      community_id = null,
      template_id = null,
      message_template = null,
      website_flow_blueprint = null,
      chatbot_menu_json = null,
      auto_match_category = true
    } = payload;

    const templates = await this.getTemplates(tenantId);
    let sourceContacts = Array.isArray(contacts) ? [...contacts] : [];

    if (community_id && sourceContacts.length === 0) {
      const memRes = await db.query(
        `SELECT * FROM whatsapp_community_members WHERE community_id = $1 AND tenant_id = $2 ORDER BY added_at DESC`,
        [community_id, tenantId]
      );
      sourceContacts = memRes.rows;
    }

    const explicitTemplate = template_id
      ? templates.find(t => t.id === template_id)
      : null;

    const queue = [];

    for (const c of sourceContacts) {
      const dndCheck = await suppressionService.canContact(tenantId, c, 'whatsapp');
      const hasWebsite = Boolean(c.website && String(c.website).trim() && c.website !== 'N/A');
      const matchedTpl = explicitTemplate
        ? explicitTemplate
        : (auto_match_category ? this.findMatchingTemplate(c.category, templates, hasWebsite) : templates[0]);

      const effectiveOptions = {
        message_template: message_template || matchedTpl?.message_template,
        website_flow_blueprint: website_flow_blueprint || matchedTpl?.website_flow_blueprint,
        chatbot_menu_json: chatbot_menu_json || matchedTpl?.chatbot_menu_json
      };

      const renderedMessage = this.renderContactMessage(c, effectiveOptions);
      const links = this.buildWhatsappLinks(c.phone, renderedMessage);

      queue.push({
        lead_id: c.lead_id || c.id || null,
        business_name: c.business_name || c.company_name || c.name || 'Business',
        category: c.category || 'Business',
        city: c.city || '',
        phone: c.phone || '',
        website: c.website || '',
        has_website: hasWebsite,
        matched_template_name: matchedTpl?.name || 'Custom Chatbot Pitch',
        rendered_message: renderedMessage,
        wa_phone: links.wa_phone,
        whatsapp_web_url: links.whatsapp_web_url,
        wa_me_url: links.wa_me_url,
        is_dnd: !dndCheck.allowed,
        dnd_reason: dndCheck.reason || null,
        status: !dndCheck.allowed ? 'skipped_dnd' : 'ready'
      });
    }

    return {
      total: queue.length,
      ready_count: queue.filter(q => !q.is_dnd && q.wa_phone).length,
      dnd_blocked_count: queue.filter(q => q.is_dnd).length,
      queue
    };
  }

  async logSend(tenantId, data) {
    const {
      community_id = null,
      lead_id = null,
      business_name = '',
      phone,
      category = 'Business',
      rendered_message,
      launch_method = 'whatsapp_web',
      status = 'launched'
    } = data;

    if (!phone || !rendered_message) {
      throw new Error('Phone and rendered message are required for logging.');
    }

    const res = await db.query(
      `INSERT INTO whatsapp_campaign_logs 
       (tenant_id, community_id, lead_id, business_name, phone, category, rendered_message, launch_method, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [tenantId, community_id, lead_id, business_name, phone, category, rendered_message, launch_method, status]
    );

    if (lead_id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(lead_id))) {
      await db.query(
        `INSERT INTO communication_logs (tenant_id, lead_id, direction, channel, message_content, status)
         VALUES ($1, $2, 'outbound', 'whatsapp', $3, 'sent')`,
        [tenantId, lead_id, rendered_message]
      ).catch(() => {});
    }

    return res.rows[0];
  }

  async getLogs(tenantId, limit = 50) {
    const res = await db.query(
      `SELECT l.*, c.name AS community_name
       FROM whatsapp_campaign_logs l
       LEFT JOIN whatsapp_communities c ON l.community_id = c.id
       WHERE l.tenant_id = $1
       ORDER BY l.created_at DESC
       LIMIT $2`,
      [tenantId, limit]
    );
    return res.rows;
  }
}

module.exports = new WhatsappChatbotService();
