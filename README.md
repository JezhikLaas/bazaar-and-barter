# Bazaar & Barter

A Foundry VTT module for **shops with a face**: the GM builds them, the players walk in, browse the
illustrated wares and buy, sell, barter or haggle. Every shop has its own look, its people, its opening
hours and its opinion of each customer.

> **Status:** pre-release (0.4). Requires Foundry VTT v14, the
> [Daggerheart system by Foundryborne](https://github.com/Foundryborne/daggerheart) 2.11 or newer and
> [Daggerheart: Campaign Currency](https://github.com/JezhikLaas/daggerheart-currency).

## Installation

In Foundry's setup screen: **Add-on Modules → Install Module**, paste the manifest URL
of the latest release into the field at the bottom and click **Install**:

```
https://github.com/JezhikLaas/bazaar-and-barter/releases/latest/download/module.json
```

Then enable **Bazaar & Barter** in your world. If you have been using *Daggerheart: Store*, disable it;
this module replaces it.

## AI Info
This module has been developed with the help of Claude Code.

**The artwork is AI-generated.** The painted pictures of the shops and their people were created with an
AI image service. The shop signs (SVG) and the descriptions of the ready-made shops were written by Claude.

## Features

- **Shops with an identity** – name, place, description, sign, pictures of outside and inside, an owner
  and any number of employees.
- **Six ready-made shops** with artwork: a smithy, an alchemist, a general store, a bowyer, a fence and a
  magic shop. The same six are available as blank **shop types**.
- **Wares by drag & drop** from the world or compendiums, with own prices, stock and restock.
- **Attitude** – how the owner feels about the group or a single character changes the prices, and at
  worst the shop refuses to buy. Works with
  [Campaign Builder: NPC Trackers](https://github.com/JezhikLaas/fcb-npc-trackers).
- **Buy, sell, barter, haggle** – with optional GM approval per shop.
- **Opening hours** by game time, a limited **till**, regular **restock** and wares **under the counter**.
- **Regions and places** – hide a whole region, or set where each character is; players only reach the
  shops there.
- **Ledger with undo**, items a character must not sell, templates, export and import.
- **English and German** interface.

## Getting started (GM)

Open the **shop button in the token controls**. In *Manage shops*, pick a ready-made shop, a shop type or
one of your templates and click **Create** – or click **New shop** and start from scratch.

In the editor, drag items or folders onto **Wares**. An empty price field takes the price from the world
**price list**; prices are whole numbers in the smallest denomination of your currency.

Players open the same button and see the open shops their character can reach. **Show to players** opens a
shop on their screens.

A GM has to be connected while players trade.

## Rules of trade

| Attitude | Customer pays | Shop pays (of the base price) |
|---|---|---|
| Hostile | 150 % | does not buy |
| Distrustful | 120 % | 35 % |
| Neutral | 100 % | 50 % |
| Friendly | 90 % | 55 % |
| Allied | 80 % | 60 % |

The factors can be changed per shop. A personal attitude wins over the group's; without either, the
trackers decide, else neutral. A shop always pays less than it asks, so money cannot be created by
trading back and forth.

- A shop buys only the item types it trades in, never equipped items, and never items marked
  **not for sale** (*Manage shops*).
- **Barter:** the customer picks what to give and what to take; the difference is paid in coins, either way.
- **Haggle:** the player names an offer. It always goes to the GM, who accepts, rejects or changes the
  number, which makes it a counteroffer.
- **Under the counter:** wares with a minimum attitude are only visible to customers who have earned it.

## Time, till and restock

- With **opens by game time** a shop opens and closes when the world clock passes its hours. The
  open/closed button overrides this until the next change.
- A shop buys only as long as its till has money. An empty field means unlimited.
- Every *n* days, wares with a restock quantity are refilled and the till is reset.

## Regions and places

Give shops a **region**. The eye next to a region hides all its shops from players. If the party is split,
set each character's place under **Where are the characters?** – that character then reaches only the
shops of that region and shops without one.

## Templates, export and import

- **Save as template** (editor) keeps trade rules, hours, till and wares, without name, people or pictures.
- **Export** one shop, or all shops and templates, as a JSON file with the prices they need. **Import** adds
  them and never overwrites an existing shop or price. Pictures are referenced by path and are not part of
  the file.

## API

```js
const api = game.modules.get("bazaar-and-barter").api;

api.open();                       // shop window
api.openManager();                // GM
api.createShop("preset:raven");   // GM; also "type:anvil"
api.listShops();                  // GM: [{ id, shop }]
```

Keys: `anvil`, `phial`, `sundries`, `bowyer`, `lantern`, `raven`.

## Known limitations

- Daggerheart only, so far.
- Waiting requests are lost when the GM reloads.
- Goods keep their compendium names.

## Development

No build step, no runtime dependencies – plain ES modules.

```bash
git clone https://github.com/JezhikLaas/bazaar-and-barter.git
ln -s "$PWD/bazaar-and-barter" <FoundryData>/Data/modules/bazaar-and-barter
npm test        # unit tests for the pure logic (Node ≥ 20)
```

Architecture and conventions are documented in [CLAUDE.md](CLAUDE.md). The image formats and prompts for
the shop artwork are in [BILDER.md](BILDER.md) (German).

### Releasing

Publish a GitHub release by pushing a tag such as `v0.4.0`. The release workflow runs the tests, writes
version and URLs into `module.json` and attaches `module.json` and `module.zip` to the release.

## Foundry VTT Hosting

This module is made by the people behind Domla Foundry Hosting:
[managed Foundry VTT hosting from Germany](https://foundry.domla.de/en) for pen & paper groups.
No port forwarding, servers in Germany, support in English and German, and 14 days free to try.
All you need is your own Foundry VTT license. The module does not depend on our hosting.

Auf Deutsch: [Foundry VTT Hosting aus Deutschland](https://foundry.domla.de/)

## License

Code and shop signs: [MIT](LICENSE) © 2026 Jözhik

The pictures in `assets/shops/` (`*.webp`) are AI-generated and **not** covered by the MIT license. They may
only be shared non-commercially, see [assets/NOTICE.md](assets/NOTICE.md).
