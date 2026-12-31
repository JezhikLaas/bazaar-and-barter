import { MODULE_ID } from "../constants.mjs";
import { OWNERS, STAFF, Quick } from "../logic/quick.mjs";
import { system } from "../integration/system.mjs";
import { Presets } from "./presets.mjs";
import { ShopStore } from "./shop-store.mjs";

/** An open shop in one click, for when the group walks into one nobody prepared. */
export class QuickShop {
  /** One button per trade of the ready-made shops. */
  static choices() {
    return Object.keys(Presets.all).map(key => ({ key, label: `${system.textRoot}.Type.${key}` }));
  }

  /**
   * No opening hours, no till and unlimited stock: nothing to look after.
   * @returns {Promise<string>} Id of the new shop.
   */
  static async create(key, region = "") {
    const preset = Presets.all[key];
    const people = system.quickPeople ?? { owners: OWNERS, staff: STAFF };
    const t = path => game.i18n.localize(`${system.textRoot}.Quick.${path}`);
    const names = new Set(ShopStore.list().map(s => s.shop.name));
    const roll = Quick.compose(system.presetWares(key, preset), Math.random, n => names.has(t(`name.${key}.n${n}`)));
    const wares = roll.wares.map(([pack, id, type, name, handfuls, , minLevel]) =>
      [pack, id, type, name, handfuls, null, minLevel]);
    return ShopStore.create({
      name: t(`name.${key}.n${roll.name}`),
      region,
      description: t(`description.${key}.d${roll.description}`),
      open: true,
      types: Object.fromEntries(system.presetTypes(key, preset).map(type => [type, true])),
      images: { sign: `modules/${MODULE_ID}/assets/signs/${preset.sign ?? key}.svg` },
      owner: { name: people.owners[roll.owner], description: t(`owner.o${roll.owner + 1}`) },
      staff: [{ id: foundry.utils.randomID(), name: people.staff[roll.staff], description: t(`staff.s${roll.staff + 1}`) }],
      stock: await Presets.stock(wares)
    });
  }
}
