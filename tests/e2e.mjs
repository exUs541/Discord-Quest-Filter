// Loads the extension into Chromium and runs it against a mock quest page that
// is served in place of discord.com.
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const extension = fileURLToPath(new URL('..', import.meta.url));

const tile = (id, text) => `<div class="cell"><div id="quest-tile-${id}">${text}</div></div>`;
const page_ = `<!doctype html><body style="background:#1a1a1e;color:#fff">
<div role="tablist"><button role="tab" aria-selected="true" id="all">All Quests</button>
<button role="tab" aria-selected="false" id="claimed">Claimed Quests</button></div>
<div id="grid">
${tile(1, 'You claimed this reward on 19/12/2026')}
${tile(2, 'Claim Reward')}
${tile(3, 'Watch the video')}
${tile(4, 'Du hast diese Belohnung am 16.12.2026 beansprucht')}
${tile(5, 'no claim text')}
${tile(6, 'no claim text either')}
</div>
<script>
  // Stand-in for React's fiber: the data decides, whatever the language says.
  const fiber = (id, claimedAt) => ({ memoizedProps: {}, return: null, sibling: null,
    child: { memoizedProps: { quest: { id, userStatus: { claimedAt } } }, child: null, sibling: null } });
  document.getElementById('quest-tile-5')['__reactFiber$x'] = fiber('5', '2026-12-01');
  document.getElementById('quest-tile-6')['__reactFiber$x'] = fiber('6', null);
</script></body>`;

const context = await chromium.launchPersistentContext(await mkdtemp(join(tmpdir(), 'qf-')), {
  channel: 'chromium',
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`, '--no-sandbox'],
});
await context.route('https://discord.com/**', (route) =>
  route.fulfill({ contentType: 'text/html', body: page_ }),
);
const page = await context.newPage();
await page.goto('https://discord.com/quest-home');

const visible = () =>
  page.$$eval('[id^="quest-tile-"]', (tiles) =>
    tiles.filter((t) => t.checkVisibility()).map((t) => t.id.slice(-1)).join(''),
  );
const settle = () => page.waitForTimeout(300);
const pill = page.locator('.qf-pill');

await pill.waitFor();
assert.equal(await visible(), '236');
assert.equal((await pill.innerText()).trim(), '3 claimed quests hidden');
// No empty grid cell stays behind.
assert.equal(await page.$$eval('.cell', (c) => c.filter((x) => x.checkVisibility()).length), 3);

await pill.click();
assert.equal(await visible(), '123456');
await pill.click();
assert.equal(await visible(), '236');

// Claiming a quest hides it without a reload.
await page.evaluate(() => (document.getElementById('quest-tile-2').textContent = 'You claimed this reward'));
await settle();
assert.equal(await visible(), '36');

// The claimed view is left alone.
await page.evaluate(() => {
  document.getElementById('all').setAttribute('aria-selected', 'false');
  document.getElementById('claimed').setAttribute('aria-selected', 'true');
});
await settle();
assert.equal(await visible(), '123456');
assert.equal(await pill.count(), 0);

// Leaving the quest page removes the button.
await page.evaluate(() => {
  document.getElementById('claimed').setAttribute('aria-selected', 'false');
  history.pushState({}, '', '/channels/@me');
  document.body.append(document.createElement('div'));
});
await settle();
assert.equal(await pill.count(), 0);

// The power button in the popup switches the filter off and on again, live.
await page.evaluate(() => {
  document.getElementById('all').setAttribute('aria-selected', 'true');
  history.pushState({}, '', '/quest-home');
});
await settle();
const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
const popup = await context.newPage();
await popup.goto(`chrome-extension://${new URL(worker.url()).host}/popup.html`);
const version = await popup.locator('#version').innerText();
assert.match(version, /^v\d+\.\d+\.\d+$/);
const badge = () => worker.evaluate(() => chrome.action.getBadgeText({}));

await popup.locator('.power-toggle').click();
await page.bringToFront();
await settle();
assert.equal(await visible(), '123456');
assert.equal(await pill.count(), 0);
assert.equal(await badge(), 'OFF');
assert.equal(await popup.locator('#off-note').isHidden(), false);

await popup.bringToFront();
await popup.locator('.power-toggle').click();
await page.bringToFront();
await settle();
assert.equal(await visible(), '36');
assert.equal(await badge(), '');

// Filters and sorting from the popup, with quest data as Discord's client holds it.
await page.evaluate(() => {
  const grid = document.getElementById('grid');
  grid.style.display = 'flex';
  grid.style.flexDirection = 'column';
  const quest = (id, orbs, type, task, expires, starts) => ({
    id,
    config: {
      startsAt: starts,
      expiresAt: expires,
      rewardsConfig: { rewards: [{ type, orbQuantity: orbs }] },
      taskConfigV2: { tasks: { [task]: {} } },
    },
    userStatus: null,
  });
  const set = (n, data) => {
    const el = document.getElementById(`quest-tile-${n}`);
    el['__reactFiber$x'] = { memoizedProps: { quest: data }, return: null, child: null, sibling: null };
  };
  set(3, quest('3', 200, 4, 'WATCH_VIDEO', '2027-02-01', '2026-12-01'));
  set(6, quest('6', 700, 4, 'PLAY_ON_DESKTOP', '2027-03-01', '2026-11-01'));
  set(5, quest('5', 0, 3, 'STREAM_ON_DESKTOP', '2027-01-05', '2026-12-20'));
  document.getElementById('quest-tile-5').textContent = 'Avatar decoration';
});

// The quests on screen, top to bottom.
const onScreen = () =>
  page.$$eval('[id^="quest-tile-"]', (tiles) =>
    tiles
      .filter((t) => t.checkVisibility())
      .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
      .map((t) => t.id.slice(-1))
      .join(''),
  );
const inPopup = async (action) => {
  await popup.bringToFront();
  await action();
  await page.bringToFront();
  await settle();
};
const chip = (label) => popup.locator('.chip', { hasText: label }).click();

await settle();
assert.equal(await onScreen(), '356');
await inPopup(() => popup.selectOption('#sort', 'orbs'));
assert.equal(await onScreen(), '635');
await inPopup(() => popup.selectOption('#sort', 'ending'));
assert.equal(await onScreen(), '536');
await inPopup(() => popup.selectOption('#sort', 'newest'));
assert.equal(await onScreen(), '536');

await inPopup(() => chip('Orbs'));
assert.equal(await onScreen(), '5');
assert.equal((await pill.innerText()).trim(), '3 claimed, 2 filtered hidden');
await inPopup(async () => {
  await chip('Orbs');
  await chip('Stream');
});
assert.equal(await onScreen(), '36');

await inPopup(() => popup.locator('#reset').click());
assert.equal(await onScreen(), '356');
assert.equal(await popup.locator('#reset').isHidden(), true);

// Hiding claimed quests and the button on the page each have their own switch.
const toggle = (name) => popup.locator(`[data-toggle="${name}"]`).click();
await pill.click();
await inPopup(() => toggle('hideClaimed'));
assert.equal(await onScreen(), '123456');
assert.equal(await pill.count(), 0);
// Filters still apply while claimed quests are shown.
await inPopup(() => chip('Orbs'));
assert.equal(await onScreen(), '1245');
assert.equal((await pill.innerText()).trim(), '2 filtered quests hidden');
await inPopup(() => chip('Orbs'));
await inPopup(() => toggle('hideClaimed'));
assert.equal(await onScreen(), '356');

await pill.click();
await inPopup(() => toggle('showButton'));
assert.equal(await onScreen(), '356'); // no button left, so nothing stays revealed
assert.equal(await pill.count(), 0);
// Resetting sorting and filters leaves the feature switches alone.
await inPopup(() => popup.selectOption('#sort', 'orbs'));
await inPopup(() => popup.locator('#reset').click());
assert.equal(await popup.locator('[data-toggle="showButton"]').isChecked(), false);
await popup.reload();
assert.equal(await popup.locator('[data-toggle="showButton"]').isChecked(), false);
assert.equal(await popup.locator('[data-toggle="hideClaimed"]').isChecked(), true);
await inPopup(() => toggle('showButton'));
assert.equal((await pill.innerText()).trim(), '3 claimed quests hidden');
// The choices survive closing the popup.
await inPopup(() => popup.selectOption('#sort', 'orbs'));
await popup.reload();
assert.equal(await popup.locator('#sort').inputValue(), 'orbs');

await context.close();
console.log('All checks passed.');
