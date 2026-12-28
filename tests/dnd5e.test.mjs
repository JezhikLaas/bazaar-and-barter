import { test } from "node:test";
import assert from "node:assert/strict";
import { Coins } from "../scripts/logic/coins.mjs";
import { unitPrice } from "../scripts/logic/dnd5e-price.mjs";
import { PriceList } from "../scripts/logic/price-list.mjs";
import { ShopModel } from "../scripts/logic/shop-model.mjs";
import { DND5E_WARES } from "../scripts/integration/dnd5e-wares.mjs";

const purse = (values = {}) => ({ pp: 0, gp: 0, ep: 0, sp: 0, cp: 0, ...values });

test("a purse is counted in copper", () => {
  assert.equal(Coins.total(purse({ pp: 1, gp: 2, ep: 1, sp: 3, cp: 4 })), 1284);
});

test("money comes in as gold, silver and copper", () => {
  assert.deepEqual(Coins.add(purse({ pp: 1 }), 1234), purse({ pp: 1, gp: 12, sp: 3, cp: 4 }));
});

test("paying takes small coins first", () => {
  assert.deepEqual(Coins.remove(purse({ gp: 5, sp: 12, cp: 3 }), 103), purse({ gp: 5, sp: 2 }));
});

test("paying breaks a larger coin and returns change", () => {
  assert.deepEqual(Coins.remove(purse({ pp: 1 }), 1), purse({ gp: 9, sp: 9, cp: 9 }));
  assert.deepEqual(Coins.remove(purse({ ep: 1, gp: 1 }), 60), purse({ sp: 9 }));
});

test("every payment leaves exactly the difference", () => {
  const start = purse({ pp: 1, gp: 3, ep: 3, sp: 4, cp: 7 });
  for (let amount = 0; amount <= Coins.total(start); amount++) {
    const left = Coins.remove(start, amount);
    assert.equal(Coins.total(left), Coins.total(start) - amount);
    assert.ok(Object.values(left).every(n => Number.isInteger(n) && n >= 0));
  }
  assert.throws(() => Coins.remove(start, Coins.total(start) + 1), RangeError);
});

test("a new total changes the purse accordingly", () => {
  assert.equal(Coins.total(Coins.withTotal(purse({ gp: 1 }), 250)), 250);
  assert.equal(Coins.total(Coins.withTotal(purse({ gp: 1 }), 40)), 40);
});

test("item prices are converted to copper, ammunition per piece", () => {
  const price = (value, denomination) => ({ price: { value, denomination } });
  assert.equal(unitPrice({ type: "weapon", system: price(15, "gp") }), 1500);
  assert.equal(unitPrice({ type: "consumable", system: { ...price(1, "gp"), quantity: 20, type: { value: "ammo" } } }), 5);
  assert.equal(unitPrice({ type: "consumable", system: { ...price(5, "sp"), quantity: 5, type: { value: "food" } } }), 50);
  assert.equal(unitPrice({ type: "loot", system: price(0, "gp") }), null);
  assert.equal(unitPrice({ type: "loot", system: {} }), null);
});

test("shop price wins over the list, the list over the item's own price", () => {
  const item = { uuid: "u", name: "Longsword", type: "weapon", itemPrice: 1500 };
  const list = [{ uuid: "u", name: "Longsword", type: "weapon", price: 2000 }];
  assert.equal(PriceList.stockBase([], { ...item, price: null }), 1500);
  assert.equal(PriceList.stockBase(list, { ...item, price: null }), 2000);
  assert.equal(PriceList.stockBase(list, { ...item, price: 900 }), 900);
  assert.equal(PriceList.sellBase([], [], item), 1500);
  assert.equal(PriceList.sellBase(list, [], item), 2000);
});

test("the shop model keeps D&D types and item prices", () => {
  const shop = ShopModel.normalize({ types: { equipment: true, tool: true }, stock: [{ id: "a", itemPrice: 5 }] });
  assert.equal(shop.types.equipment, true);
  assert.equal(shop.stock[0].itemPrice, 5);
});

test("both rule versions have wares for every shop, enough for an instant shop", () => {
  for (const shops of Object.values(DND5E_WARES)) {
    assert.deepEqual(Object.keys(shops), ["anvil", "phial", "sundries", "bowyer", "lantern", "raven"]);
    for (const wares of Object.values(shops)) {
      assert.ok(wares.filter(w => !w[6]).length >= 8);
      assert.ok(wares.filter(w => w[6]).length >= 2);
    }
  }
});
