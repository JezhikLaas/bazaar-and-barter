import { Quick, NAMES } from "../scripts/logic/quick.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DEFAULT_LEVELS, LEVELS } from "../scripts/constants.mjs";
import { Pricing } from "../scripts/logic/pricing.mjs";
import { Attitude } from "../scripts/logic/attitude.mjs";
import { PriceList } from "../scripts/logic/price-list.mjs";
import { ShopModel } from "../scripts/logic/shop-model.mjs";
import { Regions } from "../scripts/logic/regions.mjs";
import { Hours } from "../scripts/logic/hours.mjs";
import { Restock } from "../scripts/logic/restock.mjs";
import { Deal } from "../scripts/logic/deal.mjs";
import { TradeRules } from "../scripts/logic/trade-rules.mjs";

test("default price levels", () => {
  assert.deepEqual(LEVELS.map(l => Pricing.buyPrice(100, DEFAULT_LEVELS, l)), [150, 120, 100, 90, 80]);
  assert.deepEqual(LEVELS.map(l => Pricing.sellPrice(100, DEFAULT_LEVELS, l)), [0, 35, 50, 55, 60]);
});

test("selling never pays more than buying, even with broken settings", () => {
  const levels = { ...DEFAULT_LEVELS, allied: { buy: 40, sell: 300 } };
  for (let base = 1; base <= 200; base++) {
    for (const a of LEVELS) for (const b of LEVELS) {
      assert.ok(Pricing.sellPrice(base, levels, a) < Pricing.buyPrice(base, levels, b));
    }
  }
});

test("no base price, no price", () => {
  assert.equal(Pricing.buyPrice(null, DEFAULT_LEVELS, "neutral"), null);
  assert.equal(Pricing.sellPrice(0, DEFAULT_LEVELS, "neutral"), null);
});

test("tracker bars map to levels", () => {
  const bars = (s, a) => [{ label: "Sympathie", value: s, steps: 5 }, { label: "Antipathie", value: a, steps: 5 }];
  const level = (s, a) => Attitude.levelFromScore(Attitude.score(bars(s, a), ["sympathie"], ["antipathie"]));
  assert.equal(level(0, 0), "neutral");
  assert.equal(level(3, 0), "allied");
  assert.equal(level(1, 0), "friendly");
  assert.equal(level(4, 5), "distrustful");
  assert.equal(level(0, 3), "hostile");
  assert.equal(Attitude.score([{ label: "Furcht", value: 1, steps: 5 }], ["sympathie"], ["antipathie"]), null);
});

test("personal attitude beats group attitude", () => {
  assert.equal(Attitude.resolve({ trackerPersonal: "friendly", manualGroup: "hostile" }), "friendly");
  assert.equal(Attitude.resolve({ manualPersonal: "allied", trackerPersonal: "hostile" }), "allied");
  assert.equal(Attitude.resolve({ manualPersonal: "", trackerGroup: "distrustful" }), "distrustful");
  assert.equal(Attitude.resolve({}), "neutral");
});

test("price list matches by uuid, then by type and name", () => {
  let list = PriceList.set([], { uuid: "C.a", name: "Dagger", type: "weapon" }, 10);
  assert.equal(PriceList.price(list, { uuid: "C.a", name: "Dolch", type: "weapon" }), 10);
  assert.equal(PriceList.price(list, { uuid: null, name: "dagger ", type: "weapon" }), 10);
  assert.equal(PriceList.price(list, { uuid: null, name: "Dagger", type: "loot" }), null);
  list = PriceList.set(list, { uuid: "C.a", name: "Dagger", type: "weapon" }, null);
  assert.equal(list.length, 0);
});

test("a shop's own price also applies when buying back", () => {
  const list = [{ uuid: "C.a", name: "Dagger", type: "weapon", price: 100 }];
  const stock = [{ uuid: "C.a", name: "Dagger", type: "weapon", price: 10 }];
  assert.equal(PriceList.sellBase(list, stock, { uuid: "C.a", name: "Dagger", type: "weapon" }), 10);
});

test("shop data is normalized and updated from form paths", () => {
  const shop = ShopModel.normalize({ name: "A", staff: [{ id: "x", name: "Jorin" }] });
  assert.equal(shop.confirm, true);
  assert.equal(shop.open, false);
  const next = ShopModel.applyForm(shop, {
    "staff.0.name": "Jo", "types.weapon": true, "attitude.personal.abc": "friendly",
    "levels.neutral.buy": 110, "__proto__.x": 1
  });
  assert.equal(next.staff[0].name, "Jo");
  assert.equal(next.staff[0].id, "x");
  assert.equal(next.types.weapon, true);
  assert.equal(next.attitude.personal.abc, "friendly");
  assert.equal(next.levels.neutral.buy, 110);
  assert.equal({}.x, undefined);
  assert.equal(shop.staff[0].name, "Jorin");
});

test("trade rules", () => {
  const shop = ShopModel.normalize({ open: true, types: { weapon: true } });
  const item = { type: "weapon", quantity: 1 };
  const sell = over => TradeRules.sell({ shop, item, price: 5, level: "neutral", levels: shop.levels, ...over });
  assert.equal(sell(), null);
  assert.equal(sell({ locked: true }), "locked");
  assert.equal(sell({ item: { type: "consumable", quantity: 1 } }), "wrongType");
  assert.equal(sell({ item: { ...item, equipped: true } }), "equipped");
  assert.equal(sell({ level: "hostile" }), "badReputation");
  assert.equal(sell({ price: null }), "noPrice");
  const entry = { qty: 1 };
  assert.equal(TradeRules.buy({ shop, entry, price: 5, wealth: 5 }), null);
  assert.equal(TradeRules.buy({ shop, entry, price: 5, wealth: 4 }), "tooExpensive");
  assert.equal(TradeRules.buy({ shop, entry: { qty: 0 }, price: 5, wealth: 9 }), "soldOut");
  assert.equal(TradeRules.buy({ shop: { ...shop, open: false }, entry, price: 5, wealth: 9 }), "closed");
});

test("templates use no action name that ApplicationV2 reserves", () => {
  const dir = new URL("../templates/", import.meta.url);
  for (const file of readdirSync(dir)) {
    assert.doesNotMatch(readFileSync(new URL(file, dir), "utf8"), /data-action="(tab|close|toggleControls|copyUuid)"/, file);
  }
});

test("price list search ignores case, accents and word order", () => {
  const hit = query => PriceList.matches("Kleiner Heiltrank Verbrauchsgegenstand", query);
  assert.deepEqual(["", "  ", "heil", "TRANK klein", "verbrauch heil ", "schwert", "heil schwert"].map(hit),
    [true, true, true, true, true, false, false]);
  assert.equal(PriceList.matches("Rüstung", "rustung"), true);
  assert.equal(PriceList.matches("Rustung", "rüst"), true);
});

test("regions group shops and hide only named regions", () => {
  const shops = ["Solamnia", "", "Northern Ergoth", "Solamnia"].map(region => ShopModel.normalize({ region }));
  const groups = Regions.group(shops, ["Northern Ergoth"]);
  assert.deepEqual(groups.map(g => [g.region, g.shops.length, g.hidden]),
    [["Northern Ergoth", 1, true], ["Solamnia", 2, false], ["", 1, false]]);
  assert.equal(Regions.active(groups, "Solamnia"), groups[1]);
  assert.equal(Regions.active(groups, ""), groups[2]);
  assert.equal(Regions.active(groups, "Gone"), groups[0]);
  assert.equal(Regions.active([], ""), null);
  assert.equal(Regions.isHidden(shops[1], [""]), false);
  const reach = place => shops.map(s => Regions.reachable(s, ["Northern Ergoth"], place));
  assert.deepEqual(reach(""), [true, true, false, true]);
  assert.deepEqual(reach("Solamnia"), [true, true, false, true]);
  assert.deepEqual(reach("Northern Ergoth"), [false, true, false, false]);
  assert.equal(ShopModel.normalize({ region: " Solamnia " }).region, "Solamnia");
});

test("opening hours span midnight and only switch at opening or closing time", () => {
  const night = { auto: true, from: "22:00", to: "04:00" };
  assert.equal(Hours.isOpenAt(night, 23 * 60), true);
  assert.equal(Hours.isOpenAt(night, 3 * 60), true);
  assert.equal(Hours.isOpenAt(night, 4 * 60), false);
  const day = { auto: true, from: "08:00", to: "18:00" };
  const move = (before, elapsed) => Hours.change(day, { before, now: (before + elapsed + 1440) % 1440, elapsed, day: 1440 });
  assert.equal(move(9 * 60, 60), null);
  assert.equal(move(7 * 60, 60), true);
  assert.equal(move(17 * 60, 120), false);
  assert.equal(move(12 * 60, 1440), true);
  assert.equal(move(9 * 60, -120), false);
  assert.equal(Hours.change({ ...day, auto: false }, { before: 420, now: 480, elapsed: 60, day: 1440 }), null);
});

test("restock refills wares and till after the interval", () => {
  const shop = ShopModel.normalize({
    restockDays: 2, cash: 5, cashBase: 100,
    stock: [{ id: "a", qty: 0, restock: 3 }, { id: "b", qty: 7, restock: 3 }, { id: "c", qty: 1 }]
  });
  assert.equal(Restock.tick(shop, 1000, 100), true);
  assert.equal(shop.stock[0].qty, 0);
  assert.equal(Restock.tick(shop, 1199, 100), false);
  assert.equal(Restock.tick(shop, 1450, 100), true);
  assert.deepEqual(shop.stock.map(e => e.qty), [3, 7, 1]);
  assert.equal(shop.cash, 100);
  assert.equal(shop.lastRestock, 1400);
});

test("hidden wares need trust and an empty till stops buying", () => {
  assert.equal(TradeRules.visible({ minLevel: "friendly" }, "neutral"), false);
  assert.equal(TradeRules.visible({ minLevel: "friendly" }, "allied"), true);
  assert.equal(TradeRules.visible({ minLevel: "" }, "hostile"), true);
  const shop = ShopModel.normalize({ open: true, cash: 4, types: { loot: true } });
  const item = { type: "loot", quantity: 1 };
  const check = price => TradeRules.sell({ shop, item, price, level: "neutral", levels: shop.levels });
  assert.equal(check(5), "noCash");
  assert.equal(check(4), null);
});

test("a deal nets wares against items and limits haggling", () => {
  const takes = [{ qty: 2, unit: 10, floor: 5, name: "Potion" }];
  const gives = [{ qty: 1, unit: 15, ceiling: 30, name: "Sword" }];
  assert.equal(Deal.net(takes, gives), 5);
  assert.equal(Deal.minNet(takes, gives), -19);
  assert.equal(Deal.minNet(takes, []), 11);
  assert.equal(Deal.minNet([], gives), -29);
  assert.equal(Deal.kind(takes, gives), "barter");
  assert.equal(Deal.label(takes, gives), "Sword ⇄ 2× Potion");
  assert.equal(Deal.selection([{ id: "a", qty: 0 }]), null);
  assert.equal(Deal.selection([{ id: "a", qty: 1 }, { id: "a", qty: 1 }]), null);
  assert.equal(Deal.selection("x"), null);
});

test("transfer: export drops world data, import adds only missing prices", async () => {
  const { Transfer } = await import("../scripts/logic/transfer.mjs");
  const { ShopModel } = await import("../scripts/logic/shop-model.mjs");
  const shop = ShopModel.normalize({
    name: "A", npcKey: "Actor.x", lastRestock: 5, cash: 3, cashBase: 100,
    attitude: { group: "friendly", personal: { abc: "hostile" } },
    stock: [{ id: "1", name: "Rope", type: "loot" }]
  });
  const list = [{ uuid: null, name: "Rope", type: "loot", price: 7 }, { uuid: null, name: "Gold", type: "loot", price: 1 }];
  const file = Transfer.parse(JSON.stringify(Transfer.file([shop], [{ id: "t", name: "T", data: Transfer.toTemplate(shop) }], list)));
  assert.deepEqual(file.shops[0].attitude.personal, {});
  assert.equal(file.shops[0].npcKey, "");
  assert.equal(file.shops[0].lastRestock, null);
  assert.equal(file.templates[0].data.cash, 100);
  assert.equal(file.templates[0].data.name, undefined);
  assert.deepEqual(file.prices.map(p => p.name), ["Rope"]);
  assert.equal(Transfer.mergePrices([{ ...list[0], price: 9 }], file.prices)[0].price, 9);
  assert.equal(Transfer.parse("{}"), null);
  assert.equal(Transfer.parse("nope"), null);
});

test("exports keep what a Campaign Builder link showed, without the link", async () => {
  const { Transfer } = await import("../scripts/logic/transfer.mjs");
  const { ShopModel } = await import("../scripts/logic/shop-model.mjs");
  const shop = ShopModel.normalize({
    owner: { ref: "u1", refName: "Berta", refImg: "b.webp" },
    staff: [{ id: "s", ref: "u2", refName: "Tom", name: "Tommy" }]
  });
  const out = Transfer.portable(shop);
  assert.deepEqual([out.owner.ref, out.owner.name, out.owner.img], ["", "Berta", "b.webp"]);
  assert.deepEqual([out.staff[0].ref, out.staff[0].name, out.staff[0].id], ["", "Tommy", "s"]);
  assert.equal(shop.owner.ref, "u1");
});

test("a new Campaign Builder link shows the entry, removing it keeps the data", async () => {
  const { Person } = await import("../scripts/logic/person.mjs");
  const before = { name: "Old", description: "d", img: "o.webp", ref: "", refName: "", refImg: "" };
  const linked = Person.relink(before, { ...before, ref: "u1" }, { name: "Berta", img: "b.webp" });
  assert.deepEqual([linked.name, linked.refName], ["", "Berta"]);
  const unlinked = Person.relink(linked, { ...linked, ref: "" }, null);
  assert.deepEqual([unlinked.name, unlinked.img], ["Berta", "b.webp"]);
});

test("an instant shop picks different wares and a name not yet taken", () => {
  const wares = Array.from({ length: 20 }, (_, i) => ["p", `id${i}`, "loot", `w${i}`, 1, 1, i > 15 ? "friendly" : undefined]);
  for (const random of [() => 0, () => 0.999999, Math.random]) {
    const roll = Quick.compose(wares, random);
    assert.equal(roll.wares.length, 10);
    assert.equal(new Set(roll.wares.map(w => w[1])).size, 10);
    assert.equal(roll.wares.filter(w => w[6]).length, 2);
    assert.ok(roll.name >= 1 && roll.name <= NAMES);
  }
  assert.equal(Quick.name(() => 0, n => n !== 5), 5);
});
