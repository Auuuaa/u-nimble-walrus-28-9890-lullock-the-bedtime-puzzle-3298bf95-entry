// Lullock — keyboard and mouse input. One object holds the live state; the
// game reads it every frame and never touches the DOM events itself. The
// pointer's field position is kept in playfield coordinates, converted by the
// renderer, so a click lands on the shard under it at any window size.

export function makeInput() {
  return {
    turnLeft: false, // ArrowLeft / A — turn the chosen shard gently one way
    turnRight: false, // ArrowRight / D — turn it gently the other way
    pointerX: null, // playfield x of the pointer, or null when it is away
    pointerY: null,
    pointerDown: false,
    pressed: false, // a click or a key press this frame — consumed by the game
    mute: false, // M — toggles, consumed by the game
  };
}

const KEYMAP = {
  ArrowLeft: 'turnLeft',
  KeyA: 'turnLeft',
  ArrowRight: 'turnRight',
  KeyD: 'turnRight',
};

export function bindInput(input, element, toField) {
  const down = (event) => {
    const field = KEYMAP[event.code];
    if (field) {
      input[field] = true;
      input.pressed = true;
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyM') input.mute = true;
    if (event.code === 'Space' || event.code === 'Enter') {
      input.pressed = true;
      event.preventDefault();
    }
  };
  const up = (event) => {
    const field = KEYMAP[event.code];
    if (field) input[field] = false;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => {
    input.turnLeft = false;
    input.turnRight = false;
    input.pointerDown = false;
  });

  const track = (event) => {
    const point = toField(event.clientX, event.clientY);
    input.pointerX = point.x;
    input.pointerY = point.y;
  };
  element.addEventListener('pointerdown', (event) => {
    track(event);
    input.pointerDown = true;
    input.pressed = true;
  });
  element.addEventListener('pointermove', track);
  element.addEventListener('pointerup', () => {
    input.pointerDown = false;
  });
  element.addEventListener('pointercancel', () => {
    input.pointerDown = false;
  });
  element.addEventListener('pointerleave', () => {
    input.pointerX = null;
    input.pointerY = null;
  });
}

// The game consumes one-shot flags each frame so a single press fires once.
export function consume(input, field) {
  const value = input[field];
  input[field] = false;
  return value;
}
