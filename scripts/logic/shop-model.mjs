import { DEFAULT_LEVELS, LEVELS } from "../constants.mjs";

/** Item types of all supported systems; each system adapter names the ones it uses. */
export const ITEM_TYPES = Object.freeze(["weapon", "armor", "equipment", "consumable", "tool", "loot", "container", "item", "book"]);

/** Pure shop data: defaults, normalization and form updates. */
export class ShopModel {
  /** @returns {object} A complete shop object; unknown or missing values are filled with defaults. */
  static normalize(raw = {}) {
    const text = v => (typeof v === "string" ? v : "");
    const level = v => (LEVELS.includes(v) ? v : "");
    // `ref` points to a Campaign Builder entry; refName/refImg are the last known copy of it.
    const person = p => ({
      name: text(p?.name), description: text(p?.description), img: text(p?.img),
      ref: text(p?.ref), refName: text(p?.refName), refImg: text(p?.refImg)
    });
    const count = v => (Number.isInteger(v) && v >= 0 ? v : null);
    return {
      name: text(raw.name) || "Shop",
      location: text(raw.location),
      region: text(raw.region).trim(),
      description: text(raw.description),
      hoursText: text(raw.hoursText),
      open: raw.open === true,
      confirm: raw.confirm !== false,
      hours: { auto: raw.hours?.auto === true, from: text(raw.hours?.from), to: text(raw.hours?.to) },
      // Money in the till in the smallest denomination; null means unlimited.
      cash: count(raw.cash),
      cashBase: count(raw.cashBase),
      restockDays: count(raw.restockDays) ?? 0,
      lastRestock: Number.isFinite(raw.lastRestock) ? raw.lastRestock : null,
      npcKey: text(raw.npcKey),
      images: { exterior: text(raw.images?.exterior), interior: text(raw.images?.interior), sign: text(raw.images?.sign) },
      owner: person(raw.owner),
      staff: Object.values(raw.staff ?? {}).map((p, i) => ({ id: text(p?.id) || `staff${i}`, ...person(p) })),
      types: Object.fromEntries(ITEM_TYPES.map(t => [t, raw.types?.[t] === true])),
      attitude: {
        group: level(raw.attitude?.group),
        personal: Object.fromEntries(Object.entries(raw.attitude?.personal ?? {}).map(([k, v]) => [k, level(v)]))
      },
      levels: Object.fromEntries(LEVELS.map(k => [k, {
        buy: count(raw.levels?.[k]?.buy) ?? DEFAULT_LEVELS[k].buy,
        sell: count(raw.levels?.[k]?.sell) ?? DEFAULT_LEVELS[k].sell
      }])),
      stock: Object.values(raw.stock ?? {}).map(e => ({
        id: text(e.id),
        uuid: text(e.uuid) || null,
        name: text(e.name),
        type: text(e.type),
        img: text(e.img),
        price: count(e.price) || null,
        // The price the item itself names (D&D), used when neither shop nor price list do.
        itemPrice: count(e.itemPrice) || null,
        qty: count(e.qty),
        restock: count(e.restock),
        minLevel: level(e.minLevel),
        data: e.data ?? null
      }))
    };
  }

  /** Apply flat form data (`"staff.0.name": "x"`) to a shop and normalize the result. */
  static applyForm(shop, flat) {
    const copy = structuredClone(shop);
    for (const [path, value] of Object.entries(flat)) {
      const keys = path.split(".");
      if (keys.some(k => k === "__proto__" || k === "constructor" || k === "prototype")) continue;
      let node = copy;
      for (const key of keys.slice(0, -1)) node = node[key] ??= {};
      node[keys.at(-1)] = value;
    }
    return ShopModel.normalize(copy);
  }

  /** Whether the shop trades this item type. */
  static trades(shop, type) {
    return shop.types[type] === true;
  }
}
