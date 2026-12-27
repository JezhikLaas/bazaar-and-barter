import { TEMPLATE_ROOT } from "../constants.mjs";
import { DaggerheartAdapter as system } from "../integration/daggerheart-adapter.mjs";
import { ModuleSettings } from "../settings.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

// noinspection JSUnusedGlobalSymbols -- Foundry reads the static fields and calls the underscore methods.
/** Mark story items of a character as not for sale (GM). */
export class ItemLocks extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "bazaar-locks",
    classes: ["domla", "bazaar"],
    window: { title: "BAZAAR.Locks.title", icon: "fa-solid fa-lock", resizable: true },
    position: { width: 460, height: 560 }
  };

  static PARTS = { body: { template: `${TEMPLATE_ROOT}/item-locks.hbs`, scrollable: [""] } };

  actorId = null;

  async _prepareContext() {
    const actors = system.playerCharacters();
    const actor = actors.find(a => a.id === this.actorId) ?? actors[0];
    this.actorId = actor?.id ?? null;
    return {
      actors: actors.map(a => ({ id: a.id, name: a.name, selected: a === actor })),
      items: actor ? system.inventory(actor).map(i => ({
        uuid: i.uuid, name: i.name, img: i.img, locked: ModuleSettings.isLocked(i.uuid)
      })) : []
    };
  }

  _onRender(context, options) {
    super._onRender(context, options);
    this.element.querySelector("select")?.addEventListener("change", event => {
      this.actorId = event.currentTarget.value;
      this.render();
    });
    for (const box of this.element.querySelectorAll("input[type=checkbox]")) {
      box.addEventListener("change", () => ModuleSettings.setLocked(box.dataset.uuid, box.checked));
    }
  }
}
