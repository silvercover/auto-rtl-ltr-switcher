// ─────────────────────────────────────────────────────────────
// FEATURE 1 & 3 — CSS-only injection
// ─────────────────────────────────────────────────────────────
function injectRTLProtectionStyles() {
  if (document.getElementById('auto-rtl-protection-style')) return;
  const style = document.createElement('style');
  style.id = 'auto-rtl-protection-style';
  style.textContent = `
    /* ── Rule 1: inline text-align:left → right ── */
    body[dir="rtl"] [style*="text-align:left"],
    body[dir="rtl"] [style*="text-align: left"] {
      text-align: right !important;
    }

    /* ── Rule 2: text-bearing elements only.
          NOTE: div/span intentionally excluded — too aggressive,
          breaks layouts on Gmail, Twitter, GitHub, etc.
          Sites that need RTL on div/span should rely on inherited
          direction from body[dir="rtl"]. ── */
    body[dir="rtl"] p,
    body[dir="rtl"] h1, body[dir="rtl"] h2, body[dir="rtl"] h3,
    body[dir="rtl"] h4, body[dir="rtl"] h5, body[dir="rtl"] h6,
    body[dir="rtl"] li, body[dir="rtl"] ul, body[dir="rtl"] ol,
    body[dir="rtl"] td, body[dir="rtl"] th, body[dir="rtl"] span,
    body[dir="rtl"] dt, body[dir="rtl"] dd,
    body[dir="rtl"] blockquote, body[dir="rtl"] figcaption,
    body[dir="rtl"] label, body[dir="rtl"] a {
      text-align: right !important;
      direction: rtl !important;
      unicode-bidi: isolate !important;
    }

    /* ── Rule 3: protect pre/code — LAST, always wins everything above ── */
    body[dir="rtl"] pre,
    body[dir="rtl"] code,
    body[dir="rtl"] pre *,
    body[dir="rtl"] code * {
      direction: ltr !important;
      text-align: left !important;
      unicode-bidi: isolate !important;
    }
  `;
  (document.head || document.documentElement).appendChild(style);
}


injectRTLProtectionStyles();

function injectAutoDirectionStyles() {
  if (document.getElementById('auto-rtl-input-style')) return;
  const style = document.createElement('style');
  style.id = 'auto-rtl-input-style';
  // !important beats dir="auto" / dir="ltr" that ProseMirror puts on inner blocks.
  // The attribute lives on the editing host, so recreated paragraphs pick it up
  // without writing inline styles into the editor on every keystroke.
  style.textContent = `
    [data-auto-dir="rtl"] {
      direction: rtl !important;
      text-align: right !important;
      unicode-bidi: isolate !important;
    }
    [data-auto-dir="ltr"] {
      direction: ltr !important;
      text-align: left !important;
      unicode-bidi: isolate !important;
    }
    [data-auto-dir="rtl"] :is(p, div, li, h1, h2, h3, h4, h5, h6, blockquote) {
      direction: rtl !important;
      text-align: right !important;
      unicode-bidi: isolate !important;
    }
    [data-auto-dir="ltr"] :is(p, div, li, h1, h2, h3, h4, h5, h6, blockquote) {
      direction: ltr !important;
      text-align: left !important;
      unicode-bidi: isolate !important;
    }
    [data-auto-dir] :is(pre, code),
    [data-auto-dir] :is(pre, code) * {
      direction: ltr !important;
      text-align: left !important;
      unicode-bidi: isolate !important;
    }
  `;
  (document.head || document.documentElement).appendChild(style);
}

injectAutoDirectionStyles();

// ─────────────────────────────────────────────────────────────
// FEATURE 4 — Site disable/enable
// ─────────────────────────────────────────────────────────────
let isSiteDisabled = false;

function getCurrentDomain() {
  return window.location.hostname;
}

function checkIfSiteDisabled(callback) {
  chrome.storage.local.get(['disabledSites'], (result) => {
    const disabledSites = result.disabledSites || {};
    isSiteDisabled = !!disabledSites[getCurrentDomain()];
    callback(isSiteDisabled);
  });
}

function toggleSiteDisabled(callback) {
  const domain = getCurrentDomain();
  chrome.storage.local.get(['disabledSites'], (result) => {
    const disabledSites = result.disabledSites || {};
    disabledSites[domain] = !disabledSites[domain];
    isSiteDisabled = !!disabledSites[domain];
    chrome.storage.local.set({ disabledSites }, () => {
      callback(isSiteDisabled);
    });
  });
}

// ─────────────────────────────────────────────────────────────
// RTL detection regex — covers:
//   Hebrew                       U+0590–U+05FF
//   Arabic                       U+0600–U+06FF
//   Arabic Supplement            U+0750–U+077F
//   Arabic Extended-A            U+08A0–U+08FF
//   Arabic Presentation Forms-A  U+FB50–U+FDFF
//   Arabic Presentation Forms-B  U+FE70–U+FEFF
// ─────────────────────────────────────────────────────────────
const RTL_REGEX = /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

// ─────────────────────────────────────────────────────────────
// Auto direction for inputs
//
// Only the editing host is bound (textarea, input, or the element
// that itself has contenteditable). Descendants inside ProseMirror /
// React editors are ignored — tagging them retriggers the editor.
// Direction is written only when it actually flips.
// ─────────────────────────────────────────────────────────────
const EDITABLE_SELECTOR = 'textarea, input, [contenteditable="true"], [contenteditable="plaintext-only"], [contenteditable=""]';
const boundEditors = new WeakSet();
const lastEditorDir = new WeakMap();

function isEditingHost(node) {
  if (!(node instanceof Element)) return false;
  if (node.matches('textarea, input')) return node.type !== 'password';
  const ce = node.getAttribute('contenteditable');
  return ce === 'true' || ce === 'plaintext-only' || ce === '';
}

function isEditorInternalNode(node) {
  return node instanceof Element && !isEditingHost(node) && node.isContentEditable;
}

function applyAutoDirection(element) {
  if (isSiteDisabled) return;
  if (!isEditingHost(element)) return;
  if (boundEditors.has(element)) return;
  boundEditors.add(element);

  element.addEventListener('input', () => {
    if (isSiteDisabled) return;

    // textContent has no reflow cost; slice limits scan work.
    // Any Persian/Arabic letter switches the whole field to RTL, even when
    // the line started with a Latin word. ChatGPT and Claude otherwise keep
    // the inner block LTR because the first strong character is Latin.
    const text = (element.value || element.textContent || '').slice(0, 200);
    const isRTL = RTL_REGEX.test(text);
    if (lastEditorDir.get(element) === isRTL) return;
    lastEditorDir.set(element, isRTL);
    element.setAttribute('data-auto-dir', isRTL ? 'rtl' : 'ltr');
  });
}

function initializeAutoDirection() {
  document.querySelectorAll(EDITABLE_SELECTOR).forEach(applyAutoDirection);
}

// ─────────────────────────────────────────────────────────────
// MutationObserver — debounced
//
// ChatGPT (React / ProseMirror) fires dozens of DOM mutations per
// keystroke and per streamed token. Nodes created inside an editor
// are skipped so the editor is not forced to rebuild them.
// ─────────────────────────────────────────────────────────────
let observerTimer = null;
const pendingNodes = new Set();

function processPendingNodes() {
  if (isSiteDisabled) {
    pendingNodes.clear();
    return;
  }
  for (const node of pendingNodes) {
    if (!(node instanceof Element) || isEditorInternalNode(node)) continue;
    if (isEditingHost(node)) applyAutoDirection(node);
    node.querySelectorAll(EDITABLE_SELECTOR).forEach(applyAutoDirection);
  }
  pendingNodes.clear();
}

const observer = new MutationObserver((mutations) => {
  if (isSiteDisabled) return;

  for (const mutation of mutations) {
    for (const node of mutation.addedNodes) {
      if (node.nodeType !== 1 || isEditorInternalNode(node)) continue;
      pendingNodes.add(node);
    }
  }

  if (pendingNodes.size === 0) return;

  // Debounce: wait until DOM settles before processing
  clearTimeout(observerTimer);
  observerTimer = setTimeout(processPendingNodes, 150);
});

// ─────────────────────────────────────────────────────────────
// Font feature
//
// FIX (NEW): WeakSet to prevent infinite recursion when iframes/
// shadow roots reference each other (or themselves). Also dramatically
// reduces CPU on heavy SPAs (Gmail, Notion) where TreeWalker would
// otherwise re-visit the same shadow trees repeatedly.
// ─────────────────────────────────────────────────────────────
const FONT_PRESETS = {
  vazirmatn: {
    family: 'Vazirmatn',
    file: 'fonts/Vazirmatn[wght].woff2',
    faceId: 'vazirmatn-font-face',
    styleId: 'vazirmatn-global-style',
  },
  estedad: {
    family: 'Estedad',
    file: 'fonts/Estedad[wght].woff2',
    faceId: 'estedad-font-face',
    styleId: 'estedad-global-style',
  },
};

let activeFont = null; // 'vazirmatn' | 'estedad' | null

function readSavedFont(entry) {
  if (!entry) return null;
  if (entry.activeFont === 'vazirmatn' || entry.activeFont === 'estedad') return entry.activeFont;
  // Older builds stored only { fontEnabled: true } for Vazirmatn.
  if (entry.fontEnabled) return 'vazirmatn';
  return null;
}

function saveFontSetting(fontKey) {
  const domain = getCurrentDomain();
  chrome.storage.local.get(['fontSettings'], (result) => {
    const fontSettings = result.fontSettings || {};
    fontSettings[domain] = {
      activeFont: fontKey,
      fontEnabled: fontKey === 'vazirmatn',
    };
    chrome.storage.local.set({ fontSettings });
    chrome.runtime.sendMessage({
      action: 'fontStateChanged',
      domain,
      enabled: !!fontKey,
      font: fontKey,
    });
  });
}

function loadFontSetting() {
  if (isSiteDisabled) return;
  const domain = getCurrentDomain();
  chrome.storage.local.get(['fontSettings'], (result) => {
    const fontSettings = result.fontSettings || {};
    const fontKey = readSavedFont(fontSettings[domain]);
    if (fontKey) applyFont(fontKey);
  });
}

function scheduleIdle(callback) {
  // TreeWalker runs async so it never blocks the main thread.
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(callback, { timeout: 2000 });
  } else {
    setTimeout(callback, 100);
  }
}

function injectFontStyle(context, preset, seen) {
  if (!context || !preset) return;
  if (seen.has(context)) return;
  seen.add(context);

  let createElement;
  if (typeof context.createElement === 'function') {
    createElement = context.createElement.bind(context);
  } else if (context.ownerDocument?.createElement) {
    createElement = context.ownerDocument.createElement.bind(context.ownerDocument);
  } else return;

  const existingStyle =
    context.getElementById?.(preset.styleId) ||
    context.querySelector?.('#' + preset.styleId);

  if (!existingStyle) {
    const style = createElement('style');
    style.id = preset.styleId;
    // pre/code explicitly excluded — placed LAST to always win cascade
    style.textContent = `
      * { font-family: '${preset.family}', sans-serif; }
      mat-icon, mat-icon * { font-family: unset; }
      .conversation-title { font-family: '${preset.family}', sans-serif; }
      mat-nav-list .mdc-list-item__primary-text,
      mat-nav-list .mdc-list-item__primary-text * {
        font-family: '${preset.family}', sans-serif !important;
      }
      h1, h2, h3, h4, h5, h6,
      h1 *, h2 *, h3 *, h4 *, h5 *, h6 * {
        font-family: '${preset.family}', sans-serif !important;
      }
      pre, code, pre *, code * { font-family: monospace !important; }
    `;
    (context.head || context.documentElement || context).appendChild(style);
  }

  if (context.body) {
    scheduleIdle(() => {
      try {
        const walker = context.createTreeWalker(
          context.body, NodeFilter.SHOW_ELEMENT, null, false
        );
        while (walker.nextNode()) {
          const sr = walker.currentNode.shadowRoot;
          if (sr && !seen.has(sr)) injectFontStyle(sr, preset, seen);
        }
      } catch (e) { /* detached document */ }
    });
  }

  if (typeof context.getElementsByTagName === 'function') {
    scheduleIdle(() => {
      try {
        for (const iframe of context.getElementsByTagName('iframe')) {
          try {
            const doc = iframe.contentDocument;
            if (doc && !seen.has(doc)) injectFontStyle(doc, preset, seen);
          } catch (e) { /* cross-origin */ }
        }
      } catch (e) { /* detached document */ }
    });
  }
}

function removeFontStyle(context, preset, seen) {
  if (!context || !preset) return;
  if (seen.has(context)) return;
  seen.add(context);

  const style =
    context.getElementById?.(preset.styleId) ||
    context.querySelector?.('#' + preset.styleId);
  style?.remove();

  if (context.body) {
    scheduleIdle(() => {
      try {
        const walker = context.createTreeWalker(
          context.body, NodeFilter.SHOW_ELEMENT, null, false
        );
        while (walker.nextNode()) {
          const sr = walker.currentNode.shadowRoot;
          if (sr && !seen.has(sr)) removeFontStyle(sr, preset, seen);
        }
      } catch (e) { /* detached document */ }
    });
  }

  if (typeof context.getElementsByTagName === 'function') {
    scheduleIdle(() => {
      try {
        for (const iframe of context.getElementsByTagName('iframe')) {
          try {
            const doc = iframe.contentDocument;
            if (doc && !seen.has(doc)) removeFontStyle(doc, preset, seen);
          } catch (e) { /* cross-origin */ }
        }
      } catch (e) { /* detached document */ }
    });
  }
}

function loadFontFace(preset) {
  if (document.getElementById(preset.faceId)) return;

  // Bundled font via extension URL bypasses any site CSP.
  const fontUrl = chrome.runtime.getURL(preset.file);
  const style = document.createElement('style');
  style.id = preset.faceId;
  style.textContent = `
    @font-face {
      font-family: '${preset.family}';
      src: url('${fontUrl}') format('woff2');
      font-weight: 100 900;
      font-style: normal;
      font-display: swap;
    }
  `;
  (document.head || document.documentElement).appendChild(style);
}

function clearFont() {
  if (!activeFont) return;
  const preset = FONT_PRESETS[activeFont];
  document.getElementById(preset.faceId)?.remove();
  removeFontStyle(document, preset, new WeakSet());
  activeFont = null;
}

function applyFont(fontKey) {
  const preset = FONT_PRESETS[fontKey];
  if (!preset || activeFont === fontKey) return activeFont;
  clearFont();
  loadFontFace(preset);
  injectFontStyle(document, preset, new WeakSet());
  activeFont = fontKey;
  return activeFont;
}

function togglePageFont(fontKey) {
  if (isSiteDisabled) return activeFont;
  if (!FONT_PRESETS[fontKey]) return activeFont;
  if (activeFont === fontKey) {
    clearFont();
    saveFontSetting(null);
  } else {
    applyFont(fontKey);
    saveFontSetting(fontKey);
  }
  return activeFont;
}

// ─────────────────────────────────────────────────────────────
// Direction toggle
// ─────────────────────────────────────────────────────────────
function togglePageDirection() {
  if (isSiteDisabled) return;
  document.body.dir = (document.body.dir === 'rtl') ? 'ltr' : 'rtl';
}

// ─────────────────────────────────────────────────────────────
// FEATURE 5 — Offline Persian text cleanup (persian-writing)
// ─────────────────────────────────────────────────────────────
// The DOM logic lives in persian_cleanup.js so background.js / popup.js can
// inject it directly into tabs whose content script is stale (opened before
// the extension was reloaded).
function cleanupFocusedEditor() {
  if (isSiteDisabled) return { status: 'disabled', changed: false };
  if (!window.PersianCleanup?.cleanupActiveEditor) return { status: 'unavailable', changed: false };
  lastCleanupTime = Date.now();
  return window.PersianCleanup.cleanupActiveEditor();
}

// ─────────────────────────────────────────────────────────────
// FEATURE 2 — Language-independent shortcut
// ─────────────────────────────────────────────────────────────
let lastDirectionToggleTime = 0;
let lastCleanupTime = 0;

document.addEventListener('keydown', (e) => {
  if (e.altKey && e.shiftKey && e.code === 'KeyD') {
    const now = Date.now();
    if (now - lastDirectionToggleTime > 300) {
      lastDirectionToggleTime = now;
      e.preventDefault();
      togglePageDirection();
    }
  } else if (e.altKey && e.shiftKey && e.code === 'KeyV') {
    const now = Date.now();
    if (now - lastCleanupTime > 300) {
      e.preventDefault();
      cleanupFocusedEditor();
    }
  }
}, true);

// ─────────────────────────────────────────────────────────────
// Initialization
// ─────────────────────────────────────────────────────────────
checkIfSiteDisabled((disabled) => {
  if (!disabled) {
    initializeAutoDirection();
    loadFontSetting();
  }

  // Guard against rare edge cases where body isn't ready yet
  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
  }

  // Tell background the page has loaded so it can update the badge.
  // Content script always knows its own URL — no permission needed,
  // no cache needed, works even after service worker was asleep.
  chrome.runtime.sendMessage({
    action: 'pageLoaded',
    url: window.location.href
  });
});

// ─────────────────────────────────────────────────────────────
// Message listener
//
// FIX: `return true` is required ONLY for async branches
// (where sendResponse is called after a callback).
// Returning true unconditionally caused Chrome to keep the
// message channel open for sync branches too, producing
// "message channel closed before response was received" warnings.
// ─────────────────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {

  if (request.action === 'toggleFont' || request.action === 'toggleEstedad') {
    const fontKey = request.action === 'toggleEstedad' ? 'estedad' : 'vazirmatn';
    const font = togglePageFont(fontKey);
    sendResponse({ status: 'font toggled', activeFont: font, enabled: font === fontKey });
    return false;

  } else if (request.action === 'applyFont') {
    if (!isSiteDisabled && FONT_PRESETS[request.font]) applyFont(request.font);
    sendResponse({ activeFont });
    return false;

  } else if (request.action === 'toggleDirection') {
    const now = Date.now();
    if (now - lastDirectionToggleTime > 300) {
      lastDirectionToggleTime = now;
      togglePageDirection();
    }
    sendResponse({ status: 'direction toggled' });
    return false;

  } else if (request.action === 'getFontState') {
    sendResponse({
      activeFont,
      enabled: activeFont === 'vazirmatn',
      estedad: activeFont === 'estedad',
    });
    return false;

  } else if (request.action === 'getSiteDisabledState') {
    sendResponse({ isDisabled: isSiteDisabled });
    return false;

  } else if (request.action === 'cleanupPersian') {
    sendResponse(cleanupFocusedEditor());
    return false;

  } else if (request.action === 'toggleSiteDisabled') {
    toggleSiteDisabled((isDisabled) => {
      if (!isDisabled) {
        initializeAutoDirection();
        loadFontSetting();
      }
      // Notify background immediately to refresh badge on icon
      chrome.runtime.sendMessage({
        action: 'refreshBadge',
        url: window.location.href
      });
      sendResponse({ isDisabled });
    });
    return true; // ← async response — must keep channel open
  }

  return false;
});
