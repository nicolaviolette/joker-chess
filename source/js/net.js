// Online-Modus über PeerJS (WebRTC, kostenloser öffentlicher Vermittlungsserver)
const PEER_URLS = ['https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js', 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js'];
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const PREFIX = 'jokerchess-v1-';

function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
}
async function ensurePeer() {
  if (window.Peer) return;
  for (const u of PEER_URLS) { try { await loadScript(u); if (window.Peer) return; } catch { /* weiter */ } }
  throw new Error('PeerJS konnte nicht geladen werden');
}

export class Net {
  constructor({ onMessage, onStatus }) { this.onMessage = onMessage; this.onStatus = onStatus; this.conn = null; this.peer = null; }

  _wire(conn) {
    this.conn = conn;
    conn.on('data', (d) => { try { this.onMessage(typeof d === 'string' ? JSON.parse(d) : d); } catch { /* ignorieren */ } });
    conn.on('close', () => this.onStatus('closed'));
    conn.on('error', () => this.onStatus('error'));
  }

  async host() {
    await ensurePeer();
    const code = Array.from({ length: 5 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');
    return new Promise((resolve, reject) => {
      const p = this.peer = new window.Peer(PREFIX + code, { debug: 0 });
      const to = setTimeout(() => reject(new Error('Keine Verbindung zum Vermittlungsserver')), 12000);
      p.on('open', () => { clearTimeout(to); resolve(code); });
      p.on('error', (e) => { clearTimeout(to); reject(e); this.onStatus('error', e); });
      p.on('connection', (conn) => {
        if (this.conn && this.conn.open) { conn.close(); return; }
        conn.on('open', () => { this._wire(conn); this.onStatus('connected'); });
      });
      p.on('disconnected', () => { try { p.reconnect(); } catch { /* egal */ } });
    });
  }

  async join(code) {
    await ensurePeer();
    code = code.trim().toUpperCase();
    return new Promise((resolve, reject) => {
      const p = this.peer = new window.Peer(undefined, { debug: 0 });
      const to = setTimeout(() => reject(new Error('Zeitüberschreitung – stimmt der Code?')), 15000);
      p.on('error', (e) => { clearTimeout(to); reject(e); });
      p.on('open', () => {
        const conn = p.connect(PREFIX + code, { reliable: true });
        conn.on('open', () => { clearTimeout(to); this._wire(conn); this.onStatus('connected'); resolve(); });
        conn.on('error', (e) => { clearTimeout(to); reject(e); });
      });
    });
  }

  send(obj) { if (this.conn && this.conn.open) this.conn.send(JSON.stringify(obj)); }
  get connected() { return !!(this.conn && this.conn.open); }
  close() { try { this.conn && this.conn.close(); this.peer && this.peer.destroy(); } catch { /* egal */ } this.conn = null; this.peer = null; }
}
