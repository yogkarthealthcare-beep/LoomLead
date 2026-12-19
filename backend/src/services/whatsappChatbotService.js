const db = require('../config/db');
const hygieneService = require('./hygieneService');
const suppressionService = require('./suppressionService');

const DEFAULT_BLUEPRINTS = [
  {
    name: 'Pharma & Medical Website Architect',
    category_match: 'Pharma / Medical',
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
      { key: '1', label: 'View Live Pharma Website Demo & Architecture', reply: 'Great! Aapka Pharma & Medical Website Demo link aur page-by-page flow PDF hum abhi share kar rahe hain. Kya aap distributor B2B portal ya direct patient medicine order flow chahte hain?' },
      { key: '2', label: 'Check Website Package & Delivery Timeline', reply: 'Humara Pharma/Medical Website + WhatsApp Inquiry Automation setup 5-7 din mein live ho jata hai. Starter package ₹7,999 se start hota hai (Domain + SSL + Mobile Responsive).' },
      { key: '3', label: 'Schedule Free 10-Min Consultation Call', reply: 'Done! Hamare Website Architect aapko aaj call karke {{business_name}} ke liye exact wireframe dikhayenge.' }
    ],
    is_default: true
  },
  {
    name: 'Hospital, Clinic & Dental Care Flow',
    category_match: 'Healthcare / Clinic / Dental',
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
   * Ensure tenant has default templates seeded once so UI always starts rich and customizable
   */
  async ensureTenantDefaults(tenantId) {
    if (!tenantId) return;
    const existing = await db.query(
      `SELECT COUNT(*) FROM whatsapp_chatbot_templates WHERE tenant_id = $1`,
      [tenantId]
    );
    if (parseInt(existing.rows[0].count, 10) > 0) return;

    for (const tpl of DEFAULT_BLUEPRINTS) {
      await db.query(
        `INSERT INTO whatsapp_chatbot_templates 
         (tenant_id, name, category_match, website_flow_blueprint, message_template, chatbot_menu_json, is_default)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          tenantId,
          tpl.name,
          tpl.category_match,
          tpl.website_flow_blueprint,
          tpl.message_template,
          JSON.stringify(tpl.chatbot_menu_json),
          tpl.is_default
        ]
      );
    }
  }

  /**
   * Format phone number to digits-only format suitable for wa.me & web.whatsapp.com
   */
  formatWhatsappNumber(rawPhone) {
    if (!rawPhone) return '';
    const digits = String(rawPhone).replace(/[^\d]/g, '');
    if (digits.length === 10) {
      return `91${digits}`;
    }
    if (digits.startsWith('0') && digits.length === 11) {
      return `91${digits.slice(1)}`;
    }
    return digits;
  }

  /**
   * Pick best matching template blueprint for a given business category
   */
  findMatchingTemplate(category = '', templates = []) {
    const cat = (category || '').toLowerCase();
    for (const tpl of templates) {
      const keywords = (tpl.category_match || '')
        .toLowerCase()
        .split(/[/,&]+/)
        .map(s => s.trim())
        .filter(Boolean);
      if (keywords.some(k => k !== 'all' && cat.includes(k))) {
        return tpl;
      }
    }
    return templates.find(t => t.category_match === 'All') || templates[0] || DEFAULT_BLUEPRINTS[4];
  }

  /**
   * Render personalized Website Architect & Chatbot message for a contact
   */
  renderContactMessage(contact, options = {}) {
    const businessName = contact.business_name || contact.company_name || contact.name || 'Business Partner';
    const category = contact.category || 'Business';
    const city = contact.city || 'your city';
    const phone = contact.phone || '';
    const hasWebsite = Boolean(contact.website && String(contact.website).trim() && contact.website !== 'N/A');
    const websiteStatus = hasWebsite
      ? `aapki existing website ${contact.website} ko upgrade & automate kar sakte hain`
      : 'abhi aapki dedicated website list nahi hai';

    const menuItems = Array.isArray(options.chatbot_menu_json) ? options.chatbot_menu_json : [];
    const menuText = menuItems.length > 0
      ? menuItems.map(m => `*${m.key}.* ${m.label}`).join('\n')
      : '*1.* Website Flow & Demo Dekhein\n*2.* Package & Pricing\n*3.* Free Call Back';

    const flowBlueprint = options.website_flow_blueprint || DEFAULT_BLUEPRINTS[4].website_flow_blueprint;
    const rawTemplate = options.message_template || DEFAULT_BLUEPRINTS[4].message_template;

    let rendered = rawTemplate
      .replace(/\{\{website_flow\}\}/gi, flowBlueprint)
      .replace(/\{\{chatbot_menu\}\}/gi, menuText)
      .replace(/\{\{business_name\}\}/gi, businessName)
      .replace(/\{\{name\}\}/gi, businessName)
      .replace(/\{\{category\}\}/gi, category)
      .replace(/\{\{city\}\}/gi, city)
      .replace(/\{\{phone\}\}/gi, phone)
      .replace(/\{\{website_status\}\}/gi, websiteStatus)
      .replace(/\{\{website\}\}/gi, hasWebsite ? contact.website : 'No Website');

    return rendered;
  }

  /**
   * Build Zero-API WhatsApp Web & wa.me links
   */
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
  // TEMPLATES CRUD
  // =========================================================================

  async getTemplates(tenantId) {
    await this.ensureTenantDefaults(tenantId);
    const res = await db.query(
      `SELECT * FROM whatsapp_chatbot_templates WHERE tenant_id = $1 ORDER BY is_default DESC, created_at ASC`,
      [tenantId]
    );
    return res.rows;
  }

  async createTemplate(tenantId, data) {
    const {
      name,
      category_match = 'All',
      website_flow_blueprint,
      message_template,
      chatbot_menu_json = []
    } = data;

    if (!name || !message_template) {
      throw new Error('Template name and message content are required.');
    }

    const res = await db.query(
      `INSERT INTO whatsapp_chatbot_templates 
       (tenant_id, name, category_match, website_flow_blueprint, message_template, chatbot_menu_json, is_default)
       VALUES ($1, $2, $3, $4, $5, $6, FALSE)
       RETURNING *`,
      [
        tenantId,
        name.trim(),
        category_match.trim(),
        website_flow_blueprint || DEFAULT_BLUEPRINTS[4].website_flow_blueprint,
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
      website_flow_blueprint,
      message_template,
      chatbot_menu_json
    } = data;

    const res = await db.query(
      `UPDATE whatsapp_chatbot_templates
       SET name = COALESCE($1, name),
           category_match = COALESCE($2, category_match),
           website_flow_blueprint = COALESCE($3, website_flow_blueprint),
           message_template = COALESCE($4, message_template),
           chatbot_menu_json = COALESCE($5, chatbot_menu_json),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $6 AND tenant_id = $7
       RETURNING *`,
      [
        name || null,
        category_match || null,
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

    // If community_id provided without explicit contacts, pull community members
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
      const matchedTpl = explicitTemplate
        ? explicitTemplate
        : (auto_match_category ? this.findMatchingTemplate(c.category, templates) : templates[0]);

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

    // Also mirror into communication_logs if this is an existing CRM lead (valid UUID check)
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
