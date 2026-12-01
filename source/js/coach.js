// Professor Quak – Motiv-Erkennung, Ungleichgewichte (Silman) und Kommentare
import { Chess, sqName, typeOf, colorOf, VALUE, RAYS, KNIGHT_T, KING_T } from './chess.js';
import { winPct, scoreToWhiteCp, formatScore } from './engine.js';

export const PNAME = { p: 'Bauer', n: 'Springer', b: 'Läufer', r: 'Turm', q: 'Dame', k: 'König' };
const PNAME_AKK = { p: 'den Bauern', n: 'den Springer', b: 'den Läufer', r: 'den Turm', q: 'die Dame', k: 'den König' };
const FIG = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘' };
export const fig = (san) => (san || '').replace(/[KQRBN]/g, (c) => FIG[c]);
const opp = (c) => (c === 'w' ? 'b' : 'w');
const sq = sqName;

// Angriffe einer Figur (Felder, die sie bedroht) auf gegebenem Brett
export function attacksFrom(board, s) {
  const p = board[s]; if (!p) return [];
  const t = typeOf(p), white = colorOf(p) === 'w', out = [];
  if (t === 'p') {
    const f = s & 7, d = white ? 8 : -8;
    for (const df of [-1, 1]) { const x = s + d + df; if (f + df >= 0 && f + df <= 7 && x >= 0 && x < 64) out.push(x); }
  } else if (t === 'n') out.push(...KNIGHT_T[s]);
  else if (t === 'k') out.push(...KING_T[s]);
  else {
    const rays = t === 'b' ? RAYS.d[s] : t === 'r' ? RAYS.o[s] : RAYS.d[s].concat(RAYS.o[s]);
    for (const ray of rays) for (const x of ray) { out.push(x); if (board[x]) break; }
  }
  return out;
}
const isDefended = (c, s, color) => c.attackers(s, color).length > 0;
// "Hängt" eine Figur? (angegriffen und nicht ausreichend gedeckt)
export function hanging(c, s) {
  const p = c.board[s]; if (!p || typeOf(p) === 'k') return false;
  const col = colorOf(p), enemy = opp(col);
  const att = c.attackers(s, enemy);
  if (!att.length) return false;
  const minAtt = Math.min(...att.map((a) => VALUE[typeOf(c.board[a])] || 0));
  if (minAtt < VALUE[typeOf(p)]) return true;
  return !isDefended(c, s, col);
}

// Fesselungen/Spieße entlang von Linien für Linienfiguren der Farbe col
function lineTactics(c, col) {
  const res = [];
  for (let s = 0; s < 64; s++) {
    const p = c.board[s]; if (!p || colorOf(p) !== col) continue;
    const t = typeOf(p); if (!'brq'.includes(t)) continue;
    const sets = t === 'b' ? RAYS.d[s] : t === 'r' ? RAYS.o[s] : RAYS.d[s].concat(RAYS.o[s]);
    for (const ray of sets) {
      let first = null;
      for (const x of ray) {
        const q = c.board[x]; if (!q) continue;
        if (!first) { if (colorOf(q) === col) break; first = x; continue; }
        if (colorOf(q) === col) break;
        const v1 = VALUE[typeOf(c.board[first])], v2 = VALUE[typeOf(q)];
        const t1 = typeOf(c.board[first]), t2 = typeOf(q);
        if (t2 === 'k') res.push({ kind: 'pin', abs: true, by: s, pinned: first, behind: x });
        else if (t1 === 'k') res.push({ kind: 'skewer', by: s, front: first, behind: x });
        else if (v2 > v1 && v2 > VALUE[t]) res.push({ kind: 'pin', abs: false, by: s, pinned: first, behind: x });
        else if (v1 > v2 && v1 >= 5 && (!isDefended(c, x, opp(col)) || v2 > VALUE[t])) res.push({ kind: 'skewer', by: s, front: first, behind: x });
        break;
      }
    }
  }
  return res;
}

// Motive eines gespielten Zugs. before = Stellung vor dem Zug (Chess), m = Zugobjekt (uci oder move)
export function moveMotifs(before, mv) {
  const c = before.clone();
  const m = c.move(typeof mv === 'string' ? mv : mv.uci || mv);
  if (!m) return [];
  const col = m.color, en = opp(col), t = typeOf(m.piece);
  const out = [];
  const add = (type, text, imp, extra = {}) => out.push({ type, text, imp, ...extra });
  const pieceName = PNAME[t];

  if (c.isCheckmate()) { add('mate', 'Schachmatt! 🏁', 100); return out; }

  // Schach-Varianten
  if (c.inCheck()) {
    const ks = c.kingSq(en);
    const checkers = c.attackers(ks, col);
    if (checkers.length >= 2) add('doublecheck', 'Doppelschach! Der König MUSS ziehen – keine Figur kann beide Schachs abwehren.', 70);
    else if (!checkers.includes(m.to)) add('disccheck', `Abzugsschach! Nicht der ${pieceName} gibt Schach, sondern die Figur dahinter.`, 65);
    else add('check', 'Schach.', 10);
  }
  // Besondere Züge
  if (m.flags === 'k' || m.flags === 'q') add('castle', (m.flags === 'k' ? 'Kurze' : 'Lange') + ' Rochade – der König geht in Sicherheit, der Turm kommt ins Spiel.', 25);
  if (m.flags === 'e') add('ep', 'En passant! Der Bauer schlägt im Vorbeigehen – nur direkt nach dem Doppelschritt möglich.', 40);
  if (m.promotion) add('promo', `Umwandlung in ${{ q: 'eine Dame', r: 'einen Turm', b: 'einen Läufer', n: 'einen Springer' }[m.promotion]}!`, 60);

  // Gabel: bewegte Figur greift ≥2 wertvolle Ziele an
  const targets = attacksFrom(c.board, m.to).filter((x) => c.board[x] && colorOf(c.board[x]) === en);
  const valuable = targets.filter((x) => {
    const tt = typeOf(c.board[x]);
    return tt === 'k' || VALUE[tt] > VALUE[t] || !isDefended(c, x, en);
  }).filter((x) => typeOf(c.board[x]) !== 'p');
  const moverSafe = !hanging(c, m.to) || c.inCheck();
  if (valuable.length >= 2 && moverSafe) {
    const names = valuable.map((x) => PNAME[typeOf(c.board[x])] + ' ' + sq(x));
    add('fork', `Gabel! Der ${pieceName} greift ${names.join(' und ')} gleichzeitig an.`, 75, { squares: valuable });
  }
  // Fesselungen & Spieße, die NEU entstanden sind
  const beforeLT = lineTactics(before, col).map((x) => x.kind + x.by + x.pinned + x.front + x.behind);
  for (const lt of lineTactics(c, col)) {
    const key = lt.kind + lt.by + lt.pinned + lt.front + lt.behind;
    const byMoved = lt.by === m.to;
    if (beforeLT.includes(key) && !byMoved) continue;
    if (!byMoved && !beforeLT.includes(key)) {
      // entsteht durch Abzug
      if (lt.kind === 'pin') add('pin', `Fesselung (durch Abzug): ${PNAME[typeOf(c.board[lt.pinned])]} ${sq(lt.pinned)} steht vor ${PNAME_AKK[typeOf(c.board[lt.behind])]}.`, 45);
      continue;
    }
    if (lt.kind === 'pin') {
      const pn = PNAME[typeOf(c.board[lt.pinned])], bn = typeOf(c.board[lt.behind]);
      add('pin', lt.abs ? `Fesselung! Der ${pn} auf ${sq(lt.pinned)} darf nicht ziehen – dahinter steht der König.` : `Fesselung: Zieht der ${pn} auf ${sq(lt.pinned)}, fällt ${PNAME_AKK[bn]}.`, typeOf(c.board[lt.pinned]) === 'p' ? 15 : lt.abs ? 55 : 45, { squares: [lt.pinned, lt.behind] });
    } else {
      add('skewer', `Spieß! ${PNAME[typeOf(c.board[lt.front])]} muss weichen – dann fällt die Figur dahinter (${PNAME[typeOf(c.board[lt.behind])]} ${sq(lt.behind)}).`, 60, { squares: [lt.front, lt.behind] });
    }
  }
  // Abzugsangriff: Linienfigur hinter dem gezogenen Feld greift jetzt etwas an
  for (let s = 0; s < 64; s++) {
    const p = c.board[s]; if (!p || colorOf(p) !== col || s === m.to || !'brq'.includes(typeOf(p))) continue;
    const nowAtt = attacksFrom(c.board, s), wasAtt = attacksFrom(before.board, s);
    for (const x of nowAtt) {
      const q = c.board[x]; if (!q || colorOf(q) !== en || wasAtt.includes(x)) continue;
      if (VALUE[typeOf(q)] >= 3 && (hanging(c, x) || VALUE[typeOf(q)] > VALUE[typeOf(p)]) && typeOf(q) !== 'k') {
        add('discovered', `Abzugsangriff! Der ${PNAME[typeOf(p)]} auf ${sq(s)} greift jetzt ${PNAME_AKK[typeOf(q)]} auf ${sq(x)} an.`, 50);
      }
    }
  }
  // Schlagen / Abtausch
  if (m.captured) {
    const cv = VALUE[typeOf(m.captured)], mv2 = VALUE[t];
    const recapture = c.attackers(m.to, en).length > 0;
    if (!recapture) add('capture', `Schlägt ${PNAME_AKK[typeOf(m.captured)]} – gratis!`, 30 + cv * 2);
    else if (cv === mv2) add('trade', `Abtausch ${pieceName} gegen ${PNAME[typeOf(m.captured)]}.`, 12);
    else if (cv > mv2) add('capture', `Gewinnt Material: ${pieceName} schlägt ${PNAME_AKK[typeOf(m.captured)]}.`, 35);
  }
  // Eigene Figur jetzt ungedeckt angegriffen?
  if (hanging(c, m.to) && !c.inCheck() && t !== 'p') add('hang', `Vorsicht: Der ${pieceName} auf ${sq(m.to)} kann geschlagen werden!`, 50, { warn: true, squares: [m.to] });
  // Neue Drohung: greift ungedeckte/höhere Figur an
  if (!out.some((o) => ['fork', 'mate'].includes(o.type))) {
    for (const x of targets) {
      const q = c.board[x]; const tq = typeOf(q); if (tq === 'k' || tq === 'p') continue;
      if (VALUE[tq] > VALUE[t] || !isDefended(c, x, en)) { add('threat', `Greift ${PNAME_AKK[tq]} auf ${sq(x)} an.`, 22); break; }
    }
  }
  // Eröffnungsprinzipien (erste ~12 Züge)
  const ply = before.historyMoves.length;
  if (ply < 24) {
    const backRank = col === 'w' ? 0 : 7;
    if ((t === 'n' || t === 'b') && (m.from >> 3) === backRank) add('develop', `Entwicklung: ${pieceName} kommt ins Spiel.`, 8);
    if (t === 'p' && ['d', 'e'].includes(sq(m.to)[0]) && Math.abs(m.to - m.from) >= 8 && ply < 8) add('center', 'Zentrumsbauer – kontrolliert wichtige Mittelfelder.', 7);
    if (t === 'q' && ply < 8 && !m.captured) add('earlyqueen', 'Frühe Dame: Kann vom Gegner mit Tempo gejagt werden.', 18, { warn: true });
    if (t === 'n' && ['a', 'h'].includes(sq(m.to)[0])) add('rim', '„Springer am Rand bringt Kummer und Schand“ – dort kontrolliert er nur wenige Felder.', 15, { warn: true });
    if (t === 'p' && (m.from & 7) === 5 && ply < 16 && [4, 60].includes(before.kingSq(col))) add('fpawn', 'f-Bauernzug vor der Rochade schwächt die Diagonale zum König.', 12, { warn: true });
    const moved = before.historyMoves.filter((h, i) => (i % 2) === (ply % 2) && h.to === m.from && typeOf(h.piece) !== 'p').length;
    if (moved && ply < 16 && t !== 'p' && !m.captured && t !== 'k') add('twice', 'Gleiche Figur zweimal in der Eröffnung – kostet Entwicklungstempo.', 10, { warn: true });
  }
  // Turm auf offene Linie
  if (t === 'r') {
    const file = m.to & 7; let pawns = 0;
    for (let r = 0; r < 8; r++) { const q = c.board[r * 8 + file]; if (q && typeOf(q) === 'p') pawns++; }
    if (!pawns && (m.from & 7) !== file) add('openfile', 'Turm auf die offene Linie – Türme lieben offene Linien!', 20);
    const seventh = col === 'w' ? 6 : 1;
    if ((m.to >> 3) === seventh && (m.from >> 3) !== seventh) add('seventh', 'Turm auf der 7. Reihe – frisst Bauern und sperrt den König ein.', 30);
  }
  // Freibauer
  if (t === 'p' && isPassed(c.board, m.to)) add('passed', `Freibauer auf ${sq(m.to)} – „Freibauern müssen laufen!“`, 18);
  // Springer auf Vorposten
  if (t === 'n' && isOutpost(c.board, m.to, col)) add('outpost', `Springer auf einem Vorposten (${sq(m.to)}) – kein gegnerischer Bauer kann ihn vertreiben.`, 22);
  return out.sort((a, b) => b.imp - a.imp);
}

export function isPassed(board, s) {
  const p = board[s]; if (!p || typeOf(p) !== 'p') return false;
  const white = colorOf(p) === 'w', f = s & 7, r = s >> 3;
  const ep = white ? 'p' : 'P';
  for (let df = -1; df <= 1; df++) {
    const ff = f + df; if (ff < 0 || ff > 7) continue;
    for (let rr = white ? r + 1 : r - 1; white ? rr < 8 : rr >= 0; rr += white ? 1 : -1) if (board[rr * 8 + ff] === ep) return false;
  }
  return true;
}
// Vorposten: in gegnerischer Hälfte, von eigenem Bauern gedeckt, kein gegnerischer Bauer kann angreifen
export function isOutpost(board, s, col) {
  const r = s >> 3, f = s & 7, white = col === 'w';
  if (white ? r < 4 : r > 3) return false;
  const own = white ? 'P' : 'p', ep = white ? 'p' : 'P';
  const back = white ? s - 8 : s + 8;
  const supported = [-1, 1].some((df) => f + df >= 0 && f + df <= 7 && board[back + df] === own);
  if (!supported) return false;
  for (const df of [-1, 1]) {
    const ff = f + df; if (ff < 0 || ff > 7) continue;
    for (let rr = white ? r + 1 : r - 1; white ? rr < 8 : rr >= 0; rr += white ? 1 : -1) if (board[rr * 8 + ff] === ep) return false;
  }
  return true;
}

// ---------- Silman-Ungleichgewichte ----------
export function imbalances(c) {
  const b = c.board;
  const side = (col) => {
    const own = (t) => (col === 'w' ? t.toUpperCase() : t);
    const cnt = (t) => b.filter((p) => p === own(t)).length;
    const pawns = []; for (let s = 0; s < 64; s++) if (b[s] === own('p')) pawns.push(s);
    const files = pawns.map((s) => s & 7);
    const doubled = [...new Set(files.filter((f, i) => files.indexOf(f) !== i))];
    const isolated = pawns.filter((s) => !files.includes((s & 7) - 1) && !files.includes((s & 7) + 1));
    const passed = pawns.filter((s) => isPassed(b, s));
    // Läufer gut/schlecht: eigene Bauern auf Feldern der Läuferfarbe
    const bishops = []; for (let s = 0; s < 64; s++) if (b[s] === own('b')) {
      const color = ((s & 7) + (s >> 3)) % 2;
      const same = pawns.filter((p) => ((p & 7) + (p >> 3)) % 2 === color).length;
      bishops.push({ s, bad: same >= Math.max(3, pawns.length * 0.6) });
    }
    // Raum: Felder in der gegnerischen Hälfte, die von eigenen Bauern kontrolliert/besetzt werden
    let space = 0;
    for (const s of pawns) for (const x of attacksFrom(b, s)) if (col === 'w' ? x >> 3 >= 4 : x >> 3 <= 3) space++;
    for (const s of pawns) if (col === 'w' ? s >> 3 >= 4 : s >> 3 <= 3) space++;
    // Entwicklung
    const home = col === 'w' ? [1, 2, 5, 6] : [57, 58, 61, 62];
    const undeveloped = home.filter((s) => b[s] === own(s === 1 || s === 6 || s === 57 || s === 62 ? 'n' : 'b')).length;
    const ks = b.indexOf(own('k'));
    const castled = col === 'w' ? [6, 2, 1, 7].includes(ks) : [62, 58, 57, 63].includes(ks);
    // Königsschutz: eigene Bauern vor dem König
    let shield = 0; const dir = col === 'w' ? 8 : -8;
    for (const df of [-1, 0, 1]) { const f = (ks & 7) + df; if (f < 0 || f > 7) continue; for (const k of [1, 2]) { const x = ks + dir * k + df; if (x >= 0 && x < 64 && b[x] === own('p')) { shield++; break; } } }
    // Offene Linien mit Turm/Dame
    const openFiles = [];
    for (let f = 0; f < 8; f++) {
      let any = false; for (let r = 0; r < 8; r++) { const p = b[r * 8 + f]; if (p && typeOf(p) === 'p') any = true; }
      if (!any) for (let r = 0; r < 8; r++) { const p = b[r * 8 + f]; if (p === own('r') || p === own('q')) { openFiles.push('abcdefgh'[f]); break; } }
    }
    // Vorposten mit/ohne Springer
    const outposts = []; for (let s = 0; s < 64; s++) if (b[s] === own('n') && isOutpost(b, s, col)) outposts.push(sq(s));
    return { material: c.material(col), n: cnt('n'), b: cnt('b'), r: cnt('r'), q: cnt('q'), pawns: pawns.length,
      doubled, isolated: isolated.map(sq), passed: passed.map(sq), bishops, bishopPair: cnt('b') >= 2, space, undeveloped, castled, shield, openFiles, outposts };
  };
  return { w: side('w'), b: side('b') };
}

export function imbalanceReport(c, me = 'w') {
  const I = imbalances(c); const lines = [];
  const W = I.w, B = I.b, nm = (col) => (col === me ? 'Du' : 'Gegner');
  const diff = W.material - B.material;
  lines.push({ k: 'Material', t: diff === 0 ? 'Ausgeglichen.' : `${nm(diff > 0 ? 'w' : 'b')} ${Math.abs(diff)} Bauerneinheit${Math.abs(diff) > 1 ? 'en' : ''} vorne.` });
  const minor = (S) => S.bishopPair ? 'Läuferpaar' : S.b && S.n ? 'Läufer + Springer' : S.b ? 'Läufer' : S.n ? 'Springer' : 'keine Leichtfiguren';
  let mi = `Weiß: ${minor(W)} · Schwarz: ${minor(B)}.`;
  if (W.bishopPair && !B.bishopPair) mi += ' Weiß hat das Läuferpaar – öffne die Stellung!';
  if (B.bishopPair && !W.bishopPair) mi += ' Schwarz hat das Läuferpaar – öffne die Stellung!';
  const bad = (S, col) => S.bishops.filter((x) => x.bad).map((x) => `${col === 'w' ? 'Weiß' : 'Schwarz'} hat einen „schlechten“ Läufer auf ${sq(x.s)} (eigene Bauern auf seiner Farbe)`);
  const bads = [...bad(W, 'w'), ...bad(B, 'b')];
  if (bads.length) mi += ' ' + bads.join('; ') + '.';
  lines.push({ k: 'Leichtfiguren', t: mi });
  const ps = (S) => [S.doubled.length ? `Doppelbauern (${S.doubled.map((f) => 'abcdefgh'[f]).join(',')})` : '', S.isolated.length ? `isoliert: ${S.isolated.join(',')}` : '', S.passed.length ? `Freibauer: ${S.passed.join(',')}` : ''].filter(Boolean).join('; ') || 'gesund';
  lines.push({ k: 'Bauernstruktur', t: `Weiß: ${ps(W)} · Schwarz: ${ps(B)}.` });
  const sp = W.space - B.space;
  lines.push({ k: 'Raum', t: Math.abs(sp) < 3 ? 'Etwa gleich.' : `${sp > 0 ? 'Weiß' : 'Schwarz'} hat mehr Raum – die andere Seite sollte Figuren tauschen.` });
  const dev = B.undeveloped - W.undeveloped;
  if (c.historyMoves.length < 30) lines.push({ k: 'Entwicklung', t: dev === 0 ? 'Gleich weit entwickelt.' : `${dev > 0 ? 'Weiß' : 'Schwarz'} ist besser entwickelt (${Math.abs(dev)} Figur${Math.abs(dev) > 1 ? 'en' : ''}) – Stellung öffnen, bevor der Gegner aufholt!` });
  const ksafe = (S) => (S.castled ? 'rochiert' : 'unrochiert') + `, Schutzbauern: ${S.shield}`;
  lines.push({ k: 'Königssicherheit', t: `Weiß: ${ksafe(W)} · Schwarz: ${ksafe(B)}.` });
  const of = [W.openFiles.length ? `Weiß kontrolliert ${W.openFiles.join(',')}` : '', B.openFiles.length ? `Schwarz kontrolliert ${B.openFiles.join(',')}` : ''].filter(Boolean).join('; ');
  lines.push({ k: 'Offene Linien', t: of || 'Keine offenen Linien besetzt.' });
  const op = [W.outposts.length ? `Weißer Springer auf Vorposten ${W.outposts.join(',')}` : '', B.outposts.length ? `Schwarzer Springer auf Vorposten ${B.outposts.join(',')}` : ''].filter(Boolean).join('; ');
  if (op) lines.push({ k: 'Schwache Felder', t: op + '.' });
  return lines;
}

// ---------- Zug-Bewertung ----------
export function classify(lossPct) {
  if (lossPct >= 15) return { cls: 'blunder', sym: '??', label: 'Patzer' };
  if (lossPct >= 9) return { cls: 'mistake', sym: '?', label: 'Fehler' };
  if (lossPct >= 4.5) return { cls: 'inacc', sym: '?!', label: 'Ungenau' };
  return null;
}
// Verlust in Gewinnchance (Prozentpunkte) aus Sicht des Ziehenden
export function moveLoss(cpBeforeWhite, cpAfterWhite, color) {
  const a = winPct(cpBeforeWhite), b = winPct(cpAfterWhite);
  return color === 'w' ? a - b : b - a;
}
export function moveAccuracy(lossPct) { return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * Math.max(0, lossPct)) - 3.1669)); }

// Kurze Beschreibung eines (Engine-)Zugs inkl. Motiv
export function describeMove(fen, uci) {
  const c = new Chess(fen);
  const m = c.clone().move(uci); if (!m) return { san: uci, text: '' };
  const mot = moveMotifs(c, uci);
  const top = mot.find((x) => !x.warn && x.imp >= 20);
  return { san: m.san, text: top ? top.text : '', motifs: mot };
}

// Erklärung, warum ein Zug schlecht war
export function explainMistake({ fenBefore, played, best, replyAfter, cpBefore, cpAfter, color }) {
  const before = new Chess(fenBefore);
  const bestInfo = best ? describeMove(fenBefore, best) : null;
  const playedSan = before.clone().move(played)?.san || played;
  let why = '';
  if (replyAfter) {
    const after = before.clone(); after.move(played);
    const r = describeMove(after.fen(), replyAfter);
    const mateNow = Math.abs(cpAfter) >= 9000 && Math.sign(cpAfter) === (color === 'w' ? -1 : 1);
    if (mateNow) why = `Danach kommt ${fig(r.san)} und Matt ist nicht mehr zu verhindern.`;
    else if (r.text) why = `Danach spielt der Gegner ${fig(r.san)}: ${r.text}`;
    else why = `Der Gegner antwortet mit ${fig(r.san)}.`;
  }
  const better = bestInfo ? `Besser war ${fig(bestInfo.san)}${bestInfo.text ? ' – ' + bestInfo.text : '.'}` : '';
  return { playedSan, why, better, bestSan: bestInfo && bestInfo.san, swing: `${formatScore(cpBefore)} → ${formatScore(cpAfter)}` };
}

// ---------- Wissenslücken-Diagnose ----------
// Jede Lücke zeigt auf eine Station im Lernpfad (Buch-Lektion) und ggf. einen Drill
export const GAP_TAGS = {
  hang: { node: 'p3', label: 'Hängende Figuren übersehen', train: 'tactics' },
  fork: { node: 'p3', label: 'Gabeln', train: 'tactics' },
  pin: { node: 'p3', label: 'Fesselungen', train: 'tactics' },
  skewer: { node: 'p3', label: 'Spieße', train: 'tactics' },
  discovered: { node: 'p3', label: 'Abzugsangriffe', train: 'tactics' },
  mate: { node: 'p3', label: 'Mattmuster', train: 'tactics' },
  endgame: { node: 'p1', label: 'Endspieltechnik', train: 'endgames' },
  opening: { node: 'p10', label: 'Eröffnung & Entwicklung', train: 'openings' },
  develop: { node: 'p10', label: 'Entwicklung vernachlässigt', train: 'openings' },
  openfile: { node: 'p11', label: 'Offene Linien nicht genutzt' },
  outpost: { node: 'p8', label: 'Schwache Felder / Vorposten' },
  center: { node: 'p6', label: 'Kampf ums Zentrum' },
  passed: { node: 'p7', label: 'Freibauern' },
  plan: { node: 'p2', label: 'Kein Plan im Mittelspiel' },
};
const MOTIF_TO_TAG = { capture: 'hang', hang: 'hang', fork: 'fork', pin: 'pin', skewer: 'skewer', discovered: 'discovered', disccheck: 'discovered', doublecheck: 'discovered', mate: 'mate', openfile: 'openfile', seventh: 'openfile', outpost: 'outpost', develop: 'develop', castle: 'develop', center: 'center', passed: 'passed' };
// Was hat der Fehler verraten? (Antwort des Gegners = was bestraft wurde, bester Zug = was übersehen wurde)
export function diagnoseMistake({ fenBefore, played, best, reply, cpAfter, color, phase }) {
  const tags = new Set();
  try {
    if (reply) {
      const after = new Chess(fenBefore); after.move(played);
      const mot = moveMotifs(after, reply).filter((x) => !x.warn);
      const t = mot.find((x) => MOTIF_TO_TAG[x.type] && ['capture', 'fork', 'pin', 'skewer', 'discovered', 'disccheck', 'doublecheck', 'mate'].includes(x.type));
      if (t) tags.add(MOTIF_TO_TAG[t.type]);
      if (Math.abs(cpAfter) >= 9000 && Math.sign(cpAfter) === (color === 'w' ? -1 : 1)) tags.add('mate');
    }
    if (best) {
      const mot = moveMotifs(new Chess(fenBefore), best).filter((x) => !x.warn && MOTIF_TO_TAG[x.type]);
      if (mot[0]) tags.add(MOTIF_TO_TAG[mot[0].type]);
    }
  } catch { /* egal */ }
  if (phase === 'Endspiel') tags.add('endgame');
  if (!tags.size) tags.add(phase === 'Eröffnung' ? 'opening' : 'plan');
  return [...tags];
}

export { scoreToWhiteCp, formatScore };
