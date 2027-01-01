# Quest Filter for Discord – store listing

Copy-paste values for the Chrome Web Store and Microsoft Edge Add-ons dashboards.
Package: built by the Store Release workflow.

## Name and short description

Both come from the package (`manifest.json`), do not enter them by hand.

- Name: `Quest Filter for Discord`
- Short description: `Hides the Discord quests you have already claimed.`

## Availability and properties

| Field | Value |
|---|---|
| Visibility | Public, all regions |
| Category | Chrome: Tools. Edge: Social |
| Language | English |
| Privacy policy URL | `https://exus541.github.io/portfolio/privacy.html#extensions` |
| Website | `https://exus541.github.io/portfolio/` |
| Support contact | `exus541@gmail.com` |
| Mature content | No |

## Privacy

**Single purpose**

```
Tidy up Discord's quest page in the browser: hide claimed quests, and sort and filter the rest.
```

**Justification: storage**

```
Saves the user's settings on the device: whether the filter and each of its features are on, the sort order and which reward and quest types to show.
```

**Justification: host access to discord.com, ptb.discord.com and canary.discord.com (content scripts)**

```
Finds the quest tiles on Discord's quest page and hides the ones already claimed. One script runs in the page's own context to read the quest details the page already holds for each tile (claim date, reward, task type, start and end). Discord is a single-page app, so the scripts must be present before the user navigates to the quest page. No requests are made and nothing is collected.
```

- Remote code: **No**
- Data usage: **no data is collected or transmitted**, leave all data types unchecked and accept the three disclosures.

## Store listing (English)

**Description**

```
Finished quests keep sitting on your Discord quest page and take up space. Quest Filter hides the ones you have already claimed, so you only see what is left to do.

WHAT IT DOES
• Hides quests whose reward you have already claimed. You can switch this off.
• Keeps quests whose reward is still waiting for you.
• Sorts quests: most Orbs first, ending soonest or newest first.
• Filters by reward (Orbs, decorations, in-game items, codes, Nitro) and by quest type (watch, play, stream, activity, console).
• Shows how many are hidden in a small button at the bottom right. One click brings them back. The button has its own switch.
• Leaves your "Claimed Quests" view as it is.
• Has an on/off button in the toolbar popup.

PRIVATE BY DESIGN
• No account, no ads, no analytics, no servers.
• Nothing is collected or sent anywhere.
• It never accepts, completes or claims quests for you.

GOOD TO KNOW
It works on Discord in the browser, not in the desktop app. If Discord changes its quest page, an update may be needed.

Quest Filter is an independent tool and is not affiliated with, endorsed by or sponsored by Discord. Discord is a trademark of Discord Inc.
```

**Search terms** (Edge)

```
discord quests
hide claimed quests
quest filter
discord orbs
quest page cleanup
```

**Images**

| Field | File | Chrome | Edge |
|---|---|---|---|
| Logo 300 × 300 | `brand/logo-300x300.png` | – | required |
| Small tile 440 × 280 | `promo-small-440x280.png` | required | required |
| Large tile 1400 × 560 | `promo-large-1400x560.png` | optional (marquee) | optional |
| Screenshots, in order | `screenshots/screenshot-1-claimed-hidden.png`, `-2-before.png`, `-3-popup.png` | yes | yes |

## Notes for certification (Edge) / test instructions (Chrome)

```
Sign in at https://discord.com/quest-home with any account that has at least one claimed quest. The claimed quests disappear and a button at the bottom right shows how many are hidden. The toolbar popup switches the filter off and on, switches hiding of claimed quests and the button on the quest page, and sets the sort order and filters. Without a claimed quest the page is unchanged.
```

## Maintainer notes

- The first upload to each store is done by hand; later versions go through the Store Release workflow.
- After the item exists: put the Chrome item ID and the Edge product ID into the repository secrets (store-kit).
- Images: `node store-assets/_source/render.mjs` (needs Playwright with Chromium). They show made-up quests.
