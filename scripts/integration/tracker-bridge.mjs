import { SETTINGS, UPSTREAM } from "../constants.mjs";
import { Attitude } from "../logic/attitude.mjs";
import { ModuleSettings } from "../settings.mjs";

/** The only place that reads fcb-npc-trackers. Runs on the GM client. */
export class TrackerBridge {
  static get #api() {
    const module = game.modules.get(UPSTREAM.TRACKERS_ID);
    return module?.active ? module.api : null;
  }

  static get available() {
    return !!TrackerBridge.#api;
  }

  /** @returns {Promise<{key: string, label: string}[]>} NPCs that have at least one tracker. */
  static async npcs() {
    const api = TrackerBridge.#api;
    if (!api) return [];
    const result = new Map();
    for (const tracker of api.list()) {
      const key = api.TrackerMath.npcKey(tracker);
      if (!key || result.has(key)) continue;
      const label = tracker.npcName || (await fromUuid(tracker.npcUuid))?.name || key;
      result.set(key, label);
    }
    return [...result].map(([key, label]) => ({ key, label })).sort((a, b) => a.label.localeCompare(b.label));
  }

  /** @returns {Promise<{trackerPersonal: string|null, trackerGroup: string|null}>} */
  static async levels(npcKey, actor) {
    const api = TrackerBridge.#api;
    const result = { trackerPersonal: null, trackerGroup: null };
    if (!api || !npcKey) return result;
    const positive = Attitude.labels(ModuleSettings.get(SETTINGS.POSITIVE_BARS));
    const negative = Attitude.labels(ModuleSettings.get(SETTINGS.NEGATIVE_BARS));
    for (const tracker of api.list()) {
      if (api.TrackerMath.npcKey(tracker) !== npcKey) continue;
      const bars = tracker.bars.map(b => ({ label: game.i18n.localize(b.label), value: b.value, steps: b.steps }));
      const level = Attitude.levelFromScore(Attitude.score(bars, positive, negative));
      if (!level) continue;
      if (!tracker.pcUuid && !tracker.pcName) result.trackerGroup ??= level;
      else if (await TrackerBridge.#isPc(tracker, actor)) result.trackerPersonal ??= level;
    }
    return result;
  }

  static async #isPc(tracker, actor) {
    const same = name => String(name ?? "").trim().toLowerCase() === actor.name.trim().toLowerCase();
    if (!tracker.pcUuid) return same(tracker.pcName);
    const entry = await fromUuid(tracker.pcUuid);
    const actorId = entry?.pages?.contents[0]?.system?.actorId;
    return actorId ? actorId === actor.uuid : same(entry?.name);
  }
}
