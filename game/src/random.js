// A tiny seeded random generator (mulberry32): the same seed always lays out
// the same night, so a screenshot staged with ?seed=N is reproducible.
export function createRandom(seed) {
  let a = seed >>> 0;
  return {
    next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(min, max) {
      return min + this.next() * (max - min);
    },
    /** A whole number from min to max, both included. */
    int(min, max) {
      return Math.floor(this.range(min, max + 1));
    },
    /** One item from the list, picked by the same stream. */
    choice(list) {
      return list[Math.floor(this.next() * list.length)];
    },
  };
}
