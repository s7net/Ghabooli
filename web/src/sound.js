// Small synthesized sounds (Web Audio), so the app ships no audio files.
let ctx;
const ac = () => {
  ctx ??= new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
};

function tone(freq, at, len, { type = 'sine', vol = .18, to } = {}) {
  const c = ac(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + .015);
  g.gain.exponentialRampToValueAtTime(.001, t + len);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + len + .02);
}

const safe = (fn) => (...a) => { try { fn(...a); } catch { /* no audio: stay silent */ } };

// rising two-note chime
export const right = safe(() => { tone(784, 0, .18, { type: 'triangle' }); tone(1175, .1, .35, { type: 'triangle' }); });

// soft falling buzz
export const wrong = safe(() => { tone(220, 0, .28, { type: 'square', vol: .07, to: 150 }); tone(165, .14, .32, { type: 'square', vol: .07, to: 110 }); });

// engine that revs up and settles over `ms`, in step with the car's ease-in-out drive
export const engine = safe((ms) => {
  const c = ac(), t = c.currentTime, s = ms / 1000;
  const o = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(55, t);
  o.frequency.linearRampToValueAtTime(120, t + s * .5);
  o.frequency.linearRampToValueAtTime(60, t + s);
  lp.type = 'lowpass'; lp.frequency.value = 420;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(.16, t + .15);
  g.gain.setValueAtTime(.16, t + s - .3);
  g.gain.linearRampToValueAtTime(0, t + s);
  o.connect(lp).connect(g).connect(c.destination);
  o.start(t); o.stop(t + s + .05);
});
