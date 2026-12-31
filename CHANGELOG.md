# Changelog

## 1.0.1 - 2026-12-31
- Added the missing portrait of the bookshop owner (Call of Cthulhu). Bookshops created before keep the old state;
  create the shop again or set the picture in the editor.

## 1.0.0 - 2026-12-31
- Call of Cthulhu 7th edition (system `CoC7`): prices in dollars and cents, world setting for the era (1920s or
  modern day), purchases up to the spending level are free, six ready-made shops with pictures and people,
  and instant shops.
- Corrected notice: the AI-generated pictures may also be used and shared commercially.

## 0.12.0 - 2026-12-28
- Players click a picture in the shop to see it large.
- Fixed: a button in the shop editor or the price list needed a second click after typing in a field.

## 0.11.0 - 2026-12-28
- Prices, tills, offers and counteroffers are typed as one number per coin, in both systems (Daggerheart: the
  coins of your Campaign Currency).
- D&D 5e (system 6.1 or newer): money is the system's coins, items bring their own prices, and the ready-made
  shops and shop types use the 2024 or 2014 rules as set in the world.
- Daggerheart: Campaign Currency is now only recommended by the manifest; Daggerheart worlds still need it.

## 0.10.0 - 2026-12-27
- Instant shop: one click per trade on the Shops page gives an open shop with a random name, sign, owner and
  wares. Also `api.createQuick(kind, region)`.

## 0.9.0 - 2026-12-27
- Owner and staff can be taken from the World & Campaign Builder (name and portrait). A linked owner's NPC Trackers
  apply automatically. Own name or picture wins; exports keep what was shown.
- Shares hidden regions and character places with Hearth & Host (`api.places`).

## 0.7.2 - 2026-12-27
- Fixed: the attitude list in the shop editor, the "Items not for sale" dialog and the GM's player view also showed characters no player owns.

## 0.7.1 - 2026-12-27
- The price list has a search field that filters while typing.

## 0.7.0 - 2026-12-27
- Fixed: the font and the shared style sheet were missing from the package.

## 0.6.0 - 2026-12-27
- New look for all windows, in light and dark: warm browns, Cinzel headings, the shop name on its picture.
- The shop manager has three pages: shops, characters and tools. Waiting requests show on every page.
- The tools page groups its buttons by topic and explains each one; ready-made shops and shop types have separate lists.
- The shop manager opens larger.
- The shop editor is split into pages: shop, opening hours, staff, till, stock and attitude.
- The shop manager shows each region as a tab; shops without a region are under "Everywhere".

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
