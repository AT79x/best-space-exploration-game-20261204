// A small seeded random number generator (mulberry32): the same seed gives the
// same belt, which is what makes the screenshot scenes and the play-test
// harness repeatable. Written here from the algorithm's shape, not copied.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick a value in [min, max) from a random function. */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one item from an array; an empty array is a caller bug, not a pick. */
export function pick(random, items) {
  if (items.length === 0) throw new Error('pick: cannot pick from an empty array');
  return items[Math.floor(random() * items.length)];
}
