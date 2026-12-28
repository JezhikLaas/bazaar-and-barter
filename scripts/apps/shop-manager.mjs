import { TEMPLATE_ROOT } from "../constants.mjs";
import { Regions } from "../logic/regions.mjs";
import { system } from "../integration/system.mjs";
import { MoneyField } from "./money-field.mjs";
import { TavernBridge } from "../integration/tavern-bridge.mjs";
import { ModuleSettings } from "../settings.mjs";
import { ShopStore } from "../shop/shop-store.mjs";
import { ShopLibrary } from "../shop/library.mjs";
import { QuickShop } from "../shop/quick-shop.mjs";
import { TradeService } from "../trade/trade-service.mjs";
import { Net } from "../trade/net.mjs";
import { RequestStore } from "../trade/request-store.mjs";
import { ShopEditor } from "./shop-editor.mjs";
import { PlayerShop } from "./player-shop.mjs";
import { Ledger } from "./ledger.mjs";
import { PriceListApp } from "./price-list.mjs";
import { ItemLocks } from "./item-locks.mjs";

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;

/** Pages of the dialog; waiting requests stay above them on every page. */
const PAGES = [
  { key: "shops", icon: "fa-store" },
  { key: "characters", icon: "fa-people-group" },
  { key: "tools", icon: "fa-toolbox" }
];

// noinspection JSUnusedGlobalSymbols -- Foundry reads the static fields and calls the underscore methods.
/** GM overview: all shops and the waiting trade requests. */
export class ShopManager extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "bazaar-manager",
    classes: ["domla", "bazaar"],
    window: { title: "BAZAAR.Manager.title", icon: "fa-solid fa-store", resizable: true },
    position: { width: 780, height: 760 },
    actions: {
      create: ShopManager.#create,
      preset: ShopManager.#preset,
      quick: ShopManager.#quick,
      removeTemplate: ShopManager.#removeTemplate,
      exportShop: (event, target) => ShopLibrary.export(target.dataset.id),
      exportAll: () => ShopLibrary.export(),
      importFile: ShopManager.#import,
      edit: ShopManager.#edit,
      region: ShopManager.#region,
      showPage: ShopManager.#showPage,
      showRegion: ShopManager.#showRegion,
      gather: ShopManager.#gather,
      toggle: ShopManager.#toggle,
      show: ShopManager.#show,
      preview: ShopManager.#preview,
      remove: ShopManager.#remove,
      approve: ShopManager.#approve,
      reject: (event, target) => TradeService.reject(target.dataset.id),
      ledger: () => new Ledger().render({ force: true }),
      prices: () => new PriceListApp().render({ force: true }),
      locks: () => new ItemLocks().render({ force: true })
    }
  };

  static PARTS = { body: { template: `${TEMPLATE_ROOT}/shop-manager.hbs`, templates: [MoneyField.TEMPLATE], scrollable: [""] } };

  /** Key of the open page, see PAGES. */
  page = "shops";

  /** Region of the open tab; "" is the tab for shops without a region. */
  activeRegion = null;

  /** Id of the shop just made up, to mark it in the list. */
  #fresh = null;

  static open() {
    return (foundry.applications.instances.get("bazaar-manager") ?? new ShopManager()).render({ force: true });
  }

  async _prepareContext() {
    const shops = ShopStore.list().map(({ id, shop }) => ({ id, ...shop }));
    // Characters can also be placed where only Hearth & Host has a house.
    const regions = [...new Set([...Regions.names(shops), ...TavernBridge.regionNames()])].sort((a, b) => a.localeCompare(b));
    const hidden = ModuleSettings.hiddenRegions;
    const groups = Regions.group(shops, hidden);
    const active = Regions.active(groups, this.activeRegion);
    this.activeRegion = active?.region ?? null;
    const party = system.playerCharacters().map(actor => {
      const place = TradeService.place(actor);
      // Keep a place that no shop uses any more, so the GM can see and change it.
      const names = place && !regions.includes(place) ? [...regions, place] : regions;
      return {
        id: actor.id,
        name: actor.name,
        warning: hidden.includes(place),
        options: names.map(value => ({ value, selected: value === place }))
      };
    });
    return {
      pages: PAGES.map(p => ({ ...p, label: `BAZAAR.Manager.page.${p.key}`, active: p.key === this.page })),
      onShops: this.page === "shops",
      onCharacters: this.page === "characters",
      onTools: this.page === "tools",
      tabs: groups.map(g => ({ region: g.region, hidden: g.hidden, active: g === active })),
      active: active && { ...active, shops: active.shops.map(s => ({ ...s, fresh: s.id === this.#fresh })) },
      quick: QuickShop.choices(),
      regions,
      readyMade: ShopLibrary.readyMade(),
      types: ShopLibrary.types(),
      party: regions.length ? party : [],
      pending: RequestStore.open().map(r => ({
        ...r,
        kindLabel: `BAZAAR.Ledger.${r.kind}`,
        text: TradeService.amountText(r.net),
        listText: TradeService.amountText(r.listNet),
        // Positive input; the direction stays that of the offer.
        counterField: MoneyField.context({
          id: `bazaar-counter-${r.id}`, counter: r.id, value: Math.abs(r.net),
          label: game.i18n.localize("BAZAAR.Manager.offer")
        }),
        direction: r.net < 0 ? "BAZAAR.Manager.shopPays" : "BAZAAR.Manager.customerPays",
        waiting: r.counter !== null,
        counterText: r.counter === null ? "" : TradeService.amountText(r.counter)
      }))
    };
  }

  _onRender(context, options) {
    super._onRender(context, options);
    MoneyField.bind(this.element);
    for (const select of this.element.querySelectorAll("select[data-place]")) {
      select.addEventListener("change", event => this.#move(event.currentTarget));
    }
    const source = this.element.querySelector("select[data-type]");
    source?.addEventListener("change", () => this.#showSource(source));
    if (source) this.#showSource(source);
  }

  /** Show only the hint and the delete button that fit the choice in the second list. */
  #showSource(select) {
    const source = select.value.split(":")[0] || "empty";
    for (const el of this.element.querySelectorAll("[data-source]")) el.hidden = el.dataset.source !== source;
  }

  async #move(select) {
    const actor = game.actors.get(select.dataset.place);
    await TradeService.setPlace(actor, select.value);
    TradeService.emit("shopChanged");
    this.render();
  }

  /** Put the whole party into the region chosen next to the button. */
  static async #gather() {
    const region = this.element.querySelector("select[data-gather]").value;
    for (const actor of system.playerCharacters()) await TradeService.setPlace(actor, region);
    TradeService.emit("shopChanged");
    this.render();
  }

  /** New shop from the second list: a shop type, an own template, or an empty shop. */
  static async #create(event, target) {
    target.disabled = true;
    const value = this.element.querySelector("select[data-type]").value;
    this.#opened(value
      ? await ShopLibrary.create(value)
      : await ShopStore.create({ name: game.i18n.localize("BAZAAR.Manager.newShop") }));
  }

  /** Complete shop from the first list. */
  static async #preset(event, target) {
    target.disabled = true;
    this.#opened(await ShopLibrary.create(this.element.querySelector("select[data-preset]").value));
  }

  /** One click: the shop appears in the region that is open, ready to be shown. */
  static async #quick(event, target) {
    target.disabled = true;
    this.#fresh = await QuickShop.create(target.dataset.kind, this.activeRegion ?? "");
    const { name } = ShopStore.get(this.#fresh);
    ui.notifications.info(game.i18n.format("BAZAAR.Quick.created", { name }));
    await this.render();
    this.element.querySelector(".bazaar-fresh")?.scrollIntoView({ block: "nearest" });
  }

  #opened(id) {
    if (!id) return void this.render();
    this.#reveal(id);
    ShopEditor.open(id);
  }

  /** Open the page and tab that list this shop. */
  #reveal(id) {
    this.page = "shops";
    this.activeRegion = ShopStore.get(id).region;
    this.render();
  }

  static #showPage(event, target) {
    this.page = target.dataset.page;
    this.render();
  }

  static #showRegion(event, target) {
    this.activeRegion = target.dataset.region;
    this.render();
  }

  static async #removeTemplate() {
    const [source, id] = this.element.querySelector("select[data-type]").value.split(":");
    const template = source === "own" && ShopLibrary.templates.find(t => t.id === id);
    if (!template) return void ui.notifications.info("BAZAAR.Library.chooseOwn", { localize: true });
    const ok = await DialogV2.confirm({
      classes: ["domla"],
      window: { title: "BAZAAR.Library.removeTemplate" },
      content: `<p>${game.i18n.format("BAZAAR.Library.removeConfirm", { name: foundry.utils.escapeHTML(template.name) })}</p>`
    });
    if (!ok) return;
    await ShopLibrary.removeTemplate(id);
    this.render();
  }

  static async #import() {
    const file = await DialogV2.prompt({
      classes: ["domla"],
      window: { title: "BAZAAR.Library.import" },
      content: `<input type="file" name="file" accept=".json,application/json">`,
      ok: { callback: (event, button) => button.form.elements.file.files[0] },
      rejectClose: false
    });
    if (!file) return;
    const result = await ShopLibrary.import(await file.text());
    if (!result) return void ui.notifications.warn("BAZAAR.Library.badFile", { localize: true });
    ui.notifications.info(game.i18n.format("BAZAAR.Library.imported", result));
    this.render();
  }

  static #edit(event, target) {
    ShopEditor.open(target.dataset.id);
  }

  static async #region(event, target) {
    const region = target.dataset.region;
    await ModuleSettings.setRegionHidden(region, !ModuleSettings.hiddenRegions.includes(region));
    TradeService.emit("shopChanged");
    this.render();
  }

  static async #toggle(event, target) {
    await ShopStore.update(target.dataset.id, shop => ({ ...shop, open: !shop.open }));
    this.render();
  }

  static #show(event, target) {
    Net.show(target.dataset.id);
    ui.notifications.info("BAZAAR.Manager.shown", { localize: true });
  }

  static #preview(event, target) {
    PlayerShop.open(target.dataset.id);
  }

  static async #remove(event, target) {
    const id = target.dataset.id;
    const name = foundry.utils.escapeHTML(ShopStore.get(id).name);
    const ok = await DialogV2.confirm({
      classes: ["domla"],
      window: { title: "BAZAAR.Manager.delete" },
      content: `<p>${game.i18n.format("BAZAAR.Manager.deleteConfirm", { name })}</p>`
    });
    if (!ok) return;
    await ShopStore.delete(id);
    this.render();
  }

  static async #approve(event, target) {
    const id = target.dataset.id;
    const request = RequestStore.get(id);
    const input = this.element.querySelector(`input[data-counter="${id}"]`);
    const value = input?.value === "" ? NaN : input?.valueAsNumber;
    const amount = input && request ? (request.net < 0 ? -value : value) : null;
    target.disabled = true;
    try {
      await TradeService.approve(id, amount);
    } catch (error) {
      ui.notifications.warn(`BAZAAR.Error.${error.code ?? "failed"}`, { localize: true });
      this.render();
    }
  }
}
