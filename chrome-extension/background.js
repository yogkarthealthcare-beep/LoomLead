const DEFAULT_API_BASE = 'https://api.yogkart.com/loomlead/api/v1';

const DEFAULT_QUEUE_STATE = {
  isRunning: false,
  leads: [],
  currentIndex: 0,
  stats: {
    sent: 0,
    skippedAlreadySent: 0,
    skippedInvalid: 0
  },
  messageTemplate: '',
  minDelay: 25,
  maxDelay: 45,
  autoSend: true,
  autoMarkContacted: true,
  skipIfAlreadySent: true,
  duplicateKeyword: 'YogKart की तरफ़ से नमस्ते',
  attachImage: true,
  lastStatus: 'Idle',
  lastError: ''
};

async function safeJsonParse(resp) {
  const txt = await resp.text();
  try {
    return txt ? JSON.parse(txt) : {};
  } catch {
    return {
      success: false,
      message: /^\s*</.test(txt)
        ? `Server returned HTML (HTTP ${resp.status}). Backend may be offline.`
        : `Invalid response (${resp.status})`
    };
  }
}

function normalizePhoneKey(leadOrPhone) {
  const raw = typeof leadOrPhone === 'object' && leadOrPhone !== null
    ? (leadOrPhone.waPhone || leadOrPhone.normalized_phone || leadOrPhone.phone || '')
    : (leadOrPhone || '');
  const digits = String(raw).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

async function recordSentPhone(phoneKey, reason = 'sent') {
  if (!phoneKey) return;
  const stored = await chrome.storage.local.get(['sentPhones']);
  const sentPhones = stored.sentPhones || {};
  sentPhones[phoneKey] = {
    sentAt: new Date().toISOString(),
    reason
  };
  await chrome.storage.local.set({ sentPhones });
}

function renderMessage(template, lead) {
  const name = lead.name || lead.company_name || 'Friend';
  return String(template || '').replace(/\{\{\s*name\s*\}\}/gi, name);
}

async function getOrOpenWhatsappTab(targetUrl) {
  const existingTabs = await chrome.tabs.query({ url: ['https://web.whatsapp.com/*'] });
  if (existingTabs && existingTabs.length > 0) {
    const tab = existingTabs[0];
    return await chrome.tabs.update(tab.id, { url: targetUrl, active: true });
  }
  return await chrome.tabs.create({ url: targetUrl, active: true });
}

async function markLeadContactedInCrm(lead, customNoteText) {
  const auth = await chrome.storage.local.get(['loomlead_token', 'loomlead_api_base']);
  const token = auth.loomlead_token;
  const apiBase = auth.loomlead_api_base || DEFAULT_API_BASE;
  if (!token || !lead || !lead.id) return;

  const stamp = new Date().toISOString().replace('T', ' ').slice(0, 16);
  const existingNotes = (lead.notes || '').trim();
  const appendedNote = customNoteText
    ? `[${stamp}] ${customNoteText}`
    : `[WhatsApp Extension Sent: ${stamp}]`;
  const combinedNotes = existingNotes ? `${existingNotes}\n${appendedNote}` : appendedNote;

  try {
    const resp = await fetch(`${apiBase}/leads/${encodeURIComponent(lead.id)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        status: 'Contacted',
        notes: combinedNotes
      })
    });

    const data = await safeJsonParse(resp);

    if (resp.status === 401) {
      const stored = await chrome.storage.local.get(['waQueueState']);
      if (stored.waQueueState) {
        stored.waQueueState.isRunning = false;
        stored.waQueueState.lastError = 'Session expired (401). Please re-login inside the extension.';
        await chrome.storage.local.set({ waQueueState: stored.waQueueState });
      }
      return;
    }

    if (resp.status === 403 && data.is_demo_locked) {
      const stored = await chrome.storage.local.get(['waQueueState']);
      if (stored.waQueueState) {
        stored.waQueueState.lastError = 'Demo Mode (403): CRM status updates are locked in Demo accounts.';
        await chrome.storage.local.set({ waQueueState: stored.waQueueState });
      }
      return;
    }

    if (!resp.ok) {
      const stored = await chrome.storage.local.get(['waQueueState']);
      if (stored.waQueueState) {
        stored.waQueueState.lastError = data.message || `CRM status update failed (${resp.status})`;
        await chrome.storage.local.set({ waQueueState: stored.waQueueState });
      }
    }
  } catch (err) {
    const stored = await chrome.storage.local.get(['waQueueState']);
    if (stored.waQueueState) {
      stored.waQueueState.lastError = `CRM sync network error: ${err.message}`;
      await chrome.storage.local.set({ waQueueState: stored.waQueueState });
    }
  }
}

async function navigateCurrentLead() {
  const stored = await chrome.storage.local.get(['waQueueState', 'sentPhones']);
  const state = stored.waQueueState || { ...DEFAULT_QUEUE_STATE };
  const sentPhones = stored.sentPhones || {};
  state.stats = state.stats || { sent: 0, skippedAlreadySent: 0, skippedInvalid: 0 };

  if (!state.isRunning) return;

  // Layer 1 Pre-Send Local Deduplication Loop
  while (Array.isArray(state.leads) && state.currentIndex < state.leads.length) {
    const candidate = state.leads[state.currentIndex];
    const phoneKey = normalizePhoneKey(candidate);

    if (phoneKey && sentPhones[phoneKey]) {
      state.stats.skippedAlreadySent = (state.stats.skippedAlreadySent || 0) + 1;
      state.lastStatus = `Skipped (Layer 1 Cache): ${candidate.name} (${phoneKey})`;
      state.currentIndex += 1;
      await chrome.storage.local.set({ waQueueState: state });

      if (state.autoMarkContacted && (candidate.status === 'New' || !candidate.status)) {
        await markLeadContactedInCrm(candidate, 'Skipped: Already recorded in local sent cache');
      }
      continue;
    }
    break;
  }

  if (!Array.isArray(state.leads) || state.currentIndex >= state.leads.length) {
    state.isRunning = false;
    state.lastStatus = `Completed! Sent: ${state.stats.sent}, Already Sent: ${state.stats.skippedAlreadySent}, Invalid: ${state.stats.skippedInvalid}`;
    await chrome.storage.local.set({ waQueueState: state });
    return;
  }

  const lead = state.leads[state.currentIndex];
  const phoneKey = normalizePhoneKey(lead);
  const text = renderMessage(state.messageTemplate, lead);
  const waUrl = `https://web.whatsapp.com/send?phone=${encodeURIComponent(phoneKey)}&text=${encodeURIComponent(text)}`;

  state.lastStatus = `Opening WhatsApp for ${lead.name} (${phoneKey})...`;
  state.lastError = '';
  await chrome.storage.local.set({ waQueueState: state });

  await getOrOpenWhatsappTab(waUrl);
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    const msgType = msg && (msg.type || msg.action);
    if (!msgType) return;

    if (msgType === 'START_CAMPAIGN') {
      const nextState = {
        ...DEFAULT_QUEUE_STATE,
        ...msg.payload,
        stats: { sent: 0, skippedAlreadySent: 0, skippedInvalid: 0 },
        isRunning: true,
        currentIndex: 0,
        lastStatus: 'Starting 2-Layer Dedup WhatsApp Web campaign...',
        lastError: ''
      };
      await chrome.storage.local.set({ waQueueState: nextState });
      await navigateCurrentLead();
      sendResponse({ ok: true });
      return;
    }

    if (msgType === 'STOP_CAMPAIGN') {
      const stored = await chrome.storage.local.get(['waQueueState']);
      const state = stored.waQueueState || { ...DEFAULT_QUEUE_STATE };
      const stats = state.stats || { sent: 0, skippedAlreadySent: 0, skippedInvalid: 0 };
      state.isRunning = false;
      state.lastStatus = `Stopped (${stats.sent} sent, ${stats.skippedAlreadySent} already sent, ${stats.skippedInvalid} invalid).`;
      await chrome.storage.local.set({ waQueueState: state });
      sendResponse({ ok: true });
      return;
    }

    if (msgType === 'MARK_SENT') {
      const stored = await chrome.storage.local.get(['waQueueState']);
      const state = stored.waQueueState;
      if (!state) return sendResponse({ ok: false });

      state.stats = state.stats || { sent: 0, skippedAlreadySent: 0, skippedInvalid: 0 };
      const lead = state.leads[state.currentIndex];
      const phoneKey = normalizePhoneKey(lead);

      await recordSentPhone(phoneKey, 'sent');

      state.stats.sent = (state.stats.sent || 0) + 1;
      state.lastStatus = `Sent to ${lead ? lead.name : 'contact'}! Waiting before next lead...`;
      await chrome.storage.local.set({ waQueueState: state });

      if (state.autoMarkContacted && lead) {
        await markLeadContactedInCrm(lead);
      }
      sendResponse({ ok: true });
      return;
    }

    if (msgType === 'MARK_ALREADY_SENT') {
      const stored = await chrome.storage.local.get(['waQueueState']);
      const state = stored.waQueueState;
      if (!state) return sendResponse({ ok: false });

      state.stats = state.stats || { sent: 0, skippedAlreadySent: 0, skippedInvalid: 0 };
      const lead = state.leads[state.currentIndex];
      const phoneKey = normalizePhoneKey(msg.phone || lead);

      await recordSentPhone(phoneKey, 'already_in_chat');

      state.stats.skippedAlreadySent = (state.stats.skippedAlreadySent || 0) + 1;
      state.lastStatus = `Skipped (Layer 2 Chat Scan): ${lead ? lead.name : phoneKey} already messaged`;
      state.currentIndex = (state.currentIndex || 0) + 1;
      await chrome.storage.local.set({ waQueueState: state });

      if (state.autoMarkContacted && lead) {
        await markLeadContactedInCrm(
          lead,
          msg.noteText || 'Skipped: Advertisement already sent earlier in WhatsApp chat'
        );
      }

      if (state.isRunning) {
        await navigateCurrentLead();
      }
      sendResponse({ ok: true });
      return;
    }

    if (msgType === 'MARK_SKIPPED') {
      const stored = await chrome.storage.local.get(['waQueueState']);
      const state = stored.waQueueState;
      if (!state) return sendResponse({ ok: false });

      state.stats = state.stats || { sent: 0, skippedAlreadySent: 0, skippedInvalid: 0 };
      const lead = state.leads[state.currentIndex];
      state.stats.skippedInvalid = (state.stats.skippedInvalid || 0) + 1;
      state.lastStatus = `Skipped (${msg.reason || 'Invalid / Timeout'}): ${lead ? lead.name : 'contact'}`;
      await chrome.storage.local.set({ waQueueState: state });
      sendResponse({ ok: true });
      return;
    }

    if (msgType === 'NEXT_LEAD') {
      const stored = await chrome.storage.local.get(['waQueueState']);
      const state = stored.waQueueState;
      if (!state || !state.isRunning) return sendResponse({ ok: false });

      state.currentIndex = (state.currentIndex || 0) + 1;
      await chrome.storage.local.set({ waQueueState: state });
      await navigateCurrentLead();
      sendResponse({ ok: true });
    }
  })();

  return true;
});
