import { TEMPLATE_ROOT } from "../constants.mjs";
import { PriceList } from "../logic/price-list.mjs";
import { DaggerheartAdapter as system } from "../integration/daggerheart-adapter.mjs";
import { ModuleSettings } from "../settings.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/** The world price list (GM). Drop items to add them. */
export class PriceListApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "bazaar-prices",
    classes: ["domla", "bazaar"],
    tag: "form",
    window: { title: "BAZAAR.Prices.title", icon: "fa-solid fa-coins", resizable: true },
    position: { width: 560, height: 600 },
    form: { handler: PriceListApp.#save, submitOnChange: true, closeOnSubmit: false },
    actions: { remove: PriceListApp.#remove }
  };

  static PARTS = { body: { template: `${TEMPLATE_ROOT}/price-list.hbs`, scrollable: [""] } };

  /** The entries in the order shown, so form indices stay valid. */
  #rows = [];

  async _prepareContext() {
    this.#rows = ModuleSettings.priceList.sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name));
    return {
      rows: this.#rows.map((e, index) => ({
        ...e, index, typeLabel: `TYPES.Item.${e.type}`, priceText: system.formatMoney(e.price)
      }))
    };
  }

  _onRender(context, options) {
    super._onRender(context, options);
    const zone = this.element.querySelector("[data-drop]");
    zone.addEventListener("dragover", event => event.preventDefault());
    zone.addEventListener("drop", async event => {
      event.preventDefault();
      const data = foundry.applications.ux.TextEditor.implementation.getDragEventData(event);
      const item = data?.type === "Item" && data.uuid ? await fromUuid(data.uuid) : null;
      if (!item) return;
      const ware = { uuid: item.uuid, name: item.name, type: item.type };
      const list = ModuleSettings.priceList;
      if (PriceList.price(list, ware) !== null) return;
      await ModuleSettings.setPriceList(PriceList.set(list, ware, system.handful));
      this.render();
    });
  }

  static async #save(event, form, formData) {
    let list = ModuleSettings.priceList;
    for (const [key, value] of Object.entries(formData.object)) {
      const row = this.#rows[Number(key.split(".")[1])];
      // An emptied or invalid field keeps the old price; removing has its own button.
      if (row && Number.isInteger(value) && value > 0) list = PriceList.set(list, row, value);
    }
    await ModuleSettings.setPriceList(list);
    this.render();
  }

  static async #remove(event, target) {
    const row = this.#rows[Number(target.dataset.index)];
    await ModuleSettings.setPriceList(PriceList.set(ModuleSettings.priceList, row, null));
    this.render();
  }
}
