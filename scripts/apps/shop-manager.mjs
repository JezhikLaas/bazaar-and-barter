import { TEMPLATE_ROOT } from "../constants.mjs";
import { Regions } from "../logic/regions.mjs";
import { DaggerheartAdapter as system } from "../integration/daggerheart-adapter.mjs";
import { ModuleSettings } from "../settings.mjs";
import { ShopStore } from "../shop/shop-store.mjs";
import { ShopLibrary } from "../shop/library.mjs";
import { TradeService } from "../trade/trade-service.mjs";
import { Net } from "../trade/net.mjs";
import { RequestStore } from "../trade/request-store.mjs";
import { ShopEditor } from "./shop-editor.mjs";
import { PlayerShop } from "./player-shop.mjs";
import { Ledger } from "./ledger.mjs";
import { PriceListApp } from "./price-list.mjs";
import { ItemLocks } from "./item-locks.mjs";

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;

/** GM overview: all shops and the waiting trade requests. */
export class ShopManager extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "bazaar-manager",
    classes: ["bazaar"],
    window: { title: "BAZAAR.Manager.title", icon: "fa-solid fa-store", resizable: true },
    position: { width: 560, height: 560 },
    actions: {
      create: ShopManager.#create,
      preset: ShopManager.#preset,
      removeTemplate: ShopManager.#removeTemplate,
      exportShop: (event, target) => ShopLibrary.export(target.dataset.id),
      exportAll: () => ShopLibrary.export(),
      importFile: ShopManager.#import,
      edit: ShopManager.#edit,
      region: ShopManager.#region,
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

  static PARTS = { body: { template: `${TEMPLATE_ROOT}/shop-manager.hbs`, scrollable: [""] } };

  static open() {
    return (foundry.applications.instances.get("bazaar-manager") ?? new ShopManager()).render({ force: true });
  }

  static #party() {
    return system.characters().filter(a => a.hasPlayerOwner).sort((a, b) => a.name.localeCompare(b.name));
  }

  async _prepareContext() {
    const shops = ShopStore.list().map(({ id, shop }) => ({ id, ...shop }));
    const regions = Regions.names(shops);
    const hidden = ModuleSettings.hiddenRegions;
    const party = ShopManager.#party().map(actor => {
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
      groups: Regions.group(shops, hidden),
      regions,
      sources: ShopLibrary.choices(),
      hasTemplates: ShopLibrary.templates.length > 0,
      party: regions.length ? party : [],
      pending: RequestStore.open().map(r => ({
        ...r,
        kindLabel: `BAZAAR.Ledger.${r.kind}`,
        text: TradeService.amountText(r.net),
        listText: TradeService.amountText(r.listNet),
        // Positive input; the direction stays that of the offer.
        amount: Math.abs(r.net),
        direction: r.net < 0 ? "BAZAAR.Manager.shopPays" : "BAZAAR.Manager.customerPays",
        waiting: r.counter !== null,
        counterText: r.counter === null ? "" : TradeService.amountText(r.counter)
      }))
    };
  }

  _onRender(context, options) {
    super._onRender(context, options);
    for (const select of this.element.querySelectorAll("select[data-place]")) {
      select.addEventListener("change", event => this.#move(event.currentTarget));
    }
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
    for (const actor of ShopManager.#party()) await TradeService.setPlace(actor, region);
    TradeService.emit("shopChanged");
    this.render();
  }

  static async #create() {
    const id = await ShopStore.create({ name: game.i18n.localize("BAZAAR.Manager.newShop") });
    this.render();
    ShopEditor.open(id);
  }

  static async #preset(event, target) {
    target.disabled = true;
    const id = await ShopLibrary.create(this.element.querySelector("select[data-preset]").value);
    this.render();
    if (id) ShopEditor.open(id);
  }

  static async #removeTemplate() {
    const [source, id] = this.element.querySelector("select[data-preset]").value.split(":");
    const template = source === "own" && ShopLibrary.templates.find(t => t.id === id);
    if (!template) return void ui.notifications.info("BAZAAR.Library.chooseOwn", { localize: true });
    const ok = await DialogV2.confirm({
      window: { title: "BAZAAR.Library.removeTemplate" },
      content: `<p>${game.i18n.format("BAZAAR.Library.removeConfirm", { name: foundry.utils.escapeHTML(template.name) })}</p>`
    });
    if (!ok) return;
    await ShopLibrary.removeTemplate(id);
    this.render();
  }

  static async #import() {
    const file = await DialogV2.prompt({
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
