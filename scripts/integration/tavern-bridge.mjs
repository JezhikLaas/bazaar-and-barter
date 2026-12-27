import { UPSTREAM } from "../constants.mjs";

/** The only place that reads Hearth & Host: its region names, so characters can be placed there too. */
export class TavernBridge {
  static regionNames() {
    const module = game.modules.get(UPSTREAM.HEARTH_ID);
    return module?.active ? (module.api?.regionNames() ?? []) : [];
  }
}
