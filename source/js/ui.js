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
export function setSound(on) { soundOn = on; store.set('sound', on); }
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
