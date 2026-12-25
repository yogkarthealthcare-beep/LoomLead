const DEFAULT_API_BASE = 'https://api.yogkart.com/loomlead/api/v1';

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

const DEFAULT_QUEUE_STATE = {
  isRunning: false,
  leads: [],
  currentIndex: 0,
  sentCount: 0,
  skippedCount: 0,
  messageTemplate: '',
  minDelay: 25,
  maxDelay: 45,
  autoSend: true,
  autoMarkContacted: true,
  lastStatus: 'Idle',
  lastError: ''
};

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

async function navigateCurrentLead() {
  const stored = await chrome.storage.local.get(['waQueueState']);
  const state = stored.waQueueState || { ...DEFAULT_QUEUE_STATE };

  if (!state.isRunning) return;

  if (!Array.isArray(state.leads) || state.currentIndex >= state.leads.length) {
    state.isRunning = false;
    state.lastStatus = `Completed! Sent: ${state.sentCount}, Skipped: ${state.skippedCount}`;
    await chrome.storage.local.set({ waQueueState: state });
    return;
  }

  const lead = state.leads[state.currentIndex];
  const text = renderMessage(state.messageTemplate, lead);
  const waUrl = `https://web.whatsapp.com/send?phone=${encodeURIComponent(lead.waPhone)}&text=${encodeURIComponent(text)}`;

  state.lastStatus = `Opening WhatsApp for ${lead.name} (${lead.waPhone})...`;
  state.lastError = '';
  await chrome.storage.local.set({ waQueueState: state });

  await getOrOpenWhatsappTab(waUrl);
}

async function markLeadContactedInCrm(lead) {
  const auth = await chrome.storage.local.get(['loomlead_token', 'loomlead_api_base']);
  const token = auth.loomlead_token;
  const apiBase = auth.loomlead_api_base || DEFAULT_API_BASE;
  if (!token || !lead || !lead.id) return;

  const stamp = new Date().toISOString().replace('T', ' ').slice(0, 16);
  const existingNotes = (lead.notes || '').trim();
  const appendedNote = `[WhatsApp Extension Sent: ${stamp}]`;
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

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    if (!msg || !msg.type) return;

    if (msg.type === 'START_CAMPAIGN') {
      const nextState = {
        ...DEFAULT_QUEUE_STATE,
        ...msg.payload,
        isRunning: true,
        currentIndex: 0,
        sentCount: 0,
        skippedCount: 0,
        lastStatus: 'Starting WhatsApp Web campaign...',
        lastError: ''
      };
      await chrome.storage.local.set({ waQueueState: nextState });
      await navigateCurrentLead();
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'STOP_CAMPAIGN') {
      const stored = await chrome.storage.local.get(['waQueueState']);
      const state = stored.waQueueState || { ...DEFAULT_QUEUE_STATE };
      state.isRunning = false;
      state.lastStatus = `Stopped by user (${state.sentCount} sent, ${state.skippedCount} skipped).`;
      await chrome.storage.local.set({ waQueueState: state });
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'MARK_SENT') {
      const stored = await chrome.storage.local.get(['waQueueState']);
      const state = stored.waQueueState;
      if (!state) return sendResponse({ ok: false });

      const lead = state.leads[state.currentIndex];
      state.sentCount = (state.sentCount || 0) + 1;
      state.lastStatus = `Sent to ${lead ? lead.name : 'contact'}! Waiting before next lead...`;
      await chrome.storage.local.set({ waQueueState: state });

      if (state.autoMarkContacted && lead) {
        await markLeadContactedInCrm(lead);
      }
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'MARK_SKIPPED') {
      const stored = await chrome.storage.local.get(['waQueueState']);
      const state = stored.waQueueState;
      if (!state) return sendResponse({ ok: false });

      const lead = state.leads[state.currentIndex];
      state.skippedCount = (state.skippedCount || 0) + 1;
      state.lastStatus = `Skipped ${lead ? lead.name : 'contact'}: ${msg.reason || 'Invalid or unavailable'}`;
      await chrome.storage.local.set({ waQueueState: state });
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'NEXT_LEAD') {
      const stored = await chrome.storage.local.get(['waQueueState']);
      const state = stored.waQueueState;
      if (!state || !state.isRunning) return sendResponse({ ok: false });

      state.currentIndex = (state.currentIndex || 0) + 1;
      await chrome.storage.local.set({ waQueueState: state });
      await navigateCurrentLead();
      sendResponse({ ok: true });
    }
  })();

  return true; // keep channel open for async response
});
