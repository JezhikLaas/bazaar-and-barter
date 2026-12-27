import { ShopModel } from "./shop-model.mjs";
import { PriceList } from "./price-list.mjs";
import { Person } from "./person.mjs";

export const FORMAT = "bazaar-and-barter";
export const FORMAT_VERSION = 1;

/** Pure conversion of shops into templates and export files. */
export class Transfer {
  /** Campaign Builder links mean nothing elsewhere: keep what they showed as own data. */
  static #unlinked(person) {
    return { ...person, ...Person.shown(person), ref: "", refName: "", refImg: "" };
  }

  /** A shop without what only makes sense in this world: character attitudes, NPC links, restock clock. */
  static portable(shop) {
    const copy = structuredClone(shop);
    copy.attitude = { group: copy.attitude.group, personal: {} };
    copy.npcKey = copy.npcKey.startsWith("name:") ? copy.npcKey : "";
    copy.lastRestock = null;
    copy.owner = Transfer.#unlinked(copy.owner);
    copy.staff = copy.staff.map(p => Transfer.#unlinked(p));
    return copy;
  }

  /** A shop type: rules and wares, but no name, place, people or pictures. */
  static toTemplate(shop) {
    const { types, hours, cashBase, restockDays, confirm, levels, stock } = Transfer.portable(shop);
    return structuredClone({ types, hours, cash: cashBase, cashBase, restockDays, confirm, levels, stock });
  }

  /** The world prices a set of wares relies on. */
  static pricesFor(list, stock) {
    return stock.reduce((found, entry) => (PriceList.price(found, entry) === null
      ? PriceList.set(found, entry, PriceList.price(list, entry))
      : found), []);
  }

  /** Add prices for items that have none yet; existing prices win. @returns {object[]} A new list. */
  static mergePrices(list, prices) {
    return prices.reduce((result, p) => (PriceList.price(result, p) === null ? PriceList.set(result, p, p.price) : result), list);
  }

  static file(shops, templates, list) {
    const stocks = [...shops.map(s => s.stock), ...templates.map(t => t.data.stock)].flat();
    return {
      format: FORMAT,
      version: FORMAT_VERSION,
      shops: shops.map(Transfer.portable),
      templates,
      prices: Transfer.pricesFor(list, stocks)
    };
  }

  /** @returns {{shops: object[], templates: object[], prices: object[]}|null} Null if it is not our file. */
  static parse(text) {
    let raw;
    try {
      raw = JSON.parse(text);
    } catch {
      return null;
    }
    if (raw?.format !== FORMAT || raw.version !== FORMAT_VERSION) return null;
    const list = value => (Array.isArray(value) ? value.filter(v => v && typeof v === "object") : []);
    return {
      shops: list(raw.shops).map(s => Transfer.portable(ShopModel.normalize(s))),
      templates: list(raw.templates)
        .filter(t => typeof t.name === "string" && t.name && t.data)
        .map(t => ({ name: t.name, data: Transfer.toTemplate(ShopModel.normalize(t.data)) })),
      prices: list(raw.prices).filter(p => typeof p.name === "string" && typeof p.type === "string")
    };
  }
}
