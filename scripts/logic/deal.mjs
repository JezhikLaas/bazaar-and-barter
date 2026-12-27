/**
 * Pure rules for one deal: wares the customer takes, items the customer gives.
 * `net` is what the customer pays in the smallest denomination; negative means the shop pays.
 */
export class Deal {
  static MAX_QTY = 100;

  /** Clean a selection `[{id, qty}]` from the wire. @returns {object[]|null} Null if it is malformed. */
  static selection(raw = []) {
    if (!Array.isArray(raw) || raw.length > Deal.MAX_QTY) return null;
    const seen = new Set();
    for (const line of raw) {
      if (typeof line?.id !== "string" || seen.has(line.id)) return null;
      if (!Number.isInteger(line.qty) || line.qty < 1 || line.qty > Deal.MAX_QTY) return null;
      seen.add(line.id);
    }
    return raw.map(({ id, qty }) => ({ id, qty }));
  }

  static kind(takes, gives) {
    if (takes.length && gives.length) return "barter";
    return takes.length ? "buy" : "sell";
  }

  /**
   * @param {{unit: number, qty: number}[]} takes
   * @param {{unit: number, qty: number}[]} gives
   */
  static net(takes, gives) {
    const sum = lines => lines.reduce((total, l) => total + l.unit * l.qty, 0);
    return sum(takes) - sum(gives);
  }

  /**
   * The best deal haggling can ever reach. It keeps the rule that a shop sells for more
   * than it pays: wares cost more than the shop would pay for them, and items fetch less
   * than the shop would ask for them.
   * @param {{floor: number, qty: number}[]} takes  `floor`: what the shop pays for that ware.
   * @param {{ceiling: number, qty: number}[]} gives `ceiling`: what the shop asks for that item.
   */
  static minNet(takes, gives) {
    const floor = takes.reduce((total, l) => total + l.floor * l.qty, 0);
    const ceiling = gives.reduce((total, l) => total + l.ceiling * l.qty, 0);
    return floor - ceiling + 1;
  }

  /** "2× Potion, Rope ⇄ Sword" */
  static label(takes, gives) {
    const list = lines => lines.map(l => (l.qty > 1 ? `${l.qty}× ${l.name}` : l.name)).join(", ");
    return takes.length && gives.length ? `${list(gives)} ⇄ ${list(takes)}` : list(takes.length ? takes : gives);
  }
}
