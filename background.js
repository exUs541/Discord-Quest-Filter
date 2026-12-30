// Keeps the toolbar badge in step with the on/off switch.
async function paintBadge() {
  const { enabled } = await chrome.storage.local.get('enabled');
  await chrome.action.setBadgeText({ text: enabled === false ? 'OFF' : '' });
}

chrome.runtime.onInstalled.addListener(paintBadge);
chrome.runtime.onStartup.addListener(paintBadge);
chrome.storage.onChanged.addListener(paintBadge);
