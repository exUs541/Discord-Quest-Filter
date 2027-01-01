// Renders logo, screenshots and promo tiles. The screenshots run the real
// content scripts and popup on a rebuilt quest page with made-up quests.
// Run from the extension folder: node store-assets/_source/render.mjs
import { copyFile, mkdtemp, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('../..', import.meta.url));
const out = join(root, 'store-assets');
const FONT = "'Segoe UI', 'Open Sans', system-ui, sans-serif";

const QUESTS = [
  ['Starfall Arena', 'Northwind Games', '#3b2a6e', '#8b5cf6', true],
  ['Harbor Tycoon', 'Bluepier Studio', '#0f4c5c', '#2dd4bf', true],
  ['Lantern Woods', 'Mossfire', '#14532d', '#84cc16', false],
  ['Circuit Rush', 'Redline Works', '#7f1d1d', '#fb923c', true],
  ['Sky Couriers', 'Cloudkite', '#1e3a8a', '#38bdf8', false],
  ['Vault of Echoes', 'Deepforge', '#4a044e', '#f472b6', true],
];

const tile = ([name, studio, from, to, claimed], i) => `<div class="cell"><div class="tile" id="quest-tile-${i}">
<div class="art" style="background:linear-gradient(120deg,${from},${to})"><b>${name}</b><small>Promoted by: ${studio}</small></div>
<div class="info"><div class="orb"></div><div><h3>${name.toUpperCase()} QUEST</h3><strong>200 Orbs</strong>
<small>${claimed ? 'You claimed this reward on 19/12/2026' : 'Ends on 05/01/2027'}</small></div></div>
<div class="actions"><span>Play Now</span><span class="primary">${claimed ? 'View Reward' : 'Accept Quest'}</span></div></div></div>`;

const questPage = `<!doctype html><style>
body{margin:0;background:#1a1a1e;color:#dbdee1;font:13px ${FONT};padding:22px 26px}
h2{margin:0 0 16px;font-size:20px;color:#fff}
#grid{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}
.tile{background:#242429;border:1px solid #33343b;border-radius:10px;overflow:hidden}
.art{height:84px;padding:12px 14px;display:flex;flex-direction:column;justify-content:flex-end}
.art b{font-size:19px;color:#fff}.art small{color:#e8e8ee;opacity:.85}
.info{display:flex;gap:12px;align-items:center;padding:12px 14px}
.orb{width:46px;height:46px;flex:none;border-radius:50%;border:4px solid #4a9b6b;background:radial-gradient(circle,#dbeafe,#3b82f6 70%)}
h3{margin:0;font-size:11px;color:#949cf7}strong{display:block;font-size:15px;color:#fff}.info small{color:#9b9ca5;font-size:11px}
.actions{display:flex;gap:8px;padding:12px 14px;border-top:1px solid #33343b}
.actions span{flex:1;text-align:center;padding:7px 0;border-radius:7px;background:#33343b;color:#fff;font-weight:600}
.actions .primary{background:#5865f2}
</style><body><h2>Available Quests</h2><div id="grid">${QUESTS.map(tile).join('')}</div></body>`;

const context = await chromium.launchPersistentContext(await mkdtemp(join(tmpdir(), 'qf-render-')), {
  channel: 'chromium',
  colorScheme: 'dark',
  args: [`--disable-extensions-except=${root}`, `--load-extension=${root}`, '--no-sandbox'],
});
await context.route('https://discord.com/**', (route) =>
  route.fulfill({ contentType: 'text/html', body: questPage }),
);
const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
const page = await context.newPage();

async function questShot({ enabled }) {
  await worker.evaluate((value) => chrome.storage.local.set({ extensionEnabled: value }), enabled);
  await page.setViewportSize({ width: 1120, height: 580 });
  await page.goto('https://discord.com/quest-home');
  await page.waitForTimeout(500);
  return `data:image/png;base64,${(await page.screenshot()).toString('base64')}`;
}

const before = await questShot({ enabled: false });
const after = await questShot({ enabled: true });
await page.setViewportSize({ width: 720, height: 800 });
await page.goto(`chrome-extension://${new URL(worker.url()).host}/popup.html`);
await page.evaluate(() => (document.body.style.zoom = '2'));
await page.waitForTimeout(300);
const popup = `data:image/png;base64,${(await page.screenshot({ fullPage: true })).toString('base64')}`;
const icon = `data:image/png;base64,${(await readFile(join(root, 'icons/icon128.png'))).toString('base64')}`;

async function compose(file, width, height, body) {
  const canvas = await context.newPage();
  await canvas.setViewportSize({ width, height });
  await canvas.setContent(`<!doctype html><style>
body{margin:0;width:${width}px;height:${height}px;overflow:hidden;background:linear-gradient(135deg,#3730a3,#5865f2);color:#fff;font-family:${FONT}}
h1{margin:0;font-size:42px}p{margin:10px 0 0;font-size:21px;opacity:.9}
header{text-align:center;padding:36px 40px 0}
.window{margin:30px auto 0;width:1120px;border-radius:12px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,.4)}
.window img{display:block;width:100%}
.note{position:fixed;right:14px;bottom:10px;font-size:12px;opacity:.7}
</style>${body}`);
  await canvas.screenshot({ path: join(out, file) });
  await canvas.close();
}

const slide = (title, text, content) =>
  `<header><h1>${title}</h1><p>${text}</p></header>${content}<div class="note">Simplified illustration</div>`;
const shot = (src) => `<div class="window"><img src="${src}"></div>`;

await compose('screenshots/screenshot-1-claimed-hidden.png', 1280, 800,
  slide('Only the quests that are left', 'Claimed quests are hidden on your Discord quest page', shot(after)));
await compose('screenshots/screenshot-2-before.png', 1280, 800,
  slide('No more wasted space', 'Without the filter, claimed quests keep filling the page', shot(before)));
await compose('screenshots/screenshot-3-popup.png', 1280, 800,
  slide('Sort and filter your way', 'Most Orbs first, ending soonest, or only the quest types you like',
    `<div style="display:flex;justify-content:center;margin-top:26px"><img src="${popup}" style="width:400px;border-radius:14px;box-shadow:0 24px 60px rgba(0,0,0,.4)"></div>`));

const brand = (iconSize, title, size, text) =>
  `<div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center">
<img src="${icon}" width="${iconSize}" height="${iconSize}" style="filter:drop-shadow(0 8px 18px rgba(0,0,0,.35))">
<div style="font-size:${size}px;font-weight:700;margin-top:${iconSize / 6}px">${title}</div>${text}</div>`;
await compose('promo-small-440x280.png', 440, 280, brand(96, 'Quest Filter', 34, '<p style="font-size:16px">for Discord</p>'));
await compose('promo-large-1400x560.png', 1400, 560,
  brand(160, 'Quest Filter for Discord', 68, '<p style="font-size:28px">Hide the quests you have already claimed</p>'));

const logo = await context.newPage();
await logo.setViewportSize({ width: 300, height: 300 });
await logo.setContent(`<body style="margin:0">${(await readFile(join(out, '_source/logo.svg'), 'utf8')).replace('<svg', '<svg width="300" height="300"')}</body>`);
await logo.screenshot({ path: join(out, 'brand/logo-300x300.png'), omitBackground: true });
await context.close();
console.log('Rendered store assets.');
