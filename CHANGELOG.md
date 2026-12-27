# Changelog

## Unreleased
- Instant shop: one click per trade on the Shops page gives an open shop with a random name, sign, owner and
  wares. Also `api.createQuick(kind, region)`.
- Owner and staff can be taken from the World & Campaign Builder (name and portrait). A linked owner's NPC Trackers
  apply automatically. Own name or picture wins; exports keep what was shown.
- Shares hidden regions and character places with Hearth & Host (`api.places`).

## 0.6.0
- New look for all windows, in light and dark: warm browns, Cinzel headings, the shop name on its picture.
- The shop manager has three pages: shops, characters and tools. Waiting requests show on every page.
- The tools page groups its buttons by topic and explains each one; ready-made shops and shop types have separate lists.
- The shop manager opens larger.
- The shop editor is split into pages: shop, opening hours, staff, till, stock and attitude.
- The shop manager shows each region as a tab; shops without a region are under "Everywhere".
- The price list has a search field that filters while typing.
- Fixed: the attitude list in the shop editor, the "Items not for sale" dialog and the GM's player view also showed characters no player owns.

## 0.5.0 - 2026-12-26
- 0.5: requests to the GM are stored in the world and can be sent while no GM is connected.
- 0.5: NPC Trackers is read through its API only (needs NPC Trackers 0.7.0).
- 0.5: players first see a shop from outside and then enter; closed shops are listed, but stay shut.
- 0.5: shop types, own templates, JSON export and import. README in English.

## 0.4.0
- Notice: the artwork is AI-generated; the pictures may only be shared non-commercially.
- 0.3: barter with the shop, haggling with the GM (offer and counteroffer).
- 0.2: opening hours by game time, till, restock, wares under the counter, undo in the ledger.
- 0.2: six ready-made shops.
- Regions: group shops and hide a whole region from players.
- Character places: each character only reaches the shops of the region they are in.
- Fixed: the Sell tab did nothing; description fields were too small.
- First test version: shop management, images, stock by drag and drop, player view, buying and selling with GM confirmation,
  attitude (built in or from NPC Trackers), not-for-sale items, world price list, ledger, ready-made smithy.
