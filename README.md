# Quest Filter for Discord

[![Chrome Web Store](https://img.shields.io/badge/Chrome%20Web%20Store-Install-4285F4?logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/quest-filter-for-discord/bipedophgelkocofdanhonknekhnonlc)
[![Edge Add-ons](https://img.shields.io/badge/Edge%20Add--ons-Install-0078D4?logo=microsoftedge&logoColor=white)](https://microsoftedge.microsoft.com/addons/detail/quest-filter-for-discord/hbmbmjbhkmkckapehalhaahokpnmidgo)
[![CI](https://github.com/exUs541/Discord-Quest-Filter/actions/workflows/ci.yml/badge.svg)](https://github.com/exUs541/Discord-Quest-Filter/actions/workflows/ci.yml)

Hides the quests you have already claimed on https://discord.com/quest-home.

- Claimed quests disappear; quests whose reward you still need to claim stay.
  You can switch this off in the toolbar popup.
- Sort by most Orbs, ending soonest or newest, and filter by reward and quest
  type in the toolbar popup. Changes apply right away.
- A small button at the bottom right shows how many are hidden. Click it to
  show them, click again to hide them. This button has its own switch.
- The "Claimed Quests" view is left as it is.
- The power button in the toolbar popup switches the filter off and on.

Works in Discord in the browser, not in the desktop app.

## Install

Get it from the [Chrome Web Store](https://chromewebstore.google.com/detail/quest-filter-for-discord/bipedophgelkocofdanhonknekhnonlc) or [Microsoft Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/quest-filter-for-discord/hbmbmjbhkmkckapehalhaahokpnmidgo).

## Install (unpacked)

1. Open `brave://extensions` (or `chrome://extensions`, `edge://extensions`).
2. Turn on developer mode and choose "Load unpacked".
3. Select this folder.
4. Reload https://discord.com/quest-home

## Privacy

The extension runs on discord.com and uses `storage` for your settings (on/off,
feature switches, sorting, filters). It reads the quest tiles on the page and sends nothing.

## Tests

    node tests/e2e.mjs

Needs Playwright with Chromium.

Store texts and images are in [store-assets](store-assets/listing.md), the release
process in [RELEASING.md](.github/RELEASING.md).

This extension is not affiliated with Discord.

## License

CC BY-NC 4.0, see [LICENSE](LICENSE). Commercial use only by prior agreement.
