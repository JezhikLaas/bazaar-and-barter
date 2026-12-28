import { Coins, COIN_VALUES } from "../logic/coins.mjs";
import { isAmmunition, unitPrice } from "../logic/dnd5e-price.mjs";
import { BaseAdapter } from "./base-adapter.mjs";
import { DND5E_WARES } from "./dnd5e-wares.mjs";

/** Types of the ready-made shops and shop types; D&D splits gear differently from Daggerheart. */
const PRESET_TYPES = Object.freeze({
  anvil: ["weapon", "equipment"],
  phial: ["consumable"],
  sundries: ["weapon", "equipment", "consumable", "tool", "loot", "container"],
  bowyer: ["weapon", "equipment", "consumable", "container"],
  lantern: ["weapon", "equipment", "consumable", "tool", "loot"],
  raven: ["weapon", "equipment", "consumable", "loot", "container"]
});

/**
 * The only place that knows about D&D 5e. Money is the system's own coins, counted in copper;
 * items carry their own prices, which shop and price list can override.
 */
export class Dnd5eAdapter extends BaseAdapter {
  static id = "dnd5e";

  static itemTypes = Object.freeze(["weapon", "equipment", "consumable", "tool", "loot", "container"]);

  /** Electrum and platinum are rarely used for prices; platinum amounts are typed as gold. */
  static get denominations() {
    return ["gp", "sp", "cp"].map(key => ({
      key,
      label: game.i18n.localize(CONFIG.DND5E.currencies[key].abbreviation),
      name: game.i18n.localize(CONFIG.DND5E.currencies[key].label),
      value: COIN_VALUES[key]
    }));
  }

  static unavailableError = "";

  static get available() {
    return true;
  }

  /** Scale of the preset tills: 10 gp per Daggerheart "handful". */
  static handful = 10 * COIN_VALUES.gp;

  static formatMoney(value) {
    const parts = [];
    let rest = value;
    for (const coin of ["gp", "sp", "cp"]) {
      const count = Math.floor(rest / COIN_VALUES[coin]);
      rest -= count * COIN_VALUES[coin];
      if (count || (coin === "gp" && !value)) {
        parts.push(`${count} ${game.i18n.localize(CONFIG.DND5E.currencies[coin].abbreviation)}`);
      }
    }
    return parts.join(" ");
  }

  static wealth(actor) {
    return Coins.total(actor.system.currency);
  }

  static setWealth(actor, value) {
    return actor.update({ "system.currency": Coins.withTotal(actor.system.currency, value) });
  }

  /** Natural weapons, unidentified items and filled containers cannot be sold. */
  static inventory(actor) {
    const filled = new Set(actor.items.map(i => i.system.container).filter(Boolean));
    return super.inventory(actor).filter(i => i.system.identified !== false
      && i.system.type?.value !== "natural"
      && !(i.type === "container" && filled.has(i.id)));
  }

  static itemPrice(item) {
    return unitPrice(item);
  }

  /**
   * Players can edit the price on their own items, so the original the item was copied from counts.
   * Only items without one (loot the GM made) are bought back at their own price.
   */
  static async referencePrice(item) {
    const uuid = this.sourceUuid(item);
    const source = uuid ? await fromUuid(uuid) : null;
    if (source) return unitPrice(source);
    // A stack of arrows does not say how many the price was meant for.
    return isAmmunition(item) ? null : unitPrice(item);
  }

  static presetWares(key) {
    const rules = game.settings.get("dnd5e", "rulesVersion") === "legacy" ? "legacy" : "modern";
    return DND5E_WARES[rules][key];
  }

  static presetTypes(key) {
    return PRESET_TYPES[key];
  }

  static prepareCopy(data) {
    super.prepareCopy(data);
    delete data.system.container;
    if ("attuned" in data.system) data.system.attuned = false;
    return data;
  }
}
