// Lullock — a tiny seeded random generator so the sky, the clouds and each
// shard's starting angle are identical on every load with the same seed.
// Screenshots and replays depend on this: no Math.random() anywhere in the game.

// Mulberry32 — small, fast, and good enough for a night sky.
export function makeRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Roll a value in [min, max) from a seeded generator.
export function range(rng, min, max) {
  return min + rng() * (max - min);
}
