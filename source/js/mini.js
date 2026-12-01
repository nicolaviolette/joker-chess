// Kleine Alpha-Beta-Engine (Fallback, falls Stockfish nicht lädt; auch für Tests)
import { Chess, typeOf, colorOf } from './chess.js';

const V = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
// Piece-Square-Tables aus weißer Sicht, Index 0 = a8 (Leserichtung)
const PST = {
  p: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
  n: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
  b: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
  r: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
  q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
  k: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
  ke: [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50],
};
const pstIdx = (sq, white) => white ? (7 - (sq >> 3)) * 8 + (sq & 7) : (sq >> 3) * 8 + (sq & 7);

export function evaluate(c) {
  let s = 0, nonPawn = 0;
  for (const p of c.board) if (p && 'nbrq'.includes(typeOf(p))) nonPawn += V[typeOf(p)];
  const endgame = nonPawn <= 2600;
  for (let sq = 0; sq < 64; sq++) {
    const p = c.board[sq]; if (!p) continue;
    const t = typeOf(p), w = colorOf(p) === 'w';
    const tbl = t === 'k' && endgame ? PST.ke : PST[t];
    const v = V[t] + tbl[pstIdx(sq, w)];
    s += w ? v : -v;
  }
  return c.turn === 'w' ? s : -s;
}

const MATE = 100000;
export function search(fen, { depth = 4, movetime = 1500, multipv = 1 } = {}) {
  const c = new Chess(fen);
  const t0 = Date.now();
  let nodes = 0, stop = false;
  const tt = new Map();
  const order = (ms, best) => ms.sort((a, b) => {
    if (best && a.from === best.from && a.to === best.to) return -1;
    if (best && b.from === best.from && b.to === best.to) return 1;
    const sa = (a.captured ? 10 * V[typeOf(a.captured)] - V[typeOf(a.piece)] : 0) + (a.promotion ? 800 : 0);
    const sb = (b.captured ? 10 * V[typeOf(b.captured)] - V[typeOf(b.piece)] : 0) + (b.promotion ? 800 : 0);
    return sb - sa;
  });
  function qs(alpha, beta, d) {
    nodes++;
    const stand = evaluate(c);
    if (stand >= beta) return beta;
    if (stand > alpha) alpha = stand;
    if (d > 6) return alpha;
    const ms = order(c.legalMoves().filter((m) => m.captured || m.promotion));
    for (const m of ms) {
      c._make(m); const v = -qs(-beta, -alpha, d + 1); c._unmake();
      if (v >= beta) return beta;
      if (v > alpha) alpha = v;
    }
    return alpha;
  }
  function ab(d, alpha, beta, ply) {
    if ((nodes & 1023) === 0 && Date.now() - t0 > movetime) stop = true;
    if (stop) return 0;
    if (ply > 0 && (c.halfmove >= 100)) return 0;
    const ms = c.legalMoves();
    if (!ms.length) return c.inCheck() ? -MATE + ply : 0;
    if (d <= 0) return qs(alpha, beta, 0);
    nodes++;
    const key = c.key();
    const te = tt.get(key);
    order(ms, te && te.best);
    let best = null, bestV = -Infinity;
    for (const m of ms) {
      c._make(m);
      const ext = c.inCheck() ? 1 : 0;
      const v = -ab(d - 1 + (ply < 6 ? ext : 0), -beta, -alpha, ply + 1);
      c._unmake();
      if (stop) return 0;
      if (v > bestV) { bestV = v; best = m; }
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    tt.set(key, { best });
    return bestV;
  }
  const pvFrom = (first) => {
    const pv = [first]; const cc = c.clone(); cc._make(first);
    for (let i = 0; i < 8; i++) { const e = tt.get(cc.key()); if (!e || !e.best) break; const ok = cc.legalMoves().find((m) => m.from === e.best.from && m.to === e.best.to && m.promotion === e.best.promotion); if (!ok) break; pv.push(ok); cc._make(ok); }
    return pv;
  };
  let lines = [];
  const root = c.legalMoves();
  if (!root.length) return { lines: [], bestmove: null };
  for (let d = 1; d <= depth; d++) {
    const res = [];
    const prevOrder = lines.map((l) => l.m);
    root.sort((a, b) => { const ia = prevOrder.indexOf(a), ib = prevOrder.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
    for (const m of root) {
      const vals = res.map((r) => r.v).sort((a, b) => b - a);
      const kth = vals.length >= multipv ? vals[multipv - 1] : -Infinity;
      c._make(m);
      let v = -ab(d - 1, -Infinity, -kth, 1);
      c._unmake();
      if (stop) break;
      if (kth > -Infinity && v <= kth) v = kth - 1; // nur Schranke bekannt
      res.push({ m, v });
    }
    if (stop && d > 1) break;
    res.sort((a, b) => b.v - a.v);
    lines = res.map(({ m, v }) => ({ m, v, depth: d }));
    if (Date.now() - t0 > movetime) break;
    if (multipv === 1 && lines[0] && Math.abs(lines[0].v) > MATE - 100) break;
  }
  const toScore = (v) => Math.abs(v) > MATE - 1000 ? { mate: v > 0 ? Math.ceil((MATE - v) / 2) : -Math.ceil((MATE + v) / 2) } : { cp: v };
  const uci = (m) => (m ? 'abcdefgh'[m.from & 7] + ((m.from >> 3) + 1) + 'abcdefgh'[m.to & 7] + ((m.to >> 3) + 1) + (m.promotion || '') : null);
  const out = lines.slice(0, multipv).map((l) => ({ move: uci(l.m), score: toScore(l.v), pv: pvFrom(l.m).map(uci), depth: l.depth }));
  return { lines: out, bestmove: out[0] && out[0].move, nodes };
}
