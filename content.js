// Runs in the page's own world so it can read the quest data React holds for
// each tile. It sends nothing, stores nothing and calls no Discord API.
(() => {
  'use strict';

  const TILE = '[id^="quest-tile-"]';
  const HIDDEN = 'data-qf-claimed';
  const SHOW_ALL = 'data-qf-show';
  const OFF = 'data-qf-off'; // set by bridge.js while the extension is switched off
  // Fallback when the data cannot be read: the date line on a claimed tile.
  const CLAIMED_TEXT = /You claimed this reward|Du hast diese Belohnung[^\n]*beansprucht/i;
  const CLAIMED_TAB = /claimed|beansprucht|eingelöst/i;
  const SCAN_DELAY_MS = 100;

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

  // Is this quest claimed according to React's props? null if not found.
  function claimedByData(tile) {
    const fiberKey = Object.keys(tile).find((key) => key.startsWith('__reactFiber$'));
    if (!fiberKey) return null;
    const id = tile.id.slice('quest-tile-'.length);
    const read = (fiber) => {
      const quest = fiber.memoizedProps?.quest;
      if (!quest || quest.id !== id) return null;
      const status = quest.userStatus ?? quest.user_status;
      return Boolean(status?.claimedAt ?? status?.claimed_at);
    };

    // The quest prop sits on the tile's component or on one of its children.
    for (let fiber = tile[fiberKey], up = 0; fiber && up < 8; fiber = fiber.return, up++) {
      const result = read(fiber);
      if (result !== null) return result;
    }
    const queue = [tile[fiberKey].child];
    for (let visited = 0; queue.length && visited < 100; visited++) {
      const fiber = queue.shift();
      if (!fiber) continue;
      const result = read(fiber);
      if (result !== null) return result;
      queue.push(fiber.child, fiber.sibling);
    }
    return null;
  }

  const isClaimed = (tile) => claimedByData(tile) === true || CLAIMED_TEXT.test(tile.textContent);

  // The element to hide: the tile, or the wrapper that only holds this tile, so
  // that no empty grid cell stays behind.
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

  function renderPill(count) {
    if (!count) {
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
    const state = `${count}:${showing}`;
    if (state !== pillState) {
      pillState = state;
      const noun = count === 1 ? 'quest' : 'quests';
      pill.title = showing ? 'Hide claimed quests again' : 'Show claimed quests';
      pill.replaceChildren(
        createIcon(showing ? ICONS.eye : ICONS.eyeOff),
        showing ? `Hide ${count} claimed ${noun}` : `${count} claimed ${noun} hidden`,
      );
    }
    if (!pill.isConnected) document.body.append(pill);
  }

  function scan() {
    const onQuestPage =
      !document.documentElement.hasAttribute(OFF) && /quest/i.test(location.pathname) && !onClaimedView();
    const cells = new Set(
      onQuestPage ? [...document.querySelectorAll(TILE)].filter(isClaimed).map(cellOf) : [],
    );
    // React reuses elements, so drop the mark from cells that no longer qualify.
    for (const marked of document.querySelectorAll(`[${HIDDEN}]`)) {
      if (!cells.has(marked)) marked.removeAttribute(HIDDEN);
    }
    for (const cell of cells) cell.setAttribute(HIDDEN, '');
    renderPill(cells.size);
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
  observer.observe(document.documentElement, { attributeFilter: [OFF] });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['aria-selected', 'id'],
  });
  scan();
})();
