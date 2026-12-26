import { LEVELS } from "../constants.mjs";
import { ShopModel } from "./shop-model.mjs";
import { Pricing } from "./pricing.mjs";

/** Pure checks. Each returns an error code or null. */
export class TradeRules {
  /** Whether a customer of this attitude level gets to see a ware. */
  static visible(entry, level) {
    return !entry.minLevel || LEVELS.indexOf(level) >= LEVELS.indexOf(entry.minLevel);
  }

  static buy({ shop, entry, price, wealth }) {
    if (!shop.open) return "closed";
    if (!entry) return "gone";
    if (entry.qty === 0) return "soldOut";
    if (!Pricing.isPrice(price)) return "noPrice";
    if (wealth < price) return "tooExpensive";
    return null;
  }

  static sell({ shop, item, price, level, levels, locked }) {
    if (!shop.open) return "closed";
    if (!item || item.quantity < 1) return "gone";
    if (locked) return "locked";
    if (!ShopModel.trades(shop, item.type)) return "wrongType";
    if (item.equipped) return "equipped";
    if (Pricing.factors(levels, level).sell <= 0) return "badReputation";
    if (price === null) return "noPrice";
    if (price <= 0) return "worthless";
    if (shop.cash !== null && price > shop.cash) return "noCash";
    return null;
  }
}
