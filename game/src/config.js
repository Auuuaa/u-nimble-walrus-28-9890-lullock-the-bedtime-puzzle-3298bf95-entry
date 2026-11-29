// Lullock — every tuning number and colour in one place. The playfield is a
// fixed 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size. The palette is a low-contrast dusk: deep
// indigo, soft lavender and warm candle-gold, readable even at the dimmest.

export const FIELD = { width: 1280, height: 720, horizonY: 596 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** How far a shard may turn, in radians per second, when held on a key: slow on purpose. */
export const TURN_SPEED = 0.55;

/** How close, in radians, a shard must be to its resting angle before it settles. */
export const SETTLE_TOLERANCE = 0.14;

/** Seconds a settling shard takes to ease into its resting angle. */
export const SETTLE_EASE_SECONDS = 1.2;

/** How much light each resting star takes from the scene: five stars, 0.35 left at the end. */
export const DIM_PER_STAR = 0.13;

/** Seconds the dim level takes to catch up to its target (exponential approach). */
export const DIM_TAU_SECONDS = 2.5;

/** Seconds of quiet after the last star rests before the breathing cue begins. */
export const BREATH_DELAY_SECONDS = 2.5;

/** One slow breath: seconds in, seconds out. */
export const BREATH = { inSeconds: 5, outSeconds: 5, count: 3 };

/** Radius, in field pixels, inside which a click grabs a shard. */
export const GRAB_RADIUS = 86;

export const PALETTE = {
  backdrop: '#070a16',
  skyTop: '#131a33',
  skyBottom: '#232c4d',
  horizon: '#2c3557',
  hill: '#0d1122',
  moon: '#f2e8c9',
  star: '#dfe6ff',
  gold: '#f0c979',
  goldSoft: '#c9a86a',
  line: '#8fa0d6',
  ghost: '#7d8cc4',
  text: '#e8e4f2',
  muted: '#a9a8c4',
  faint: '#7d7c96',
  breath: '#cdbcf0',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/**
 * The five star shards. Each is a little constellation of its own: the points
 * are offsets from the shard's centre, the lines join them in order, and the
 * resting angle is the one the player turns the shard toward. The ghost outline
 * the renderer draws is this same shape at its resting angle, so the puzzle is
 * a gentle matching game, never a guess.
 */
export const SHARDS = [
  {
    name: 'the Lantern',
    x: 300, y: 250,
    points: [[-52, -18], [-16, 6], [14, -22], [44, 14], [10, 34]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 1]],
    rest: 0.35,
  },
  {
    name: 'the Cradle',
    x: 640, y: 280,
    points: [[-58, -8], [-28, 22], [4, 26], [34, 12], [56, -16]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4]],
    rest: -0.5,
  },
  {
    name: 'the Feather',
    x: 980, y: 270,
    points: [[-46, 30], [-18, -6], [6, -30], [30, -8], [48, 18]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [1, 3]],
    rest: 0.9,
  },
  {
    name: 'the Kettle',
    x: 430, y: 430,
    points: [[-50, 12], [-20, -24], [12, -28], [40, -4], [52, 26], [8, 30]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]],
    rest: -1.1,
  },
  {
    name: 'the Moth',
    x: 830, y: 450,
    points: [[-44, -26], [-8, -34], [20, -10], [46, -22], [30, 16], [-6, 26]],
    lines: [[0, 1], [1, 2], [2, 3], [2, 4], [4, 5], [5, 0]],
    rest: 0.6,
  },
];
