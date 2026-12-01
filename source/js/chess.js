// Joker Chess – eigenes, vollständiges Regelwerk (FEN, SAN, PGN, Remisregeln)
// Felder: 0 = a1 … 7 = h1, 56 = a8 … 63 = h8. Figuren: 'PNBRQK' weiß, 'pnbrqk' schwarz.

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const FILES = 'abcdefgh';
export const sqName = (i) => FILES[i & 7] + ((i >> 3) + 1);
export const sqIndex = (s) => FILES.indexOf(s[0]) + (parseInt(s[1], 10) - 1) * 8;
export const fileOf = (i) => i & 7;
export const rankOf = (i) => i >> 3;
export const colorOf = (p) => (p ? (p === p.toUpperCase() ? 'w' : 'b') : null);
export const typeOf = (p) => (p ? p.toLowerCase() : null);
export const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

const KN = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const KG = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Vorberechnete Sprungtabellen
const KNIGHT_T = [], KING_T = [], RAYS = { d: [], o: [] };
for (let s = 0; s < 64; s++) {
  const f = s & 7, r = s >> 3;
  KNIGHT_T[s] = KN.filter(([df, dr]) => f + df >= 0 && f + df < 8 && r + dr >= 0 && r + dr < 8).map(([df, dr]) => s + df + dr * 8);
  KING_T[s] = KG.filter(([df, dr]) => f + df >= 0 && f + df < 8 && r + dr >= 0 && r + dr < 8).map(([df, dr]) => s + df + dr * 8);
  for (const [key, dirs] of [['d', DIAG], ['o', ORTH]]) {
    RAYS[key][s] = dirs.map(([df, dr]) => {
      const ray = []; let ff = f + df, rr = r + dr;
      while (ff >= 0 && ff < 8 && rr >= 0 && rr < 8) { ray.push(ff + rr * 8); ff += df; rr += dr; }
      return ray;
    });
  }
}
export { KNIGHT_T, KING_T, RAYS };

export class Chess {
  constructor(fen = START_FEN) { this.load(fen); }

  load(fen) {
    const parts = fen.trim().split(/\s+/);
    if (parts.length < 4) throw new Error('Ungültige FEN');
    this.board = new Array(64).fill(null);
    const rows = parts[0].split('/');
    if (rows.length !== 8) throw new Error('Ungültige FEN');
    for (let r = 0; r < 8; r++) {
      let f = 0;
      for (const ch of rows[r]) {
        if (/\d/.test(ch)) f += +ch;
        else { this.board[(7 - r) * 8 + f] = ch; f++; }
      }
    }
    this.turn = parts[1] === 'b' ? 'b' : 'w';
    this.castling = { K: parts[2].includes('K'), Q: parts[2].includes('Q'), k: parts[2].includes('k'), q: parts[2].includes('q') };
    this.ep = parts[3] && parts[3] !== '-' ? sqIndex(parts[3]) : -1;
    this.halfmove = parseInt(parts[4] || '0', 10);
    this.fullmove = parseInt(parts[5] || '1', 10);
    this.stack = [];
    this.historyMoves = [];
    this.startFen = this.fen();
    this.repetition = [this.key()];
    return this;
  }

  clone() {
    const c = Object.create(Chess.prototype);
    c.board = this.board.slice(); c.turn = this.turn; c.castling = { ...this.castling };
    c.ep = this.ep; c.halfmove = this.halfmove; c.fullmove = this.fullmove;
    c.stack = this.stack.slice(); c.historyMoves = this.historyMoves.slice();
    c.startFen = this.startFen; c.repetition = this.repetition.slice();
    return c;
  }

  fen() {
    let s = '';
    for (let r = 7; r >= 0; r--) {
      let empty = 0;
      for (let f = 0; f < 8; f++) {
        const p = this.board[r * 8 + f];
        if (!p) empty++; else { if (empty) { s += empty; empty = 0; } s += p; }
      }
      if (empty) s += empty;
      if (r) s += '/';
    }
    let c = (this.castling.K ? 'K' : '') + (this.castling.Q ? 'Q' : '') + (this.castling.k ? 'k' : '') + (this.castling.q ? 'q' : '');
    return `${s} ${this.turn} ${c || '-'} ${this.epFenSquare()} ${this.halfmove} ${this.fullmove}`;
  }
  // e.p.-Feld nur angeben, wenn tatsächlich ein Schlag möglich ist (für Wiederholungs-Keys)
  epFenSquare() {
    if (this.ep < 0) return '-';
    const pawn = this.turn === 'w' ? 'P' : 'p';
    const dir = this.turn === 'w' ? -8 : 8;
    const f = this.ep & 7;
    for (const df of [-1, 1]) {
      if (f + df < 0 || f + df > 7) continue;
      if (this.board[this.ep + dir + df] === pawn) return sqName(this.ep);
    }
    return '-';
  }
  key() { return this.fen().split(' ').slice(0, 4).join(' '); }

  get(sq) { return this.board[typeof sq === 'string' ? sqIndex(sq) : sq]; }
  kingSq(color) { const k = color === 'w' ? 'K' : 'k'; return this.board.indexOf(k); }

  // Wird Feld sq von Farbe by angegriffen?
  isAttacked(sq, by) { return this.attackers(sq, by, true).length > 0; }

  attackers(sq, by, firstOnly = false, board = this.board) {
    const res = [];
    const up = by === 'w';
    const P = up ? 'P' : 'p', N = up ? 'N' : 'n', B = up ? 'B' : 'b', R = up ? 'R' : 'r', Q = up ? 'Q' : 'q', K = up ? 'K' : 'k';
    const f = sq & 7;
    // Bauern
    const pr = up ? sq - 8 : sq + 8;
    if (pr >= 0 && pr < 64) {
      if (f > 0 && board[pr - 1] === P) { res.push(pr - 1); if (firstOnly) return res; }
      if (f < 7 && board[pr + 1] === P) { res.push(pr + 1); if (firstOnly) return res; }
    }
    for (const t of KNIGHT_T[sq]) if (board[t] === N) { res.push(t); if (firstOnly) return res; }
    for (const t of KING_T[sq]) if (board[t] === K) { res.push(t); if (firstOnly) return res; }
    for (const ray of RAYS.d[sq]) for (const t of ray) { const p = board[t]; if (p) { if (p === B || p === Q) { res.push(t); if (firstOnly) return res; } break; } }
    for (const ray of RAYS.o[sq]) for (const t of ray) { const p = board[t]; if (p) { if (p === R || p === Q) { res.push(t); if (firstOnly) return res; } break; } }
    return res;
  }

  inCheck(color = this.turn) { const k = this.kingSq(color); return k >= 0 && this.isAttacked(k, color === 'w' ? 'b' : 'w'); }

  // Pseudo-legale Züge
  pseudoMoves(color = this.turn) {
    const out = [], b = this.board, white = color === 'w';
    const enemy = (p) => p && colorOf(p) !== color;
    const add = (from, to, flags, promo) => {
      const piece = b[from];
      const captured = flags === 'e' ? (white ? 'p' : 'P') : b[to];
      if (promo) for (const pr of ['q', 'r', 'b', 'n']) out.push({ from, to, piece, captured, flags, promotion: pr });
      else out.push({ from, to, piece, captured, flags });
    };
    for (let s = 0; s < 64; s++) {
      const p = b[s];
      if (!p || colorOf(p) !== color) continue;
      const t = typeOf(p), f = s & 7, r = s >> 3;
      if (t === 'p') {
        const dir = white ? 8 : -8, startR = white ? 1 : 6, lastR = white ? 6 : 1;
        const one = s + dir;
        if (one >= 0 && one < 64 && !b[one]) {
          add(s, one, 'n', r === lastR);
          if (r === startR && !b[one + dir]) add(s, one + dir, 'b');
        }
        for (const df of [-1, 1]) {
          if (f + df < 0 || f + df > 7) continue;
          const c = s + dir + df;
          if (c < 0 || c > 63) continue;
          if (enemy(b[c])) add(s, c, 'c', r === lastR);
          else if (c === this.ep) add(s, c, 'e');
        }
      } else if (t === 'n' || t === 'k') {
        for (const to of (t === 'n' ? KNIGHT_T : KING_T)[s]) {
          if (!b[to]) add(s, to, 'n'); else if (enemy(b[to])) add(s, to, 'c');
        }
        if (t === 'k') {
          const opp = white ? 'b' : 'w';
          const home = white ? 4 : 60;
          if (s === home) {
            const [ck, cq, rook] = white ? ['K', 'Q', 'R'] : ['k', 'q', 'r'];
            if (this.castling[ck] && !b[s + 1] && !b[s + 2] && b[s + 3] === rook &&
              !this.isAttacked(s, opp) && !this.isAttacked(s + 1, opp) && !this.isAttacked(s + 2, opp)) add(s, s + 2, 'k');
            if (this.castling[cq] && !b[s - 1] && !b[s - 2] && !b[s - 3] && b[s - 4] === rook &&
              !this.isAttacked(s, opp) && !this.isAttacked(s - 1, opp) && !this.isAttacked(s - 2, opp)) add(s, s - 2, 'q');
          }
        }
      } else {
        const sets = t === 'b' ? RAYS.d[s] : t === 'r' ? RAYS.o[s] : RAYS.d[s].concat(RAYS.o[s]);
        for (const ray of sets) for (const to of ray) {
          if (!b[to]) add(s, to, 'n');
          else { if (enemy(b[to])) add(s, to, 'c'); break; }
        }
      }
    }
    return out;
  }

  // Interner Zug ohne Legalitätsprüfung
  _make(m) {
    const b = this.board, white = this.turn === 'w';
    this.stack.push({ castling: { ...this.castling }, ep: this.ep, halfmove: this.halfmove, fullmove: this.fullmove, move: m });
    const piece = b[m.from];
    b[m.to] = m.promotion ? (white ? m.promotion.toUpperCase() : m.promotion) : piece;
    b[m.from] = null;
    if (m.flags === 'e') b[m.to + (white ? -8 : 8)] = null;
    if (m.flags === 'k') { b[m.to - 1] = b[m.to + 1]; b[m.to + 1] = null; }
    if (m.flags === 'q') { b[m.to + 1] = b[m.to - 2]; b[m.to - 2] = null; }
    // Rochaderechte
    if (piece === 'K') { this.castling.K = this.castling.Q = false; }
    if (piece === 'k') { this.castling.k = this.castling.q = false; }
    for (const sq of [m.from, m.to]) {
      if (sq === 0) this.castling.Q = false; if (sq === 7) this.castling.K = false;
      if (sq === 56) this.castling.q = false; if (sq === 63) this.castling.k = false;
    }
    this.ep = m.flags === 'b' ? (m.from + m.to) / 2 : -1;
    this.halfmove = (typeOf(piece) === 'p' || m.captured) ? 0 : this.halfmove + 1;
    if (!white) this.fullmove++;
    this.turn = white ? 'b' : 'w';
  }
  _unmake() {
    const st = this.stack.pop(); if (!st) return null;
    const m = st.move, b = this.board;
    this.turn = this.turn === 'w' ? 'b' : 'w';
    const white = this.turn === 'w';
    b[m.from] = m.piece;
    b[m.to] = m.flags === 'e' ? null : (m.captured || null);
    if (m.flags === 'e') b[m.to + (white ? -8 : 8)] = m.captured;
    if (m.flags === 'k') { b[m.to + 1] = b[m.to - 1]; b[m.to - 1] = null; }
    if (m.flags === 'q') { b[m.to - 2] = b[m.to + 1]; b[m.to + 1] = null; }
    this.castling = st.castling; this.ep = st.ep; this.halfmove = st.halfmove; this.fullmove = st.fullmove;
    return m;
  }

  legalMoves(opts = {}) {
    const color = this.turn, res = [];
    for (const m of this.pseudoMoves(color)) {
      if (opts.from !== undefined && m.from !== opts.from) continue;
      this._make(m);
      if (!this.inCheck(color)) res.push(m);
      this._unmake();
    }
    return res;
  }
  // Züge mit SAN
  moves(opts = {}) {
    const ms = this.legalMoves(opts);
    for (const m of ms) m.san = this.toSan(m, ms);
    return ms;
  }

  toSan(m, legal = null) {
    let san;
    if (m.flags === 'k') san = 'O-O';
    else if (m.flags === 'q') san = 'O-O-O';
    else {
      const t = typeOf(m.piece);
      if (t === 'p') {
        san = (m.captured ? FILES[m.from & 7] + 'x' : '') + sqName(m.to);
        if (m.promotion) san += '=' + m.promotion.toUpperCase();
      } else {
        legal = legal || this.legalMoves();
        const amb = legal.filter((o) => o.to === m.to && o.from !== m.from && o.piece === m.piece);
        let dis = '';
        if (amb.length) {
          const sameFile = amb.some((o) => (o.from & 7) === (m.from & 7));
          const sameRank = amb.some((o) => (o.from >> 3) === (m.from >> 3));
          if (!sameFile) dis = FILES[m.from & 7];
          else if (!sameRank) dis = String((m.from >> 3) + 1);
          else dis = sqName(m.from);
        }
        san = t.toUpperCase() + dis + (m.captured ? 'x' : '') + sqName(m.to);
      }
    }
    this._make(m);
    if (this.inCheck()) san += this.legalMoves().length ? '+' : '#';
    this._unmake();
    return san;
  }

  // Zug ausführen: SAN-String, UCI-String oder {from,to,promotion}
  move(input) {
    const legal = this.legalMoves();
    let m = null;
    if (typeof input === 'string') {
      const uci = input.match(/^([a-h][1-8])([a-h][1-8])([qrbn])?$/);
      if (uci) input = { from: uci[1], to: uci[2], promotion: uci[3] };
    }
    if (typeof input === 'string') {
      const clean = (s) => s.replace(/[+#?!]/g, '').replace(/^0-0-0$/, 'O-O-O').replace(/^0-0$/, 'O-O');
      const want = clean(input);
      for (const c of legal) if (clean(this.toSan(c, legal)) === want) { m = c; break; }
      if (!m) { // tolerant: z.B. "Nbd2" vs "Nd2", fehlende Umwandlung
        const mm = want.match(/^([NBRQK])?([a-h])?([1-8])?x?([a-h][1-8])(=?([QRBN]))?$/i);
        if (mm) {
          const to = sqIndex(mm[4]);
          const cands = legal.filter((c) => c.to === to && (mm[1] ? typeOf(c.piece) === mm[1].toLowerCase() : typeOf(c.piece) === 'p')
            && (!mm[2] || FILES[c.from & 7] === mm[2]) && (!mm[3] || String((c.from >> 3) + 1) === mm[3])
            && (!c.promotion || c.promotion === (mm[6] ? mm[6].toLowerCase() : 'q')));
          if (cands.length === 1) m = cands[0];
        }
      }
    } else if (input) {
      const from = typeof input.from === 'string' ? sqIndex(input.from) : input.from;
      const to = typeof input.to === 'string' ? sqIndex(input.to) : input.to;
      m = legal.find((c) => c.from === from && c.to === to && (!c.promotion || c.promotion === (input.promotion || 'q')));
    }
    if (!m) return null;
    m.san = this.toSan(m, legal);
    m.uci = sqName(m.from) + sqName(m.to) + (m.promotion || '');
    m.color = this.turn;
    m.fenBefore = this.fen();
    this._make(m);
    this.historyMoves.push(m);
    this.repetition.push(this.key());
    return m;
  }

  undo() {
    if (!this.historyMoves.length) return null;
    this.historyMoves.pop(); this.repetition.pop();
    return this._unmake();
  }

  history() { return this.historyMoves.map((m) => m.san); }
  isCheckmate() { return this.inCheck() && this.legalMoves().length === 0; }
  isStalemate() { return !this.inCheck() && this.legalMoves().length === 0; }
  isThreefold() { const k = this.key(); return this.repetition.filter((x) => x === k).length >= 3; }
  isFifty() { return this.halfmove >= 100; }
  isInsufficient() {
    const pcs = [];
    for (let s = 0; s < 64; s++) { const p = this.board[s]; if (p && typeOf(p) !== 'k') pcs.push([typeOf(p), s]); }
    if (pcs.length === 0) return true;
    if (pcs.length === 1 && (pcs[0][0] === 'n' || pcs[0][0] === 'b')) return true;
    if (pcs.every(([t]) => t === 'b')) { const col = new Set(pcs.map(([, s]) => ((s & 7) + (s >> 3)) % 2)); return col.size === 1; }
    return false;
  }
  // Kann diese Farbe theoretisch noch mattsetzen? (für Zeitüberschreitung)
  canMate(color) {
    const pcs = [];
    for (let s = 0; s < 64; s++) { const p = this.board[s]; if (p && colorOf(p) === color && typeOf(p) !== 'k') pcs.push(typeOf(p)); }
    if (!pcs.length) return false;
    if (pcs.length === 1 && (pcs[0] === 'n' || pcs[0] === 'b')) return false;
    return true;
  }
  isDraw() { return this.isStalemate() || this.isInsufficient() || this.isThreefold() || this.isFifty(); }
  isGameOver() { return this.isCheckmate() || this.isDraw(); }
  result() {
    if (this.isCheckmate()) return this.turn === 'w' ? '0-1' : '1-0';
    if (this.isDraw()) return '1/2-1/2';
    return '*';
  }

  material(color) { let s = 0; for (const p of this.board) if (p && colorOf(p) === color) s += VALUE[typeOf(p)]; return s; }

  pgn(headers = {}) {
    let out = '';
    const h = { Event: 'Joker Chess', Site: 'joker-chess', Date: new Date().toISOString().slice(0, 10).replace(/-/g, '.'), White: '?', Black: '?', Result: this.result(), ...headers };
    if (this.startFen !== START_FEN) { h.SetUp = '1'; h.FEN = this.startFen; }
    for (const [k, v] of Object.entries(h)) out += `[${k} "${v}"]\n`;
    out += '\n';
    const parts = this.startFen.split(' ');
    let num = parseInt(parts[5] || '1', 10), white = parts[1] === 'w';
    let line = '';
    this.historyMoves.forEach((m, i) => {
      if (white) line += `${num}. ${m.san} `;
      else { if (i === 0) line += `${num}... `; line += `${m.san} `; num++; }
      white = !white;
    });
    return out + line + h.Result + '\n';
  }
}

// Hilfsfunktionen
export function sanLineToUci(fen, sans) {
  const c = new Chess(fen); const out = [];
  for (const s of sans) { const m = c.move(s); if (!m) return null; out.push(m.uci); }
  return out;
}
export function uciToSan(fen, uci) {
  const c = new Chess(fen); const m = c.move(uci); return m ? m.san : uci;
}
export function pvToSan(fen, pv, max = 8) {
  const c = new Chess(fen); const out = [];
  for (const u of pv.slice(0, max)) { const m = c.move(u); if (!m) break; out.push(m); }
  return out;
}
export function formatLine(moves, startFen) {
  const parts = startFen.split(' ');
  let num = parseInt(parts[5], 10), white = parts[1] === 'w', s = '';
  moves.forEach((m, i) => {
    if (white) s += `${num}.${m.san} `; else { if (i === 0) s += `${num}…${m.san} `; else s += `${m.san} `; num++; }
    white = !white;
  });
  return s.trim();
}
