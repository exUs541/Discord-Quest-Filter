const enabledInput = document.getElementById('enabled');
const sortSelect = document.getElementById('sort');
const resetButton = document.getElementById('reset');
const chips = [...document.querySelectorAll('input[data-group]')];
const toggles = [...document.querySelectorAll('input[data-toggle]')];

// A ticked chip means "show", so the stored lists hold what is not ticked.
const hiddenIn = (group) =>
  chips.filter((chip) => chip.dataset.group === group && !chip.checked).map((chip) => chip.value);

const readPrefs = () => ({
  ...Object.fromEntries(toggles.map((toggle) => [toggle.dataset.toggle, toggle.checked])),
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

// Every feature switch is on until the user turns it off.
function renderToggles(prefs = {}) {
  for (const toggle of toggles) toggle.checked = prefs[toggle.dataset.toggle] !== false;
}

function renderFilters(prefs = {}) {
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
  renderToggles(prefs);
  renderFilters(prefs);
});

enabledInput.addEventListener('change', () => {
  chrome.storage.local.set({ extensionEnabled: enabledInput.checked });
  renderEnabled(enabledInput.checked);
});
for (const control of [sortSelect, ...chips, ...toggles]) control.addEventListener('change', savePrefs);
resetButton.addEventListener('click', () => {
  renderFilters();
  savePrefs();
});
