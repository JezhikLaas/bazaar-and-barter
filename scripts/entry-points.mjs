import { MODULE_ID } from "./constants.mjs";
import { ShopManager } from "./apps/shop-manager.mjs";
import { PlayerShop } from "./apps/player-shop.mjs";

// noinspection JSUnusedGlobalSymbols -- Foundry calls onChange.
/** The button in the token controls: the manager for GMs, the open shops for players. */
export class EntryPoints {
  static register() {
    Hooks.on("getSceneControlButtons", controls => {
      const tools = controls.tokens?.tools;
      if (!tools) return;
      tools[MODULE_ID] = {
        name: MODULE_ID,
        order: Object.keys(tools).length,
        title: game.user.isGM ? "BAZAAR.Manager.title" : "BAZAAR.Shop.title",
        icon: "fa-solid fa-store",
        button: true,
        visible: true,
        onChange: () => (game.user.isGM ? ShopManager.open() : PlayerShop.open())
      };
    });
  }
}
