document.addEventListener('DOMContentLoaded', function () {
  const toggleFontBtn     = document.getElementById('toggleFont');
  const toggleEstedadBtn  = document.getElementById('toggleEstedad');
  const toggleDirBtn      = document.getElementById('toggleDirection');
  const cleanupBtn        = document.getElementById('cleanupPersian');
  const cleanupHint       = document.getElementById('cleanupHint');
  const persianInfoBtn    = document.getElementById('persianInfoBtn');
  const persianInfoBox    = document.getElementById('persianInfoBox');
  const contextMenuCheck  = document.getElementById('toggleContextMenu');
  const siteDisabledCheck = document.getElementById('toggleSiteDisabled');
  const versionLabel      = document.getElementById('versionLabel');

  // Read version from manifest.json automatically
  const { version } = chrome.runtime.getManifest();
  versionLabel.textContent = `Auto RTL/LTR Switcher v${version}`;

  persianInfoBtn.addEventListener('click', () => {
    const isOpen = persianInfoBox.classList.toggle('open');
    persianInfoBtn.classList.toggle('active', isOpen);
  });

  // Restore right-click context menu setting
  chrome.storage.local.get(['contextMenuCleanup'], (res) => {
    contextMenuCheck.checked = !!res.contextMenuCleanup;
  });

  contextMenuCheck.addEventListener('change', () => {
    const enabled = contextMenuCheck.checked;
    chrome.storage.local.set({ contextMenuCleanup: enabled }, () => {
      chrome.runtime.sendMessage({ action: 'updateContextMenu', enabled });
    });
  });

  function applySiteDisabledUI(isDisabled) {
    siteDisabledCheck.checked = !!isDisabled;
    document.body.classList.toggle('site-disabled', !!isDisabled);
  }

  function setFontActive(activeFont) {
    toggleFontBtn.classList.toggle('active', activeFont === 'vazirmatn');
    toggleEstedadBtn.classList.toggle('active', activeFont === 'estedad');
  }

  chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
    if (!tabs?.[0]?.id) return;
    const tabId = tabs[0].id;

    // Restore font state
    chrome.tabs.sendMessage(tabId, { action: 'getFontState' }, (res) => {
      if (chrome.runtime.lastError) return;
      if (res) setFontActive(res.activeFont || (res.enabled ? 'vazirmatn' : null));
    });

    // Restore site-disabled state
    chrome.tabs.sendMessage(tabId, { action: 'getSiteDisabledState' }, (res) => {
      if (chrome.runtime.lastError) return;
      if (res) applySiteDisabledUI(res.isDisabled);
    });

    toggleFontBtn.addEventListener('click', () => {
      chrome.tabs.sendMessage(tabId, { action: 'toggleFont' }, (res) => {
        if (chrome.runtime.lastError) return;
        if (res) setFontActive(res.activeFont);
      });
    });

    toggleEstedadBtn.addEventListener('click', () => {
      chrome.tabs.sendMessage(tabId, { action: 'toggleEstedad' }, (res) => {
        if (chrome.runtime.lastError) return;
        if (res) setFontActive(res.activeFont);
      });
    });

    toggleDirBtn.addEventListener('click', () => {
      chrome.tabs.sendMessage(tabId, { action: 'toggleDirection' }, (res) => {
        if (chrome.runtime.lastError) return;
      });
    });

    let cleanupTimer = null;
    function flashCleanupHint(text) {
      cleanupHint.textContent = text;
      clearTimeout(cleanupTimer);
      cleanupTimer = setTimeout(() => {
        cleanupHint.textContent = 'Alt+Shift+V';
      }, 1600);
    }

    function handleCleanupResult(res) {
      if (!res) {
        flashCleanupHint('Unavailable');
      } else if (res.status === 'cleaned') {
        flashCleanupHint(res.changed ? 'Cleaned ✓' : 'No changes');
      } else if (res.status === 'no-target') {
        flashCleanupHint('Focus a box');
      } else if (res.status === 'empty') {
        flashCleanupHint('Empty box');
      } else if (res.status === 'disabled') {
        flashCleanupHint('Disabled');
      }
    }

    cleanupBtn.addEventListener('click', () => {
      chrome.tabs.sendMessage(tabId, { action: 'cleanupPersian' }, (res) => {
        if (!chrome.runtime.lastError && res) {
          handleCleanupResult(res);
          return;
        }
        // Stale content script (tab opened before extension reload): inject directly
        chrome.scripting.executeScript({ target: { tabId }, files: ['persian_cleanup.js'] }, () => {
          if (chrome.runtime.lastError) { handleCleanupResult(null); return; }
          chrome.scripting.executeScript({
            target: { tabId },
            func: () => window.PersianCleanup?.cleanupActiveEditor?.(),
          }, (results) => {
            handleCleanupResult(chrome.runtime.lastError ? null : results?.[0]?.result);
          });
        });
      });
    });

    siteDisabledCheck.addEventListener('change', () => {
      chrome.tabs.sendMessage(tabId, { action: 'toggleSiteDisabled' }, (res) => {
        if (chrome.runtime.lastError) {
          applySiteDisabledUI(!siteDisabledCheck.checked); // revert
          return;
        }
        if (res) applySiteDisabledUI(res.isDisabled);
      });
    });
  });
});
