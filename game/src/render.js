// Lullock — drawing only: the world's state and the current screen in, pixels
// out. The 1280x720 playfield is scaled to fit the window and centred, the
// margin filled with the backdrop colour. Everything is drawn in code: the
// night sky, the moon, the drifting clouds, the hills, the star shards and
// the breathing circle. The scene's dim level is one dark veil laid over the
// sky and the stars, so the whole room darkens together, smoothly, and the
// words stay readable because they are drawn after the veil, at an alpha
// that follows the light.
import { BREATH, FIELD, FONT, PALETTE, SHARDS } from './config.js';
import { SCREEN_BREATH, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

const TAU = Math.PI * 2;

/** The moon's place in the sky, and the hills that close the bottom of the scene. */
const MOON = { x: 1090, y: 110, radius: 46 };
const HILLS = [
  { peak: 180, height: 84 },
  { peak: 620, height: 118 },
  { peak: 1060, height: 92 },
];

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  /** Convert a client point to playfield coordinates (for clicks and drags). */
  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) / rect.width * FIELD.width,
      y: (clientY - rect.top) / rect.height * FIELD.height,
    };
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, alpha) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.globalAlpha = alpha === undefined ? 1 : alpha;
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
    context.globalAlpha = 1;
  }

  function drawSky(state) {
    const dim = state.dim;
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.horizonY);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.horizonY + 1);

    // The background stars twinkle slowly, and fade with the dim level.
    for (let index = 0; index < state.skyStars.length; index += 1) {
      const star = state.skyStars[index];
      const twinkle = 0.55 + 0.45 * Math.sin(state.elapsed * star.speed + star.phase);
      context.globalAlpha = 0.75 * twinkle * (0.25 + 0.75 * dim);
      context.fillStyle = PALETTE.star;
      context.beginPath();
      context.arc(star.x, star.y, star.size, 0, TAU);
      context.fill();
    }
    context.globalAlpha = 1;

    // The moon, a soft disc with a darker bite taken out of it.
    context.globalAlpha = 0.25 + 0.75 * dim;
    context.fillStyle = PALETTE.moon;
    context.beginPath();
    context.arc(MOON.x, MOON.y, MOON.radius, 0, TAU);
    context.fill();
    context.globalAlpha = 1;
    context.fillStyle = PALETTE.skyTop;
    context.beginPath();
    context.arc(MOON.x - 18, MOON.y - 10, MOON.radius - 6, 0, TAU);
    context.fill();

    // Clouds drift across the sky, slow and barely there.
    context.fillStyle = PALETTE.horizon;
    for (let index = 0; index < state.clouds.length; index += 1) {
      const cloud = state.clouds[index];
      const x = ((cloud.x + state.elapsed * cloud.speed) % (FIELD.width + 420)) - 210;
      context.globalAlpha = 0.35 * dim;
      context.beginPath();
      context.ellipse(x, cloud.y, cloud.width / 2, 26, 0, 0, TAU);
      context.fill();
      context.beginPath();
      context.ellipse(x + 60, cloud.y + 12, cloud.width / 3, 20, 0, 0, TAU);
      context.fill();
    }
    context.globalAlpha = 1;

    // The hills close the bottom of the scene.
    context.fillStyle = PALETTE.hill;
    context.beginPath();
    context.moveTo(0, FIELD.horizonY);
    for (let index = 0; index <= 64; index += 1) {
      const x = (index / 64) * FIELD.width;
      let y = FIELD.horizonY;
      for (let hill = 0; hill < HILLS.length; hill += 1) {
        const dx = (x - HILLS[hill].peak) / 320;
        y -= HILLS[hill].height * Math.exp(-dx * dx);
      }
      context.lineTo(x, y);
    }
    context.lineTo(FIELD.width, FIELD.height);
    context.lineTo(0, FIELD.height);
    context.closePath();
    context.fill();
  }

  /** Rotate a shard's points by its angle and place them at its centre. */
  function placedPoints(shard) {
    const cos = Math.cos(shard.angle);
    const sin = Math.sin(shard.angle);
    return shard.def.points.map(([px, py]) => ({
      x: shard.def.x + px * cos - py * sin,
      y: shard.def.y + px * sin + py * cos,
    }));
  }

  /** The same shape at its resting angle: the faint ghost the player matches. */
  function ghostPoints(shard) {
    const cos = Math.cos(shard.def.rest);
    const sin = Math.sin(shard.def.rest);
    return shard.def.points.map(([px, py]) => ({
      x: shard.def.x + px * cos - py * sin,
      y: shard.def.y + px * sin + py * cos,
    }));
  }

  function drawShard(state, shard, index) {
    const dim = state.dim;
    const selected = state.selected === index;

    if (!shard.settled) {
      // The ghost: the shape at rest, drawn dotted and faint, with a small
      // dot at each of its stars, so the player can see what to match.
      const ghost = ghostPoints(shard);
      const ghostAlpha = 0.24 * dim + 0.12;
      context.globalAlpha = ghostAlpha;
      context.strokeStyle = PALETTE.ghost;
      context.lineWidth = 1.5;
      context.setLineDash([2, 7]);
      context.beginPath();
      for (let line = 0; line < shard.def.lines.length; line += 1) {
        const [a, b] = shard.def.lines[line];
        context.moveTo(ghost[a].x, ghost[a].y);
        context.lineTo(ghost[b].x, ghost[b].y);
      }
      context.stroke();
      context.setLineDash([]);
      context.fillStyle = PALETTE.ghost;
      for (let point = 0; point < ghost.length; point += 1) {
        context.beginPath();
        context.arc(ghost[point].x, ghost[point].y, 2.5, 0, TAU);
        context.fill();
      }
      context.globalAlpha = 1;
    }

    const points = placedPoints(shard);
    const settled = shard.settled;
    const lineAlpha = settled ? 0.55 : 0.85;
    context.globalAlpha = lineAlpha * (0.3 + 0.7 * dim);
    context.strokeStyle = settled ? PALETTE.goldSoft : PALETTE.line;
    context.lineWidth = selected ? 2.5 : 1.5;
    context.beginPath();
    for (let line = 0; line < shard.def.lines.length; line += 1) {
      const [a, b] = shard.def.lines[line];
      context.moveTo(points[a].x, points[a].y);
      context.lineTo(points[b].x, points[b].y);
    }
    context.stroke();
    context.globalAlpha = 1;

    // Each star: a soft glow, brighter while the shard is settling, then a
    // quiet warm light once it rests.
    for (let point = 0; point < points.length; point += 1) {
      const size = point === 0 ? 5.5 : 4;
      const glow = settled ? 0.35 + shard.glow * 0.65 : 0.7;
      const radius = size * (settled ? 2.6 + shard.glow * 3 : 3.2);
      const halo = context.createRadialGradient(
        points[point].x, points[point].y, 0,
        points[point].x, points[point].y, radius * 2,
      );
      halo.addColorStop(0, settled ? 'rgba(240, 201, 121, 0.85)' : 'rgba(223, 230, 255, 0.8)');
      halo.addColorStop(1, 'rgba(223, 230, 255, 0)');
      context.globalAlpha = glow * (0.3 + 0.7 * dim);
      context.fillStyle = halo;
      context.beginPath();
      context.arc(points[point].x, points[point].y, radius * 2, 0, TAU);
      context.fill();
      context.globalAlpha = 1;
      context.fillStyle = settled ? PALETTE.gold : PALETTE.star;
      context.beginPath();
      context.arc(points[point].x, points[point].y, size, 0, TAU);
      context.fill();
    }

    if (selected) {
      context.globalAlpha = 0.5;
      context.strokeStyle = PALETTE.text;
      context.lineWidth = 1.5;
      context.setLineDash([4, 8]);
      context.beginPath();
      context.arc(shard.def.x, shard.def.y, 78, 0, TAU);
      context.stroke();
      context.setLineDash([]);
      context.globalAlpha = 1;
    }

    if (settled) {
      text(shard.def.name + ' rests', shard.def.x, shard.def.y + 108, 20, PALETTE.goldSoft, 'center', 0.35 + 0.65 * dim);
    }
  }

  /** The dim veil: one dark layer over the sky and stars, never over the words. */
  function drawVeil(state) {
    const darkness = (1 - state.dim) * 0.72;
    if (darkness <= 0) return;
    context.fillStyle = '#04050d';
    context.globalAlpha = darkness;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.globalAlpha = 1;
  }

  /** Five quiet dots at the foot of the screen: one lit per resting star. No numbers. */
  function drawProgress(state) {
    const dim = state.dim;
    const gap = 34;
    const startX = FIELD.width / 2 - ((SHARDS.length - 1) * gap) / 2;
    for (let index = 0; index < SHARDS.length; index += 1) {
      const lit = index < state.settledCount;
      context.globalAlpha = lit ? 0.9 : 0.35;
      context.fillStyle = lit ? PALETTE.gold : PALETTE.muted;
      context.beginPath();
      context.arc(startX + index * gap, FIELD.height - 26, lit ? 6 : 4, 0, TAU);
      context.fill();
    }
    context.globalAlpha = 1;
    text('the stars rest, one by one', FIELD.width / 2, FIELD.height - 46, 17, PALETTE.faint, 'center', 0.5 + 0.5 * dim);
  }

  function drawTitle(state) {
    const dim = state.dim;
    text('Lullock', FIELD.width / 2, 150, 64, PALETTE.text, 'center', 0.95);
    text('the bedtime puzzle that dims you to sleep', FIELD.width / 2, 196, 24, PALETTE.muted, 'center', 0.9);
    text('turn each star until it rests — click a star, then turn it with ← → or drag', FIELD.width / 2, 560, 21, PALETTE.text, 'center', 0.75 + 0.25 * dim);
    text('no score · no timer · nothing to lose · M for quiet', FIELD.width / 2, 592, 18, PALETTE.faint, 'center', 0.7);
    text('press Space or click to begin', FIELD.width / 2, 640, 20, PALETTE.goldSoft, 'center', 0.8);
  }

  function drawHint(state) {
    const dim = state.dim;
    const selected = state.selected >= 0;
    const line = selected
      ? `turning ${state.shards[state.selected].def.name} — ← → or drag, slowly`
      : 'click a star to turn it';
    text(line, FIELD.width / 2, 56, 21, PALETTE.muted, 'center', 0.55 + 0.45 * dim);
  }

  function drawBreath(state) {
    const dim = state.dim;
    const cycle = BREATH.inSeconds + BREATH.outSeconds;
    const inCycle = state.breathTime % cycle;
    const inhaling = inCycle < BREATH.inSeconds;
    const progress = inhaling
      ? inCycle / BREATH.inSeconds
      : (inCycle - BREATH.inSeconds) / BREATH.outSeconds;
    // Ease the circle in and out so the breath never starts or stops abruptly.
    const eased = inhaling
      ? 0.5 - 0.5 * Math.cos(progress * Math.PI)
      : 0.5 + 0.5 * Math.cos(progress * Math.PI);
    const radius = 84 + eased * 92;

    const halo = context.createRadialGradient(
      FIELD.width / 2, 330, 0, FIELD.width / 2, 330, radius * 1.9,
    );
    halo.addColorStop(0, 'rgba(205, 188, 240, 0.28)');
    halo.addColorStop(1, 'rgba(205, 188, 240, 0)');
    context.fillStyle = halo;
    context.beginPath();
    context.arc(FIELD.width / 2, 330, radius * 1.9, 0, TAU);
    context.fill();

    context.strokeStyle = PALETTE.breath;
    context.globalAlpha = 0.75;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(FIELD.width / 2, 330, radius, 0, TAU);
    context.stroke();
    context.globalAlpha = 1;

    if (state.breathDone) {
      text('sleep well', FIELD.width / 2, 330, 44, PALETTE.text, 'center', 0.95);
      text('the stars have all gone to rest', FIELD.width / 2, 380, 22, PALETTE.muted, 'center', 0.85);
      text('press any key to drift again', FIELD.width / 2, 560, 20, PALETTE.goldSoft, 'center', 0.8);
    } else {
      text(inhaling ? 'breathe in…' : 'breathe out…', FIELD.width / 2, 330, 40, PALETTE.text, 'center', 0.9);
      const breathNumber = Math.min(state.breathsDone + 1, BREATH.count);
      text(`slow breath ${breathNumber} of ${BREATH.count}`, FIELD.width / 2, 560, 20, PALETTE.muted, 'center', 0.7);
    }
    void dim;
  }

  /** Paint one frame: the sky, the shards, the veil, then the words for the screen. */
  function draw(state, screen) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state);
    if (screen !== SCREEN_BREATH) {
      for (let index = 0; index < state.shards.length; index += 1) {
        drawShard(state, state.shards[index], index);
      }
    }
    drawVeil(state);
    if (screen === SCREEN_TITLE) {
      drawTitle(state);
    } else if (screen === SCREEN_BREATH) {
      drawBreath(state);
    } else if (screen === SCREEN_PLAY) {
      drawHint(state);
      drawProgress(state);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toField };
}
