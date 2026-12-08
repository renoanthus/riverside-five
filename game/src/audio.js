// Every sound is synthesised with Web Audio at run time: no sound files, nothing borrowed.
let ctx = null, master = null, crowd = null;

export function initAudio() {
  if (ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  // A soft crowd bed: filtered noise that swells on goals.
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.5;
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.6;
  crowd = ctx.createGain(); crowd.gain.value = 0.04;
  src.connect(bp).connect(crowd).connect(master); src.start();
}

export function setMuted(m) { if (master) master.gain.value = m ? 0 : 0.5; }

function tone(freq, dur, type = 'sine', vol = 0.3, slide = 0) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur);
}

export function playEvent(e) {
  if (!ctx) return;
  switch (e.type) {
    case 'kick': tone(140 + 80 * (e.power || 0.5), 0.09, 'triangle', 0.35, -70); break;
    case 'touch': tone(220, 0.04, 'sine', 0.08); break;
    case 'wall': case 'deflect': tone(110, 0.06, 'square', 0.08, -30); break;
    case 'tackle': tone(90, 0.1, 'sawtooth', 0.12, -40); break;
    case 'save': tone(300, 0.12, 'triangle', 0.2, 200); swell(0.12, 0.8); break;
    case 'whistle': tone(2600, 0.18, 'sine', 0.12); tone(2750, 0.18, 'sine', 0.08); break;
    case 'goal': [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.22), i * 90)); swell(0.35, 2.2); break;
    case 'fulltime': [0, 300, 600].forEach((d) => setTimeout(() => tone(2600, d === 600 ? 0.6 : 0.2, 'sine', 0.14), d)); swell(0.25, 2.5); break;
  }
}

function swell(level, secs) {
  if (!crowd) return;
  const t = ctx.currentTime;
  crowd.gain.cancelScheduledValues(t);
  crowd.gain.setValueAtTime(level, t);
  crowd.gain.linearRampToValueAtTime(0.04, t + secs);
}
