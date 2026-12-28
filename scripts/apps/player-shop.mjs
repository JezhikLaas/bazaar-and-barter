import { TEMPLATE_ROOT } from "../constants.mjs";
import { Deal } from "../logic/deal.mjs";
import { Regions } from "../logic/regions.mjs";
import { system } from "../integration/system.mjs";
import { MoneyField } from "./money-field.mjs";
import { ImageZoom } from "./image-zoom.mjs";
import { Net } from "../trade/net.mjs";
import { RequestStore } from "../trade/request-store.mjs";

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;

// noinspection JSUnusedGlobalSymbols -- Foundry reads the static fields and calls the underscore methods.
/** The shop as customers see it. Gets its data from the GM client, or reads the world itself if none is there. */
export class PlayerShop extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "bazaar-shop",
    classes: ["domla", "bazaar", "bazaar-shop"],
    window: { title: "BAZAAR.Shop.title", icon: "fa-solid fa-store", resizable: true },
    position: { width: 780, height: 820 },
    actions: {
      enter: PlayerShop.#enter,
      step: PlayerShop.#step,
      back: PlayerShop.#back,
      mode: PlayerShop.#mode,
      trade: PlayerShop.#trade,
      barter: PlayerShop.#barter,
      answer: PlayerShop.#answer,
      withdraw: PlayerShop.#withdraw
    }
  };

  static PARTS = { body: { template: `${TEMPLATE_ROOT}/player-shop.hbs`, scrollable: [""] } };

  shopId = null;
  actorUuid = null;
  tab = "buy";
  // Whether the customer has walked in; before that only the shop front shows.
  inside = false;
  #view = null;
  // Chosen quantities for barter, by item id and ware id.
  #basket = { give: new Map(), take: new Map() };

  static open(shopId = null, { inside = false } = {}) {
    const app = foundry.applications.instances.get("bazaar-shop") ?? new PlayerShop();
    if (shopId && app.shopId !== shopId) {
      app.shopId = shopId;
      app.#clearBasket();
    }
    if (shopId) app.inside = inside;
    return app.render({ force: true });
  }

  #myCharacters() {
    const own = system.playerCharacters().filter(a => a.isOwner);
    const assigned = game.user.character;
    return assigned ? [assigned, ...own.filter(a => a !== assigned)] : own;
  }

  async _prepareContext() {
    const characters = this.#myCharacters();
    const offline = !game.users.activeGM;
    if (!characters.some(a => a.uuid === this.actorUuid)) this.actorUuid = characters[0]?.uuid ?? null;
    const options = characters.map(a => ({ uuid: a.uuid, name: a.name, selected: a.uuid === this.actorUuid }));
    try {
      if (!this.shopId) {
        const shops = await Net.request("openShops", { actorUuid: this.actorUuid });
        return { offline, groups: Regions.group(shops), characters: options, choose: options.length > 1 };
      }
      this.#view = await Net.request("view", { shopId: this.shopId, actorUuid: this.actorUuid });
    } catch (error) {
      return { error: `BAZAAR.Error.${error.code ?? "failed"}`, canBack: !!this.shopId };
    }
    const view = this.#view;
    // A closed door stays shut for players; an open shop without a picture of its front is entered at once.
    const locked = !view.shop.open && !game.user.isGM;
    if (locked || (!this.inside && view.shop.images.exterior)) {
      return { offline, front: true, locked, closed: !view.shop.open, shop: view.shop };
    }
    const decorate = (rows, buying) => rows.map(row => ({
      ...row,
      buying,
      disabled: !!row.reason,
      reasonText: row.reason ? game.i18n.localize(`BAZAAR.Error.${row.reason}`) : "",
      limited: row.qty !== null
    }));
    return {
      offline,
      view,
      shop: view.shop,
      banner: view.shop.open ? view.shop.images.interior || view.shop.images.exterior : view.shop.images.exterior,
      levelLabel: view.level ? `BAZAAR.Level.${view.level}` : null,
      characters: options,
      buying: this.tab === "buy",
      selling: this.tab === "sell",
      bartering: this.tab === "barter",
      rows: this.tab === "buy" ? decorate(view.stock, true) : decorate(view.sell, false),
      barter: this.tab === "barter" ? this.#barterContext(view) : null
    };
  }

  /** Both sides of a barter with the chosen quantities and the difference. */
  #barterContext(view) {
    const side = (rows, chosen, blocked) => rows.map(row => {
      const reason = blocked(row);
      const max = reason ? 0 : Math.min(row.qty ?? Deal.MAX_QTY, Deal.MAX_QTY);
      const count = Math.min(chosen.get(row.id) ?? 0, max);
      if (count) chosen.set(row.id, count);
      else chosen.delete(row.id);
      return {
        ...row, max, count, disabled: !max, limited: row.qty !== null,
        reasonText: reason ? game.i18n.localize(`BAZAAR.Error.${reason}`) : ""
      };
    });
    const give = side(view.sell, this.#basket.give, row => row.barterReason);
    // Money is checked for the difference, so a ware may be out of reach of the purse alone.
    const take = side(view.stock, this.#basket.take, row => (row.reason === "tooExpensive" ? null : row.reason));
    const net = this.#net(view);
    const empty = !this.#basket.give.size && !this.#basket.take.size;
    return { give, take, empty, netText: empty ? "" : this.#amountText(net) };
  }

  #lines(side) {
    return [...this.#basket[side]].map(([id, qty]) => ({ id, qty }));
  }

  #net(view) {
    const price = (rows, lines) => lines.map(({ id, qty }) => ({ qty, unit: rows.find(r => r.id === id)?.price ?? 0 }));
    return Deal.net(price(view.stock, this.#lines("take")), price(view.sell, this.#lines("give")));
  }

  #amountText(net) {
    const key = net < 0 ? "BAZAAR.Shop.youGet" : "BAZAAR.Shop.youPay";
    return game.i18n.format(key, { price: system.formatMoney(Math.abs(net)) });
  }

  #clearBasket() {
    this.#basket.give.clear();
    this.#basket.take.clear();
  }

  _onRender(context, options) {
    super._onRender(context, options);
    if (options.isFirstRender) ImageZoom.bind(this.element);
    this.element.querySelector("select[data-actor]")?.addEventListener("change", event => {
      this.actorUuid = event.currentTarget.value;
      this.#clearBasket();
      this.render();
    });
    for (const input of this.element.querySelectorAll("input[data-side]")) {
      input.addEventListener("change", event => {
        const { side, id } = event.currentTarget.dataset;
        const qty = Math.floor(Number(event.currentTarget.value));
        if (qty > 0) this.#basket[side].set(id, qty);
        else this.#basket[side].delete(id);
        this.render();
      });
    }
  }

  static #enter(event, target) {
    this.shopId = target.dataset.id;
    this.inside = false;
    this.tab = "buy";
    this.#clearBasket();
    this.render();
  }

  static #step() {
    this.inside = true;
    this.render();
  }

  static #back() {
    this.shopId = null;
    this.render();
  }

  // Not named "tab": ApplicationV2 reserves that action for its own tab handling.
  static #mode(event, target) {
    this.tab = target.dataset.mode;
    this.render();
  }

  /** Buy or sell one unit, at the listed price or with a haggling offer. */
  static async #trade(event, target) {
    const buying = this.tab === "buy";
    const rows = buying ? this.#view.stock : this.#view.sell;
    const row = rows.find(r => r.id === target.dataset.id);
    if (!row) return;
    const line = [{ id: row.id, qty: 1 }];
    const net = buying ? row.price : -row.price;
    await this.#propose({ take: buying ? line : [], give: buying ? [] : line }, net, row.name, "haggle" in target.dataset);
  }

  static async #barter(event, target) {
    const request = { take: this.#lines("take"), give: this.#lines("give") };
    const names = (rows, lines) => lines.map(l => ({ qty: l.qty, name: rows.find(r => r.id === l.id)?.name }));
    const label = Deal.label(names(this.#view.stock, request.take), names(this.#view.sell, request.give));
    const done = await this.#propose(request, this.#net(this.#view), label, "haggle" in target.dataset);
    if (done) {
      this.#clearBasket();
      this.render();
    }
  }

  /** Confirm (or ask for an offer), then send. @returns {Promise<boolean>} Whether it was sent. */
  async #propose(selection, net, label, haggle) {
    const escape = foundry.utils.escapeHTML;
    const text = `<p><strong>${escape(label)}</strong><br>${escape(this.#amountText(net))}</p>`;
    const request = { shopId: this.shopId, actorUuid: this.actorUuid, ...selection, quoted: net };
    if (haggle) {
      const pays = net >= 0;
      const title = game.i18n.localize(`BAZAAR.Shop.${pays ? "offerPay" : "offerGet"}`);
      const field = await foundry.applications.handlebars.renderTemplate(MoneyField.TEMPLATE,
        MoneyField.context({ id: "bazaar-offer", name: "offer", label: title, value: Math.abs(net) }));
      const offer = await DialogV2.prompt({
        classes: ["domla"],
        window: { title: "BAZAAR.Shop.haggle" },
        content: `${text}<div class="form-group"><label>${escape(title)}</label>${field}</div>`,
        // Enter still confirms the dialog; the amount is current with every key stroke.
        render: (event, dialog) => MoneyField.bind(dialog.element, { commitOnEnter: false }),
        ok: { callback: (event, button) => button.form.elements.offer.valueAsNumber },
        rejectClose: false
      });
      if (!Number.isInteger(offer) || offer < 0) return false;
      request.offer = pays ? offer : -offer;
    } else if (!await DialogV2.confirm({ classes: ["domla"], window: { title: "BAZAAR.Shop.title" }, content: text })) return false;
    return this.#send("trade", request);
  }

  static async #answer(event, target) {
    await this.#send("answer", { id: target.dataset.id, accept: "accept" in target.dataset });
  }

  static async #withdraw(event, target) {
    const { id } = target.dataset;
    // What still sits in the own inbox is simply taken out again.
    if ("queued" in target.dataset) {
      await RequestStore.clear(game.user.id, id);
      return void this.render();
    }
    await this.#send("answer", { id, accept: false });
  }

  async #send(action, data) {
    let sent = true;
    try {
      const result = await Net.request(action, data);
      if (result?.status) ui.notifications.info(`BAZAAR.Shop.${result.status}`, { localize: true });
    } catch (error) {
      sent = false;
      ui.notifications.warn(`BAZAAR.Error.${error.code ?? "failed"}`, { localize: true });
    }
    this.render();
    return sent;
  }
}
