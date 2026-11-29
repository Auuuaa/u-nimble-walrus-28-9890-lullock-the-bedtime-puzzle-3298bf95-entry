// Lullock — the screenshot scenes behind ?shot=start|mid|dim|breath. Each one
// plays the real rules forward from a fresh world, settling stars by turning
// them the way a player would, so every frame is what a real session looks
// like and the same seed always gives the same frame. The scenes mirror the
// session as it goes: bright at the start, dimmer in the middle, nearly dark
// at the end, and the closing breathing cue.
import { BREATH, STEP } from './config.js';
import { EVENT_BREATH, EVENT_SETTLED, SCREEN_BREATH, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

/** Turn a shard toward its rest angle one step at a time, as a slow player would. */
function turnToward(world, index, maxSteps) {
  const shard = world.state.shards[index];
  for (let step = 0; step < maxSteps; step += 1) {
    const delta = shard.def.rest - shard.angle;
    const wrapped = ((delta + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    const direction = wrapped > 0 ? 1 : -1;
    const events = world.step(STEP, direction, null, SCREEN_PLAY);
    if (events & EVENT_SETTLED) return true;
  }
  return shard.settled;
}

/** Let the dim level catch up to its target after stars have settled. */
function letDimSettle(world, seconds) {
  for (let step = 0; step < seconds / STEP; step += 1) {
    world.step(STEP, 0, null, SCREEN_PLAY);
  }
}

/**
 * Set `world` to the named scene (start, mid, dim or breath; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'mid' && name !== 'dim' && name !== 'breath') {
    return { screen: SCREEN_TITLE };
  }
  const count = name === 'mid' ? 2 : world.state.shards.length;
  for (let index = 0; index < count; index += 1) {
    world.state.selected = index;
    turnToward(world, index, 60 * 30);
    world.state.selected = -1;
  }
  // The settling glow and the dim level need a few seconds to arrive.
  letDimSettle(world, 6);
  if (name === 'breath') {
    // Skip the quiet pause and open the breathing cue mid-inhale, on the
    // second breath, so the circle reads at a glance.
    world.state.breathTime = (BREATH.inSeconds + BREATH.outSeconds) + BREATH.inSeconds * 0.55;
    world.state.breathsDone = 1;
    world.state.dim = 0.35;
    return { screen: SCREEN_BREATH };
  }
  if (name === 'dim') world.state.dim = 0.35;
  return { screen: SCREEN_PLAY };
}
