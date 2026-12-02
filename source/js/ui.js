// UI-Helfer: Speicher, Sound, Toasts, Modals
export const $ = (s, root = document) => root.querySelector(s);
export const $$ = (s, root = document) => [...root.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const store = {
  get(k, d) { try { const v = localStorage.getItem('jc.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('jc.' + k, JSON.stringify(v)); } catch { /* egal */ } },
};

// ---------- Sound (synthetisch, keine Dateien) ----------
let actx = null, soundOn = store.get('sound', true);
export function setSound(on) { soundOn = on; store.set('sound', on); setAmbience(ambKind); }
export function isSoundOn() { return soundOn; }
function ac() { if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { actx = null; } } return actx; }
function knock(t0, freq = 180, dur = 0.07, gain = 0.5) {
  const a = ac(); if (!a) return;
  const len = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
  const src = a.createBufferSource(); src.buffer = buf;
  const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq * 6; f.Q.value = 1.2;
  const o = a.createOscillator(); o.frequency.value = freq; o.type = 'sine';
  const og = a.createGain(); og.gain.setValueAtTime(gain * 0.6, t0); og.gain.exponentialRampToValueAtTime(0.001, t0 + dur * 1.5);
  const g = a.createGain(); g.gain.value = gain;
  src.connect(f).connect(g).connect(a.destination); o.connect(og).connect(a.destination);
  src.start(t0); o.start(t0); o.stop(t0 + dur * 1.6);
}
function tone(t0, freq, dur, type = 'sine', gain = 0.15) {
  const a = ac(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.02);
}
export function sound(kind) {
  if (!soundOn) return; const a = ac(); if (!a) return;
  if (a.state === 'suspended') a.resume();
  const t = a.currentTime + 0.01;
  switch (kind) {
    case 'move': knock(t, 170, 0.06, 0.55); break;
    case 'capture': knock(t, 150, 0.07, 0.6); knock(t + 0.06, 210, 0.05, 0.45); break;
    case 'check': knock(t, 160, 0.06, 0.6); tone(t + 0.02, 880, 0.12, 'triangle', 0.06); break;
    case 'clock': knock(t, 420, 0.035, 0.7); break;
    case 'help': tone(t, 523, 0.12, 'triangle', 0.12); tone(t + 0.09, 784, 0.18, 'triangle', 0.12); break;
    case 'bell': // Messing-Tischglocke: „Ding!“
      [[2093, 0.11, 1.6], [3136, 0.05, 1.1], [4700, 0.03, 0.6], [6280, 0.015, 0.4]].forEach(([f, g, d]) => tone(t, f, d, 'sine', g)); break;
    case 'coin': [[2637, 0.08, 0.25], [3520, 0.07, 0.5]].forEach(([f, g, d], i) => tone(t + i * 0.07, f, d, 'square', g * 0.4)); tone(t + 0.07, 5274, 0.4, 'sine', 0.04); break;
    case 'chime': { const f0 = 2600 + Math.random() * 400; [1, 1.5, 2.1, 2.9].forEach((m, k) => tone(t + k * 0.09, f0 * m, 1.8, 'sine', 0.035)); break; }
    case 'wood': knock(t, 260, 0.05, 0.6); knock(t + 0.18, 300, 0.04, 0.4); knock(t + 0.32, 340, 0.03, 0.25); break;
    case 'paper': knock(t, 900, 0.05, 0.25); break;
    case 'gong': // Tempelglocke: tiefer Grundton mit unharmonischen Obertönen, langes Ausklingen
      [[196, 0.14, 4.5], [392.5, 0.06, 3.5], [541, 0.07, 3.0], [1059, 0.035, 2.2], [1610, 0.02, 1.4], [2430, 0.012, 0.9]].forEach(([f, g, d]) => tone(t, f, d, 'sine', g));
      knock(t, 300, 0.05, 0.25); break;
    case 'good': tone(t, 660, 0.1, 'sine', 0.12); tone(t + 0.08, 990, 0.18, 'sine', 0.12); break;
    case 'bad': tone(t, 220, 0.18, 'sawtooth', 0.05); break;
    case 'win': [523, 659, 784, 1046].forEach((f, i) => tone(t + i * 0.1, f, 0.25, 'triangle', 0.1)); break;
    case 'ribbit': {
      const o = a.createOscillator(), g = a.createGain(), lfo = a.createOscillator(), lg = a.createGain();
      o.type = 'sawtooth'; o.frequency.value = 140; lfo.frequency.value = 38; lg.gain.value = 60;
      lfo.connect(lg).connect(o.frequency);
      const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      g.gain.setValueAtTime(0.0001, t + 0.26); g.gain.exponentialRampToValueAtTime(0.08, t + 0.29); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      o.connect(f).connect(g).connect(a.destination); o.start(t); lfo.start(t); o.stop(t + 0.5); lfo.stop(t + 0.5);
      break;
    }
  }
}

// ---------- Toast ----------
let toastTimer = null;
export function toast(msg, ms = 2600) {
  const t = $('#toast'); t.innerHTML = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

// ---------- Modal ----------
export function modal(html, { onClose, wide = false, closable = true } = {}) {
  const m = $('#modal'), card = $('#modalCard');
  card.className = 'card' + (wide ? ' wide' : '');
  card.innerHTML = (closable ? '<button class="x" aria-label="Schließen">×</button>' : '') + html;
  m.classList.remove('hidden');
  const close = () => { m.classList.add('hidden'); card.innerHTML = ''; onClose && onClose(); };
  if (closable) card.querySelector('.x').onclick = close;
  m.onclick = (e) => { if (e.target === m && closable) close(); };
  m._close = close;
  return { card, close };
}
export function closeModal() { const m = $('#modal'); if (m._close && !m.classList.contains('hidden')) m._close(); }
export function modalOpen() { return !$('#modal').classList.contains('hidden'); }

export function fmtClock(ms) {
  ms = Math.max(0, ms);
  if (ms < 10000) return (ms / 1000).toFixed(1);
  const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const today = () => Math.floor(Date.now() / 86400000);

// ---------- Ambiente (leise Hintergrundgeräusche, synthetisch) ----------
let amb = null, ambKind = null, ambOn = store.get('ambience', true);
export function isAmbienceOn() { return ambOn; }
export function setAmbienceOn(on) { ambOn = on; store.set('ambience', on); setAmbience(ambKind); }
function noiseBuffer(a, sec = 3, brown = false) {
  const len = a.sampleRate * sec, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
  return buf;
}
export function setAmbience(kind) {
  ambKind = kind;
  if (amb) { amb.stop(); amb = null; }
  if (!kind || !ambOn || !isSoundOn()) return;
  const a = ac(); if (!a) return;
  if (a.state === 'suspended') a.resume();
  const master = a.createGain(); master.gain.value = 0; master.connect(a.destination);
  master.gain.linearRampToValueAtTime(1, a.currentTime + 2.5);
  const nodes = [], timers = [];
  const loopNoise = (brown, filterType, freq, q, gain) => {
    const src = a.createBufferSource(); src.buffer = noiseBuffer(a, 3, brown); src.loop = true;
    const f = a.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = q;
    const g = a.createGain(); g.gain.value = gain;
    src.connect(f).connect(g).connect(master); src.start(); nodes.push(src); return g;
  };
  const every = (min, max, fn) => { const tick = () => { fn(); timers.push(setTimeout(tick, min + Math.random() * (max - min))); }; timers.push(setTimeout(tick, min)); };
  const burst = (dur, freq, gain, type = 'highpass') => {
    const src = a.createBufferSource(); src.buffer = noiseBuffer(a, dur); const f = a.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = a.createGain(); const t = a.currentTime; g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(master); src.start(t); src.stop(t + dur);
  };
  const chirp = (freq, gain, n = 3) => {
    for (let k = 0; k < n; k++) {
      const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + k * 0.07;
      o.frequency.value = freq; o.type = 'sine'; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      o.connect(g).connect(master); o.start(t); o.stop(t + 0.06);
    }
  };
  if (kind === 'fire') {           // Kaminfeuer im Nebenraum
    loopNoise(true, 'lowpass', 320, 0.7, 0.05);
    every(70, 420, () => burst(0.02 + Math.random() * 0.04, 1800 + Math.random() * 3000, 0.012 + Math.random() * 0.03));
    every(2500, 7000, () => burst(0.12, 600, 0.03, 'bandpass'));
  } else if (kind === 'rain') {    // Regen am Fenster
    loopNoise(false, 'bandpass', 1400, 0.4, 0.022);
    loopNoise(true, 'lowpass', 220, 0.7, 0.035);
    every(120, 700, () => burst(0.015, 3500 + Math.random() * 3000, 0.008 + Math.random() * 0.012));
  } else if (kind === 'pond') {    // Grillen & ferne Frösche
    loopNoise(true, 'lowpass', 300, 0.7, 0.015);
    every(900, 2600, () => chirp(4200 + Math.random() * 500, 0.006 + Math.random() * 0.006, 2 + Math.floor(Math.random() * 3)));
    every(5000, 13000, () => {
      const o = a.createOscillator(), lfo = a.createOscillator(), lg = a.createGain(), g = a.createGain(), f = a.createBiquadFilter(), t = a.currentTime;
      o.type = 'sawtooth'; o.frequency.value = 95 + Math.random() * 40; lfo.frequency.value = 30; lg.gain.value = 25; f.type = 'lowpass'; f.frequency.value = 500;
      lfo.connect(lg).connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.018, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(f).connect(g).connect(master); o.start(t); lfo.start(t); o.stop(t + 0.4); lfo.stop(t + 0.4);
    });
  } else if (kind === 'temple') {  // Wind, Windspiel (Fūrin), ferne Klangschale
    loopNoise(true, 'lowpass', 260, 0.7, 0.03);
    loopNoise(false, 'bandpass', 700, 0.25, 0.004);
    every(6000, 16000, () => { const f0 = 2600 + Math.random() * 900; [1, 1.5, 2.1].forEach((m, k) => { const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + k * 0.12 + Math.random() * 0.05; o.frequency.value = f0 * m; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.008, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6); o.connect(g).connect(master); o.start(t); o.stop(t + 1.7); }); });
    every(25000, 45000, () => { const t = a.currentTime; [[220, 0.012], [552, 0.006], [880, 0.003]].forEach(([f, gg]) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gg, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 6); o.connect(g).connect(master); o.start(t); o.stop(t + 6.1); }); });
  } else if (kind === 'hall') {    // ruhiger großer Raum
    loopNoise(true, 'lowpass', 180, 0.7, 0.025);
    loopNoise(false, 'bandpass', 500, 0.3, 0.004);
  }
  amb = { stop() { timers.forEach(clearTimeout); try { master.gain.cancelScheduledValues(a.currentTime); master.gain.setValueAtTime(master.gain.value, a.currentTime); master.gain.linearRampToValueAtTime(0, a.currentTime + 0.6); } catch { /* egal */ } setTimeout(() => { nodes.forEach((n) => { try { n.stop(); } catch { /* egal */ } }); master.disconnect(); }, 700); } };
}
