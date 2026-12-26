/** Pure restock rules: wares and till go back to their base values every few days. */
export class Restock {
  /** Refill wares that have a restock quantity (never removes any) and reset the till. Mutates `shop`. */
  static apply(shop) {
    for (const entry of shop.stock) {
      if (entry.restock !== null && entry.qty !== null) entry.qty = Math.max(entry.qty, entry.restock);
    }
    if (shop.cashBase !== null) shop.cash = shop.cashBase;
  }

  /**
   * Apply a due restock. The first call, or a clock turned back, only starts the count.
   * @returns {boolean} Whether `shop` was changed.
   */
  static tick(shop, now, secondsPerDay) {
    if (!shop.restockDays) return false;
    const interval = shop.restockDays * secondsPerDay;
    if (shop.lastRestock === null || now < shop.lastRestock) {
      shop.lastRestock = now;
      return true;
    }
    const periods = Math.floor((now - shop.lastRestock) / interval);
    if (periods < 1) return false;
    Restock.apply(shop);
    shop.lastRestock += periods * interval;
    return true;
  }
}
