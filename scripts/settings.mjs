import { LEDGER_LIMIT, MODULE_ID, SETTINGS } from "./constants.mjs";

/** World settings. Only GMs can write them. */
export class ModuleSettings {
  static register() {
    const hidden = (key, initial) => game.settings.register(MODULE_ID, key, {
      scope: "world", config: false, type: Array, default: initial
    });
    hidden(SETTINGS.PRICE_LIST, []);
    hidden(SETTINGS.LEDGER, []);
    hidden(SETTINGS.LOCKED_ITEMS, []);
    hidden(SETTINGS.HIDDEN_REGIONS, []);
    hidden(SETTINGS.TEMPLATES, []);
    game.settings.register(MODULE_ID, SETTINGS.REQUESTS, { scope: "world", config: false, type: Object, default: {} });
    if (game.system.id === "CoC7") {
      game.settings.register(MODULE_ID, SETTINGS.COC_ERA, {
        scope: "world", config: true, type: String, default: "standard",
        choices: { standard: "BAZAAR.CoC.Era.standard", modern: "BAZAAR.CoC.Era.modern" },
        name: "BAZAAR.Settings.cocEra.name", hint: "BAZAAR.Settings.cocEra.hint"
      });
    }
    const bars = (key, initial) => game.settings.register(MODULE_ID, key, {
      scope: "world", config: true, type: String, default: initial,
      name: `BAZAAR.Settings.${key}.name`, hint: `BAZAAR.Settings.${key}.hint`
    });
    bars(SETTINGS.POSITIVE_BARS, "Sympathie, Sympathy");
    bars(SETTINGS.NEGATIVE_BARS, "Antipathie, Antipathy");
  }

  static get(key) {
    return game.settings.get(MODULE_ID, key);
  }

  static get priceList() {
    return foundry.utils.deepClone(ModuleSettings.get(SETTINGS.PRICE_LIST));
  }

  static setPriceList(list) {
    return game.settings.set(MODULE_ID, SETTINGS.PRICE_LIST, list);
  }

  static get ledger() {
    return ModuleSettings.get(SETTINGS.LEDGER);
  }

  static addLedgerEntry(entry) {
    const ledger = [...ModuleSettings.ledger, entry].slice(-LEDGER_LIMIT);
    return game.settings.set(MODULE_ID, SETTINGS.LEDGER, ledger);
  }

  static markUndone(id) {
    const ledger = ModuleSettings.ledger.map(e => (e.id === id ? { ...e, undone: true } : e));
    return game.settings.set(MODULE_ID, SETTINGS.LEDGER, ledger);
  }

  static get hiddenRegions() {
    return ModuleSettings.get(SETTINGS.HIDDEN_REGIONS);
  }

  static setRegionHidden(region, hide) {
    const rest = ModuleSettings.hiddenRegions.filter(r => r !== region);
    return game.settings.set(MODULE_ID, SETTINGS.HIDDEN_REGIONS, hide ? [...rest, region] : rest);
  }

  static isLocked(itemUuid) {
    return ModuleSettings.get(SETTINGS.LOCKED_ITEMS).includes(itemUuid);
  }

  static setLocked(itemUuid, locked) {
    const rest = ModuleSettings.get(SETTINGS.LOCKED_ITEMS).filter(u => u !== itemUuid);
    return game.settings.set(MODULE_ID, SETTINGS.LOCKED_ITEMS, locked ? [...rest, itemUuid] : rest);
  }
}
