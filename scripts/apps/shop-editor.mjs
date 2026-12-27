import { LEVELS, TEMPLATE_ROOT } from "../constants.mjs";
import { ITEM_TYPES, ShopModel } from "../logic/shop-model.mjs";
import { ShopLibrary } from "../shop/library.mjs";
import { Hours } from "../logic/hours.mjs";
import { Restock } from "../logic/restock.mjs";
import { ShopClock } from "../shop/shop-clock.mjs";
import { Regions } from "../logic/regions.mjs";
import { PriceList } from "../logic/price-list.mjs";
import { DaggerheartAdapter as system } from "../integration/daggerheart-adapter.mjs";
import { TrackerBridge } from "../integration/tracker-bridge.mjs";
import { ShopStore } from "../shop/shop-store.mjs";
import { TradeService } from "../trade/trade-service.mjs";
import { ModuleSettings } from "../settings.mjs";

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;

/** Edit one shop. Every change is saved at once, like on a Foundry sheet. */
export class ShopEditor extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    classes: ["bazaar"],
    tag: "form",
    window: { icon: "fa-solid fa-pen", resizable: true },
    position: { width: 720, height: 800 },
    form: { handler: ShopEditor.#save, submitOnChange: true, closeOnSubmit: false },
    actions: {
      addStaff: ShopEditor.#addStaff,
      removeStaff: ShopEditor.#removeStaff,
      removeWare: ShopEditor.#removeWare,
      restock: ShopEditor.#restock,
      saveTemplate: ShopEditor.#saveTemplate
    }
  };

  static PARTS = { body: { template: `${TEMPLATE_ROOT}/shop-editor.hbs`, scrollable: [""] } };

  constructor(shopId, options = {}) {
    super({ ...options, id: `bazaar-editor-${shopId}` });
    this.shopId = shopId;
  }

  static open(shopId) {
    const app = foundry.applications.instances.get(`bazaar-editor-${shopId}`) ?? new ShopEditor(shopId);
    return app.render({ force: true });
  }

  get title() {
    return ShopStore.get(this.shopId)?.name ?? "";
  }

  async _prepareContext() {
    const shop = ShopStore.get(this.shopId);
    const list = ModuleSettings.priceList;
    const npcs = await TrackerBridge.npcs();
    const auto = game.i18n.localize("BAZAAR.Editor.automatic");
    return {
      shop,
      listId: `${this.id}-regions`,
      regions: Regions.names(ShopStore.list().map(s => s.shop)),
      types: ITEM_TYPES.map(key => ({ key, label: `TYPES.Item.${key}`, checked: shop.types[key] })),
      hasTrackers: TrackerBridge.available,
      npcs: npcs.map(n => ({ ...n, selected: n.key === shop.npcKey })),
      groupChoices: TradeService.levelChoices(shop.attitude.group, auto),
      characters: system.playerCharacters().map(actor => ({
        id: actor.id, name: actor.name, choices: TradeService.levelChoices(shop.attitude.personal[actor.id], auto)
      })),
      levels: LEVELS.map(key => ({ key, label: `BAZAAR.Level.${key}`, ...shop.levels[key] })),
      stock: shop.stock.map((entry, index) => {
        const base = PriceList.stockBase(list, entry);
        const listed = PriceList.price(list, entry);
        return {
          ...entry, index,
          baseText: base === null ? game.i18n.localize("BAZAAR.noPrice") : system.formatMoney(base),
          placeholder: listed ?? "",
          wrongType: !ShopModel.trades(shop, entry.type),
          levelChoices: TradeService.levelChoices(entry.minLevel, game.i18n.localize("BAZAAR.Editor.everyone"))
        };
      })
    };
  }

  _onRender(context, options) {
    super._onRender(context, options);
    const zone = this.element.querySelector("[data-drop]");
    zone.addEventListener("dragover", event => event.preventDefault());
    zone.addEventListener("drop", event => this.#onDrop(event));
  }

  async #onDrop(event) {
    event.preventDefault();
    const data = foundry.applications.ux.TextEditor.implementation.getDragEventData(event);
    if (!["Item", "Folder"].includes(data?.type) || !data.uuid) return;
    const added = await ShopStore.addByUuid(this.shopId, data.uuid);
    if (!added) ui.notifications.warn("BAZAAR.Editor.nothingAdded", { localize: true });
    this.render();
  }

  static async #save(event, form, formData) {
    await ShopStore.update(this.shopId, before => {
      const shop = ShopModel.applyForm(before, formData.object);
      // New opening hours apply at once; later the clock only acts at opening and closing time.
      if (Hours.isAuto(shop.hours) && JSON.stringify(shop.hours) !== JSON.stringify(before.hours)) {
        shop.open = ShopClock.isOpenNow(shop.hours);
      }
      // A newly set till starts full; an emptied field means unlimited again.
      if (shop.cashBase !== before.cashBase && shop.cash === before.cash) shop.cash = shop.cashBase;
      if (shop.restockDays !== before.restockDays) shop.lastRestock = game.time.worldTime;
      return shop;
    });
    this.render({ window: { title: this.title } });
  }

  static async #saveTemplate() {
    const name = await DialogV2.prompt({
      window: { title: "BAZAAR.Library.saveTemplate" },
      content: `<p>${game.i18n.localize("BAZAAR.Library.templateHint")}</p>`
        + `<input type="text" name="name" value="${foundry.utils.escapeHTML(ShopStore.get(this.shopId).name)}" autofocus>`,
      ok: { callback: (event, button) => button.form.elements.name.value.trim() },
      rejectClose: false
    });
    if (!name) return;
    await ShopLibrary.saveTemplate(this.shopId, name);
    ui.notifications.info("BAZAAR.Library.saved", { localize: true });
    for (const app of foundry.applications.instances.values()) if (app.id === "bazaar-manager") app.render();
  }

  static async #restock() {
    await ShopStore.update(this.shopId, shop => {
      Restock.apply(shop);
      shop.lastRestock = game.time.worldTime;
      return shop;
    });
    this.render();
  }

  static async #addStaff() {
    await ShopStore.update(this.shopId, shop => {
      shop.staff.push({ id: foundry.utils.randomID(), name: "", description: "", img: "" });
      return shop;
    });
    this.render();
  }

  static async #removeStaff(event, target) {
    await ShopStore.update(this.shopId, shop => {
      shop.staff = shop.staff.filter(p => p.id !== target.dataset.id);
      return shop;
    });
    this.render();
  }

  static async #removeWare(event, target) {
    await ShopStore.update(this.shopId, shop => {
      shop.stock = shop.stock.filter(e => e.id !== target.dataset.id);
      return shop;
    });
    this.render();
  }
}
