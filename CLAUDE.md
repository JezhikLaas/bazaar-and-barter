# CLAUDE.md – bazaar-and-barter

Shop module for Foundry v14 / Daggerheart, D&D 5e and Call of Cthulhu 7e (system id `CoC7`). Concept: project doc `bazaar-and-barter/KONZEPT.md`.
Conventions as in `daggerheart-currency` (vanilla ES modules, ApplicationV2, i18n en+de under `BAZAAR.*`,
code and comments in English, discussion in German).

## Architecture
- One shop = one JournalEntry (ownership none) with flag `bazaar-and-barter.shop`, normalized by `ShopModel`.
  Deviates from the concept's custom page type: same persistence, no page sheet needed.
- Players never read shops. `trade/net.mjs` (module socket) asks the active GM, `TradeService` answers with a
  filtered view and executes trades. All shop writes run through `ShopStore.serialize`.
- `scripts/logic/` is pure (no Foundry globals) and unit tested: `npm test`.
- System knowledge only in the adapters: `integration/base-adapter.mjs` (shared inventory handling),
  `daggerheart-adapter.mjs`, `dnd5e-adapter.mjs` + `dnd5e-wares.mjs`. Everyone else imports `system` from
  `integration/system.mjs`. Tracker knowledge only in `integration/tracker-bridge.mjs`.
- Prices: shop, else price list, else `itemPrice` (D&D only, `logic/dnd5e-price.mjs`). D&D money is counted in
  copper (`logic/coins.mjs`). Selling back uses `system.referencePrice` (the source item, players can edit copies).
- World settings: `priceList`, `ledger`, `lockedItems`, `hiddenRegions` (where a character is: actor flag `region`), `positiveBars`, `negativeBars`.

- `api.places` (hidden regions, character places) is used by Hearth & Host; keep it stable. Its region names come in
  through `integration/tavern-bridge.mjs`.

- Staff: `ref` = Campaign Builder entry UUID (only `integration/campaign-builder-bridge.mjs` knows the CB); own
  `name`/`img` win, `refName`/`refImg` are the fallback copy. Same rules as Hearth & Host.

## Status
0.1.0 passes unit tests and was tested by the maintainer in a real v14 world (2026-12-26): smithy, buying with
player and GM, selling, not-for-sale items, drag and drop. Not explicitly confirmed yet: attitude from NPC Trackers.

Note: never name a template action `tab`, `close`, `toggleControls` or `copyUuid`; ApplicationV2 reserves them.

## Money input
Every amount is typed through `apps/money-field.mjs` + `templates/money.hbs`: one input per
`system.denominations`, and a hidden number input (the real form field) in the smallest denomination.

## Version 0.11 (D&D 5e)
Checked against the dnd5e 6.1.2 sources and unit tested; **not yet tried in a real D&D world**.

## Known limits
- Pending requests live in memory on the GM client; a reload drops them.
- A trade writes actor, shop and ledger one after another; there is no rollback yet (undo comes with 0.2).
- The sender id of a socket request is trusted when the server does not supply it.

## Version 0.2
- Ready-made shops: `scripts/shop/presets.mjs` (texts in `BAZAAR.Preset.*`, art in `assets/shops/<dir>/`).
- Hours and restock: pure rules in `logic/hours.mjs` and `logic/restock.mjs`; `shop/shop-clock.mjs` runs on `updateWorldTime` (active GM).
- `shop.cash` / `cashBase` in the smallest denomination, `null` = unlimited.
- Ledger entries carry what `TradeService.undo` needs; older entries cannot be undone.

## Version 0.3
- Every trade is a deal `{take, give}` (`logic/deal.mjs`); `net` is what the customer pays, negative = the shop pays.
- Haggling: request with `offer`, GM `approve(id, amount)` makes a counteroffer, player `answer`. Ledger entries of 0.2 are still undoable.

## Version 0.4
- `shop/library.mjs`: creating shops (`preset:`, `type:`, `own:`), templates (setting `templates`), export/import.
- `logic/transfer.mjs`: export format `bazaar-and-barter` version 1; import validates and adds, never overwrites shops or prices.
- `trade/request-store.mjs`: the *book* (world setting `requests`, written by the GM only) and each user's
  *inbox* (User flag, written by the player, never trusted). Without a GM `Net` reads locally and queues;
  `TradeService.processInbox` re-checks everything. The ledger's `requestId` keeps execution to once.

## Version 0.6
- Shop manager: pages shops, characters, tools (`page`); waiting requests stay above all of them.
- Shops page: one tab per region (`Regions.group` / `Regions.active`), shops without a region under "Everywhere".
- `styles/domla.css` is the look shared by all Domla modules (class `domla`, variables `--domla-*`); module CSS uses the
  variables, never own theme colours. Dialogs get `classes: ["domla"]` too.
- Shop editor: all pages stay in the DOM, `#showPage` only toggles `hidden`; nav and footer render once.
- Lists of player characters use `system.playerCharacters()` (at least one player owner), not `characters()`.

## Instant shop (soft requirement: the GM must be able to improvise quickly)
`logic/quick.mjs` rolls, `shop/quick-shop.mjs` creates from the wares of `PRESETS`. Signs without lettering are
`assets/signs/<kind>.svg`. Keep it at one click, no dialog.

## Call of Cthulhu 7e
- `integration/coc7-adapter.mjs` + `coc7-presets.mjs`; pure rules in `logic/coc-money.mjs`. Amounts in cents.
- `system.monetary.cash` is free text and only used when `system.flags.manualCredit` is true, else derived from
  Credit Rating. `setWealth` switches to manual and freezes spending level and assets.
- Spending level: a deal with `net <= spending level` changes no cash (`system.due`); ledger entries keep `paid`.
  Player sales always need the GM (`sellingNeedsGM`). Till still books `net`.
- Weapons come from `CoC7.en-wiki-weapons`, found by CoC ID (the compendium source has no fixed document ids).
- Pictures of the ready-made shops: `assets/shops/<sign>/`, signs in `assets/signs/`. A missing picture is left out
  (`Presets.create` checks).
- Checked against the CoC7 9.2 sources and unit tested; **not yet tried in a real world**.

## Modulseite (`hosting.json`)

- `hosting.json` holds the module's card texts and announcements for the hosting website (German and English). The
  release workflow checks it with `.github/hosting-check.jq` and attaches it to the release.
- Update it when the description or the requirements change. Add an announcement only for larger versions, never for
  bug fixes, and never change the id of a published one.
