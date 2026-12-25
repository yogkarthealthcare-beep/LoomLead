/**
 * LoomLead WhatsApp Web Outreach Content Script
 * Supports 2-Layer Duplicate Prevention + Promo Banner Image + Caption Auto-Send
 */
(() => {
  let activeHandledUrl = '';
  let pollTimer = null;

  function findSendButton() {
    const directBtn =
      document.querySelector('button[aria-label="Send"]') ||
      document.querySelector('div[role="button"][aria-label="Send"]') ||
      document.querySelector('button[data-tab="11"]');
    if (directBtn) return directBtn;

    const icon =
      document.querySelector('span[data-icon="send"]') ||
      document.querySelector('span[data-icon="wds-ic-send-filled"]');
    if (icon) {
      return icon.closest('button, div[role="button"]') || icon;
    }
    return null;
  }

  function findMediaPreviewSendButton() {
    // When WhatsApp Media Preview modal opens, its Send button sits outside #main footer
    const candidates = Array.from(
      document.querySelectorAll(
        'div[role="button"][aria-label="Send"], button[aria-label="Send"], span[data-icon="send"], span[data-icon="wds-ic-send-filled"]'
      )
    );
    for (const el of candidates) {
      const btn = el.closest('button, div[role="button"]') || el;
      const inFooter = btn.closest('#main footer');
      if (!inFooter) {
        return btn;
      }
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

      if (normKeyword && normKeyword.length >= 3 && msgText.includes(normKeyword)) {
        return true;
      }

      if (prefixSnippet && prefixSnippet.length >= 15 && msgText.includes(prefixSnippet)) {
        return true;
      }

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

  function renderLeadMessage(template, lead) {
    const name = lead && (lead.name || lead.company_name) ? (lead.name || lead.company_name) : 'Friend';
    return String(template || '').replace(/\{\{\s*name\s*\}\}/gi, name);
  }

  async function loadPromoImageFile() {
    const stored = await chrome.storage.local.get(['customPromoImageDataUrl']);
    const imgSrc = stored.customPromoImageDataUrl || chrome.runtime.getURL('assets/promo-banner.jpg');
    const resp = await fetch(imgSrc);
    const blob = await resp.blob();
    return new File([blob], 'yogteck-promo-banner.jpg', { type: blob.type || 'image/jpeg' });
  }

  function setMediaCaptionIfEmpty(messageText) {
    const captionBox =
      document.querySelector('div[contenteditable="true"][aria-placeholder*="caption" i]') ||
      document.querySelector('div[aria-label*="Add a caption" i]') ||
      document.querySelector('div[contenteditable="true"][data-tab="10"]');

    if (!captionBox) return;
    const current = (captionBox.innerText || captionBox.textContent || '').trim();
    if (!current && messageText) {
      captionBox.focus();
      try {
        document.execCommand('insertText', false, messageText);
      } catch {
        captionBox.textContent = messageText;
        captionBox.dispatchEvent(new InputEvent('input', { bubbles: true, data: messageText, inputType: 'insertText' }));
      }
    }
  }

  function waitForMediaSendButton(timeoutMs = 5000) {
    return new Promise((resolve) => {
      const start = Date.now();
      const iv = setInterval(() => {
        const mediaBtn = findMediaPreviewSendButton();
        if (mediaBtn) {
          clearInterval(iv);
          resolve(mediaBtn);
          return;
        }
        if (Date.now() - start >= timeoutMs) {
          clearInterval(iv);
          resolve(null);
        }
      }, 300);
    });
  }

  async function tryAttachPromoImage(messageText) {
    try {
      const file = await loadPromoImageFile();
      const dt = new DataTransfer();
      dt.items.add(file);

      // Method 1: Synthetic Paste ClipboardEvent into chat input box
      const composeBox =
        document.querySelector('#main footer div[contenteditable="true"]') ||
        document.querySelector('footer div[contenteditable="true"]');

      if (composeBox) {
        composeBox.focus();
        const pasteEvt = new ClipboardEvent('paste', {
          bubbles: true,
          cancelable: true,
          clipboardData: dt
        });
        composeBox.dispatchEvent(pasteEvt);
      }

      let mediaSendBtn = await waitForMediaSendButton(3200);
      if (mediaSendBtn) {
        setMediaCaptionIfEmpty(messageText);
        return mediaSendBtn;
      }

      // Method 2: Fallback via hidden image <input type="file">
      let fileInput = document.querySelector('input[type="file"][accept*="image"]');
      if (!fileInput) {
        const attachBtn =
          document.querySelector('#main footer button[title="Attach"]') ||
          document.querySelector('#main footer span[data-icon="plus"]')?.closest('button');
        if (attachBtn) {
          attachBtn.click();
          await new Promise(r => setTimeout(r, 500));
          fileInput = document.querySelector('input[type="file"][accept*="image"]');
        }
      }

      if (fileInput) {
        fileInput.files = dt.files;
        fileInput.dispatchEvent(new Event('change', { bubbles: true }));
        mediaSendBtn = await waitForMediaSendButton(4000);
        if (mediaSendBtn) {
          setMediaCaptionIfEmpty(messageText);
          return mediaSendBtn;
        }
      }
    } catch (err) {
      console.warn('[LoomLead] Promo image attach fallback to text:', err.message);
    }
    return null;
  }

  function finishSendAndAdvance(targetBtn, state, waitMsBeforeClick = 2000) {
    if (state.autoSend) {
      setTimeout(async () => {
        const checkRun = await chrome.storage.local.get(['waQueueState']);
        if (!checkRun.waQueueState || !checkRun.waQueueState.isRunning) return;

        targetBtn.click();

        chrome.runtime.sendMessage({ type: 'MARK_SENT' }, () => {
          const delayMs = getRandomDelayMs(checkRun.waQueueState.minDelay, checkRun.waQueueState.maxDelay);
          setTimeout(async () => {
            const stillRunning = await chrome.storage.local.get(['waQueueState']);
            if (stillRunning.waQueueState && stillRunning.waQueueState.isRunning) {
              chrome.runtime.sendMessage({ type: 'NEXT_LEAD' });
            }
          }, delayMs);
        });
      }, waitMsBeforeClick);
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
      targetBtn.addEventListener('click', onManualClick, { once: true });
    }
  }

  async function proceedToSend(fallbackSendBtn, state, currentLead) {
    if (state.attachImage) {
      const renderedText = renderLeadMessage(state.messageTemplate, currentLead);
      const mediaSendBtn = await tryAttachPromoImage(renderedText);
      if (mediaSendBtn) {
        finishSendAndAdvance(mediaSendBtn, state, 1500);
        return;
      }
    }

    const activeBtn = findSendButton() || fallbackSendBtn;
    finishSendAndAdvance(activeBtn, state, 2000);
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
              proceedToSend(sendBtn, recheck.waQueueState, currentLead);
            }
          }, 1800);
        } else {
          proceedToSend(sendBtn, qState, currentLead);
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
