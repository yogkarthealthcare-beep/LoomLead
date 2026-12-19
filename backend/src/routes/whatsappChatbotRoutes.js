const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/authMiddleware');
const whatsappChatbotService = require('../services/whatsappChatbotService');

router.use(authenticateToken);

// 1. Templates & Website Architecture Blueprints
router.get('/templates', async (req, res) => {
  try {
    const templates = await whatsappChatbotService.getTemplates(req.tenantId);
    res.json({ success: true, data: templates });
  } catch (err) {
    console.error('Get WhatsApp templates error:', err);
    res.status(500).json({ success: false, message: 'Failed to load WhatsApp chatbot templates.' });
  }
});

router.post('/templates', async (req, res) => {
  try {
    const tpl = await whatsappChatbotService.createTemplate(req.tenantId, req.body);
    res.status(201).json({ success: true, data: tpl, message: 'Chatbot template created.' });
  } catch (err) {
    console.error('Create WhatsApp template error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});

router.put('/templates/:id', async (req, res) => {
  try {
    const updated = await whatsappChatbotService.updateTemplate(req.tenantId, req.params.id, req.body);
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Template not found.' });
    }
    res.json({ success: true, data: updated, message: 'Chatbot template updated.' });
  } catch (err) {
    console.error('Update WhatsApp template error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});

router.delete('/templates/:id', async (req, res) => {
  try {
    const deleted = await whatsappChatbotService.deleteTemplate(req.tenantId, req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Template not found.' });
    }
    res.json({ success: true, message: 'Template deleted.' });
  } catch (err) {
    console.error('Delete WhatsApp template error:', err);
    res.status(500).json({ success: false, message: 'Failed to delete template.' });
  }
});

// 2. WhatsApp Communities (e.g. Pharma Community, Medical Community)
router.get('/communities', async (req, res) => {
  try {
    const communities = await whatsappChatbotService.getCommunities(req.tenantId);
    res.json({ success: true, data: communities });
  } catch (err) {
    console.error('Get communities error:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch WhatsApp communities.' });
  }
});

router.post('/communities', async (req, res) => {
  try {
    const community = await whatsappChatbotService.createCommunity(req.tenantId, req.body);
    res.status(201).json({ success: true, data: community, message: `Community "${community.name}" created!` });
  } catch (err) {
    console.error('Create community error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});

router.delete('/communities/:id', async (req, res) => {
  try {
    const deleted = await whatsappChatbotService.deleteCommunity(req.tenantId, req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Community not found.' });
    }
    res.json({ success: true, message: 'Community deleted.' });
  } catch (err) {
    console.error('Delete community error:', err);
    res.status(500).json({ success: false, message: 'Failed to delete community.' });
  }
});

router.get('/communities/:id/members', async (req, res) => {
  try {
    const data = await whatsappChatbotService.getCommunityMembers(req.tenantId, req.params.id);
    if (!data) {
      return res.status(404).json({ success: false, message: 'Community not found.' });
    }
    res.json({ success: true, data });
  } catch (err) {
    console.error('Get community members error:', err);
    res.status(500).json({ success: false, message: 'Failed to load community members.' });
  }
});

router.post('/communities/:id/members', async (req, res) => {
  try {
    const { contacts } = req.body;
    if (!Array.isArray(contacts) || contacts.length === 0) {
      return res.status(400).json({ success: false, message: 'At least one contact is required.' });
    }
    const result = await whatsappChatbotService.addMembersToCommunity(req.tenantId, req.params.id, contacts);
    res.json({
      success: true,
      data: result,
      message: `Added ${result.added} contacts to ${result.community.name}${result.skipped ? ` (${result.skipped} skipped/duplicates)` : ''}.`
    });
  } catch (err) {
    console.error('Add community members error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});

router.delete('/communities/:id/members/:memberId', async (req, res) => {
  try {
    const removed = await whatsappChatbotService.removeCommunityMember(req.tenantId, req.params.id, req.params.memberId);
    if (!removed) {
      return res.status(404).json({ success: false, message: 'Member not found.' });
    }
    res.json({ success: true, message: 'Member removed from community.' });
  } catch (err) {
    console.error('Remove community member error:', err);
    res.status(500).json({ success: false, message: 'Failed to remove community member.' });
  }
});

// 3. AI Chatbot Customization, Conversational Replies & Project Conversion
router.post('/ai-customize', async (req, res) => {
  try {
    const { contact, goal_prompt } = req.body;
    const result = await whatsappChatbotService.aiCustomizePitch(contact || {}, goal_prompt || '');
    res.json({ success: true, data: result });
  } catch (err) {
    console.error('AI customize pitch error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});

router.post('/ai-reply', async (req, res) => {
  try {
    const { contact, message, menu_options } = req.body;
    const result = await whatsappChatbotService.aiChatReply(contact || {}, message || '', menu_options || []);
    res.json({ success: true, data: result });
  } catch (err) {
    console.error('AI chat reply error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});

router.post('/convert-to-project', async (req, res) => {
  try {
    const result = await whatsappChatbotService.convertToProject(req.tenantId, req.user.id, req.body);
    res.status(201).json({
      success: true,
      data: result,
      message: `Converted "${result.lead.company_name || result.lead.name}" to ${result.stage} Project (${result.project_type}) & created kickoff task!`
    });
  } catch (err) {
    console.error('Convert to project error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});

// 4. Zero-API Queue Preview & Send Logging
router.post('/prepare-queue', async (req, res) => {
  try {
    const result = await whatsappChatbotService.prepareQueue(req.tenantId, req.body);
    res.json({ success: true, data: result });
  } catch (err) {
    console.error('Prepare WhatsApp queue error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});

router.post('/log-send', async (req, res) => {
  try {
    const log = await whatsappChatbotService.logSend(req.tenantId, req.body);
    res.status(201).json({ success: true, data: log });
  } catch (err) {
    console.error('Log WhatsApp send error:', err);
    res.status(400).json({ success: false, message: err.message });
  }
});

router.get('/logs', async (req, res) => {
  try {
    const logs = await whatsappChatbotService.getLogs(req.tenantId, parseInt(req.query.limit || '50', 10));
    res.json({ success: true, data: logs });
  } catch (err) {
    console.error('Get WhatsApp logs error:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch WhatsApp outreach logs.' });
  }
});

module.exports = router;
