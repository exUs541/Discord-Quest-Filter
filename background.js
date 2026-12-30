// Keeps the toolbar badge in step with the on/off switch.
async function paintBadge() {
  const { extensionEnabled } = await chrome.storage.local.get('extensionEnabled');
  await chrome.action.setBadgeText({ text: extensionEnabled === false ? 'OFF' : '' });
}

chrome.runtime.onInstalled.addListener(paintBadge);
chrome.runtime.onStartup.addListener(paintBadge);
chrome.storage.onChanged.addListener(paintBadge);
