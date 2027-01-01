const db = require('../config/db');
const emailCampaignService = require('./emailCampaignService');
const suppressionService = require('./suppressionService');

class EmailCampaignWorker {
  constructor() {
    this.isRunning = false;
    this.timer = null;
  }

  start() {
    const intervalMs = Math.max(
      5000,
      parseInt(process.env.EMAIL_OUTREACH_WORKER_INTERVAL_MS || '15000', 10) || 15000
    );
    console.log(`📧 Starting Email Outreach Worker (Interval: ${intervalMs}ms)...`);

    this.timer = setInterval(() => {
      this.processDueQueue().catch(err => {
        console.error('[EmailCampaignWorker] Cycle error:', err.message);
      });
    }, intervalMs);

    // Initial startup pass after 6s
    setTimeout(() => {
      this.processDueQueue().catch(err => {
        console.error('[EmailCampaignWorker] Startup pass error:', err.message);
      });
    }, 6000);
  }

  async processDueQueue() {
    if (this.isRunning) {
      return { skipped: true, reason: 'already_running' };
    }
    this.isRunning = true;

    const stats = { processed: 0, sent: 0, skipped: 0, retried: 0, failed: 0 };

    try {
      // Promote any scheduled campaigns whose scheduled_at has arrived
      await db.query(
        `UPDATE email_campaigns
         SET status = 'queued', started_at = COALESCE(started_at, CURRENT_TIMESTAMP), updated_at = CURRENT_TIMESTAMP
         WHERE status = 'scheduled' AND scheduled_at <= CURRENT_TIMESTAMP`
      );

      // Fetch due queued items belonging to active campaigns
      const dueRes = await db.query(
        `SELECT l.*, c.fallback_enabled, c.sender_mode, c.delay_seconds, c.allow_resend
         FROM email_outreach_logs l
         JOIN email_campaigns c ON l.campaign_id = c.id
         WHERE l.status = 'Queued'
           AND c.status IN ('queued', 'running')
           AND l.next_attempt_at <= CURRENT_TIMESTAMP
         ORDER BY l.next_attempt_at ASC
         LIMIT 20`
      );

      if (dueRes.rows.length === 0) {
        return stats;
      }

      const touchedCampaigns = new Set();

      for (const item of dueRes.rows) {
        stats.processed++;
        touchedCampaigns.add(item.campaign_id);

        try {
          // Ensure campaign status shows running
          await db.query(
            `UPDATE email_campaigns SET status = 'running', started_at = COALESCE(started_at, CURRENT_TIMESTAMP) WHERE id = $1 AND status = 'queued'`,
            [item.campaign_id]
          );

          // 1. Live DND / Unsubscribe Re-check right before send
          const dnd = await suppressionService.canContact(
            item.tenant_id,
            { email: item.recipient_email },
            'email'
          );
          if (!dnd.allowed) {
            await db.query(
              `UPDATE email_outreach_logs
               SET status = 'Skipped', error_reason = $1, updated_at = CURRENT_TIMESTAMP
               WHERE id = $2`,
              [`Blocked before dispatch: ${dnd.message}`, item.id]
            );
            stats.skipped++;
            continue;
          }

          // 2. Duplicate safeguard right before send
          if (!item.allow_resend) {
            const dupRes = await db.query(
              `SELECT 1 FROM email_outreach_logs
               WHERE tenant_id = $1 AND LOWER(recipient_email) = LOWER($2) AND status = 'Sent' AND id != $3
               LIMIT 1`,
              [item.tenant_id, item.recipient_email, item.id]
            );
            if (dupRes.rows.length > 0) {
              await db.query(
                `UPDATE email_outreach_logs
                 SET status = 'Skipped', error_reason = 'Duplicate email skipped before dispatch', updated_at = CURRENT_TIMESTAMP
                 WHERE id = $1`,
                [item.id]
              );
              stats.skipped++;
              continue;
            }
          }

          // 3. Resolve Sender Account (respect daily limit & optional explicit fallback)
          const senderRow = await this.pickExecutableSender(item);
          if (!senderRow) {
            // Postpone to tomorrow if daily cap reached
            const nextDay = new Date(Date.now() + 3600 * 1000);
            await db.query(
              `UPDATE email_outreach_logs
               SET next_attempt_at = $1, error_reason = 'Sender daily limit reached or inactive; postponed', updated_at = CURRENT_TIMESTAMP
               WHERE id = $2`,
              [nextDay, item.id]
            );
            continue;
          }

          // 4. Send Email via Server-Side Secret Vault
          const result = await emailCampaignService.dispatchViaSenderRow(senderRow, {
            to: item.recipient_email,
            subject: item.subject,
            html: item.rendered_body
          });

          // 5. Mark Sent & increment daily sender counter
          await db.query(
            `UPDATE email_outreach_logs
             SET status = 'Sent',
                 sender_id = $1,
                 sender_email = $2,
                 provider_message_id = $3,
                 error_reason = NULL,
                 sent_at = CURRENT_TIMESTAMP,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $4`,
            [senderRow.id, senderRow.email, result.messageId, item.id]
          );

          await db.query(
            `UPDATE email_sender_accounts
             SET sent_today = CASE WHEN last_sent_date = CURRENT_DATE THEN sent_today + 1 ELSE 1 END,
                 last_sent_date = CURRENT_DATE,
                 last_verified_at = CURRENT_TIMESTAMP,
                 last_error = NULL,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $1`,
            [senderRow.id]
          );

          stats.sent++;
        } catch (sendErr) {
          await this.handleFailure(item, sendErr.message, stats);
        }
      }

      for (const campId of touchedCampaigns) {
        await emailCampaignService.syncCampaignCounters(campId);
      }
    } finally {
      this.isRunning = false;
    }

    return stats;
  }

  async pickExecutableSender(item) {
    // Reset stale daily counters for tenant
    await db.query(
      `UPDATE email_sender_accounts
       SET sent_today = 0, last_sent_date = CURRENT_DATE
       WHERE tenant_id = $1 AND (last_sent_date IS NULL OR last_sent_date < CURRENT_DATE)`,
      [item.tenant_id]
    );

    if (item.sender_id) {
      const primaryRes = await db.query(
        `SELECT * FROM email_sender_accounts
         WHERE id = $1 AND tenant_id = $2 AND is_active = TRUE AND sent_today < daily_limit`,
        [item.sender_id, item.tenant_id]
      );
      if (primaryRes.rows.length > 0) {
        return primaryRes.rows[0];
      }
    }

    // Only fall back to another active sender if explicitly enabled by campaign settings
    if (item.fallback_enabled) {
      const fallbackRes = await db.query(
        `SELECT * FROM email_sender_accounts
         WHERE tenant_id = $1 AND is_active = TRUE AND sent_today < daily_limit
         ORDER BY sent_today ASC, created_at ASC
         LIMIT 1`,
        [item.tenant_id]
      );
      if (fallbackRes.rows.length > 0) {
        return fallbackRes.rows[0];
      }
    }

    return null;
  }

  async handleFailure(item, errorMessage, stats) {
    const safeMsg = String(errorMessage || 'Email delivery failed').slice(0, 450);
    const nextRetry = (item.retry_count || 0) + 1;
    const maxRetries = item.max_retries || 2;

    if (nextRetry <= maxRetries) {
      const backoffSeconds = nextRetry * 60;
      await db.query(
        `UPDATE email_outreach_logs
         SET status = 'Queued',
             retry_count = $1,
             error_reason = $2,
             next_attempt_at = CURRENT_TIMESTAMP + ($3 * INTERVAL '1 second'),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $4`,
        [nextRetry, `Retry ${nextRetry}/${maxRetries}: ${safeMsg}`, backoffSeconds, item.id]
      );
      stats.retried++;
    } else {
      await db.query(
        `UPDATE email_outreach_logs
         SET status = 'Failed',
             retry_count = $1,
             error_reason = $2,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $3`,
        [nextRetry, safeMsg, item.id]
      );
      stats.failed++;
    }
  }
}

module.exports = new EmailCampaignWorker();
