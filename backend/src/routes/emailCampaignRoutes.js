const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/authMiddleware');
const emailCampaignService = require('../services/emailCampaignService');
const emailCampaignWorker = require('../services/emailCampaignWorker');

router.use(authenticateToken);

// =====================================================================
// SENDER ACCOUNTS (MULTI-SENDER WITH MASKED SECRETS)
// =====================================================================

router.get('/senders', async (req, res) => {
  try {
    const senders = await emailCampaignService.listSenders(req.tenantId);
    res.json({ success: true, senders });
  } catch (err) {
    console.error('[EmailCampaigns] GET /senders error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to load sender accounts.' });
  }
});

router.post('/senders', async (req, res) => {
  try {
    const sender = await emailCampaignService.createSender(req.tenantId, req.user?.id, req.body || {});
    res.status(201).json({ success: true, sender });
  } catch (err) {
    const isUnique = err.code === '23505';
    const message = isUnique ? 'A sender account with this email already exists.' : (err.message || 'Failed to add sender.');
    res.status(400).json({ success: false, message });
  }
});

router.put('/senders/:id', async (req, res) => {
  try {
    const sender = await emailCampaignService.updateSender(req.tenantId, req.params.id, req.body || {});
    res.json({ success: true, sender });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message || 'Failed to update sender.' });
  }
});

router.delete('/senders/:id', async (req, res) => {
  try {
    const deleted = await emailCampaignService.deleteSender(req.tenantId, req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Sender account not found.' });
    }
    res.json({ success: true, message: 'Sender account deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to delete sender account.' });
  }
});

router.post('/senders/:id/test', async (req, res) => {
  try {
    const testRecipient = req.body?.test_recipient || '';
    const result = await emailCampaignService.testSender(req.tenantId, req.params.id, testRecipient);
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message || 'Sender connection test failed.' });
  }
});

// =====================================================================
// WEBSITE-BASED CONDITIONAL TEMPLATES (BRANCH A & BRANCH B)
// =====================================================================

router.get('/templates', async (req, res) => {
  try {
    const templates = await emailCampaignService.getTemplates(req.tenantId);
    res.json({ success: true, templates });
  } catch (err) {
    console.error('[EmailCampaigns] GET /templates error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to load campaign templates.' });
  }
});

router.put('/templates/:branchKey', async (req, res) => {
  try {
    const template = await emailCampaignService.updateTemplate(req.tenantId, req.params.branchKey, req.body || {});
    res.json({ success: true, template });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message || 'Failed to save template.' });
  }
});

router.post('/templates/:branchKey/reset', async (req, res) => {
  try {
    const template = await emailCampaignService.resetTemplate(req.tenantId, req.params.branchKey);
    res.json({ success: true, template });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message || 'Failed to reset template.' });
  }
});

// =====================================================================
// DRY-RUN PREVIEW, LAUNCH, CONTROLS & AUDIT LOGS
// =====================================================================

router.post('/dry-run', async (req, res) => {
  try {
    const preview = await emailCampaignService.dryRunCampaign(req.tenantId, req.body || {});
    res.json({ success: true, ...preview });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message || 'Failed to generate dry-run preview.' });
  }
});

router.post('/launch', async (req, res) => {
  try {
    const result = await emailCampaignService.launchCampaign(req.tenantId, req.user?.id, req.body || {});

    // Trigger immediate background queue cycle if not scheduled in future
    if (result.campaign?.status === 'queued') {
      setTimeout(() => {
        emailCampaignWorker.processDueQueue().catch(e => {
          console.error('[EmailCampaigns] Immediate dispatch error:', e.message);
        });
      }, 250);
    }

    res.status(201).json({ success: true, ...result });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message || 'Failed to launch campaign.' });
  }
});

router.get('/campaigns', async (req, res) => {
  try {
    const campaigns = await emailCampaignService.listCampaigns(req.tenantId);
    res.json({ success: true, campaigns });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to load email campaigns.' });
  }
});

router.post('/campaigns/:id/pause', async (req, res) => {
  try {
    const campaign = await emailCampaignService.updateCampaignStatus(req.tenantId, req.params.id, 'paused');
    res.json({ success: true, campaign });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.post('/campaigns/:id/resume', async (req, res) => {
  try {
    const campaign = await emailCampaignService.updateCampaignStatus(req.tenantId, req.params.id, 'queued');
    setTimeout(() => {
      emailCampaignWorker.processDueQueue().catch(() => {});
    }, 250);
    res.json({ success: true, campaign });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.post('/campaigns/:id/retry-failed', async (req, res) => {
  try {
    const result = await emailCampaignService.retryFailedLogs(req.tenantId, req.params.id);
    setTimeout(() => {
      emailCampaignWorker.processDueQueue().catch(() => {});
    }, 250);
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.post('/worker/run', async (req, res) => {
  try {
    const result = await emailCampaignWorker.processDueQueue();
    res.json({ success: true, result });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message || 'Worker run failed.' });
  }
});

router.get('/logs', async (req, res) => {
  try {
    const logs = await emailCampaignService.listAuditLogs(req.tenantId, req.query || {});
    res.json({ success: true, logs });
  } catch (err) {
    console.error('[EmailCampaigns] GET /logs error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to load email outreach logs.' });
  }
});

module.exports = router;
