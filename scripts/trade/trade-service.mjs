import { LEVELS, MODULE_ID, PLACE_FLAG } from "../constants.mjs";
import { Attitude } from "../logic/attitude.mjs";
import { Pricing } from "../logic/pricing.mjs";
import { PriceList } from "../logic/price-list.mjs";
import { TradeRules } from "../logic/trade-rules.mjs";
import { Deal } from "../logic/deal.mjs";
import { Hours } from "../logic/hours.mjs";
import { Regions } from "../logic/regions.mjs";
import { Person } from "../logic/person.mjs";
import { CampaignBuilderBridge } from "../integration/campaign-builder-bridge.mjs";
import { system } from "../integration/system.mjs";
import { TrackerBridge } from "../integration/tracker-bridge.mjs";
import { ShopStore } from "../shop/shop-store.mjs";
import { ModuleSettings } from "../settings.mjs";
import { RequestStore } from "./request-store.mjs";

/** Error with a code that the requesting client translates (`BAZAAR.Error.<code>`). */
export class TradeError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

/**
 * Authoritative trade logic. Everything that changes the world runs on the active GM client;
 * players reach it through {@link Net}. Without a GM a player's own client only reads
 * and leaves requests in its inbox.
 */
export class TradeService {
  /** Inbox processing runs one user change after the other. */
  static #processing = Promise.resolve();

  /** Set by main.mjs: tells clients that something changed. */
  static emit = () => {};

  /** @returns {object[]} The shops a character can walk up to, open or not. */
  static openShops(userId, { actorUuid } = {}) {
    const place = TradeService.place(actorUuid ? TradeService.#actor(userId, actorUuid) : null);
    return ShopStore.list()
      .filter(({ shop }) => Regions.reachable(shop, ModuleSettings.hiddenRegions, place))
      .map(({ id, shop }) => ({ id, region: shop.region, name: shop.name, location: shop.location, sign: shop.images.sign, closed: !shop.open }));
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
    // An owner taken from the Campaign Builder needs no second link to the trackers.
    const npcKey = shop.owner.ref || shop.npcKey;
    // A player client without GM may not be able to read the trackers.
    const tracker = await TrackerBridge.levels(npcKey, actor).catch(() => ({}));
    return Attitude.resolve({
      manualPersonal: shop.attitude.personal[actor.id],
      manualGroup: shop.attitude.group,
      ...tracker
    });
  }

  /** Name, description and picture as customers see them; never the link itself. */
  static async #person(person) {
    return Person.shown(person, await CampaignBuilderBridge.read(person.ref));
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
      owner: null,
      staff: []
    };
    // A closed shop shows its front only.
    if (!shop.open && !isGM) {
      return { shop: { ...base, images: { ...shop.images, interior: "" } }, stock: [], sell: [] };
    }
    base.owner = await TradeService.#person(shop.owner);
    base.staff = await Promise.all(shop.staff.map(p => TradeService.#person(p)));
    if (!actor) return { shop: base, stock: [], sell: [] };
    const level = await TradeService.level(shop, actor);
    const list = ModuleSettings.priceList;
    const problem = system.moneyProblem(actor);
    const wealth = system.budget(actor);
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
        reason: data ? problem ?? TradeRules.buy({ shop, entry, price, wealth }) : "gone"
      };
    }));

    const sell = await Promise.all(system.inventory(actor).map(async item => {
      const facts = await TradeService.#facts(item);
      const base = PriceList.sellBase(list, shop.stock, facts) ?? system.shopReference(shop.stock, facts);
      const price = Pricing.sellPrice(base, shop.levels, level);
      const offer = { item: facts, price, level, levels: shop.levels, locked: ModuleSettings.isLocked(item.uuid) };
      return {
        id: item.id,
        name: item.name,
        type: item.type,
        img: item.img,
        qty: facts.quantity,
        price,
        priceText: money(price),
        reason: problem ?? TradeRules.sell({ ...offer, shop }),
        barterReason: problem ?? TradeRules.sell({ ...offer, shop: { ...shop, cash: null } })
      };
    }));

    const pending = TradeService.#waiting(userId, shopId, actorUuid);

    return { shop: base, level, wealth, wealthText: system.wealthText(actor), stock, sell, pending };
  }

  /** What the character is still waiting for in this shop. */
  static #waiting(userId, shopId, actorUuid) {
    const mine = r => r.shopId === shopId && r.actorUuid === actorUuid;
    const inbox = RequestStore.inbox(userId);
    const answers = new Set(inbox.filter(e => e.type === "answer").map(e => e.requestId));
    const known = RequestStore.open().filter(mine).map(r => ({
      id: r.id, name: r.itemName, answered: answers.has(r.id),
      counterText: r.counter === null ? "" : TradeService.amountText(r.counter)
    }));
    const queued = inbox.filter(e => e.type === "request" && mine(e) && !RequestStore.get(e.id))
      .map(e => ({ id: e.id, name: e.itemName, queued: true, counterText: "" }));
    return [...known, ...queued];
  }

  /** "pay 3 …" or "receive 3 …" for a net amount. */
  static amountText(net) {
    const key = net < 0 ? "BAZAAR.Shop.youGet" : "BAZAAR.Shop.youPay";
    return game.i18n.format(key, { price: system.formatMoney(Math.abs(net)) });
  }

  static async #facts(item) {
    return {
      uuid: system.sourceUuid(item), name: item.name, type: item.type, itemPrice: await system.referencePrice(item),
      quantity: system.quantity(item), equipped: system.isEquipped(item)
    };
  }

  static #plainText(html) {
    const text = String(html ?? "")
      .replace(/@\w+\[[^\]]*](?:\{([^}]*)})?/g, "$1")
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

    const gives = await Promise.all(offered.map(async ({ id, qty }) => {
      const item = system.inventory(actor).find(i => i.id === id);
      const facts = item ? await TradeService.#facts(item) : null;
      const base = facts ? PriceList.sellBase(list, shop.stock, facts) ?? system.shopReference(shop.stock, facts) : null;
      const unit = facts ? Pricing.sellPrice(base, shop.levels, level) : null;
      // The till is checked for the whole deal, not per item.
      const reason = TradeRules.sell({
        shop: { ...shop, cash: null }, item: facts, price: unit, level, levels: shop.levels,
        locked: !!item && ModuleSettings.isLocked(item.uuid)
      });
      if (reason) throw new TradeError(reason);
      if (qty > facts.quantity) throw new TradeError("gone");
      return {
        item, name: item.name, qty, unit, itemPrice: facts.itemPrice, ceiling: Pricing.buyPrice(base, shop.levels, level)
      };
    }));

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
    const problem = system.moneyProblem(actor);
    if (problem) throw new TradeError(problem);
    if (system.due(actor, net) > system.wealth(actor)) throw new TradeError("tooExpensive");
    if (shop.cash !== null && -net > shop.cash) throw new TradeError("noCash");
  }

  /** Checks a player's request and returns the deal and the amount it would be settled for. */
  static async #check(userId, request) {
    const deal = await TradeService.#evaluate(userId, request);
    if (deal.net !== request.quoted) throw new TradeError("priceChanged");
    const haggle = request.offer !== undefined && request.offer !== null;
    if (haggle && !Number.isInteger(request.offer)) throw new TradeError("offerInvalid");
    if (haggle && request.offer < deal.minNet) throw new TradeError("offerTooLow");
    const net = haggle ? request.offer : deal.net;
    TradeService.#assertFunds(deal, net);
    const duplicate = RequestStore.open().some(r => r.id !== request.id && r.actorUuid === request.actorUuid
      && r.shopId === request.shopId && r.itemName === deal.label);
    if (duplicate) throw new TradeError("alreadyPending");
    return { deal, net, haggle };
  }

  static #record(userId, request, { deal, net, haggle }) {
    return {
      id: request.id, status: "open", at: Date.now(), userId,
      shopId: request.shopId, actorUuid: request.actorUuid, take: request.take, give: request.give,
      kind: deal.kind, itemName: deal.label, net, listNet: deal.net, minNet: deal.minNet, haggle, counter: null,
      actorName: deal.actor.name, shopName: deal.shop.name, userName: game.users.get(userId).name
    };
  }

  /**
   * A player asks for a deal. `quoted` is the price the player saw, `offer` an optional
   * haggling offer (both as `net`). Haggling always needs the GM.
   */
  static async request(userId, request) {
    const asked = { ...request, id: request.id ?? foundry.utils.randomID() };
    const checked = await TradeService.#check(userId, asked);
    const isGM = game.users.get(userId)?.isGM;
    const unchecked = !checked.haggle && !checked.deal.shop.confirm
      && !(system.sellingNeedsGM && checked.deal.gives.length);
    if (isGM || unchecked) {
      await TradeService.#execute(userId, asked, checked.net, asked.id);
      return { status: "done" };
    }
    await RequestStore.put(TradeService.#record(userId, asked, checked));
    TradeService.emit("requested");
    return { status: "pending" };
  }

  /** Player without a GM online: check what can be checked and leave the request in the inbox. */
  static async queue(userId, action, data) {
    const at = Date.now();
    if (action === "trade") {
      const { deal } = await TradeService.#check(userId, data);
      const waiting = RequestStore.inbox(userId).some(e => e.type === "request" && e.shopId === data.shopId
        && e.actorUuid === data.actorUuid && e.itemName === deal.label);
      if (waiting) throw new TradeError("alreadyPending");
      await RequestStore.send({ ...data, id: foundry.utils.randomID(), type: "request", itemName: deal.label, at });
    } else if (action === "answer") {
      await RequestStore.send({ id: `answer-${data.id}`, type: "answer", requestId: data.id, accept: data.accept, at });
    } else if (action === "dismiss") {
      await RequestStore.send({ id: `dismiss-${data.id}`, type: "dismiss", requestId: data.id, at });
    }
    return { status: "queued" };
  }

  /** GM: work through what a user left in the inbox. */
  static processInbox(userId) {
    const run = TradeService.#processing.then(async () => {
      for (const entry of RequestStore.inbox(userId)) {
        await TradeService.#receive(userId, entry);
        await RequestStore.clear(userId, entry.id);
      }
    });
    TradeService.#processing = run.catch(() => {});
    return run;
  }

  static async #receive(userId, entry) {
    if (entry.type === "dismiss") return TradeService.dismiss(userId, { id: entry.requestId });
    if (entry.type === "answer") {
      // A request that is gone was settled in the meantime.
      return TradeService.answer(userId, { id: entry.requestId, accept: entry.accept === true }).catch(() => {});
    }
    if (entry.type !== "request" || RequestStore.get(entry.id) || TradeService.#booked(entry.id)) return;
    const notice = { id: entry.id, userId, itemName: String(entry.itemName) };
    try {
      const result = await TradeService.request(userId, entry);
      if (result.status === "done") await TradeService.#report(notice, { ok: true });
    } catch (error) {
      let failure = error;
      if (error.code === "priceChanged") {
        try {
          await TradeService.#requote(userId, entry);
          return;
        } catch (requoteError) {
          failure = requoteError;
        }
      }
      await TradeService.#report(notice, { ok: false, error: failure.code ?? "failed" });
    }
  }

  /** The price moved while the request waited: the player has to agree to the new one. */
  static async #requote(userId, entry) {
    const deal = await TradeService.#evaluate(userId, entry);
    if (entry.offer !== undefined && entry.offer !== null) {
      // A haggling offer still stands, the GM decides on it anyway.
      await TradeService.request(userId, { ...entry, quoted: deal.net });
      return;
    }
    const record = TradeService.#record(userId, entry, { deal, net: deal.net, haggle: false });
    await RequestStore.put({ ...record, counter: deal.net, requoted: true });
    TradeService.emit("counter", { to: userId, shopId: entry.shopId, itemName: deal.label });
    TradeService.emit("requested");
  }

  static #booked(requestId) {
    return ModuleSettings.ledger.some(r => r.requestId === requestId);
  }

  /** Tell the player how a request ended; kept in the book if the player is away. */
  static async #report({ id, userId, itemName }, { ok, error = "" }) {
    if (game.users.get(userId)?.active) {
      await RequestStore.remove(id);
      TradeService.emit("resolved", { to: userId, ok, itemName, error });
    } else {
      await RequestStore.put({ id, status: "result", at: Date.now(), userId, itemName, ok, error });
    }
    TradeService.emit("requested");
  }

  /** The player has seen a result. */
  static async dismiss(userId, { id }) {
    const record = RequestStore.get(id);
    if (record?.userId === userId && record.status === "result") await RequestStore.remove(id);
  }

  /** Queued with all other shop writes; checks again right before writing. */
  static #execute(userId, request, net, requestId = null) {
    return ShopStore.serialize(async () => {
      // A request is carried out once, even if the GM reloads in the middle of settling it.
      if (requestId && TradeService.#booked(requestId)) return;
      const deal = await TradeService.#evaluate(userId, request);
      TradeService.#assertFunds(deal, net);
      const { shop, actor, takes, gives, kind, label } = deal;
      const wealth = system.wealth(actor);
      const paid = system.due(actor, net);
      // Everything needed to take the deal back later.
      const took = [];
      const gave = [];

      for (const { item, qty, itemPrice } of gives) {
        const line = { itemId: item.id, sourceUuid: system.sourceUuid(item), data: item.toObject(), qty };
        Object.assign(line, ShopStore.putBack(shop, item, qty, itemPrice));
        for (let i = 0; i < qty; i++) await system.take(item);
        gave.push(line);
      }
      for (const { entry, data, qty } of takes) {
        const line = { stockId: entry.id, type: entry.type, name: entry.name, itemIds: [] };
        for (let i = 0; i < qty; i++) line.itemIds.push(await system.give(actor, data, entry.uuid));
        if (entry.qty !== null) entry.qty -= qty;
        took.push(line);
      }

      await system.setWealth(actor, wealth - paid);
      if (shop.cash !== null) shop.cash += net;
      await ShopStore.write(request.shopId, shop);
      await ModuleSettings.addLedgerEntry({
        id: foundry.utils.randomID(), at: Date.now(), worldTime: game.time.worldTime,
        shopId: request.shopId, shopName: shop.name, actorUuid: actor.uuid, actorName: actor.name,
        kind, itemName: label, net, paid, price: Math.abs(net), took, gave, requestId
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

      // What the character really paid; older entries know the price only.
      const paid = record.paid ?? record.net;
      // Check everything before changing anything.
      const problem = system.moneyProblem(actor);
      if (problem) throw new TradeError(problem);
      if (wealth + paid < 0) throw new TradeError("undoNoMoney");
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
      await system.setWealth(actor, wealth + paid);
      if (shop) await ShopStore.write(record.shopId, shop);
      await ModuleSettings.markUndone(record.id);
      TradeService.emit("shopChanged", { shopId: record.shopId });
    });
  }

  /** Run a waiting request and tell the player how it went. */
  static async #settle(request, net) {
    try {
      await TradeService.#execute(request.userId, request, net, request.id);
      await TradeService.#report(request, { ok: true });
    } catch (error) {
      await TradeService.#report(request, { ok: false, error: error.code ?? "failed" });
      throw error;
    }
  }

  static #openRequest(id) {
    const request = RequestStore.get(id);
    return request?.status === "open" ? request : null;
  }

  /**
   * GM accepts a waiting request. For a haggled deal the GM may name another amount,
   * which goes back to the player as a counteroffer.
   */
  static async approve(id, amount = null) {
    const request = TradeService.#openRequest(id);
    if (!request || request.counter !== null) return;
    if (!request.haggle || amount === null || amount === request.net) return TradeService.#settle(request, request.net);
    if (!Number.isInteger(amount)) throw new TradeError("offerInvalid");
    if (amount < request.minNet) throw new TradeError("offerTooLow");
    await RequestStore.put({ ...request, counter: amount });
    TradeService.emit("counter", { to: request.userId, shopId: request.shopId, itemName: request.itemName });
    TradeService.emit("requested");
  }

  /** The player takes or leaves a counteroffer, or withdraws a request. */
  static async answer(userId, { id, accept }) {
    const request = TradeService.#openRequest(id);
    if (!request || request.userId !== userId || (accept && request.counter === null)) throw new TradeError("gone");
    if (!accept) {
      await RequestStore.remove(id);
      return void TradeService.emit("requested");
    }
    // Agreeing to a changed list price does not replace the GM's approval.
    if (request.requoted && ShopStore.get(request.shopId)?.confirm) {
      await RequestStore.put({ ...request, net: request.counter, counter: null, requoted: false });
      return void TradeService.emit("requested");
    }
    return TradeService.#settle(request, request.counter);
  }

  static async reject(id) {
    const request = TradeService.#openRequest(id);
    if (request) await TradeService.#report(request, { ok: false, error: "rejected" });
  }

  static levelChoices(selected, autoLabel) {
    return [
      { value: "", label: autoLabel, selected: !selected },
      ...LEVELS.map(value => ({ value, label: game.i18n.localize(`BAZAAR.Level.${value}`), selected: value === selected }))
    ];
  }
}
