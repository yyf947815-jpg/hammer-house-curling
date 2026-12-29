// All sound is synthesized with WebAudio — no audio files, no network.
// A filtered-noise slide that follows the stone's speed, granite clicks
// on contact, a brush swish while sweeping, and a small scoring chime.

let ctx = null;
let slideGain = null;
let brushGain = null;

function ensureContext() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return null;
  ctx = new AudioCtor();

  const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  const makeNoiseLoop = (filterType, frequency, q) => {
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
    return gain;
  };
  slideGain = makeNoiseLoop('lowpass', 420, 0.6);   // stone rumbling on ice
  brushGain = makeNoiseLoop('bandpass', 2400, 0.8); // broom on pebbled ice
  return ctx;
}

export function unlockAudio() {
  ensureContext();
}

/** Continuous slide + brush levels, driven each frame by the game. */
export function setSlideSound(speed, sweeping) {
  if (!ctx) return;
  const t = ctx.currentTime;
  slideGain.gain.setTargetAtTime(Math.min(0.16, speed / 2600), t, 0.08);
  brushGain.gain.setTargetAtTime(sweeping && speed > 20 ? 0.07 : 0, t, 0.05);
}

export function playStoneClick(impact) {
  if (!ensureContext()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1900 + Math.min(impact, 300) * 4, t);
  osc.frequency.exponentialRampToValueAtTime(700, t + 0.07);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(Math.min(0.35, 0.06 + impact / 700), t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.1);
}

export function playDeliveryRelease() {
  if (!ensureContext()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(320, t);
  osc.frequency.exponentialRampToValueAtTime(150, t + 0.18);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.22);
}

export function playScoreChime(points) {
  if (!ensureContext()) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.slice(0, Math.min(notes.length, 1 + points)).forEach((freq, i) => {
    const t = ctx.currentTime + i * 0.13;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.55);
  });
}
