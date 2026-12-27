/** Pure dice rolls for a shop made up on the spot. `random` returns [0, 1). */
export const NAMES = 8;
export const DESCRIPTIONS = 2;
/** How many wares for everyone, and how many for good customers only. */
export const PICKS = Object.freeze({ open: 8, reserved: 2 });
export const OWNERS = Object.freeze([
  "Berta Lohmann", "Jost Harder", "Alma Finke", "Korbin Stahl", "Mirela Tann", "Osric Pell",
  "Hanne Durst", "Fenn Abernach", "Ylva Rook", "Tamsin Ode", "Borin Kupferkessel", "Nerys Vale"
]);
export const STAFF = Object.freeze(["Lene", "Tjark", "Ona", "Bero", "Fia", "Malte", "Sefa", "Rurik"]);

export class Quick {
  /** `count` different entries, in the order of the list. */
  static pick(list, count, random) {
    const pool = list.map((value, index) => ({ value, index }));
    const picked = [];
    while (picked.length < count && pool.length) picked.push(...pool.splice(Math.floor(random() * pool.length), 1));
    return picked.sort((a, b) => a.index - b.index).map(p => p.value);
  }

  static below(limit, random) {
    return Math.floor(random() * limit);
  }

  /** A name number from 1 that `taken` does not reject, as long as there is one. */
  static name(random, taken = () => false) {
    const all = Array.from({ length: NAMES }, (_, i) => i + 1);
    const free = all.filter(n => !taken(n));
    const pool = free.length ? free : all;
    return pool[Quick.below(pool.length, random)];
  }

  /** @param {Array[]} wares Preset wares; the seventh field is the minimum level. */
  static compose(wares, random, taken) {
    return {
      name: Quick.name(random, taken),
      description: 1 + Quick.below(DESCRIPTIONS, random),
      owner: Quick.below(OWNERS.length, random),
      staff: Quick.below(STAFF.length, random),
      wares: [
        ...Quick.pick(wares.filter(w => !w[6]), PICKS.open, random),
        ...Quick.pick(wares.filter(w => w[6]), PICKS.reserved, random)
      ]
    };
  }
}
