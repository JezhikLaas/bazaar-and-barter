/** Pure constants. No Foundry globals, so the logic modules can be unit tested. */
export const MODULE_ID = "bazaar-and-barter";
export const FLAG_SHOP = "shop";
export const SOCKET = `module.${MODULE_ID}`;

/** Actor flag: region the character is currently in. */
export const PLACE_FLAG = "region";

export const SETTINGS = Object.freeze({
  PRICE_LIST: "priceList",
  LEDGER: "ledger",
  LOCKED_ITEMS: "lockedItems",
  HIDDEN_REGIONS: "hiddenRegions",
  TEMPLATES: "templates",
  REQUESTS: "requests",
  COC_ERA: "cocEra",
  POSITIVE_BARS: "positiveBars",
  NEGATIVE_BARS: "negativeBars"
});

/** Attitude levels, worst first. */
export const LEVELS = Object.freeze(["hostile", "distrustful", "neutral", "friendly", "allied"]);

/** Default factors in percent of the base price. A sell factor of 0 means: the shop does not buy. */
export const DEFAULT_LEVELS = Object.freeze({
  hostile: { buy: 150, sell: 0 },
  distrustful: { buy: 120, sell: 35 },
  neutral: { buy: 100, sell: 50 },
  friendly: { buy: 90, sell: 55 },
  allied: { buy: 80, sell: 60 }
});

export const LEDGER_LIMIT = 500;

export const UPSTREAM = Object.freeze({
  SYSTEM_ID: "daggerheart",
  CURRENCY_ID: "daggerheart-currency",
  TRACKERS_ID: "fcb-npc-trackers",
  HEARTH_ID: "hearth-and-host",
  CAMPAIGN_BUILDER_ID: "campaign-builder",
  /** Label prefix of the world compendium the Campaign Builder creates for every setting. */
  CB_PACK_PREFIX: "FCB - ",
  CB_TYPE_FLAG: "campaignBuilderType",
  CB_ENTRY_TYPE: "campaign-builder.entry2",
  CB_CHARACTER_TOPIC: 1
});

export const TEMPLATE_ROOT = `modules/${MODULE_ID}/templates`;
