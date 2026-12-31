import { MODULE_ID, SETTINGS } from "../constants.mjs";
import { CocMoney, DECIMAL_FORMATS } from "../logic/coc-money.mjs";
import { PriceList } from "../logic/price-list.mjs";
import { BaseAdapter } from "./base-adapter.mjs";
import { COC7_PEOPLE, COC7_PRESETS } from "./coc7-presets.mjs";

/** Marks the copy of a ware that has no source document, so that further units pile up on it. */
const WARE_FLAG = "ware";
const WEAPON_PACK = "CoC7.en-wiki-weapons";

/**
 * The only place that knows about Call of Cthulhu 7th edition (system `CoC7`). Money is counted in cents.
 * Cash, spending level and assets come from the sheet: typed in, or derived from Credit Rating.
 */
export class Coc7Adapter extends BaseAdapter {
  static id = "CoC7";

  static itemTypes = Object.freeze(["item", "weapon", "armor", "book"]);

  static stackable = Object.freeze(["item"]);

  static textRoot = "BAZAAR.CoC";

  /** A purchase below the spending level is free, so what comes back over the counter needs a look. */
  static sellingNeedsGM = true;

  static unavailableError = "";

  static get available() {
    return true;
  }

  static get denominations() {
    return [
      { key: "dollar", label: "$", name: game.i18n.localize("BAZAAR.CoC.dollar"), value: 100 },
      { key: "cent", label: "¢", name: game.i18n.localize("BAZAAR.CoC.cent"), value: 1 }
    ];
  }

  /** Scale of preset tills and of the price of an item new on the price list: one dollar. */
  static handful = 100;

  static formatMoney(value) {
    return CocMoney.format(value);
  }

  static get era() {
    return game.settings.get(MODULE_ID, SETTINGS.COC_ERA);
  }

  /** Cash, spending level or assets of a character in cents; null if the sheet text cannot be read. */
  static #amount(actor, field, kind) {
    const system = actor.system;
    if (!DECIMAL_FORMATS.includes(system.monetary.format)) return null;
    if (!system.flags.manualCredit) {
      const rating = Number(actor.creditRatingSkill?.system.value) || 0;
      return CocMoney.fromRating(system.monetary.values, rating, kind);
    }
    const text = String(system.monetary[field] ?? "").trim();
    return text ? CocMoney.parse(text, system.monetary.symbol) : 0;
  }

  static moneyProblem(actor) {
    if (!DECIMAL_FORMATS.includes(actor.system.monetary.format)) return "moneyFormat";
    return Coc7Adapter.wealth(actor) === null ? "cashUnreadable" : null;
  }

  static wealth(actor) {
    return Coc7Adapter.#amount(actor, "cash", "cash");
  }

  /** An unreadable spending level frees nothing. */
  static spendingLevel(actor) {
    return Coc7Adapter.#amount(actor, "spendingLevel", "spending") ?? 0;
  }

  static budget(actor) {
    return Math.max(Coc7Adapter.wealth(actor) ?? 0, Coc7Adapter.spendingLevel(actor));
  }

  static due(actor, net) {
    return CocMoney.due(net, Coc7Adapter.spendingLevel(actor));
  }

  static wealthText(actor) {
    const problem = Coc7Adapter.moneyProblem(actor);
    if (problem) return game.i18n.localize(`BAZAAR.Error.${problem}`);
    const format = value => CocMoney.format(value, actor.system.monetary);
    return game.i18n.format("BAZAAR.CoC.wealth", {
      cash: format(Coc7Adapter.wealth(actor)), spending: format(Coc7Adapter.spendingLevel(actor))
    });
  }

  /**
   * Writing cash switches the sheet to typed values. What it derived until now is kept as text,
   * or spending level and assets would turn blank.
   */
  static setWealth(actor, value) {
    if (value === Coc7Adapter.wealth(actor)) return Promise.resolve(actor);
    const system = actor.system;
    const changes = { "system.monetary.cash": CocMoney.format(value, system.monetary) };
    if (!system.flags.manualCredit) {
      changes["system.flags.manualCredit"] = true;
      changes["system.monetary.spendingLevel"] = system.formattedMonetaryValue("spending");
      changes["system.monetary.assets"] = system.formattedMonetaryValue("assets");
    }
    return actor.update(changes);
  }

  static itemPrice(item) {
    const price = CocMoney.parse(item.system?.price?.[Coc7Adapter.era]);
    return price > 0 ? price : null;
  }

  /** Weapons of the system compendium carry no price: the ready-made shop remembers what it asks. */
  static shopReference(stock, item) {
    return stock.find(e => PriceList.sameItem(e, item))?.itemPrice ?? null;
  }

  /** Everyone has fists; they are not for sale. */
  static inventory(actor) {
    return super.inventory(actor).filter(i => i.flags?.CoC7?.cocidFlag?.id !== "i.weapon.unarmed");
  }

  static quantity(item) {
    return item.type === "item" ? item.system.quantity ?? 1 : 1;
  }

  static prepareCopy(data) {
    if (data.type === "item") data.system = { ...data.system, quantity: 1 };
    return data;
  }

  /** Wares without a source document stack by the flag the ready-made shops give them. */
  static async give(actor, data, sourceUuid) {
    const ware = data.flags?.[MODULE_ID]?.[WARE_FLAG];
    if (!sourceUuid && data.type === "item" && ware) {
      const existing = actor.items.find(i => i.type === "item" && i.name === data.name
        && i.flags?.[MODULE_ID]?.[WARE_FLAG] === ware);
      if (existing) {
        await existing.update({ "system.quantity": Coc7Adapter.quantity(existing) + 1 });
        return existing.id;
      }
    }
    return super.give(actor, data, sourceUuid);
  }

  static get presets() {
    return COC7_PRESETS;
  }

  static get quickPeople() {
    return COC7_PEOPLE;
  }

  static presetWares(key, preset) {
    return preset.wares[Coc7Adapter.era];
  }

  static presetTypes(key, preset) {
    return preset.types;
  }

  /**
   * The document behind a ready-made ware `[source, key, type, name, dollars, qty, minLevel]`:
   * a weapon of the system compendium, or data made here.
   * @returns {Promise<{item: object, price: number}|null>}
   */
  static async presetItem([source, key, type, name, dollars]) {
    const price = Math.round(dollars * 100);
    if (source === "weapon") {
      const pack = game.packs.get(WEAPON_PACK);
      const index = await pack?.getIndex({ fields: ["flags.CoC7.cocidFlag.id"] });
      const hit = index?.find(e => e.flags?.CoC7?.cocidFlag?.id === `i.weapon.${key}`);
      return hit ? { item: await pack.getDocument(hit._id), price } : null;
    }
    const label = game.i18n.localize(`BAZAAR.CoC.Ware.${key}`);
    const data = {
      name: label, type, img: "icons/svg/item-bag.svg",
      system: { price: { [Coc7Adapter.era]: String(dollars) } },
      flags: { [MODULE_ID]: { [WARE_FLAG]: key } }
    };
    return { item: { name: label, type, img: data.img, uuid: null, toObject: () => structuredClone(data) }, price };
  }
}
