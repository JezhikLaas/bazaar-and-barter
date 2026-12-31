# Bazaar & Barter

A Foundry VTT module for **shops with a face**: the GM builds them, the players walk in, browse the
illustrated wares and buy, sell, barter or haggle. Every shop has its own look, its people, its opening
hours and its opinion of each customer.

> **Status:** pre-release (0.11). Requires Foundry VTT v14 and one of these systems:
> [Daggerheart by Foundryborne](https://github.com/Foundryborne/daggerheart) 2.11 or newer, together with
> [Daggerheart: Campaign Currency](https://github.com/JezhikLaas/daggerheart-currency), or
> [D&D 5e](https://github.com/foundryvtt/dnd5e) 6.1 or newer, or
> [Call of Cthulhu 7th edition](https://github.com/Miskatonic-Investigative-Society/CoC7-FoundryVTT) 9.2 or newer.

## Instant shop
When the group walks into a shop nobody prepared: on the **Shops** page, one click on a trade makes an open shop
in the region shown, ready to be shown to the players. It has unlimited stock, no till and no opening hours.
From a macro: `game.modules.get("bazaar-and-barter").api.createQuick("phial")`
(`anvil`, `phial`, `sundries`, `bowyer`, `lantern`, `raven`).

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
  [NPC Trackers](https://github.com/JezhikLaas/fcb-npc-trackers).
- **In through the door** – customers first stand outside, see the front and the sign, then enter. Closed shops
  can be seen from the street only.
- **Buy, sell, barter, haggle** – with optional GM approval per shop.
- **Opening hours** by game time, a limited **till**, regular **restock** and wares **under the counter**.
- **Regions and places** – hide a whole region, or set where each character is; players only reach the
  shops there.
- **Ledger with undo**, items a character must not sell, templates, export and import.
- **English and German** interface.

## D&D 5e

- No extra module is needed. Purses are the coins on the character sheet; change is given in gold, silver and
  copper.
- Amounts are typed and shown as gold, silver and copper.
- A ware's price is the shop's own price, else the world price list, else the price on the item itself.
  Ammunition is priced per piece (a bundle of 20 arrows for 1 gp means 5 cp each).
- Shops buy items back at the price of the compendium or world item they came from, so a player cannot raise it
  by editing their own copy. Items without such an original are bought at their own price.
- Unidentified items, natural weapons and containers that are not empty cannot be sold. Buying a container
  gives an empty one.
- Ready-made shops use the 2024 or 2014 compendium, following the world's *Rules Version* setting. Their
  descriptions and pictures are the same as in Daggerheart.

## Call of Cthulhu 7th edition

- Money is in dollars and cents. Cash and spending level come from the investigator sheet, whether typed in or
  derived from Credit Rating.
- A deal whose price is at or below the spending level is free. Anything above is taken from cash in full.
- The first time the module changes cash, it switches the sheet to manual values and keeps the derived spending
  level and assets as text.
- Sheets using £sd or Roman money, or with notes in the cash field, cannot trade until that is changed.
- Because small purchases are free, a player's sale always waits for the GM, also in shops without confirmation.
- The world setting *Era* picks the item prices (1920s or modern day) and the wares of ready-made shops.
- Ready-made shops: general store, gun shop, pharmacy, hardware store, antiquarian bookshop, pawnshop. API keys:
  `general`, `gunsmith`, `pharmacy`, `hardware`, `bookshop`, `pawnshop`. Their prices are rough guide values.

## Campaign Currency and NPC Trackers

Bazaar & Barter is one of a set of modules that work together.

### Daggerheart: Campaign Currency (required for Daggerheart)

In Daggerheart, [Daggerheart: Campaign Currency](https://github.com/JezhikLaas/daggerheart-currency) provides
the money:

- A character's purse is the one Campaign Currency manages, and every trade pays from or into it.
- All prices are whole numbers of the base denomination and are shown in your denominations.
- The ready-made shops and shop types scale their prices and tills by what one rule *handful* is worth in
  your currency.

### World & Campaign Builder (optional)

With the *World & Campaign Builder* active, owner and staff can be picked from its characters in the shop
editor. Name and portrait come from there; a name or picture entered in the shop wins. The description is
always the shop's own, so nothing secret reaches players. A linked owner's NPC Trackers apply automatically.

### NPC Trackers (optional)

[NPC Trackers](https://github.com/JezhikLaas/fcb-npc-trackers) (0.7.0 or newer) records how an NPC feels
about a character. Link a shop owner to such an NPC in the shop editor, and those feelings set the prices:

- The bars named in the module settings count for or against (by default sympathy and antipathy); the
  balance of the two gives the attitude level.
- A tracker for the character counts before one without a character, which stands for the whole group.
- An attitude you set by hand in the shop editor wins over the trackers.

Without NPC Trackers, set the attitude in the shop editor.

## Getting started (GM)

Open the **shop button in the token controls**. In *Manage shops*, open the **Tools** page.
Pick a ready-made shop and click **Create from preset** – or choose an empty shop, a shop type or one of your
templates in the second list and click **New shop from scratch**.

The editor has one page per topic. Drag items or folders onto its **Stock** page. An empty price field takes the price from the world
**price list**. Amounts are typed as one number per coin.

Players open the same button and see the shops their character can reach. **Show to players** opens a
shop on their screens.

Players click a picture to see it large.

## Requests to the GM

Requests are stored in the world, so a reload loses nothing, and players can send them **while no GM is
connected**: they can browse the open shops, buy, sell, barter, haggle, answer counteroffers and withdraw
requests. Money and items only move once a GM is connected.

- Deals in shops without GM approval are then carried out right away; the others wait for your decision.
- Every deal is checked again at that moment. If the ware is gone, the shop closed or the money is spent,
  the player is told why.
- If the price has changed, the player gets the new price as a counteroffer.
- Players who are not connected get the news when they next join.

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
  **not for sale** (*Manage shops*, **Tools** page).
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

Give shops a **region**. Each region is a tab on the **Shops** page; shops without one are under **Everywhere**.
The eye next to the tabs hides all shops of the open region from players. If the party is split,
set each character's place on the **Characters** page – that character then reaches only the
shops of that region and shops without one.

## Templates, export and import

- **Save as template** (editor) keeps trade rules, hours, till and wares, without name, people or pictures.
- **Export** one shop, or all shops and templates, as a JSON file with the prices they need. **Import** adds
  them and never overwrites an existing shop or price; a template with the same name is replaced. Pictures are referenced by path and are not part of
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

- Daggerheart, D&D 5e and Call of Cthulhu 7th edition so far.
- Without a GM, shop times and restock stand still.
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

The Cinzel font in `assets/fonts/` is under the [SIL Open Font License](assets/fonts/OFL.txt).

The pictures in `assets/shops/` (`*.webp`) are AI-generated and **not** covered by the MIT license. You may
use and share them, also commercially, see [assets/NOTICE.md](assets/NOTICE.md).
