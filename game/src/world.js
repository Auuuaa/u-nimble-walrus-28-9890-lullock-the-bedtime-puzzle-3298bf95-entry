// Lullock — the game's rules and state, with no drawing and no browser in it:
// five star shards to turn until they rest, the scene dimming one step with
// each resting star, and a short breathing cue to close the session. step()
// advances one fixed step and returns what happened as bit flags, so the
// caller can react — chime, announce — without the world knowing about
// screens or sound. Nothing here allocates after createWorld returns.
import {
  BREATH, BREATH_DELAY_SECONDS, DIM_PER_STAR, DIM_TAU_SECONDS,
  FIELD, GRAB_RADIUS, SETTLE_EASE_SECONDS, SETTLE_TOLERANCE,
  SHARDS, TURN_SPEED,
} from './config.js';
import { range } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_BREATH = 'breath';

export const EVENT_SETTLED = 1;
export const EVENT_BREATH = 2;
export const EVENT_DONE = 4;

const TAU = Math.PI * 2;

/** Shortest signed distance between two angles, in (-PI, PI]. */
function angleDelta(from, to) {
  let delta = (to - from) % TAU;
  if (delta > Math.PI) delta -= TAU;
  if (delta <= -Math.PI) delta += TAU;
  return delta;
}

export function createWorld(random) {
  const shards = SHARDS.map((def) => ({
    def,
    angle: 0,
    settled: false,
    settleTime: 0,
    glow: 0,
  }));
  const state = {
    shards,
    selected: -1,
    settledCount: 0,
    dim: 1,
    elapsed: 0,
    breathDelay: 0,
    breathTime: 0,
    breathsDone: 0,
    breathDone: false,
    skyStars: [],
    clouds: [],
    lastSettled: -1,
  };

  function scatterSky() {
    state.skyStars = [];
    for (let index = 0; index < 130; index += 1) {
      state.skyStars.push({
        x: range(random, 0, FIELD.width),
        y: range(random, 0, FIELD.horizonY - 40),
        size: range(random, 0.6, 2.1),
        phase: range(random, 0, TAU),
        speed: range(random, 0.2, 0.7),
      });
    }
    state.clouds = [];
    for (let index = 0; index < 3; index += 1) {
      state.clouds.push({
        x: range(random, 0, FIELD.width),
        y: range(random, 90, 320),
        width: range(random, 220, 380),
        speed: range(random, 3, 7),
      });
    }
  }

  function reset() {
    scatterSky();
    for (let index = 0; index < shards.length; index += 1) {
      const shard = shards[index];
      // Start each shard turned away from rest by a good margin, so every
      // shard is a real turn and none begins already settled.
      let offset = range(random, 0.9, 2.4);
      if (random() < 0.5) offset = -offset;
      shard.angle = shard.def.rest + offset;
      shard.settled = false;
      shard.settleTime = 0;
      shard.glow = 0;
    }
    state.selected = -1;
    state.settledCount = 0;
    state.dim = 1;
    state.elapsed = 0;
    state.breathDelay = 0;
    state.breathTime = 0;
    state.breathsDone = 0;
    state.breathDone = false;
  }

  /** The shard under a field point, or -1 when the pointer is on open sky. */
  function shardAt(x, y) {
    let best = -1;
    let bestDistance = GRAB_RADIUS;
    for (let index = 0; index < shards.length; index += 1) {
      const shard = shards[index];
      if (shard.settled) continue;
      const dx = x - shard.def.x;
      const dy = y - shard.def.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index;
      }
    }
    return best;
  }

  function settle(shard, index) {
    shard.settled = true;
    shard.settleTime = 0;
    shard.glow = 1;
    state.settledCount += 1;
    state.lastSettled = index;
    state.selected = -1;
    return index;
  }

  /**
   * One fixed step. `turn` is -1, 0 or 1 (held key); `dragAngle` is the
   * pointer's angle around the selected shard while dragging, or null.
   * Returns bit flags: a shard settled, the breathing cue began, or the
   * session finished its breaths.
   */
  function step(dt, turn, dragAngle, screen) {
    let events = 0;
    state.elapsed += dt;

    // The dim level eases toward one step per resting star: smooth, never a jump.
    const targetDim = 1 - state.settledCount * DIM_PER_STAR;
    const rate = 1 - Math.exp(-dt / DIM_TAU_SECONDS);
    state.dim += (targetDim - state.dim) * rate;

    if (screen === SCREEN_BREATH) {
      state.breathTime += dt;
      const cycle = BREATH.inSeconds + BREATH.outSeconds;
      const done = Math.floor(state.breathTime / cycle);
      if (done > state.breathsDone) {
        state.breathsDone = done;
        if (state.breathsDone >= BREATH.count) {
          state.breathDone = true;
          events |= EVENT_DONE;
        }
      }
      return events;
    }

    // A settling shard eases the last of the way into its resting angle.
    for (let index = 0; index < shards.length; index += 1) {
      const shard = shards[index];
      if (!shard.settled) continue;
      if (shard.settleTime < SETTLE_EASE_SECONDS) {
        shard.settleTime = Math.min(SETTLE_EASE_SECONDS, shard.settleTime + dt);
        const t = shard.settleTime / SETTLE_EASE_SECONDS;
        const eased = 1 - (1 - t) * (1 - t);
        shard.angle = shard.def.rest + angleDelta(shard.def.rest, shard.angle) * (1 - eased);
      }
      if (shard.glow > 0) shard.glow = Math.max(0, shard.glow - dt / 3);
    }

    const selected = state.selected;
    if (selected >= 0 && !shards[selected].settled) {
      const shard = shards[selected];
      if (dragAngle !== null && dragAngle !== undefined) {
        shard.angle = dragAngle;
      } else if (turn !== 0) {
        shard.angle += turn * TURN_SPEED * dt;
      }
      if (Math.abs(angleDelta(shard.angle, shard.def.rest)) <= SETTLE_TOLERANCE) {
        // Do not snap: the easing above carries the shard the last of the way
        // into its resting angle over the next second, slow and soft.
        settle(shard, selected);
        events |= EVENT_SETTLED;
      }
    }

    if (state.settledCount === shards.length) {
      state.breathDelay += dt;
      if (state.breathDelay >= BREATH_DELAY_SECONDS) events |= EVENT_BREATH;
    }
    return events;
  }

  reset();
  return { state, reset, step, shardAt, settle };
}
