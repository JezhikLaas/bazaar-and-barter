import { SETTINGS } from "../constants.mjs";
import { Hours } from "../logic/hours.mjs";
import { ShopModel } from "../logic/shop-model.mjs";
import { Transfer } from "../logic/transfer.mjs";
import { ModuleSettings } from "../settings.mjs";
import { system } from "../integration/system.mjs";
import { Presets } from "./presets.mjs";
import { ShopClock } from "./shop-clock.mjs";
import { ShopStore } from "./shop-store.mjs";

/**
 * Everything a new shop can come from: ready-made shops, built-in shop types,
 * the GM's own templates, and export files.
 */
export class ShopLibrary {
  static get templates() {
    return foundry.utils.deepClone(ModuleSettings.get(SETTINGS.TEMPLATES));
  }

  static #store(templates) {
    return game.settings.set("bazaar-and-barter", SETTINGS.TEMPLATES, templates);
  }

  static #builtIn(prefix, labelKey) {
    return Object.keys(Presets.all).map(key => ({ value: `${prefix}:${key}`, label: game.i18n.localize(labelKey(key)) }));
  }

  /** Complete shops with name, people and pictures; values are `preset:` keys. */
  static readyMade() {
    return ShopLibrary.#builtIn("preset", key => `${system.textRoot}.Preset.${key}.name`);
  }

  /** Option groups of shops without an identity; values are `type:` or `own:` keys. */
  static types() {
    const own = ShopLibrary.templates.map(x => ({ value: `own:${x.id}`, label: x.name }));
    return [
      { label: game.i18n.localize("BAZAAR.Library.types"), options: ShopLibrary.#builtIn("type", key => `${system.textRoot}.Type.${key}`) },
      ...(own.length ? [{ label: game.i18n.localize("BAZAAR.Library.own"), options: own }] : [])
    ];
  }

  /** Create a shop from a choice value. Returns the new shop id, or null. */
  static async create(value) {
    const [source, key] = String(value).split(":");
    if (source === "preset") return Presets.create(key);
    if (source === "type") return ShopLibrary.#createShop(await Presets.template(key), game.i18n.localize(`${system.textRoot}.Type.${key}`));
    const template = ShopLibrary.templates.find(x => x.id === key);
    return template ? ShopLibrary.#createShop(template.data, template.name) : null;
  }

  static #createShop(data, name) {
    const shop = ShopModel.normalize({ ...structuredClone(data), name });
    for (const entry of shop.stock) entry.id = foundry.utils.randomID();
    shop.cash = shop.cashBase;
    shop.lastRestock = game.time.worldTime;
    if (Hours.isAuto(shop.hours)) shop.open = ShopClock.isOpenNow(shop.hours);
    return ShopStore.create(shop);
  }

  /** Save a shop's rules and wares as a template; the same name replaces the old one. */
  static async saveTemplate(shopId, name) {
    const data = Transfer.toTemplate(ShopStore.get(shopId));
    const rest = ShopLibrary.templates.filter(t => t.name !== name);
    await ShopLibrary.#store([...rest, { id: foundry.utils.randomID(), name, data }]);
  }

  static removeTemplate(id) {
    return ShopLibrary.#store(ShopLibrary.templates.filter(t => t.id !== id));
  }

  /** Download one shop, or all shops and templates. */
  static export(shopId = null) {
    const shops = shopId ? [ShopStore.get(shopId)] : ShopStore.list().map(s => s.shop);
    const file = Transfer.file(shops, shopId ? [] : ShopLibrary.templates, ModuleSettings.priceList);
    const name = shopId ? shops[0].name.slugify({ strict: true }) || "shop" : "all-shops";
    foundry.utils.saveDataToFile(JSON.stringify(file, null, 2), "application/json", `bazaar-${name}.json`);
  }

  /** Add the content of an export file. Returns the numbers added, or null for a foreign file. */
  static async import(text) {
    const file = Transfer.parse(text);
    if (!file) return null;
    await ModuleSettings.setPriceList(Transfer.mergePrices(ModuleSettings.priceList, file.prices));
    for (const shop of file.shops) {
      await ShopStore.create({
        ...shop,
        open: Hours.isAuto(shop.hours) && ShopClock.isOpenNow(shop.hours),
        lastRestock: game.time.worldTime
      });
    }
    if (file.templates.length) {
      const names = new Set(file.templates.map(t => t.name));
      await ShopLibrary.#store([
        ...ShopLibrary.templates.filter(t => !names.has(t.name)),
        ...file.templates.map(t => ({ id: foundry.utils.randomID(), ...t }))
      ]);
    }
    return { shops: file.shops.length, templates: file.templates.length };
  }
}
