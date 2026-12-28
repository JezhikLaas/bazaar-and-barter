import { Pricing } from "./pricing.mjs";

/**
 * Pure lookups in the world price list: entries `{uuid, name, type, price}`.
 * An entry matches by source uuid first, then by type and name.
 */
export class PriceList {
  static sameItem(a, b) {
    if (a.uuid && b.uuid && a.uuid === b.uuid) return true;
    return a.type === b.type && String(a.name).trim().toLowerCase() === String(b.name).trim().toLowerCase();
  }

  static find(list, item) {
    return (item.uuid && list.find(e => e.uuid === item.uuid)) || list.find(e => PriceList.sameItem(e, item));
  }

  static price(list, item) {
    const price = PriceList.find(list, item)?.price;
    return Pricing.isPrice(price) ? price : null;
  }

  /** @returns {object[]} A new list with the item's price set; an invalid price removes the entry. */
  static set(list, item, price) {
    const hit = PriceList.find(list, item);
    const rest = list.filter(e => e !== hit);
    if (!Pricing.isPrice(price)) return rest;
    return [...rest, { uuid: item.uuid ?? null, name: item.name, type: item.type, price }];
  }

  /** Whether every word of the search occurs in the text, in any order; case and accents do not matter. */
  static matches(text, query) {
    const plain = value => String(value ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    const target = plain(text);
    return plain(query).split(/\s+/).every(word => target.includes(word));
  }

  /** Base price of a shop's ware: the shop's own price, else the world list, else the item's own. */
  static stockBase(list, entry) {
    return Pricing.isPrice(entry.price) ? entry.price : PriceList.price(list, entry) ?? entry.itemPrice ?? null;
  }

  /** Base price for buying an item back: a shop's own price for that ware also applies here. */
  static sellBase(list, stock, item) {
    const own = stock.find(e => Pricing.isPrice(e.price) && PriceList.sameItem(e, item));
    return own ? own.price : PriceList.price(list, item) ?? item.itemPrice ?? null;
  }
}
