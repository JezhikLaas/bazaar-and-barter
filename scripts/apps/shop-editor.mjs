import { LEVELS, TEMPLATE_ROOT } from "../constants.mjs";
import { ShopModel } from "../logic/shop-model.mjs";
import { ShopLibrary } from "../shop/library.mjs";
import { Hours } from "../logic/hours.mjs";
import { Restock } from "../logic/restock.mjs";
import { ShopClock } from "../shop/shop-clock.mjs";
import { Regions } from "../logic/regions.mjs";
import { PriceList } from "../logic/price-list.mjs";
import { Person } from "../logic/person.mjs";
import { CampaignBuilderBridge } from "../integration/campaign-builder-bridge.mjs";
import { system } from "../integration/system.mjs";
import { MoneyField } from "./money-field.mjs";
import { TrackerBridge } from "../integration/tracker-bridge.mjs";
import { ShopStore } from "../shop/shop-store.mjs";
import { TradeService } from "../trade/trade-service.mjs";
import { ModuleSettings } from "../settings.mjs";

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;

/** Pages of the dialog; the staff page holds two groups, owner and staff. */
const PAGES = [
  { key: "identity", icon: "fa-store" },
  { key: "hours", icon: "fa-clock" },
  { key: "staff", icon: "fa-users" },
  { key: "till", icon: "fa-coins" },
  { key: "stock", icon: "fa-boxes-stacked" },
  { key: "attitude", icon: "fa-handshake" }
];

// noinspection JSUnusedGlobalSymbols -- Foundry reads the static fields and calls the underscore methods.
/** Edit one shop. Every change is saved at once, like on a Foundry sheet. */
export class ShopEditor extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    classes: ["domla", "bazaar", "bazaar-editor"],
    tag: "form",
    window: { icon: "fa-solid fa-pen", resizable: true },
    position: { width: 720, height: 800 },
    form: { handler: ShopEditor.#save, submitOnChange: true, closeOnSubmit: false },
    actions: {
      showPage: ShopEditor.#onShowPage,
      addStaff: ShopEditor.#addStaff,
      removeStaff: ShopEditor.#removeStaff,
      removeWare: ShopEditor.#removeWare,
      restock: ShopEditor.#restock,
      saveTemplate: ShopEditor.#saveTemplate
    }
  };

  static PARTS = {
    nav: { template: `${TEMPLATE_ROOT}/shop-editor-nav.hbs` },
    body: {
      template: `${TEMPLATE_ROOT}/shop-editor.hbs`,
      templates: [`${TEMPLATE_ROOT}/person.hbs`, MoneyField.TEMPLATE],
      scrollable: [""]
    },
    footer: { template: `${TEMPLATE_ROOT}/shop-editor-footer.hbs` }
  };

  /** Key of the open page, see PAGES. */
  page = "identity";
  /** The save that is running, if any. */
  #saving = null;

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

  /**
   * Navigation and footer never change, so only the first render draws them. Otherwise leaving an edited
   * field by clicking a page button would save, redraw the button under the mouse and lose the click.
   */
  _configureRenderOptions(options) {
    super._configureRenderOptions(options);
    if (!options.isFirstRender) options.parts = options.parts.filter(part => part === "body");
  }

  async _prepareContext() {
    const shop = ShopStore.get(this.shopId);
    const list = ModuleSettings.priceList;
    const npcs = await TrackerBridge.npcs();
    const hasBuilder = CampaignBuilderBridge.available;
    const builderNpcs = await CampaignBuilderBridge.npcs();
    const person = async (data, prefix) => {
      const live = await CampaignBuilderBridge.read(data.ref);
      const choices = builderNpcs.map(n => ({ ...n, selected: n.uuid === data.ref }));
      // A link that cannot be listed right now stays selected, so saving does not drop it.
      if (data.ref && !choices.some(c => c.selected)) {
        choices.unshift({ uuid: data.ref, label: data.refName || data.ref, selected: true });
      }
      const fallback = Person.shown({ ...data, name: "", img: "" }, live);
      return {
        ...data, prefix, choices,
        linkable: hasBuilder || !!data.ref,
        missing: !!data.ref && !live,
        namePlaceholder: fallback.name,
        preview: data.img || fallback.img
      };
    };
    const auto = game.i18n.localize("BAZAAR.Editor.automatic");
    return {
      shop,
      money: Object.fromEntries(["cash", "cashBase"].map(key => [key, MoneyField.context({
        id: `${this.id}-${key}`, name: key, label: game.i18n.localize(`BAZAAR.Editor.${key}`),
        value: shop[key], unlimited: "∞"
      })])),
      owner: await person(shop.owner, "owner"),
      staff: await Promise.all(shop.staff.map((p, i) => person(p, `staff.${i}`))),
      ownerLinked: !!shop.owner.ref,
      pages: PAGES.map(p => ({ ...p, label: `BAZAAR.Editor.page.${p.key}`, active: p.key === this.page })),
      hide: Object.fromEntries(PAGES.map(p => [p.key, p.key !== this.page])),
      rootId: this.id,
      listId: `${this.id}-regions`,
      regions: Regions.names(ShopStore.list().map(s => s.shop)),
      types: system.itemTypes.map(key => ({ key, label: `TYPES.Item.${key}`, checked: shop.types[key] })),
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
          priceField: MoneyField.context({
            id: `${this.id}-price-${entry.id}`, name: `stock.${index}.price`,
            label: `${game.i18n.localize("BAZAAR.Editor.price")} ${entry.name}`,
            value: entry.price, placeholder: listed ?? entry.itemPrice
          }),
          wrongType: !ShopModel.trades(shop, entry.type),
          levelChoices: TradeService.levelChoices(entry.minLevel, game.i18n.localize("BAZAAR.Editor.everyone"))
        };
      })
    };
  }

  _onRender(context, options) {
    super._onRender(context, options);
    // The page may have changed while this render was still gathering its data.
    this.#syncPage();
    MoneyField.bind(this.element);
    const zone = this.element.querySelector("[data-drop]");
    zone.addEventListener("dragover", event => event.preventDefault());
    zone.addEventListener("drop", event => this.#onDrop(event));
    // Wares dragged over the stock button open that page, so they can be dropped there.
    if (options.isFirstRender) {
      // A click must not end the typing before it has arrived: saving would redraw the button under the mouse.
      this.element.addEventListener("mousedown", event => {
        if (event.target.closest(".bazaar-body button[data-action]")) event.preventDefault();
      });
      this.element.querySelector('[data-page="stock"]').addEventListener("dragenter", () => this.#showPage("stock"));
    }
  }

  /** Save what is being typed, while the fields still match what is stored. */
  async #commit() {
    const active = document.activeElement;
    if (this.element.contains(active)) active.blur();
    await this.#saving?.catch(() => {});
  }

  /** All pages stay in the form; switching only changes which one is visible, so no input is lost. */
  #showPage(page) {
    if (page === this.page) return;
    this.page = page;
    this.#syncPage();
    this.element.querySelector(".bazaar-body").scrollTop = 0;
  }

  #syncPage() {
    for (const button of this.element.querySelectorAll("[data-page]")) {
      button.classList.toggle("active", button.dataset.page === this.page);
    }
    for (const panel of this.element.querySelectorAll("[data-panel]")) panel.hidden = panel.dataset.panel !== this.page;
  }

  static #onShowPage(event, target) {
    this.#showPage(target.dataset.page);
  }

  async #onDrop(event) {
    event.preventDefault();
    const data = foundry.applications.ux.TextEditor.implementation.getDragEventData(event);
    if (!["Item", "Folder"].includes(data?.type) || !data.uuid) return;
    await this.#commit();
    const added = await ShopStore.addByUuid(this.shopId, data.uuid);
    if (!added) ui.notifications.warn("BAZAAR.Editor.nothingAdded", { localize: true });
    this.render();
  }

  static #save(event, form, formData) {
    return (this.#saving = ShopEditor.#write.call(this, formData));
  }

  static async #write(formData) {
    // Read the linked entries before queueing the write: the change function must stay synchronous.
    const draft = ShopModel.applyForm(ShopStore.get(this.shopId), formData.object);
    const refs = [draft.owner, ...draft.staff].map(p => p.ref).filter(Boolean);
    const live = new Map(await Promise.all(refs.map(async ref => [ref, await CampaignBuilderBridge.read(ref)])));
    await ShopStore.update(this.shopId, before => {
      const shop = ShopModel.applyForm(before, formData.object);
      const relink = (old, next) => Person.relink(old, next, live.get(next.ref) ?? null);
      relink(before.owner, shop.owner);
      for (const person of shop.staff) relink(before.staff.find(p => p.id === person.id), person);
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
    await this.#commit();
    const name = await DialogV2.prompt({
      classes: ["domla"],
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
    await this.#commit();
    await ShopStore.update(this.shopId, shop => {
      Restock.apply(shop);
      shop.lastRestock = game.time.worldTime;
      return shop;
    });
    this.render();
  }

  static async #addStaff() {
    await this.#commit();
    await ShopStore.update(this.shopId, shop => {
      shop.staff.push({ id: foundry.utils.randomID(), name: "", description: "", img: "", ref: "", refName: "", refImg: "" });
      return shop;
    });
    this.render();
  }

  static async #removeStaff(event, target) {
    await this.#commit();
    await ShopStore.update(this.shopId, shop => {
      shop.staff = shop.staff.filter(p => p.id !== target.dataset.id);
      return shop;
    });
    this.render();
  }

  static async #removeWare(event, target) {
    await this.#commit();
    await ShopStore.update(this.shopId, shop => {
      shop.stock = shop.stock.filter(e => e.id !== target.dataset.id);
      return shop;
    });
    this.render();
  }
}
