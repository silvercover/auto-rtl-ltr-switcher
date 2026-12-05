// ─────────────────────────────────────────────────────────────
// Badge helper
// ─────────────────────────────────────────────────────────────
function updateBadgeForTab(tabId, url) {
  try {
    const domain = new URL(url).hostname;
    chrome.storage.local.get(['disabledSites'], (result) => {
      const isDisabled = !!(result.disabledSites || {})[domain];
      if (isDisabled) {
        chrome.action.setBadgeText({ text: '✕', tabId });
        chrome.action.setBadgeBackgroundColor({ color: '#e53935', tabId });
        chrome.action.setBadgeTextColor({ color: '#ffffff', tabId });
      } else {
        chrome.action.setBadgeText({ text: '', tabId });
      }
    });
  } catch (e) { /* invalid URL — chrome:// etc. */ }
}

// ─────────────────────────────────────────────────────────────
// onUpdated: used only for font restore
// Badge is now handled via 'pageLoaded' message from content.js
// (service worker cache was unreliable — gets cleared when SW sleeps)
// ─────────────────────────────────────────────────────────────
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status !== 'complete') return;

  // Use chrome.tabs.get for a guaranteed fresh URL
  chrome.tabs.get(tabId, (freshTab) => {
    if (chrome.runtime.lastError || !freshTab?.url) return;
    const url = freshTab.url;

    try {
      const domain = new URL(url).hostname;
      chrome.storage.local.get(['fontSettings', 'disabledSites'], (result) => {
        if ((result.disabledSites || {})[domain]) return;
        const saved = (result.fontSettings || {})[domain];
        const font = saved?.activeFont || (saved?.fontEnabled ? 'vazirmatn' : null);
        if (font === 'vazirmatn' || font === 'estedad') {
          chrome.tabs.sendMessage(tabId, { action: 'applyFont', font });
        }
      });
    } catch (e) {
      console.error('Error processing URL:', e);
    }
  });
});

// ─────────────────────────────────────────────────────────────
// onActivated: update badge when switching tabs
// ─────────────────────────────────────────────────────────────
chrome.tabs.onActivated.addListener(({ tabId }) => {
  chrome.tabs.get(tabId, (tab) => {
    if (chrome.runtime.lastError || !tab?.url) return;
    updateBadgeForTab(tabId, tab.url);
  });
});

// ─────────────────────────────────────────────────────────────
// Message listener
// ─────────────────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((message, sender) => {

  // content.js sends this on every page load — most reliable badge trigger
  if (message.action === 'pageLoaded' && sender.tab) {
    updateBadgeForTab(sender.tab.id, message.url || sender.tab.url);
  }

  // content.js sends this right after user toggles disable in popup
  if (message.action === 'refreshBadge' && sender.tab) {
    const url = message.url || sender.tab.url;
    if (url) updateBadgeForTab(sender.tab.id, url);
  }

  // popup.js sends this when toggling the right-click context menu option
  // (storage.onChanged below is the primary trigger; this is a fast path)
  if (message.action === 'updateContextMenu') {
    syncContextMenu(!!message.enabled);
  }
});

// ─────────────────────────────────────────────────────────────
// Context menu (Clean Persian Text)
// ─────────────────────────────────────────────────────────────
const CONTEXT_MENU_ID = 'clean-persian-text';

function syncContextMenu(enabled) {
  chrome.contextMenus.removeAll(() => {
    if (chrome.runtime.lastError) return;
    if (enabled) {
      chrome.contextMenus.create({
        id: CONTEXT_MENU_ID,
        title: 'Clean Persian Text (ویراستاری) - Alt+Shift+V',
        contexts: ['editable'],
      });
    }
  });
}

function restoreContextMenu() {
  chrome.storage.local.get(['contextMenuCleanup'], (result) => {
    syncContextMenu(!!result.contextMenuCleanup);
  });
}

chrome.runtime.onInstalled.addListener(restoreContextMenu);
chrome.runtime.onStartup.addListener(restoreContextMenu);
restoreContextMenu(); // also on every service-worker wake-up

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && 'contextMenuCleanup' in changes) {
    syncContextMenu(!!changes.contextMenuCleanup.newValue);
  }
});

// Run cleanup in the tab. If the tab's content script is stale (page opened
// before the extension was reloaded), inject persian_cleanup.js directly.
function runCleanupInTab(tabId, frameId) {
  const opts = typeof frameId === 'number' ? { frameId } : undefined;
  chrome.tabs.sendMessage(tabId, { action: 'cleanupPersian' }, opts, (res) => {
    if (!chrome.runtime.lastError && res) return;
    const target = typeof frameId === 'number' ? { tabId, frameIds: [frameId] } : { tabId };
    chrome.scripting.executeScript({ target, files: ['persian_cleanup.js'] }, () => {
      if (chrome.runtime.lastError) return;
      chrome.scripting.executeScript({
        target,
        func: () => window.PersianCleanup?.cleanupActiveEditor?.(),
      });
    });
  });
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === CONTEXT_MENU_ID && tab?.id) {
    runCleanupInTab(tab.id, info.frameId);
  }
});

// ─────────────────────────────────────────────────────────────
// Keyboard shortcut
// ─────────────────────────────────────────────────────────────
chrome.commands.onCommand.addListener((command) => {
  if (command === 'toggle-direction') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs?.[0]) {
        chrome.tabs.sendMessage(tabs[0].id, { action: 'toggleDirection' });
      }
    });
  } else if (command === 'cleanup-persian') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs?.[0]?.id) {
        runCleanupInTab(tabs[0].id);
      }
    });
  }
});
