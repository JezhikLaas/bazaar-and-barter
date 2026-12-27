import { UPSTREAM } from "../constants.mjs";

/**
 * The only place that knows about Daggerheart and DH-Currency. Adapters for
 * other systems must offer the same static interface.
 */
export class DaggerheartAdapter {
  static get currency() {
    return game.modules.get(UPSTREAM.CURRENCY_ID)?.api;
  }

  static get available() {
    return game.system.id === UPSTREAM.SYSTEM_ID && !!DaggerheartAdapter.currency;
  }

  static formatMoney(value) {
    return DaggerheartAdapter.currency.format(value);
  }

  /** Value of one rule handful in the smallest denomination. */
  static get handful() {
    return DaggerheartAdapter.currency.currency.ruleHandfulValue ?? 10;
  }

  static characters() {
    return game.actors.filter(a => a.type === "character");
  }

  /** Characters at least one player owns, sorted by name. */
  static playerCharacters() {
    return DaggerheartAdapter.characters().filter(a => a.hasPlayerOwner).sort((a, b) => a.name.localeCompare(b.name));
  }

  static wealth(actor) {
    return actor.system.gold.coins;
  }

  static setWealth(actor, value) {
    return actor.update({ "system.gold.coins": value });
  }

  /** @returns {Item[]} Items a character could sell. */
  static inventory(actor) {
    const types = ["weapon", "armor", "consumable", "loot"];
    return actor.items.filter(i => types.includes(i.type));
  }

  static quantity(item) {
    return item.system.quantity ?? 1;
  }

  static isEquipped(item) {
    return item.system.equipped === true;
  }

  /** Where the item came from (compendium or world item), if known. */
  static sourceUuid(item) {
    return item._stats?.compendiumSource ?? null;
  }

  /**
   * Add one unit of `data` to the actor; consumables and loot stack.
   * @returns {Promise<string>} Id of the item that received the unit.
   */
  static async give(actor, data, sourceUuid) {
    const stackable = data.type === "consumable" || data.type === "loot";
    const existing = stackable && sourceUuid
      ? actor.items.find(i => i.type === data.type && i._stats?.compendiumSource === sourceUuid && i.name === data.name)
      : null;
    if (existing) {
      await existing.update({ "system.quantity": DaggerheartAdapter.quantity(existing) + 1 });
      return existing.id;
    }
    const copy = foundry.utils.deepClone(data);
    delete copy._id;
    delete copy.folder;
    delete copy.ownership;
    copy.system = { ...copy.system, quantity: 1 };
    if ("equipped" in copy.system) copy.system.equipped = false;
    if (sourceUuid) copy._stats = { ...copy._stats, compendiumSource: sourceUuid };
    const [created] = await actor.createEmbeddedDocuments("Item", [copy]);
    return created.id;
  }

  /** Give back units the character sold: onto the old stack if it is still there. */
  static async restore(actor, { itemId, data, sourceUuid, qty }) {
    const stackable = data.type === "consumable" || data.type === "loot";
    let id = stackable && actor.items.get(itemId) ? itemId : null;
    let missing = qty;
    if (!stackable) {
      for (; missing > 0; missing--) await DaggerheartAdapter.give(actor, data, sourceUuid);
      return;
    }
    if (!id) {
      id = await DaggerheartAdapter.give(actor, data, sourceUuid);
      missing--;
    }
    const item = actor.items.get(id);
    if (missing) await item.update({ "system.quantity": DaggerheartAdapter.quantity(item) + missing });
  }

  /** Remove one unit of an item from its actor. */
  static take(item) {
    const quantity = DaggerheartAdapter.quantity(item);
    return quantity > 1 ? item.update({ "system.quantity": quantity - 1 }) : item.delete();
  }
}
