/**
 * LoomLead WhatsApp Web Outreach Content Script (2-Layer Duplicate Prevention)
 * Executes strictly when waQueueState.isRunning === true and URL contains phone=
 */
(() => {
  let activeHandledUrl = '';
  let pollTimer = null;

  function findSendButton() {
    const directBtn =
      document.querySelector('button[aria-label="Send"]') ||
      document.querySelector('button[data-tab="11"]');
    if (directBtn) return directBtn;

    const icon =
      document.querySelector('span[data-icon="send"]') ||
      document.querySelector('span[data-icon="wds-ic-send-filled"]');
    if (icon) {
      return icon.closest('button') || icon;
    }
    return null;
  }

  function hasInvalidNumberModal() {
    const text = document.body ? document.body.innerText : '';
    return text.includes('Phone number shared via url is invalid');
  }

  function normalizeText(str) {
    return String(str || '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function extractTemplateMatcher(rawTemplate) {
    const stripped = normalizeText(
      String(rawTemplate || '').replace(/\{\{\s*name\s*\}\}/gi, ' ')
    );
    const prefixSnippet = stripped.slice(0, 38).trim();
    const tokens = stripped.split(' ').filter(w => w.length >= 3);
    return { stripped, prefixSnippet, tokens };
  }

  function isDuplicateInChatHistory(keyword, rawTemplate) {
    const normKeyword = normalizeText(keyword);
    const { stripped, prefixSnippet, tokens } = extractTemplateMatcher(rawTemplate);

    // Inspect ALL outgoing messages inside #main regardless of tick/read status
    const outNodes = document.querySelectorAll('#main div.message-out, #main [data-id^="true_"]');
    if (!outNodes || outNodes.length === 0) return false;

    for (const node of outNodes) {
      const msgText = normalizeText(node.innerText || node.textContent || '');
      if (!msgText) continue;

      // 1. Brand / Keyword match
      if (normKeyword && normKeyword.length >= 3 && msgText.includes(normKeyword)) {
        return true;
      }

      // 2. Prefix match (first ~38 chars of non-name template body)
      if (prefixSnippet && prefixSnippet.length >= 15 && msgText.includes(prefixSnippet)) {
        return true;
      }

      // 3. >= 70% token overlap with non-name template body
      if (tokens.length >= 5) {
        let matched = 0;
        for (const tok of tokens) {
          if (msgText.includes(tok)) matched++;
        }
        const ratio = matched / tokens.length;
        if (ratio >= 0.7 || (stripped.length >= 25 && msgText.includes(stripped.slice(0, Math.floor(stripped.length * 0.7))))) {
          return true;
        }
      }
    }

    return false;
  }

  function clearWhatsappDraftInput() {
    const inputBox =
      document.querySelector('#main footer div[contenteditable="true"]') ||
      document.querySelector('footer div[contenteditable="true"]');
    if (!inputBox) return;

    try {
      inputBox.focus();
      document.execCommand('selectAll', false, null);
      document.execCommand('delete', false, null);
      inputBox.dispatchEvent(new InputEvent('input', { bubbles: true, cancelable: true, inputType: 'deleteContentBackward' }));
    } catch {
      inputBox.textContent = '';
      inputBox.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  function getRandomDelayMs(minSec, maxSec) {
    const min = Math.max(5, Number(minSec) || 25);
    const max = Math.max(min, Number(maxSec) || 45);
    const chosen = Math.floor(Math.random() * (max - min + 1)) + min;
    return chosen * 1000;
  }

  function proceedToSend(sendBtn, state) {
    if (state.autoSend) {
      setTimeout(async () => {
        const checkRun = await chrome.storage.local.get(['waQueueState']);
        if (!checkRun.waQueueState || !checkRun.waQueueState.isRunning) return;

        const btnToClick = findSendButton() || sendBtn;
        btnToClick.click();

        chrome.runtime.sendMessage({ type: 'MARK_SENT' }, () => {
          const delayMs = getRandomDelayMs(checkRun.waQueueState.minDelay, checkRun.waQueueState.maxDelay);
          setTimeout(async () => {
            const stillRunning = await chrome.storage.local.get(['waQueueState']);
            if (stillRunning.waQueueState && stillRunning.waQueueState.isRunning) {
              chrome.runtime.sendMessage({ type: 'NEXT_LEAD' });
            }
          }, delayMs);
        });
      }, 2000);
    } else {
      const onManualClick = () => {
        chrome.runtime.sendMessage({ type: 'MARK_SENT' }, () => {
          setTimeout(async () => {
            const stillRunning = await chrome.storage.local.get(['waQueueState']);
            if (stillRunning.waQueueState && stillRunning.waQueueState.isRunning) {
              chrome.runtime.sendMessage({ type: 'NEXT_LEAD' });
            }
          }, 3000);
        });
      };
      sendBtn.addEventListener('click', onManualClick, { once: true });
    }
  }

  async function processWhatsappPage() {
    const currentUrl = window.location.href;
    if (!currentUrl.includes('phone=')) return;
    if (activeHandledUrl === currentUrl) return;

    const stored = await chrome.storage.local.get(['waQueueState']);
    const state = stored.waQueueState;
    if (!state || !state.isRunning) return;

    activeHandledUrl = currentUrl;
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }

    const startTime = Date.now();
    const TIMEOUT_MS = 30000;

    pollTimer = setInterval(async () => {
      const latest = await chrome.storage.local.get(['waQueueState']);
      if (!latest.waQueueState || !latest.waQueueState.isRunning) {
        clearInterval(pollTimer);
        pollTimer = null;
        return;
      }

      if (hasInvalidNumberModal()) {
        clearInterval(pollTimer);
        pollTimer = null;
        chrome.runtime.sendMessage({ type: 'MARK_SKIPPED', reason: 'Invalid WhatsApp number' }, () => {
          setTimeout(() => chrome.runtime.sendMessage({ type: 'NEXT_LEAD' }), 1500);
        });
        return;
      }

      const sendBtn = findSendButton();
      if (sendBtn) {
        clearInterval(pollTimer);
        pollTimer = null;

        const qState = latest.waQueueState;
        const currentLead = Array.isArray(qState.leads) ? qState.leads[qState.currentIndex] : null;

        if (qState.skipIfAlreadySent) {
          // Wait ~1.8s so chat history messages inside #main finish rendering in DOM
          setTimeout(async () => {
            const recheck = await chrome.storage.local.get(['waQueueState']);
            if (!recheck.waQueueState || !recheck.waQueueState.isRunning) return;

            const alreadyMessaged = isDuplicateInChatHistory(
              recheck.waQueueState.duplicateKeyword,
              recheck.waQueueState.messageTemplate
            );

            if (alreadyMessaged) {
              clearWhatsappDraftInput();
              setTimeout(async () => {
                const stillRunning = await chrome.storage.local.get(['waQueueState']);
                if (!stillRunning.waQueueState || !stillRunning.waQueueState.isRunning) return;

                chrome.runtime.sendMessage({
                  action: 'MARK_ALREADY_SENT',
                  type: 'MARK_ALREADY_SENT',
                  leadId: currentLead ? currentLead.id : null,
                  phone: currentLead ? (currentLead.waPhone || currentLead.phone) : '',
                  noteText: 'Skipped: Advertisement already sent earlier in WhatsApp chat'
                });
              }, 3500);
            } else {
              proceedToSend(sendBtn, recheck.waQueueState);
            }
          }, 1800);
        } else {
          proceedToSend(sendBtn, qState);
        }
        return;
      }

      if (Date.now() - startTime >= TIMEOUT_MS) {
        clearInterval(pollTimer);
        pollTimer = null;
        chrome.runtime.sendMessage({ type: 'MARK_SKIPPED', reason: 'Timed out waiting for WhatsApp Send button' }, () => {
          setTimeout(() => chrome.runtime.sendMessage({ type: 'NEXT_LEAD' }), 1500);
        });
      }
    }, 500);
  }

  processWhatsappPage();
  setInterval(processWhatsappPage, 1500);
})();
