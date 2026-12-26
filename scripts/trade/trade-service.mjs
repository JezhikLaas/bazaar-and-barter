import { LEVELS, MODULE_ID, PLACE_FLAG } from "../constants.mjs";
import { Attitude } from "../logic/attitude.mjs";
import { Pricing } from "../logic/pricing.mjs";
import { PriceList } from "../logic/price-list.mjs";
import { ShopModel } from "../logic/shop-model.mjs";
import { TradeRules } from "../logic/trade-rules.mjs";
import { Deal } from "../logic/deal.mjs";
import { Hours } from "../logic/hours.mjs";
import { Regions } from "../logic/regions.mjs";
import { DaggerheartAdapter as system } from "../integration/daggerheart-adapter.mjs";
import { TrackerBridge } from "../integration/tracker-bridge.mjs";
import { ShopStore } from "../shop/shop-store.mjs";
import { ModuleSettings } from "../settings.mjs";

/** Error with a code that the requesting client translates (`BAZAAR.Error.<code>`). */
export class TradeError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

/**
 * Authoritative trade logic. Runs only on the active GM client; players reach it
 * through {@link Net}.
 */
export class TradeService {
  /** Requests waiting for the GM; kept in memory only. */
  static pending = new Map();

  /** Set by main.mjs: tells clients that something changed. */
  static emit = () => {};

  /** @returns {object[]} What players may know about the open shops. */
  static openShops(userId, { actorUuid } = {}) {
    const place = TradeService.place(actorUuid ? TradeService.#actor(userId, actorUuid) : null);
    return ShopStore.list()
      .filter(({ shop }) => shop.open && Regions.reachable(shop, ModuleSettings.hiddenRegions, place))
      .map(({ id, shop }) => ({ id, region: shop.region, name: shop.name, location: shop.location, sign: shop.images.sign }));
  }

  /** Region the character is currently in, or "" if the GM has not set one. */
  static place(actor) {
    return actor?.getFlag(MODULE_ID, PLACE_FLAG) ?? "";
  }

  static setPlace(actor, region) {
    return region ? actor.setFlag(MODULE_ID, PLACE_FLAG, region) : actor.unsetFlag(MODULE_ID, PLACE_FLAG);
  }

  /** Players only reach shops where their character can go; GMs always can, to prepare them. */
  static #assertReachable(userId, shop, actor) {
    if (game.users.get(userId)?.isGM) return;
    if (!Regions.reachable(shop, ModuleSettings.hiddenRegions, TradeService.place(actor))) {
      throw new TradeError("unreachable");
    }
  }

  static #actor(userId, actorUuid) {
    const user = game.users.get(userId);
    const actor = system.characters().find(a => a.uuid === actorUuid);
    if (!user || !actor || !actor.testUserPermission(user, "OWNER")) throw new TradeError("notYourActor");
    return actor;
  }

  static async level(shop, actor) {
    const tracker = await TrackerBridge.levels(shop.npcKey, actor);
    return Attitude.resolve({
      manualPersonal: shop.attitude.personal[actor.id],
      manualGroup: shop.attitude.group,
      ...tracker
    });
  }

  /** The filtered view of a shop for one character. */
  static async view(userId, { shopId, actorUuid }) {
    const shop = ShopStore.get(shopId);
    if (!shop) throw new TradeError("gone");
    const actor = actorUuid ? TradeService.#actor(userId, actorUuid) : null;
    TradeService.#assertReachable(userId, shop, actor);
    const isGM = game.users.get(userId)?.isGM;
    const base = {
      id: shopId,
      name: shop.name,
      location: shop.location,
      description: shop.description,
      hoursText: shop.hoursText,
      open: shop.open,
      images: shop.images,
      hours: Hours.isAuto(shop.hours) ? `${shop.hours.from} – ${shop.hours.to}` : "",
      owner: shop.owner,
      staff: shop.staff
    };
    // A closed shop shows its front only.
    if (!shop.open && !isGM) {
      return { shop: { ...base, images: { ...shop.images, interior: "" }, owner: null, staff: [] }, stock: [], sell: [] };
    }
    if (!actor) return { shop: base, stock: [], sell: [] };
    const level = await TradeService.level(shop, actor);
    const list = ModuleSettings.priceList;
    const wealth = system.wealth(actor);
    const money = value => (value === null ? null : system.formatMoney(value));

    // Wares under the counter do not exist for customers who are not trusted enough.
    const shelf = shop.stock.filter(entry => isGM || TradeRules.visible(entry, level));
    const stock = await Promise.all(shelf.map(async entry => {
      const price = Pricing.buyPrice(PriceList.stockBase(list, entry), shop.levels, level);
      const data = await ShopStore.itemData(entry);
      return {
        id: entry.id,
        name: entry.name,
        type: entry.type,
        img: entry.img,
        summary: TradeService.#plainText(data?.system?.description),
        qty: entry.qty,
        secret: !!entry.minLevel,
        price,
        priceText: money(price),
        reason: data ? TradeRules.buy({ shop, entry, price, wealth }) : "gone"
      };
    }));

    const sell = system.inventory(actor).map(item => {
      const facts = TradeService.#facts(item);
      const price = Pricing.sellPrice(PriceList.sellBase(list, shop.stock, facts), shop.levels, level);
      const offer = { item: facts, price, level, levels: shop.levels, locked: ModuleSettings.isLocked(item.uuid) };
      return {
        id: item.id,
        name: item.name,
        type: item.type,
        img: item.img,
        qty: facts.quantity,
        price,
        priceText: money(price),
        reason: TradeRules.sell({ ...offer, shop }),
        barterReason: TradeRules.sell({ ...offer, shop: { ...shop, cash: null } })
      };
    });

    const pending = [...TradeService.pending.values()]
      .filter(r => r.shopId === shopId && r.actorUuid === actorUuid)
      .map(r => ({
        id: r.id, name: r.itemName, haggle: r.haggle,
        counterText: r.counter === null ? "" : TradeService.amountText(r.counter)
      }));

    return { shop: base, level, wealth, wealthText: money(wealth), stock, sell, pending };
  }

  /** "pay 3 …" or "receive 3 …" for a net amount. */
  static amountText(net) {
    const key = net < 0 ? "BAZAAR.Shop.youGet" : "BAZAAR.Shop.youPay";
    return game.i18n.format(key, { price: system.formatMoney(Math.abs(net)) });
  }

  static #facts(item) {
    return {
      uuid: system.sourceUuid(item), name: item.name, type: item.type,
      quantity: system.quantity(item), equipped: system.isEquipped(item)
    };
  }

  static #plainText(html) {
    const text = String(html ?? "")
      .replace(/@\w+\[[^\]]*\](?:\{([^}]*)\})?/g, "$1")
      .replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
    return text.length > 240 ? `${text.slice(0, 237)}…` : text;
  }

  /**
   * Price and validate a deal. A request is `{shopId, actorUuid, take, give}` with
   * selections `[{id, qty}]` of shop wares and of the character's items.
   * Money is checked separately, because a haggled price may differ.
   */
  static async #evaluate(userId, { shopId, actorUuid, take, give }) {
    const shop = ShopStore.get(shopId);
    if (!shop) throw new TradeError("gone");
    const actor = TradeService.#actor(userId, actorUuid);
    TradeService.#assertReachable(userId, shop, actor);
    const wanted = Deal.selection(take);
    const offered = Deal.selection(give);
    if (!wanted || !offered || !(wanted.length + offered.length)) throw new TradeError("emptyDeal");
    const level = await TradeService.level(shop, actor);
    const list = ModuleSettings.priceList;
    const isGM = game.users.get(userId)?.isGM;

    const takes = [];
    for (const { id, qty } of wanted) {
      const entry = shop.stock.find(e => e.id === id && (isGM || TradeRules.visible(e, level)));
      const base = entry ? PriceList.stockBase(list, entry) : null;
      const unit = entry ? Pricing.buyPrice(base, shop.levels, level) : null;
      const reason = TradeRules.buy({ shop, entry, price: unit, wealth: Infinity });
      if (reason) throw new TradeError(reason);
      if (entry.qty !== null && qty > entry.qty) throw new TradeError("soldOut");
      const data = await ShopStore.itemData(entry);
      if (!data) throw new TradeError("gone");
      takes.push({ entry, data, name: entry.name, qty, unit, floor: Pricing.sellPrice(base, shop.levels, level) ?? 0 });
    }

    const gives = offered.map(({ id, qty }) => {
      const item = system.inventory(actor).find(i => i.id === id);
      const facts = item ? TradeService.#facts(item) : null;
      const base = facts ? PriceList.sellBase(list, shop.stock, facts) : null;
      const unit = facts ? Pricing.sellPrice(base, shop.levels, level) : null;
      // The till is checked for the whole deal, not per item.
      const reason = TradeRules.sell({
        shop: { ...shop, cash: null }, item: facts, price: unit, level, levels: shop.levels,
        locked: !!item && ModuleSettings.isLocked(item.uuid)
      });
      if (reason) throw new TradeError(reason);
      if (qty > facts.quantity) throw new TradeError("gone");
      return { item, name: item.name, qty, unit, ceiling: Pricing.buyPrice(base, shop.levels, level) };
    });

    return {
      shop, actor, takes, gives,
      net: Deal.net(takes, gives),
      minNet: Deal.minNet(takes, gives),
      kind: Deal.kind(takes, gives),
      label: Deal.label(takes, gives)
    };
  }

  /** Whether character and till can pay what the deal costs. */
  static #assertFunds({ shop, actor }, net) {
    if (net > system.wealth(actor)) throw new TradeError("tooExpensive");
    if (shop.cash !== null && -net > shop.cash) throw new TradeError("noCash");
  }

  /**
   * A player asks for a deal. `quoted` is the price the player saw, `offer` an optional
   * haggling offer (both as `net`). Haggling always needs the GM.
   */
  static async request(userId, request) {
    const deal = await TradeService.#evaluate(userId, request);
    if (deal.net !== request.quoted) throw new TradeError("priceChanged");
    const haggle = request.offer !== undefined && request.offer !== null;
    if (haggle && !Number.isInteger(request.offer)) throw new TradeError("offerInvalid");
    if (haggle && request.offer < deal.minNet) throw new TradeError("offerTooLow");
    const net = haggle ? request.offer : deal.net;
    TradeService.#assertFunds(deal, net);
    const isGM = game.users.get(userId)?.isGM;
    if (isGM || (!haggle && !deal.shop.confirm)) {
      await TradeService.#execute(userId, request, net);
      return { status: "done" };
    }
    const duplicate = [...TradeService.pending.values()].some(r =>
      r.actorUuid === request.actorUuid && r.shopId === request.shopId && r.itemName === deal.label);
    if (duplicate) throw new TradeError("alreadyPending");
    const id = foundry.utils.randomID();
    TradeService.pending.set(id, {
      id, userId, shopId: request.shopId, actorUuid: request.actorUuid,
      take: request.take, give: request.give, kind: deal.kind, itemName: deal.label,
      net, listNet: deal.net, minNet: deal.minNet, haggle, counter: null,
      actorName: deal.actor.name, shopName: deal.shop.name, userName: game.users.get(userId).name
    });
    TradeService.emit("requested");
    return { status: "pending" };
  }

  /** Queued with all other shop writes; checks again right before writing. */
  static #execute(userId, request, net) {
    return ShopStore.serialize(async () => {
      const deal = await TradeService.#evaluate(userId, request);
      TradeService.#assertFunds(deal, net);
      const { shop, actor, takes, gives, kind, label } = deal;
      const wealth = system.wealth(actor);
      // Everything needed to take the deal back later.
      const took = [];
      const gave = [];

      for (const { item, qty } of gives) {
        const line = { itemId: item.id, sourceUuid: system.sourceUuid(item), data: item.toObject(), qty };
        Object.assign(line, ShopStore.putBack(shop, item, qty));
        for (let i = 0; i < qty; i++) await system.take(item);
        gave.push(line);
      }
      for (const { entry, data, qty } of takes) {
        const line = { stockId: entry.id, type: entry.type, name: entry.name, itemIds: [] };
        for (let i = 0; i < qty; i++) line.itemIds.push(await system.give(actor, data, entry.uuid));
        if (entry.qty !== null) entry.qty -= qty;
        took.push(line);
      }

      await system.setWealth(actor, wealth - net);
      if (shop.cash !== null) shop.cash += net;
      await ShopStore.write(request.shopId, shop);
      await ModuleSettings.addLedgerEntry({
        id: foundry.utils.randomID(), at: Date.now(), worldTime: game.time.worldTime,
        shopId: request.shopId, shopName: shop.name, actorUuid: actor.uuid, actorName: actor.name,
        kind, itemName: label, net, price: Math.abs(net), took, gave
      });
      TradeService.emit("shopChanged", { shopId: request.shopId });
    });
  }

  /** Ledger entries of version 0.2 hold a single item. */
  static #lines(record) {
    if (record.took) return record;
    const { kind, price, stockId, itemId, itemType, itemName, data, sourceUuid, counted, created } = record;
    return kind === "buy"
      ? { ...record, net: price, gave: [], took: [{ stockId, type: itemType, name: itemName, itemIds: [itemId] }] }
      : { ...record, net: -price, took: [], gave: [{ stockId, data, sourceUuid, counted, created, qty: 1 }] };
  }

  /** GM takes back a deal from the ledger: items, money, stock and till. */
  static undo(recordId) {
    return ShopStore.serialize(async () => {
      const stored = ModuleSettings.ledger.find(r => r.id === recordId);
      if (!stored || stored.undone) throw new TradeError("undoDone");
      const record = TradeService.#lines(stored);
      const actor = system.characters().find(a => a.uuid === record.actorUuid);
      if (!actor) throw new TradeError("undoNoActor");
      const shop = ShopStore.get(record.shopId);
      const entry = id => shop?.stock.find(e => e.id === id);
      const wealth = system.wealth(actor);

      // Check everything before changing anything.
      if (wealth + record.net < 0) throw new TradeError("undoNoMoney");
      const needed = new Map();
      const back = [];
      for (const line of record.took) {
        for (const id of line.itemIds) {
          const item = actor.items.get(id) ?? actor.items.find(i => i.name === line.name && i.type === line.type);
          if (!item) throw new TradeError("undoItemGone");
          needed.set(item, (needed.get(item) ?? 0) + 1);
          back.push(item);
        }
      }
      for (const [item, count] of needed) {
        if (system.quantity(item) < count) throw new TradeError("undoItemGone");
      }
      // The shop must still have the wares, or they would be duplicated.
      const fromShelf = new Map();
      for (const line of record.gave) {
        if (line.counted) fromShelf.set(line.stockId, (fromShelf.get(line.stockId) ?? 0) + line.qty);
      }
      for (const [id, count] of fromShelf) {
        if (shop && !(entry(id)?.qty >= count)) throw new TradeError("undoWareGone");
      }

      for (const item of back) await system.take(item);
      for (const line of record.took) {
        const ware = entry(line.stockId);
        if (ware && ware.qty !== null) ware.qty += line.itemIds.length;
      }
      for (const line of record.gave) await system.restore(actor, line);
      if (shop) {
        for (const [id, count] of fromShelf) entry(id).qty -= count;
        const sold = new Set(record.gave.filter(l => l.created).map(l => l.stockId));
        shop.stock = shop.stock.filter(e => !(sold.has(e.id) && e.qty === 0));
        if (shop.cash !== null) shop.cash = Math.max(0, shop.cash - record.net);
      }
      await system.setWealth(actor, wealth + record.net);
      if (shop) await ShopStore.write(record.shopId, shop);
      await ModuleSettings.markUndone(record.id);
      TradeService.emit("shopChanged", { shopId: record.shopId });
    });
  }

  /** Run a waiting request and tell the player how it went. */
  static async #settle(request, net) {
    TradeService.pending.delete(request.id);
    const notice = { to: request.userId, itemName: request.itemName };
    try {
      await TradeService.#execute(request.userId, request, net);
      TradeService.emit("resolved", { ...notice, ok: true });
    } catch (error) {
      TradeService.emit("resolved", { ...notice, ok: false, error: error.code ?? "failed" });
      throw error;
    } finally {
      TradeService.emit("requested");
    }
  }

  /**
   * GM accepts a waiting request. For a haggled deal the GM may name another amount,
   * which goes back to the player as a counteroffer.
   */
  static async approve(id, amount = null) {
    const request = TradeService.pending.get(id);
    if (!request || request.counter !== null) return;
    if (!request.haggle || amount === null || amount === request.net) return TradeService.#settle(request, request.net);
    if (!Number.isInteger(amount)) throw new TradeError("offerInvalid");
    if (amount < request.minNet) throw new TradeError("offerTooLow");
    request.counter = amount;
    TradeService.emit("counter", { to: request.userId, shopId: request.shopId, itemName: request.itemName });
    TradeService.emit("requested");
  }

  /** The player takes or leaves a counteroffer. */
  static async answer(userId, { id, accept }) {
    const request = TradeService.pending.get(id);
    if (!request || request.userId !== userId || request.counter === null) throw new TradeError("gone");
    if (accept) return TradeService.#settle(request, request.counter);
    TradeService.pending.delete(id);
    TradeService.emit("requested");
  }

  static reject(id) {
    const request = TradeService.pending.get(id);
    if (!request) return;
    TradeService.pending.delete(id);
    TradeService.emit("resolved", { to: request.userId, ok: false, itemName: request.itemName, error: "rejected" });
    TradeService.emit("requested");
  }

  static levelChoices(selected, autoLabel) {
    return [
      { value: "", label: autoLabel, selected: !selected },
      ...LEVELS.map(value => ({ value, label: game.i18n.localize(`BAZAAR.Level.${value}`), selected: value === selected }))
    ];
  }

  static trades(shop, type) {
    return ShopModel.trades(shop, type);
  }
}
