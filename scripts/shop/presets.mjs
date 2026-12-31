import { MODULE_ID } from "../constants.mjs";
import { PriceList } from "../logic/price-list.mjs";
import { system } from "../integration/system.mjs";
import { ModuleSettings } from "../settings.mjs";
import { ShopClock } from "./shop-clock.mjs";
import { ShopStore } from "./shop-store.mjs";

/**
 * The ready-made shops. Wares are those of Daggerheart (D&D: integration/dnd5e-wares.mjs): [pack, id, type, name, price in handfuls, quantity, minimum level].
 * Texts come from `BAZAAR.Preset.<key>`; till is in handfuls too.
 */
export const PRESETS = Object.freeze({
  anvil: {
    dir: "crooked-anvil", types: ["weapon", "armor"], hours: ["07:00", "18:00"], cash: 60, restockDays: 7,
    owner: "Hedda Brandt", staff: [["jorin", "Jorin"]],
    wares: [
      ["weapons", "iStO0BbeMTTR0rQi", "weapon", "Dagger", 1, null],
      ["weapons", "cjGZpXCoshEqi1FI", "weapon", "Shortsword", 2, 4],
      ["weapons", "1cwWNt4sqlgA8gCT", "weapon", "Broadsword", 3, 3],
      ["weapons", "Iv8BZM1R24QMT72M", "weapon", "Longsword", 3, 3],
      ["weapons", "fbDYUja3ll9vCtrB", "weapon", "Battleaxe", 4, 2],
      ["weapons", "cKQCDyM2UopDL9zF", "weapon", "Mace", 3, 3],
      ["weapons", "ZXh1GQahBiODfSTC", "weapon", "Warhammer", 4, 1],
      ["weapons", "TF85tKJetUjLwh54", "weapon", "Spear", 2, 4],
      ["weapons", "mxwWKDujgsRcZWPT", "weapon", "Round Shield", 2, 3],
      ["weapons", "C9aWpK1shVMWP4m5", "weapon", "Tower Shield", 5, 1],
      ["armors", "yJFp1bfpecDcStVK", "armor", "Gambeson Armor", 3, 3],
      ["armors", "nibfdNtp2PtxvbVz", "armor", "Leather Armor", 5, 2],
      ["armors", "haULhuEg37zUUvhb", "armor", "Chainmail Armor", 10, 1],
      ["armors", "UdUJNa31WxFW2noa", "armor", "Full Plate Armor", 20, 1],
      ["weapons", "70ysaFJDREwTgvZa", "weapon", "Greatsword", 8, 1, "friendly"],
      ["armors", "uL6AvEhXGaFlzjjS", "armor", "Brigandine Armor", 9, 1, "friendly"]
    ]
  },
  phial: {
    dir: "seventh-phial", types: ["consumable"], hours: ["09:00", "20:00"], cash: 30, restockDays: 3,
    owner: "Ottokar Flimm", staff: [["nele", "Nele"]],
    wares: [
      ["consumables", "tPfKtKRRjv8qdSqy", "consumable", "Minor Health Potion", 1, 8],
      ["consumables", "b6vGSPFWOlzZZDLO", "consumable", "Minor Stamina Potion", 1, 8],
      ["consumables", "Aruc2NLutWuVIjP1", "consumable", "Health Potion", 3, 3],
      ["consumables", "hf3k1POoVSooJyN2", "consumable", "Stamina Potion", 3, 3],
      ["consumables", "lNtcrkgFGOJNaroE", "consumable", "Stride Potion", 2, 3],
      ["consumables", "FOPQNqXbiVO0ilYL", "consumable", "Bolster Potion", 2, 3],
      ["consumables", "eeBhZSGLjuNZuJuI", "consumable", "Control Potion", 2, 3],
      ["consumables", "CVBbFfOY75YwyQsp", "consumable", "Charm Potion", 2, 3],
      ["consumables", "pT5amnkvObOegrJr", "consumable", "Vial of Featherfall", 2, 2],
      ["consumables", "Qnvfa3o3EaHskRZ7", "consumable", "Glowmoss Mushroom", 1, 6],
      ["consumables", "cg6VtQ0eVZjDdcK0", "consumable", "Snap Powder", 1, 5],
      ["consumables", "cfVFmS8vT9dbq9s1", "consumable", "Acidpaste", 2, 3],
      ["consumables", "XZavUVlHEvE2srEt", "consumable", "Sleeping Sap", 2, 3],
      ["consumables", "8WkhvSzeOmLdnoLJ", "consumable", "Grindletooth Venom", 3, 2, "friendly"],
      ["consumables", "cM7pHe8bBAxSZ2xR", "consumable", "Major Health Potion", 6, 2, "friendly"],
      ["consumables", "bd5DgRHcLN0lP0oI", "consumable", "Invisibility Potion", 10, 1, "allied"]
    ]
  },
  sundries: {
    dir: "krumms-sundries", types: ["weapon", "armor", "consumable", "loot"], hours: ["07:00", "19:00"], cash: 25, restockDays: 2,
    owner: "Mina Krumm", staff: [["bodo", "Bodo"]],
    wares: [
      ["loot", "QGYPNBIufpBguwjC", "loot", "Premium Bedroll", 3, 3],
      ["loot", "7xDQMVBapm45BrcP", "loot", "Self-Tying Rope", 4, 2],
      ["loot", "RcYICit5t9dnMhzi", "loot", "Grapnel", 3, 2],
      ["loot", "XyrBFqsVDHgrRpVk", "loot", "Collapsible Pole", 2, 3],
      ["loot", "MHtVtO1J2ikzvRgZ", "loot", "Caltrops", 2, 4],
      ["loot", "nQ0dhnzdqm8pz9Fp", "loot", "Ball Bearings", 1, 5],
      ["loot", "GkmATIuemyFtQX1D", "loot", "Manacles", 2, 2],
      ["loot", "ARuv48PWUGJGBC4n", "loot", "Woven Net", 2, 2],
      ["consumables", "eBQAxdk4y85I7xQe", "consumable", "Pipeweed", 1, null],
      ["consumables", "tqpz75mHlO6TeVZU", "consumable", "Self-Sewing Thread", 1, 4],
      ["consumables", "NjrThlxWMaLZT0Sa", "consumable", "Instant Camp", 4, 2],
      ["consumables", "lyjoUIVjjhd78Sqr", "consumable", "Warding Candle", 2, 3],
      ["weapons", "QagT47tp01Smsmbx", "weapon", "Hatchet", 1, 3],
      ["weapons", "iStO0BbeMTTR0rQi", "weapon", "Dagger", 1, 3],
      ["loot", "Iedjw1LVWEozVh0J", "loot", "Infinite Bag", 20, 1, "allied"],
      ["loot", "CyefGILogUehSTe0", "loot", "Gadiman's Backpack", 12, 1, "friendly"]
    ]
  },
  bowyer: {
    dir: "string-and-feather", types: ["weapon", "armor", "loot"], hours: ["06:00", "17:00"], cash: 30, restockDays: 5,
    owner: "Aldo Grauweide", staff: [["yara", "Yara"]],
    wares: [
      ["weapons", "p9tdjQr2AZP19RYm", "weapon", "Shortbow", 2, 3],
      ["weapons", "YfVs6Se903az4Yet", "weapon", "Longbow", 4, 2],
      ["weapons", "cw7HG1Z7hp7OOLD0", "weapon", "Crossbow", 3, 2],
      ["weapons", "zxKt6qXe7uZB6ljm", "weapon", "Hand Crossbow", 3, 1],
      ["weapons", "0Hn5RQP1zXKCAxq9", "weapon", "Throwing Knives", 2, 4],
      ["weapons", "wKklDxs5nkzILNp4", "weapon", "Small Dagger", 1, 4],
      ["weapons", "TF85tKJetUjLwh54", "weapon", "Spear", 2, 3],
      ["armors", "yJFp1bfpecDcStVK", "armor", "Gambeson Armor", 3, 2],
      ["armors", "nibfdNtp2PtxvbVz", "armor", "Leather Armor", 5, 2],
      ["loot", "RcYICit5t9dnMhzi", "loot", "Grapnel", 3, 2],
      ["loot", "ARuv48PWUGJGBC4n", "loot", "Woven Net", 2, 2],
      ["loot", "Zt9K4eHv2etzau6v", "loot", "Elven Spyglass", 12, 1, "friendly"],
      ["loot", "I63LTFD6GXHgyGpR", "loot", "Piercing Arrows", 8, 1, "friendly"],
      ["loot", "gsUDP90d4SRtLEUn", "loot", "Charging Quiver", 10, 1, "allied"]
    ]
  },
  lantern: {
    dir: "dark-lantern", types: ["weapon", "armor", "consumable", "loot"], hours: ["22:00", "04:00"], cash: 100, restockDays: 14,
    owner: "Herr Sorel", staff: [["kesh", "Kesh"]],
    wares: [
      ["loot", "KZ6EMEXj3sBl69Ko", "loot", "Loaded Dice", 3, 3],
      ["loot", "Gf9ux8Vo2LGfEr6e", "loot", "Cheater's Coin", 3, 2],
      ["loot", "edkNgwy4xghZreBa", "loot", "Skeleton Key", 8, 1],
      ["consumables", "f1NHVSIHJJCIOaBl", "consumable", "Morphing Clay", 5, 2],
      ["consumables", "Nwv5ydGf0MWnzq1n", "consumable", "Vial of Darksmoke", 3, 3],
      ["weapons", "DEKB75Vz2SW76Y4g", "weapon", "Twisted Dagger", 4, 1],
      ["weapons", "CmtWqw6DwoePnX7W", "weapon", "Whip", 3, 1],
      ["consumables", "cg6VtQ0eVZjDdcK0", "consumable", "Snap Powder", 2, 3],
      ["loot", "Pj17cvdJ1XG1jv6I", "loot", "Glamour Stone", 8, 1, "friendly"],
      ["consumables", "eU8VpbWB2NHIL47n", "consumable", "Dripfang Poison", 15, 1, "friendly"],
      ["loot", "K1ysGnTpNyxPu5Au", "loot", "Ring of Silence", 10, 1, "friendly"],
      ["weapons", "GnllSqInVOWFX3qW", "weapon", "Shadowblade", 8, 1, "friendly"],
      ["loot", "hhdFEfPzAcTGL8QR", "loot", "Thief's Compass", 15, 1, "allied"]
    ]
  },
  raven: {
    dir: "glass-raven", types: ["consumable", "loot"], hours: ["18:00", "00:00"], cash: 80, restockDays: 7,
    owner: "Meisterin Isaveth Morn", staff: [],
    wares: [
      ["weapons", "ItWisJFNGMNWeaCV", "weapon", "Wand", 3, 3],
      ["weapons", "vHDHG3STcxTEfYAM", "weapon", "Shortstaff", 3, 3],
      ["weapons", "j8cdNeIUYxxzFVji", "weapon", "Dualstaff", 4, 2],
      ["weapons", "Yk8pTEmyLLi4095S", "weapon", "Greatstaff", 5, 1],
      ["weapons", "GZh345N8fmuS4Jeh", "weapon", "Scepter", 4, 1],
      ["weapons", "Wiw0SSLwwYxCVNpq", "weapon", "Focus Runes", 4, 2],
      ["weapons", "3whiedn0jBMNRdIb", "weapon", "Hand Runes", 3, 2],
      ["weapons", "wG9f5NpCwSbaLy8t", "weapon", "Glowing Rings", 4, 1],
      ["weapons", "eCEf5ysz8Eq0ma9u", "weapon", "Casting Dagger", 3, 2],
      ["consumables", "tPfKtKRRjv8qdSqy", "consumable", "Minor Health Potion", 1, 5],
      ["consumables", "b6vGSPFWOlzZZDLO", "consumable", "Minor Stamina Potion", 1, 5],
      ["consumables", "aWHSO2AqDufi7nL4", "consumable", "Enlighten Potion", 2, 3],
      ["consumables", "JGD3M9hBHtVAA8XP", "consumable", "Attune Potion", 2, 3],
      ["consumables", "pT5amnkvObOegrJr", "consumable", "Vial of Featherfall", 2, 2],
      ["consumables", "eAXHdzA5qNPldOpn", "consumable", "Blinding Orb", 3, 2],
      ["consumables", "mUepnLbkvFk0ha4Z", "consumable", "Unstable Arcane Shard", 3, 3],
      ["consumables", "IKMVQ6VwtapwoUim", "consumable", "Channelstone", 6, 1],
      ["loot", "MeEg57T6MKpw3sme", "loot", "Alistair's Torch", 5, 1],
      ["loot", "mYYeonjHFDgoUKAi", "loot", "Sorcerer's Hat", 12, 1],
      ["loot", "4STt98biZwjFoKOe", "loot", "Arcane Cloak", 12, 1],
      ["loot", "LZrG6CFiSjpLA2F1", "loot", "Speaking Orbs", 15, 1, "friendly"],
      ["loot", "Mn1eo2Mdtu1kzyxB", "loot", "Arcane Prism", 15, 1, "friendly"],
      ["consumables", "nQTo6mNoPTEVBtkm", "consumable", "Improved Arcane Shard", 6, 2, "friendly"],
      ["consumables", "elsyP6VhHw1JjGSl", "consumable", "Circle of the Void", 20, 1, "friendly"]
    ]
  }
});

/** Creates ready-made shops. */
export class Presets {
  /** The ready-made shops of the running system. */
  static get all() {
    return system.presets ?? PRESETS;
  }

  /** Stock entries for preset wares; missing price list entries are filled in. */
  static async stock(wares) {
    const stock = [];
    let list = ModuleSettings.priceList;
    for (const row of wares) {
      const [, , , , handfuls, qty, minLevel = ""] = row;
      const found = await system.presetItem(row);
      if (!found) continue;
      const ware = ShopStore.stockEntry(found.item, { qty });
      ware.minLevel = minLevel;
      // A price of the ware's own (Call of Cthulhu) ranks below the GM's price list.
      if (found.price !== null) ware.itemPrice = found.price;
      stock.push(ware);
      // Existing prices of the GM stay untouched.
      const price = system.presetPrice(handfuls);
      if (price !== null && PriceList.price(list, ware) === null) list = PriceList.set(list, ware, price);
    }
    await ModuleSettings.setPriceList(list);
    return stock;
  }

  /** The preset as a shop type: rules and wares without identity, people and pictures. */
  static async template(key) {
    const preset = Presets.all[key];
    const stock = await Presets.stock(system.presetWares(key, preset));
    const cash = preset.cash * system.handful;
    return {
      types: Object.fromEntries(system.presetTypes(key, preset).map(type => [type, true])),
      hours: { auto: true, from: preset.hours[0], to: preset.hours[1] },
      cashBase: cash,
      restockDays: preset.restockDays,
      stock
    };
  }

  /** A picture that is not there is left out instead of showing as broken. */
  static async #existing(path) {
    try {
      return (await fetch(foundry.utils.getRoute(path), { method: "HEAD" })).ok ? path : "";
    } catch {
      return "";
    }
  }

  /** Create the shop and fill missing price list entries. Returns the new shop id. */
  static async create(key) {
    const preset = Presets.all[key];
    const t = field => game.i18n.localize(`${system.textRoot}.Preset.${key}.${field}`);
    const art = `modules/${MODULE_ID}/assets/shops/${preset.dir ?? preset.sign}`;
    const [exterior, interior, ownerImg, staffImg] = await Promise.all(
      ["exterior", "interior", "owner", "staff-01"].map(name => Presets.#existing(`${art}/${name}.webp`))
    );
    const stock = await Presets.stock(system.presetWares(key, preset));
    const hours = { auto: true, from: preset.hours[0], to: preset.hours[1] };
    const cash = preset.cash * system.handful;
    return ShopStore.create({
      name: t("name"),
      location: t("location"),
      description: t("description"),
      hoursText: "",
      hours,
      open: ShopClock.isOpenNow(hours),
      cash,
      cashBase: cash,
      restockDays: preset.restockDays,
      lastRestock: game.time.worldTime,
      types: Object.fromEntries(system.presetTypes(key, preset).map(type => [type, true])),
      // Call of Cthulhu shops share the sign with the instant shops.
      images: {
        exterior, interior,
        sign: preset.dir ? `${art}/sign.svg` : `modules/${MODULE_ID}/assets/signs/${preset.sign}.svg`
      },
      owner: { name: preset.owner, description: t("ownerDescription"), img: ownerImg },
      staff: preset.staff.map(([id, name]) => ({ id, name, description: t("staffDescription"), img: staffImg })),
      stock
    });
  }
}
