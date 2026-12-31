// Aurora Curling Club sound engine.
//
// Every sound is synthesised with WebAudio at runtime, so the game ships
// no audio files and stays fully offline. The context is created lazily
// on the first user gesture (unlockAudio) to satisfy autoplay policies,
// and every entry point fails silently when WebAudio is unavailable.

let ctx = null;
let master = null;
let slideNodes = null;

function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(ctx.destination);
  return ctx;
}

// Call from a pointer/key handler so the browser lets audio start.
export function unlockAudio() {
  try {
    const ac = ensureContext();
    if (ac && ac.state === 'suspended') ac.resume();
  } catch (_) { /* audio is decoration; never break the game */ }
}

function noiseBuffer(ac, seconds) {
  const len = Math.max(1, Math.floor(ac.sampleRate * seconds));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

// Continuous granite-on-ice hiss while a stone slides. `speed` is the
// stone's current speed (any positive scale; it is normalised here) and
// `sweeping` brightens the hiss while the sweepers work in front of it.
export function setSlideSound(speed, sweeping) {
  try {
    const ac = ensureContext();
    if (!ac) return;
    if (!slideNodes) {
      const src = ac.createBufferSource();
      src.buffer = noiseBuffer(ac, 2);
      src.loop = true;
      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.7;
      const gain = ac.createGain();
      gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(master);
      src.start();
      slideNodes = { filter, gain };
    }
    const level = Math.min(1, Math.abs(speed || 0) / 260);
    const t = ac.currentTime;
    slideNodes.gain.gain.setTargetAtTime(level * 0.16, t, 0.05);
    slideNodes.filter.frequency.setTargetAtTime(
      650 + level * 900 + (sweeping ? 500 : 0), t, 0.05);
  } catch (_) { /* ignore */ }
}

// Short granite clack when two stones meet; harder hits ring brighter.
export function playStoneClick(impact) {
  try {
    const ac = ensureContext();
    if (!ac) return;
    const strength = Math.min(1, Math.abs(impact || 0.4));
    const t = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer(ac, 0.12);
    const filter = ac.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1400 + strength * 1600;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.05 + strength * 0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    src.connect(filter).connect(gain).connect(master);
    src.start(t);
    const osc = ac.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620 + strength * 380, t);
    osc.frequency.exponentialRampToValueAtTime(310, t + 0.09);
    const og = ac.createGain();
    og.gain.setValueAtTime(0.04 + strength * 0.1, t);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    osc.connect(og).connect(master);
    osc.start(t);
    osc.stop(t + 0.12);
  } catch (_) { /* ignore */ }
}

// Low whoosh as the thrower lets the stone go.
export function playDeliveryRelease() {
  try {
    const ac = ensureContext();
    if (!ac) return;
    const t = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer(ac, 0.5);
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(300, t);
    filter.frequency.exponentialRampToValueAtTime(1200, t + 0.18);
    filter.frequency.exponentialRampToValueAtTime(240, t + 0.45);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.14, t + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
    src.connect(filter).connect(gain).connect(master);
    src.start(t);
  } catch (_) { /* ignore */ }
}

// Two-note bell when an end is scored; bigger scores ring a third note.
export function playScoreChime(points) {
  try {
    const ac = ensureContext();
    if (!ac) return;
    const notes = [880, 1318.5];
    if ((points || 0) >= 3) notes.push(1760);
    notes.forEach((freq, i) => {
      const t = ac.currentTime + i * 0.14;
      const osc = ac.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = ac.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      osc.connect(gain).connect(master);
      osc.start(t);
      osc.stop(t + 0.75);
    });
  } catch (_) { /* ignore */ }
}
