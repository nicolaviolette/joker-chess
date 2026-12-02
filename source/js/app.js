// Joker Chess – Hauptsteuerung: Spielmodi, Uhr, Hilfe-Knopf, Coach, Analyse, Online
import { Chess, START_FEN, sqName, typeOf, colorOf, VALUE, pvToSan } from './chess.js';
import { Engine, scoreToWhiteCp, winPct, formatScore } from './engine.js';
import { Table3D } from './scene.js';
import { identifyOpening, bookMoves } from './openings.js';
import { moveMotifs, imbalanceReport, classify, moveLoss, moveAccuracy, explainMistake, describeMove, fig, hanging, diagnoseMistake, GAP_TAGS } from './coach.js';
import { Net } from './net.js';
import { $, $$, esc, store, sound, toast, modal, closeModal, modalOpen, fmtClock, sleep, setSound, isSoundOn, today, setAmbience, isAmbienceOn, setAmbienceOn } from './ui.js';
import { initLearn } from './learn.js';
import { THEMES, themeById, DEFAULT_THEME } from './themes.js';

export const LEVELS = [
  { name: 'Kaulquappe', elo: 400, skill: 0, depth: 1, mpv: 8, temp: 260, blunder: 0.28, book: 0.2, desc: 'Lernt gerade erst, wie die Figuren ziehen.' },
  { name: 'Laubfrosch', elo: 700, skill: 1, depth: 2, mpv: 6, temp: 140, blunder: 0.14, book: 0.4, desc: 'Lässt öfter mal was hängen.' },
  { name: 'Teichfrosch', elo: 1000, skill: 4, depth: 5, mpv: 5, temp: 70, blunder: 0.06, book: 0.6, desc: 'Solider Vereinsanfänger.' },
  { name: 'Ochsenfrosch', elo: 1300, skill: 8, depth: 8, mpv: 4, temp: 38, blunder: 0.025, book: 0.75, desc: 'Sieht einfache Taktik zuverlässig.' },
  { name: 'Pfeilgiftfrosch', elo: 1700, skill: 12, depth: 11, mpv: 3, temp: 16, blunder: 0.008, book: 0.85, desc: 'Starker Vereinsspieler – gefährlich.' },
  { name: 'Froschkönig', elo: 2100, skill: 17, depth: 14, mpv: 2, temp: 6, blunder: 0, book: 0.9, desc: 'Meisterniveau.' },
  { name: 'Frosch-Gott', elo: 2800, skill: 20, depth: 20, movetime: 2500, mpv: 1, temp: 0, blunder: 0, book: 0.9, desc: 'Volle Stockfish-Stärke. Viel Glück.' },
];
const COACH_LEVELS = ['Aus', 'Nur Fehler', 'Normal', 'Lehrer'];
const GAME_MODES = ['frog', 'online', 'local'];
const other = (c) => (c === 'w' ? 'b' : 'w');
const cname = (c) => (c === 'w' ? 'Weiß' : 'Schwarz');

const S = {
  mode: 'menu', game: new Chess(), pos: null, me: 'w', players: { w: { kind: 'me', name: 'Du' }, b: { kind: 'frog', name: 'Professor Quak' } },
  clock: { on: false }, help: { w: 3, b: 3 }, evals: [], judged: {}, cls: {}, fens: [START_FEN], over: null, selected: null, input: null,
  anim: false, frogBusy: false, gameId: 0, level: 2, coach: 2, radar: false, lastOpening: null, leftBook: false, takebacks: 0, reviewPly: 0,
  settings: store.get('settings', { mode: 'frog', level: 2, color: 'w', coach: 2, radar: true, clockOn: false, tw: 10, tb: 10, inc: 5, helpW: 3, helpB: 3, name: 'Spieler' }),
};
let scene, engPlay, engCoach, net = null, learn = null;
const ctx = { S, LEVELS };

// ======================= Start =======================
async function boot() {
  scene = new Table3D($('#stage'), {
    canPick: (sq) => !!(S.input && S.input.canPick && S.input.canPick(sq)),
    onSquareDown, onDrop: (f, t) => { if (!tryUserMove(f, t)) { deselect(); } }, onDragCancel: (sq) => select(sq),
    onClock: (color) => onClockClick(color), onHelp: () => onHelp(), onFrame: positionBubble, onDecor: (n) => onDecor(n),
  });
  scene.resize();
  new ResizeObserver(() => scene.resize()).observe($('#stage'));
  engPlay = new Engine('play'); engCoach = new Engine('coach');
  Object.assign(ctx, { scene, engPlay, engCoach });
  engCoach.ready.then((k) => { $('#engineChip').textContent = k === 'stockfish' ? 'Stockfish 10 bereit' : 'Mini-Engine (offline)'; $('#engineChip').classList.add('ok'); });
  applyTheme(new URLSearchParams(location.search).get('theme') || store.get('theme2', DEFAULT_THEME), false);
  scene.temple.setDarumaEyes(store.get('darumaEyes', 1));
  showPos(S.game);
  scene.setOpponent('frog');
  scene.setClock({ w: 0, b: 0, active: null, enabled: false });
  scene.setHelpVisible(false);
  learn = initLearn(ctx);
  bindUi();
  setInterval(tickClock, 100);
  $('#loading').classList.add('done');
  setTimeout(() => $('#loading').remove(), 900);
  const join = new URLSearchParams(location.search).get('join');
  if (join) openOnline(join); else { say('Quak! Ich bin <b>Professor Quak</b>. Lust auf eine Partie – oder willst du lernen?', { ms: 6000, log: false }); openSetup(); }
  renderIdlePanel();
}

// ======================= Eingabe =======================
function setInput(inp) { S.input = inp; deselect(); }
ctx.setInput = setInput;
function curPos() { return S.input && S.input.pos ? (typeof S.input.pos === 'function' ? S.input.pos() : S.input.pos) : S.game; }
function onSquareDown(sq, canPick) {
  const inp = S.input; if (!inp) return;
  if (inp.onSquare) { inp.onSquare(sq); return; }
  if (S.selected !== null && S.selected !== sq && tryUserMove(S.selected, sq)) return;
  if (canPick) select(sq);
  else { deselect(); if (inp.blocked) { const r = inp.blocked(sq); if (r) toast(r); } }
}
function select(sq) {
  const pos = curPos(); S.selected = sq; scene.setSelected(sq); scene.frogLook(sq);
  scene.showTargets([...new Set(pos.legalMoves({ from: sq }).map((m) => m.to))], pos.board);
}
function deselect() { S.selected = null; scene.setSelected(null); scene.showTargets([]); }
ctx.deselect = deselect;
function tryUserMove(from, to) {
  const inp = S.input; if (!inp || !inp.onMove) return false;
  const pos = curPos();
  if (!inp.canPick(from)) return false;
  const legal = pos.legalMoves({ from }).filter((m) => m.to === to);
  if (!legal.length) return false;
  const uci = sqName(from) + sqName(to);
  deselect();
  if (legal.some((m) => m.promotion)) askPromotion(pos.turn).then((p) => p && inp.onMove(uci + p));
  else inp.onMove(uci);
  return true;
}
function askPromotion(color) {
  return new Promise((res) => {
    const el = $('#promo'); el.classList.remove('hidden');
    const sym = color === 'w' ? { q: '♕', r: '♖', b: '♗', n: '♘' } : { q: '♛', r: '♜', b: '♝', n: '♞' };
    el.innerHTML = '<div class="promo-title">Umwandeln in…</div>' + ['q', 'r', 'b', 'n'].map((p) => `<button data-p="${p}">${sym[p]}</button>`).join('');
    el.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; el.classList.add('hidden'); res(b.dataset.p); };
  });
}

// ======================= Brett =======================
function showPos(pos, last = undefined) {
  scene.setPosition(pos.board); scene.setCapturedFromBoard(pos.board);
  const lm = last === undefined ? pos.historyMoves[pos.historyMoves.length - 1] : last;
  highlight(pos, lm);
}
function highlight(pos, lm) {
  scene.setLastMove(lm ? lm.from : null, lm ? lm.to : null);
  scene.setCheck(pos.inCheck() ? pos.kingSq(pos.turn) : null);
}
async function animateMove(pos, m) {
  await scene.animateMove(m, pos.board);
  highlight(pos, m);
  sound(pos.inCheck() ? 'check' : m.captured ? 'capture' : 'move');
}
Object.assign(ctx, { showPos, animateMove, highlight });

// ======================= Sprechblase =======================
let bubbleQueue = [], bubbleBusyUntil = 0, bubbleHideT = null;
function say(html, { ms, log = true, cls = '', mood, priority = false } = {}) {
  if (!html) return;
  const dur = ms || Math.min(9000, 2600 + html.replace(/<[^>]+>/g, '').length * 42);
  if (log) addLog(html, cls);
  const item = { html, dur, mood };
  if (priority) bubbleQueue.unshift(item); else bubbleQueue.push(item);
  if (bubbleQueue.length > 3) bubbleQueue = bubbleQueue.slice(-3);
  pumpBubble();
}
function pumpBubble() {
  const now = performance.now();
  if (now < bubbleBusyUntil || !bubbleQueue.length) { if (bubbleQueue.length) setTimeout(pumpBubble, bubbleBusyUntil - now + 20); return; }
  const it = bubbleQueue.shift();
  const b = $('#bubble'); b.innerHTML = `<div class="bq">${it.html}</div>`; b.classList.add('show'); bubbleSpot = '';
  bubbleBusyUntil = now + Math.min(it.dur, bubbleQueue.length ? 2200 : it.dur);
  scene.frogTalk(Math.min(2200, it.dur * 0.5));
  if (it.mood) scene.frogMood(it.mood);
  clearTimeout(bubbleHideT); bubbleHideT = setTimeout(() => { b.classList.remove('show'); scene.frogMood('idle'); }, it.dur);
  if (bubbleQueue.length) setTimeout(pumpBubble, bubbleBusyUntil - now + 20);
}
// Die Sprechblase dockt neben/über dem Brett an – nie darauf
let bubbleSpot = '';
function positionBubble() {
  const b = $('#bubble'); if (!b.classList.contains('show')) return;
  const R = scene.boardScreenRect();
  const headerH = 64, pad = 12;
  const left = R.x0 - R.left - pad, right = R.left + R.W - R.x1 - pad, top = R.y0 - headerH - 6;
  let css;
  if (left >= 250) css = { left: R.left + pad, top: headerH + 8, maxWidth: Math.min(380, left - pad), maxHeight: R.H - 90, cls: 'side' };
  else if (right >= 250) css = { left: R.x1 + pad, top: headerH + 8, maxWidth: Math.min(380, right - pad), maxHeight: R.H - 90, cls: 'side' };
  else if (top >= 56) { const w = Math.max(220, Math.min(420, R.W / 2 - 70)); css = { left: R.left + pad, top: headerH + 4, maxWidth: w, maxHeight: top, cls: 'top' }; }
  else css = { left: R.left + pad, top: headerH + 4, maxWidth: Math.min(420, R.W - 24), maxHeight: 64, cls: 'top tiny' };
  const key = JSON.stringify(css);
  if (key === bubbleSpot) return;
  bubbleSpot = key;
  b.style.transform = `translate(${Math.round(css.left)}px, ${Math.round(css.top)}px)`;
  b.style.maxWidth = css.maxWidth + 'px'; b.style.maxHeight = css.maxHeight + 'px';
  b.className = 'show ' + css.cls;
}
function addLog(html, cls = '') {
  const log = $('#coachLog'); if (!log) return;
  const d = document.createElement('div'); d.className = 'logline ' + cls; d.innerHTML = html;
  log.appendChild(d); log.scrollTop = log.scrollHeight;
}
Object.assign(ctx, { say, addLog });

// ======================= Panel =======================
function panel(html, { title = '', sub = '' } = {}) {
  $('#pTitle').innerHTML = title; $('#pSub').innerHTML = sub; $('#pBody').innerHTML = html;
  document.body.classList.add('panel-open');
}
ctx.panel = panel;
function renderIdlePanel() {
  panel(`<div class="idle">
    <p class="lead">Willkommen am Tisch.</p>
    <div class="bigbtns">
      <button class="btn primary" data-act="setup">Neue Partie</button>
      <button class="btn" data-act="learn">Lernen & Trainieren</button>
      <button class="btn" data-act="roadmap">Lernpfad (Buch als Karte)</button>
      <button class="btn" data-act="plan">Dein Trainingsplan</button>
    </div>
    <p class="muted small">Tasten: <kbd>Leertaste</kbd> Uhr drücken · <kbd>H</kbd> Hilfe · <kbd>I</kbd> Ungleichgewichte · <kbd>V</kbd> Ansicht · <kbd>←</kbd><kbd>→</kbd> Züge · Rechte Maustaste: Kamera drehen</p>
  </div>`, { title: 'Joker Chess', sub: 'Professor Quak wartet' });
}

// ======================= Spiel-Setup =======================
function openSetup(tab) {
  const st = S.settings; tab = tab || st.mode || 'frog';
  const suggest = suggestedLevel();
  const lv = LEVELS.map((l, i) => `<button class="lvl ${i === st.level ? 'on' : ''}" data-l="${i}"><b>${l.name}</b><span>~${l.elo}</span>${i === suggest ? '<em>empfohlen</em>' : ''}</button>`).join('');
  const presets = [[1, 0], [3, 2], [5, 0], [10, 0], [10, 5], [15, 10], [30, 0]];
  const { card, close } = modal(`
    <h2>Neue Partie</h2>
    <div class="tabs" id="stTabs">
      <button data-t="frog" class="${tab === 'frog' ? 'on' : ''}">Gegen Professor Quak</button>
      <button data-t="online" class="${tab === 'online' ? 'on' : ''}">Online gegen Freund</button>
      <button data-t="local" class="${tab === 'local' ? 'on' : ''}">Zu zweit am Gerät</button>
    </div>
    <section class="opt only-frog"><label>Stärke des Froschs</label><div class="lvls">${lv}</div><p class="muted small" id="lvDesc">${LEVELS[st.level].desc}</p></section>
    <section class="opt only-frog only-online"><label>Deine Farbe</label>
      <div class="seg" id="colSeg">${[['w', 'Weiß'], ['r', 'Zufall'], ['b', 'Schwarz']].map(([v, t]) => `<button data-v="${v}" class="${st.color === v ? 'on' : ''}">${t}</button>`).join('')}</div></section>
    <section class="opt only-frog"><label>Kommentare von Professor Quak</label>
      <div class="seg" id="coachSeg">${COACH_LEVELS.map((t, i) => `<button data-v="${i}" class="${st.coach === i ? 'on' : ''}">${t}</button>`).join('')}</div>
      <label class="chk"><input type="checkbox" id="radarChk" ${st.radar ? 'checked' : ''}> Gefahren-Radar (zeigt deine hängenden Figuren rot)</label></section>
    <section class="opt"><label class="chk big"><input type="checkbox" id="clockChk" ${st.clockOn ? 'checked' : ''}> Schachuhr (muss nach jedem Zug von Hand gedrückt werden)</label>
      <div id="clockOpts" class="${st.clockOn ? '' : 'dis'}">
        <div class="chips">${presets.map(([m, i]) => `<button class="chip" data-m="${m}" data-i="${i}">${m}+${i}</button>`).join('')}</div>
        <div class="row3"><label>Weiß (Min.)<input type="number" id="tw" min="0.5" max="180" step="0.5" value="${st.tw}"></label>
        <label>Schwarz (Min.)<input type="number" id="tb" min="0.5" max="180" step="0.5" value="${st.tb}"></label>
        <label>Inkrement (Sek.)<input type="number" id="inc" min="0" max="60" value="${st.inc}"></label></div></div></section>
    <section class="opt"><label>Hilfe-Glocke (Stockfish-Vorschläge) – maximal pro Spieler</label>
      <div class="row3"><label>Weiß<select id="hw">${helpOpts(st.helpW)}</select></label><label>Schwarz<select id="hb">${helpOpts(st.helpB)}</select></label><span></span></div></section>
    <section class="opt only-online"><label>Dein Name</label><input type="text" id="nm" maxlength="18" value="${esc(st.name)}">
      <div class="row2"><button class="btn primary" id="hostBtn">Spiel erstellen</button>
      <div class="joinrow"><input type="text" id="joinCode" placeholder="CODE" maxlength="5"><button class="btn" id="joinBtn">Beitreten</button></div></div>
      <p class="muted small" id="onlineInfo">Erstelle ein Spiel und schick deinem Freund den Code. Funktioniert, sobald das Spiel auf einer eigenen Webseite liegt (z.B. Netlify).</p></section>
    <div class="actions not-online"><button class="btn primary big" id="goBtn">Los geht's</button></div>
  `, { wide: true });
  const setTab = (t) => {
    tab = t; $$('#stTabs button', card).forEach((b) => b.classList.toggle('on', b.dataset.t === t));
    card.dataset.tab = t;
  };
  setTab(tab);
  $$('#stTabs button', card).forEach((b) => (b.onclick = () => setTab(b.dataset.t)));
  $$('.lvl', card).forEach((b) => (b.onclick = () => { st.level = +b.dataset.l; $$('.lvl', card).forEach((x) => x.classList.toggle('on', x === b)); $('#lvDesc', card).textContent = LEVELS[st.level].desc; }));
  const seg = (id, key, num) => $$(`#${id} button`, card).forEach((b) => (b.onclick = () => { st[key] = num ? +b.dataset.v : b.dataset.v; $$(`#${id} button`, card).forEach((x) => x.classList.toggle('on', x === b)); }));
  seg('colSeg', 'color'); seg('coachSeg', 'coach', true);
  $('#clockChk', card).onchange = (e) => $('#clockOpts', card).classList.toggle('dis', !e.target.checked);
  $$('.chip', card).forEach((b) => (b.onclick = () => { $('#tw', card).value = b.dataset.m; $('#tb', card).value = b.dataset.m; $('#inc', card).value = b.dataset.i; $('#clockChk', card).checked = true; $('#clockOpts', card).classList.remove('dis'); }));
  const collect = () => {
    st.mode = tab; st.radar = $('#radarChk', card).checked; st.clockOn = $('#clockChk', card).checked;
    st.tw = Math.max(0.5, +$('#tw', card).value || 10); st.tb = Math.max(0.5, +$('#tb', card).value || 10); st.inc = Math.max(0, +$('#inc', card).value || 0);
    st.helpW = $('#hw', card).value === 'inf' ? 'inf' : +$('#hw', card).value; st.helpB = $('#hb', card).value === 'inf' ? 'inf' : +$('#hb', card).value;
    st.name = ($('#nm', card).value || 'Spieler').slice(0, 18);
    store.set('settings', st);
    const color = st.color === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : st.color;
    return { color, clock: { on: st.clockOn, w: st.tw, b: st.tb, inc: st.inc }, help: { w: st.helpW === 'inf' ? Infinity : st.helpW, b: st.helpB === 'inf' ? Infinity : st.helpB } };
  };
  $('#goBtn', card).onclick = async () => {
    const c = collect(); close();
    if (!(await leaveCurrent())) return;
    if (tab === 'frog') newGame({ mode: 'frog', me: c.color, clock: c.clock, help: c.help, level: st.level });
    else newGame({ mode: 'local', me: 'w', clock: c.clock, help: c.help });
  };
  $('#hostBtn', card).onclick = () => { const c = collect(); hostOnline(c, card); };
  $('#joinBtn', card).onclick = () => { collect(); joinOnline($('#joinCode', card).value, card); };
}
function suggestedLevel() {
  const R = store.get('elo', { r: 800, n: 0 }).r + 100;
  let best = 0; LEVELS.forEach((l, i) => { if (Math.abs(l.elo - R) < Math.abs(LEVELS[best].elo - R)) best = i; });
  return best;
}
function helpOpts(v) { return [0, 1, 2, 3, 5, 10, 'inf'].map((n) => `<option value="${n}" ${String(v) === String(n) ? 'selected' : ''}>${n === 'inf' ? 'unbegrenzt' : n}</option>`).join(''); }
ctx.openSetup = openSetup;

async function leaveCurrent() {
  if (GAME_MODES.includes(S.mode) && !S.over && S.game.historyMoves.length > 0) {
    const ok = await confirmBox('Die laufende Partie wird abgebrochen. Weiter?');
    if (!ok) return false;
    if (S.mode === 'online' && net) { net.send({ t: 'resign' }); }
    S.over = { result: '*', reason: 'Abgebrochen' };
  }
  stopAll();
  return true;
}
ctx.leaveCurrent = leaveCurrent;
function stopAll() {
  S.gameId++; engPlay.cancelAll(); engCoach.cancelAll(); scene.frogThink(false); S.frogBusy = false;
  scene.setArrows([]); scene.setMarks([]); deselect();
}
ctx.stopAll = stopAll;
function confirmBox(text, yes = 'Ja', no = 'Abbrechen') {
  return new Promise((res) => {
    let done = false;
    const { card, close } = modal(`<p class="lead">${text}</p><div class="actions"><button class="btn" id="cNo">${no}</button><button class="btn primary" id="cYes">${yes}</button></div>`, { onClose: () => { if (!done) res(false); } });
    $('#cYes', card).onclick = () => { done = true; close(); res(true); };
    $('#cNo', card).onclick = () => { done = true; close(); res(false); };
  });
}
ctx.confirmBox = confirmBox;

// ======================= Partie =======================
function newGame(cfg) {
  stopAll();
  S.mode = cfg.mode; S.game = new Chess(cfg.fen || START_FEN); S.pos = S.game;
  S.me = cfg.me || 'w'; S.level = cfg.level ?? S.level; S.coach = cfg.mode === 'frog' ? S.settings.coach : 0;
  S.radar = cfg.mode !== 'online' && S.settings.radar;
  const nm = S.settings.name || 'Du';
  if (cfg.mode === 'frog') S.players = { [S.me]: { kind: 'me', name: 'Du' }, [other(S.me)]: { kind: 'frog', name: LEVELS[S.level].name } };
  else if (cfg.mode === 'online') S.players = { [S.me]: { kind: 'me', name: nm }, [other(S.me)]: { kind: 'remote', name: cfg.oppName || 'Freund' } };
  else S.players = { w: { kind: 'me', name: 'Weiß' }, b: { kind: 'me', name: 'Schwarz' } };
  S.clock = cfg.clock && cfg.clock.on ? { on: true, w: cfg.clock.w * 60000, b: cfg.clock.b * 60000, inc: (cfg.clock.inc || 0) * 1000, running: null, pending: null, last: performance.now(), cfg: cfg.clock } : { on: false, cfg: cfg.clock };
  S.help = { w: cfg.help.w, b: cfg.help.b }; S.helpCfg = { ...cfg.help };
  S.evals = []; S.judged = {}; S.cls = {}; S.fens = [S.game.fen()]; S.over = null; S.lastOpening = null; S.leftBook = false; S.takebacks = 0; S.hints = null; S.helpUsed = { w: 0, b: 0 };
  S.cfg = cfg;
  scene.setOrientation(cfg.mode === 'local' ? 'w' : S.me);
  scene.setOpponent(cfg.mode === 'frog' ? 'frog' : 'human', 0x3d6fb6);
  scene.resetCaptured(); showPos(S.game, null);
  scene.setHelpVisible(true); updateHelpView(); updateClockView();
  setInput({ pos: () => S.game, canPick: (sq) => canMove() && colorOf(S.game.board[sq]) === S.game.turn, onMove: (uci) => makeMove(uci, 'local'), blocked: blockedReason });
  renderGamePanel();
  if (cfg.mode === 'frog') {
    const greet = [`Quak! Ich bin heute der <b>${LEVELS[S.level].name}</b> (~${LEVELS[S.level].elo}). Du spielst ${cname(S.me)}.`, S.clock.on ? ' Vergiss nicht: Nach deinem Zug <b>Uhr drücken</b> (Leertaste)!' : '', S.help[S.me] > 0 ? ` Die Glocke links gibt dir ${S.help[S.me] === Infinity ? 'unbegrenzt' : S.help[S.me] + '×'} Stockfish-Hilfe.` : ''].join('');
    say(greet, { ms: 6500, mood: 'happy' });
    sound('ribbit');
    if (S.coach > 0) queueEval(0);
  } else if (cfg.mode === 'local') say('Zwei Spieler, ein Brett. Weiß beginnt!', { ms: 3000, log: false });
  nextTurn();
}
ctx.newGame = newGame;
function canMove() {
  if (!GAME_MODES.includes(S.mode) || S.over || S.anim) return false;
  const p = S.players[S.game.turn];
  if (!p || p.kind !== 'me') return false;
  if (S.clock.on && S.clock.pending) return false;
  return true;
}
function blockedReason(sq) {
  if (S.over || !GAME_MODES.includes(S.mode)) return '';
  const p = S.game.board[sq]; if (!p) return '';
  if (S.clock.on && S.clock.pending && S.players[S.clock.pending].kind === 'me') return 'Erst die <b>Uhr drücken</b> (Leertaste oder Knopf an der Uhr)!';
  if (colorOf(p) !== S.game.turn) return '';
  if (S.players[S.game.turn].kind !== 'me') return S.mode === 'online' ? 'Dein Freund ist am Zug.' : 'Der Frosch denkt nach…';
  return '';
}

async function makeMove(uci, source) {
  const before = S.game.clone();
  const m = S.game.move(uci); if (!m) return null;
  const gid = S.gameId;
  S.anim = true; S.hints = null; scene.setArrows([]); scene.setMarks([]); deselect();
  if (source === 'local' && S.mode === 'online') net && net.send({ t: 'move', uci, ply: S.game.historyMoves.length });
  if (S.clock.on) { S.clock.pending = m.color; S.clock.running = m.color; S.clock.last = performance.now(); }
  await animateMove(S.game, m);
  S.anim = false;
  if (gid !== S.gameId) return m;
  S.fens.push(S.game.fen());
  renderMoveList(); updateClockView();
  const ply = S.game.historyMoves.length;
  if (S.mode === 'frog') {
    scene.frogLook(m.to);
    if (S.coach > 0) queueEval(ply);
    openingComment(m);
    if (S.players[m.color].kind === 'frog' && S.coach >= 2) frogMoveComment(before, m);
  }
  if (checkGameOver()) return m;
  if (!S.clock.on) nextTurn();
  else if (S.players[m.color].kind === 'frog') { await sleep(250 + Math.random() * 300); if (gid !== S.gameId || S.over) return m; await scene.frogPressClock(m.color); if (gid === S.gameId && !S.over) pressClock(m.color, 'frog'); }
  else if (S.players[m.color].kind === 'me') { const ply0 = ply; setTimeout(() => { if (gid === S.gameId && S.clock.pending === m.color && S.game.historyMoves.length === ply0) toast('⏱ Uhr drücken nicht vergessen – <kbd>Leertaste</kbd>'); }, 3500); }
  return m;
}
function nextTurn() {
  if (S.over || !GAME_MODES.includes(S.mode)) return;
  const p = S.players[S.game.turn];
  if (p.kind === 'frog') frogTurn();
  else if (p.kind === 'me' && S.radar) showRadar();
  if (S.mode === 'local') updateHelpView();
  renderStatus();
}
function showRadar() {
  const col = S.game.turn, marks = [];
  for (let s = 0; s < 64; s++) { const p = S.game.board[s]; if (p && colorOf(p) === col && hanging(S.game, s)) marks.push({ sq: s, color: 0xff3b30, opacity: 0.45 }); }
  scene.setMarks(marks);
}

// ---------- Uhr ----------
function onClockClick(color) {
  if (!S.clock.on || S.over) return;
  if (S.mode === 'online' && color !== S.me) { toast('Das ist die Uhrseite deines Freundes.'); return; }
  if (S.mode === 'frog' && color !== S.me) { toast('Das ist die Seite des Froschs.'); return; }
  if (S.clock.pending !== color) { toast(S.clock.pending ? 'Gerade muss die andere Seite drücken.' : 'Erst ziehen, dann die Uhr drücken.'); return; }
  pressClock(color, 'local');
}
function pressClock(color, source, times) {
  if (!S.clock.on || S.over) return;
  if (S.clock.pending !== color) return;
  if (times) { S.clock.w = times.w; S.clock.b = times.b; }
  else { applyElapsed(); S.clock[color] += S.clock.inc; }
  S.clock.pending = null; S.clock.running = other(color); S.clock.last = performance.now();
  scene.animateClockPress(color); sound('clock');
  if (source === 'local' && S.mode === 'online') net && net.send({ t: 'press', color, w: S.clock.w, b: S.clock.b });
  updateClockView();
  nextTurn();
}
function applyElapsed() {
  const now = performance.now(), c = S.clock;
  if (c.running) c[c.running] -= now - c.last;
  c.last = now;
}
function tickClock() {
  if (!S.clock.on || S.over || !GAME_MODES.includes(S.mode)) return;
  if (!S.clock.running) return;
  applyElapsed();
  const r = S.clock.running;
  if (S.clock[r] <= 0) {
    S.clock[r] = 0; updateClockView();
    const winner = other(r);
    if (!S.game.canMate(winner)) endGame('1/2-1/2', 'Zeit abgelaufen – aber der Gegner kann nicht mehr mattsetzen');
    else endGame(winner === 'w' ? '1-0' : '0-1', `${S.players[r].name} hat die Zeit überschritten`);
    return;
  }
  updateClockView();
}
function updateClockView() {
  const c = S.clock;
  const names = { w: S.players.w.name, b: S.players.b.name };
  scene.setClock({ w: c.w || 0, b: c.b || 0, active: c.running, enabled: !!c.on && GAME_MODES.includes(S.mode), names, pending: c.pending });
  const hud = $('#hud');
  if (!c.on || !GAME_MODES.includes(S.mode)) { hud.classList.add('hidden'); return; }
  hud.classList.remove('hidden');
  const top = scene.orientation === 'w' ? 'b' : 'w', bot = other(top);
  hud.innerHTML = [top, bot].map((col) => `<div class="hc ${c.running === col ? 'run' : ''} ${c[col] < 20000 ? 'low' : ''}"><span class="dot ${col}"></span><span class="nm">${esc(names[col])}</span><span class="tm">${fmtClock(c[col])}</span>${c.pending === col ? '<span class="press">Uhr drücken!</span>' : ''}</div>`).join('');
}

// ---------- Frosch ----------
async function frogTurn() {
  if (S.frogBusy || S.over) return;
  const gid = S.gameId; S.frogBusy = true; scene.frogThink(true);
  const lvl = LEVELS[S.level]; const fen = S.game.fen(); const t0 = performance.now();
  let uci = null;
  const bm = bookMoves(fen);
  if (bm.length && S.game.historyMoves.length < 16 && Math.random() < lvl.book) uci = bm[Math.floor(Math.random() * bm.length)].uci;
  if (!uci) uci = await pickEngineMove(fen, lvl);
  let think = 500 + Math.random() * 900 + lvl.elo / 4;
  if (S.clock.on) { const left = S.clock[S.game.turn]; think = Math.min(think, left / 40); }
  const rest = think - (performance.now() - t0);
  if (rest > 0) await sleep(rest);
  scene.frogThink(false); S.frogBusy = false;
  if (gid !== S.gameId || S.over || !uci) return;
  await scene.frogReach(sq(uci.slice(0, 2)), sq(uci.slice(2, 4)));
  if (gid !== S.gameId || S.over) return;
  await makeMove(uci, 'frog');
}
async function pickEngineMove(fen, lvl) {
  const res = await engPlay.analyze(fen, { depth: lvl.depth, movetime: lvl.movetime, multipv: lvl.mpv, skill: lvl.skill });
  const legal = new Chess(fen).legalMoves();
  if (!legal.length) return null;
  const toUci = (m) => sqName(m.from) + sqName(m.to) + (m.promotion || '');
  if (Math.random() < lvl.blunder) return toUci(legal[Math.floor(Math.random() * legal.length)]);
  const lines = res.lines.filter((l) => l && l.move);
  if (!lines.length) return res.bestmove || toUci(legal[0]);
  if (!lvl.temp || lines.length === 1) return lines[0].move;
  const sc = (l) => (l.score.mate !== undefined ? (l.score.mate > 0 ? 10000 - l.score.mate : -10000 - l.score.mate) : l.score.cp);
  const best = sc(lines[0]);
  const w = lines.map((l) => Math.exp((sc(l) - best) / lvl.temp));
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lines.length; i++) { r -= w[i]; if (r <= 0) return lines[i].move; }
  return lines[0].move;
}

// ---------- Coach ----------
function queueEval(ply) {
  const gid = S.gameId; const fen = S.fens[ply];
  if (!fen) return;
  const c = new Chess(fen);
  if (c.isCheckmate()) { S.evals[ply] = { cp: c.turn === 'w' ? -10000 : 10000, best: null, pv: [] }; onEval(ply); return; }
  if (c.isStalemate() || c.isInsufficient()) { S.evals[ply] = { cp: 0, best: null, pv: [] }; onEval(ply); return; }
  engCoach.analyze(fen, { depth: 16, movetime: 1200, multipv: 1 }).then((res) => {
    if (gid !== S.gameId) return;
    const l = res.lines[0]; if (!l) return;
    S.evals[ply] = { cp: scoreToWhiteCp(l.score, c.turn), best: l.move, pv: l.pv, depth: l.depth };
    onEval(ply);
  });
}
function onEval(ply) { if (S.mode === 'review') return; tryJudge(ply); tryJudge(ply + 1); renderEvalChip(); }
// Verlust eines Zugs – robust gegen das Rauschen flacher Browser-Analysen
function plyLoss(i) {
  const m = S.game.historyMoves[i - 1], b = S.evals[i - 1], a = S.evals[i];
  if (!m || !b || !a) return 0;
  if (b.best && b.best === m.uci) return 0;                                   // Engine-Zug ist nie ein Fehler
  if (i <= 24 && bookMoves(S.fens[i - 1]).some((x) => x.uci === m.uci)) return 0; // Theorie ist nie ein Fehler
  return Math.max(0, moveLoss(b.cp, a.cp, m.color) - 3);                      // Rausch-Toleranz
}
function tryJudge(i) {
  if (i < 1 || S.judged[i] || !S.evals[i - 1] || !S.evals[i]) return;
  const m = S.game.historyMoves[i - 1]; if (!m) return;
  S.judged[i] = true;
  const loss = plyLoss(i);
  S.cls[i] = { loss, c: classify(loss) };
  renderMoveList();
  if (S.mode === 'frog' && S.players[m.color].kind === 'me' && S.coach > 0) commentMyMove(i, m, loss);
}
function commentMyMove(i, m, loss) {
  const before = S.evals[i - 1], after = S.evals[i];
  const cls = classify(loss);
  const motifs = moveMotifs(new Chess(S.fens[i - 1]), m.uci);
  const top = motifs.find((x) => !x.warn && x.imp >= 20);
  if (cls && (cls.cls !== 'inacc' || S.coach >= 2)) {
    const ex = explainMistake({ fenBefore: S.fens[i - 1], played: m.uci, best: before.best, replyAfter: after.best, cpBefore: before.cp, cpAfter: after.cp, color: m.color });
    let gapNote = '';
    if (cls.cls !== 'inacc') {
      const tags = diagnoseMistake({ fenBefore: S.fens[i - 1], played: m.uci, best: before.best, reply: after.best, cpAfter: after.cp, color: m.color, phase: i < 20 ? 'Eröffnung' : 'Mittelspiel' });
      const t = GAP_TAGS[tags[0]]; if (t) gapNote = `<div class="gapnote">📖 Gemerkt: <b>${esc(t.label)}</b> – kommt nach der Partie in deinen Lernpfad.</div>`;
    }
    say(`<b class="${cls.cls}">${fig(m.san)}${cls.sym} ${cls.label}.</b> ${ex.why} ${ex.better}${gapNote}`, { cls: cls.cls, mood: cls.cls === 'blunder' ? 'oops' : 'surprised' });
    if (before.best && S.game.historyMoves.length === i) {
      const b = before.best; scene.setArrows([{ from: sq(b.slice(0, 2)), to: sq(b.slice(2, 4)), color: 0x2f9e44, opacity: 0.55 }]);
      setTimeout(() => { if (!S.hints) scene.setArrows([]); }, 2600);
    }
  } else if (S.coach >= 2) {
    if (before.best === m.uci && top) say(`<b class="good">✓ ${fig(m.san)}!</b> ${top.text}`, { cls: 'good', mood: 'clap' });
    else if (top) say(top.text);
    else if (before.best === m.uci && S.coach >= 3) say(`<b class="good">✓ ${fig(m.san)}</b> – genau der Stockfish-Zug.`, { cls: 'good', mood: 'clap' });
  }
}
const sq = (s) => 'abcdefgh'.indexOf(s[0]) + (s[1] - 1) * 8;
function openingComment(m) {
  if (S.coach < 2) return;
  const info = identifyOpening(S.game);
  if (info.opening && info.opening.name !== S.lastOpening && info.inBook) {
    S.lastOpening = info.opening.name;
    let txt = `📖 <b>${info.opening.name}</b> <span class="muted">(${info.opening.eco})</span> – ${info.opening.idea}`;
    if (S.players[S.game.turn].kind === 'me') {
      const bm = bookMoves(S.game.fen()).slice(0, 3);
      if (bm.length) txt += `<br>Theorie für dich: ${bm.map((b) => `<b>${fig(b.san)}</b>${b.name ? ' <span class="muted">(' + b.name + ')</span>' : ''}`).join(', ')}`;
    }
    say(txt, { cls: 'book' });
  } else if (!info.inBook && !S.leftBook && S.game.historyMoves.length > 1 && S.lastOpening) {
    S.leftBook = true;
    say(`Wir haben die bekannte Theorie verlassen (nach ${Math.ceil(info.lastBookPly / 2)} Zug${Math.ceil(info.lastBookPly / 2) === 1 ? '' : 'en'}). Ab jetzt zählt der Plan: <b>Welche Ungleichgewichte gibt es?</b> (Taste I)`, { cls: 'book' });
  }
}
function frogMoveComment(before, m) {
  const mot = moveMotifs(before, m.uci);
  const top = mot.find((x) => !x.warn && x.imp >= 40);
  if (top) say(`Quak! ${top.text}`, { mood: 'happy' });
  else if (S.game.inCheck()) scene.frogMood('happy');
  if (S.coach >= 3 && !S.game.inCheck() && !S.over) threatHint();
}
async function threatHint() {
  // Null-Zug: Was würde der Frosch spielen, wenn er nochmal dran wäre?
  const gid = S.gameId, ply = S.game.historyMoves.length;
  const parts = S.game.fen().split(' '); parts[1] = parts[1] === 'w' ? 'b' : 'w'; parts[3] = '-';
  const nf = parts.join(' ');
  try { const t = new Chess(nf); if (t.inCheck(other(t.turn))) return; } catch { return; }
  const res = await engCoach.analyze(nf, { depth: 10, movetime: 400, multipv: 1 });
  if (gid !== S.gameId || S.game.historyMoves.length !== ply) return;
  const l = res.lines[0]; if (!l) return;
  const cpThreat = scoreToWhiteCp(l.score, parts[1]);
  const base = S.evals[ply] ? S.evals[ply].cp : null;
  const frogCol = other(S.me);
  const gain = base === null ? 0 : (frogCol === 'w' ? cpThreat - base : base - cpThreat);
  if (gain >= 150 || (l.score.mate && l.score.mate > 0)) {
    const d = describeMove(nf, l.move);
    say(`⚠ <b>Achtung, ich drohe ${fig(d.san)}</b>${d.text ? ' – ' + d.text : ''}`, { cls: 'warn' });
  }
}

// ---------- Hilfe-Knopf ----------
async function onHelp() {
  if (!GAME_MODES.includes(S.mode)) { toast('Der Hilfe-Knopf funktioniert in Partien.'); return; }
  if (S.over) { toast('Die Partie ist vorbei – nutze die Analyse.'); return; }
  const col = S.mode === 'local' ? S.game.turn : S.me;
  if (S.game.turn !== col || S.players[col].kind !== 'me') { toast('Hilfe gibt es nur, wenn du am Zug bist.'); return; }
  if (S.hints && S.hints.ply === S.game.historyMoves.length) { toast('Die Vorschläge stehen schon auf dem Brett.'); return; }
  if (!(S.help[col] > 0)) { toast('Kein Hilfe-Drücker mehr übrig!'); sound('bad'); return; }
  S.help[col]--; S.helpUsed[col]++; updateHelpView(); scene.animateHelpPress(); sound(scene.helpStyle === 'temple' ? 'gong' : 'bell'); scene.frogMood('surprised');
  if (S.mode === 'online') net && net.send({ t: 'help', color: col, left: S.help[col] === Infinity ? 'inf' : S.help[col] });
  const gid = S.gameId, ply = S.game.historyMoves.length, fen = S.game.fen();
  say(S.mode === 'frog' ? (scene.helpStyle === 'temple' ? 'Die Glocke ruft das Orakel… Moment, ich frage Stockfish.' : 'Ding! Moment, ich frage Stockfish…') : 'Stockfish rechnet…', { ms: 1800 });
  engCoach.cancelAll();
  const res = await engCoach.analyze(fen, { depth: 18, movetime: 2500, multipv: 3 });
  if (S.coach > 0 && !S.evals[ply]) queueEval(ply);
  if (gid !== S.gameId || S.game.historyMoves.length !== ply) return;
  const colors = [0x2f9e44, 0x3b82f6, 0xf2c94c];
  const lines = res.lines.slice(0, 3);
  S.hints = { ply, lines };
  scene.setArrows(lines.map((l, i) => ({ from: sq(l.move.slice(0, 2)), to: sq(l.move.slice(2, 4)), color: colors[i], opacity: i ? 0.6 : 0.85, width: i ? 0.12 : 0.18 })));
  const rows = lines.map((l, i) => {
    const d = describeMove(fen, l.move); const cp = scoreToWhiteCp(l.score, S.game.turn);
    const pv = pvToSan(fen, l.pv, 5).map((x) => fig(x.san)).join(' ');
    return `<div class="hint h${i}"><span class="hn">${i + 1}</span><b>${fig(d.san)}</b> <span class="ev">${formatScore(cp)}</span><div class="small">${d.text || ''}</div><div class="pv">${pv}</div></div>`;
  }).join('');
  say(`<b>Stockfish empfiehlt:</b>${rows}`, { ms: 9000, cls: 'hintlog', priority: true });
}
function updateHelpView() {
  if (!GAME_MODES.includes(S.mode)) return;
  const col = S.mode === 'local' ? S.game.turn : S.me;
  const left = S.help[col];
  scene.setHelp({ left, enabled: left > 0 && !S.over });
  renderStatus();
}

// ---------- Spielende ----------
function checkGameOver() {
  const g = S.game;
  if (g.isCheckmate()) { endGame(g.turn === 'w' ? '0-1' : '1-0', 'Schachmatt'); return true; }
  if (g.isStalemate()) { endGame('1/2-1/2', 'Patt'); return true; }
  if (g.isInsufficient()) { endGame('1/2-1/2', 'Ungenügendes Material'); return true; }
  if (g.isThreefold()) { endGame('1/2-1/2', 'Dreifache Stellungswiederholung'); return true; }
  if (g.isFifty()) { endGame('1/2-1/2', '50-Züge-Regel'); return true; }
  return false;
}
function endGame(result, reason) {
  if (S.over) return;
  applyElapsedSafe();
  S.over = { result, reason }; S.clock.running = null; S.clock.pending = null;
  engPlay.cancelAll(); scene.frogThink(false); S.frogBusy = false; deselect();
  updateClockView(); updateHelpView();
  const myScore = S.mode === 'local' ? null : result === '1/2-1/2' ? 0.5 : (result === '1-0') === (S.me === 'w') ? 1 : 0;
  let title = result === '1/2-1/2' ? 'Remis' : S.mode === 'local' ? (result === '1-0' ? 'Weiß gewinnt' : 'Schwarz gewinnt') : myScore === 1 ? 'Sieg!' : 'Niederlage';
  if (myScore === 1) { sound('win'); scene.frogMood('sad'); if (S.mode === 'frog') say('Quaaak… gut gespielt. Ich will Revanche!'); if (S.mode === 'frog' && store.get('darumaEyes', 1) < 2) { store.set('darumaEyes', 2); scene.temple.setDarumaEyes(2); setTimeout(() => say('Ein Versprechen ist ein Versprechen: Ich male dem Daruma sein zweites Auge. 👁', { ms: 5000 }), 2500); } }
  else if (myScore === 0) { scene.frogMood('cheer'); if (S.mode === 'frog') say('Quak quak! Schau dir die Analyse an – da steckt dein nächster Elo-Sprung drin.'); }
  // Speichern
  let eloInfo = '';
  if (S.mode === 'frog' && S.game.historyMoves.length >= 6 && S.takebacks === 0) {
    const R = store.get('elo', { r: 800, n: 0 }); const E = LEVELS[S.level].elo;
    const exp = 1 / (1 + Math.pow(10, (E - R.r) / 400)); const K = R.n < 10 ? 48 : 32;
    const before = Math.round(R.r); R.r += K * (myScore - exp); R.n++; store.set('elo', R);
    eloInfo = `<p class="elo">Geschätzte Elo: <b>${Math.round(R.r)}</b> <span class="${R.r >= before ? 'good' : 'bad'}">(${R.r >= before ? '+' : ''}${Math.round(R.r - before)})</span></p>`;
  } else if (S.mode === 'frog' && S.takebacks) eloInfo = '<p class="muted small">Mit Zurücknahmen zählt die Partie nicht für die Elo-Schätzung.</p>';
  const hist = store.get('games', []);
  S.histId = Date.now();
  hist.unshift({ id: S.histId, date: new Date().toISOString(), mode: S.mode, opp: S.players[other(S.me)].name, level: S.mode === 'frog' ? S.level : null, me: S.me, result, reason, score: myScore, pgn: S.game.pgn({ White: S.players.w.name, Black: S.players.b.name, Result: result }), opening: S.lastOpening, moves: S.game.historyMoves.length });
  store.set('games', hist.slice(0, 60));
  if (S.mode === 'online' && reason !== 'Aufgabe' && !reason.startsWith('Remis')) { /* beide Seiten erkennen es selbst */ }
  renderStatus(); renderGamePanel(true);
  let gapLine = '';
  if (S.mode === 'frog' && S.coach > 0) {
    const plies = Object.keys(S.cls).map(Number).filter((i) => S.cls[i].c && S.cls[i].c.cls !== 'inacc' && S.game.historyMoves[i - 1] && S.game.historyMoves[i - 1].color === S.me);
    const found = learn.recordGaps(gapItems(plies));
    if (found.length) {
      const g = found[0];
      gapLine = `<div class="quakgap"><b>Professor Quak hat etwas bemerkt:</b> ${esc(g.label)} (${g.n}× in dieser Partie). ${g.lesson ? `Das erklärt die Station <b>„${esc(g.lesson.title)}“</b> – ca. 5 Minuten.` : ''}${g.lesson ? `<div class="pbtns"><button class="btn sm primary" data-lesson="${g.lesson.id}">Jetzt lernen ▶</button><button class="btn sm" data-act="roadmap">Lernpfad</button></div>` : ''}</div>`;
      setTimeout(() => say(`Ich hab gemerkt: <b>${esc(g.label)}</b> kostet dich Punkte. Die passende Lektion wartet im Lernpfad!`, { ms: 6000 }), 1400);
    }
  }
  setTimeout(() => {
    const { card, close } = modal(`<h2 class="res">${title}</h2><p class="lead">${esc(reason)} · ${result}</p>${eloInfo}${gapLine}
      <div class="actions"><button class="btn" id="goMenu">Neue Partie</button>${S.mode === 'online' ? '<button class="btn" id="goRematch">Revanche anbieten</button>' : '<button class="btn" id="goRematch">Revanche</button>'}<button class="btn primary" id="goAna">Partie analysieren</button></div>`);
    $('#goAna', card).onclick = () => { close(); startAnalysis(); };
    $('#goMenu', card).onclick = () => { close(); openSetup(); };
    $('#goRematch', card).onclick = () => { close(); rematch(); };
  }, 900);
}
function applyElapsedSafe() { if (S.clock.on && S.clock.running) applyElapsed(); }
function rematch() {
  const cfg = S.cfg;
  if (S.mode === 'online') { net && net.send({ t: 'rematch?' }); toast('Revanche angeboten…'); return; }
  newGame({ ...cfg, me: cfg.mode === 'frog' ? other(S.me) : 'w', help: S.helpCfg, fen: undefined });
}
function resign() {
  if (!GAME_MODES.includes(S.mode) || S.over) return;
  confirmBox('Wirklich aufgeben?', 'Aufgeben').then((ok) => {
    if (!ok) return;
    const loser = S.mode === 'local' ? S.game.turn : S.me;
    if (S.mode === 'online') net && net.send({ t: 'resign' });
    endGame(loser === 'w' ? '0-1' : '1-0', `${S.players[loser].name} gibt auf`);
  });
}
function offerDraw() {
  if (!GAME_MODES.includes(S.mode) || S.over) return;
  if (S.mode === 'local') { confirmBox('Remis vereinbaren?').then((ok) => ok && endGame('1/2-1/2', 'Remis vereinbart')); return; }
  if (S.mode === 'online') { net && net.send({ t: 'draw?' }); toast('Remis angeboten…'); return; }
  const e = S.evals[S.game.historyMoves.length];
  const cp = e ? e.cp : 0; const frogEdge = S.me === 'w' ? -cp : cp;
  if (S.game.historyMoves.length >= 30 && frogEdge < 60) { say('Einverstanden – Remis. 🤝'); endGame('1/2-1/2', 'Remis vereinbart'); }
  else say(frogEdge >= 60 ? 'Remis? Nee, ich stehe besser. Quak.' : 'Zu früh für ein Remis – lass uns kämpfen!');
}
function takeback() {
  if (S.mode !== 'frog' || S.over) return;
  if (S.clock.on) { toast('Mit Uhr gibt es keine Zurücknahme.'); return; }
  if (S.anim) return;
  stopAll();
  let n = 0;
  if (S.game.turn !== S.me) { if (S.game.historyMoves.length) { S.game.undo(); n++; } }
  else { for (let k = 0; k < 2 && S.game.historyMoves.length; k++) { S.game.undo(); n++; } }
  if (S.game.turn !== S.me && S.game.historyMoves.length) { S.game.undo(); n++; }
  if (!n) return;
  S.takebacks++; S.fens = S.fens.slice(0, S.game.historyMoves.length + 1); S.evals = S.evals.slice(0, S.fens.length);
  for (const k of Object.keys(S.judged)) if (+k >= S.fens.length) { delete S.judged[k]; delete S.cls[k]; }
  showPos(S.game); renderMoveList();
  say('Na gut, nimm zurück. (Zählt dann nicht für die Elo.)', { ms: 2500 });
  if (S.coach > 0 && !S.evals[S.fens.length - 1]) queueEval(S.fens.length - 1);
  nextTurn();
}

// ======================= Panel: Partie =======================
function renderGamePanel(over = false) {
  const opp = S.players[other(S.me)];
  const title = S.mode === 'frog' ? `Gegen ${LEVELS[S.level].name}` : S.mode === 'online' ? `Online gegen ${esc(opp.name)}` : 'Zu zweit am Gerät';
  panel(`
    <div class="status" id="status"></div>
    <div class="coachlog" id="coachLog"></div>
    <div class="moves" id="moveList"></div>
    <div class="pbtns">
      ${S.mode === 'frog' && !over ? '<button class="btn sm" data-act="takeback">↶ Zurück</button>' : ''}
      ${!over ? '<button class="btn sm" data-act="draw">½ Remis</button><button class="btn sm" data-act="resign">⚑ Aufgeben</button>' : '<button class="btn sm primary" data-act="analyze">Analysieren</button><button class="btn sm" data-act="setup">Neue Partie</button>'}
      <button class="btn sm" data-act="imb">Ungleichgewichte (I)</button>
      ${S.mode === 'local' ? '<button class="btn sm" data-act="flip">Brett drehen</button>' : ''}
    </div>`, { title, sub: S.mode === 'frog' ? `~${LEVELS[S.level].elo} Elo · Kommentare: ${COACH_LEVELS[S.coach]}` : S.clock.on ? 'Mit Schachuhr' : '' });
  renderMoveList(); renderStatus();
}
function renderStatus() {
  const el = $('#status'); if (!el || !GAME_MODES.includes(S.mode)) return;
  const t = S.game.turn;
  let s = S.over ? `<b>${S.over.result}</b> – ${esc(S.over.reason)}` : `<span class="dot ${t}"></span> ${esc(S.players[t].name)} am Zug${S.game.inCheck() ? ' – <b class="bad">Schach!</b>' : ''}`;
  const hl = (c) => (S.help[c] === Infinity ? '∞' : S.help[c]);
  s += `<div class="helpcnt">Hilfe übrig: ${S.mode === 'frog' ? `Du ${hl(S.me)}` : `Weiß ${hl('w')} · Schwarz ${hl('b')}`}</div>`;
  el.innerHTML = s;
}
function renderMoveList() {
  const el = $('#moveList'); if (!el) return;
  const ms = S.game.historyMoves; let h = '';
  for (let i = 0; i < ms.length; i += 2) {
    const cell = (k) => { if (!ms[k]) return '<span></span>'; const c = S.cls[k + 1] && S.cls[k + 1].c; return `<span class="mv ${c ? c.cls : ''} ${S.mode === 'review' && S.reviewPly === k + 1 ? 'cur' : ''}" data-ply="${k + 1}">${fig(ms[k].san)}${c ? c.sym : ''}</span>`; };
    h += `<div class="mrow"><span class="mn">${i / 2 + 1}.</span>${cell(i)}${cell(i + 1)}</div>`;
  }
  el.innerHTML = h || '<p class="muted small">Noch keine Züge.</p>';
  el.scrollTop = el.scrollHeight;
}
function renderEvalChip() { /* bewusst kein Bewertungsbalken während der Partie – der Hilfe-Knopf ist die Ressource */ }

// ======================= Analyse =======================
async function startAnalysis() {
  if (!S.game.historyMoves.length) { toast('Keine Züge zum Analysieren.'); return; }
  S.mode = 'review'; setInput(null); S.gameId++;
  const gid = S.gameId;
  scene.setHelpVisible(false); updateClockView();
  const n = S.game.historyMoves.length;
  panel(`<div class="anaprog"><p>Stockfish analysiert ${n} Halbzüge…</p><div class="bar"><i id="anaBar"></i></div></div>`, { title: 'Partieanalyse', sub: '' });
  say('Ich schaue mir jeden Zug mit Stockfish an. Einen Moment…', { ms: 3000, log: false });
  engCoach.cancelAll();
  for (let i = 0; i <= n; i++) {
    if (gid !== S.gameId) return;
    if (!S.evals[i]) {
      const c = new Chess(S.fens[i]);
      if (c.isCheckmate()) S.evals[i] = { cp: c.turn === 'w' ? -10000 : 10000, best: null, pv: [] };
      else if (c.isStalemate() || c.isInsufficient()) S.evals[i] = { cp: 0, best: null, pv: [] };
      else {
        const res = await engCoach.analyze(S.fens[i], { depth: 14, movetime: 1000, multipv: 1 });
        const l = res.lines[0];
        S.evals[i] = l ? { cp: scoreToWhiteCp(l.score, c.turn), best: l.move, pv: l.pv } : { cp: S.evals[i - 1] ? S.evals[i - 1].cp : 0, best: null, pv: [] };
      }
    }
    const bar = $('#anaBar'); if (bar) bar.style.width = ((i + 1) / (n + 1) * 100) + '%';
  }
  if (gid !== S.gameId) return;
  for (let i = 1; i <= n; i++) { const loss = plyLoss(i); S.cls[i] = { loss, c: classify(loss) }; }
  renderReport();
  reviewGo(n);
}
function gapItems(plies) {
  return plies.filter((i) => S.evals[i - 1] && S.evals[i]).map((i) => {
    const m = S.game.historyMoves[i - 1];
    return { key: S.histId + ':' + i, fen: S.fens[i - 1], best: S.evals[i - 1].best, played: m.uci,
      tags: diagnoseMistake({ fenBefore: S.fens[i - 1], played: m.uci, best: S.evals[i - 1].best, reply: S.evals[i].best, cpAfter: S.evals[i].cp, color: m.color, phase: phaseOf(i - 1) }) };
  });
}
function gapHtml(found, max = 3) {
  if (!found.length) return '';
  return `<div class="gaps">${found.slice(0, max).map((g) => `<div class="gapc"><div><b>${esc(g.label)}</b> <span class="muted small">×${g.n} in dieser Partie</span><div class="small muted">${g.lesson ? 'Erklärt in: ' + esc(g.lesson.part) + ' – ' + esc(g.lesson.title) : ''}</div></div><div class="pbtns">${g.lesson ? `<button class="btn sm primary" data-lesson="${g.lesson.id}">Lektion ▶</button>` : ''}${g.train ? `<button class="btn sm" data-act="${g.train}">Drill</button>` : ''}</div></div>`).join('')}</div>`;
}
function phaseOf(i) {
  const c = new Chess(S.fens[i]);
  let np = 0; for (const p of c.board) if (p && 'nbrq'.includes(typeOf(p))) np += VALUE[typeOf(p)];
  if (i < 20 && np > 50) return 'Eröffnung';
  return np <= 26 ? 'Endspiel' : 'Mittelspiel';
}
function renderReport() {
  const n = S.game.historyMoves.length;
  const sides = S.mode === 'local' ? ['w', 'b'] : [S.me, other(S.me)];
  const acc = {}, cnt = {};
  for (const col of ['w', 'b']) { const a = []; cnt[col] = { inacc: 0, mistake: 0, blunder: 0 }; for (let i = 1; i <= n; i++) { const m = S.game.historyMoves[i - 1]; if (m.color !== col) continue; a.push(moveAccuracy(S.cls[i].loss)); if (S.cls[i].c) cnt[col][S.cls[i].c.cls]++; } acc[col] = a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0; }
  // größte Fehler des Spielers
  const mine = S.mode === 'local' ? null : S.me;
  const list = [];
  for (let i = 1; i <= n; i++) { const m = S.game.historyMoves[i - 1]; if (mine && m.color !== mine) continue; if (S.cls[i].c && S.cls[i].c.cls !== 'inacc') list.push(i); }
  list.sort((a, b) => S.cls[b].loss - S.cls[a].loss);
  const top = list.slice(0, 3);
  const phases = { 'Eröffnung': [], 'Mittelspiel': [], 'Endspiel': [] };
  for (let i = 1; i <= n; i++) { const m = S.game.historyMoves[i - 1]; if (mine && m.color !== mine) continue; phases[phaseOf(i - 1)].push(S.cls[i].loss); }
  const motifCount = {};
  const cards = top.map((i) => {
    const m = S.game.historyMoves[i - 1];
    const ex = explainMistake({ fenBefore: S.fens[i - 1], played: m.uci, best: S.evals[i - 1].best, replyAfter: S.evals[i].best, cpBefore: S.evals[i - 1].cp, cpAfter: S.evals[i].cp, color: m.color });
    if (S.evals[i].best) { const after = new Chess(S.fens[i]); const mm = moveMotifs(after, S.evals[i].best); const t = mm.find((x) => !x.warn && x.imp >= 20); const key = t ? t.type : 'positional'; motifCount[key] = (motifCount[key] || 0) + 1; }
    const num = Math.ceil(i / 2) + (m.color === 'w' ? '.' : '…');
    return `<div class="mcard ${S.cls[i].c.cls}" data-ply="${i}"><div class="mh"><b>${num}${fig(m.san)}${S.cls[i].c.sym}</b> <span class="muted">${ex.swing}</span></div><div>${ex.why}</div><div class="better">${ex.better}</div><button class="btn sm" data-ply="${i}">Ansehen</button></div>`;
  }).join('');
  // Fehler in den Trainer
  if (mine) {
    const mt = store.get('mistakes', []); let added = 0;
    for (const i of list) {
      const id = S.histId + '-' + i; if (mt.some((x) => x.id === id) || !S.evals[i - 1].best) continue;
      const m = S.game.historyMoves[i - 1];
      const ex = explainMistake({ fenBefore: S.fens[i - 1], played: m.uci, best: S.evals[i - 1].best, replyAfter: S.evals[i].best, cpBefore: S.evals[i - 1].cp, cpAfter: S.evals[i].cp, color: m.color });
      mt.unshift({ id, fen: S.fens[i - 1], best: S.evals[i - 1].best, played: m.uci, playedSan: m.san, bestSan: ex.bestSan, why: ex.why, better: ex.better, cpBest: S.evals[i - 1].cp, box: 0, due: today(), date: Date.now() });
      added++;
    }
    store.set('mistakes', mt.slice(0, 300));
    S.addedMistakes = added;
  }
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const phaseRows = Object.entries(phases).filter(([, a]) => a.length).map(([k, a]) => { const v = avg(a); return `<div class="prow"><span>${k}</span><div class="pbar"><i style="width:${Math.min(100, v * 8)}%" class="${v > 6 ? 'bad' : v > 3 ? 'mid' : 'ok'}"></i></div><span class="small">${moveAccuracy(v).toFixed(0)}%</span></div>`; }).join('');
  const recs = recommendations(phases, motifCount, cnt[mine || 'w']);
  const gapFound = mine ? learn.recordGaps(gapItems(list)) : [];
  const hist = store.get('games', []); const h = hist.find((x) => x.id === S.histId); if (h && mine) { h.acc = acc[mine]; store.set('games', hist); }
  panel(`
    <div class="accrow">${sides.map((c) => `<div class="acc"><span class="dot ${c}"></span><b>${acc[c]}%</b><span class="small">${esc(S.players[c].name)}</span><span class="small cnts"><i class="inacc">${cnt[c].inacc}?!</i> <i class="mistake">${cnt[c].mistake}?</i> <i class="blunder">${cnt[c].blunder}??</i></span></div>`).join('')}</div>
    <svg id="evalGraph" class="graph" viewBox="0 0 300 80" preserveAspectRatio="none"></svg>
    <div class="navrow"><button class="btn sm" data-nav="first">⏮</button><button class="btn sm" data-nav="prev">◀</button><span id="navInfo" class="small"></span><button class="btn sm" data-nav="next">▶</button><button class="btn sm" data-nav="last">⏭</button></div>
    <div id="reviewNote" class="note"></div>
    <h3>${mine ? 'Deine größten Fehler' : 'Größte Fehler'}</h3>${cards || '<p class="good">Keine echten Fehler – stark gespielt!</p>'}
    ${mine && S.addedMistakes ? `<p class="small muted">${S.addedMistakes} Fehler wurden in deinen <b>Fehler-Trainer</b> übernommen – dort übst du genau diese Stellungen wieder.</p>` : ''}
    ${gapFound.length ? `<h3>Wissenslücken, die Professor Quak erkannt hat</h3>${gapHtml(gapFound)}<button class="btn sm" data-act="roadmap">Im Lernpfad ansehen</button>` : ''}
    <h3>Genauigkeit nach Phase</h3>${phaseRows}
    <h3>Was du jetzt trainieren solltest</h3><ul class="recs">${recs.map((r) => `<li>${r.t} ${r.act ? `<button class="btn sm" data-act="${r.act}">${r.btn}</button>` : ''}</li>`).join('')}</ul>
    <div class="moves" id="moveList"></div>
    <div class="pbtns"><button class="btn sm" data-act="copypgn">PGN kopieren</button><button class="btn sm" data-act="setup">Neue Partie</button></div>
  `, { title: 'Partieanalyse', sub: S.lastOpening ? esc(S.lastOpening) : '' });
  drawGraph();
  renderMoveList();
}
function recommendations(phases, motifs, c) {
  const r = []; const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const worst = Object.entries(phases).filter(([, a]) => a.length).sort((a, b) => avg(b[1]) - avg(a[1]))[0];
  if (c && c.blunder) r.push({ t: `Du hast ${c.blunder} Patzer gemacht. Die schnellste Elo-Quelle: vor <b>jedem</b> Zug kurz prüfen „Was greift mein Zug an – und was lässt er ungedeckt?“. Lass das <b>Gefahren-Radar</b> an, bis das automatisch passiert.` });
  if (motifs.fork || motifs.pin || motifs.skewer || motifs.discovered || motifs.capture) r.push({ t: `Der Gegner hat Taktik gefunden (${Object.keys(motifs).filter((k) => k !== 'positional').map(motifDe).join(', ')}). Trainiere genau diese Muster.`, act: 'tactics', btn: 'Taktik-Training' });
  if (motifs.mate || motifs.check) r.push({ t: 'Mattmuster übersehen – Königssicherheit prüfen und Mattbilder üben.', act: 'tactics', btn: 'Mattbilder' });
  if (worst && worst[0] === 'Eröffnung' && avg(worst[1]) > 2) r.push({ t: 'In der Eröffnung verlierst du am meisten. Lerne ein festes Repertoire – Züge plus Ideen.', act: 'openings', btn: 'Eröffnungs-Training' });
  if (worst && worst[0] === 'Endspiel' && avg(worst[1]) > 2) r.push({ t: 'Endspiele kosten dich Punkte. Die Grundendspiele aus Silman Teil 1 bringen sofort Elo.', act: 'endgames', btn: 'Endspiel-Drills' });
  if (worst && worst[0] === 'Mittelspiel' && avg(worst[1]) > 2) r.push({ t: 'Im Mittelspiel fehlt der Plan. Nutze die Silman-Denktechnik: Ungleichgewichte → Traumstellung → Kandidatenzüge.', act: 'book', btn: 'Buch-Modus' });
  r.push({ t: 'Wiederhole morgen deine Fehler aus dieser Partie (Spaced Repetition).', act: 'mistakes', btn: 'Fehler-Trainer' });
  return r;
}
function motifDe(k) { return { fork: 'Gabel', pin: 'Fesselung', skewer: 'Spieß', discovered: 'Abzug', capture: 'Figurengewinn', mate: 'Matt', check: 'Schach', threat: 'Drohung', hang: 'hängende Figur', trade: 'Abtausch' }[k] || k; }
function drawGraph() {
  const svg = $('#evalGraph'); if (!svg) return;
  const n = S.game.historyMoves.length; const W = 300, H = 80;
  const pts = S.evals.slice(0, n + 1).map((e, i) => [i / Math.max(1, n) * W, H - winPct(e ? e.cp : 0) / 100 * H]);
  const area = `M0,${H} ` + pts.map((p) => `L${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ') + ` L${W},${H} Z`;
  const dots = [];
  for (let i = 1; i <= n; i++) { const c = S.cls[i] && S.cls[i].c; if (c && c.cls !== 'inacc') dots.push(`<circle cx="${pts[i][0]}" cy="${pts[i][1]}" r="2.6" class="${c.cls}" data-ply="${i}"/>`); }
  svg.innerHTML = `<rect width="${W}" height="${H}" class="gbg"/><path d="${area}" class="garea"/><line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" class="gmid"/>${dots.join('')}<line id="gcur" x1="0" x2="0" y1="0" y2="${H}" class="gcur"/>`;
  svg.onclick = (e) => { const r = svg.getBoundingClientRect(); reviewGo(Math.round((e.clientX - r.left) / r.width * n)); };
}
function chessAt(i) { const c = new Chess(S.game.startFen); for (const m of S.game.historyMoves.slice(0, i)) c.move(m.uci); return c; }
function reviewGo(i) {
  const n = S.game.historyMoves.length; i = Math.max(0, Math.min(n, i)); S.reviewPly = i;
  const pos = chessAt(i); S.pos = pos;
  showPos(pos);
  const arrows = [];
  let note = '';
  if (i >= 1 && S.cls[i] && S.cls[i].c) {
    const m = S.game.historyMoves[i - 1], b = S.evals[i - 1].best;
    arrows.push({ from: m.from, to: m.to, color: 0xe5484d, opacity: 0.7 });
    if (b) arrows.push({ from: sq(b.slice(0, 2)), to: sq(b.slice(2, 4)), color: 0x2f9e44, opacity: 0.85 });
    const ex = explainMistake({ fenBefore: S.fens[i - 1], played: m.uci, best: b, replyAfter: S.evals[i].best, cpBefore: S.evals[i - 1].cp, cpAfter: S.evals[i].cp, color: m.color });
    note = `<b class="${S.cls[i].c.cls}">${fig(m.san)}${S.cls[i].c.sym} ${S.cls[i].c.label}</b> ${ex.why} ${ex.better}`;
    if (S.evals[i - 1].pv && S.evals[i - 1].pv.length) note += `<div class="pv">Beste Fortsetzung: ${pvToSan(S.fens[i - 1], S.evals[i - 1].pv, 6).map((x) => fig(x.san)).join(' ')}</div>`;
  } else if (i >= 1) { const m = S.game.historyMoves[i - 1]; const mot = moveMotifs(new Chess(S.fens[i - 1]), m.uci).find((x) => x.imp >= 20); note = `<b>${fig(m.san)}</b> ${mot ? mot.text : ''}`; }
  scene.setArrows(arrows);
  const ev = S.evals[i]; const ni = $('#navInfo'); if (ni) ni.textContent = `Zug ${Math.ceil(i / 2)} · ${ev ? formatScore(ev.cp) : ''}`;
  const rn = $('#reviewNote'); if (rn) rn.innerHTML = note;
  const gc = $('#gcur'); if (gc) { const x = i / Math.max(1, n) * 300; gc.setAttribute('x1', x); gc.setAttribute('x2', x); }
  renderMoveList();
  const cur = $('#moveList .cur'); if (cur) cur.scrollIntoView({ block: 'nearest' });
}

// ======================= Ungleichgewichte =======================
function showImbalances() {
  const pos = S.input ? curPos() : (S.pos || S.game);
  const rows = imbalanceReport(pos, S.me).map((l) => `<div class="imb"><b>${l.k}</b><span>${l.t}</span></div>`).join('');
  modal(`<h2>Ungleichgewichte (Silman)</h2><p class="muted small">Was ist in <i>dieser</i> Stellung anders zwischen den Seiten? Daraus entsteht dein Plan.</p>${rows}
    <p class="small muted">Nächster Schritt: Wo auf dem Brett sprechen die Ungleichgewichte für dich? Male dir die Traumstellung deiner Figuren aus – dann suche Züge dorthin.</p>`);
}
ctx.showImbalances = showImbalances;

// ======================= Online =======================
function ensureNet() {
  if (net) net.close();
  net = new Net({ onMessage: onNet, onStatus: (s) => { if (s === 'closed' || s === 'error') { if (S.mode === 'online' && !S.over) toast('Verbindung zum Freund verloren.'); } } });
  return net;
}
async function hostOnline(c, card) {
  const info = $('#onlineInfo', card);
  info.innerHTML = 'Verbinde mit dem Vermittlungsserver…';
  try {
    const n = ensureNet(); const code = await n.host();
    const link = location.origin + location.pathname + '?join=' + code;
    info.innerHTML = `Dein Code: <b class="code">${code}</b><br>Schick deinem Freund den Code oder diesen Link:<br><input class="linkbox" readonly value="${esc(link)}"> <button class="btn sm" id="cpLink">Kopieren</button><br><span class="muted">Warte auf deinen Freund…</span>`;
    const b = $('#cpLink', card); if (b) b.onclick = () => navigator.clipboard && navigator.clipboard.writeText(link).then(() => toast('Link kopiert'));
    S.pendingHost = c;
  } catch (e) {
    info.innerHTML = `<b class="bad">Online geht hier gerade nicht.</b> ${esc(e.message || e)}. Lade das Spiel auf eine eigene Webseite hoch (z.B. Netlify Drop) – dann klappt es.`;
  }
}
async function joinOnline(code, card) {
  const info = card ? $('#onlineInfo', card) : null;
  if (!code || code.length < 4) { toast('Bitte den 5-stelligen Code eingeben.'); return; }
  if (info) info.textContent = 'Verbinde…';
  try {
    const n = ensureNet(); await n.join(code);
    n.send({ t: 'hello', name: S.settings.name || 'Freund' });
    if (info) info.textContent = 'Verbunden! Warte auf Spielstart…';
  } catch (e) {
    if (info) info.innerHTML = `<b class="bad">Verbindung fehlgeschlagen:</b> ${esc(e.message || e)}`;
    else toast('Verbindung fehlgeschlagen: ' + esc(e.message || e));
  }
}
function openOnline(code) { openSetup('online'); setTimeout(() => { const i = $('#joinCode'); if (i) { i.value = code; $('#joinBtn').click(); } }, 300); }
async function onNet(msg) {
  switch (msg.t) {
    case 'hello': { // Gastgeber empfängt
      const c = S.pendingHost; if (!c) return;
      closeModal(); await leaveCurrent();
      const init = { t: 'init', hostColor: c.color, clock: c.clock, help: { w: c.help.w === Infinity ? 'inf' : c.help.w, b: c.help.b === Infinity ? 'inf' : c.help.b }, hostName: S.settings.name || 'Gastgeber' };
      net.send(init);
      S.onlineInit = init;
      newGame({ mode: 'online', me: c.color, clock: c.clock, help: c.help, oppName: msg.name });
      say(`${esc(msg.name)} ist da! Viel Spaß.`, { ms: 3000 });
      break;
    }
    case 'init': {
      closeModal(); await leaveCurrent();
      const h = (v) => (v === 'inf' ? Infinity : v);
      newGame({ mode: 'online', me: other(msg.hostColor), clock: msg.clock, help: { w: h(msg.help.w), b: h(msg.help.b) }, oppName: msg.hostName });
      say(`Verbunden mit ${esc(msg.hostName)}. Du spielst ${cname(other(msg.hostColor))}.`, { ms: 3500 });
      break;
    }
    case 'move': if (S.mode === 'online' && msg.ply === S.game.historyMoves.length + 1) makeMove(msg.uci, 'remote'); break;
    case 'press': if (S.mode === 'online') pressClock(msg.color, 'remote', { w: msg.w, b: msg.b }); break;
    case 'help': S.help[msg.color] = msg.left === 'inf' ? Infinity : msg.left; renderStatus(); say(`${esc(S.players[msg.color].name)} hat die Hilfe-Glocke geläutet!`, { ms: 2500 }); break;
    case 'resign': if (S.mode === 'online' && !S.over) endGame(S.me === 'w' ? '1-0' : '0-1', `${S.players[other(S.me)].name} gibt auf`); break;
    case 'draw?': if (S.mode === 'online' && !S.over) confirmBox(`${esc(S.players[other(S.me)].name)} bietet Remis an. Annehmen?`, 'Annehmen', 'Ablehnen').then((ok) => { net.send({ t: ok ? 'drawok' : 'drawno' }); if (ok) endGame('1/2-1/2', 'Remis vereinbart'); }); break;
    case 'drawok': endGame('1/2-1/2', 'Remis vereinbart'); break;
    case 'drawno': toast('Remis abgelehnt.'); break;
    case 'rematch?': confirmBox('Dein Freund will eine Revanche. Los?', 'Ja!', 'Nein').then((ok) => { if (!ok) { net.send({ t: 'rematchno' }); return; } net.send({ t: 'rematchok' }); if (S.onlineInit) startOnlineRematch(); }); break;
    case 'rematchok': if (S.onlineInit) startOnlineRematch(); break;
    case 'rematchno': toast('Keine Revanche.'); break;
  }
}
function startOnlineRematch() {
  const init = { ...S.onlineInit, hostColor: other(S.onlineInit.hostColor) }; S.onlineInit = init;
  net.send(init);
  const h = (v) => (v === 'inf' ? Infinity : v);
  newGame({ mode: 'online', me: init.hostColor, clock: init.clock, help: { w: h(init.help.w), b: h(init.help.b) }, oppName: S.players[other(S.me)].name });
}

// ======================= Bedienung =======================
function bindUi() {
  const startAudio = () => { if (S.audioReady) return; S.audioReady = true; setAmbience(themeById(S.theme).scene.ambience); };
  window.addEventListener('pointerdown', startAudio, { once: true }); window.addEventListener('keydown', startAudio, { once: true });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]'); if (a) { act(a.dataset.act, a); return; }
    const nav = e.target.closest('[data-nav]');
    if (nav && S.mode === 'review') { const n = S.game.historyMoves.length; reviewGo({ first: 0, prev: S.reviewPly - 1, next: S.reviewPly + 1, last: n }[nav.dataset.nav]); return; }
    const ls = e.target.closest('[data-lesson]');
    if (ls) { const id = ls.dataset.lesson; closeModal(); leaveCurrent().then((ok) => ok && learn.openLesson(id)); return; }
    const pl = e.target.closest('[data-ply]');
    if (pl && S.mode === 'review') reviewGo(+pl.dataset.ply);
  });
  window.addEventListener('keydown', (e) => {
    if (e.target && e.target.matches && e.target.matches('input, textarea, select')) return;
    if (e.key === 'Escape') { closeModal(); return; }
    if (modalOpen()) return;
    const k = e.key.toLowerCase();
    if (e.code === 'Space') {
      e.preventDefault();
      if (S.clock.on && S.clock.pending && GAME_MODES.includes(S.mode)) {
        const col = S.clock.pending;
        if (S.players[col].kind === 'me') pressClock(col, 'local');
      }
      return;
    }
    onSecretKey(e.key);
    if (k === 'h') onHelp();
    else if (k === 'i') showImbalances();
    else if (k === 'v') cycleView();
    else if (k === 'f') act('flip');
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const d = e.key === 'ArrowLeft' ? -1 : 1;
      if (S.mode === 'review') reviewGo(S.reviewPly + d);
      else if (learn && learn.onArrow) learn.onArrow(d);
    }
  });
  $('#soundBtn').classList.toggle('off', !isSoundOn());
  $('#panelToggle').onclick = () => document.body.classList.toggle('panel-open');
}
// ======================= Japan-Easter-Eggs =======================
const DECOR_LINES = {
  neko: ['Maneki-neko winkt dir Glück herbei! Die erhobene Pfote lockt Gäste – und Siege.', 'Die Glückskatze hält einen Koban – eine alte Goldmünze. Gold wert ist auch ein Mehrbauer im Endspiel.', 'Miau! Sie winkt mit links – das lockt Freunde an. Perfekt für den Online-Modus.'],
  daruma: () => (store.get('darumaEyes', 1) >= 2 ? 'Der Daruma hat beide Augen – dein Wunsch ist erfüllt! Nächster Wunsch: 1500 Elo?' : 'Daruma: 七転び八起き – „siebenmal fallen, achtmal aufstehen“. Ein Auge ist gemalt. Gewinne gegen mich – dann male ich das zweite!'),
  bonsai: ['Bonsai: jeden Tag ein kleiner Schnitt – genau wie dein Training. Geduld schlägt Talent.', 'Dieser Kiefer-Bonsai ist älter als ich. Na gut – fast.'],
  crane: ['Tausend Papierkraniche erfüllen einen Wunsch. Tausend gelöste Taktik-Aufgaben auch!', 'Origami lehrt Präzision: Ein falscher Knick – und der Kranich ist ein Frosch.'],
  fan: ['Ein Sensu-Fächer – im Kabuki-Theater zeigt er mal ein Schwert, mal den Mond. Eine Figur, viele Rollen – wie die Dame.'],
  senbazuru: ['Senbazuru – tausend Kraniche an Schnüren. Hier hängen erst sechzehn. Du hast noch Arbeit vor dir!'],
  furin: ['Rin… Das Fūrin-Windspiel bringt im Sommer Kühle. Kühler Kopf, guter Zug.'],
  byobu: ['Ein goldener Byōbu mit dem Fuji. Der Berg bewegt sich nie – wie ein Bauer, der eine gute Struktur hält.', 'Die große Welle im Vordergrund ist eine Verbeugung vor Hokusai.'],
  lantern: ['Die Chōchin-Laternen tragen das Zeichen 灯 – „Licht“. Möge es deine Varianten erhellen.'],
};
const DECOR_SOUND = { neko: 'coin', daruma: 'wood', bonsai: 'paper', crane: 'paper', fan: 'paper', senbazuru: 'chime', furin: 'chime', byobu: 'bell', lantern: 'paper' };
function onDecor(n) {
  const l = DECOR_LINES[n]; if (!l) return;
  const text = typeof l === 'function' ? l() : l[Math.floor(Math.random() * l.length)];
  sound(DECOR_SOUND[n] || 'paper'); say(text, { ms: 5000, log: false, mood: n === 'neko' ? 'happy' : undefined });
  const found = new Set(store.get('eggs', [])); found.add(n); store.set('eggs', [...found]);
  if (found.size === Object.keys(DECOR_LINES).length && !store.get('eggsDone', false)) { store.set('eggsDone', true); setTimeout(() => { say('Du hast alle Tempel-Geheimnisse gefunden! Tipp: Schreib mal „sakura“ auf der Tastatur …', { ms: 7000 }); scene.temple.sakuraStorm(); sound('win'); }, 2500); }
}
let secretBuf = '';
function onSecretKey(k) {
  if (k.length !== 1) return;
  secretBuf = (secretBuf + k.toLowerCase()).slice(-12);
  if (secretBuf.endsWith('sakura')) { scene.temple.sakuraStorm(); say('🌸 Hanami! Kirschblütensturm!', { ms: 3500, log: false, mood: 'cheer' }); sound('chime'); secretBuf = ''; }
  else if (secretBuf.endsWith('quak')) { scene.frogMood('cheer'); sound('ribbit'); say('QUAK! Du kennst das Passwort der Frösche.', { ms: 3000, log: false }); secretBuf = ''; }
  else if (secretBuf.endsWith('banzai')) { scene.frogMood('cheer'); scene.temple.sakuraStorm(); sound('gong'); say('Banzai! Zehntausend Jahre – für deine Elo!', { ms: 3500, log: false }); secretBuf = ''; }
}

// ======================= Design =======================
const CSS_KEYS = [...new Set(THEMES.flatMap((t) => Object.keys(t.css)))];
function applyTheme(id, save = true) {
  const T = themeById(id);
  const root = document.documentElement.style;
  for (const k of CSS_KEYS) { if (k === 'color-scheme') continue; if (T.css[k]) root.setProperty(k, T.css[k]); else root.removeProperty(k); }
  root.colorScheme = T.css['color-scheme'] || 'dark';
  scene.applyTheme(T.scene);
  S.theme = T.id;
  if (S.audioReady) setAmbience(T.scene.ambience);
  if (save) store.set('theme2', T.id);
}
function openThemes() {
  const hex = (n) => '#' + n.toString(16).padStart(6, '0');
  const cards = THEMES.map((t) => {
    const b = t.scene.board, sq = Array.from({ length: 16 }, (_, i) => `<i style="background:${((i % 4) + Math.floor(i / 4)) % 2 ? b.dark[0] : b.light[0]}"></i>`).join('');
    const bg = t.css['--bg'] || '#0f0c0a';
    return `<button class="tcard ${S.theme === t.id ? 'on' : ''}" data-theme="${t.id}">
      <div class="tprev" style="background:radial-gradient(circle at 50% 40%, ${hex(t.scene.light.spot)}33, ${hex(t.scene.bg)} 70%)">
        <div class="tb8" style="border-color:${t.scene.frame.base}">${sq}</div>
        <span class="tp" style="left:calc(50% - 34px);background:${hex(t.scene.pieces.w)}"></span><span class="tp" style="left:calc(50% + 18px);background:${hex(t.scene.pieces.b)};border:1px solid #888"></span>
        <span style="position:absolute;right:10px;top:10px;width:18px;height:18px;border-radius:50%;background:${t.css['--green2'] || '#2f9e44'}"></span>
        <span style="position:absolute;right:32px;top:10px;width:18px;height:18px;border-radius:50%;background:${t.css['--gold'] || '#f0c060'}"></span>
      </div>
      <div class="tinfo"><b>${t.name}</b><span>${t.desc}</span></div></button>`;
  }).join('');
  const { card } = modal(`<h2>Design wählen</h2><p class="muted small">Klick probiert das Design sofort am Tisch aus – Raum, Brett, Figuren, Licht, Menüs und Geräuschkulisse. Die Wahl wird gespeichert.</p><div class="themes">${cards}</div><label class="chk"><input type="checkbox" id="ambChk" ${isAmbienceOn() ? 'checked' : ''}> Ambiente-Geräusche (Kaminknistern, Regen, Grillen …)</label>`, { wide: true });
  $('#ambChk', card).onchange = (e) => setAmbienceOn(e.target.checked);
  $$('.tcard', card).forEach((b) => (b.onclick = () => { applyTheme(b.dataset.theme); $$('.tcard', card).forEach((x) => x.classList.toggle('on', x === b)); toast('Design: ' + themeById(b.dataset.theme).name, 1400); }));
}
function cycleView() { const order = ['seat', 'top', 'low']; const v = order[(order.indexOf(scene.view || 'seat') + 1) % 3]; scene.setView(v); toast({ seat: 'Ansicht: Am Tisch', top: 'Ansicht: Von oben', low: 'Ansicht: Tief' }[v], 1200); }
function act(a) {
  switch (a) {
    case 'setup': openSetup(); break;
    case 'learn': learn.openHub(); break;
    case 'plan': learn.openPlan(); break;
    case 'view': cycleView(); break;
    case 'sound': setSound(!isSoundOn()); $('#soundBtn').classList.toggle('off', !isSoundOn()); toast(isSoundOn() ? 'Ton an' : 'Ton aus', 1000); break;
    case 'takeback': takeback(); break;
    case 'draw': offerDraw(); break;
    case 'resign': resign(); break;
    case 'imb': showImbalances(); break;
    case 'analyze': startAnalysis(); break;
    case 'flip': if (S.mode === 'local' || S.mode === 'review' || learn.canFlip()) { scene.setOrientation(scene.orientation === 'w' ? 'b' : 'w'); updateClockView(); } break;
    case 'copypgn': { const p = S.game.pgn({ White: S.players.w.name, Black: S.players.b.name, Result: S.over ? S.over.result : '*' }); (navigator.clipboard ? navigator.clipboard.writeText(p) : Promise.reject()).then(() => toast('PGN kopiert'), () => modal(`<h2>PGN</h2><textarea class="pgnbox" readonly>${esc(p)}</textarea>`)); break; }
    case 'tactics': learn.open('tactics'); break;
    case 'openings': learn.open('openings'); break;
    case 'endgames': learn.open('endgames'); break;
    case 'book': learn.open('book'); break;
    case 'mistakes': learn.open('mistakes'); break;
    case 'about': openAbout(); break;
    case 'theme': openThemes(); break;
    case 'roadmap': closeModal(); learn.openRoadmap(); break;
  }
}
function openAbout() {
  modal(`<h2>So funktioniert Joker Chess</h2>
  <div class="about">
  <p><b>Spielen:</b> Figuren ziehen per Klick oder Drag & Drop. Mit Uhr: nach jedem Zug die <b>Uhr drücken</b> (Knopf rechts am Tisch oder <kbd>Leertaste</kbd>) – erst dann ist der Gegner dran.</p>
  <p><b>Hilfe-Glocke</b> (links am Tisch anklicken oder <kbd>H</kbd>): zeigt die 3 besten Stockfish-Züge als Pfeile. Wie oft man drücken darf, legt ihr vor der Partie fest.</p>
  <p><b>Figuren:</b> anklicken und Zielfeld anklicken – oder ziehen. <b>Kamera:</b> rechte Maustaste ziehen dreht, Mausrad zoomt, <kbd>V</kbd> wechselt die Ansicht (am Tisch / von oben / tief). Auf dem Handy: zwei Finger.</p>
  <p><b>Online spielen:</b> Dafür muss die Seite online liegen. Am einfachsten: <b>app.netlify.com/drop</b> öffnen und die Datei <code>index.html</code> (bzw. den Ordner) hineinziehen. Dann „Online gegen Freund → Spiel erstellen“ und den Link schicken.</p>
  <p><b>Fortschritt</b> (Elo-Schätzung, Fehler-Trainer, Wiederholungen) wird in deinem Browser gespeichert.</p>
  <p class="muted small">Engine: Stockfish 10 (GPL) via CDN · 3D: three.js · Buch-Modus als Begleitkurs zu J. Silman, „How to Reassess Your Chess“ (3. Aufl.) – mit eigenen Erklärungen und Beispielen.</p></div>`);
}
Object.assign(ctx, { updateClockView, suggestedLevel, renderIdlePanel, act, cycleView, startAnalysis, makeMove, say, toast, sound, store, modal, closeModal, sqIdx: sq, scoreToWhiteCp, formatScore });

ctx.click = (s) => onSquareDown(s, !!(S.input && S.input.canPick && S.input.canPick(s)));
ctx.pressClock = pressClock; ctx.onHelp = onHelp; ctx.endGame = endGame; ctx.reviewGo = reviewGo;
if (globalThis.__TEST) globalThis.__jc = ctx;
boot();
