const DEFAULT_API_BASE = 'https://api.yogkart.com/loomlead/api/v1';

async function parseApiResponse(resp) {
  const rawText = await resp.text();
  try {
    return rawText ? JSON.parse(rawText) : {};
  } catch {
    const isHtml = /^\s*</.test(rawText);
    const statusHint = resp.status ? `HTTP ${resp.status}` : 'Non-JSON response';
    return {
      success: false,
      _nonJson: true,
      message: isHtml
        ? `Server unreachable or returned HTML (${statusHint}). Please verify backend API is online.`
        : `Unexpected server response (${statusHint}).`
    };
  }
}

document.addEventListener('DOMContentLoaded', () => {
  let activeApiBase = DEFAULT_API_BASE;
  const globalAlert = document.getElementById('globalAlert');
  const headerStatus = document.getElementById('headerStatus');
  const apiBaseSelect = document.getElementById('apiBaseSelect');

  // Auth view elements
  const authView = document.getElementById('authView');
  const tabLoginBtn = document.getElementById('tabLoginBtn');
  const tabSignupBtn = document.getElementById('tabSignupBtn');
  const loginForm = document.getElementById('loginForm');
  const signupForm = document.getElementById('signupForm');
  const loginEmail = document.getElementById('loginEmail');
  const loginPassword = document.getElementById('loginPassword');
  const loginSubmitBtn = document.getElementById('loginSubmitBtn');

  const signupName = document.getElementById('signupName');
  const signupCompany = document.getElementById('signupCompany');
  const signupEmail = document.getElementById('signupEmail');
  const signupPhone = document.getElementById('signupPhone');
  const signupPassword = document.getElementById('signupPassword');
  const signupSubmitBtn = document.getElementById('signupSubmitBtn');
  const syncTabBtn = document.getElementById('syncTabBtn');

  // Dashboard view elements
  const dashboardView = document.getElementById('dashboardView');
  const userNameDisplay = document.getElementById('userNameDisplay');
  const userEmailDisplay = document.getElementById('userEmailDisplay');
  const refreshLeadsBtn = document.getElementById('refreshLeadsBtn');
  const logoutBtn = document.getElementById('logoutBtn');
  const sourceFilter = document.getElementById('sourceFilter');
  const batchLimitInput = document.getElementById('batchLimitInput');
  const leadCountBadge = document.getElementById('leadCountBadge');
  const leadsListContainer = document.getElementById('leadsListContainer');
  const messageTemplateInput = document.getElementById('messageTemplateInput');
  const minDelayInput = document.getElementById('minDelayInput');
  const maxDelayInput = document.getElementById('maxDelayInput');
  const autoSendCheckbox = document.getElementById('autoSendCheckbox');
  const autoMarkCheckbox = document.getElementById('autoMarkCheckbox');
  const skipIfAlreadySentCheckbox = document.getElementById('skipIfAlreadySentCheckbox');
  const duplicateKeywordInput = document.getElementById('duplicateKeywordInput');
  const attachImageCheckbox = document.getElementById('attachImageCheckbox');
  const promoImagePreview = document.getElementById('promoImagePreview');
  const customImageInput = document.getElementById('customImageInput');
  const resetImageBtn = document.getElementById('resetImageBtn');
  const sentCacheCount = document.getElementById('sentCacheCount');
  const resetSentCacheBtn = document.getElementById('resetSentCacheBtn');
  const startBtn = document.getElementById('startBtn');
  const stopBtn = document.getElementById('stopBtn');

  const progCurrent = document.getElementById('progCurrent');
  const progTotal = document.getElementById('progTotal');
  const progSent = document.getElementById('progSent');
  const progSkippedAlreadySent = document.getElementById('progSkippedAlreadySent');
  const progSkippedInvalid = document.getElementById('progSkippedInvalid');
  const progStatusText = document.getElementById('progStatusText');

  let allPendingLeads = [];
  let filteredBatchLeads = [];

  function showAlert(message, type = 'error') {
    if (!message) {
      globalAlert.classList.add('hidden');
      return;
    }
    globalAlert.textContent = message;
    globalAlert.className = `alert alert-${type}`;
    globalAlert.classList.remove('hidden');
  }

  function normalizeWaPhone(lead) {
    const raw = (lead.normalized_phone || lead.phone || '').trim();
    if (!raw) return '';
    const digits = raw.replace(/\D/g, '');
    if (!digits) return '';
    if (digits.length === 10) return `91${digits}`;
    if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
    if (digits.length < 7) return '';
    return digits;
  }

  function switchView(isAuthenticated, user = null) {
    if (isAuthenticated) {
      authView.classList.add('hidden');
      dashboardView.classList.remove('hidden');
      userNameDisplay.textContent = user?.name || 'LoomLead User';
      userEmailDisplay.textContent = user?.email || '';
      headerStatus.textContent = 'Connected';
    } else {
      dashboardView.classList.add('hidden');
      authView.classList.remove('hidden');
      headerStatus.textContent = 'Sign In Required';
    }
  }

  // Auth Tabs
  tabLoginBtn.addEventListener('click', () => {
    tabLoginBtn.classList.add('active');
    tabSignupBtn.classList.remove('active');
    loginForm.classList.remove('hidden');
    signupForm.classList.add('hidden');
    showAlert('');
  });

  tabSignupBtn.addEventListener('click', () => {
    tabSignupBtn.classList.add('active');
    tabLoginBtn.classList.remove('active');
    signupForm.classList.remove('hidden');
    loginForm.classList.add('hidden');
    showAlert('');
  });

  // Login Handler
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    showAlert('');
    loginSubmitBtn.disabled = true;
    loginSubmitBtn.textContent = 'Signing in...';

    try {
      const resp = await fetch(`${activeApiBase}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: loginEmail.value.trim(),
          password: loginPassword.value
        })
      });
      const data = await parseApiResponse(resp);
      if (!resp.ok || !data.success || !data.token) {
        throw new Error(data.message || `Login failed (${resp.status}).`);
      }

      await chrome.storage.local.set({
        loomlead_token: data.token,
        loomlead_user: data.user,
        loomlead_api_base: activeApiBase
      });
      switchView(true, data.user);
      await fetchPendingLeads();
    } catch (err) {
      showAlert(err.message, 'error');
    } finally {
      loginSubmitBtn.disabled = false;
      loginSubmitBtn.textContent = 'Login to LoomLead';
    }
  });

  // Sign Up Handler
  signupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    showAlert('');
    signupSubmitBtn.disabled = true;
    signupSubmitBtn.textContent = 'Creating account...';

    try {
      const resp = await fetch(`${activeApiBase}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: signupName.value.trim(),
          company_name: signupCompany.value.trim(),
          email: signupEmail.value.trim(),
          phone: signupPhone.value.trim(),
          password: signupPassword.value
        })
      });
      const data = await parseApiResponse(resp);
      if (!resp.ok || !data.success || !data.token) {
        throw new Error(data.message || `Registration failed (${resp.status}).`);
      }

      const sessionUser = {
        ...data.user,
        company: data.tenant?.company_name || signupCompany.value.trim()
      };

      await chrome.storage.local.set({
        loomlead_token: data.token,
        loomlead_user: sessionUser,
        loomlead_api_base: activeApiBase
      });
      switchView(true, sessionUser);
      await fetchPendingLeads();
    } catch (err) {
      showAlert(err.message, 'error');
    } finally {
      signupSubmitBtn.disabled = false;
      signupSubmitBtn.textContent = 'Create Account & Start';
    }
  });

  // Sync Token from Open LoomLead CRM Tab
  syncTabBtn.addEventListener('click', async () => {
    showAlert('');
    try {
      const tabs = await chrome.tabs.query({
        url: ['https://loomlead-ec191.web.app/*', 'http://localhost:4200/*']
      });
      if (!tabs || tabs.length === 0) {
        showAlert('No open LoomLead CRM tab found. Open loomlead-ec191.web.app or localhost:4200 and login first.', 'error');
        return;
      }

      const results = await chrome.scripting.executeScript({
        target: { tabId: tabs[0].id },
        func: () => ({
          token: localStorage.getItem('loomlead_token'),
          user: localStorage.getItem('loomlead_user')
        })
      });

      const payload = results?.[0]?.result;
      if (!payload || !payload.token) {
        showAlert('Open CRM tab is not logged in yet. Please login in the tab or use the form above.', 'error');
        return;
      }

      let parsedUser = null;
      try {
        parsedUser = payload.user ? JSON.parse(payload.user) : null;
      } catch {
        parsedUser = null;
      }

      await chrome.storage.local.set({
        loomlead_token: payload.token,
        loomlead_user: parsedUser
      });
      switchView(true, parsedUser);
      await fetchPendingLeads();
      showAlert('Synced session from your open LoomLead CRM tab!', 'success');
    } catch (err) {
      showAlert(`Could not sync from CRM tab: ${err.message}`, 'error');
    }
  });

  // Logout
  logoutBtn.addEventListener('click', async () => {
    chrome.runtime.sendMessage({ type: 'STOP_CAMPAIGN' });
    await chrome.storage.local.remove(['loomlead_token', 'loomlead_user']);
    allPendingLeads = [];
    filteredBatchLeads = [];
    switchView(false);
    showAlert('');
  });

  // Fetch Pending Leads (status=New)
  async function fetchPendingLeads() {
    showAlert('');
    leadsListContainer.innerHTML = '<div style="padding: 14px; text-align: center; color: #64748b;">Loading pending leads...</div>';

    const auth = await chrome.storage.local.get(['loomlead_token']);
    const token = auth.loomlead_token;
    if (!token) {
      switchView(false);
      return;
    }

    try {
      const resp = await fetch(`${activeApiBase}/leads?status=New&page=1&limit=100`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await parseApiResponse(resp);

      if (resp.status === 401) {
        await chrome.storage.local.remove(['loomlead_token', 'loomlead_user']);
        switchView(false);
        showAlert('Session expired (401). Please login again.', 'error');
        return;
      }

      if (resp.status === 403 && data.is_demo_locked) {
        showAlert('Demo Account Detected (403): Outbound CRM updates are locked in Demo mode. Please register a free account.', 'error');
      }

      if (!resp.ok || !data.success) {
        throw new Error(data.message || `Failed to load leads (${resp.status})`);
      }

      const rawLeads = Array.isArray(data.leads) ? data.leads : [];
      allPendingLeads = rawLeads
        .filter(l => !l.is_dnd)
        .map(l => ({ ...l, waPhone: normalizeWaPhone(l) }))
        .filter(l => Boolean(l.waPhone));

      applySourceAndBatchFilter();
    } catch (err) {
      leadsListContainer.innerHTML = `<div style="padding: 12px; color: #dc2626; text-align: center;">${err.message}</div>`;
      showAlert(err.message, 'error');
    }
  }

  function applySourceAndBatchFilter() {
    const src = sourceFilter.value;
    const limit = Math.max(1, parseInt(batchLimitInput.value, 10) || 30);

    const bySource = allPendingLeads.filter(l => {
      if (src === 'All') return true;
      const leadSrc = (l.source || '').toLowerCase();
      if (src === 'Excel Import') return leadSrc.includes('excel');
      if (src === 'Google Maps') return leadSrc.includes('google');
      return l.source === src;
    });

    filteredBatchLeads = bySource.slice(0, limit);
    leadCountBadge.textContent = String(filteredBatchLeads.length);

    if (filteredBatchLeads.length === 0) {
      leadsListContainer.innerHTML = '<div style="padding: 14px; text-align: center; color: #64748b;">No eligible pending leads found for this filter.</div>';
      return;
    }

    leadsListContainer.innerHTML = filteredBatchLeads
      .map(l => `
        <div class="lead-item">
          <span class="lead-name" title="${escapeHtml(l.name)}">${escapeHtml(l.name)}</span>
          <span class="lead-phone">${escapeHtml(l.waPhone)}</span>
        </div>
      `)
      .join('');
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  sourceFilter.addEventListener('change', applySourceAndBatchFilter);
  batchLimitInput.addEventListener('input', applySourceAndBatchFilter);
  refreshLeadsBtn.addEventListener('click', fetchPendingLeads);

  customImageInput.addEventListener('change', (e) => {
    const file = e.target?.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      showAlert('Image size must be under 3 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      await chrome.storage.local.set({ customPromoImageDataUrl: dataUrl });
      promoImagePreview.src = dataUrl;
      resetImageBtn.classList.remove('hidden');
      showAlert('Custom promo image saved!', 'success');
    };
    reader.readAsDataURL(file);
  });

  resetImageBtn.addEventListener('click', async () => {
    await chrome.storage.local.remove(['customPromoImageDataUrl']);
    promoImagePreview.src = 'assets/promo-banner.jpg';
    resetImageBtn.classList.add('hidden');
  });

  resetSentCacheBtn.addEventListener('click', async () => {
    const confirmed = window.confirm('Reset local sent-phone history cache? Previously messaged numbers will no longer be blocked by Layer 1 local cache.');
    if (!confirmed) return;
    await chrome.storage.local.set({ sentPhones: {} });
    sentCacheCount.textContent = '0';
    showAlert('Local sent-phone cache cleared.', 'info');
  });

  // Start / Stop Campaign
  startBtn.addEventListener('click', () => {
    showAlert('');
    if (filteredBatchLeads.length === 0) {
      showAlert('No pending leads available to send.', 'error');
      return;
    }
    const tpl = messageTemplateInput.value.trim();
    if (!tpl) {
      showAlert('Please enter a message template before starting.', 'error');
      return;
    }

    const minDelay = Math.max(5, parseInt(minDelayInput.value, 10) || 25);
    const maxDelay = Math.max(minDelay, parseInt(maxDelayInput.value, 10) || 45);
    const skipIfAlreadySent = !!skipIfAlreadySentCheckbox.checked;
    const duplicateKeyword = (duplicateKeywordInput.value || '').trim();

    chrome.runtime.sendMessage({
      type: 'START_CAMPAIGN',
      payload: {
        leads: filteredBatchLeads,
        messageTemplate: tpl,
        minDelay,
        maxDelay,
        autoSend: autoSendCheckbox.checked,
        autoMarkContacted: autoMarkCheckbox.checked,
        skipIfAlreadySent,
        duplicateKeyword,
        attachImage: !!attachImageCheckbox.checked
      }
    });
  });

  stopBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'STOP_CAMPAIGN' });
  });

  function renderProgressState(state) {
    if (!state) return;
    const total = Array.isArray(state.leads) ? state.leads.length : 0;
    const cur = state.isRunning ? Math.min(total, (state.currentIndex || 0) + 1) : Math.min(total, state.currentIndex || 0);
    const stats = state.stats || {};

    progCurrent.textContent = String(cur);
    progTotal.textContent = String(total);
    progSent.textContent = String(stats.sent ?? 0);
    progSkippedAlreadySent.textContent = String(stats.skippedAlreadySent ?? 0);
    progSkippedInvalid.textContent = String(stats.skippedInvalid ?? 0);
    progStatusText.textContent = state.lastStatus || 'Idle';

    startBtn.disabled = !!state.isRunning;
    stopBtn.disabled = !state.isRunning;

    if (state.lastError) {
      showAlert(state.lastError, 'error');
    }
  }

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local') return;
    if (changes.waQueueState) {
      renderProgressState(changes.waQueueState.newValue);
    }
    if (changes.sentPhones) {
      sentCacheCount.textContent = String(Object.keys(changes.sentPhones.newValue || {}).length);
    }
  });

  if (apiBaseSelect) {
    apiBaseSelect.addEventListener('change', async () => {
      activeApiBase = apiBaseSelect.value || DEFAULT_API_BASE;
      await chrome.storage.local.set({ loomlead_api_base: activeApiBase });
    });
  }

  // Initial Load
  chrome.storage.local.get(['loomlead_token', 'loomlead_user', 'loomlead_api_base', 'waQueueState', 'sentPhones', 'customPromoImageDataUrl'], (res) => {
    if (res.loomlead_api_base) {
      activeApiBase = res.loomlead_api_base;
      if (apiBaseSelect) apiBaseSelect.value = activeApiBase;
    }
    if (res.customPromoImageDataUrl) {
      promoImagePreview.src = res.customPromoImageDataUrl;
      resetImageBtn.classList.remove('hidden');
    }
    sentCacheCount.textContent = String(Object.keys(res.sentPhones || {}).length);
    if (res.waQueueState) {
      renderProgressState(res.waQueueState);
      if (res.waQueueState.messageTemplate) {
        messageTemplateInput.value = res.waQueueState.messageTemplate;
      }
      if (typeof res.waQueueState.skipIfAlreadySent === 'boolean') {
        skipIfAlreadySentCheckbox.checked = res.waQueueState.skipIfAlreadySent;
      }
      if (typeof res.waQueueState.duplicateKeyword === 'string') {
        duplicateKeywordInput.value = res.waQueueState.duplicateKeyword;
      }
      if (typeof res.waQueueState.attachImage === 'boolean') {
        attachImageCheckbox.checked = res.waQueueState.attachImage;
      }
    }

    if (res.loomlead_token) {
      switchView(true, res.loomlead_user || null);
      fetchPendingLeads();
    } else {
      switchView(false);
    }
  });
});
