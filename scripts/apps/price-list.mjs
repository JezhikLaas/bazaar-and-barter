import { TEMPLATE_ROOT } from "../constants.mjs";
import { PriceList } from "../logic/price-list.mjs";
import { system } from "../integration/system.mjs";
import { MoneyField } from "./money-field.mjs";
import { ModuleSettings } from "../settings.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

// noinspection JSUnusedGlobalSymbols -- Foundry reads the static fields and calls the underscore methods.
/** The world price list (GM). Drop items to add them. */
export class PriceListApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "bazaar-prices",
    classes: ["domla", "bazaar", "bazaar-prices"],
    tag: "form",
    window: { title: "BAZAAR.Prices.title", icon: "fa-solid fa-coins", resizable: true },
    position: { width: 640, height: 600 },
    form: { handler: PriceListApp.#save, submitOnChange: true, closeOnSubmit: false },
    actions: { remove: PriceListApp.#remove }
  };

  static PARTS = {
    search: { template: `${TEMPLATE_ROOT}/price-list-search.hbs` },
    body: { template: `${TEMPLATE_ROOT}/price-list.hbs`, templates: [MoneyField.TEMPLATE], scrollable: [""] }
  };

  /** The entries in the order shown, so form indices stay valid. */
  #rows = [];
  /** The save that is running, if any. */
  #saving = null;

  /** The search field is drawn once, so saving a price never interrupts typing. */
  _configureRenderOptions(options) {
    super._configureRenderOptions(options);
    if (!options.isFirstRender) options.parts = options.parts.filter(part => part === "body");
  }

  async _prepareContext() {
    this.#rows = ModuleSettings.priceList.sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name));
    return {
      rows: this.#rows.map((e, index) => ({
        ...e, index, typeLabel: `TYPES.Item.${e.type}`, priceText: system.formatMoney(e.price),
        priceField: MoneyField.context({ id: `bazaar-prices-${index}`, name: `price.${index}`, label: e.name, value: e.price })
      }))
    };
  }

  _onRender(context, options) {
    super._onRender(context, options);
    if (options.isFirstRender) {
      this.#listenSearch();
      // A click must not end the typing before it has arrived: saving would redraw the button under the mouse.
      this.element.addEventListener("mousedown", event => {
        if (event.target.closest(".bazaar-body button[data-action]")) event.preventDefault();
      });
    }
    this.#filter();
    MoneyField.bind(this.element);
    const zone = this.element.querySelector("[data-drop]");
    zone.addEventListener("dragover", event => event.preventDefault());
    zone.addEventListener("drop", async event => {
      event.preventDefault();
      const data = foundry.applications.ux.TextEditor.implementation.getDragEventData(event);
      const item = data?.type === "Item" && data.uuid ? await fromUuid(data.uuid) : null;
      if (!item) return;
      await this.#commit();
      const ware = { uuid: item.uuid, name: item.name, type: item.type };
      const list = ModuleSettings.priceList;
      if (PriceList.price(list, ware) !== null) return;
      await ModuleSettings.setPriceList(PriceList.set(list, ware, system.itemPrice(item) ?? system.handful));
      // The new entry must not be hidden by a search for something else.
      const label = game.i18n.localize(`TYPES.Item.${ware.type}`);
      if (!PriceList.matches(`${ware.name} ${label}`, this.#search.value)) this.#search.value = "";
      this.render();
    });
  }

  /** Save what is being typed, while the fields still match what is stored. */
  async #commit() {
    const active = document.activeElement;
    if (this.element.contains(active)) active.blur();
    await this.#saving?.catch(() => {});
  }

  get #search() {
    return this.element.querySelector("[data-search]");
  }

  #listenSearch() {
    const search = this.#search;
    search.addEventListener("input", () => {
      this.#filter();
      this.element.querySelector(".bazaar-body").scrollTop = 0;
    });
    // The field is not part of the form: neither leaving it nor Enter may save the list.
    search.addEventListener("change", event => event.stopPropagation());
    search.addEventListener("keydown", event => {
      if (event.key === "Enter") event.preventDefault();
      if (event.key !== "Escape" || !search.value) return;
      // The first Escape clears the search, the next one closes the window as usual.
      event.preventDefault();
      event.stopPropagation();
      search.value = "";
      this.#filter();
    });
  }

  /** Hide the rows that do not match. All rows stay in the form, so their indices stay valid. */
  #filter() {
    const query = this.#search.value;
    const rows = [...this.element.querySelectorAll("[data-row]")];
    for (const row of rows) row.hidden = !PriceList.matches(row.dataset.row, query);
    const shown = rows.filter(row => !row.hidden).length;
    this.element.querySelector("[data-no-match]").hidden = !rows.length || shown > 0;
    this.element.querySelector("[data-count]").textContent = game.i18n.format("BAZAAR.Prices.count", { shown, total: rows.length });
  }

  static #save(event, form, formData) {
    return (this.#saving = PriceListApp.#write.call(this, formData));
  }

  static async #write(formData) {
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
    await this.#commit();
    await ModuleSettings.setPriceList(PriceList.set(ModuleSettings.priceList, row, null));
    this.render();
  }
}
