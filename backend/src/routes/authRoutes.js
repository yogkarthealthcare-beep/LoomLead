const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const axios = require('axios');
const db = require('../config/db');
const { authenticateToken } = require('../middleware/authMiddleware');

const JWT_SECRET = process.env.JWT_SECRET || 'loomlead_super_secret_jwt_key_2026_xyz!@#';

const ALLOWED_FRONTEND_ORIGINS = [
  'https://loomlead-ec191.web.app',
  'https://loomlead-ec191.firebaseapp.com',
  'http://localhost:4200'
];

function isGoogleConfigured() {
  const cid = process.env.GOOGLE_CLIENT_ID || '';
  const csec = process.env.GOOGLE_CLIENT_SECRET || '';
  return (
    cid.trim().length > 10 &&
    csec.trim().length > 5 &&
    !cid.includes('your_google_client_id') &&
    !csec.includes('your_google_client_secret')
  );
}

function resolveFrontendOrigin(candidate) {
  if (candidate && ALLOWED_FRONTEND_ORIGINS.includes(candidate)) {
    return candidate;
  }
  const envOrigin = (process.env.FRONTEND_URL || '').trim().replace(/\/$/, '');
  if (envOrigin) return envOrigin;
  return 'https://loomlead-ec191.web.app';
}

/**
 * Login User & Tenant
 */
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Email and password are required.' });
  }

  try {
    const userRes = await db.query(
      `SELECT u.id, u.tenant_id, u.name, u.email, u.password_hash, u.role, u.status,
              t.company_name, t.slug, t.industry, t.currency, t.labels_config,
              p.code as plan_code, p.name as plan_name, s.status as subscription_status, s.expires_at
       FROM users u
       LEFT JOIN tenants t ON u.tenant_id = t.id
       LEFT JOIN subscriptions s ON s.tenant_id = t.id
       LEFT JOIN plans p ON s.plan_id = p.id
       WHERE u.email = $1`,
      [email]
    );

    if (userRes.rows.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const user = userRes.rows[0];

    if (user.status !== 'active') {
      return res.status(403).json({ success: false, message: 'Your account is inactive. Please contact support.' });
    }

    if (!user.password_hash) {
      return res.status(401).json({
        success: false,
        message: 'This account uses Google Sign-In. Please click "Continue with Google" to login.'
      });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    // Update last login
    await db.query(`UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = $1`, [user.id]);

    const token = jwt.sign(
      {
        id: user.id,
        tenant_id: user.tenant_id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      success: true,
      message: 'Login successful!',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        tenant_id: user.tenant_id,
        company: user.company_name,
        industry: user.industry,
        currency: user.currency,
        plan: user.plan_code || 'free',
        plan_name: user.plan_name || 'Free Plan',
        subscription_status: user.subscription_status || 'active',
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, message: 'Server login error.' });
  }
});

/**
 * Register New Tenant & Admin User (Starts on Free Plan)
 */
router.post('/register', async (req, res) => {
  const { company_name, name, email, phone, password, industry = 'General Sales' } = req.body;

  if (!company_name || !name || !email || !password) {
    return res.status(400).json({ success: false, message: 'All required fields must be filled.' });
  }

  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');

    // Check if email already registered
    const existing = await client.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      return res.status(400).json({ success: false, message: 'Email is already registered. Please login.' });
    }

    // 1. Create Tenant
    const slug = company_name.toLowerCase().replace(/[^a-z0-9]/g, '-') + '-' + Math.floor(100 + Math.random() * 900);
    const tenantRes = await client.query(
      `INSERT INTO tenants (company_name, slug, industry, email, phone)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [company_name, slug, industry, email, phone || null]
    );
    const tenant = tenantRes.rows[0];

    // 2. Assign Free Plan by default
    const planRes = await client.query(`SELECT id FROM plans WHERE code = 'free' LIMIT 1`);
    const planId = planRes.rows[0]?.id || 1;

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30); // 30-day initial cycle

    await client.query(
      `INSERT INTO subscriptions (tenant_id, plan_id, status, billing_cycle, starts_at, expires_at)
       VALUES ($1, $2, 'active', 'monthly', CURRENT_TIMESTAMP, $3)`,
      [tenant.id, planId, expiresAt]
    );

    // 3. Create Admin User
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const userRes = await client.query(
      `INSERT INTO users (tenant_id, name, email, password_hash, phone, role, status)
       VALUES ($1, $2, $3, $4, $5, 'admin', 'active')
       RETURNING id, name, email, role`,
      [tenant.id, name, email, passwordHash, phone || null]
    );
    const user = userRes.rows[0];

    // 4. Create Default Pipeline Stages
    await client.query(
      `INSERT INTO pipeline_stages (tenant_id, name, order_index, color_hex, is_won, is_lost)
       VALUES 
       ($1, 'New', 1, '#3b82f6', FALSE, FALSE),
       ($1, 'Contacted', 2, '#6366f1', FALSE, FALSE),
       ($1, 'Qualified', 3, '#eab308', FALSE, FALSE),
       ($1, 'Proposal Sent', 4, '#8b5cf6', FALSE, FALSE),
       ($1, 'Won', 5, '#10b981', TRUE, FALSE),
       ($1, 'Lost', 6, '#ef4444', FALSE, TRUE)`,
      [tenant.id]
    );

    await client.query('COMMIT');

    // Issue JWT
    const token = jwt.sign(
      { id: user.id, tenant_id: tenant.id, name: user.name, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      success: true,
      message: 'Account created successfully on Free Plan!',
      token,
      user,
      tenant,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Registration error:', err);
    res.status(500).json({ success: false, message: 'Server error during registration.' });
  } finally {
    client.release();
  }
});

/**
 * Explore Live Demo Session
 * Issues a limited preview JWT token with role: 'demo'
 */
router.post('/demo', async (req, res) => {
  try {
    const demoUserRes = await db.query(
      `SELECT u.id, u.tenant_id, u.name, u.email, u.role,
              t.company_name, t.slug, t.industry, t.currency
       FROM users u
       JOIN tenants t ON u.tenant_id = t.id
       WHERE u.role = 'demo' LIMIT 1`
    );

    let user;
    if (demoUserRes.rows.length > 0) {
      user = demoUserRes.rows[0];
    } else {
      user = {
        id: '00000000-0000-0000-0000-000000000003',
        tenant_id: '00000000-0000-0000-0000-000000000002',
        name: 'Demo Explorer',
        email: 'demo@loomlead.com',
        role: 'demo',
        company_name: 'LoomLead Interactive Demo',
        industry: 'B2B SaaS',
        currency: 'INR'
      };
    }

    const token = jwt.sign(
      {
        id: user.id,
        tenant_id: user.tenant_id,
        name: user.name,
        email: user.email,
        role: 'demo',
        is_demo: true
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      success: true,
      message: 'Demo session active! Explore features in preview mode.',
      token,
      is_demo: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: 'demo',
        is_demo: true,
        tenant_id: user.tenant_id,
        company: user.company_name,
        plan: 'demo',
        plan_name: 'Interactive Demo Mode',
        subscription_status: 'demo'
      }
    });
  } catch (err) {
    console.error('Demo auth error:', err);
    res.status(500).json({ success: false, message: 'Could not initialize demo session.' });
  }
});

/**
 * Get Current User Profile & Company
 */
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const userRes = await db.query(
      `SELECT u.id, u.name, u.email, u.phone, u.role, u.avatar_url,
              t.company_name, t.slug, t.industry, t.currency, t.labels_config,
              p.code as plan_code, p.name as plan_name, s.status as subscription_status, s.expires_at
       FROM users u
       LEFT JOIN tenants t ON u.tenant_id = t.id
       LEFT JOIN subscriptions s ON s.tenant_id = t.id
       LEFT JOIN plans p ON s.plan_id = p.id
       WHERE u.id = $1`,
      [req.user.id]
    );

    if (userRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    res.json({ success: true, profile: userRes.rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * Check if Google OAuth 2.0 credentials are configured in backend .env
 */
router.get('/google/config', (req, res) => {
  res.json({
    success: true,
    configured: isGoogleConfigured(),
    callback_url: process.env.GOOGLE_CALLBACK_URL || 'https://api.yogkart.com/loomlead/api/v1/auth/google/callback'
  });
});

/**
 * Step 1: Redirect user to Google OAuth 2.0 consent screen (for both Login & Sign Up)
 */
router.get('/google/start', (req, res) => {
  const frontendOrigin = resolveFrontendOrigin(req.query.return_origin);

  if (!isGoogleConfigured()) {
    return res.redirect(
      `${frontendOrigin}/login?google_error=${encodeURIComponent(
        'Google Auth abhi configure nahi hai. Backend .env file me GOOGLE_CLIENT_ID aur GOOGLE_CLIENT_SECRET add karein.'
      )}`
    );
  }

  const clientId = process.env.GOOGLE_CLIENT_ID.trim();
  const callbackUrl =
    process.env.GOOGLE_CALLBACK_URL ||
    'https://api.yogkart.com/loomlead/api/v1/auth/google/callback';

  const statePayload = Buffer.from(JSON.stringify({ origin: frontendOrigin })).toString('base64url');

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: callbackUrl,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'offline',
    prompt: 'select_account',
    state: statePayload
  });

  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

/**
 * Step 2: Handle Google OAuth 2.0 callback, upsert user & tenant, issue JWT
 */
router.get('/google/callback', async (req, res) => {
  const { code, error, state } = req.query;

  let frontendOrigin = resolveFrontendOrigin('');
  if (state) {
    try {
      const parsed = JSON.parse(Buffer.from(String(state), 'base64url').toString('utf8'));
      frontendOrigin = resolveFrontendOrigin(parsed.origin);
    } catch {
      // ignore invalid state
    }
  }

  if (error || !code) {
    return res.redirect(
      `${frontendOrigin}/login?google_error=${encodeURIComponent('Google sign-in was cancelled or denied.')}`
    );
  }

  if (!isGoogleConfigured()) {
    return res.redirect(
      `${frontendOrigin}/login?google_error=${encodeURIComponent('Google Auth environment keys missing on server.')}`
    );
  }

  const clientId = process.env.GOOGLE_CLIENT_ID.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET.trim();
  const callbackUrl =
    process.env.GOOGLE_CALLBACK_URL ||
    'https://api.yogkart.com/loomlead/api/v1/auth/google/callback';

  const client = await db.pool.connect();
  try {
    // 1. Exchange authorization code for access token
    const tokenResp = await axios.post(
      'https://oauth2.googleapis.com/token',
      new URLSearchParams({
        code: String(code),
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: callbackUrl,
        grant_type: 'authorization_code'
      }).toString(),
      {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        timeout: 10000
      }
    );

    const accessToken = tokenResp.data?.access_token;
    if (!accessToken) {
      throw new Error('Failed to obtain Google access token.');
    }

    // 2. Fetch Google user profile
    const profileResp = await axios.get('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
      timeout: 10000
    });

    const gProfile = profileResp.data || {};
    const googleId = String(gProfile.id || '');
    const email = String(gProfile.email || '').trim().toLowerCase();
    const name = String(gProfile.name || email.split('@')[0] || 'LoomLead User').trim();
    const avatarUrl = gProfile.picture || null;

    if (!email) {
      throw new Error('Google account did not provide an email address.');
    }

    await client.query('BEGIN');

    // 3. Look up existing user by google_id or email
    const existingRes = await client.query(
      `SELECT u.id, u.tenant_id, u.name, u.email, u.role, u.status
       FROM users u
       WHERE u.google_id = $1 OR LOWER(u.email) = LOWER($2)
       LIMIT 1`,
      [googleId, email]
    );

    let userRecord;
    let tenantId;

    if (existingRes.rows.length > 0) {
      const existing = existingRes.rows[0];
      if (existing.status !== 'active') {
        await client.query('ROLLBACK');
        return res.redirect(`${frontendOrigin}/login?google_error=${encodeURIComponent('Account is inactive.')}`);
      }
      await client.query(
        `UPDATE users
         SET google_id = COALESCE(google_id, $1),
             avatar_url = COALESCE($2, avatar_url),
             auth_provider = COALESCE(NULLIF(auth_provider, ''), 'google'),
             last_login_at = CURRENT_TIMESTAMP
         WHERE id = $3`,
        [googleId, avatarUrl, existing.id]
      );
      userRecord = existing;
      tenantId = existing.tenant_id;
    } else {
      // 4. First-time Google Sign Up -> Create dedicated Workspace Tenant + Free/Starter Subscription + Admin User
      const workspaceName = `${name}'s Workspace`;
      const slug =
        name.toLowerCase().replace(/[^a-z0-9]/g, '-').slice(0, 30) +
        '-' +
        Math.floor(100 + Math.random() * 900);

      const tenantRes = await client.query(
        `INSERT INTO tenants (company_name, slug, industry, email)
         VALUES ($1, $2, 'General Sales', $3)
         RETURNING id`,
        [workspaceName, slug, email]
      );
      tenantId = tenantRes.rows[0].id;

      const planRes = await client.query(`SELECT id FROM plans WHERE code = 'free' LIMIT 1`);
      const planId = planRes.rows[0]?.id || 1;
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 30);

      await client.query(
        `INSERT INTO subscriptions (tenant_id, plan_id, status, billing_cycle, starts_at, expires_at)
         VALUES ($1, $2, 'active', 'monthly', CURRENT_TIMESTAMP, $3)`,
        [tenantId, planId, expiresAt]
      );

      const newUserRes = await client.query(
        `INSERT INTO users (tenant_id, name, email, google_id, auth_provider, avatar_url, role, status)
         VALUES ($1, $2, $3, $4, 'google', $5, 'admin', 'active')
         RETURNING id, tenant_id, name, email, role`,
        [tenantId, name, email, googleId, avatarUrl]
      );
      userRecord = newUserRes.rows[0];

      await client.query(
        `INSERT INTO pipeline_stages (tenant_id, name, order_index, color_hex, is_won, is_lost)
         VALUES 
         ($1, 'New', 1, '#3b82f6', FALSE, FALSE),
         ($1, 'Contacted', 2, '#6366f1', FALSE, FALSE),
         ($1, 'Qualified', 3, '#eab308', FALSE, FALSE),
         ($1, 'Proposal Sent', 4, '#8b5cf6', FALSE, FALSE),
         ($1, 'Won', 5, '#10b981', TRUE, FALSE),
         ($1, 'Lost', 6, '#ef4444', FALSE, TRUE)`,
        [tenantId]
      );
    }

    await client.query('COMMIT');

    const token = jwt.sign(
      {
        id: userRecord.id,
        tenant_id: tenantId,
        name: userRecord.name,
        email: userRecord.email,
        role: userRecord.role
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.redirect(`${frontendOrigin}/login?google_token=${encodeURIComponent(token)}`);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Google OAuth callback error:', err.message);
    res.redirect(
      `${frontendOrigin}/login?google_error=${encodeURIComponent('Google authentication failed. Please try again.')}`
    );
  } finally {
    client.release();
  }
});

/**
 * Exchange verified JWT (from Google callback) for full frontend UserSession object
 */
router.get('/session-from-token', authenticateToken, async (req, res) => {
  try {
    const userRes = await db.query(
      `SELECT u.id, u.tenant_id, u.name, u.email, u.role, u.avatar_url,
              t.company_name, t.industry, t.currency,
              p.code as plan_code, p.name as plan_name, s.status as subscription_status
       FROM users u
       LEFT JOIN tenants t ON u.tenant_id = t.id
       LEFT JOIN subscriptions s ON s.tenant_id = t.id
       LEFT JOIN plans p ON s.plan_id = p.id
       WHERE u.id = $1`,
      [req.user.id]
    );

    if (userRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const u = userRes.rows[0];
    res.json({
      success: true,
      user: {
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        avatar_url: u.avatar_url,
        tenant_id: u.tenant_id,
        company: u.company_name,
        industry: u.industry,
        currency: u.currency,
        plan: u.plan_code || 'free',
        plan_name: u.plan_name || 'Free Plan',
        subscription_status: u.subscription_status || 'active'
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
