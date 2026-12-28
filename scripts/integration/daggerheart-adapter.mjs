import { UPSTREAM } from "../constants.mjs";
import { BaseAdapter } from "./base-adapter.mjs";

/** The only place that knows about Daggerheart and DH-Currency. */
export class DaggerheartAdapter extends BaseAdapter {
  static id = "daggerheart";

  static itemTypes = Object.freeze(["weapon", "armor", "consumable", "loot"]);

  /** Shown when {@link available} is false. */
  static unavailableError = "BAZAAR.Error.noCurrencyModule";

  static get currency() {
    return game.modules.get(UPSTREAM.CURRENCY_ID)?.api;
  }

  static get available() {
    return !!DaggerheartAdapter.currency;
  }

  static formatMoney(value) {
    return DaggerheartAdapter.currency.format(value);
  }

  /** Value of one rule handful in the smallest denomination. */
  static get handful() {
    return DaggerheartAdapter.currency.currency.ruleHandfulValue ?? 10;
  }

  /** The world's own coins, as set up in Campaign Currency. */
  static get denominations() {
    return DaggerheartAdapter.currency.currency.sorted.map(d => ({
      key: d.id,
      label: game.i18n.localize(d.abbreviation || d.label),
      name: game.i18n.localize(d.label),
      value: d.factor
    }));
  }

  static presetPrice(handfuls) {
    return handfuls * DaggerheartAdapter.handful;
  }

  static wealth(actor) {
    return actor.system.gold.coins;
  }

  static setWealth(actor, value) {
    return actor.update({ "system.gold.coins": value });
  }
}
