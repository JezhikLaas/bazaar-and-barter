/**
 * Entry point. Registers hooks only; all logic lives in dedicated classes.
 * @module main
 */
import { MODULE_ID } from "./constants.mjs";
import { Logger } from "./logger.mjs";
import { ModuleSettings } from "./settings.mjs";
import { EntryPoints } from "./entry-points.mjs";
import { DaggerheartAdapter } from "./integration/daggerheart-adapter.mjs";
import { ShopStore } from "./shop/shop-store.mjs";
import { ShopLibrary } from "./shop/library.mjs";
import { ShopClock } from "./shop/shop-clock.mjs";
import { Net } from "./trade/net.mjs";
import { ShopManager } from "./apps/shop-manager.mjs";
import { PlayerShop } from "./apps/player-shop.mjs";
import { ShopEditor } from "./apps/shop-editor.mjs";

/** Re-render our windows of the given classes, if open. */
function refresh(...classes) {
  for (const app of foundry.applications.instances.values()) {
    if (classes.some(c => app instanceof c)) app.render();
  }
}

Hooks.once("init", () => {
  if (game.system.id !== "daggerheart") {
    Logger.warn("Inactive: only the Daggerheart system is supported so far.");
    return;
  }
  ModuleSettings.register();
  EntryPoints.register();
  game.modules.get(MODULE_ID).api = {
    open: shopId => PlayerShop.open(shopId),
    openManager: () => ShopManager.open(),
    createShop: source => ShopLibrary.create(source),
    createPreset: key => ShopLibrary.create(`preset:${key}`),
    listShops: () => ShopStore.list()
  };
});

Hooks.once("ready", () => {
  if (game.system.id !== "daggerheart") return;
  if (!DaggerheartAdapter.available) {
    ui.notifications.error("BAZAAR.Error.noCurrencyModule", { localize: true });
    return;
  }
  Net.register();

  Hooks.on(`${MODULE_ID}.show`, ({ shopId }) => PlayerShop.open(shopId));
  Hooks.on(`${MODULE_ID}.shopChanged`, () => refresh(PlayerShop, ShopManager));
  Hooks.on(`${MODULE_ID}.requested`, () => {
    if (!game.user.isActiveGM) return;
    ShopManager.open();
  });
  Hooks.on(`${MODULE_ID}.counter`, ({ shopId, itemName }) => {
    ui.notifications.info(game.i18n.format("BAZAAR.Shop.counterArrived", { name: itemName }));
    PlayerShop.open(shopId);
  });
  Hooks.on(`${MODULE_ID}.resolved`, ({ ok, itemName, error }) => {
    const reason = ok ? "" : game.i18n.localize(`BAZAAR.Error.${error}`);
    const text = game.i18n.format(`BAZAAR.Shop.${ok ? "approved" : "declined"}`, { name: itemName, reason });
    ui.notifications[ok ? "info" : "warn"](text);
    refresh(PlayerShop);
  });

  // Edits and trades reach open windows. An open editor must not keep old quantities and save them back.
  Hooks.on("updateJournalEntry", entry => {
    if (!ShopStore.isShop(entry)) return;
    refresh(ShopEditor, ShopManager);
    if (game.user.isActiveGM) {
      game.socket.emit(`module.${MODULE_ID}`, { kind: "event", type: "shopChanged", data: {} });
      refresh(PlayerShop);
    }
  });
  Hooks.on("updateWorldTime", (worldTime, dt) => {
    if (game.user.isActiveGM) ShopClock.tick(worldTime, dt);
  });
  Logger.info("Ready.");
});
