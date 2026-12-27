import { MODULE_ID } from "../constants.mjs";
import { OWNERS, STAFF, Quick } from "../logic/quick.mjs";
import { Presets, PRESETS } from "./presets.mjs";
import { ShopStore } from "./shop-store.mjs";

/** An open shop in one click, for when the group walks into one nobody prepared. */
export class QuickShop {
  /** One button per trade of the ready-made shops. */
  static choices() {
    return Object.keys(PRESETS).map(key => ({ key, label: `BAZAAR.Type.${key}` }));
  }

  /**
   * No opening hours, no till and unlimited stock: nothing to look after.
   * @returns {Promise<string>} Id of the new shop.
   */
  static async create(key, region = "") {
    const preset = PRESETS[key];
    const t = path => game.i18n.localize(`BAZAAR.Quick.${path}`);
    const names = new Set(ShopStore.list().map(s => s.shop.name));
    const roll = Quick.compose(preset.wares, Math.random, n => names.has(t(`name.${key}.n${n}`)));
    const wares = roll.wares.map(([pack, id, type, name, handfuls, , minLevel]) =>
      [pack, id, type, name, handfuls, null, minLevel]);
    return ShopStore.create({
      name: t(`name.${key}.n${roll.name}`),
      region,
      description: t(`description.${key}.d${roll.description}`),
      open: true,
      types: Object.fromEntries(preset.types.map(type => [type, true])),
      images: { sign: `modules/${MODULE_ID}/assets/signs/${key}.svg` },
      owner: { name: OWNERS[roll.owner], description: t(`owner.o${roll.owner + 1}`) },
      staff: [{ id: foundry.utils.randomID(), name: STAFF[roll.staff], description: t(`staff.s${roll.staff + 1}`) }],
      stock: await Presets.stock(wares)
    });
  }
}
