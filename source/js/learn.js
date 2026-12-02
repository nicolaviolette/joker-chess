// Lernmodi: Buch-Modus, Buch-Begleiter, Eröffnungs-Drill, Taktik, Sprint, Endspiele, Fehler-Trainer, Koordinaten, Trainingsplan
import { Chess, START_FEN, sqName, sqIndex, colorOf, typeOf, pvToSan } from './chess.js';
import { BOOK, PUZZLES, ENDGAMES } from './lessons.js';
import { REPERTOIRE, identifyOpening } from './openings.js';
import { imbalanceReport, fig, describeMove, GAP_TAGS } from './coach.js';
import { scoreToWhiteCp, formatScore, winPct } from './engine.js';
import { $, $$, esc, store, sound, toast, modal, closeModal, sleep, today } from './ui.js';

const INTERVALS = [0, 1, 3, 7, 14, 30];
const COL = { g: 0x2f9e44, r: 0xe5484d, y: 0xf2c94c, b: 0x3b82f6 };
const norm = (s) => String(s || '').replace(/[+#!?]/g, '').replace(/0-0-0/, 'O-O-O').replace(/0-0/, 'O-O');

// Lernpfad: Reihenfolge nach Elo-Wirkung (nicht nach Buchseiten)
const STAGES = [
  { name: 'Fundament', why: 'Unter ~1500 Elo entscheiden Taktik und Grundendspiele fast jede Partie. Hier liegt die schnellste Elo.', nodes: ['p0', 'p3', 'p1'] },
  { name: 'Denken wie ein Meister', why: 'Silmans Kern: Pläne aus Ungleichgewichten statt Raten – und Entwicklungsvorsprung sofort nutzen.', nodes: ['p2', 'p10'] },
  { name: 'Figuren & Felder', why: 'Wo gehören deine Figuren hin? Gute Läufer, Springer-Vorposten, Türme auf offenen Linien.', nodes: ['p4', 'p8', 'p11'] },
  { name: 'Bauern & Raum', why: 'Bauern bestimmen den Plan: Schwächen, Freibauern, Raum und Zentrum.', nodes: ['p7', 'p5', 'p6'] },
  { name: 'Strategie-Meisterklasse', why: 'Material gegen Initiative tauschen, Gegenspiel verhindern, Ungleichgewichte über alle Phasen.', nodes: ['p9', 'p12', 'p13'] },
];
const NODE_DRILL = { p0: 'coords', p1: 'endgames', p3: 'tactics', p10: 'openings' };
const DRILL_NAME = { coords: 'Koordinaten', endgames: 'Endspiel-Drills', tactics: 'Taktik', openings: 'Eröffnungen' };

export function initLearn(ctx) {
  const { S } = ctx;
  let L = null; // aktive Lernaktivität
  const scene = () => ctx.scene;

  // ---------- Grundlagen ----------
  async function enter(mode) {
    if (!(await ctx.leaveCurrent())) return false;
    ctx.stopAll(); closeModal();
    S.mode = mode; S.over = null; S.clock = { on: false };
    scene().setOpponent('frog'); scene().setHelpVisible(false); ctx.updateClockView();
    if (L && L.timer) clearInterval(L.timer);
    L = { mode };
    return true;
  }
  function board(fen, orient) {
    const pos = new Chess(fen === 'start' ? START_FEN : fen);
    L.pos = pos; S.pos = pos;
    if (orient) scene().setOrientation(orient);
    scene().resetCaptured(); ctx.showPos(pos, null);
    scene().setArrows([]); scene().setMarks([]);
    return pos;
  }
  const sqI = (s) => sqIndex(s);
  const arrows = (list = []) => scene().setArrows(list.map(([a, b, c]) => ({ from: sqI(a), to: sqI(b), color: COL[c] || COL.g, opacity: 0.8 })));
  const marks = (list = []) => scene().setMarks(list.map(([a, c]) => ({ sq: sqI(a), color: COL[c] || COL.y, opacity: 0.5 })));
  function moveInput(onMove, side) {
    ctx.setInput({ pos: () => L.pos, canPick: (s) => !L.busy && L.pos && colorOf(L.pos.board[s]) === L.pos.turn && (!side || L.pos.turn === side()), onMove });
  }
  async function playOn(uci) { const m = L.pos.move(uci); if (!m) return null; L.busy = true; await ctx.animateMove(L.pos, m); L.busy = false; return m; }
  function progressBar(i, n) { return `<div class="steps">${Array.from({ length: n }, (_, k) => `<i class="${k < i ? 'done' : k === i ? 'cur' : ''}"></i>`).join('')}</div>`; }

  // ---------- Hub ----------
  function openHub() {
    const done = store.get('lessons', {});
    const dueOpen = REPERTOIRE.concat(store.get('customLines', [])).filter((l) => isDue('open', l.id)).length;
    const dueMist = store.get('mistakes', []).filter((m) => m.due <= today()).length;
    const solved = store.get('puzzles', {});
    const rec = recommendedNode(); const recB = rec && BOOK.find((b) => b.id === rec.id);
    const cards = [
      ['roadmap', 'Lernpfad', recB ? `Weiter: ${esc(recB.title)}` : 'Alles geschafft', rec && rec.reason.startsWith('Lücke') ? `<span class="bad">${esc(rec.reason)}</span>` : 'Das Buch als Karte – mit deinen erkannten Wissenslücken.'],
      ['book', 'Buch-Modus', `Silman Schritt für Schritt · ${Object.keys(done).filter((k) => BOOK.some((b) => b.id === k)).length}/${BOOK.length}`, 'Ungleichgewichte, Endspiele, Pläne – interaktiv statt nur Text.'],
      ['companion', 'Buch-Begleiter', 'Zugfolgen & Diagramme', 'Tipp die Züge aus dem Buch ein oder bau die Stellung auf – das Brett zeigt sie dir.'],
      ['openings', 'Eröffnungs-Training', dueOpen ? `<b>${dueOpen} fällig</b>` : 'Repertoire', 'Linien auswendig lernen mit Spaced Repetition – Züge plus Ideen.'],
      ['mistakes', 'Fehler-Trainer', dueMist ? `<b>${dueMist} fällig</b>` : `${store.get('mistakes', []).length} Stellungen`, 'Deine eigenen Patzer aus Partien – bis du sie nie wieder machst.'],
      ['tactics', 'Taktik-Training', `${Object.keys(solved).length}/${PUZZLES.length} gelöst`, 'Gabel, Fesselung, Spieß, Mattbilder.'],
      ['sprint', 'Puzzle-Sprint', `Rekord: ${store.get('sprintBest', 0)}`, '3 Minuten, so viele Aufgaben wie möglich.'],
      ['endgames', 'Endspiel-Drills', `${ENDGAMES.length} Stellungen`, 'Gegen Stockfish verwandeln oder halten.'],
      ['coords', 'Koordinaten', `Rekord: ${store.get('coordBest', 0)}`, '30 Sekunden – damit du Buchzüge sofort siehst.'],
      ['plan', 'Trainingsplan & Fortschritt', `Elo ~${Math.round(store.get('elo', { r: 800 }).r)}`, 'Was du heute tun solltest, um schnell besser zu werden.'],
    ];
    const { card } = modal(`<h2>Lernen & Trainieren</h2><div class="hub">${cards.map(([k, t, s, d]) => `<button class="hcard" data-k="${k}"><b>${t}</b><span class="hs">${s}</span><span class="hd">${d}</span></button>`).join('')}</div>`, { wide: true });
    $$('.hcard', card).forEach((b) => (b.onclick = () => open(b.dataset.k)));
  }
  function open(k) {
    closeModal();
    ({ roadmap: openRoadmap, book: openBookList, companion: startCompanion, openings: openOpeningList, mistakes: startMistakes, tactics: openPuzzleList, sprint: startSprint, endgames: openEndgameList, coords: startCoords, plan: openPlan }[k] || openHub)();
  }

  // ---------- Schritt-Engine ----------
  async function runSteps(def) {
    if (!(await enter(def.mode || 'lesson'))) return;
    L.def = def; L.i = 0; L.orient = def.orient || 'w';
    renderStep();
  }
  function stepHeader() {
    const d = L.def;
    return `${d.steps.length > 1 ? progressBar(L.i, d.steps.length) : ''}${d.ref ? `<div class="ref">📖 ${esc(d.ref)}</div>` : ''}`;
  }
  function renderStep() {
    const d = L.def, st = d.steps[L.i];
    L.st = st; L.k = 0; L.wrong = 0; L.busy = false; L.solved = false; L.userMoves = 0; L.skipArmed = false;
    ctx.setInput(null);
    const userSide = st.side || (st.fen === 'start' ? 'w' : st.fen.split(' ')[1]);
    L.userSide = userSide;
    const orient = st.t === 'find' || st.t === 'play' ? userSide : L.orient;
    board(st.fen, orient);
    arrows(st.arrows); marks(st.marks);
    const nav = `<div class="pbtns">${L.i > 0 ? '<button class="btn sm" id="stPrev">◀ Zurück</button>' : ''}<button class="btn sm primary" id="stNext">${L.i < d.steps.length - 1 ? 'Weiter ▶' : (d.finishLabel || 'Fertig ✓')}</button></div>`;
    let body = `${stepHeader()}<div class="steptext">${st.text}</div>`;
    if (st.t === 'quiz') body += `<div class="quiz">${st.opts.map((o, i) => `<button class="qopt" data-i="${i}">${o[0]}</button>`).join('')}</div><div class="qexp" id="qexp"></div>`;
    if (st.t === 'find') body += `<div class="findctl"><span class="tag">${L.userSide === 'w' ? 'Weiß' : 'Schwarz'} am Zug</span><button class="btn sm" id="hintBtn">Tipp</button><button class="btn sm" id="solBtn">Lösung</button></div><div id="fb" class="fb"></div>`;
    if (st.t === 'squares') body += `<div id="fb" class="fb"><span class="muted small">Klick die Felder direkt auf dem Brett.</span></div>`;
    if (st.t === 'play') body += `<div class="findctl"><span class="tag" id="playTag">${goalText(st)}</span><button class="btn sm" id="hintBtn">Tipp (Stockfish)</button><button class="btn sm" id="restartBtn">Neu starten</button></div><div id="fb" class="fb"></div>`;
    if (st.t === 'imb') body += `<div class="imbs">${imbalanceReport(L.pos, 'w').map((l) => `<div class="imb"><b>${l.k}</b><span>${l.t}</span></div>`).join('')}</div>`;
    if (st.t === 'show' && st.play) body += `<div class="findctl"><button class="btn sm" id="replayBtn">▶ Nochmal abspielen</button><span id="playLine" class="small pvline"></span></div>`;
    ctx.panel(body + nav, { title: esc(d.title), sub: esc(d.sub || '') });
    const next = $('#stNext');
    const needsSolve = ['find', 'squares', 'play', 'quiz'].includes(st.t) && !d.free;
    if (needsSolve) next.classList.add('wait');
    next.onclick = () => {
      if (needsSolve && !L.solved && !L.skipArmed) { L.skipArmed = true; toast('Aufgabe noch nicht gelöst – nochmal klicken zum Überspringen.'); return; }
      if (L.i < d.steps.length - 1) { L.i++; renderStep(); } else finishSteps();
    };
    const prev = $('#stPrev'); if (prev) prev.onclick = () => { L.i--; renderStep(); };
    if (st.t === 'show' && st.play) { autoPlay(st); $('#replayBtn').onclick = () => { board(st.fen, orient); autoPlay(st); }; }
    if (st.t === 'quiz') $$('.qopt').forEach((b) => (b.onclick = () => quizAnswer(+b.dataset.i, b)));
    if (st.t === 'find') setupFind(st);
    if (st.t === 'squares') setupSquares(st);
    if (st.t === 'play') setupPlay(st);
    if (d.onStep) d.onStep(L.i, st);
  }
  function solvedNow(msg) {
    L.solved = true; const n = $('#stNext'); if (n) n.classList.remove('wait');
    if (msg) { const fb = $('#fb'); if (fb) fb.innerHTML = `<div class="ok">${msg}</div>`; }
    if (L.def.onSolved) L.def.onSolved(L.i, L.wrong);
    if (L.def.autoNext) setTimeout(() => { if (L && L.def && L.solved) $('#stNext') && $('#stNext').click(); }, L.def.autoNext);
  }
  async function autoPlay(st) {
    const token = (L.playToken = Math.random());
    const line = $('#playLine'); const played = [];
    for (const s of st.play) {
      await sleep(850);
      if (!L || L.playToken !== token) return;
      const m = await playOn(s); if (!m) break;
      played.push(m); if (line) line.innerHTML = played.map((x, i) => fig(x.san)).join(' ');
      arrows([]);
    }
  }
  function quizAnswer(i, btn) {
    const o = L.st.opts[i];
    $('#qexp').innerHTML = `<div class="${o[1] ? 'ok' : 'no'}">${o[2] || ''}</div>`;
    btn.classList.add(o[1] ? 'right' : 'wrong');
    sound(o[1] ? 'good' : 'bad');
    if (o[1]) { $$('.qopt').forEach((b) => (b.disabled = true)); solvedNow(); }
  }
  // --- find ---
  function setupFind(st) {
    moveInput((uci) => findMove(uci), () => L.userSide);
    $('#hintBtn').onclick = () => { const exp = expectedMove(); if (exp) { marks([[sqName(exp.from), 'g']]); if (st.hint) $('#fb').innerHTML = `<div class="muted">${st.hint}</div>`; } };
    $('#solBtn').onclick = async () => { const exp = expectedMove(); if (!exp) return; arrows([[sqName(exp.from), sqName(exp.to), 'g']]); L.wrong += 2; };
  }
  function expectedMove() { const s = L.st.sol[L.k]; if (!s) return null; return L.pos.clone().move(s); }
  async function findMove(uci) {
    const st = L.st, c = L.pos;
    const m = c.clone().move(uci); if (!m) return;
    const exp = st.sol[L.k];
    const isLast = L.k >= st.sol.length - 1;
    let ok = norm(m.san) === norm(exp) || (L.k === 0 && st.accept && st.accept.map(norm).includes(norm(m.san)));
    if (!ok && st.mate && isLast) { const t = c.clone(); t.move(uci); ok = t.isCheckmate(); }
    if (!ok && st.engineCheck && L.k === 0) ok = await engineAccepts(uci);
    if (!ok) {
      L.wrong++; sound('bad'); scene().frogMood('surprised');
      const fb = $('#fb'); if (fb) fb.innerHTML = `<div class="no">${fig(m.san)} ist es nicht. ${L.wrong >= 2 && st.hint ? st.hint : 'Versuch es nochmal!'}</div>`;
      if (L.wrong >= 2) { const e = expectedMove(); if (e) marks([[sqName(e.from), 'g']]); }
      if (L.def.onWrong) L.def.onWrong(L.i, m);
      return;
    }
    arrows([]); marks([]);
    await playOn(uci); L.k++;
    if (L.k < st.sol.length) {
      await sleep(450);
      await playOn(st.sol[L.k]); L.k++;
    }
    if (L.k >= st.sol.length) { sound('good'); scene().frogMood('clap'); solvedNow(`✓ ${st.done || 'Richtig!'}`); ctx.setInput(null); }
  }
  async function engineAccepts(uci) {
    const st = L.st, c = L.pos.clone(); c.move(uci);
    $('#fb').innerHTML = '<div class="muted">Stockfish prüft deinen Zug…</div>';
    const r = await ctx.engCoach.analyze(c.fen(), { depth: 12, movetime: 800 });
    if (!r.lines[0]) return false;
    const cp = scoreToWhiteCp(r.lines[0].score, c.turn);
    const loss = L.userSide === 'w' ? winPct(st.cpBest) - winPct(cp) : winPct(cp) - winPct(st.cpBest);
    return loss < 3;
  }
  // --- squares ---
  function setupSquares(st) {
    L.found = [];
    ctx.setInput({ pos: () => L.pos, canPick: () => false, onSquare: (s) => {
      if (L.solved) return;
      const name = sqName(s);
      const ok = st.ordered ? st.ans[L.found.length] === name : st.ans.includes(name) && !L.found.includes(name);
      if (ok) {
        L.found.push(name); sound('move');
        marks(L.found.map((f) => [f, 'g']));
        if (L.found.length >= st.ans.length) { sound('good'); solvedNow(`✓ ${st.done || 'Genau!'}`); }
        else $('#fb').innerHTML = `<div class="ok">${name} ✓ – weiter!</div>`;
      } else {
        L.wrong++; sound('bad');
        scene().setMarks([...L.found.map((f) => ({ sq: sqI(f), color: COL.g, opacity: 0.5 })), { sq: s, color: COL.r, opacity: 0.55 }]);
        setTimeout(() => marks(L.found.map((f) => [f, 'g'])), 600);
        $('#fb').innerHTML = `<div class="no">${name} – nein.${st.ordered ? ' Gesucht: <b>' + st.ans[L.found.length] + '</b>' : ''}</div>`;
      }
    } });
  }
  // --- play gegen Stockfish ---
  function goalText(st) { return { mate: `Ziel: Matt${st.maxMoves ? ` in max. ${st.maxMoves} Zügen` : ''}`, promote: 'Ziel: Bauer umwandeln', hold: `Ziel: ${st.moves} Züge halten`, win: 'Ziel: gewinnen' }[st.goal]; }
  function setupPlay(st) {
    L.userMoves = 0; L.playOver = false;
    moveInput((uci) => playUser(uci), () => L.userSide);
    $('#restartBtn').onclick = () => renderStep();
    $('#hintBtn').onclick = async () => { const r = await ctx.engCoach.analyze(L.pos.fen(), { depth: 16, movetime: 1200 }); if (r.bestmove) arrows([[r.bestmove.slice(0, 2), r.bestmove.slice(2, 4), 'g']]); };
    if (L.pos.turn !== L.userSide) setTimeout(engineReply, 600);
  }
  async function playUser(uci) {
    if (L.playOver) return;
    arrows([]);
    const m = await playOn(uci); if (!m) return;
    L.userMoves++;
    if (checkPlayGoal(m, true)) return;
    engineReply();
  }
  async function engineReply() {
    const token = L.st; L.busy = true; scene().frogThink(true);
    const r = await ctx.engPlay.analyze(L.pos.fen(), { depth: 16, movetime: 1000, skill: 20 });
    scene().frogThink(false);
    if (!L || L.st !== token || L.playOver) { if (L) L.busy = false; return; }
    L.busy = false;
    if (!r.bestmove) { checkPlayGoal(null, false); return; }
    const m = await playOn(r.bestmove);
    checkPlayGoal(m, false);
  }
  function checkPlayGoal(m, byUser) {
    const st = L.st, p = L.pos, tag = $('#playTag');
    const fail = (t) => { L.playOver = true; sound('bad'); $('#fb').innerHTML = `<div class="no">${t} <button class="btn sm" id="again">Nochmal</button></div>`; $('#again').onclick = () => renderStep(); ctx.setInput(null); return true; };
    const win = (t) => { L.playOver = true; sound('win'); scene().frogMood('clap'); solvedNow(`✓ ${t}`); ctx.setInput(null); return true; };
    const userIsWinner = p.isCheckmate() && p.turn !== L.userSide;
    if (st.goal === 'hold') {
      if (p.isCheckmate()) return fail('Matt – leider verloren.');
      if (m && !byUser && m.promotion) return fail('Der Gegner hat umgewandelt.');
      if (p.isDraw()) return win('Remis gehalten – perfekt verteidigt!');
      if (tag) tag.textContent = `Gehalten: ${L.userMoves}/${st.moves}`;
      if (L.userMoves >= st.moves) return win(`${st.moves} Züge gehalten – das ist die Technik!`);
      return false;
    }
    if (userIsWinner) return win('Schachmatt!');
    if (p.isCheckmate()) return fail('Du wurdest mattgesetzt.');
    if (p.isDraw()) return fail(p.isStalemate() ? 'Patt! Vorsicht mit der Dame – immer ein Fluchtfeld lassen.' : 'Remis – das war ein Gewinn.');
    if (st.goal === 'promote' && m && byUser && m.promotion) return win('Umgewandelt – Endspiel gewonnen!');
    if (m && !byUser && m.promotion) return fail('Der Gegner hat umgewandelt.');
    if (st.goal === 'win') {
      const opp = L.userSide === 'w' ? 'b' : 'w';
      const oppPieces = p.board.filter((x) => x && colorOf(x) === opp && typeOf(x) !== 'k').length;
      const mine = p.board.filter((x) => x && colorOf(x) === L.userSide && 'qr'.includes(typeOf(x))).length;
      if (!oppPieces && mine) return win('Der Bauer ist weg – der Rest ist Technik. Gewonnen!');
    }
    if (st.maxMoves && L.userMoves >= st.maxMoves && byUser) return fail(`Mehr als ${st.maxMoves} Züge – geht schneller! Tipp: ${st.goal === 'mate' ? 'König mithelfen lassen.' : ''}`);
    if (tag && st.maxMoves) tag.textContent = `${goalText(st)} · Zug ${L.userMoves}`;
    return false;
  }
  function finishSteps() {
    const d = L.def;
    if (d.onFinish) { d.onFinish(); return; }
    ctx.panel(`<div class="done"><p class="lead">✓ Geschafft!</p></div>`, { title: esc(d.title) });
  }

  // ---------- Buch-Modus ----------
  function openBookList() {
    const done = store.get('lessons', {});
    const nextIdx = BOOK.findIndex((b) => !done[b.id]);
    const { card } = modal(`<h2>Buch-Modus</h2><p class="muted">Begleitkurs zu Jeremy Silman, <i>How to Reassess Your Chess</i> (3. Aufl.). Jede Lektion: kurze Erklärung → du klickst, ziehst, entscheidest. Lies danach die angegebenen Seiten – jetzt kannst du dir die Züge vorstellen.</p>
      <div class="booklist">${BOOK.map((b, i) => `<button class="bitem ${done[b.id] ? 'done' : ''} ${i === nextIdx ? 'next' : ''}" data-i="${i}"><span class="bp">${b.part}</span><b>${b.title}</b><span class="small muted">${b.steps.length} Schritte · ${esc(b.ref.replace('Buch: ', ''))}</span>${done[b.id] ? '<span class="chk">✓</span>' : ''}</button>`).join('')}</div>`, { wide: true });
    $$('.bitem', card).forEach((b) => (b.onclick = () => startLesson(+b.dataset.i)));
  }
  function startLesson(i) {
    const b = BOOK[i];
    runSteps({ ...b, sub: b.part, mode: 'lesson', finishLabel: 'Lektion abschließen ✓', onFinish: () => {
      const done = store.get('lessons', {}); done[b.id] = Date.now(); store.set('lessons', done); planDone('book');
      sound('win');
      const nx = BOOK[i + 1];
      ctx.panel(`<div class="done"><p class="lead">✓ ${esc(b.title)} geschafft!</p><p>Lies jetzt im Buch: <b>${esc(b.ref.replace('Buch: ', ''))}</b>. Wenn dort Züge stehen, die du nicht siehst: <b>Buch-Begleiter</b> öffnen und eintippen.</p>
        <div class="pbtns">${nx ? `<button class="btn primary" id="nxL">Weiter: ${esc(nx.part)} ▶</button>` : ''}<button class="btn" data-act="roadmap">Lernpfad</button><button class="btn" id="toComp">Buch-Begleiter</button></div></div>`, { title: 'Buch-Modus' });
      if (nx) $('#nxL').onclick = () => startLesson(i + 1);
      $('#toComp').onclick = () => startCompanion();
      ctx.say('Quak! Lektion geschafft. Jetzt das Kapitel im Buch lesen – du wirst staunen, wie viel klarer es ist.', { log: false });
    } });
  }

  // ---------- Taktik ----------
  function openPuzzleList() {
    const solved = store.get('puzzles', {});
    const { card } = modal(`<h2>Taktik-Training</h2><p class="muted">Erst Schachs, dann Schläge, dann Drohungen prüfen. Jede Aufgabe ist ein Muster, das in echten Partien immer wieder auftaucht.</p>
      <div class="pgrid">${PUZZLES.map((p, i) => `<button class="pz ${solved[p.id] ? 'done' : ''}" data-i="${i}"><b>${i + 1}</b><span>${esc(p.motif)}</span></button>`).join('')}</div>
      <div class="actions"><button class="btn" id="spr">Puzzle-Sprint (3 Min.)</button><button class="btn primary" id="allPz">Alle der Reihe nach</button></div>`, { wide: true });
    $$('.pz', card).forEach((b) => (b.onclick = () => startPuzzles(+b.dataset.i)));
    $('#allPz', card).onclick = () => startPuzzles(Math.max(0, PUZZLES.findIndex((p) => !solved[p.id])));
    $('#spr', card).onclick = () => startSprint();
  }
  function puzzleStep(p, i) { return { t: 'find', fen: p.fen, sol: p.sol, accept: p.accept, mate: p.mate, text: `<b>Aufgabe ${i + 1}: ${esc(p.motif)}</b><br>${p.mate ? `Matt in ${p.mate}! ` : 'Finde den besten Zug. '}<span class="muted">${esc(p.text)}</span>`, hint: p.text, done: 'Gelöst!' }; }
  function startPuzzles(start) {
    runSteps({ title: 'Taktik-Training', sub: 'Muster erkennen', mode: 'puzzle', steps: PUZZLES.map(puzzleStep), finishLabel: 'Fertig ✓',
      onSolved: (i, wrong) => { const s = store.get('puzzles', {}); if (!wrong) s[PUZZLES[i].id] = Date.now(); store.set('puzzles', s); },
      onFinish: () => { ctx.panel('<div class="done"><p class="lead">Alle Aufgaben durch! 💪</p><div class="pbtns"><button class="btn primary" id="toSprint">Puzzle-Sprint</button><button class="btn" data-act="learn">Übersicht</button></div></div>', { title: 'Taktik' }); $('#toSprint').onclick = () => startSprint(); },
      autoNext: 1100 }).then(() => { if (L) { L.i = start; renderStep(); } });
  }
  async function startSprint() {
    if (!(await enter('sprint'))) return;
    const pool = PUZZLES.map((p, i) => puzzleStep(p, i));
    for (const m of store.get('mistakes', []).slice(0, 30)) pool.push(mistakeStep(m));
    pool.sort(() => Math.random() - 0.5);
    let score = 0, misses = 0, end = Date.now() + 180000;
    L.def = { title: 'Puzzle-Sprint', steps: pool, mode: 'sprint', autoNext: 500,
      onSolved: (i, wrong) => { if (!wrong) { score++; } },
      onWrong: () => { misses++; sound('bad'); setTimeout(() => nextP(), 600); },
      onFinish: () => finish() };
    L.i = 0; L.orient = 'w';
    const nextP = () => { if (!L || L.mode !== 'sprint') return; if (L.i < pool.length - 1) { L.i++; renderStep(); drawSprintHead(); } else finish(); };
    L.def.onSolved = (i, wrong) => { if (!wrong) score++; setTimeout(nextP, 500); };
    L.def.autoNext = 0;
    const drawSprintHead = () => { const h = $('#sprintHead') || (() => { const d = document.createElement('div'); d.id = 'sprintHead'; d.className = 'sprinthead'; $('#pBody').prepend(d); return d; })(); h.innerHTML = `<b>${score}</b> gelöst · ${misses} Fehler · <span id="sprT">${Math.max(0, Math.ceil((end - Date.now()) / 1000))}s</span>`; };
    const finish = () => {
      if (!L || L.mode !== 'sprint' || L.finished) return; L.finished = true; clearInterval(L.timer); ctx.setInput(null);
      const best = store.get('sprintBest', 0); if (score > best) store.set('sprintBest', score); planDone('sprint');
      sound('win');
      ctx.panel(`<div class="done"><p class="lead">Zeit! <b>${score}</b> Aufgaben gelöst.</p><p>${score > best ? '🏆 Neuer Rekord!' : `Rekord: ${best}`}</p><div class="pbtns"><button class="btn primary" id="sAgain">Nochmal</button><button class="btn" data-act="learn">Übersicht</button></div></div>`, { title: 'Puzzle-Sprint' });
      $('#sAgain').onclick = () => startSprint();
    };
    L.timer = setInterval(() => { const t = $('#sprT'); if (t) t.textContent = Math.max(0, Math.ceil((end - Date.now()) / 1000)) + 's'; if (Date.now() >= end) finish(); }, 250);
    renderStep(); drawSprintHead();
  }

  // ---------- Endspiele ----------
  function openEndgameList() {
    const done = store.get('endgames', {});
    const { card } = modal(`<h2>Endspiel-Drills</h2><p class="muted">Gegen volle Stockfish-Stärke. Diese Stellungen kommen in echten Partien ständig vor – wer sie kann, gewinnt „gewonnene“ Partien auch wirklich.</p>
      <div class="booklist">${ENDGAMES.map((e, i) => `<button class="bitem ${done[e.id] ? 'done' : ''}" data-i="${i}"><b>${e.title}</b><span class="small muted">${esc(e.text)}</span>${done[e.id] ? '<span class="chk">✓</span>' : ''}</button>`).join('')}</div>`, { wide: true });
    $$('.bitem', card).forEach((b) => (b.onclick = () => startEndgame(+b.dataset.i)));
  }
  function startEndgame(i) {
    const e = ENDGAMES[i];
    runSteps({ title: e.title, sub: 'Endspiel-Drill', mode: 'endgame', steps: [{ t: 'play', fen: e.fen, side: e.side, goal: e.goal, moves: e.moves, maxMoves: e.maxMoves, text: e.text }],
      onSolved: () => { const d = store.get('endgames', {}); d[e.id] = Date.now(); store.set('endgames', d); },
      finishLabel: ENDGAMES[i + 1] ? 'Nächstes Endspiel ▶' : 'Fertig ✓',
      onFinish: () => (ENDGAMES[i + 1] ? startEndgame(i + 1) : openEndgameList()) });
  }

  // ---------- Fehler-Trainer ----------
  function mistakeStep(m) {
    const side = m.fen.split(' ')[1];
    return { t: 'find', fen: m.fen, sol: [m.bestSan || m.best], engineCheck: true, cpBest: m.cpBest, side, mid: m.id,
      text: `<b>Aus deiner Partie:</b> Hier hast du <b class="bad">${fig(m.playedSan || m.played)}</b> gespielt. Finde den besseren Zug!`, hint: m.better || '', done: `${m.better || ''}` };
  }
  async function startMistakes() {
    const all = store.get('mistakes', []);
    const due = all.filter((m) => m.due <= today());
    if (!all.length) {
      modal(`<h2>Fehler-Trainer</h2><p>Noch leer. Spiel eine Partie gegen Professor Quak und starte danach die <b>Analyse</b> – deine Fehler landen automatisch hier.</p><p class="muted small">Warum das so wirkt: Du lernst genau die Muster, die <i>dir</i> Punkte kosten – und wiederholst sie in wachsenden Abständen, bis sie sitzen.</p><div class="actions"><button class="btn primary" data-act="setup">Partie starten</button></div>`);
      return;
    }
    const list = due.length ? due : all.slice(0, 10);
    runSteps({ title: 'Fehler-Trainer', sub: due.length ? `${due.length} fällig` : 'Freies Üben', mode: 'mistakes', steps: list.map(mistakeStep), finishLabel: 'Fertig ✓',
      onSolved: (i, wrong) => {
        const id = list[i].id; const arr = store.get('mistakes', []); const it = arr.find((x) => x.id === id); if (!it) return;
        if (!wrong) { it.box = Math.min(5, (it.box || 0) + 1); it.due = today() + INTERVALS[it.box]; } else { it.box = 0; it.due = today() + 1; }
        store.set('mistakes', arr);
      },
      onFinish: () => { planDone('mistakes'); ctx.panel('<div class="done"><p class="lead">✓ Fehler-Training erledigt.</p><p class="muted">Gelöste Stellungen kommen in 1, 3, 7, 14, 30 Tagen wieder.</p><div class="pbtns"><button class="btn" data-act="learn">Übersicht</button><button class="btn primary" data-act="setup">Neue Partie</button></div></div>', { title: 'Fehler-Trainer' }); } });
  }

  // ---------- Eröffnungs-Training ----------
  function allLines() { return REPERTOIRE.concat(store.get('customLines', [])); }
  function srs(kind) { return store.get('srs.' + kind, {}); }
  function isDue(kind, id) { const s = srs(kind)[id]; return s ? s.due <= today() : false; }
  function openOpeningList() {
    const sr = srs('open'); const lines = allLines();
    const groups = {}; for (const l of lines) (groups[l.group || 'Eigene Linien'] ||= []).push(l);
    const due = lines.filter((l) => isDue('open', l.id));
    const { card } = modal(`<h2>Eröffnungs-Training</h2><p class="muted">Erst <b>lernen</b> (Pfeile zeigen die Züge + Idee), dann <b>abfragen</b>. Fehlerfrei → die Linie kommt in 1, 3, 7, 14, 30 Tagen wieder. So landet sie im Langzeitgedächtnis.</p>
      ${due.length ? `<button class="btn primary big" id="dueAll">Alle fälligen wiederholen (${due.length})</button>` : ''}
      ${Object.entries(groups).map(([g, ls]) => `<h3>${esc(g)}</h3><div class="olist">${ls.map((l) => { const s = sr[l.id]; const st = !s ? 'neu' : s.due <= today() ? 'fällig' : `in ${s.due - today()} T.`; return `<button class="oitem ${!s ? 'new' : s.due <= today() ? 'due' : 'ok'}" data-id="${l.id}"><span class="dot ${l.side}"></span><b>${esc(l.name)}</b><span class="small">${st} · Stufe ${s ? s.box : 0}</span></button>`; }).join('')}</div>`).join('')}
      <div class="actions"><button class="btn" id="addLine">+ Eigene Linie</button></div>`, { wide: true });
    $$('.oitem', card).forEach((b) => (b.onclick = () => startDrill([b.dataset.id])));
    const da = $('#dueAll', card); if (da) da.onclick = () => startDrill(due.map((l) => l.id));
    $('#addLine', card).onclick = addCustomLine;
  }
  function addCustomLine() {
    const { card, close } = modal(`<h2>Eigene Linie</h2><label>Name<input id="clN" placeholder="z.B. Mein Sizilianer"></label><label>Ich spiele<select id="clS"><option value="w">Weiß</option><option value="b">Schwarz</option></select></label><label>Züge (z.B. 1.e4 c5 2.Nf3 d6 3.d4)<textarea id="clM" rows="3"></textarea></label><p id="clE" class="bad small"></p><div class="actions"><button class="btn primary" id="clOk">Speichern</button></div>`);
    $('#clOk', card).onclick = () => {
      const r = parseMoves($('#clM', card).value, START_FEN);
      if (r.error) { $('#clE', card).textContent = r.error; return; }
      if (r.moves.length < 2) { $('#clE', card).textContent = 'Mindestens 2 Züge.'; return; }
      const arr = store.get('customLines', []);
      arr.push({ id: 'c' + Date.now(), side: $('#clS', card).value, group: 'Eigene Linien', name: $('#clN', card).value || 'Eigene Linie', moves: r.moves.map((m) => m.san).join(' '), notes: {} });
      store.set('customLines', arr); close(); openOpeningList();
    };
  }
  async function startDrill(ids) {
    if (!(await enter('drill'))) return;
    L.queue = ids.slice(); runNextDrill();
  }
  function runNextDrill() {
    const id = L.queue.shift();
    if (!id) { planDone('openings'); ctx.panel('<div class="done"><p class="lead">✓ Alle Linien wiederholt.</p><div class="pbtns"><button class="btn" data-act="openings">Repertoire</button><button class="btn primary" data-act="setup">Partie spielen</button></div></div>', { title: 'Eröffnungs-Training' }); return; }
    const line = allLines().find((l) => l.id === id); if (!line) { runNextDrill(); return; }
    const s = srs('open')[id];
    startLine(line, s ? 'test' : 'learn');
  }
  function startLine(line, mode) {
    const sans = line.moves.split(/\s+/).filter(Boolean);
    L.line = line; L.sans = sans; L.dmode = mode; L.k = 0; L.mist = 0; L.busy = false;
    board('start', line.side);
    renderDrillPanel();
    moveInput((uci) => drillMove(uci), () => line.side);
    stepDrill();
  }
  function renderDrillPanel(note = '') {
    const line = L.line; const n = L.sans.length;
    const done = L.sans.slice(0, L.k);
    let txt = ''; let num = 1;
    done.forEach((s, i) => { if (i % 2 === 0) txt += `${num}.`; txt += fig(s) + ' '; if (i % 2 === 1) num++; });
    ctx.panel(`<div class="tag big">${L.dmode === 'learn' ? 'Lernen – folge den Pfeilen' : 'Abfrage – ohne Hilfe'}</div>
      <div class="steps">${Array.from({ length: n }, (_, k) => `<i class="${k < L.k ? 'done' : k === L.k ? 'cur' : ''}"></i>`).join('')}</div>
      <div class="pvline">${txt || '…'}</div><div class="note" id="dnote">${note}</div><div id="fb" class="fb"></div>
      <div class="pbtns"><button class="btn sm" id="dRestart">Neu starten</button>${L.dmode === 'test' ? '<button class="btn sm" id="dLearn">Nochmal lernen</button>' : ''}</div>`, { title: esc(line.name), sub: `Du spielst ${line.side === 'w' ? 'Weiß' : 'Schwarz'}` });
    $('#dRestart').onclick = () => startLine(line, L.dmode);
    const dl = $('#dLearn'); if (dl) dl.onclick = () => startLine(line, 'learn');
  }
  async function stepDrill() {
    if (L.k >= L.sans.length) return finishLine();
    const exp = L.pos.clone().move(L.sans[L.k]);
    if (L.pos.turn !== L.line.side) {
      await sleep(L.dmode === 'learn' ? 650 : 350);
      if (!L || L.mode !== 'drill') return;
      await playOn(L.sans[L.k]); L.k++;
      renderDrillPanel(noteFor(L.k - 1));
      return stepDrill();
    }
    if (L.dmode === 'learn' && exp) arrows([[sqName(exp.from), sqName(exp.to), 'g']]);
  }
  function noteFor(k) { const n = L.line.notes && L.line.notes[k]; return n ? `<b>${fig(L.sans[k])}:</b> ${n}` : ''; }
  async function drillMove(uci) {
    const m = L.pos.clone().move(uci); if (!m) return;
    if (norm(m.san) !== norm(L.sans[L.k])) {
      L.mist++; sound('bad');
      const exp = L.pos.clone().move(L.sans[L.k]);
      arrows([[sqName(exp.from), sqName(exp.to), 'g']]);
      $('#fb').innerHTML = `<div class="no">${fig(m.san)} ist nicht die Repertoire-Linie. Theorie: <b>${fig(exp.san)}</b>${L.line.notes && L.line.notes[L.k] ? ' – ' + L.line.notes[L.k] : ''}</div>`;
      return;
    }
    arrows([]);
    await playOn(uci); L.k++;
    renderDrillPanel(noteFor(L.k - 1));
    stepDrill();
  }
  function finishLine() {
    const sr = srs('open'); const id = L.line.id; const s = sr[id] || { box: 0, due: today() };
    let msg;
    if (L.dmode === 'learn') { msg = 'Gelernt! Jetzt kommt die Abfrage – ohne Pfeile.'; sr[id] = { box: 0, due: today() }; store.set('srs.open', sr); sound('good'); ctx.panel(`<div class="done"><p class="lead">${msg}</p><div class="pbtns"><button class="btn primary" id="dTest">Abfrage starten</button></div></div>`, { title: esc(L.line.name) }); $('#dTest').onclick = () => startLine(L.line, 'test'); return; }
    if (L.mist === 0) { s.box = Math.min(5, s.box + 1); s.due = today() + INTERVALS[s.box]; msg = `Fehlerfrei! Nächste Wiederholung in ${INTERVALS[s.box]} Tag(en).`; sound('win'); }
    else { s.box = 0; s.due = today() + 1; msg = `${L.mist} Fehler – die Linie kommt morgen wieder.`; sound('bad'); }
    sr[id] = s; store.set('srs.open', sr);
    ctx.panel(`<div class="done"><p class="lead">${msg}</p><div class="pbtns">${L.queue.length ? `<button class="btn primary" id="dNext">Nächste Linie (${L.queue.length})</button>` : '<button class="btn primary" data-act="openings">Repertoire</button>'}<button class="btn" id="dAgain">Nochmal</button><button class="btn" id="dPlay">Gegen Frosch ausprobieren</button></div></div>`, { title: esc(L.line.name) });
    const nx = $('#dNext'); if (nx) nx.onclick = () => runNextDrill();
    $('#dAgain').onclick = () => startLine(L.line, 'test');
    $('#dPlay').onclick = () => { const fen = L.pos.fen(); ctx.leaveCurrent().then((ok) => ok && ctx.newGame({ mode: 'frog', me: L.line.side, fen, clock: { on: false }, help: { w: 3, b: 3 }, level: ctx.suggestedLevel() })); };
  }

  // ---------- Buch-Begleiter ----------
  async function startCompanion() {
    if (!(await enter('companion'))) return;
    L.startFen = START_FEN; L.moves = []; L.idx = 0; L.text = store.get('compText', '1.e4 e5 2.Nf3 Nc6 3.Bb5 a6');
    board(L.startFen, 'w');
    renderCompanion();
    moveInput((uci) => companionMove(uci));
  }
  function compPosAt(i) { const c = new Chess(L.startFen); for (const m of L.moves.slice(0, i)) c.move(m.uci); return c; }
  function renderCompanion(msg = '') {
    const startTxt = L.startFen === START_FEN ? 'Grundstellung' : 'Eigene Stellung';
    let list = ''; let c = new Chess(L.startFen); let num = c.fullmove, white = c.turn === 'w';
    L.moves.forEach((m, i) => { if (white) list += `<span class="mn">${num}.</span>`; else if (i === 0) list += `<span class="mn">${num}…</span>`; list += `<span class="mv ${i + 1 === L.idx ? 'cur' : ''}" data-ci="${i + 1}">${fig(m.san)}</span> `; if (!white) num++; white = !white; });
    ctx.panel(`<p class="small muted">Tipp eine Zugfolge aus dem Buch ein (englische Notation K Q R B N oder deutsch K D T L S) – oder zieh einfach auf dem Brett.</p>
      <textarea id="cText" rows="3" placeholder="1.d4 Nf6 2.c4 e6 3.Nc3 Bb4">${esc(L.text)}</textarea>
      <div class="pbtns"><button class="btn sm primary" id="cLoad">▶ Anzeigen</button><button class="btn sm" id="cEdit">Stellung aufbauen</button><button class="btn sm" id="cFen">FEN</button><button class="btn sm" id="cReset">Grundstellung</button></div>
      <div class="fb" id="fb">${msg}</div>
      <div class="navrow"><button class="btn sm" data-cn="0">⏮</button><button class="btn sm" data-cn="-1">◀</button><span class="small">${startTxt} · Zug ${L.idx}/${L.moves.length}</span><button class="btn sm" data-cn="1">▶</button><button class="btn sm" data-cn="99">⏭</button></div>
      <div class="cmoves">${list || '<span class="muted small">Noch keine Züge</span>'}</div>
      <div class="pbtns"><button class="btn sm" id="cAna">Stockfish-Analyse</button><button class="btn sm" data-act="imb">Ungleichgewichte</button><button class="btn sm" data-act="flip">Drehen</button><button class="btn sm" id="cPlay">Gegen Frosch weiterspielen</button></div>
      <div id="cAnaOut"></div>`, { title: 'Buch-Begleiter', sub: 'Züge sehen statt nur lesen' });
    $('#cLoad').onclick = () => { L.text = $('#cText').value; store.set('compText', L.text); const r = parseMoves(L.text, L.startFen); L.moves = r.moves; companionGo(r.moves.length ? 0 : 0, true); if (r.error) renderCompanion(`<div class="no">${esc(r.error)}</div>`); else { renderCompanion(`<div class="ok">${r.moves.length} Züge geladen – mit ▶ oder Pfeiltasten durchgehen.</div>`); autoStep(); } };
    $('#cEdit').onclick = () => startEditor();
    $('#cFen').onclick = () => { const { card, close } = modal(`<h2>FEN eingeben</h2><input id="fenIn" value="${esc(compPosAt(L.idx).fen())}"><p id="fenE" class="bad small"></p><div class="actions"><button class="btn primary" id="fenOk">Laden</button></div>`); $('#fenOk', card).onclick = () => { try { const c2 = new Chess($('#fenIn', card).value); L.startFen = c2.fen(); L.moves = []; L.idx = 0; close(); companionGo(0); } catch (e) { $('#fenE', card).textContent = 'Ungültige FEN'; } }; };
    $('#cReset').onclick = () => { L.startFen = START_FEN; L.moves = []; L.idx = 0; companionGo(0); };
    $('#cAna').onclick = () => companionAnalyze();
    $('#cPlay').onclick = () => { const p = compPosAt(L.idx); ctx.leaveCurrent().then((ok) => ok && ctx.newGame({ mode: 'frog', me: p.turn, fen: p.fen(), clock: { on: false }, help: { w: 3, b: 3 }, level: ctx.suggestedLevel() })); };
    $$('[data-cn]').forEach((b) => (b.onclick = () => { const v = +b.dataset.cn; companionGo(v === 0 ? 0 : v === 99 ? L.moves.length : L.idx + v); }));
    $$('[data-ci]').forEach((b) => (b.onclick = () => companionGo(+b.dataset.ci)));
  }
  async function autoStep() {
    const token = (L.playToken = Math.random());
    for (let i = 1; i <= L.moves.length; i++) { await sleep(700); if (!L || L.playToken !== token || L.mode !== 'companion') return; await companionGo(i, false, true); }
  }
  async function companionGo(i, quiet, animate = false) {
    i = Math.max(0, Math.min(L.moves.length, i));
    if (animate && i === L.idx + 1) { const m = L.moves[i - 1]; const mm = L.pos.move(m.uci); L.idx = i; if (mm) await ctx.animateMove(L.pos, mm); }
    else { L.idx = i; L.pos = compPosAt(i); S.pos = L.pos; scene().resetCaptured(); ctx.showPos(L.pos); }
    scene().setArrows([]);
    if (!quiet) renderCompanion();
    const op = identifyOpening(L.pos);
    if (op.opening && L.startFen === START_FEN && i > 0) { const fb = $('#fb'); if (fb) fb.innerHTML = `<span class="muted">📖 ${esc(op.opening.name)} – ${esc(op.opening.idea)}</span>`; }
  }
  async function companionMove(uci) {
    if (L.idx < L.moves.length) L.moves = L.moves.slice(0, L.idx);
    const m = L.pos.move(uci); if (!m) return;
    L.moves.push(m); L.idx++;
    await ctx.animateMove(L.pos, m);
    L.pos = compPosAt(L.idx); S.pos = L.pos;
    renderCompanion();
  }
  async function companionAnalyze() {
    const fen = L.pos.fen(); const out = $('#cAnaOut'); out.innerHTML = '<p class="muted small">Stockfish rechnet…</p>';
    const r = await ctx.engCoach.analyze(fen, { depth: 18, movetime: 2500, multipv: 3 });
    const cols = [0x2f9e44, 0x3b82f6, 0xf2c94c];
    scene().setArrows(r.lines.map((l, i) => ({ from: sqI(l.move.slice(0, 2)), to: sqI(l.move.slice(2, 4)), color: cols[i], opacity: i ? 0.55 : 0.85 })));
    out.innerHTML = r.lines.map((l, i) => { const d = describeMove(fen, l.move); return `<div class="hint h${i}"><span class="hn">${i + 1}</span><b>${fig(d.san)}</b> <span class="ev">${formatScore(scoreToWhiteCp(l.score, L.pos.turn))}</span><div class="small">${d.text}</div><div class="pv">${pvToSan(fen, l.pv, 6).map((x) => fig(x.san)).join(' ')}</div></div>`; }).join('');
  }
  // Stellungseditor
  function startEditor() {
    const ed = { piece: 'P', board: compPosAt(L.idx).board.slice(), turn: compPosAt(L.idx).turn };
    L.editor = ed;
    const pieces = ['K', 'Q', 'R', 'B', 'N', 'P', 'k', 'q', 'r', 'b', 'n', 'p', 'x'];
    const sym = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙', k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟', x: '✕' };
    const draw = () => { scene().setPosition(ed.board); scene().setCapturedFromBoard(ed.board); };
    ctx.panel(`<p class="small muted">Wähle eine Figur und klick aufs Brett (gleiche Figur nochmal = entfernen). So baust du jedes Diagramm aus dem Buch nach.</p>
      <div class="palette">${pieces.map((p) => `<button data-p="${p}" class="${p === ed.piece ? 'on' : ''}">${sym[p]}</button>`).join('')}</div>
      <div class="seg" id="edTurn"><button data-v="w" class="${ed.turn === 'w' ? 'on' : ''}">Weiß am Zug</button><button data-v="b" class="${ed.turn === 'b' ? 'on' : ''}">Schwarz am Zug</button></div>
      <div class="pbtns"><button class="btn sm" id="edClear">Leeren</button><button class="btn sm" id="edStart">Grundstellung</button><button class="btn sm primary" id="edDone">Fertig ✓</button></div><p class="bad small" id="edE"></p>`, { title: 'Stellung aufbauen' });
    $$('.palette button').forEach((b) => (b.onclick = () => { ed.piece = b.dataset.p; $$('.palette button').forEach((x) => x.classList.toggle('on', x === b)); }));
    $$('#edTurn button').forEach((b) => (b.onclick = () => { ed.turn = b.dataset.v; $$('#edTurn button').forEach((x) => x.classList.toggle('on', x === b)); }));
    $('#edClear').onclick = () => { ed.board = new Array(64).fill(null); draw(); };
    $('#edStart').onclick = () => { ed.board = new Chess().board.slice(); draw(); };
    $('#edDone').onclick = () => {
      const fen = boardToFen(ed.board, ed.turn);
      try {
        const c = new Chess(fen);
        if (c.board.filter((p) => p === 'K').length !== 1 || c.board.filter((p) => p === 'k').length !== 1) throw new Error('Jede Seite braucht genau einen König.');
        if (c.inCheck(ed.turn === 'w' ? 'b' : 'w')) throw new Error('Die Seite, die nicht am Zug ist, steht im Schach.');
        if (c.board.some((p, s) => p && typeOf(p) === 'p' && (s < 8 || s > 55))) throw new Error('Bauern dürfen nicht auf der 1. oder 8. Reihe stehen.');
        L.startFen = fen; L.moves = []; L.idx = 0; L.editor = null;
        moveInput((uci) => companionMove(uci)); companionGo(0);
      } catch (e) { $('#edE').textContent = e.message; }
    };
    ctx.setInput({ pos: () => L.pos, canPick: () => false, onSquare: (s) => {
      if (ed.piece === 'x') ed.board[s] = null;
      else ed.board[s] = ed.board[s] === ed.piece ? null : ed.piece;
      draw();
    } });
    draw();
  }
  function boardToFen(b, turn) {
    let s = '';
    for (let r = 7; r >= 0; r--) { let e = 0; for (let f = 0; f < 8; f++) { const p = b[r * 8 + f]; if (!p) e++; else { if (e) { s += e; e = 0; } s += p; } } if (e) s += e; if (r) s += '/'; }
    let c = '';
    if (b[4] === 'K') { if (b[7] === 'R') c += 'K'; if (b[0] === 'R') c += 'Q'; }
    if (b[60] === 'k') { if (b[63] === 'r') c += 'k'; if (b[56] === 'r') c += 'q'; }
    return `${s} ${turn} ${c || '-'} - 0 1`;
  }

  // ---------- Koordinaten ----------
  async function startCoords() {
    if (!(await enter('coords'))) return;
    const pos = board('8/8/8/8/8/8/8/8 w - - 0 1', Math.random() < 0.5 ? 'w' : 'b');
    let score = 0, target = null, end = 0, running = false;
    const render = () => ctx.panel(`<div class="coordbig" id="cTarget">${running ? target : '?'}</div><div class="sprinthead"><b id="cScore">${score}</b> Treffer · <span id="cTime">${running ? Math.ceil((end - Date.now()) / 1000) : 30}s</span></div>
      <p class="small muted">Klick das genannte Feld so schnell du kannst. Die Brettseite wechselt zufällig – genau wie im Buch, wenn du Schwarz analysierst.</p>
      <div class="pbtns"><button class="btn primary" id="cGo">${running ? 'Läuft…' : 'Start (30 s)'}</button><span class="small muted">Rekord: ${store.get('coordBest', 0)}</span></div>`, { title: 'Koordinaten-Training' });
    const nextT = () => { target = sqName(Math.floor(Math.random() * 64)); const t = $('#cTarget'); if (t) t.textContent = target; };
    render();
    const go = () => {
      score = 0; running = true; end = Date.now() + 30000; nextT(); render();
      scene().setOrientation(Math.random() < 0.5 ? 'w' : 'b');
      L.timer = setInterval(() => {
        const t = $('#cTime'); if (t) t.textContent = Math.max(0, Math.ceil((end - Date.now()) / 1000)) + 's';
        if (Date.now() >= end) {
          clearInterval(L.timer); running = false; const best = store.get('coordBest', 0); if (score > best) store.set('coordBest', score);
          planDone('coords'); sound('win'); render(); $('#cTarget').innerHTML = `<span class="small">Ergebnis</span><br>${score}`; bindGo();
        }
      }, 200);
    };
    const bindGo = () => { const b = $('#cGo'); if (b) b.onclick = () => { if (!running) go(); }; };
    bindGo();
    ctx.setInput({ pos: () => pos, canPick: () => false, onSquare: (s) => {
      if (!running) return;
      if (sqName(s) === target) { score++; sound('move'); scene().setMarks([{ sq: s, color: COL.g, opacity: 0.55 }]); $('#cScore').textContent = score; nextT(); }
      else { sound('bad'); scene().setMarks([{ sq: s, color: COL.r, opacity: 0.55 }, { sq: sqI(target), color: COL.y, opacity: 0.5 }]); }
      setTimeout(() => scene().setMarks([]), 350);
    } });
  }

  // ---------- Trainingsplan & Fortschritt ----------
  function planDone(key) { const k = 'plan.' + today(); const p = store.get(k, {}); p[key] = true; store.set(k, p); }
  function openPlan() {
    const R = store.get('elo', { r: 800, n: 0 }); const games = store.get('games', []);
    const frogGames = games.filter((g) => g.mode === 'frog');
    const w = frogGames.filter((g) => g.score === 1).length, d = frogGames.filter((g) => g.score === 0.5).length, l = frogGames.filter((g) => g.score === 0).length;
    const accs = games.filter((g) => g.acc).slice(0, 15).reverse().map((g) => g.acc);
    const p = store.get('plan.' + today(), {});
    const dueOpen = allLines().filter((x) => isDue('open', x.id)).length, dueMist = store.get('mistakes', []).filter((m) => m.due <= today()).length;
    const doneL = store.get('lessons', {}); const nextL = BOOK.find((b) => !doneL[b.id]);
    const lvl = ctx.LEVELS[ctx.suggestedLevel()];
    const items = [
      ['coords', 'Aufwärmen: 1 Runde Koordinaten (30 s)', 'coords'],
      ['openings', dueOpen ? `Eröffnungen: ${dueOpen} fällige Linie(n) wiederholen` : 'Eröffnungen: eine neue Linie lernen', 'openings'],
      ['mistakes', dueMist ? `Fehler-Trainer: ${dueMist} Stellung(en)` : 'Fehler-Trainer (nach der Partie wieder da)', 'mistakes'],
      ['sprint', 'Taktik: Puzzle-Sprint (3 Min.)', 'sprint'],
      ['game', `Partie: 10+5 gegen <b>${lvl.name}</b> (~${lvl.elo}), Kommentare „Normal“ – und danach <b>analysieren</b>`, 'game'],
      ['book', (() => { const r = recommendedNode(); const b = r && BOOK.find((x) => x.id === r.id); return b ? `Lernpfad: ${esc(b.title)} <span class="small muted">(${esc(r.reason)})</span>` : 'Lernpfad: alles geschafft'; })(), 'roadmap'],
    ];
    const spark = accs.length > 1 ? `<svg class="spark" viewBox="0 0 120 30" preserveAspectRatio="none"><polyline points="${accs.map((a, i) => `${(i / (accs.length - 1)) * 120},${30 - (a / 100) * 30}`).join(' ')}"/></svg>` : '<span class="muted small">Nach analysierten Partien erscheint hier deine Genauigkeits-Kurve.</span>';
    const { card } = modal(`<h2>Dein Trainingsplan</h2>
      <div class="stats"><div><b>${Math.round(R.r)}</b><span>Elo (geschätzt)</span></div><div><b>${w}/${d}/${l}</b><span>S/R/N gegen Frosch</span></div><div><b>${Object.keys(doneL).length}/${BOOK.length}</b><span>Buch-Lektionen</span></div><div>${spark}<span>Genauigkeit</span></div></div>
      <h3>Heute (~35 Min.)</h3>
      <div class="plan">${items.map(([k, t, a]) => `<div class="pitem ${p[k] ? 'done' : ''}"><span class="pc">${p[k] ? '✓' : ''}</span><span>${t}</span><button class="btn sm" data-go="${a}">Los</button></div>`).join('')}</div>
      <details><summary>Warum genau so?</summary><ul class="small">
        <li><b>Eigene Fehler zuerst:</b> Unter ~1600 Elo entscheiden fast immer Patzer. Wer seine eigenen Fehlerbilder gezielt wiederholt, verliert sie am schnellsten.</li>
        <li><b>Spaced Repetition:</b> Linien und Stellungen in wachsenden Abständen abfragen – das hält sie im Langzeitgedächtnis, statt sie nach einer Woche zu vergessen.</li>
        <li><b>Muster-Volumen:</b> Taktik ist Mustererkennung. Viele kurze Aufgaben schlagen wenige lange.</li>
        <li><b>Längere Bedenkzeit (10+5 oder mehr):</b> Nur wer Zeit zum Denken hat, kann die Denktechnik üben. Blitz festigt eher Gewohnheiten.</li>
        <li><b>Direkt nach der Partie analysieren</b> – solange du noch weißt, was du gedacht hast.</li>
        <li><b>Endspiele & Pläne (Silman):</b> Verwandeln, was du gewonnen hast – das ist leicht verdiente Elo.</li></ul></details>`, { wide: true });
    $$('[data-go]', card).forEach((b) => (b.onclick = () => { const g = b.dataset.go; if (g === 'game') { closeModal(); ctx.leaveCurrent().then((ok) => ok && ctx.newGame({ mode: 'frog', me: Math.random() < 0.5 ? 'w' : 'b', clock: { on: true, w: 10, b: 10, inc: 5 }, help: { w: 2, b: 2 }, level: ctx.suggestedLevel() })); } else if (g === 'openings') { const due = allLines().filter((x) => isDue('open', x.id)); if (due.length) { closeModal(); startDrill(due.map((x) => x.id)); } else open('openings'); } else open(g); }));
  }

  // ---------- Züge parsen ----------
  function parseMoves(text, fen) {
    const c = new Chess(fen); const moves = [];
    const toks = String(text).replace(/\{[^}]*\}/g, ' ').replace(/\([^)]*\)/g, ' ').replace(/[♔♚]/g, 'K').replace(/[♕♛]/g, 'Q').replace(/[♖♜]/g, 'R').replace(/[♗♝]/g, 'B').replace(/[♘♞]/g, 'N')
      .replace(/\d+\s*\.(\.\.)?|\d+…/g, ' ').replace(/[!?]+/g, '').split(/\s+/).filter((t) => t && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t));
    for (const t of toks) {
      let m = c.move(t);
      if (!m) { const g = t.replace(/^S/, 'N').replace(/^L/, 'B').replace(/^T/, 'R').replace(/^D/, 'Q').replace(/=D$/, '=Q').replace(/=S$/, '=N').replace(/=L$/, '=B').replace(/=T$/, '=R'); m = c.move(g); }
      if (!m) return { moves, error: `„${t}“ ist hier kein legaler Zug (nach ${moves.length} Zügen).` };
      moves.push(m);
    }
    return { moves };
  }

  function onArrow(d) {
    if (!L) return;
    if (L.mode === 'companion' && !L.editor) companionGo(L.idx + d);
  }
  function canFlip() { return !!L && ['companion', 'lesson', 'puzzle', 'drill', 'endgame', 'mistakes', 'sprint'].includes(S.mode); }
  // ---------- Wissenslücken ----------
  // items: [{ key, tags, fen, best, played }] – jedes Item (Partie+Halbzug) zählt nur einmal
  function recordGaps(items) {
    const gaps = store.get('gaps', {}); const seen = store.get('gapSeen', []);
    const found = {};
    for (const it of items) {
      for (const t of it.tags) found[t] = (found[t] || 0) + 1;
      if (seen.includes(it.key)) continue;
      seen.push(it.key);
      for (const t of it.tags) {
        const g = gaps[t] || (gaps[t] = { n: 0, last: 0, ex: [] });
        g.n++; g.last = Date.now();
        g.ex.unshift({ fen: it.fen, best: it.best, played: it.played }); g.ex = g.ex.slice(0, 5);
      }
    }
    store.set('gaps', gaps); store.set('gapSeen', seen.slice(-800));
    return Object.entries(found).sort((a, b) => b[1] - a[1]).map(([tag, n]) => ({ tag, n, ...GAP_TAGS[tag], lesson: BOOK.find((b) => b.id === GAP_TAGS[tag].node) }));
  }
  // offene Lücken je Lernpfad-Station (nur was nach dem letzten Abschluss der Lektion passiert ist)
  function openGaps() {
    const gaps = store.get('gaps', {}), done = store.get('lessons', {}); const byNode = {};
    for (const [tag, g] of Object.entries(gaps)) {
      const meta = GAP_TAGS[tag]; if (!meta) continue;
      const since = done[meta.node] || 0;
      const n = g.last > since ? g.n : 0;
      if (!n) continue;
      (byNode[meta.node] ||= []).push({ tag, n, label: meta.label });
    }
    for (const k of Object.keys(byNode)) byNode[k].sort((a, b) => b.n - a.n);
    return byNode;
  }
  function nodeProgress(id) {
    const done = !!store.get('lessons', {})[id];
    const drill = NODE_DRILL[id]; let frac = null, txt = '';
    if (drill === 'tactics') { const n = Object.keys(store.get('puzzles', {})).length; frac = n / PUZZLES.length; txt = `${n}/${PUZZLES.length}`; }
    if (drill === 'endgames') { const n = Object.keys(store.get('endgames', {})).length; frac = n / ENDGAMES.length; txt = `${n}/${ENDGAMES.length}`; }
    if (drill === 'openings') { const n = Object.keys(srs('open')).length; frac = Math.min(1, n / 6); txt = `${n} gelernt`; }
    if (drill === 'coords') { const b = store.get('coordBest', 0); frac = Math.min(1, b / 15); txt = `Rekord ${b}`; }
    const pct = frac === null ? (done ? 1 : 0) : (done ? 0.6 : 0) + 0.4 * frac;
    return { done, pct, drill, txt };
  }
  function recommendedNode() {
    const og = openGaps();
    const worst = Object.entries(og).map(([k, v]) => [k, v.reduce((a, b) => a + b.n, 0)]).sort((a, b) => b[1] - a[1])[0];
    if (worst) return { id: worst[0], reason: `Lücke erkannt: ${og[worst[0]].map((g) => `${g.label} ×${g.n}`).join(', ')}` };
    for (const st of STAGES) for (const id of st.nodes) if (!nodeProgress(id).done) return { id, reason: 'Nächste Station auf deinem Pfad' };
    for (const st of STAGES) for (const id of st.nodes) if (nodeProgress(id).pct < 1) return { id, reason: `Station vertiefen: ${DRILL_NAME[NODE_DRILL[id]]}` };
    return null;
  }
  function openLesson(id) { const i = BOOK.findIndex((b) => b.id === id); if (i >= 0) { closeModal(); startLesson(i); } }
  function openRoadmap() {
    const og = openGaps(); const rec = recommendedNode();
    const ring = (pct, cls) => `<span class="ring ${cls}" style="--p:${Math.round(pct * 100)}"><span></span></span>`;
    let num = 0;
    const stages = STAGES.map((st, si) => {
      const nodes = st.nodes.map((id) => {
        num++;
        const b = BOOK.find((x) => x.id === id); const pr = nodeProgress(id); const gaps = og[id] || [];
        const cls = gaps.length ? 'gap' : pr.pct >= 1 ? 'full' : pr.done ? 'done' : rec && rec.id === id ? 'next' : '';
        return `<div class="rnode ${cls}">
          <button class="rmain" data-lesson="${id}">${ring(pr.pct, cls)}<span class="rnum">${num}</span>
            <span class="rtxt"><b>${esc(b.title)}</b><span class="small muted">${esc(b.part)} · ${esc(b.ref.replace('Buch: ', ''))}</span>
            ${gaps.length ? `<span class="rgap">⚠ ${gaps.map((g) => `${esc(g.label)} ×${g.n}`).join(' · ')}</span>` : ''}</span></button>
          ${pr.drill ? `<button class="rdrill" data-go="${pr.drill}">${DRILL_NAME[pr.drill]} · ${pr.txt}</button>` : ''}
        </div>`;
      }).join('');
      const stDone = st.nodes.every((id) => nodeProgress(id).done);
      return `<section class="rstage ${stDone ? 'sdone' : ''}"><div class="rhead"><span class="rsn">${si + 1}</span><div><b>${st.name}</b><p class="small muted">${st.why}</p></div></div><div class="rnodes">${nodes}</div></section>`;
    }).join('');
    const recB = rec ? BOOK.find((b) => b.id === rec.id) : null;
    const { card } = modal(`<h2>Dein Lernpfad</h2>
      <p class="muted small">Das Buch, sortiert nach Elo-Wirkung. Jede Station: Lektion mit Brett (≈5 Min.) → danach die angegebenen Buchseiten lesen → Drill. <b class="bad">Rote Stationen</b> hat Professor Quak aus deinen Partien als Wissenslücke erkannt – die springen nach vorne.</p>
      ${recB ? `<div class="rnext"><div><span class="small muted">Nächster Schritt</span><b>${esc(recB.part)}: ${esc(recB.title)}</b><span class="small ${og[rec.id] ? 'bad' : 'muted'}">${esc(rec.reason)}</span></div><button class="btn primary" data-lesson="${rec.id}">Los ▶</button></div>` : '<div class="rnext"><b>Alles durch – jetzt Partien spielen und analysieren!</b></div>'}
      <div class="rpath">${stages}</div>`, { wide: true });
    $$('[data-go]', card).forEach((b) => (b.onclick = () => open(b.dataset.go)));
  }

  return { openHub, open, openPlan, onArrow, canFlip, recordGaps, openRoadmap, openLesson, recommendedNode };
}
