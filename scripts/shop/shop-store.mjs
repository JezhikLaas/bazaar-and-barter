import { FLAG_SHOP, MODULE_ID } from "../constants.mjs";
import { ShopModel } from "../logic/shop-model.mjs";
import { PriceList } from "../logic/price-list.mjs";
import { system } from "../integration/system.mjs";

/**
 * One shop = one JournalEntry with the shop in a flag. Players get no ownership,
 * so only GMs can read or write shops. All writes run one after another.
 */
export class ShopStore {
  static #chain = Promise.resolve();

  /** Run a task after all previously queued tasks. */
  static serialize(task) {
    const run = ShopStore.#chain.then(task);
    ShopStore.#chain = run.catch(() => {});
    return run;
  }

  static isShop(entry) {
    return !!entry?.flags?.[MODULE_ID]?.[FLAG_SHOP];
  }

  static list() {
    return game.journal.filter(e => ShopStore.isShop(e))
      .map(e => ({ id: e.id, shop: ShopStore.get(e.id) }))
      .sort((a, b) => a.shop.name.localeCompare(b.shop.name));
  }

  /** @returns {object|null} The normalized shop. */
  static get(id) {
    const entry = game.journal.get(id);
    return ShopStore.isShop(entry) ? ShopModel.normalize(foundry.utils.deepClone(entry.flags[MODULE_ID][FLAG_SHOP])) : null;
  }

  static async create(data = {}) {
    const shop = ShopModel.normalize({
      types: Object.fromEntries(system.itemTypes.map(type => [type, true])), ...data
    });
    const entry = await JournalEntry.create({
      name: shop.name, ownership: { default: 0 }, flags: { [MODULE_ID]: { [FLAG_SHOP]: shop } }
    });
    return entry.id;
  }

  /**
   * Change a shop. The change function gets the current shop and returns the new one.
   * Queued, so a sale cannot overwrite an edit made at the same moment.
   */
  static update(id, change) {
    return ShopStore.serialize(() => ShopStore.write(id, change(ShopStore.get(id))));
  }

  /** Unqueued write, only for code already running inside {@link ShopStore.serialize}. */
  static write(id, shop) {
    const next = ShopModel.normalize(shop);
    return game.journal.get(id).update({ name: next.name, [`flags.${MODULE_ID}.${FLAG_SHOP}`]: next });
  }

  static delete(id) {
    return ShopStore.serialize(() => game.journal.get(id)?.delete());
  }

  /** Build a stock entry from a world or compendium item. */
  static stockEntry(item, { price = null, qty = null } = {}) {
    const fromCompendium = !!item.pack;
    return {
      id: foundry.utils.randomID(),
      uuid: item.uuid,
      name: item.name,
      type: item.type,
      img: item.img,
      price,
      itemPrice: system.itemPrice(item),
      qty,
      restock: qty,
      minLevel: "",
      data: fromCompendium ? null : item.toObject()
    };
  }

  /** Add an Item or every Item of a Folder by UUID. Returns the number added. */
  static async addByUuid(shopId, uuid) {
    const document = await fromUuid(uuid);
    if (!document) return 0;
    let items = [document];
    if (document.documentName === "Folder") {
      items = await Promise.all(document.contents.map(c => (c instanceof foundry.abstract.Document ? c : fromUuid(c.uuid))));
    }
    const wares = items.filter(i => i?.documentName === "Item" && system.itemTypes.includes(i.type) && !i.actor);
    if (!wares.length) return 0;
    let added = 0;
    await ShopStore.update(shopId, shop => {
      for (const item of wares) {
        if (shop.stock.some(e => e.uuid === item.uuid)) continue;
        shop.stock.push(ShopStore.stockEntry(item));
        added++;
      }
      return shop;
    });
    return added;
  }

  /** The item data a ware stands for, or null if its source is gone. */
  static async itemData(entry) {
    if (entry.data) return foundry.utils.deepClone(entry.data);
    const item = entry.uuid ? await fromUuid(entry.uuid) : null;
    return item ? item.toObject() : null;
  }

  /**
   * Put an item a character sold on the shelf. Mutates `shop`.
   * @returns {{stockId: string, counted: boolean, created: boolean}} What changed, for undo.
   */
  static putBack(shop, item, qty = 1, itemPrice = null) {
    const uuid = system.sourceUuid(item);
    const hit = uuid && shop.stock.find(e => e.uuid === uuid && PriceList.sameItem(e, item) && e.name === item.name);
    if (hit) {
      const counted = hit.qty !== null;
      if (counted) hit.qty += qty;
      return { stockId: hit.id, counted, created: false };
    }
    const data = item.toObject();
    data.system.quantity = 1;
    const id = foundry.utils.randomID();
    shop.stock.push({ id, uuid, name: item.name, type: item.type, img: item.img, price: null, itemPrice, qty, restock: null, minLevel: "", data });
    return { stockId: id, counted: true, created: true };
  }
}
