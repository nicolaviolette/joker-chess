// Stockfish-Anbindung (UCI über Web Worker) mit Fallback auf die eigene Mini-Engine
const SF_URLS = [
  'https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/10.0.2/stockfish.js',
  'https://cdn.jsdelivr.net/npm/stockfish.js@10.0.2/stockfish.js',
  'https://unpkg.com/stockfish.js@10.0.2/stockfish.js',
];

export class Engine {
  constructor(name = 'engine') {
    this.name = name;
    this.kind = 'none';
    this.ready = this._init();
    this.busy = null; // {resolve, lines, opts}
    this.queue = [];
  }

  async _init() {
    for (const url of SF_URLS) {
      try { await this._tryStockfish(url); this.kind = 'stockfish'; return this.kind; } catch (e) { /* nächster */ }
    }
    this._initMini();
    this.kind = 'mini';
    return this.kind;
  }

  _tryStockfish(url) {
    return new Promise((resolve, reject) => {
      let w;
      try {
        const blob = new Blob([`self.importScripts(${JSON.stringify(url)});`], { type: 'application/javascript' });
        w = new Worker(URL.createObjectURL(blob));
      } catch (e) { reject(e); return; }
      const to = setTimeout(() => { w.terminate(); reject(new Error('timeout')); }, 20000);
      w.onerror = (e) => { clearTimeout(to); w.terminate(); reject(e); };
      w.onmessage = (e) => {
        const line = typeof e.data === 'string' ? e.data : '';
        if (line === 'uciok') {
          clearTimeout(to);
          this.sf = w;
          w.onmessage = (ev) => this._onLine(String(ev.data));
          w.onerror = null;
          this.send('setoption name Hash value 32');
          this.send('isready');
          resolve();
        }
      };
      w.postMessage('uci');
    });
  }

  _initMini() {
    if (globalThis.__MINI_WORKER_SRC) this.mini = new Worker(URL.createObjectURL(new Blob([globalThis.__MINI_WORKER_SRC], { type: 'application/javascript' })));
    else this.mini = new Worker(new URL('./mini-worker.js', import.meta.url), { type: 'module' });
    this.miniId = 0;
    this.mini.onmessage = (e) => {
      const { id, result } = e.data;
      if (!this.busy || this.busy.id !== id) return;
      const job = this.busy; this.busy = null;
      job.resolve(result || { lines: [], bestmove: null });
      this._next();
    };
  }

  send(cmd) { if (this.sf) this.sf.postMessage(cmd); }

  _onLine(line) {
    const job = this.busy;
    if (!job) return;
    if (line.startsWith('info') && line.includes(' pv ')) {
      const g = (re) => { const m = line.match(re); return m ? m[1] : null; };
      const depth = +g(/ depth (\d+)/);
      const mpv = +(g(/ multipv (\d+)/) || 1);
      const cp = g(/ score cp (-?\d+)/), mate = g(/ score mate (-?\d+)/);
      if (line.includes('lowerbound') || line.includes('upperbound')) return;
      const pv = line.split(' pv ')[1].trim().split(' ');
      job.lines[mpv - 1] = { move: pv[0], pv, depth, score: mate !== null ? { mate: +mate } : { cp: +cp } };
      if (job.onInfo) job.onInfo(job.lines.filter(Boolean));
    } else if (line.startsWith('bestmove')) {
      this.busy = null;
      const best = line.split(' ')[1];
      const lines = job.lines.filter(Boolean);
      job.resolve({ lines, bestmove: best && best !== '(none)' ? best : (lines[0] && lines[0].move) || null });
      this._next();
    }
  }

  // opts: {depth, movetime, multipv, skill, onInfo}
  analyze(fen, opts = {}) {
    return new Promise((resolve) => {
      this.queue.push({ fen, opts, resolve });
      this._next();
    });
  }

  // Bricht laufende und wartende Analysen ab (Ergebnisse werden mit Teilständen aufgelöst)
  cancelAll() {
    for (const j of this.queue) j.resolve({ lines: [], bestmove: null, cancelled: true });
    this.queue = [];
    if (this.busy) {
      if (this.sf) this.send('stop');
      else { const j = this.busy; this.busy = null; j.resolve({ lines: [], bestmove: null, cancelled: true }); }
    }
  }

  async _next() {
    if (this.busy || !this.queue.length) return;
    await this.ready;
    if (this.busy || !this.queue.length) return;
    const job = this.queue.shift();
    job.lines = [];
    job.onInfo = job.opts.onInfo;
    this.busy = job;
    const o = job.opts;
    if (this.kind === 'stockfish') {
      this.send('setoption name MultiPV value ' + (o.multipv || 1));
      this.send('setoption name Skill Level value ' + (o.skill ?? 20));
      this.send('position fen ' + job.fen);
      let go = 'go';
      if (o.depth) go += ' depth ' + o.depth;
      if (o.movetime) go += ' movetime ' + o.movetime;
      if (!o.depth && !o.movetime) go += ' movetime 1000';
      this.send(go);
    } else {
      job.id = ++this.miniId;
      this.mini.postMessage({ id: job.id, fen: job.fen, opts: { depth: Math.min(o.depth || 6, 6), movetime: Math.min(o.movetime || 1200, 2500), multipv: o.multipv || 1 } });
    }
  }
}

// Bewertung aus Sicht von Weiß (cp; Matt = ±10000 - Züge)
export function scoreToWhiteCp(score, turn) {
  if (!score) return 0;
  let v = score.mate !== undefined ? (score.mate > 0 ? 10000 - score.mate * 10 : score.mate < 0 ? -10000 - score.mate * 10 : -10000) : score.cp;
  if (score.mate === 0) v = -10000; // Seite am Zug ist matt
  return turn === 'w' ? v : -v;
}
export function winPct(cpWhite) { // Gewinnchance für Weiß (0..100), Lichess-Formel
  const cp = Math.max(-1500, Math.min(1500, cpWhite));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}
export function formatScore(cpWhite) {
  if (Math.abs(cpWhite) >= 9000) { const n = Math.round((10000 - Math.abs(cpWhite)) / 10); return (cpWhite > 0 ? '+M' : '-M') + Math.max(n, 0); }
  return (cpWhite > 0 ? '+' : '') + (cpWhite / 100).toFixed(1);
}
