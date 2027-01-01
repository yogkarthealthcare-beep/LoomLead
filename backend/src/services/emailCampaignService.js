const axios = require('axios');
const nodemailer = require('nodemailer');
const db = require('../config/db');
const suppressionService = require('./suppressionService');
const {
  encryptSecret,
  maskSecretHint,
  resolveSenderSecret
} = require('../utils/secretVault');

const SAFE_SENDER_COLUMNS = `
  id, tenant_id, sender_name, email, provider, smtp_host, smtp_port, smtp_secure,
  smtp_user, api_endpoint, secret_source, secret_env_key, secret_hint,
  daily_limit, sent_today, last_sent_date, is_active, last_verified_at, last_error,
  created_by, created_at, updated_at
`;

const DEFAULT_TEMPLATES = {
  has_website: {
    name: 'Growth, UI & Marketing Pitch',
    subject: 'Quick UI, Growth & Digital Marketing Ideas for {{company_name}}',
    body_html: `<div style="font-family: Inter, Arial, sans-serif; color: #1e293b; line-height: 1.65; max-width: 600px;">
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
</div>`
  },
  no_website: {
    name: 'Web Development & Digital Launch Pitch',
    subject: 'Launch a High-Converting Website & Online Presence for {{company_name}}',
    body_html: `<div style="font-family: Inter, Arial, sans-serif; color: #1e293b; line-height: 1.65; max-width: 600px;">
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
</div>`
  }
};

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function normalizeEmailBody(content) {
  const raw = String(content || '').trim();
  if (!raw) return '';
  if (/<[a-z][\s\S]*>/i.test(raw)) {
    return raw;
  }
  return `<div style="font-family: Inter, Arial, sans-serif; color: #1e293b; line-height: 1.65; white-space: pre-line;">${escapeHtml(raw)}</div>`;
}

class EmailCampaignService {
  /**
   * Validates & optionally probes a lead's website URL.
   * Returns { hasWebsite, normalizedUrl, websiteStatus }
   */
  async inspectWebsite(rawWebsite, checkLive = false) {
    const cleaned = String(rawWebsite || '').trim();
    const invalidTokens = ['none', 'n/a', 'na', '-', 'null', 'undefined', 'no website', 'nil', 'not available'];
    if (!cleaned || invalidTokens.includes(cleaned.toLowerCase())) {
      return { hasWebsite: false, normalizedUrl: null, websiteStatus: 'no_website' };
    }

    const withProtocol = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
    let parsedUrl;
    try {
      parsedUrl = new URL(withProtocol);
    } catch {
      return { hasWebsite: false, normalizedUrl: null, websiteStatus: 'no_website' };
    }

    if (!parsedUrl.hostname || !parsedUrl.hostname.includes('.')) {
      return { hasWebsite: false, normalizedUrl: null, websiteStatus: 'no_website' };
    }

    const normalizedUrl = parsedUrl.href;
    if (!checkLive) {
      return { hasWebsite: true, normalizedUrl, websiteStatus: 'valid_website' };
    }

    const timeoutMs = parseInt(process.env.WEBSITE_CHECK_TIMEOUT_MS || '3500', 10);
    try {
      const resp = await axios.head(normalizedUrl, {
        timeout: timeoutMs,
        maxRedirects: 3,
        validateStatus: () => true
      });
      if (resp.status >= 200 && resp.status < 450) {
        return { hasWebsite: true, normalizedUrl, websiteStatus: 'valid_website' };
      }
    } catch {
      // Fallback to lightweight GET if HEAD blocked
      try {
        const respGet = await axios.get(normalizedUrl, {
          timeout: timeoutMs,
          maxRedirects: 3,
          responseType: 'text',
          validateStatus: () => true
        });
        if (respGet.status >= 200 && respGet.status < 450) {
          return { hasWebsite: true, normalizedUrl, websiteStatus: 'valid_website' };
        }
      } catch {
        return { hasWebsite: false, normalizedUrl, websiteStatus: 'unreachable_website' };
      }
    }

    return { hasWebsite: false, normalizedUrl, websiteStatus: 'unreachable_website' };
  }

  /**
   * Substitutes dynamic variables safely into subject and HTML template
   */
  renderTemplate(template, lead, sender, websiteInfo) {
    const contactName = (lead.name || lead.company_name || 'Team').trim();
    const companyName = (lead.company_name || lead.name || 'your business').trim();
    const city = (lead.city || 'your city').trim();
    const category = (lead.category || 'local business').trim();
    const website = websiteInfo?.normalizedUrl || lead.website || '';
    const senderName = (sender?.sender_name || 'LoomLead Growth Team').trim();
    const senderEmail = (sender?.email || process.env.DEFAULT_SENDER_EMAIL || '').trim();
    const unsubscribeNote = `If you prefer not to receive outreach emails from ${senderName}, simply reply with "UNSUBSCRIBE" or "STOP" and you will be opted out immediately.`;

    const replacements = {
      '{{company_name}}': companyName,
      '{{contact_name}}': contactName,
      '{{name}}': contactName,
      '{{website}}': website,
      '{{sender_name}}': senderName,
      '{{sender_email}}': senderEmail,
      '{{city}}': city,
      '{{category}}': category,
      '{{unsubscribe_note}}': unsubscribeNote
    };

    let subject = String(template.subject || '');
    let body = String(template.body_html || '');

    for (const [token, val] of Object.entries(replacements)) {
      const safeRegex = new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      subject = subject.replace(safeRegex, val);
      body = body.replace(safeRegex, escapeHtml(val));
    }

    return {
      subject,
      html: normalizeEmailBody(body)
    };
  }

  // =====================================================================
  // 1. MULTI-SENDER ACCOUNT MANAGEMENT (ENCRYPTED / ENV-REFERENCED SECRETS)
  // =====================================================================

  async listSenders(tenantId) {
    await db.query(
      `UPDATE email_sender_accounts
       SET sent_today = 0, last_sent_date = CURRENT_DATE
       WHERE tenant_id = $1 AND (last_sent_date IS NULL OR last_sent_date < CURRENT_DATE)`,
      [tenantId]
    );

    const res = await db.query(
      `SELECT ${SAFE_SENDER_COLUMNS}
       FROM email_sender_accounts
       WHERE tenant_id = $1
       ORDER BY created_at DESC`,
      [tenantId]
    );
    return res.rows;
  }

  async createSender(tenantId, userId, payload) {
    const senderName = String(payload.sender_name || '').trim();
    const email = String(payload.email || '').trim().toLowerCase();
    const provider = String(payload.provider || 'smtp').trim().toLowerCase();
    const smtpHost = String(payload.smtp_host || '').trim() || (provider === 'gmail_smtp' ? 'smtp.gmail.com' : '');
    const smtpPort = Math.max(1, Math.min(65535, parseInt(payload.smtp_port || '587', 10) || 587));
    const smtpSecure = Boolean(payload.smtp_secure) || smtpPort === 465;
    const smtpUser = String(payload.smtp_user || email).trim();
    const apiEndpoint = String(payload.api_endpoint || '').trim() || null;
    const secretSource = payload.secret_source === 'env_ref' ? 'env_ref' : 'encrypted';
    const dailyLimit = Math.max(1, Math.min(5000, parseInt(payload.daily_limit || '100', 10) || 100));
    const isActive = payload.is_active !== undefined ? Boolean(payload.is_active) : true;

    if (!senderName) throw new Error('Sender name is required.');
    if (!isValidEmail(email)) throw new Error('A valid sender email address is required.');
    const allowedProviders = ['smtp', 'gmail_smtp', 'resend', 'sendgrid', 'brevo', 'custom_api'];
    if (!allowedProviders.includes(provider)) throw new Error('Unsupported email provider.');
    if (['smtp', 'gmail_smtp'].includes(provider) && !smtpHost) {
      throw new Error('SMTP host is required for SMTP senders.');
    }
    if (provider === 'custom_api' && !apiEndpoint) {
      throw new Error('API endpoint URL is required for Custom Mail API provider.');
    }

    let secretEnvKey = null;
    let encryptedSecret = null;
    let secretHint = '••••';

    if (secretSource === 'env_ref') {
      secretEnvKey = String(payload.secret_env_key || '').trim().toUpperCase();
      if (!/^[A-Z][A-Z0-9_]{2,79}$/.test(secretEnvKey)) {
        throw new Error('Secret Env Variable name must use uppercase letters, numbers, or underscores (e.g. SENDER_SMTP_KEY_1).');
      }
      secretHint = `ENV:${secretEnvKey}`;
    } else {
      const rawSecret = String(payload.secret_key || '').trim();
      if (!rawSecret) {
        throw new Error('Secret Key / SMTP Password is required.');
      }
      encryptedSecret = encryptSecret(rawSecret);
      secretHint = maskSecretHint(rawSecret);
    }

    const res = await db.query(
      `INSERT INTO email_sender_accounts (
        tenant_id, sender_name, email, provider, smtp_host, smtp_port, smtp_secure,
        smtp_user, api_endpoint, secret_source, secret_env_key, encrypted_secret,
        secret_hint, daily_limit, is_active, created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
      RETURNING ${SAFE_SENDER_COLUMNS}`,
      [
        tenantId, senderName, email, provider, smtpHost || null, smtpPort, smtpSecure,
        smtpUser || null, apiEndpoint, secretSource, secretEnvKey, encryptedSecret,
        secretHint, dailyLimit, isActive, userId || null
      ]
    );
    return res.rows[0];
  }

  async updateSender(tenantId, senderId, payload) {
    const existingRes = await db.query(
      `SELECT * FROM email_sender_accounts WHERE id = $1 AND tenant_id = $2`,
      [senderId, tenantId]
    );
    if (existingRes.rows.length === 0) {
      throw new Error('Sender account not found.');
    }
    const existing = existingRes.rows[0];

    const senderName = payload.sender_name !== undefined ? String(payload.sender_name).trim() : existing.sender_name;
    const email = payload.email !== undefined ? String(payload.email).trim().toLowerCase() : existing.email;
    const provider = payload.provider !== undefined ? String(payload.provider).trim().toLowerCase() : existing.provider;
    const smtpHost = payload.smtp_host !== undefined ? String(payload.smtp_host).trim() : existing.smtp_host;
    const smtpPort = payload.smtp_port !== undefined ? Math.max(1, Math.min(65535, parseInt(payload.smtp_port, 10) || 587)) : existing.smtp_port;
    const smtpSecure = payload.smtp_secure !== undefined ? Boolean(payload.smtp_secure) : existing.smtp_secure;
    const smtpUser = payload.smtp_user !== undefined ? String(payload.smtp_user).trim() : existing.smtp_user;
    const apiEndpoint = payload.api_endpoint !== undefined ? (String(payload.api_endpoint).trim() || null) : existing.api_endpoint;
    const dailyLimit = payload.daily_limit !== undefined ? Math.max(1, Math.min(5000, parseInt(payload.daily_limit, 10) || 100)) : existing.daily_limit;
    const isActive = payload.is_active !== undefined ? Boolean(payload.is_active) : existing.is_active;

    if (!senderName) throw new Error('Sender name cannot be empty.');
    if (!isValidEmail(email)) throw new Error('Valid email is required.');

    let secretSource = payload.secret_source ? (payload.secret_source === 'env_ref' ? 'env_ref' : 'encrypted') : existing.secret_source;
    let secretEnvKey = existing.secret_env_key;
    let encryptedSecret = existing.encrypted_secret;
    let secretHint = existing.secret_hint;

    if (secretSource === 'env_ref') {
      const candidateEnv = String(payload.secret_env_key || existing.secret_env_key || '').trim().toUpperCase();
      if (!/^[A-Z][A-Z0-9_]{2,79}$/.test(candidateEnv)) {
        throw new Error('Valid uppercase Env Variable name is required for env reference mode.');
      }
      secretEnvKey = candidateEnv;
      encryptedSecret = null;
      secretHint = `ENV:${secretEnvKey}`;
    } else if (payload.secret_key && String(payload.secret_key).trim() !== '') {
      const rawSecret = String(payload.secret_key).trim();
      encryptedSecret = encryptSecret(rawSecret);
      secretEnvKey = null;
      secretHint = maskSecretHint(rawSecret);
    }

    const res = await db.query(
      `UPDATE email_sender_accounts
       SET sender_name = $1, email = $2, provider = $3, smtp_host = $4, smtp_port = $5,
           smtp_secure = $6, smtp_user = $7, api_endpoint = $8, secret_source = $9,
           secret_env_key = $10, encrypted_secret = $11, secret_hint = $12,
           daily_limit = $13, is_active = $14, updated_at = CURRENT_TIMESTAMP
       WHERE id = $15 AND tenant_id = $16
       RETURNING ${SAFE_SENDER_COLUMNS}`,
      [
        senderName, email, provider, smtpHost || null, smtpPort, smtpSecure,
        smtpUser || null, apiEndpoint, secretSource, secretEnvKey, encryptedSecret,
        secretHint, dailyLimit, isActive, senderId, tenantId
      ]
    );
    return res.rows[0];
  }

  async deleteSender(tenantId, senderId) {
    const res = await db.query(
      `DELETE FROM email_sender_accounts WHERE id = $1 AND tenant_id = $2 RETURNING id`,
      [senderId, tenantId]
    );
    return res.rows.length > 0;
  }

  /**
   * Dispatch a single email through SMTP (nodemailer) or Mail API providers (Axios)
   * using strictly server-side decrypted or env-referenced secrets.
   */
  async dispatchViaSenderRow(senderRow, mail) {
    const secret = resolveSenderSecret(senderRow);
    if (!secret) {
      const refDesc = senderRow.secret_source === 'env_ref'
        ? `Server environment variable "${senderRow.secret_env_key}" is not set.`
        : 'Sender secret key is missing or unreadable.';
      throw new Error(refDesc);
    }

    const fromFormatted = `"${senderRow.sender_name.replace(/"/g, '')}" <${senderRow.email}>`;
    const provider = (senderRow.provider || 'smtp').toLowerCase();

    if (provider === 'smtp' || provider === 'gmail_smtp') {
      const transporter = nodemailer.createTransport({
        host: senderRow.smtp_host || 'smtp.gmail.com',
        port: Number(senderRow.smtp_port || 587),
        secure: Boolean(senderRow.smtp_secure),
        auth: {
          user: senderRow.smtp_user || senderRow.email,
          pass: secret
        },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000
      });

      const info = await transporter.sendMail({
        from: fromFormatted,
        to: mail.to,
        subject: mail.subject,
        html: mail.html,
        headers: {
          'List-Unsubscribe': `<mailto:${senderRow.email}?subject=Unsubscribe>`
        }
      });

      return { messageId: info.messageId || `smtp-${Date.now()}` };
    }

    if (provider === 'resend') {
      const resp = await axios.post(
        'https://api.resend.com/emails',
        {
          from: fromFormatted,
          to: [mail.to],
          subject: mail.subject,
          html: mail.html
        },
        {
          headers: {
            Authorization: `Bearer ${secret}`,
            'Content-Type': 'application/json'
          },
          timeout: 12000
        }
      );
      return { messageId: resp.data?.id || `resend-${Date.now()}` };
    }

    if (provider === 'sendgrid') {
      const resp = await axios.post(
        'https://api.sendgrid.com/v3/mail/send',
        {
          personalizations: [{ to: [{ email: mail.to }] }],
          from: { email: senderRow.email, name: senderRow.sender_name },
          subject: mail.subject,
          content: [{ type: 'text/html', value: mail.html }]
        },
        {
          headers: {
            Authorization: `Bearer ${secret}`,
            'Content-Type': 'application/json'
          },
          timeout: 12000
        }
      );
      return { messageId: resp.headers?.['x-message-id'] || `sg-${Date.now()}` };
    }

    if (provider === 'brevo') {
      const resp = await axios.post(
        'https://api.brevo.com/v3/smtp/email',
        {
          sender: { name: senderRow.sender_name, email: senderRow.email },
          to: [{ email: mail.to }],
          subject: mail.subject,
          htmlContent: mail.html
        },
        {
          headers: {
            'api-key': secret,
            'Content-Type': 'application/json'
          },
          timeout: 12000
        }
      );
      return { messageId: resp.data?.messageId || `brevo-${Date.now()}` };
    }

    if (provider === 'custom_api') {
      if (!senderRow.api_endpoint) {
        throw new Error('Custom API endpoint is not configured for this sender.');
      }
      const resp = await axios.post(
        senderRow.api_endpoint,
        {
          from: { name: senderRow.sender_name, email: senderRow.email },
          to: mail.to,
          subject: mail.subject,
          html: mail.html
        },
        {
          headers: {
            Authorization: `Bearer ${secret}`,
            'Content-Type': 'application/json'
          },
          timeout: 12000
        }
      );
      return { messageId: resp.data?.id || resp.data?.messageId || `api-${Date.now()}` };
    }

    throw new Error(`Unsupported provider: ${provider}`);
  }

  async testSender(tenantId, senderId, testRecipient = '') {
    const res = await db.query(
      `SELECT * FROM email_sender_accounts WHERE id = $1 AND tenant_id = $2`,
      [senderId, tenantId]
    );
    if (res.rows.length === 0) {
      throw new Error('Sender account not found.');
    }
    const senderRow = res.rows[0];
    const secret = resolveSenderSecret(senderRow);

    if (!secret) {
      const msg = senderRow.secret_source === 'env_ref'
        ? `Environment variable "${senderRow.secret_env_key}" is missing on the server.`
        : 'Encrypted secret could not be decrypted. Please re-enter the key.';
      await db.query(
        `UPDATE email_sender_accounts SET last_error = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
        [msg, senderId]
      );
      throw new Error(msg);
    }

    try {
      const provider = (senderRow.provider || 'smtp').toLowerCase();
      let details = '';

      if (provider === 'smtp' || provider === 'gmail_smtp') {
        const transporter = nodemailer.createTransport({
          host: senderRow.smtp_host || 'smtp.gmail.com',
          port: Number(senderRow.smtp_port || 587),
          secure: Boolean(senderRow.smtp_secure),
          auth: {
            user: senderRow.smtp_user || senderRow.email,
            pass: secret
          },
          connectionTimeout: 10000
        });
        await transporter.verify();
        details = `SMTP handshake verified (${senderRow.smtp_host}:${senderRow.smtp_port}).`;
      } else {
        details = `Provider "${provider.toUpperCase()}" secret resolved cleanly.`;
      }

      if (testRecipient && isValidEmail(testRecipient)) {
        const dispatchRes = await this.dispatchViaSenderRow(senderRow, {
          to: testRecipient.trim(),
          subject: `LoomLead Sender Test from ${senderRow.sender_name}`,
          html: `<p>Your sender account <strong>${escapeHtml(senderRow.email)}</strong> (${escapeHtml(provider)}) is working properly.</p>`
        });
        details = `Test email sent to ${testRecipient.trim()} (Message ID: ${dispatchRes.messageId}).`;
      }

      await db.query(
        `UPDATE email_sender_accounts
         SET last_verified_at = CURRENT_TIMESTAMP, last_error = NULL, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [senderId]
      );

      return { verified: true, message: details };
    } catch (err) {
      const safeErr = String(err.message || 'Verification failed').slice(0, 400);
      await db.query(
        `UPDATE email_sender_accounts SET last_error = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
        [safeErr, senderId]
      );
      throw new Error(safeErr);
    }
  }

  // =====================================================================
  // 2. BRANCH A & B TEMPLATES
  // =====================================================================

  async ensureDefaultTemplates(tenantId) {
    for (const [branchKey, tpl] of Object.entries(DEFAULT_TEMPLATES)) {
      await db.query(
        `INSERT INTO email_campaign_templates (tenant_id, branch_key, name, subject, body_html)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (tenant_id, branch_key) DO NOTHING`,
        [tenantId, branchKey, tpl.name, tpl.subject, tpl.body_html]
      );
    }
  }

  async getTemplates(tenantId) {
    await this.ensureDefaultTemplates(tenantId);
    const res = await db.query(
      `SELECT id, tenant_id, branch_key, name, subject, body_html, updated_at
       FROM email_campaign_templates
       WHERE tenant_id = $1
       ORDER BY branch_key ASC`,
      [tenantId]
    );
    return res.rows;
  }

  async updateTemplate(tenantId, branchKey, payload) {
    if (!['has_website', 'no_website'].includes(branchKey)) {
      throw new Error("branch_key must be 'has_website' or 'no_website'.");
    }
    await this.ensureDefaultTemplates(tenantId);

    const name = String(payload.name || DEFAULT_TEMPLATES[branchKey].name).trim();
    const subject = String(payload.subject || '').trim();
    const bodyHtml = String(payload.body_html || '').trim();

    if (!subject || !bodyHtml) {
      throw new Error('Template subject and body are required.');
    }

    const res = await db.query(
      `UPDATE email_campaign_templates
       SET name = $1, subject = $2, body_html = $3, updated_at = CURRENT_TIMESTAMP
       WHERE tenant_id = $4 AND branch_key = $5
       RETURNING id, tenant_id, branch_key, name, subject, body_html, updated_at`,
      [name, subject, bodyHtml, tenantId, branchKey]
    );
    return res.rows[0];
  }

  async resetTemplate(tenantId, branchKey) {
    if (!['has_website', 'no_website'].includes(branchKey)) {
      throw new Error("branch_key must be 'has_website' or 'no_website'.");
    }
    const def = DEFAULT_TEMPLATES[branchKey];
    const res = await db.query(
      `INSERT INTO email_campaign_templates (tenant_id, branch_key, name, subject, body_html)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (tenant_id, branch_key)
       DO UPDATE SET name = EXCLUDED.name, subject = EXCLUDED.subject, body_html = EXCLUDED.body_html, updated_at = CURRENT_TIMESTAMP
       RETURNING id, tenant_id, branch_key, name, subject, body_html, updated_at`,
      [tenantId, branchKey, def.name, def.subject, def.body_html]
    );
    return res.rows[0];
  }

  // =====================================================================
  // 3. LEAD EVALUATION, DRY-RUN PREVIEW & CAMPAIGN LAUNCH
  // =====================================================================

  async fetchCandidateLeads(tenantId, options = {}) {
    const sourceFilter = String(options.source_filter || 'All').trim();
    const statusFilter = String(options.status_filter || 'All').trim();
    const batchLimit = Math.max(1, Math.min(500, parseInt(options.batch_limit || '50', 10) || 50));
    const leadIds = Array.isArray(options.lead_ids) ? options.lead_ids.filter(Boolean) : [];

    const conditions = ['tenant_id = $1', 'is_deleted = FALSE', "email IS NOT NULL AND TRIM(email) != ''"];
    const params = [tenantId];

    if (leadIds.length > 0) {
      params.push(leadIds);
      conditions.push(`id = ANY($${params.length}::uuid[])`);
    }
    if (sourceFilter && sourceFilter !== 'All') {
      params.push(sourceFilter);
      conditions.push(`source = $${params.length}`);
    }
    if (statusFilter && statusFilter !== 'All') {
      params.push(statusFilter);
      conditions.push(`status = $${params.length}`);
    }

    params.push(batchLimit);
    const res = await db.query(
      `SELECT id, name, company_name, email, phone, website, city, category, source, status, created_at
       FROM leads
       WHERE ${conditions.join(' AND ')}
       ORDER BY created_at DESC
       LIMIT $${params.length}`,
      params
    );
    return res.rows;
  }

  async resolveSendersForRun(tenantId, options) {
    const allSenders = await this.listSenders(tenantId);
    const activeSenders = allSenders.filter(s => s.is_active);
    const senderMode = options.sender_mode === 'round_robin' ? 'round_robin' : 'explicit';

    if (senderMode === 'explicit') {
      if (!options.sender_id) {
        throw new Error('Please choose a "Send From" sender email account.');
      }
      const chosen = activeSenders.find(s => s.id === options.sender_id);
      if (!chosen) {
        throw new Error('Selected "Send From" sender account is inactive or does not exist.');
      }
      return { senderMode, chosenSender: chosen, activePool: activeSenders };
    }

    if (activeSenders.length === 0) {
      throw new Error('No active sender accounts available for Round-Robin.');
    }
    return { senderMode, chosenSender: activeSenders[0], activePool: activeSenders };
  }

  async buildExecutionPlan(tenantId, options = {}, { performLiveWebsiteCheck = false } = {}) {
    const { senderMode, chosenSender, activePool } = await this.resolveSendersForRun(tenantId, options);
    const templates = await this.getTemplates(tenantId);
    const tplMap = {
      has_website: templates.find(t => t.branch_key === 'has_website'),
      no_website: templates.find(t => t.branch_key === 'no_website')
    };

    const leads = await this.fetchCandidateLeads(tenantId, options);
    const allowResend = Boolean(options.allow_resend);

    // Preload previously Sent emails for fast dedup
    const sentHistoryRes = await db.query(
      `SELECT LOWER(recipient_email) as email_key
       FROM email_outreach_logs
       WHERE tenant_id = $1 AND status = 'Sent'`,
      [tenantId]
    );
    const sentEmailsSet = new Set(sentHistoryRes.rows.map(r => r.email_key));
    const seenInBatch = new Set();

    const items = [];
    const summary = {
      totalLeadsScanned: leads.length,
      eligibleCount: 0,
      branchACount: 0,
      branchBCount: 0,
      skippedCount: 0,
      invalidEmailCount: 0,
      dndSkippedCount: 0,
      duplicateSkippedCount: 0
    };

    let rrIndex = 0;

    for (const lead of leads) {
      const cleanEmail = String(lead.email || '').trim().toLowerCase();
      const websiteInfo = await this.inspectWebsite(lead.website, performLiveWebsiteCheck);
      const branchKey = websiteInfo.hasWebsite ? 'has_website' : 'no_website';
      const template = tplMap[branchKey];

      const assignedSender =
        senderMode === 'round_robin'
          ? activePool[rrIndex % activePool.length]
          : chosenSender;

      const rendered = this.renderTemplate(template, lead, assignedSender, websiteInfo);

      let status = 'Queued';
      let skipReason = null;

      if (!isValidEmail(cleanEmail)) {
        status = 'Skipped';
        skipReason = 'Invalid recipient email address';
        summary.invalidEmailCount++;
        summary.skippedCount++;
      } else if (seenInBatch.has(cleanEmail)) {
        status = 'Skipped';
        skipReason = 'Duplicate recipient email in selected batch';
        summary.duplicateSkippedCount++;
        summary.skippedCount++;
      } else {
        const dndCheck = await suppressionService.canContact(tenantId, { ...lead, email: cleanEmail }, 'email');
        if (!dndCheck.allowed) {
          status = 'Skipped';
          skipReason = `Suppressed / DND (${dndCheck.reason || 'opted-out'})`;
          summary.dndSkippedCount++;
          summary.skippedCount++;
        } else if (!allowResend && sentEmailsSet.has(cleanEmail)) {
          status = 'Skipped';
          skipReason = 'Already pitched via automated email previously (duplicate protection)';
          summary.duplicateSkippedCount++;
          summary.skippedCount++;
        } else {
          seenInBatch.add(cleanEmail);
          summary.eligibleCount++;
          if (branchKey === 'has_website') summary.branchACount++;
          else summary.branchBCount++;
          if (senderMode === 'round_robin') rrIndex++;
        }
      }

      items.push({
        lead_id: lead.id,
        recipient_email: cleanEmail || lead.email,
        recipient_name: lead.name || '',
        company_name: lead.company_name || lead.name || '',
        source: lead.source,
        detected_website: websiteInfo.normalizedUrl || lead.website || null,
        website_status: websiteInfo.websiteStatus,
        routing_branch: branchKey,
        template_name: template.name,
        sender_id: assignedSender.id,
        sender_email: assignedSender.email,
        sender_name: assignedSender.sender_name,
        subject: rendered.subject,
        rendered_body: rendered.html,
        status,
        error_reason: skipReason
      });
    }

    return {
      summary,
      senderInfo: {
        sender_mode: senderMode,
        chosen_sender_email: chosenSender.email,
        chosen_sender_name: chosenSender.sender_name,
        active_pool_size: activePool.length
      },
      items
    };
  }

  async dryRunCampaign(tenantId, options = {}) {
    return this.buildExecutionPlan(tenantId, options, {
      performLiveWebsiteCheck: Boolean(options.website_check_live)
    });
  }

  async launchCampaign(tenantId, userId, options = {}) {
    const campaignName = String(options.name || '').trim() || `Outreach Batch ${new Date().toLocaleDateString()}`;
    const delaySeconds = Math.max(0, Math.min(300, parseInt(options.delay_seconds ?? '3', 10) || 0));
    const batchLimit = Math.max(1, Math.min(500, parseInt(options.batch_limit || '50', 10) || 50));
    const fallbackEnabled = Boolean(options.fallback_enabled);
    const websiteCheckLive = Boolean(options.website_check_live);
    const allowResend = Boolean(options.allow_resend);
    const sourceFilter = String(options.source_filter || 'All').trim();
    const statusFilter = String(options.status_filter || 'All').trim();

    let scheduledAt = null;
    if (options.scheduled_at) {
      const parsed = new Date(options.scheduled_at);
      if (!Number.isNaN(parsed.getTime()) && parsed.getTime() > Date.now() + 5000) {
        scheduledAt = parsed;
      }
    }

    const plan = await this.buildExecutionPlan(tenantId, {
      ...options,
      batch_limit: batchLimit
    }, { performLiveWebsiteCheck: websiteCheckLive });

    if (plan.items.length === 0) {
      throw new Error('No leads with email addresses matched your selected filters.');
    }

    const initialStatus = plan.summary.eligibleCount === 0
      ? 'completed'
      : (scheduledAt ? 'scheduled' : 'queued');

    const client = await db.pool.connect();
    let createdCampaign;
    try {
      await client.query('BEGIN');

      const campRes = await client.query(
        `INSERT INTO email_campaigns (
          tenant_id, name, sender_mode, sender_id, fallback_enabled,
          source_filter, status_filter, website_check_live, allow_resend,
          delay_seconds, batch_limit, status, total_targets, queued_count,
          sent_count, failed_count, skipped_count, scheduled_at, started_at,
          completed_at, created_by
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, 0, 0, $15, $16, $17, $18, $19)
        RETURNING *`,
        [
          tenantId,
          campaignName,
          plan.senderInfo.sender_mode,
          options.sender_id || null,
          fallbackEnabled,
          sourceFilter,
          statusFilter,
          websiteCheckLive,
          allowResend,
          delaySeconds,
          batchLimit,
          initialStatus,
          plan.items.length,
          plan.summary.eligibleCount,
          plan.summary.skippedCount,
          scheduledAt,
          scheduledAt ? null : new Date(),
          plan.summary.eligibleCount === 0 ? new Date() : null,
          userId || null
        ]
      );
      createdCampaign = campRes.rows[0];

      const baseMs = scheduledAt ? scheduledAt.getTime() : Date.now();
      let queueIdx = 0;

      for (const item of plan.items) {
        const nextAttempt = item.status === 'Queued'
          ? new Date(baseMs + queueIdx * delaySeconds * 1000)
          : new Date();
        if (item.status === 'Queued') queueIdx++;

        await client.query(
          `INSERT INTO email_outreach_logs (
            tenant_id, campaign_id, lead_id, recipient_email, recipient_name, company_name,
            detected_website, website_status, routing_branch, template_name,
            sender_id, sender_email, subject, rendered_body, status, error_reason, next_attempt_at
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)`,
          [
            tenantId,
            createdCampaign.id,
            item.lead_id,
            item.recipient_email,
            item.recipient_name,
            item.company_name,
            item.detected_website,
            item.website_status,
            item.routing_branch,
            item.template_name,
            item.sender_id,
            item.sender_email,
            item.subject,
            item.rendered_body,
            item.status,
            item.error_reason,
            nextAttempt
          ]
        );
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    return {
      campaign: createdCampaign,
      summary: plan.summary
    };
  }

  // =====================================================================
  // 4. CAMPAIGNS & AUDIT LOGS QUERIES / CONTROLS
  // =====================================================================

  async listCampaigns(tenantId) {
    const res = await db.query(
      `SELECT c.*, s.email as sender_email, s.sender_name
       FROM email_campaigns c
       LEFT JOIN email_sender_accounts s ON c.sender_id = s.id
       WHERE c.tenant_id = $1
       ORDER BY c.created_at DESC
       LIMIT 100`,
      [tenantId]
    );
    return res.rows;
  }

  async updateCampaignStatus(tenantId, campaignId, nextStatus) {
    if (!['paused', 'queued'].includes(nextStatus)) {
      throw new Error('Invalid campaign status transition.');
    }
    const res = await db.query(
      `UPDATE email_campaigns
       SET status = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 AND tenant_id = $3 AND status IN ('queued', 'scheduled', 'running', 'paused')
       RETURNING *`,
      [nextStatus, campaignId, tenantId]
    );
    if (res.rows.length === 0) {
      throw new Error('Campaign not found or already completed.');
    }
    return res.rows[0];
  }

  async retryFailedLogs(tenantId, campaignId) {
    const res = await db.query(
      `UPDATE email_outreach_logs
       SET status = 'Queued', retry_count = 0, error_reason = NULL, next_attempt_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE tenant_id = $1 AND campaign_id = $2 AND status = 'Failed'
       RETURNING id`,
      [tenantId, campaignId]
    );
    if (res.rows.length > 0) {
      await this.syncCampaignCounters(campaignId, true);
    }
    return { requeued: res.rows.length };
  }

  async syncCampaignCounters(campaignId, forceActive = false) {
    if (!campaignId) return;
    const countsRes = await db.query(
      `SELECT
         COUNT(*) FILTER (WHERE status = 'Queued') as queued_cnt,
         COUNT(*) FILTER (WHERE status = 'Sent') as sent_cnt,
         COUNT(*) FILTER (WHERE status = 'Failed') as failed_cnt,
         COUNT(*) FILTER (WHERE status = 'Skipped') as skipped_cnt
       FROM email_outreach_logs
       WHERE campaign_id = $1`,
      [campaignId]
    );
    const c = countsRes.rows[0];
    const q = parseInt(c.queued_cnt, 10) || 0;
    const s = parseInt(c.sent_cnt, 10) || 0;
    const f = parseInt(c.failed_cnt, 10) || 0;
    const sk = parseInt(c.skipped_cnt, 10) || 0;

    let statusUpdate = null;
    if (q === 0) statusUpdate = 'completed';
    else if (forceActive) statusUpdate = 'running';

    await db.query(
      `UPDATE email_campaigns
       SET queued_count = $1,
           sent_count = $2,
           failed_count = $3,
           skipped_count = $4,
           status = COALESCE($5, status),
           completed_at = CASE WHEN $1 = 0 THEN CURRENT_TIMESTAMP ELSE NULL END,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $6`,
      [q, s, f, sk, statusUpdate, campaignId]
    );
  }

  async listAuditLogs(tenantId, filters = {}) {
    const conditions = ['l.tenant_id = $1'];
    const params = [tenantId];

    if (filters.campaign_id && filters.campaign_id !== 'All') {
      params.push(filters.campaign_id);
      conditions.push(`l.campaign_id = $${params.length}`);
    }
    if (filters.status && filters.status !== 'All') {
      params.push(filters.status);
      conditions.push(`l.status = $${params.length}`);
    }
    if (filters.branch && filters.branch !== 'All') {
      params.push(filters.branch);
      conditions.push(`l.routing_branch = $${params.length}`);
    }
    if (filters.search && String(filters.search).trim() !== '') {
      params.push(`%${String(filters.search).trim()}%`);
      conditions.push(`(l.recipient_email ILIKE $${params.length} OR l.company_name ILIKE $${params.length} OR l.detected_website ILIKE $${params.length})`);
    }

    const limit = Math.max(1, Math.min(500, parseInt(filters.limit || '200', 10) || 200));
    params.push(limit);

    const res = await db.query(
      `SELECT l.id, l.campaign_id, c.name as campaign_name, l.lead_id, l.recipient_email,
              l.recipient_name, l.company_name, l.detected_website, l.website_status,
              l.routing_branch, l.template_name, l.sender_id, l.sender_email,
              l.subject, l.rendered_body, l.status, l.retry_count, l.max_retries,
              l.provider_message_id, l.error_reason, l.sent_at, l.created_at
       FROM email_outreach_logs l
       LEFT JOIN email_campaigns c ON l.campaign_id = c.id
       WHERE ${conditions.join(' AND ')}
       ORDER BY l.created_at DESC
       LIMIT $${params.length}`,
      params
    );
    return res.rows;
  }
}

module.exports = new EmailCampaignService();
