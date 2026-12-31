import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { CocMoney } from "../scripts/logic/coc-money.mjs";
import { ShopModel } from "../scripts/logic/shop-model.mjs";
import { OWNERS, STAFF, PICKS } from "../scripts/logic/quick.mjs";
import { COC7_PEOPLE, COC7_PRESETS } from "../scripts/integration/coc7-presets.mjs";

test("typed amounts are read as cents", () => {
  const cases = [["$120", 12000], ["$1,200", 120000], ["1.200 $", 120000], ["0.50", 50], ["12,5", 1250],
    ["$1,234.56", 123456], ["1.234,56", 123456], ["0", 0]];
  for (const [text, cents] of cases) assert.equal(CocMoney.parse(text), cents, text);
});

test("a note on the sheet is never taken for a number", () => {
  for (const text of ["", "200 and a watch", "ca. 50", "1,2,3", "-5", "5/3/2"]) assert.equal(CocMoney.parse(text), null, text);
});

test("what is written can be read again", () => {
  for (const format of ["decimalLeft", "decimalRight"]) {
    for (const cents of [0, 5, 50, 100, 123456, 500000000]) {
      assert.equal(CocMoney.parse(CocMoney.format(cents, { format, symbol: "£" }), "£"), cents);
    }
  }
});

test("values follow Credit Rating like on the sheet", () => {
  const rows = [
    { min: null, max: 0, cashType: "value", cashValue: 0.5, spendingType: "value", spendingValue: 0.5 },
    { min: 10, max: 49, cashType: "multiplier", cashValue: 2, spendingType: "value", spendingValue: 10 }
  ];
  assert.equal(CocMoney.fromRating(rows, 0, "cash"), 50);
  assert.equal(CocMoney.fromRating(rows, 30, "cash"), 6000);
  assert.equal(CocMoney.fromRating(rows, 30, "spending"), 1000);
  assert.equal(CocMoney.fromRating(rows, 99, "cash"), 0);
});

test("purchases up to the spending level are free, payouts are not", () => {
  assert.equal(CocMoney.due(1000, 1000), 0);
  assert.equal(CocMoney.due(1001, 1000), 1001);
  assert.equal(CocMoney.due(-300, 1000), -300);
});

test("the shop model keeps Call of Cthulhu types", () => {
  const shop = ShopModel.normalize({ types: { item: true, book: true } });
  assert.equal(shop.types.item, true);
  assert.equal(shop.types.book, true);
});

test("every ready-made shop has wares and texts for both eras and languages", () => {
  const languages = ["de", "en"].map(l => JSON.parse(readFileSync(new URL(`../lang/${l}.json`, import.meta.url))).BAZAAR.CoC);
  for (const [key, preset] of Object.entries(COC7_PRESETS)) {
    for (const era of ["standard", "modern"]) {
      const wares = preset.wares[era];
      assert.ok(wares.filter(w => !w[6]).length >= PICKS.open, `${key} ${era}`);
      assert.ok(wares.filter(w => w[6]).length >= PICKS.reserved, `${key} ${era}`);
      for (const [source, ware, type] of wares) {
        assert.ok(preset.types.includes(type), `${key}: ${ware}`);
        if (source === "gear") for (const text of languages) assert.ok(text.Ware[ware], ware);
      }
    }
    for (const text of languages) {
      assert.ok(text.Preset[key].name && text.Type[key], key);
      assert.equal(Object.keys(text.Quick.name[key]).length, 8);
    }
    assert.ok(readFileSync(new URL(`../assets/signs/${preset.sign}.svg`, import.meta.url), "utf8").includes("<svg"));
  }
  // Still without a portrait: the owner of the bookshop.
  for (const { sign } of Object.values(COC7_PRESETS)) {
    for (const name of ["exterior", "interior", "staff-01", ...(sign === "coc-bookshop" ? [] : ["owner"])]) {
      assert.ok(existsSync(new URL(`../assets/shops/${sign}/${name}.webp`, import.meta.url)), `${sign}/${name}`);
    }
  }
  assert.equal(COC7_PEOPLE.owners.length, OWNERS.length);
  assert.equal(COC7_PEOPLE.staff.length, STAFF.length);
});
