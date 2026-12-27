import { TEMPLATE_ROOT } from "../constants.mjs";
import { DaggerheartAdapter as system } from "../integration/daggerheart-adapter.mjs";
import { ModuleSettings } from "../settings.mjs";
import { TradeService } from "../trade/trade-service.mjs";

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;

// noinspection JSUnusedGlobalSymbols -- Foundry reads the static fields and calls the underscore methods.
/** Who traded what, newest first (GM). */
export class Ledger extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "bazaar-ledger",
    classes: ["domla", "bazaar"],
    window: { title: "BAZAAR.Ledger.title", icon: "fa-solid fa-book", resizable: true },
    position: { width: 760, height: 500 },
    actions: { undo: Ledger.#undo }
  };

  static PARTS = { body: { template: `${TEMPLATE_ROOT}/ledger.hbs`, scrollable: [""] } };

  async _prepareContext() {
    return {
      entries: [...ModuleSettings.ledger].reverse().map(e => ({
        ...e,
        date: new Date(e.at).toLocaleString(game.i18n.lang),
        kindLabel: `BAZAAR.Ledger.${e.kind}`,
        priceText: e.kind === "barter" ? TradeService.amountText(e.net) : system.formatMoney(e.price),
        // Entries written before version 0.2 carry no data to undo them.
        canUndo: !!e.id && !e.undone
      }))
    };
  }

  static async #undo(event, target) {
    const entry = ModuleSettings.ledger.find(e => e.id === target.dataset.id);
    if (!entry) return;
    const ok = await DialogV2.confirm({
      classes: ["domla"],
      window: { title: "BAZAAR.Ledger.undo" },
      content: `<p>${game.i18n.format("BAZAAR.Ledger.undoConfirm", {
        actor: foundry.utils.escapeHTML(entry.actorName),
        item: foundry.utils.escapeHTML(entry.itemName),
        price: foundry.utils.escapeHTML(system.formatMoney(entry.price))
      })}</p>`
    });
    if (!ok) return;
    try {
      await TradeService.undo(entry.id);
    } catch (error) {
      ui.notifications.warn(`BAZAAR.Error.${error.code ?? "failed"}`, { localize: true });
    }
    this.render();
  }
}
