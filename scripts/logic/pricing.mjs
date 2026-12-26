import { DEFAULT_LEVELS, LEVELS } from "../constants.mjs";

/** Pure price rules. All money values are integers in the smallest denomination. */
export class Pricing {
  /**
   * Factors of one attitude level, sanitized so that selling can never create money:
   * every sell factor stays below the lowest buy factor of the shop.
   * @param {object} levels  Per-level `{buy, sell}` in percent.
   * @param {string} level
   */
  static factors(levels, level) {
    const read = (key, field) => {
      const value = Number(levels?.[key]?.[field]);
      return Number.isFinite(value) && value >= 0 ? value : DEFAULT_LEVELS[key][field];
    };
    const minBuy = Math.max(1, Math.min(...LEVELS.map(key => read(key, "buy"))));
    const key = LEVELS.includes(level) ? level : "neutral";
    return { buy: Math.max(1, read(key, "buy")), sell: Math.min(read(key, "sell"), minBuy - 1) };
  }

  /** @returns {number|null} What the customer pays, or null without a base price. */
  static buyPrice(base, levels, level) {
    if (!Pricing.isPrice(base)) return null;
    return Math.ceil((base * Pricing.factors(levels, level).buy) / 100);
  }

  /** @returns {number|null} What the shop pays; 0 if it refuses or the item is too cheap. */
  static sellPrice(base, levels, level) {
    if (!Pricing.isPrice(base)) return null;
    return Math.floor((base * Pricing.factors(levels, level).sell) / 100);
  }

  static isPrice(value) {
    return Number.isInteger(value) && value > 0;
  }
}
