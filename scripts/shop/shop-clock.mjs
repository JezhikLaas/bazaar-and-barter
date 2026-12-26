import { Hours } from "../logic/hours.mjs";
import { Restock } from "../logic/restock.mjs";
import { ShopStore } from "./shop-store.mjs";

/** Connects game time to opening hours and restocking. Runs on the active GM. */
export class ShopClock {
  static #units() {
    const days = game.time.calendar?.days ?? {};
    const secondsPerMinute = days.secondsPerMinute ?? 60;
    const minutesPerHour = days.minutesPerHour ?? 60;
    const day = (days.hoursPerDay ?? 24) * minutesPerHour;
    return { secondsPerMinute, minutesPerHour, day, secondsPerDay: day * secondsPerMinute };
  }

  static minuteOfDay(worldTime = game.time.worldTime) {
    const { minutesPerHour } = ShopClock.#units();
    const time = game.time.calendar.timeToComponents(worldTime);
    return time.hour * minutesPerHour + time.minute;
  }

  /** Whether an automatic shop should be open right now. */
  static isOpenNow(hours) {
    return Hours.isOpenAt(hours, ShopClock.minuteOfDay());
  }

  /** React to the world clock moving by `dt` seconds. */
  static tick(worldTime, dt) {
    const { secondsPerMinute, day, secondsPerDay } = ShopClock.#units();
    const time = {
      before: ShopClock.minuteOfDay(worldTime - dt),
      now: ShopClock.minuteOfDay(worldTime),
      // Count minute boundaries, so many short steps (combat rounds) are not lost.
      elapsed: Math.floor(worldTime / secondsPerMinute) - Math.floor((worldTime - dt) / secondsPerMinute),
      day
    };
    return ShopStore.serialize(async () => {
      for (const { id, shop } of ShopStore.list()) {
        let changed = Restock.tick(shop, worldTime, secondsPerDay);
        const open = Hours.change(shop.hours, time);
        if (open !== null && open !== shop.open) {
          shop.open = open;
          changed = true;
        }
        if (changed) await ShopStore.write(id, shop);
      }
    });
  }
}
