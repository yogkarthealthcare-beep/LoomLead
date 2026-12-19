const axios = require('axios');
const db = require('../config/db');
const hygieneService = require('./hygieneService');
const suppressionService = require('./suppressionService');
const scoringService = require('./scoringService');
const scoringQueue = require('./scoringQueue');

const DEFAULT_BLUEPRINTS = [
  {
    name: 'Existing Website Maintenance, Domain/Server & Renewal Care',
    category_match: 'Existing Website',
    target_website_mode: 'has_website',
    website_flow_blueprint:
      '1. Domain, DNS & SSL Expiry Audit + Auto-Renewal Shield\n' +
      '2. Server / Hosting Speed Optimization & Downtime Fix\n' +
      '3. Website UI Changes, Content Updates & Bug Resolution\n' +
      '4. Monthly Backup, Security Patching & Management Tasks\n' +
      '5. WhatsApp AI Lead Chatbot Integration on {{domain_name}}',
    message_template:
      'Namaste {{business_name}} Team! 👋\n\n' +
      'Humne {{city}} mein aapki website *{{domain_name}}* visit ki ({{category}}).\n' +
      'Agar aapki website mein koi bhi technical issue aa raha hai — jaise *Domain/Server problem, Website Renewal, Slow Loading, SSL error, ya Design/Content changes* — toh hum end-to-end *Website Management & Maintenance (AMC)* service provide karte hain:\n\n' +
      '🛠️ *{{domain_name}} Support & Management Flow:*\n{{website_flow}}\n\n' +
      '🤖 *WhatsApp AI Assistant (Number reply karein ya apna issue likhein):*\n{{chatbot_menu}}',
    chatbot_menu_json: [
      { key: '1', label: 'Domain / Server / Hosting Issue Fix Karwana Hai', reply: 'Bilkul! Hum {{domain_name}} ke Domain DNS, SSL certificate, Server speed aur downtime errors ko 2-4 hours mein diagnose & fix kar dete hain. Kya aap abhi koi specific error face kar rahe hain?' },
      { key: '2', label: 'Website Renewal, Updates ya Design Changes Chahiye', reply: 'Great! Hum {{domain_name}} ke yearly renewal management, naye pages/products add karne aur mobile redesign ka complete support dete hain. Monthly AMC ₹1,499 se start hota hai.' },
      { key: '3', label: 'Website Management Call & Free Audit Book Karein', reply: 'Done! Hamare Web Maintenance Engineer aaj aapko {{domain_name}} ka free speed & domain health report bhejenge aur call par discuss karenge.' }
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
      '5. Monthly Backup & Technical Support SLA',
    message_template:
      'Namaste {{business_name}}! 🙏\n\n' +
      'Humne {{city}} mein aapki pharma/medical website *{{domain_name}}* dekhi.\n' +
      'Kya aapko *{{domain_name}}* par product updates, server/domain renewal, ya website changes mein support chahiye? Hum Pharma & Medical websites ka complete *Maintenance, Management & AI Chatbot Upgrade* karte hain:\n\n' +
      '🔧 *Maintenance & Upgrade Plan for {{domain_name}}:*\n{{website_flow}}\n\n' +
      '🤖 *Reply karke turant help paayein:*\n{{chatbot_menu}}',
    chatbot_menu_json: [
      { key: '1', label: 'Website Changes / Product Catalog Update', reply: 'Hum {{domain_name}} par naye medicines, distributor forms aur WhatsApp ordering feature 24-48 hours mein live kar dete hain.' },
      { key: '2', label: 'Domain / Server Issue ya Renewal Support', reply: 'Hum aapke domain, hosting aur SSL renewal ka poora management handle karte hain taaki site kabhi down na ho.' },
      { key: '3', label: 'Agree & Project Discussion Call Karein', reply: 'Shukriya! Hum {{business_name}} ke maintenance project ko cover karne ke liye aapse call par connect kar rahe hain.' }
    ],
    is_default: false
  },
  {
    name: 'Pharma & Medical Website Architect (New Build)',
    category_match: 'Pharma / Medical',
    target_website_mode: 'no_website',
    website_flow_blueprint:
      '1. Trust Hero Banner (License & Certifications)\n' +
      '2. Medicine / Product Catalog & Stock Search\n' +
      '3. Doctor & Distributor Bulk Inquiry Form\n' +
      '4. Instant WhatsApp Order & Prescription Upload\n' +
      '5. Google Maps Location & 24x7 Support Badge',
    message_template:
      'Namaste {{business_name}} Team! 🙏\n\n' +
      'Humne {{city}} mein aapki {{category}} profile dekhi ({{website_status}}).\n' +
      'Aapke business ko online scale karne aur daily direct orders lane ke liye humne aapke liye ek *Custom Website Architecture & Flow* design kiya hai:\n\n' +
      '🌐 *Recommended Website Flow for {{business_name}}:*\n{{website_flow}}\n\n' +
      '🤖 *Quick Chatbot Menu (Reply with number):*\n{{chatbot_menu}}',
    chatbot_menu_json: [
      { key: '1', label: 'View Live Pharma Website Demo & Architecture', reply: 'Great! Aapka Pharma & Medical Website Demo link aur page-by-page flow hum abhi share kar rahe hain. Kya aap distributor B2B portal ya direct patient medicine order flow chahte hain?' },
      { key: '2', label: 'Check Website Package & Delivery Timeline', reply: 'Humara Pharma/Medical Website + Domain + Hosting + 1 Year Maintenance setup 5-7 din mein live ho jata hai. Starter package ₹7,999 se start hota hai.' },
      { key: '3', label: 'Schedule Free 10-Min Consultation Call', reply: 'Done! Hamare Website Architect aapko aaj call karke {{business_name}} ke liye exact wireframe dikhayenge.' }
    ],
    is_default: true
  },
  {
    name: 'Hospital, Clinic & Dental Care Flow',
    category_match: 'Healthcare / Clinic / Dental',
    target_website_mode: 'no_website',
    website_flow_blueprint:
      '1. Doctor Profile, Specialization & Degrees Showcase\n' +
      '2. Treatment Services & Transparent Procedure Guide\n' +
      '3. 1-Click Appointment Slot Booking + WhatsApp Reminder\n' +
      '4. Patient Reviews, Before/After Gallery & Google Map\n' +
      '5. Patient Follow-up & Lead Management Panel',
    message_template:
      'Hello {{business_name}}! 🏥\n\n' +
      '{{city}} mein {{category}} ke patients ab Google par search karke direct online appointment book karte hain ({{website_status}}).\n\n' +
      'Humne {{business_name}} ke liye ek *Patient-Converting Website Architecture* ready kiya hai:\n' +
      '{{website_flow}}\n\n' +
      '🤖 *Reply karke turant details paayein:*\n{{chatbot_menu}}',
    chatbot_menu_json: [
      { key: '1', label: 'See Clinic Appointment Website Demo', reply: 'Yeh raha humara live Clinic & Appointment Booking website flow! Isme patient WhatsApp par automated slot confirmation paata hai.' },
      { key: '2', label: 'Pricing & Features List', reply: 'Clinic Website + Online Appointment Booking + Google SEO setup ₹8,999 se shuru hota hai.' },
      { key: '3', label: 'Talk to Healthcare Web Expert', reply: 'Thank you! Humari team aapko {{phone}} par jald hi call karegi.' }
    ],
    is_default: false
  },
  {
    name: 'Coaching Institute & Education Portal',
    category_match: 'Coaching / Education',
    target_website_mode: 'no_website',
    website_flow_blueprint:
      '1. Courses, Batches & Toppers Results Showcase\n' +
      '2. Free Demo Class & Scholarship Registration Form\n' +
      '3. Syllabus PDF Download + Automated WhatsApp Follow-up\n' +
      '4. Student Testimonials, Faculty Bio & Campus Tour\n' +
      '5. Inquiry CRM Dashboard for Admission Counselors',
    message_template:
      'Namaste {{business_name}}! 🎓\n\n' +
      '{{city}} mein students coaching join karne se pehle website par results aur batches check karte hain ({{website_status}}).\n\n' +
      '🚀 *{{business_name}} ke liye Website & Admission Flow:*\n{{website_flow}}\n\n' +
      '🤖 *Chatbot Options (Number reply karein):*\n{{chatbot_menu}}',
    chatbot_menu_json: [
      { key: '1', label: 'View Coaching Admission Website Flow', reply: 'Aapke coaching institute ke liye Demo Class Lead Capture + Student Portal wireframe ready hai.' },
      { key: '2', label: 'Check Cost & Launch Time', reply: 'Coaching website + WhatsApp admission bot 5 days mein ready ho sakta hai.' },
      { key: '3', label: 'Book Free Strategy Call', reply: 'Shukriya! Hamare education web specialist aapse jald connect karenge.' }
    ],
    is_default: false
  },
  {
    name: 'Real Estate & Property Lead Funnel',
    category_match: 'Real Estate',
    target_website_mode: 'no_website',
    website_flow_blueprint:
      '1. Featured Projects, Plots & Luxury Listings Hero\n' +
      '2. Interactive Floor Plan & Brochure Download Gate\n' +
      '3. Site Visit Booking + Instant WhatsApp Location Pin\n' +
      '4. EMI Calculator & RERA Trust Badges\n' +
      '5. Automated Buyer Qualification & CRM Sync',
    message_template:
      'Hello {{business_name}} Team! 🏢\n\n' +
      '{{city}} Real Estate buyers ke liye humne ek high-converting *Property Website & Site-Visit Funnel* design kiya hai ({{website_status}}):\n\n' +
      '🏗️ *Recommended Architecture Flow:*\n{{website_flow}}\n\n' +
      '🤖 *Reply karein:*\n{{chatbot_menu}}',
    chatbot_menu_json: [
      { key: '1', label: 'See Real Estate Project Landing Page Demo', reply: 'Live Property Showcase + Brochure Lead Capture demo link bhej rahe hain!' },
      { key: '2', label: 'Website + Lead Automation Cost', reply: 'Real Estate Lead Website + WhatsApp Automation setup ₹9,999 se start hota hai.' },
      { key: '3', label: 'Request Callback', reply: 'Aapka callback schedule ho gaya hai!' }
    ],
    is_default: false
  },
  {
    name: 'Universal B2B Website Development Architect',
    category_match: 'All',
    target_website_mode: 'no_website',
    website_flow_blueprint:
      '1. High-Impact Brand Hero + Clear Value Proposition\n' +
      '2. Core Services / Products Showcase with Pricing Tiers\n' +
      '3. Smart Lead Capture + Direct WhatsApp Inquiry Button\n' +
      '4. Google Reviews, Client Logos & City SEO Integration\n' +
      '5. Fast Mobile-First Design + Admin Analytics',
    message_template:
      'Namaste {{business_name}}! 👋\n\n' +
      'Humne {{city}} mein aapke {{category}} business ko dekha ({{website_status}}).\n' +
      'Aaj har customer pehle online check karta hai—isliye humne aapke business flow ke hisaab se ek *Website Architecture Blueprint* banaya hai:\n\n' +
      '📐 *Suggested Website Flow:*\n{{website_flow}}\n\n' +
      '🤖 *Reply with 1, 2 or 3:*\n{{chatbot_menu}}',
    chatbot_menu_json: [
      { key: '1', label: 'Free Website Wireframe & Demo Dekhein', reply: 'Awesome! Hum aapke {{category}} business ke liye sample website design aur architecture bhej rahe hain.' },
      { key: '2', label: 'Website Packages & Timeline Jaanein', reply: 'Custom mobile-friendly business website 4-6 din mein ready ho jati hai. Plans ₹6,999 se shuru hote hain.' },
      { key: '3', label: 'Call par Discuss Karein', reply: 'Zaroor! Hamari web development team aapse jald sampark karegi.' }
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

    // Smart Built-in AI Pitch Synthesizer (always works reliably)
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
          `Humne {{city}} mein aapki website *{{domain_name}}* check ki.${focusNote}\n` +
          `Agar *{{domain_name}}* par Domain/Server issue, Website Renewal, speed slow hona, ya koi bhi design/content change karwana ho, toh hum complete *Website Maintenance & Management* cover karte hain:\n\n` +
          `🛠️ *{{domain_name}} Care & Upgrade Plan:*\n{{website_flow}}\n\n` +
          `🤖 *WhatsApp AI Assistant (Reply karein):*\n{{chatbot_menu}}`,
        chatbot_menu_json: [
          { key: '1', label: `Fix Domain / Server Issue on ${domainName}`, reply: `Sure! Hamari tech team ${domainName} ka DNS, SSL aur server log audit karke error turant fix kar degi.` },
          { key: '2', label: `Website Renewal & Monthly Maintenance (AMC)`, reply: `AMC plans ₹1,499/month se start hote hain jisme domain/hosting renewal tracking, backups aur unlimited small content updates included hain.` },
          { key: '3', label: `Website Changes Discuss Karein (Agree / Book Call)`, reply: `Awesome! Hum ${businessName} ke changes aur maintenance scope ko cover karne ke liye aaj call par connect karte hain.` }
        ]
      };
    }

    const focusNote = goal ? `\n🎯 *Custom Highlight:* ${goal}\n` : '';
    return {
      mode: 'no_website',
      source: 'smart_ai',
      website_flow_blueprint:
        `1. ${category} Authority Hero & Brand Trust Showcase\n` +
        `2. Service / Catalog Pages Built for ${city} Customers\n` +
        `3. Direct WhatsApp Inquiry & Automated Lead Qualification\n` +
        `4. Google Maps Integration & Verified Customer Reviews\n` +
        `5. Free 1-Year Domain/SSL Setup + Maintenance Support`,
      message_template:
        `Namaste {{business_name}}! 🚀\n\n` +
        `Humne {{city}} mein aapka {{category}} business dekha (${contact.website ? '{{website_status}}' : 'abhi aapki dedicated website nahi hai'}).${focusNote}\n` +
        `Aapke business ko daily online leads dilane ke liye humne *{{business_name}}* ka *Website Flow & Architecture* design kiya hai:\n\n` +
        `🌐 *Custom Website Flow:*\n{{website_flow}}\n\n` +
        `🤖 *AI Chatbot Options (Number reply karein):*\n{{chatbot_menu}}`,
      chatbot_menu_json: [
        { key: '1', label: 'See Website Wireframe & Demo', reply: `Aapke ${category} business ke liye mobile-first demo website layout ready hai! Kya aapko online booking/inquiry form bhi chahiye?` },
        { key: '2', label: 'Check Website Package & Maintenance Plan', reply: `Complete Website + Domain + Hosting + WhatsApp Chatbot ₹6,999 se start hota hai aur 5 din mein live ho jata hai.` },
        { key: '3', label: 'Yes, Interested! Book Project Call', reply: `Badhiya! Hum ${businessName} ke website development project ko shuru karne ke liye aapse call par details confirm kar rahe hain.` }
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

    // 3. Topic-based intelligent AI responses
    if (/(domain|dns|ssl|hosting|server|down|error|slow|expire|renewal)/i.test(lower)) {
      return {
        reply: `Samajh gaya! ${domainName} ke Domain, Hosting/Server ya SSL Renewal issue ko hum priority par check kar sakte hain. Hum downtime zero rakhte hain aur renewal/server migration bhi handle karte hain. Kya main aapka maintenance/fix project confirm karke hamare engineer ka call schedule kar doon?`,
        agreed: isAgreed,
        suggested_project_type: 'Domain, Server & Renewal Fix',
        suggested_budget: 4999
      };
    }

    if (/(change|update|redesign|edit|maintain|maintenance|amc|support|manage|page|feature)/i.test(lower)) {
      return {
        reply: `Bilkul! ${domainName} par design changes, naye sections/pages add karna, speed optimization aur regular management tasks hum Monthly AMC (₹1,499/mo) ya One-Time Upgrade package mein cover karte hain. Kya aap chahte hain ki hum iska scope finalize karein?`,
        agreed: isAgreed,
        suggested_project_type: 'Website Changes & Maintenance AMC',
        suggested_budget: 6999
      };
    }

    if (/(price|cost|kitna|rate|charge|package|budget|quote|fees)/i.test(lower)) {
      return {
        reply: hasWebsite
          ? `${domainName} ke liye One-Time Issue/Change Fix ₹2,499 se aur Full Monthly Website Maintenance + Domain/Server Management ₹1,499/month se start hota hai. Bataiye kaunsa plan aapke liye best rahega?`
          : `${businessName} ke liye Complete Business Website (Design + Mobile Responsive + WhatsApp Lead Bot + Domain/SSL) ₹6,999 se start hota hai aur 5 din mein ready ho jata hai. Kya hum sample demo share karein?`,
        agreed: isAgreed,
        suggested_project_type: hasWebsite ? 'Website Maintenance & AMC' : 'New Website Development',
        suggested_budget: hasWebsite ? 5999 : 8999
      };
    }

    if (isAgreed) {
      return {
        reply: `Awesome ${businessName} Team! 🎉 Aapka project confirm ho gaya hai. Humne aapki requirement CRM mein "Agreed / Project Lead" ke roop mein mark kar di hai — hamare Website Architect aaj aapse connect karke kaam start karenge!`,
        agreed: true,
        suggested_project_type: hasWebsite ? 'Website Maintenance, Domain & Changes' : 'New Website Development',
        suggested_budget: hasWebsite ? 6999 : 9999
      };
    }

    return {
      reply: hasWebsite
        ? `Dhanyawad! Hum ${domainName} ke Domain/Server fixes, Website Renewal, aur regular Content/Design Management tasks sab handle karte hain. Aap apni exact problem bata sakte hain ya 1, 2, 3 reply kar sakte hain.`
        : `Dhanyawad! Hum ${businessName} ke liye high-converting website + WhatsApp lead flow bana sakte hain. Kya aap demo layout dekhna chahenge ya pricing jaanna chahenge?`,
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
