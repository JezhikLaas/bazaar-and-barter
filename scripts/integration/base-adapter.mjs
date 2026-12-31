/**
 * What all supported game systems have in common. A system adapter adds money, item types and prices.
 * Everything system specific in the module goes through these static members.
 */
export class BaseAdapter {
  /** Item types a shop can trade. */
  static itemTypes = Object.freeze([]);

  /** Item types that pile up in one inventory entry. */
  static stackable = Object.freeze(["consumable", "loot"]);

  /**
   * The coins amounts are typed in, highest first: `{key, label, name, value}`, the value in the
   * smallest denomination.
   */
  static get denominations() {
    return [];
  }

  /** Prefix of the texts of ready-made and instant shops. */
  static textRoot = "BAZAAR";

  /** Whether a player's sale waits for the GM even in a shop that needs no confirmation. */
  static sellingNeedsGM = false;

  /** Error code if the money of a character cannot be handled, else null. */
  static moneyProblem() {
    return null;
  }

  /** The highest price the character can pay. */
  static budget(actor) {
    return this.wealth(actor);
  }

  /** How much of a price (negative: a payout) actually changes the purse. */
  static due(actor, net) {
    return net;
  }

  /** Last resort for buying an item back: what the shop itself knows about that ware. */
  static shopReference() {
    return null;
  }

  static wealthText(actor) {
    return this.formatMoney(this.wealth(actor));
  }

  /** Ready-made shops of the system, if it brings its own. */
  static get presets() {
    return null;
  }

  /** Names of the people in instant shops, `{owners, staff}`; null for the module's own. */
  static get quickPeople() {
    return null;
  }

  /** The document behind a ready-made ware and its own price, if the system sets one. */
  static async presetItem([pack, id]) {
    const item = await fromUuid(`Compendium.${this.id}.${pack}.Item.${id}`);
    return item ? { item, price: null } : null;
  }

  static characters() {
    return game.actors.filter(a => a.type === "character");
  }

  /** Characters at least one player owns, sorted by name. */
  static playerCharacters() {
    return this.characters().filter(a => a.hasPlayerOwner).sort((a, b) => a.name.localeCompare(b.name));
  }

  /** @returns {Item[]} Items a character could sell. */
  static inventory(actor) {
    return actor.items.filter(i => this.itemTypes.includes(i.type));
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

  /** The price an item brings with it, per unit; null if the system has no item prices. */
  static itemPrice() {
    return null;
  }

  /** The price to buy an item of a character back at, if neither shop nor price list name one. */
  static async referencePrice(item) {
    return this.itemPrice(item);
  }

  /** Price list entry for a preset ware of `handfuls`; null if the item's own price is used. */
  static presetPrice() {
    return null;
  }

  static presetWares(key, preset) {
    return preset.wares;
  }

  static presetTypes(key, preset) {
    return preset.types;
  }

  /** Make the copy of an item data ready for a new owner. */
  static prepareCopy(data) {
    data.system = { ...data.system, quantity: 1 };
    if ("equipped" in data.system) data.system.equipped = false;
    return data;
  }

  /**
   * Add one unit of `data` to the actor; consumables and loot stack.
   * @returns {Promise<string>} Id of the item that received the unit.
   */
  static async give(actor, data, sourceUuid) {
    const existing = this.stackable.includes(data.type) && sourceUuid
      ? actor.items.find(i => i.type === data.type && i._stats?.compendiumSource === sourceUuid && i.name === data.name)
      : null;
    if (existing) {
      await existing.update({ "system.quantity": this.quantity(existing) + 1 });
      return existing.id;
    }
    const copy = this.prepareCopy(foundry.utils.deepClone(data));
    delete copy._id;
    delete copy.folder;
    delete copy.ownership;
    if (sourceUuid) copy._stats = { ...copy._stats, compendiumSource: sourceUuid };
    const [created] = await actor.createEmbeddedDocuments("Item", [copy]);
    return created.id;
  }

  /** Give back units the character sold: onto the old stack if it is still there. */
  static async restore(actor, { itemId, data, sourceUuid, qty }) {
    const stackable = this.stackable.includes(data.type);
    let id = stackable && actor.items.get(itemId) ? itemId : null;
    let missing = qty;
    if (!stackable) {
      for (; missing > 0; missing--) await this.give(actor, data, sourceUuid);
      return;
    }
    if (!id) {
      id = await this.give(actor, data, sourceUuid);
      missing--;
    }
    const item = actor.items.get(id);
    if (missing) await item.update({ "system.quantity": this.quantity(item) + missing });
  }

  /** Remove one unit of an item from its actor. */
  static take(item) {
    const quantity = this.quantity(item);
    return quantity > 1 ? item.update({ "system.quantity": quantity - 1 }) : item.delete();
  }
}
