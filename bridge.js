// content.js runs in the page's world and has no extension APIs. This script
// hands it the popup's settings as attributes on <html>.
(() => {
  'use strict';

  async function apply() {
    const { extensionEnabled, prefs } = await chrome.storage.local.get(['extensionEnabled', 'prefs']);
    document.documentElement.toggleAttribute('data-qf-off', extensionEnabled === false);
    document.documentElement.setAttribute('data-qf-prefs', JSON.stringify(prefs ?? {}));
  }

  apply();
  chrome.storage.onChanged.addListener(apply);
})();
