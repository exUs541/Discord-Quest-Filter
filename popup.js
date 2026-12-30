const enabledInput = document.getElementById('enabled');

function render(enabled) {
  enabledInput.checked = enabled;
  document.getElementById('on-note').hidden = !enabled;
  document.getElementById('off-note').hidden = enabled;
}

document.getElementById('version').textContent = `v${chrome.runtime.getManifest().version}`;
chrome.storage.local.get('enabled').then(({ enabled }) => render(enabled !== false));
enabledInput.addEventListener('change', () => {
  chrome.storage.local.set({ enabled: enabledInput.checked });
  render(enabledInput.checked);
});
