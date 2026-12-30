// content.js runs in the page's world and has no extension APIs. This script
// hands it the on/off switch as an attribute on <html>.
(() => {
  'use strict';

  const apply = (enabled) => document.documentElement.toggleAttribute('data-qf-off', enabled === false);

  chrome.storage.local.get('enabled').then(({ enabled }) => apply(enabled));
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.enabled) apply(changes.enabled.newValue);
  });
})();
