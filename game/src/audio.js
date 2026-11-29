// Lullock — the sound of the room getting quieter. Everything is synthesised
// with WebAudio at run time; there is no audio file. A low pad of two slow
// detuned sines hums underneath, and each star that rests answers with one
// soft chime. The master gain follows the scene's dim level, so the room
// quiets as the light fades — never a sudden cut, never a loud note.
//
// The context is created on the first user gesture (browsers forbid sound
// before one); until then the game is silent, and the pad fades in slowly.

/** The pad's base volume when the scene is at full light. */
const PAD_GAIN = 0.055;
/** The chime's peak volume, before the dim level scales it down. */
const CHIME_GAIN = 0.16;
/** The pad's two notes, a low fifth apart, slow enough to feel like breathing. */
const PAD_NOTES = [110.0, 164.81];
/** One soft chime per resting star, a slow pentatonic climb, low to high. */
const CHIME_NOTES = [392.0, 440.0, 493.88, 523.25, 587.33];

export function createAudio() {
  let context = null;
  let master = null;
  let padGain = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0;
      master.connect(context.destination);
      padGain = context.createGain();
      padGain.gain.value = 0;
      padGain.connect(master);
      for (let index = 0; index < PAD_NOTES.length; index += 1) {
        const voice = context.createOscillator();
        voice.type = 'sine';
        voice.frequency.value = PAD_NOTES[index];
        // Each voice breathes on its own slow cycle, so the pad never sits still.
        const wobble = context.createOscillator();
        wobble.type = 'sine';
        wobble.frequency.value = 0.05 + index * 0.03;
        const wobbleGain = context.createGain();
        wobbleGain.gain.value = 0.3;
        wobble.connect(wobbleGain);
        wobbleGain.connect(voice.frequency);
        voice.connect(padGain);
        voice.start();
        wobble.start();
      }
      started = true;
      return true;
    } catch {
      context = null;
      return false;
    }
  }

  /** Start the pad after the first gesture, fading it in over four slow seconds. */
  function begin() {
    if (!ensure() || context.state === 'running' && padGain.gain.value > 0) return;
    if (context.state === 'suspended') context.resume();
    const now = context.currentTime;
    padGain.gain.cancelScheduledValues(now);
    padGain.gain.setValueAtTime(padGain.gain.value, now);
    padGain.gain.linearRampToValueAtTime(1, now + 4);
  }

  /** Follow the scene's dim level: quieter as the light fades, smooth, never stepped. */
  function setDim(dim) {
    if (!context || !master) return;
    const target = muted ? 0 : PAD_GAIN * (0.25 + 0.75 * dim);
    master.gain.setTargetAtTime(target, context.currentTime, 1.5);
  }

  /** One soft chime for the star that just rested; `which` is its index, 0 to 4. */
  function chime(which) {
    if (!ensure() || muted) return;
    if (context.state === 'suspended') context.resume();
    const now = context.currentTime;
    const voice = context.createOscillator();
    voice.type = 'sine';
    voice.frequency.value = CHIME_NOTES[which % CHIME_NOTES.length];
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(CHIME_GAIN, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.5);
    voice.connect(gain);
    gain.connect(master);
    voice.start(now);
    voice.stop(now + 3.6);
  }

  function setMuted(value) {
    muted = value;
    if (context && master) {
      master.gain.setTargetAtTime(value ? 0 : PAD_GAIN, context.currentTime, 0.5);
    }
  }

  return { begin, setDim, chime, setMuted, get ready() { return started; } };
}
