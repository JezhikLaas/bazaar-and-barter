/**
 * Entry point. Registers hooks only; all logic lives in dedicated classes.
 * @module main
 */
import { MODULE_ID, SETTINGS } from "./constants.mjs";
import { Logger } from "./logger.mjs";
import { ModuleSettings } from "./settings.mjs";
import { EntryPoints } from "./entry-points.mjs";
import { DaggerheartAdapter } from "./integration/daggerheart-adapter.mjs";
import { ShopStore } from "./shop/shop-store.mjs";
import { ShopLibrary } from "./shop/library.mjs";
import { ShopClock } from "./shop/shop-clock.mjs";
import { QuickShop } from "./shop/quick-shop.mjs";
import { Regions } from "./logic/regions.mjs";
import { Net } from "./trade/net.mjs";
import { RequestStore } from "./trade/request-store.mjs";
import { TradeService } from "./trade/trade-service.mjs";
import { ShopManager } from "./apps/shop-manager.mjs";
import { PlayerShop } from "./apps/player-shop.mjs";
import { ShopEditor } from "./apps/shop-editor.mjs";

/** GM: work through the players' inboxes. */
async function processInboxes(users = game.users) {
  if (!game.user.isActiveGM) return;
  for (const user of users) {
    await TradeService.processInbox(user.id).catch(error => Logger.error("Inbox failed.", error));
  }
}

/** Player: show what happened to requests while away. */
async function showNews() {
  if (game.user.isGM) return;
  const read = new Set(RequestStore.inbox(game.user.id).filter(e => e.type === "dismiss").map(e => e.requestId));
  for (const record of Object.values(RequestStore.book).filter(r => r.userId === game.user.id)) {
    if (record.status === "result" && !read.has(record.id)) {
      Hooks.callAll(`${MODULE_ID}.resolved`, record);
      await Net.request("dismiss", { id: record.id }).catch(error => Logger.warn("Dismiss failed.", error));
    } else if (record.status === "open" && record.counter !== null) {
      ui.notifications.info(game.i18n.format("BAZAAR.Shop.counterArrived", { name: record.itemName }));
    }
  }
}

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
  // noinspection JSUnusedGlobalSymbols -- the API is called by macros and other modules.
  game.modules.get(MODULE_ID).api = {
    open: shopId => PlayerShop.open(shopId),
    openManager: () => ShopManager.open(),
    createShop: source => ShopLibrary.create(source),
    createPreset: key => ShopLibrary.create(`preset:${key}`),
    createQuick: (kind, region) => QuickShop.create(kind, region),
    listShops: () => ShopStore.list(),
    // Hidden regions and character places, shared with Hearth & Host.
    places: {
      hiddenRegions: () => [...ModuleSettings.hiddenRegions],
      setRegionHidden: async (region, hide) => {
        await ModuleSettings.setRegionHidden(region, hide);
        TradeService.emit("shopChanged");
      },
      placeOf: actor => TradeService.place(actor),
      setPlace: async (actor, region) => {
        await TradeService.setPlace(actor, region);
        TradeService.emit("shopChanged");
      },
      regionNames: () => Regions.names(ShopStore.list().map(s => s.shop))
    }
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
    PlayerShop.open(shopId, { inside: true });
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
  // Requests outlive reloads: pick up the inboxes now, whenever one changes, and when this GM takes over.
  Hooks.on("updateUser", (user, changes) => {
    if (!changes.flags?.[MODULE_ID]) return;
    if (user.isSelf) refresh(PlayerShop);
    processInboxes([user]);
  });
  Hooks.on("userConnected", () => {
    processInboxes();
    refresh(PlayerShop);
  });
  // The first write of a world setting creates it.
  for (const hook of ["createSetting", "updateSetting"]) {
    Hooks.on(hook, setting => {
      if (setting.key === `${MODULE_ID}.${SETTINGS.REQUESTS}`) refresh(PlayerShop, ShopManager);
    });
  }
  processInboxes().then(() => {
    if (game.user.isActiveGM && RequestStore.open().length) ShopManager.open();
  });
  showNews();
  Logger.info("Ready.");
});
