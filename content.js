// Runs in the page's own world so it can read the quest data React holds for
// each tile. It sends nothing, stores nothing and calls no Discord API.
(() => {
  'use strict';

  const TILE = '[id^="quest-tile-"]';
  const HIDDEN = 'data-qf-hidden';
  const SHOW_ALL = 'data-qf-show';
  const OFF = 'data-qf-off'; // set by bridge.js while the extension is switched off
  const PREFS = 'data-qf-prefs'; // feature switches, sort and filter choices, set by bridge.js
  // Fallback when the data cannot be read: the date line on a claimed tile.
  const CLAIMED_TEXT = /You claimed this reward|Du hast diese Belohnung[^\n]*beansprucht/i;
  const CLAIMED_TAB = /claimed|beansprucht|eingelöst/i;
  const SCAN_DELAY_MS = 100;

  // Discord's reward types and task keys, grouped as the popup offers them.
  const REWARD_GROUPS = { 1: 'code', 2: 'ingame', 3: 'collectible', 4: 'orbs', 5: 'nitro' };
  const TASK_GROUPS = {
    WATCH_VIDEO: 'video',
    WATCH_VIDEO_ON_MOBILE: 'video',
    PLAY_ON_DESKTOP: 'play',
    STREAM_ON_DESKTOP: 'stream',
    PLAY_ON_XBOX: 'console',
    PLAY_ON_PLAYSTATION: 'console',
    PLAY_ACTIVITY: 'activity',
    ACHIEVEMENT_IN_ACTIVITY: 'activity',
    ACHIEVEMENT_IN_GAME: 'play',
  };

  // Lucide "eye" and "eye-off" (ISC license).
  const ICONS = {
    eye: [
      'M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0',
      'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    ],
    eyeOff: [
      'M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49',
      'M14.084 14.158a3 3 0 0 1-4.242-4.242',
      'M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143',
      'm2 2 20 20',
    ],
  };

  // The quest object React passes to this tile, or null if it cannot be found.
  function questOf(tile) {
    const fiberKey = Object.keys(tile).find((key) => key.startsWith('__reactFiber$'));
    if (!fiberKey) return null;
    const id = tile.id.slice('quest-tile-'.length);
    const read = (fiber) => {
      const quest = fiber.memoizedProps?.quest;
      return quest && quest.id === id ? quest : null;
    };

    // The quest prop sits on the tile's component or on one of its children.
    for (let fiber = tile[fiberKey], up = 0; fiber && up < 8; fiber = fiber.return, up++) {
      const quest = read(fiber);
      if (quest) return quest;
    }
    const queue = [tile[fiberKey].child];
    for (let visited = 0; queue.length && visited < 100; visited++) {
      const fiber = queue.shift();
      if (!fiber) continue;
      const quest = read(fiber);
      if (quest) return quest;
      queue.push(fiber.child, fiber.sibling);
    }
    return null;
  }

  // What claiming, filtering and sorting need to know about one tile.
  // Discord's data is camelCase in the client and snake_case in its API.
  function describe(tile) {
    const quest = questOf(tile);
    const config = quest?.config;
    const status = quest?.userStatus ?? quest?.user_status;
    const rewards = (config?.rewardsConfig ?? config?.rewards_config)?.rewards ?? [];
    const tasks = (config?.taskConfigV2 ?? config?.task_config_v2 ?? config?.taskConfig ?? config?.task_config)?.tasks;
    const orbsInText = /(\d[\d.,]*)\s*Orbs/i.exec(tile.textContent)?.[1].replace(/\D/g, '');
    const time = (value) => (value ? Date.parse(value) || null : null);

    return {
      known: Boolean(config),
      claimed: Boolean(status?.claimedAt ?? status?.claimed_at) || CLAIMED_TEXT.test(tile.textContent),
      rewards: rewards.map((reward) => REWARD_GROUPS[reward.type]).filter(Boolean),
      tasks: Object.keys(tasks ?? {}).map((key) => TASK_GROUPS[key]).filter(Boolean),
      orbs: Math.max(0, Number(orbsInText ?? 0), ...rewards.map((r) => r.orbQuantity ?? r.orb_quantity ?? 0)),
      starts: time(config?.startsAt ?? config?.starts_at),
      expires: time(config?.expiresAt ?? config?.expires_at),
    };
  }

  function readPrefs() {
    let prefs = {};
    try {
      prefs = JSON.parse(document.documentElement.getAttribute(PREFS)) ?? {};
    } catch {
      // Keep the defaults.
    }
    return {
      hideClaimed: prefs.hideClaimed !== false,
      showButton: prefs.showButton !== false,
      sort: prefs.sort ?? 'default',
      hiddenRewards: new Set(prefs.hiddenRewards),
      hiddenTasks: new Set(prefs.hiddenTasks),
    };
  }

  // A quest goes only if every reward, or every way to complete it, is unwanted.
  const allUnwanted = (values, unwanted) => values.length > 0 && values.every((v) => unwanted.has(v));
  const isFilteredOut = (info, prefs) =>
    allUnwanted(info.rewards, prefs.hiddenRewards) || allUnwanted(info.tasks, prefs.hiddenTasks);

  // Smaller comes first; quests without the value go to the end.
  const SORT_KEYS = {
    orbs: (info) => -info.orbs,
    ending: (info) => info.expires ?? Infinity,
    newest: (info) => -(info.starts ?? -Infinity),
  };

  // The element to hide or move: the tile, or the wrapper that only holds this
  // tile, so that no empty grid cell stays behind.
  function cellOf(tile) {
    let cell = tile;
    while (
      cell.parentElement &&
      cell.parentElement.childElementCount === 1 &&
      cell.parentElement.parentElement &&
      [...cell.parentElement.parentElement.children].some(
        (sibling) => sibling !== cell.parentElement && sibling.querySelector(TILE),
      )
    ) {
      cell = cell.parentElement;
    }
    return cell;
  }

  // Reorders with CSS `order`, so React's own DOM order stays untouched.
  const sorted = new Set();
  function applyOrder(entries, sortKey) {
    const order = new Map();
    if (sortKey) {
      [...entries]
        .sort((a, b) => {
          const [x, y] = [sortKey(a.info), sortKey(b.info)];
          return x === y ? 0 : x < y ? -1 : 1;
        })
        .forEach(({ cell }, index) => order.set(cell, String(index + 1)));
    }
    for (const cell of sorted) {
      if (!order.has(cell)) {
        cell.style.order = '';
        sorted.delete(cell);
      }
    }
    for (const [cell, position] of order) {
      if (cell.style.order !== position) cell.style.order = position;
      sorted.add(cell);
    }
  }

  // On the list of claimed quests, hiding them would leave nothing to see.
  function onClaimedView() {
    if (/claimed/i.test(location.pathname + location.search + location.hash)) return true;
    const tab = document.querySelector('[role="tab"][aria-selected="true"]');
    return Boolean(tab && CLAIMED_TAB.test(tab.textContent));
  }

  function createIcon(paths) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    for (const d of paths) {
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', d);
      svg.append(path);
    }
    return svg;
  }

  let pill = null;
  let pillState = '';

  function pillLabel({ claimed, filtered, unreadable }, showing) {
    const total = claimed + filtered;
    const noun = (count) => (count === 1 ? 'quest' : 'quests');
    if (unreadable) return 'Filters unavailable: quest details not readable';
    if (showing) return `Hide ${total} ${noun(total)} again`;
    if (!filtered) return `${claimed} claimed ${noun(claimed)} hidden`;
    if (!claimed) return `${filtered} filtered ${noun(filtered)} hidden`;
    return `${claimed} claimed, ${filtered} filtered hidden`;
  }

  function renderPill(counts, enabled) {
    if (!enabled || (!counts.claimed && !counts.filtered && !counts.unreadable)) {
      pill?.remove();
      pill = null;
      return;
    }
    const showing = document.documentElement.hasAttribute(SHOW_ALL);
    if (!pill) {
      pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'qf-pill';
      pill.addEventListener('click', () => {
        document.documentElement.toggleAttribute(SHOW_ALL);
        scan();
      });
      pillState = '';
    }
    const label = pillLabel(counts, showing);
    const state = `${label}:${showing}`;
    if (state !== pillState) {
      pillState = state;
      pill.title = showing ? 'Hide them again' : 'Show hidden quests';
      pill.replaceChildren(createIcon(showing ? ICONS.eye : ICONS.eyeOff), label);
    }
    if (!pill.isConnected) document.body.append(pill);
  }

  let appliedSettings = '';
  function scan() {
    const root = document.documentElement;
    // A changed setting takes effect at once, even after "show hidden quests".
    const settings = `${root.hasAttribute(OFF)}${root.getAttribute(PREFS)}`;
    if (settings !== appliedSettings) {
      appliedSettings = settings;
      root.removeAttribute(SHOW_ALL);
    }
    const active = !root.hasAttribute(OFF) && /quest/i.test(location.pathname) && !onClaimedView();
    const prefs = readPrefs();
    const entries = active
      ? [...document.querySelectorAll(TILE)].map((tile) => ({ cell: cellOf(tile), info: describe(tile) }))
      : [];

    const hidden = new Set();
    const counts = { claimed: 0, filtered: 0, unreadable: false };
    for (const { cell, info } of entries) {
      if (info.claimed && prefs.hideClaimed) counts.claimed++;
      else if (isFilteredOut(info, prefs)) counts.filtered++;
      else continue;
      hidden.add(cell);
    }
    const wantsDetails =
      prefs.hiddenRewards.size > 0 || prefs.hiddenTasks.size > 0 || ['ending', 'newest'].includes(prefs.sort);
    counts.unreadable = wantsDetails && entries.length > 0 && entries.every(({ info }) => !info.known);

    // React reuses elements, so drop the mark from cells that no longer qualify.
    for (const marked of document.querySelectorAll(`[${HIDDEN}]`)) {
      if (!hidden.has(marked)) marked.removeAttribute(HIDDEN);
    }
    for (const cell of hidden) cell.setAttribute(HIDDEN, '');
    applyOrder(entries, SORT_KEYS[prefs.sort]);
    renderPill(counts, prefs.showButton);
  }

  let scheduled = false;
  function scheduleScan() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(() => {
      scheduled = false;
      scan();
    }, SCAN_DELAY_MS);
  }

  // Discord is a single-page app: every view change shows up as a DOM change.
  const observer = new MutationObserver(scheduleScan);
  observer.observe(document.documentElement, { attributeFilter: [OFF, PREFS] });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['aria-selected', 'id'],
  });
  scan();
})();
