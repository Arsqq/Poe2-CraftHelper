<p align="center">
  <img src="web/logo.png" width="96" alt="CraftHelper forge hammer">
</p>

<h1 align="center">Poe2 CraftHelper</h1>

<p align="center">
  <strong>Plan your next craft in Path of Exile 2.</strong><br>
  Hover an item, choose the modifiers you want and see the odds, the expected cost and the price of buying instead.
</p>

<p align="center">
  <a href="https://github.com/Arsqq/Poe2-CraftHelper/releases/download/v0.3.1-alpha.6/Poe2-CraftHelper-win-x64.zip"><img src="https://img.shields.io/badge/Download-Windows%20x64-4183e6?style=for-the-badge" alt="Download for Windows x64"></a>
  <a href="https://github.com/Arsqq/Poe2-CraftHelper/releases/tag/v0.3.1-alpha.6"><img src="https://img.shields.io/badge/Release-0.3.1%20alpha%206-c98c43?style=for-the-badge" alt="Release notes"></a>
  <a href="https://github.com/Arsqq/Poe2-CraftHelper/issues/new/choose"><img src="https://img.shields.io/badge/GitHub-Report%20a%20bug-6654ab?style=for-the-badge&amp;logo=github" alt="Report a bug"></a>
</p>

<p align="center">
  <sub>Windows 10 / 11 · Portable · English by default · <a href="#safe-to-use">Safe to use?</a> · <a href="docs/ru.md">Русский</a> · <a href="docs/guide.md">How odds work</a></sub>
</p>

<p align="center">
  <img src="preview.png" width="810" alt="Ruby Ring crafting plan with Greater Orb of Augmentation and Greater Essence of Thawing">
</p>

## Plan by tier

Pick **T1 phys** or **T2 life**, then refine the minimum inside the selected range. **All mods** shows the source, item level and tiers for each base. **Keep** marks the affixes a successful craft must preserve.

| Perfect Essence of Battle | All mods · source filters | Desecration → Slam |
|:---:|:---:|:---:|
| [![Attack Skills](docs/greatsword.png)](docs/greatsword.png) | [![Greatsword suffixes](docs/modifiers.png)](docs/modifiers.png) | [![Well of Souls comparison](docs/slam.png)](docs/slam.png) |

## Desecration planner

Search **Abyss** or pick a target in **All mods → Abyss**. Click **Desecration** above the plan and set the cycle limit (1–1,000). Compare the best supported ordinary route, blocking the opposite side before a slam, and Well of Souls routes with or without Echoes. **Lowest cost** ranks expected spend to success. **Best odds** ranks the probability of finishing on the current base.

[![Compare five Well cycles for a Greatsword](docs/well.png)](docs/well.png)

The three offers are modeled as weighted draws of distinct modifier families. The default 50% Abyss share is an editable assumption. The game’s exact offer generation is unverified. Review the [math and limitations](docs/guide.md#well-of-souls) before spending currency.

## Screenshots

| Exalted Orb + Omen | Greater Chaos Orb | Bloodvial of Rithva |
|:---:|:---:|:---:|
| [![Suffix pool](docs/omens.png)](docs/omens.png) | [![Removal odds](docs/chaos.png)](docs/chaos.png) | [![Bloodmarks](docs/bloodmark.png)](docs/bloodmark.png) |

| Abyss · Preserved Collarbone | Breach · Altered Collarbone | Corruption · Vaal Orb |
|:---:|:---:|:---:|
| [![Abyss](docs/abyss.png)](docs/abyss.png) | [![Breach](docs/breach.png)](docs/breach.png) | [![Corruption](docs/vaal.png)](docs/vaal.png) |

## Get started

1. **[Download the Windows ZIP](https://github.com/Arsqq/Poe2-CraftHelper/releases/download/v0.3.1-alpha.6/Poe2-CraftHelper-win-x64.zip)**, extract the entire folder and run `Poe2CraftHelper.exe`. No installer. The executable is unsigned. [Release notes and SHA-256](https://github.com/Arsqq/Poe2-CraftHelper/releases/tag/v0.3.1-alpha.6).
2. Select your league and budget currency. Use windowed or borderless mode in Path of Exile 2.
3. Hover an item and press <kbd>Ctrl</kbd> + <kbd>Q</kbd>, or paste its English or Russian description with <kbd>Ctrl</kbd> + <kbd>V</kbd>.
4. Search for `Life 80` and `Cold Resistance 30`. Enter the cost of replacing your starting item after a miss.
5. Switch between **Lowest cost** and **Best odds**. Follow the selected plan. Reimport a changed item before continuing if the result differs from the plan.

**Updating** · In Alpha 5 and later, click **↑ Update** in the footer. The Windows app checks GitHub Releases (including alpha builds), asks before installing and verifies the ZIP with GitHub’s SHA-256 digest. The current plan closes on restart. Use a dedicated writable folder. A backup of replaced files stays in `.update-*/previous` alongside the app. Older versions require one manual ZIP upgrade.

Use <kbd>Esc</kbd> to minimize. Drag the middle of the title bar to move the overlay. Click **EN** to switch to Russian. Requires .NET Framework 4.8 and [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/).

## Features

**Crafting Plan**

- Check open Prefix and Suffix slots, item level restrictions and conflicting modifier groups.
- Compare ordered routes using basic, Greater and Perfect orbs, directional Omens and supported Essences.
- When a Rare item needs one more target, compare Chaos Orb replacements and priced Forgemarks, including the risk of losing a required modifier.
- Inspect each roll, the average cost of starting over and a conservative reserve for a 90% success chance. A 100% step can still follow a risky first step.
- Compare an Exalted Orb with a slam after a Well of Souls choice for a single remaining ordinary target. The second percentage is conditional on the specified modifier being available and chosen. Equal-weight tables are flagged as estimates.
- On a Magic or Rare item, plan one supported Perfect Essence or Alloy finish. Check the removal risk for each protected modifier.

**Budget currency**

Select **div** (Divine Orb, default), **chaos** (Chaos Orb) or **ex** (Exalted Orb). The plan and Workbench share this preference. Changing units converts the estimates, replacement cost and materials without changing your route. Missing rates disable the affected option. If your preferred rate is unavailable, the app temporarily shows ex.

**Workbench**

- Search 645 entries, including 45 distinct Omens, 82 Essences, Catalysts, Runes, Idols and Soul Cores. Item names, effects and icons come from game data.
- Pair a currency with an Omen. Expand modifier families for tier chances. Inspect removal odds, two-modifier rolls, Abyss and Breach pools, Forgemarks, Bloodmarks and Corruption.
- Set an unlisted currency price or add materials to a separate budget. Manual prices apply to the selected league during the session.

**Craft or buy?**

Select **Compare on Trade** to open a prefilled search in your browser. Check the league, base and modifiers. Type a price or paste a value like `2.5 Divine Orbs` into **Listing price**. Keep the seller’s currency selected. The comparison shows the average saving in your budget currency.

> [!IMPORTANT]
> Alpha software. The catalog is broader than automatic planning. Some entries are reference only. Conditional percentages describe the displayed pool, not the chance of entering it. Legacy entries may be unavailable in the current league. [Model and limitations](docs/guide.md)

## Example

A Magic Ruby Ring has one Suffix. With a Greater Orb of Augmentation, the eligible Prefix weight in this example is 30,500. Tiers meeting the Life target contribute 2,000, so the first step has a **6.56%** chance. Greater Essence of Thawing then guarantees at least 31% Cold Resistance. With the example prices and a 1 ex replacement item, that works out to **0.112 div on average** (about 2.26 chaos or 28.79 ex). Your league prices may differ.

## Safe to use?

CraftHelper runs separately from Path of Exile 2. Here is what **0.3.1 Alpha 6** does under [GGG’s third-party policy](https://www.pathofexile.com/developer/docs).

- **One key press, one copy.** With the game in focus, <kbd>Ctrl</kbd> + <kbd>Q</kbd> sends one <kbd>Ctrl</kbd> + <kbd>C</kbd>. This replaces your clipboard. If the contents change and the game stays in focus, CraftHelper reads the new text once. You can also paste manually. There is no background clipboard monitoring.
- **No automatic gameplay.** CraftHelper never spends currency, clicks items, types chat commands or completes trades. It checks the foreground process name to enable the shortcut. It does not read or write game memory, inject code, inspect game traffic, open game files or logs, or capture the screen.
- **Local calculations.** Parsing and probability calculations run on your PC. The app requests leagues and prices from poe.ninja, without sending your item text. It stores your language and budget currency locally.
- **Updates are opt-in.** Clicking Update checks the public GitHub release list. Installing a build downloads its Windows archive. No item information is sent to GitHub.
- **Trade opens in your browser.** Only clicking **Compare on Trade** sends the league, base and search filters to the official website. CraftHelper does not read the results, handle login cookies or call internal Trade APIs. You supply the price. Other external links also open on request.

> [!WARNING]
> **Upgrade from older builds.** Alpha 3 removes the embedded Trade page and first-listing reader. Avoid that feature in previous versions. Section 7(f) of [GGG’s Terms of Use](https://www.pathofexile.com/legal/terms-of-use-and-privacy-policy) restricts website data extraction without prior written approval.

GGG has not endorsed this project. No tool can guarantee account safety. We have no confirmation of redistribution rights for the game artwork and tables sourced via PoE2DB. See sections 4, 6 and 7(a) of the [Terms of Use](https://www.pathofexile.com/legal/terms-of-use-and-privacy-policy) and GGG’s [data exports](https://www.pathofexile.com/developer/docs/data).

## Development and credits

[Build and test](docs/development.md) · [Report a problem](https://github.com/Arsqq/Poe2-CraftHelper/issues/new/choose) · [All releases](https://github.com/Arsqq/Poe2-CraftHelper/releases)

Game data and art © Grinding Gear Games, sourced via [PoE2DB](https://poe2db.tw/us/Items). Prices from [poe.ninja](https://poe.ninja/docs/api). Mechanics cross-checked with [PoE2Craft](https://poe2craft.com/simulator). The project takes UI inspiration from [LazyPoe2](https://github.com/andyanthoine/LazyPoe2) and [Exiled Exchange 2](https://github.com/Kvan7/Exiled-Exchange-2).

[Third-party notices](licenses/README.md) cover external components. The MIT notice for the Trade mapping belongs to Exiled Exchange 2. CraftHelper has no separate open-source license yet.

This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
