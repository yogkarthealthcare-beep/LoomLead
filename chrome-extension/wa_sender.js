/**
 * LoomLead WhatsApp Web Outreach Content Script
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

  function getRandomDelayMs(minSec, maxSec) {
    const min = Math.max(5, Number(minSec) || 25);
    const max = Math.max(min, Number(maxSec) || 45);
    const chosen = Math.floor(Math.random() * (max - min + 1)) + min;
    return chosen * 1000;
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

        if (latest.waQueueState.autoSend) {
          // Wait ~2s after Send button appears so WhatsApp finishes hydrating message box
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
          // Manual mode: wait for user to click Send button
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

  // Initial check + lightweight URL monitor for SPA navigation
  processWhatsappPage();
  setInterval(processWhatsappPage, 1500);
})();
