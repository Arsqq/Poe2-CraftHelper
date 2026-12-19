[← Poe2 CraftHelper](../README.md)

# How the numbers work

## One roll

Start with the item class and item level. Exclude occupied modifier families and full sides. Magic items have at most one Prefix and one Suffix. Rare items have at most three of each. A directional Omen can limit the draw to one side.

Each eligible tier contributes its spawn weight. When the target falls inside an integer range, the calculator multiplies the weight by the fraction of values that meet the threshold. Values within one tier are assumed equally likely. The sum of successful weights divided by total weight gives the chance. For example, two eligible modifiers weighted 1,000 and 250 have probabilities of 80% and 20%.

[Minimum Modifier Level](https://poe2db.tw/us/Minimum_Modifier_Level) is 44 or 70 for Greater or Perfect Transmutation and Augmentation, and 35 or 50 for Regal, Exalted and Chaos Orbs. When the cutoff would eliminate a whole modifier type, the model retains its highest eligible tier. It rejects items below the currency minimum.

**Tiers.** T1 is the highest known ordinary tier. Locked tiers stay visible in the selector. Choose a minimum tier and refine the roll inside its range. A weaker tier with overlapping numeric values does not count. When a modifier has two or three values the model assumes independent uniform rolls and multiplies their passing fractions. Decimal leech rolls use hundredths. When every base tier has weight 1 the client flags the result as an estimate.

## A route

The planner searches different orders of explicit targets. Each ordinary step must hit the specified group and minimum. A miss ends this attempt. On a Normal base with one target, a Transmutation can hit it outright or leave its family open for an Essence. The Essence cost applies only to the second branch.

For a fixed path, multiply the conditional probabilities to get the success probability **p**. If **C** is the sum of step costs weighted by the chance of reaching each step and **B** is the price of an equivalent replacement base, expected spend is **(C + (1 − p) × B) / p**. The first base is already owned. Selling misses, salvaging a craft and the value of the starting item are excluded. Expected spend is not a spending limit.

For one outstanding Rare target, the planner can also consider Chaos Orbs and priced Forgemarks. It rejects successful-looking replacement rolls that would remove another goal. A lower expected cost can come with lower odds per attempt. A guarantee only covers the choices in this model.

**Budget.** A full attempt pays every step. Average materials account for early stops. Average replacement cost is (1/p − 1) × B. The 90% reserve covers n full attempts and n − 1 replacements, where n is the smallest positive integer with 1 − (1 − p)ⁿ ≥ 0.9. This assumes independent restarts. Leaving B empty excludes replacements. Prices may differ from actual executable listings.

**Perfect Essence finish.** For Magic input, the search considers an eligible priced single-outcome Essence to upgrade to Rare, followed by any remaining ordinary goals and a single replacement Essence or Alloy. For Rare input the upgrade is skipped. Removal candidates are filtered by Crystallisation Omens and Fractured status. Success requires keeping all requested modifiers and those marked Keep. Keep is a planning requirement, not an in-game lock. The search skips uncertain removal groups and does not chain multiple Perfect Essences.

## Well of Souls

Choose **Desecration** to compare paths on the same starting item. The calculator covers 726 Abyss entries across the equipment tables. It targets one Desecrated modifier after preparing any earlier goals. Magic preparation tries compatible priced Essences. Normal preparation may require hitting a specified Transmutation family first. It considers selected openers, not every possible crafting sequence. A full base needs an open slot first. A protected Desecrated modifier prevents another bone. For an unprotected one, the route prices an initial Omen of Light and Orb of Annulment.

**What is known.** The Well presents three choices. [PoE2DB](https://poe2db.tw/Desecrated_Modifiers) lists the Omen effects. [PoE2Craft](https://poe2craft.com/guides/abyss-well-of-souls) describes a reveal. Exact server selection weights and correlations have not been established here.

**What is modeled.** An open Prefix or Suffix side is selected, equally likely if both are open. Sinistral or Dextral Necromancy forces the required side. The three options are sampled without repeating a family. Each draw first uses the assumed Abyss share (default 50%, editable) when both sources are available, then weights within that source. A Lich Omen reserves one draw for Amanamu, Kurgal or Ulaman on eligible weapons and jewellery. The model allows a Lich Omen and a directional Omen together. A low roll still consumes its family. Tier values use the same uniform roll assumptions as ordinary crafting. Ancient bones use a minimum modifier level of 40. Breach’s Altered Collarbone stays in Workbench.

**Cycles.** Let s be the chance of a good offer among three on the right side, and d the chance of that side. The model uses q = d × s per cycle, or q = d × (1 − (1 − s)²) with Omen of Abyssal Echoes. Echoes gives an independent second set on the same side and is priced once per cycle. A new bone starts an independent cycle.

- With a limit of N cycles, hit probability is P = 1 − (1 − q)ᴺ. The expected number of cycles before stopping is E = P / q.
- If C is the bone plus active Omens and R is Omen of Light plus Orb of Annulment, average spend at the Well is E × C + (E − 1) × R. The upper bound is N × C + (N − 1) × R. No reset follows success or the final miss.
- Setup is paid once per base. Its success probability multiplies P. The average to success includes restarts after exhausted batches and the entered replacement price. The ordinary route and Block → Slam are compared per starting base. The cycle limit applies to Well attempts only.
- **Block → Slam** can occupy the last opposite slot using a directional Omen, then use an Exalted Orb. The separate What-if comparison for a specific Well choice gives conditional slam odds.
- **Omen of Putrefaction** destroys existing affixes and corrupts the item. Unknown slot counts preclude a verified overall probability. Only hypothetical independent scenarios for one, two or three matching slots are shown, outside the recommendation and reset loop.

## Workbench

| Operation | How to read the result |
|---|---|
| Ordinary, Greater and Perfect orbs | A family percentage covers its eligible tiers. Expand the family for individual tiers. |
| Omen of Greater Exaltation | Each percentage is the probability of seeing that family on either draw. The pool is updated after the first roll. The percentages sum to 200% when two modifiers are added. |
| Orb of Alchemy | The model retains Magic modifiers and rolls until there are four. It prioritizes the selected side for directional Omens. |
| Chaos Orb | Sum the replacement distributions over removable modifiers. The removed family can roll again in this model. |
| Orb of Annulment, Fracturing Orb | Per-modifier odds among eligible candidates. Whittling requires identifiable tiers. Tied lowest tiers are treated equally. |
| Divine Orb | Probability of the maximum values in an unambiguously recognized tier. |
| Perfect Essences and Alloys | Recognized replacement groups and eligible removals. Check the effect text for item restrictions. |
| Abyss and Breach | Abyss rows estimate appearance among three choices. They can sum to 300% and higher with Echoes. Breach rows are conditional on an otherworldly roll. |
| Conquerors of Wraeclast | Choose a modifier for a Forgemark. Its side is retained in the model. Reforge at the bench. Upgrading Forgemarks are limited to item level 35. Bloodmarks use the relevant Bloodvial pool. |
| Corruption | Percentages for a Vaal Orb are conditional on a corruption implicit. Other branches include irreversible outcomes. |
| Other materials | Item description, price when available and manual budget. An absent percentage does not mean zero. |

The pool selector also lists base-specific reference data, including tiers that may be locked on the current item. Workbench prices are per unit in the selected budget currency. Adding a currency to the manual budget does not change item state or the automatic route.

## Limits

The included snapshot covers 52 equipment groups. Use **All mods** to see source rows, including reference-only outcomes. Compound targets use separate thresholds and do not generate Trade filters. Trade filters for single-value goals are numeric and cannot enforce the tier itself. Ambiguous combined lines, catalyst magnitudes, special bases and some altered or already crafted items may not parse or may need a manual check. Unique, corrupted and unidentified input is excluded from automatic planning. Unknown lines stop parsing. Try an advanced copy with Ctrl+Alt+C.

The snapshot is league-specific. Live data is cached in memory for 45 minutes. Some items in the game tables have no current price or drop source. A manually entered unit price overrides a league quotation for the session. The budget defaults to Divine Orbs. Switch between div, chaos and ex in either view. Conversions use the selected league’s poe.ninja rates. Prices and calculations use unrounded Exalted Orb equivalents internally. The listing keeps its own currency. Changing the budget currency alone does not change odds or the chosen route.

Inspect the Trade search in your browser. Type or paste the listing price into the overlay. Since Alpha 3, CraftHelper no longer loads Trade in WebView2 or reads listings. If you used Trade in a previous version, its old browser profile may remain under `%LOCALAPPDATA%\Poe2CraftHelper\Trade`. This build does not use it.

Sources include [PoE2DB crafting](https://poe2db.tw/us/Crafting), [Omens](https://poe2db.tw/us/Omen), [Forgemarks](https://poe2db.tw/us/Forgemarks), [Bloodmarks](https://poe2db.tw/us/Bloodmarks) and [PoE2Craft’s Well of Souls guide](https://poe2craft.com/guides/abyss-well-of-souls).
