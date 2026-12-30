const enabledInput = document.getElementById('enabled');
const sortSelect = document.getElementById('sort');
const resetButton = document.getElementById('reset');
const chips = [...document.querySelectorAll('input[data-group]')];

// A ticked chip means "show", so the stored lists hold what is not ticked.
const hiddenIn = (group) =>
  chips.filter((chip) => chip.dataset.group === group && !chip.checked).map((chip) => chip.value);

const readPrefs = () => ({
  sort: sortSelect.value,
  hiddenRewards: hiddenIn('hiddenRewards'),
  hiddenTasks: hiddenIn('hiddenTasks'),
});

function renderEnabled(enabled) {
  enabledInput.checked = enabled;
  document.getElementById('settings').hidden = !enabled;
  document.getElementById('off-note').hidden = enabled;
}

function renderReset() {
  resetButton.hidden = sortSelect.value === 'default' && chips.every((chip) => chip.checked);
}

function renderPrefs(prefs = {}) {
  sortSelect.value = prefs.sort ?? 'default';
  for (const chip of chips) chip.checked = !prefs[chip.dataset.group]?.includes(chip.value);
  renderReset();
}

function savePrefs() {
  chrome.storage.local.set({ prefs: readPrefs() });
  renderReset();
}

document.getElementById('version').textContent = `v${chrome.runtime.getManifest().version}`;
chrome.storage.local.get(['extensionEnabled', 'prefs']).then(({ extensionEnabled, prefs }) => {
  renderEnabled(extensionEnabled !== false);
  renderPrefs(prefs);
});

enabledInput.addEventListener('change', () => {
  chrome.storage.local.set({ extensionEnabled: enabledInput.checked });
  renderEnabled(enabledInput.checked);
});
for (const control of [sortSelect, ...chips]) control.addEventListener('change', savePrefs);
resetButton.addEventListener('click', () => {
  renderPrefs();
  savePrefs();
});
