// A tiny seeded random generator (mulberry32), so a seed always builds the same
// starfield, craters and planet details — screenshots stay reproducible.

/** Make a generator that returns a float in [0, 1) from an integer seed. */
export function makeRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick a value in [min, max) from a generator. */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** Pick an integer in [min, max] from a generator. */
export function rangeInt(random, min, max) {
  return Math.floor(range(random, min, max + 1));
}

/** Pick one item from an array using a generator. */
export function pick(random, items) {
  return items[Math.floor(random() * items.length)];
}
