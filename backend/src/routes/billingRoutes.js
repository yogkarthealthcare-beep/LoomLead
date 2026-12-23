const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { authenticateToken } = require('../middleware/authMiddleware');

const GST_RATE = 18;

function round2(n) {
  return Math.round(Number(n) * 100) / 100;
}

/**
 * List available plans with transparent ₹99/mo + 18% GST calculation
 */
router.get('/plans', authenticateToken, async (req, res) => {
  try {
    const plansRes = await db.query(
      `SELECT id, code, name, price_monthly, price_yearly, currency, limits_json, features_json
       FROM plans
       WHERE is_active = TRUE
       ORDER BY price_monthly ASC`
    );

    const subRes = await db.query(
      `SELECT s.status, s.billing_cycle, s.expires_at, p.code as plan_code, p.name as plan_name
       FROM subscriptions s
       JOIN plans p ON s.plan_id = p.id
       WHERE s.tenant_id = $1
       ORDER BY s.created_at DESC
       LIMIT 1`,
      [req.tenantId]
    );

    res.json({
      success: true,
      gst_rate: GST_RATE,
      plans: plansRes.rows,
      current_subscription: subRes.rows[0] || null
    });
  } catch (err) {
    console.error('Billing plans error:', err);
    res.status(500).json({ success: false, message: 'Failed to load plans.' });
  }
});

/**
 * Subscribe / Upgrade tenant plan with 18% GST calculation and invoice ledger entry
 * Supports:
 * - monthly (₹99 + 18% GST = ₹116.82)
 * - yearly (₹99 x 12 = ₹1,188 + 18% GST = ₹1,401.84)
 */
router.post('/subscribe', authenticateToken, async (req, res) => {
  const { plan_code = 'pro_99', billing_cycle = 'yearly', coupon_code = '' } = req.body || {};

  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');

    const planRes = await client.query(
      `SELECT * FROM plans WHERE code = $1 AND is_active = TRUE LIMIT 1`,
      [plan_code]
    );

    if (planRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Selected plan not found.' });
    }

    const plan = planRes.rows[0];
    const isYearly = billing_cycle === 'yearly';
    const monthlyRate = parseFloat(plan.price_monthly) || 0;
    const yearlyRate = parseFloat(plan.price_yearly) || (monthlyRate * 12);

    const baseAmount = round2(isYearly ? yearlyRate : monthlyRate);
    const gstAmount = round2(baseAmount * (GST_RATE / 100));
    const totalAmount = round2(baseAmount + gstAmount);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + (isYearly ? 365 : 30));

    // Update or insert subscription for tenant
    const existingSub = await client.query(
      `SELECT id FROM subscriptions WHERE tenant_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [req.tenantId]
    );

    if (existingSub.rows.length > 0) {
      await client.query(
        `UPDATE subscriptions
         SET plan_id = $1,
             status = 'active',
             billing_cycle = $2,
             starts_at = CURRENT_TIMESTAMP,
             expires_at = $3
         WHERE id = $4`,
        [plan.id, isYearly ? 'yearly' : 'monthly', expiresAt, existingSub.rows[0].id]
      );
    } else {
      await client.query(
        `INSERT INTO subscriptions (tenant_id, plan_id, status, billing_cycle, starts_at, expires_at)
         VALUES ($1, $2, 'active', $3, CURRENT_TIMESTAMP, $4)`,
        [req.tenantId, plan.id, isYearly ? 'yearly' : 'monthly', expiresAt]
      );
    }

    const invoiceNumber = `LL-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;
    const orderRes = await client.query(
      `INSERT INTO subscription_orders
       (tenant_id, user_id, plan_code, billing_cycle, base_amount, gst_rate, gst_amount, total_amount, status, invoice_number)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'paid', $9)
       RETURNING *`,
      [
        req.tenantId,
        req.user.id,
        plan.code,
        isYearly ? 'yearly' : 'monthly',
        baseAmount,
        GST_RATE,
        gstAmount,
        totalAmount,
        invoiceNumber
      ]
    );

    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: `${plan.name} (${isYearly ? 'Annual' : 'Monthly'}) activated! Total paid incl. 18% GST: ₹${totalAmount}`,
      order: orderRes.rows[0],
      subscription: {
        plan: plan.code,
        plan_name: plan.name,
        billing_cycle: isYearly ? 'yearly' : 'monthly',
        status: 'active',
        expires_at: expiresAt
      }
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Billing subscribe error:', err);
    res.status(500).json({ success: false, message: 'Failed to activate subscription.' });
  } finally {
    client.release();
  }
});

/**
 * List billing / GST order receipts for current tenant
 */
router.get('/orders', authenticateToken, async (req, res) => {
  try {
    const ordersRes = await db.query(
      `SELECT * FROM subscription_orders WHERE tenant_id = $1 ORDER BY created_at DESC LIMIT 20`,
      [req.tenantId]
    );
    res.json({ success: true, data: ordersRes.rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch billing history.' });
  }
});

module.exports = router;
