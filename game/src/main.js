// Lullock — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast
// one), and the renderer paints what is there. The session moves between
// three screens: title, play and the breathing cue. Nothing here is timed,
// scored or failed: a shard turns as slowly as the player turns it, and the
// room only gets darker and quieter.
//
// ?seed=N fixes the sky and the shards' starting angles. ?shot=start|mid|dim|
// breath (with &seed=N) stages that scene instead of running the loop, paints
// it twice and sets window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { makeRng } from './random.js';
import { createWorld, EVENT_BREATH, EVENT_DONE, EVENT_SETTLED, SCREEN_BREATH, SCREEN_PLAY, SCREEN_TITLE } from './world.js';
import { bindInput, consume, makeInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(makeRng(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = makeInput();
  bindInput(input, canvas, (x, y) => renderer.toField(x, y));
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let dragAngle = null;
  let muted = false;

  // Screen readers (and anyone watching the page's text) hear the screen
  // changes and each star that rests.
  function announce(message) {
    status.textContent = message;
  }

  function begin() {
    audio.begin();
    screen = SCREEN_PLAY;
    announce('Lullock. Click a star, then turn it gently with the arrow keys or by dragging.');
  }

  function restart() {
    world.reset();
    screen = SCREEN_TITLE;
    announce('Lullock. Press Space or click to begin.');
  }

  function handleActions() {
    if (consume(input, 'mute')) {
      muted = !muted;
      audio.setMuted(muted);
      announce(muted ? 'Quiet. The sound is off.' : 'The sound is on.');
    }
    if (!consume(input, 'pressed')) return;
    audio.begin();
    if (screen === SCREEN_TITLE) {
      begin();
      return;
    }
    if (screen === SCREEN_BREATH) {
      if (world.state.breathDone) restart();
      return;
    }
    // In play, a press grabs the shard under the pointer, or lets go of one.
    if (input.pointerX !== null && input.pointerY !== null) {
      world.state.selected = world.shardAt(input.pointerX, input.pointerY);
    }
  }

  /** The pointer's angle around the selected shard while dragging, or null. */
  function readDragAngle() {
    if (!input.pointerDown || input.pointerX === null || input.pointerY === null) return null;
    const selected = world.state.selected;
    if (selected < 0) return null;
    const shard = world.state.shards[selected];
    return Math.atan2(input.pointerY - shard.def.y, input.pointerX - shard.def.x);
  }

  function step() {
    const turn = (input.turnRight ? 1 : 0) - (input.turnLeft ? 1 : 0);
    dragAngle = readDragAngle();
    const events = world.step(STEP, turn, dragAngle, screen);
    if (events & EVENT_SETTLED) {
      const settled = world.state.shards[world.state.lastSettled];
      audio.chime(world.state.settledCount - 1);
      announce(`${settled.def.name} rests. ${world.state.settledCount} of ${world.state.shards.length} stars are resting. The room grows a little darker.`);
    }
    if (events & EVENT_BREATH) {
      screen = SCREEN_BREATH;
      announce('All the stars are resting. Breathe in… breathe out…');
    }
    if (events & EVENT_DONE) {
      announce('Sleep well. Press any key to drift again.');
    }
    audio.setDim(world.state.dim);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    while (accumulator >= STEP) {
      step();
      accumulator -= STEP;
    }
    renderer.draw(world.state, screen);
  }

  // Leaving the tab pauses the session's motion rather than letting the sky drift unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) accumulator = 0;
  });

  announce('Lullock. Press Space or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
