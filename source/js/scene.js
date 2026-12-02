// 3D-Szene: Tisch, Brett, Figuren, Schachuhr, Hilfe-Knopf, Professor Quak (Frosch)
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Frog } from './frog.js';
import { Atmosphere } from './atmos.js';
import { TempleDecor } from './temple.js';

const BOARD_Y = 0.32;            // Oberkante der Felder
const sqX = (sq) => (sq & 7) - 3.5;
const sqZ = (sq) => 3.5 - (sq >> 3);

// ---------- prozedurale Texturen ----------
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function woodCanvas(w, h, base, dark, { seed = 1, rings = 60, waviness = 18, alpha = 0.22, vertical = false } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); const r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  const L = vertical ? h : w, S = vertical ? w : h;
  for (let i = 0; i < rings; i++) {
    const y0 = r() * S, amp = 2 + r() * waviness, freq = 0.002 + r() * 0.01, ph = r() * 10;
    g.strokeStyle = dark; g.globalAlpha = alpha * (0.3 + r()); g.lineWidth = 0.6 + r() * 2.4;
    g.beginPath();
    for (let x = 0; x <= L; x += 6) {
      const y = y0 + Math.sin(x * freq + ph) * amp + Math.sin(x * freq * 3.1 + ph * 2) * amp * 0.25;
      if (vertical) (x ? g.lineTo(y, x) : g.moveTo(y, x)); else (x ? g.lineTo(x, y) : g.moveTo(x, y));
    }
    g.stroke();
  }
  g.globalAlpha = 0.05;
  for (let i = 0; i < w * h / 60; i++) { g.fillStyle = r() > 0.5 ? '#000' : '#fff'; g.fillRect(r() * w, r() * h, 1.5, 1.5); }
  g.globalAlpha = 1;
  return c;
}
function marbleCanvas(w, h, base, vein, { seed = 5, veins = 16 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); const r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 18; i++) { const x = r() * w, y = r() * h, rad = (0.15 + r() * 0.4) * w; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, vein); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = 0.07; g.fillStyle = gr; g.fillRect(0, 0, w, h); }
  g.strokeStyle = vein; g.lineCap = 'round';
  for (let i = 0; i < veins; i++) {
    let x = r() * w, y = r() * h, a = r() * Math.PI * 2; const len = 40 + r() * 120;
    g.globalAlpha = 0.12 + r() * 0.35; g.lineWidth = 0.4 + r() * 2.2;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < len; k++) { a += (r() - 0.5) * 0.5; x += Math.cos(a) * (w / 160); y += Math.sin(a) * (h / 160); g.lineTo(x, y); }
    g.stroke();
  }
  g.globalAlpha = 0.04; for (let i = 0; i < w * h / 50; i++) { g.fillStyle = r() > 0.5 ? '#000' : '#fff'; g.fillRect(r() * w, r() * h, 1, 1); }
  g.globalAlpha = 1; return c;
}
function stoneCanvas(w, h, base, dark, seed = 9) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); const r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < w * h / 18; i++) { g.globalAlpha = 0.05 + r() * 0.12; g.fillStyle = r() > 0.55 ? dark : '#ffffff'; const s = 1 + r() * 2.5; g.fillRect(r() * w, r() * h, s, s); }
  g.globalAlpha = 1;
  return c;
}
function flatCanvas(w, h, base, alt) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); const r = rng(3);
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, base); gr.addColorStop(1, alt || base);
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.globalAlpha = 0.03; for (let i = 0; i < w * h / 40; i++) { g.fillStyle = r() > 0.5 ? '#000' : '#fff'; g.fillRect(r() * w, r() * h, 1, 1); }
  g.globalAlpha = 1; return c;
}
function texFrom(canvas, repeat = 1) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat !== 1) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); }
  return t;
}

// ---------- Figuren ----------
const PROFILES = {
  base: [[0, 0], [0.37, 0], [0.38, 0.035], [0.36, 0.07], [0.31, 0.09], [0.31, 0.12], [0.27, 0.14]],
  p: [[0.2, 0.17], [0.12, 0.27], [0.095, 0.31], [0.18, 0.33], [0.18, 0.355], [0.085, 0.37]],
  r: [[0.24, 0.2], [0.21, 0.48], [0.27, 0.52], [0.29, 0.55], [0.29, 0.74], [0.22, 0.74], [0.22, 0.69], [0, 0.69]],
  b: [[0.22, 0.2], [0.15, 0.42], [0.13, 0.52], [0.22, 0.56], [0.22, 0.59], [0.12, 0.61]],
  q: [[0.25, 0.2], [0.16, 0.48], [0.13, 0.66], [0.25, 0.71], [0.25, 0.74], [0.15, 0.76], [0.19, 0.88], [0.27, 0.98], [0.2, 0.99], [0, 0.95]],
  k: [[0.26, 0.2], [0.17, 0.5], [0.14, 0.72], [0.26, 0.77], [0.26, 0.8], [0.16, 0.82], [0.22, 1.0], [0.24, 1.06], [0, 1.08]],
  n: [[0.25, 0.2], [0.22, 0.26], [0, 0.27]],
};
function latheGeo(type) {
  const pts = PROFILES.base.concat(PROFILES[type]);
  const extra = [];
  // Bauer: kurz, dicker runder Kopf
  if (type === 'p') for (let a = -Math.PI / 2 + 0.35; a <= Math.PI / 2 + 1e-6; a += Math.PI / 14) extra.push([Math.cos(a) * 0.15, 0.5 + Math.sin(a) * 0.15]);
  // Läufer: hoch, spitze Mitra (Eiform)
  if (type === 'b') for (let a = -Math.PI / 2 + 0.6; a <= Math.PI / 2; a += Math.PI / 12) extra.push([Math.cos(a) * 0.16 * (1 - 0.25 * Math.max(0, Math.sin(a))), 0.75 + Math.sin(a) * 0.2]);
  const all = pts.concat(extra).map(([x, y]) => new THREE.Vector2(Math.max(0.0001, x), y));
  if (type === 'p' || type === 'b') all.push(new THREE.Vector2(0.0001, all[all.length - 1].y));
  return new THREE.LatheGeometry(all, 40);
}
function knightHeadGeo() {
  const s = new THREE.Shape();
  const P = [[-0.2, 0], [0.2, 0], [0.19, 0.12], [0.1, 0.24], [0.12, 0.31], [0.27, 0.37], [0.36, 0.45], [0.34, 0.52], [0.24, 0.55], [0.14, 0.6], [0.12, 0.7], [0.04, 0.78], [0.0, 0.7], [-0.08, 0.68], [-0.19, 0.58], [-0.25, 0.42], [-0.25, 0.2]];
  s.moveTo(P[0][0], P[0][1]); for (const [x, y] of P.slice(1)) s.lineTo(x, y); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.045, bevelSegments: 3, curveSegments: 4 });
  g.translate(0, 0, -0.11);
  return g;
}

export class Table3D {
  constructor(container, cb = {}) {
    this.cb = cb;
    this.container = container;
    this.orientation = 'w';
    this.pieces = new Map(); // sq -> group
    this.tweens = [];
    this.captured = { w: [], b: [] };
    this.arrowsGroup = new THREE.Group();
    this.clock = { w: 0, b: 0, active: null, enabled: false, names: { w: 'Weiß', b: 'Schwarz' } };
    this.clockTex = null;
    this._init();
  }

  _init() {
    const W = this.container.clientWidth, H = this.container.clientHeight;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.setSize(W, H);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(r.domElement);
    const scene = this.scene = new THREE.Scene();
    scene.background = new THREE.Color(0x100c0a);
    scene.fog = new THREE.Fog(0x100c0a, 30, 70);
    const pm = new THREE.PMREMGenerator(r);
    scene.environment = pm.fromScene(new RoomEnvironment(r), 0.04).texture;

    this.camera = new THREE.PerspectiveCamera(48, W / H, 0.1, 200);
    this.camera.position.set(0, 13.5, 9.5);

    // Licht
    this.hemi = new THREE.HemisphereLight(0xffe7c4, 0x1a1210, 0.55); scene.add(this.hemi);
    const spot = this.spot = new THREE.SpotLight(0xffd9a8, 3.2, 0, Math.PI / 4.2, 0.55, 0);
    spot.position.set(0, 16, 2); spot.target.position.set(0, 0, 0);
    spot.castShadow = true; spot.shadow.mapSize.set(2048, 2048); spot.shadow.bias = -0.0004; spot.shadow.radius = 4;
    spot.shadow.camera.near = 5; spot.shadow.camera.far = 30;
    scene.add(spot, spot.target);
    const rim = this.rimLight = new THREE.DirectionalLight(0x9db8ff, 0.35); rim.position.set(-10, 8, -12); scene.add(rim);

    this._buildRoom();
    this._buildTable();
    this._buildBoard();
    this._buildPieceAssets();
    this.rig = new THREE.Group(); scene.add(this.rig);
    this._buildClock();
    this._buildHelpButton();
    this.atmos = new Atmosphere(scene, { lampParts: this.lampParts, spot: this.spot, win: this.win });
    this.temple = new TempleDecor(scene);
    this.temple.onPoke = (n) => this.cb.onDecor && this.cb.onDecor(n);
    this.composer = null; // Bloom bewusst aus: Lesbarkeit des Bretts geht vor
    this._buildFrog();
    this._buildHuman();
    scene.add(this.arrowsGroup);

    // Interaktion (vor OrbitControls registrieren!)
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.drag = null;
    const el = r.domElement;
    el.addEventListener('pointerdown', (e) => this._onDown(e));
    window.addEventListener('pointermove', (e) => this._onMove(e));
    window.addEventListener('pointerup', (e) => this._onUp(e));

    const c = this.controls = new OrbitControls(this.camera, el);
    c.target.set(0, 0.3, -1.0); c.enableDamping = true; c.dampingFactor = 0.08; c.enablePan = false;
    c.minDistance = 8; c.maxDistance = 26; c.minPolarAngle = 0.05; c.maxPolarAngle = 1.15;
    // Linke Maustaste gehört den Figuren – Kamera: rechte Maustaste drehen, Rad zoomen
    c.mouseButtons = { LEFT: null, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
    c.touches = { ONE: null, TWO: THREE.TOUCH.DOLLY_ROTATE };
    this._applyAzimuthLimits();

    window.addEventListener('resize', () => this.resize());
    this.clockLast = 0;
    this.t0 = performance.now();
    const loop = () => { requestAnimationFrame(loop); this._tick(); };
    loop();
  }

  resize() {
    const W = this.container.clientWidth, H = this.container.clientHeight;
    this.renderer.setSize(W, H); this.camera.aspect = W / H;
    if (this.composer) { this.composer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); this.composer.setSize(W, H); }
    // Auf schmalen Bildschirmen weiter weg
    this.camera.fov = W / H < 0.8 ? 66 : W / H < 1.15 ? 54 : 48;
    this.camera.updateProjectionMatrix();
  }

  _buildRoom() {
    const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 48), this.floorMat = new THREE.MeshStandardMaterial({ color: 0x1b1411, roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -7.5; floor.receiveShadow = true; this.scene.add(floor);
    // Pendelleuchte
    const shade = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.4, 48, 1, true), this.shadeMat = new THREE.MeshStandardMaterial({ color: 0x1f3a2a, metalness: 0.6, roughness: 0.35, side: THREE.DoubleSide }));
    shade.position.set(0, 17.2, 2); this.scene.add(shade); this.lampParts = [shade];
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffe2b0 }));
    bulb.position.set(0, 16.5, 2); this.scene.add(bulb); this.lampParts.push(bulb);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 12), new THREE.MeshBasicMaterial({ color: 0x050505 }));
    cord.position.set(0, 23.8, 2); this.scene.add(cord); cord.userData.k = 0.5; this.lampParts.push(cord);
    // Hintergrund: Bücherregal-Silhouetten & Fenster mit Mond (Atmosphäre)
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0x24170f, roughness: 0.9 });
    const shelf = new THREE.Group();
    const r = rng(7);
    for (let row = 0; row < 4; row++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(22, 0.3, 1.4), shelfMat); plank.position.set(0, row * 3.2, 0); shelf.add(plank);
      let x = -10.5;
      while (x < 10.5) {
        const w = 0.25 + r() * 0.45, h = 1.8 + r() * 1.0;
        const col = new THREE.Color().setHSL(r() * 0.12 + (r() > 0.7 ? 0.3 : 0), 0.35 + r() * 0.3, 0.12 + r() * 0.16);
        const book = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1), new THREE.MeshStandardMaterial({ color: col, roughness: 0.8 }));
        book.position.set(x + w / 2, row * 3.2 + 0.15 + h / 2, 0); shelf.add(book); x += w + 0.04;
      }
    }
    shelf.position.set(-14, -5, -26); shelf.rotation.y = 0.35; this.scene.add(shelf); this.shelf = shelf;
    const win = new THREE.Group();
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(9, 12), new THREE.MeshBasicMaterial({ color: 0x0d1a2c }));
    win.add(glass);
    const moon = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: 0xf3e9c6 })); moon.position.set(2, 3, 0.01); win.add(moon);
    for (let i = 0; i < 40; i++) { const s = new THREE.Mesh(new THREE.CircleGeometry(0.04 + r() * 0.05, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); s.position.set(r() * 8.6 - 4.3, r() * 11.6 - 5.8, 0.01); win.add(s); }
    const fr = new THREE.MeshStandardMaterial({ color: 0x2a1c12 });
    for (const [w, h, x, y] of [[9.6, 0.4, 0, 6], [9.6, 0.4, 0, -6], [0.4, 12.4, 4.6, 0], [0.4, 12.4, -4.6, 0], [0.25, 12, 0, 0], [9, 0.25, 0, 0]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.4), fr); b.position.set(x, y, 0.1); win.add(b); }
    win.position.set(15, 4, -28); win.rotation.y = -0.4; this.scene.add(win); this.win = win;
    // Glühwürmchen
    this.fireflies = new THREE.Group();
    for (let i = 0; i < 28; i++) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.09 + r() * 0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xe4ff8a, transparent: true, opacity: 0.9 }));
      f.position.set(r() * 26 - 13, 1.5 + r() * 5, -5.5 - r() * 9); f.userData = { ph: r() * 6.28, sp: 0.4 + r() * 0.8, base: f.position.clone() };
      this.fireflies.add(f);
    }
    this.scene.add(this.fireflies);
    // Laternen
    this.lanterns = new THREE.Group();
    for (const x of [-9, 9]) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.9, 24, 16), new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xff8c1a, emissiveIntensity: 1.4, roughness: 0.8 }));
      l.scale.set(1, 1.25, 1); l.position.set(x * 0.85, 5.2, -6.5);
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 10), new THREE.MeshBasicMaterial({ color: 0x111111 })); s.position.set(x * 0.85, 11.3, -6.5);
      const lh = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._soft || (this._soft = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })()), color: 0xffa040, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
      lh.scale.set(4, 4, 1); lh.position.copy(l.position);
      this.lanterns.add(l, s, lh);
    }
    this.scene.add(this.lanterns);
    // Säulen
    this.columns = new THREE.Group();
    const colMat = new THREE.MeshPhysicalMaterial({ map: texFrom(marbleCanvas(256, 512, '#d8d3c8', '#8a8478', { seed: 41 })), roughness: 0.3, clearcoat: 0.6 });
    for (const x of [-17, -9, 9, 17]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 26, 24), colMat); c.position.set(x, 4, -22);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(3, 0.8, 3), colMat); cap.position.set(x, 17, -22);
      this.columns.add(c, cap);
    }
    this.scene.add(this.columns);
  }

  _buildTable() {
    const tex = texFrom(woodCanvas(2048, 1024, '#5a361f', '#2a160b', { seed: 3, rings: 140, waviness: 26 }));
    const mat = this.tableMat = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.4, envMapIntensity: 0.4 });
    this.tableEdgeMat = new THREE.MeshStandardMaterial({ color: 0x2d1a0e, roughness: 0.6 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(22, 0.6, 12.6), mat);
    top.position.y = -0.3; top.receiveShadow = true; this.scene.add(top);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(22.3, 0.25, 12.9), this.tableEdgeMat);
    edge.position.y = -0.62; this.scene.add(edge);
    for (const [x, z] of [[-10, -5.4], [10, -5.4], [-10, 5.4], [10, 5.4]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.35, 7, 16), this.tableEdgeMat);
      leg.position.set(x, -4.1, z); this.scene.add(leg);
    }
  }

  _buildBoard() {
    // Rahmen mit Koordinaten
    const fc = woodCanvas(1024, 1024, '#3b2212', '#1c0e05', { seed: 11, rings: 90 });
    const g = fc.getContext('2d');
    this.frameCanvas = fc; this.frameBase = g.getImageData(0, 0, 1024, 1024);
    const frameTex = this.frameTex = texFrom(fc);
    const side = this.frameSideMat = new THREE.MeshStandardMaterial({ color: 0x2a170b, roughness: 0.5 });
    this.frameTopMat = new THREE.MeshPhysicalMaterial({ map: frameTex, roughness: 0.35, clearcoat: 0.7, envMapIntensity: 0.5 });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(9.3, 0.3, 9.3), [side, side, this.frameTopMat, side, side, side]);
    frame.position.y = BOARD_Y - 0.15 - 0.001; frame.receiveShadow = true; frame.castShadow = true;
    this.scene.add(frame);
    this._drawCoords();
    // Felder
    const c = document.createElement('canvas'); c.width = c.height = 1024;
    const ctx = c.getContext('2d');
    const light = woodCanvas(256, 256, '#e9cf9f', '#b88d55', { seed: 21, rings: 26, waviness: 8, alpha: 0.25 });
    const dark = woodCanvas(256, 256, '#7b4a28', '#3e200c', { seed: 22, rings: 26, waviness: 8, alpha: 0.3 });
    for (let s = 0; s < 64; s++) {
      const f = s & 7, rk = s >> 3, isLight = (f + rk) % 2 === 1;
      const px = f * 128, py = (7 - rk) * 128;
      ctx.save(); ctx.translate(px + 64, py + 64); if ((f + rk) % 3 === 0) ctx.rotate(Math.PI / 2);
      ctx.drawImage(isLight ? light : dark, ((s * 37) % 128), ((s * 53) % 128), 128, 128, -64, -64, 128, 128); ctx.restore();
    }
    const squares = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), this.squaresMat = new THREE.MeshPhysicalMaterial({ map: texFrom(c), roughness: 0.42, clearcoat: 0.2, clearcoatRoughness: 0.45, envMapIntensity: 0.4 }));
    squares.rotation.x = -Math.PI / 2; squares.position.y = BOARD_Y; squares.receiveShadow = true;
    this.scene.add(squares); this.squaresMesh = squares;
    // Overlays pro Feld
    this.overlays = [];
    const og = new THREE.PlaneGeometry(1, 1);
    for (let s = 0; s < 64; s++) {
      const m = new THREE.Mesh(og, new THREE.MeshBasicMaterial({ color: 0xffff00, transparent: true, opacity: 0, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.set(sqX(s), BOARD_Y + 0.002, sqZ(s)); m.renderOrder = 1;
      this.scene.add(m); this.overlays.push(m);
    }
    this.layers = { last: [], sel: null, check: null, marks: new Map(), hover: null };
    this.dots = [];
    const dg = new THREE.CircleGeometry(0.19, 24), rg = new THREE.RingGeometry(0.36, 0.48, 32);
    for (let i = 0; i < 28; i++) {
      const d = new THREE.Mesh(dg, new THREE.MeshBasicMaterial({ color: 0x1f6b2c, transparent: true, opacity: 0.6, depthWrite: false }));
      const ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0x1f6b2c, transparent: true, opacity: 0.6, depthWrite: false }));
      for (const x of [d, ring]) { x.rotation.x = -Math.PI / 2; x.visible = false; x.renderOrder = 2; this.scene.add(x); }
      this.dots.push({ d, ring });
    }
    this.boardPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BOARD_Y);
  }

  _drawCoords() {
    const g = this.frameCanvas.getContext('2d');
    g.putImageData(this.frameBase, 0, 0);
    g.fillStyle = (this.theme && this.theme.frame.coord) || 'rgba(240,215,170,0.85)'; g.font = '600 30px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const scale = 1024 / 9.3, off = (9.3 - 8) / 2 * scale, cell = scale;
    const flip = this.orientation === 'b';
    for (let i = 0; i < 8; i++) {
      const file = 'abcdefgh'[i], rank = String(8 - i);
      const x = off + (i + 0.5) * cell, y = off + (i + 0.5) * cell;
      const drawRot = (txt, px, py, rot) => { g.save(); g.translate(px, py); g.rotate(rot); g.fillText(txt, 0, 0); g.restore(); };
      const rot = flip ? Math.PI : 0;
      drawRot(file, x, 1024 - off / 2, rot); drawRot(file, x, off / 2, rot);
      drawRot(rank, off / 2, y, rot); drawRot(rank, 1024 - off / 2, y, rot);
    }
    this.frameTex.needsUpdate = true;
  }

  _buildPieceAssets() {
    this.geos = {};
    for (const t of ['p', 'r', 'b', 'q', 'k', 'n']) this.geos[t] = latheGeo(t);
    this.geos.knightHead = knightHeadGeo();
    this.geos.merlon = new THREE.BoxGeometry(0.11, 0.09, 0.11);
    this.geos.crossV = new THREE.BoxGeometry(0.06, 0.24, 0.06);
    this.geos.crossH = new THREE.BoxGeometry(0.17, 0.06, 0.06);
    this.geos.ball = new THREE.SphereGeometry(0.05, 12, 8);
    this.geos.felt = new THREE.CircleGeometry(0.35, 24);
    this.geos.slit = new THREE.BoxGeometry(0.035, 0.3, 0.44);
    this.mats = {
      w: new THREE.MeshPhysicalMaterial({ color: 0xf3e6cc, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.25, sheen: 0.2, envMapIntensity: 0.6 }),
      b: new THREE.MeshPhysicalMaterial({ color: 0x2b1e17, roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.15, envMapIntensity: 0.8 }),
      felt: new THREE.MeshStandardMaterial({ color: 0x1f4d2b, roughness: 1 }),
      slitW: new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.6 }),
      slitB: new THREE.MeshStandardMaterial({ color: 0xc9b07a, roughness: 0.5 }),
    };
    this.mats.w.userData.base = 0xf3e6cc; this.mats.b.userData.base = 0x2b1e17;
  }

  makePiece(p) {
    const color = p === p.toUpperCase() ? 'w' : 'b', t = p.toLowerCase();
    const g = new THREE.Group(); const mat = this.mats[color];
    const add = (geo, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
    add(this.geos[t]);
    if (t === 'r') for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; add(this.geos.merlon, Math.cos(a) * 0.23, 0.78, Math.sin(a) * 0.23); }
    if (t === 'q') { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; add(this.geos.ball, Math.cos(a) * 0.25, 1.0, Math.sin(a) * 0.25); } add(this.geos.ball, 0, 1.0, 0).scale.setScalar(1.6); }
    if (t === 'k') { add(this.geos.crossV, 0, 1.2, 0); add(this.geos.crossH, 0, 1.22, 0); }
    if (t === 'b') add(this.geos.ball, 0, 0.97, 0);
    if (t === 'p') g.scale.set(0.9, 1, 0.9);
    if (t === 'n') { const h = add(this.geos.knightHead, 0, 0.25, 0); h.rotation.y = color === 'w' ? Math.PI * 0.32 : -Math.PI * 0.68; }
    const felt = new THREE.Mesh(this.geos.felt, this.mats.felt); felt.rotation.x = Math.PI / 2; felt.position.y = 0.001; g.add(felt);
    g.userData = { piece: p, color, type: t };
    return g;
  }

  // ---------- Design ----------
  applyTheme(T) {
    this.theme = T;
    this.scene.background.set(T.bg); this.scene.fog.color.set(T.bg); this.scene.fog.near = T.fog[0]; this.scene.fog.far = T.fog[1];
    this.renderer.toneMappingExposure = T.exposure;
    this.floorMat.color.set(T.floor);
    const setMap = (mat, canvas) => { if (mat.map) mat.map.dispose(); mat.map = texFrom(canvas); mat.needsUpdate = true; };
    // Tisch
    const tb = T.table;
    setMap(this.tableMat, tb.type === 'stone' ? stoneCanvas(1024, 512, tb.base, tb.dark) : woodCanvas(2048, 1024, tb.base, tb.dark, { seed: 3, rings: 140, waviness: 26 }));
    this.tableMat.clearcoat = tb.type === 'stone' ? 0.7 : 0.35; this.tableMat.roughness = tb.type === 'stone' ? 0.3 : 0.45;
    this.tableEdgeMat.color.set(new THREE.Color(tb.dark).multiplyScalar(0.9));
    // Rahmen
    const fr = T.frame, fg = this.frameCanvas.getContext('2d');
    const src = fr.type === 'wood' ? woodCanvas(1024, 1024, fr.base, fr.dark, { seed: 11, rings: 90 }) : fr.type === 'marble' ? marbleCanvas(1024, 1024, fr.base, fr.dark) : flatCanvas(1024, 1024, fr.base);
    fg.drawImage(src, 0, 0); this.frameBase = fg.getImageData(0, 0, 1024, 1024);
    this.frameSideMat.color.set(fr.side);
    this._drawCoords();
    // Felder
    const bd = T.board;
    const c = document.createElement('canvas'); c.width = c.height = 1024; const ctx = c.getContext('2d');
    const mk = (cols, seed) => bd.type === 'wood' ? woodCanvas(256, 256, cols[0], cols[1], { seed, rings: 26, waviness: 8, alpha: 0.28 }) : bd.type === 'marble' ? marbleCanvas(256, 256, cols[0], cols[1], { seed, veins: 10 }) : flatCanvas(256, 256, cols[0], cols[1]);
    const light = mk(bd.light, 21), dark = mk(bd.dark, 22);
    for (let s = 0; s < 64; s++) {
      const f = s & 7, rk = s >> 3, isLight = (f + rk) % 2 === 1;
      ctx.save(); ctx.translate(f * 128 + 64, (7 - rk) * 128 + 64); if ((f + rk) % 3 === 0) ctx.rotate(Math.PI / 2);
      ctx.drawImage(isLight ? light : dark, (s * 37) % 128, (s * 53) % 128, 128, 128, -64, -64, 128, 128); ctx.restore();
    }
    setMap(this.squaresMat, c);
    this.squaresMat.clearcoat = bd.type === 'marble' ? 0.5 : 0.2; this.squaresMat.roughness = bd.type === 'flat' ? 0.6 : 0.42;
    // Figuren
    const pc = T.pieces;
    this.mats.w.color.set(pc.w); this.mats.b.color.set(pc.b);
    this.mats.w.roughness = pc.rough[0]; this.mats.b.roughness = pc.rough[1];
    this.mats.w.metalness = this.mats.b.metalness = pc.metal;
    this.mats.felt.color.set(pc.felt);
    // Licht & Deko
    const L = T.light;
    this.spot.color.set(L.spot); this.spot.intensity = L.spotI;
    this.hemi.color.set(L.hemiSky); this.hemi.groundColor.set(L.hemiGround); this.hemi.intensity = L.hemiI;
    this.rimLight.color.set(L.rim);
    this.shadeMat.color.set(T.shade);
    this.shelf.visible = T.decor.shelf; this.win.visible = T.decor.window;
    this.atmos.apply(T);
    this.temple.setVisible(!!T.decor.temple);
    this.floorMat.visible = !T.decor.temple;
    for (const m of this.lampParts) m.visible = !T.decor.temple;
    this.setHelpStyle(T.helpStyle);
    this.frogObj.setOutfit(T.frogOutfit || 'prof');
    this.fireflies.visible = T.decor.fireflies; this.lanterns.visible = T.decor.lanterns; this.columns.visible = T.decor.columns;
  }

  // ---------- Uhr ----------
  _buildClock() {
    const g = this.clockGroup = new THREE.Group();
    const wood = new THREE.MeshPhysicalMaterial({ color: 0x3a2314, roughness: 0.35, clearcoat: 0.8, envMapIntensity: 0.5 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.1, 1.2), wood); body.position.y = 0.55; body.castShadow = true; g.add(body);
    const c = document.createElement('canvas'); c.width = 1024; c.height = 320; this.clockCanvas = c;
    this.clockTex = texFrom(c);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.875), new THREE.MeshBasicMaterial({ map: this.clockTex }));
    face.position.set(0, 0.6, 0.605); g.add(face);
    this.clockButtons = {};
    const metal = new THREE.MeshStandardMaterial({ color: 0xc9a36a, metalness: 0.9, roughness: 0.25 });
    for (const side of ['L', 'R']) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.35, 24), metal);
      b.position.set(side === 'L' ? -0.85 : 0.85, 1.25, 0); b.castShadow = true; b.userData.clockSide = side;
      g.add(b); this.clockButtons[side] = b;
    }
    const plateL = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.04, 0.5), metal); plateL.position.set(-0.85, 1.1, 0); g.add(plateL);
    const plateR = plateL.clone(); plateR.position.x = 0.85; g.add(plateR);
    g.position.set(6.7, 0, 0.9); g.rotation.y = -0.42;
    this.rig.add(g);
    this._drawClock();
  }
  // Linke Seite = Gegner, rechte Seite = Spieler
  setClock({ w, b, active, enabled, names, pending }) {
    Object.assign(this.clock, { w, b, active, enabled, pending });
    if (names) this.clock.names = names;
    this._drawClock();
    const me = this.orientation, op = me === 'w' ? 'b' : 'w';
    // gedrückter Knopf: der Knopf der Seite, die NICHT läuft, ist unten
    const down = (side) => (enabled && active && active !== side);
    this.clockButtons.L.position.y = down(op) ? 1.12 : 1.25;
    this.clockButtons.R.position.y = down(me) ? 1.12 : 1.25;
    this.clockGroup.visible = !!enabled;
  }
  _drawClock() {
    const c = this.clockCanvas, g = c.getContext('2d');
    g.fillStyle = '#0d0b09'; g.fillRect(0, 0, c.width, c.height);
    const me = this.orientation, op = me === 'w' ? 'b' : 'w';
    const fmt = (ms) => {
      ms = Math.max(0, ms);
      if (ms < 10000) return (ms / 1000).toFixed(1);
      const s = Math.ceil(ms / 1000), m = Math.floor(s / 60);
      return m + ':' + String(s % 60).padStart(2, '0');
    };
    [[op, 0], [me, 512]].forEach(([side, x]) => {
      const run = this.clock.active === side;
      const low = this.clock[side] < 20000;
      g.fillStyle = run ? '#1d1a10' : '#141210'; g.fillRect(x + 14, 14, 484, 292);
      g.strokeStyle = run ? '#f0c060' : '#3a3228'; g.lineWidth = 6; g.strokeRect(x + 14, 14, 484, 292);
      g.fillStyle = low && run ? '#ff5a4a' : run ? '#ffd27a' : '#8b7a60';
      g.font = '700 150px "Courier New", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(fmt(this.clock[side]), x + 256, 145);
      g.font = '600 40px Inter, system-ui, sans-serif'; g.fillStyle = run ? '#f6e3b8' : '#6e6252';
      g.fillText((side === 'w' ? '○ ' : '● ') + (this.clock.names[side] || ''), x + 256, 262);
    });
    if (this.clock.pending) {
      g.fillStyle = 'rgba(240,192,96,0.9)'; g.font = '700 34px Inter, sans-serif'; g.textAlign = 'center';
      g.fillText('▼ UHR DRÜCKEN', this.clock.pending === me ? 768 : 256, 36);
    }
    this.clockTex.needsUpdate = true;
  }
  animateClockPress(color) {
    const side = color === this.orientation ? 'R' : 'L';
    const b = this.clockButtons[side];
    this._tween(160, (k) => { b.scale.y = 1 - 0.35 * Math.sin(k * Math.PI); });
  }

  // ---------- Hilfe-Glocke ----------
  // Zwei Varianten: edle Messing-Tischglocke (Standard) und Tempelglocke im roten Holzgestell (Tempel)
  _buildHelpButton() {
    const g = this.helpGroup = new THREE.Group();
    g.position.set(-6.7, 0, 0.9); g.rotation.y = 0.35;
    const brass = this.brassMat = new THREE.MeshStandardMaterial({ color: 0xd9b26a, metalness: 1, roughness: 0.18 });
    const walnut = new THREE.MeshPhysicalMaterial({ color: 0x3a2214, roughness: 0.35, clearcoat: 0.8 });
    // --- Tischglocke ---
    const desk = this.deskBell = new THREE.Group(); g.add(desk);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.02, 0.24, 48), walnut); base.position.y = 0.12; desk.add(base);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.97, 0.03, 8, 48), brass); rim.rotation.x = Math.PI / 2; rim.position.y = 0.24; desk.add(rim);
    const dome = this.deskDome = new THREE.Mesh(new THREE.SphereGeometry(0.66, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), brass);
    dome.position.y = 0.26; desk.add(dome);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.035, 10, 48), brass); lip.rotation.x = Math.PI / 2; lip.position.y = 0.27; desk.add(lip);
    const plunger = this.deskPlunger = new THREE.Group(); plunger.position.y = 0.92; desk.add(plunger);
    plunger.add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 12), brass));
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), brass); knob.position.y = 0.13; knob.scale.y = 0.7; plunger.add(knob);
    const plate = this.deskPlate = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.42), new THREE.MeshBasicMaterial({ transparent: true }));
    plate.position.set(0, 0.03, 1.32); plate.rotation.x = -Math.PI / 2.3; desk.add(plate);
    // --- Tempelglocke ---
    const tmp = this.templeBell = new THREE.Group(); g.add(tmp);
    const lacq = new THREE.MeshPhysicalMaterial({ color: 0xa8281e, roughness: 0.3, clearcoat: 0.9 });
    const black = new THREE.MeshPhysicalMaterial({ color: 0x120c0a, roughness: 0.3, clearcoat: 0.9 });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 1.1), black); plinth.position.y = 0.08; tmp.add(plinth);
    for (const x of [-0.8, 0.8]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.13, 2.3, 0.13), lacq); post.position.set(x, 1.3, 0); tmp.add(post); }
    const kasagi = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.13, 0.22), black); kasagi.position.y = 2.5; tmp.add(kasagi);
    for (const sx of [-1, 1]) { const tip = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.22), black); tip.position.set(sx * 1.25, 2.55, 0); tip.rotation.z = sx * 0.3; tmp.add(tip); }
    const nuki = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.09, 0.1), lacq); nuki.position.y = 2.22; tmp.add(nuki);
    const bronze = this.bronzeMat = new THREE.MeshStandardMaterial({ color: 0x7d5a32, metalness: 0.85, roughness: 0.42 });
    const bell = this.tBell = new THREE.Group(); bell.position.set(0, 2.15, 0); tmp.add(bell);
    const prof = [[0.001, 0], [0.12, 0], [0.18, -0.08], [0.3, -0.12], [0.36, -0.35], [0.38, -0.8], [0.42, -1.05], [0.45, -1.12], [0.4, -1.12], [0.36, -1.0], [0.33, -0.4], [0.001, -0.3]].map(([x, y]) => new THREE.Vector2(x, y));
    bell.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 40), bronze));
    for (const y of [-0.45, -0.75]) { const band = new THREE.Mesh(new THREE.TorusGeometry(0.385, 0.02, 6, 40), bronze); band.rotation.x = Math.PI / 2; band.position.y = y; bell.add(band); }
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.025, 8, 16), bronze); loop.position.y = 0.04; bell.add(loop);
    const striker = this.tStriker = new THREE.Group(); striker.position.set(0.95, 2.22, 0.55); tmp.add(striker);
    for (const dz of [-0.25, 0.25]) { const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.8), black); cord.position.set(0, -0.4, dz); striker.add(cord); }
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.85, 16), new THREE.MeshStandardMaterial({ color: 0xc8a878, roughness: 0.8 }));
    log.rotation.x = Math.PI / 2; log.position.y = -0.82; striker.add(log);
    striker.rotation.y = -1.1;
    const ema = this.ema = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.7), new THREE.MeshBasicMaterial({ transparent: true }));
    ema.position.set(-0.8, 1.15, 0.12); ema.rotation.y = 0.15; tmp.add(ema);
    tmp.visible = false;
    this.helpCanvas = document.createElement('canvas'); this.helpCanvas.width = 512; this.helpCanvas.height = 160; this.helpTex = texFrom(this.helpCanvas);
    this.emaCanvas = document.createElement('canvas'); this.emaCanvas.width = 340; this.emaCanvas.height = 250; this.emaTex = texFrom(this.emaCanvas);
    plate.material.map = this.helpTex; ema.material.map = this.emaTex;
    g.traverse((o) => { o.userData.help = true; if (o.isMesh) o.castShadow = true; });
    this.rig.add(g);
    this.helpStyle = 'desk';
    this.setHelp({ left: 3, enabled: true });
  }
  setHelpStyle(style) {
    this.helpStyle = style === 'temple' ? 'temple' : 'desk';
    if (this.helpStyle === 'temple') { this.helpGroup.position.set(-6.25, 0, 1.5); this.helpGroup.rotation.y = 0.5; this.helpGroup.scale.setScalar(0.9); }
    else { this.helpGroup.position.set(-6.7, 0, 0.9); this.helpGroup.rotation.y = 0.35; this.helpGroup.scale.setScalar(1); }
    this.deskBell.visible = this.helpStyle === 'desk'; this.templeBell.visible = this.helpStyle === 'temple';
    if (this._helpState) this.setHelp(this._helpState);
  }
  setHelp({ left, enabled, label = 'HILFE' }) {
    this._helpState = { left, enabled, label };
    const n = left === Infinity ? '∞' : '×' + left;
    // Messingschild
    const g = this.helpCanvas.getContext('2d');
    g.clearRect(0, 0, 512, 160);
    const gr = g.createLinearGradient(0, 0, 0, 160); gr.addColorStop(0, '#e8c983'); gr.addColorStop(0.5, '#b8893e'); gr.addColorStop(1, '#8a6428');
    g.fillStyle = gr; g.beginPath(); g.roundRect(8, 8, 496, 144, 22); g.fill();
    g.strokeStyle = 'rgba(60,40,10,.6)'; g.lineWidth = 4; g.beginPath(); g.roundRect(20, 20, 472, 120, 14); g.stroke();
    g.fillStyle = enabled ? '#2a1a06' : 'rgba(42,26,6,.45)'; g.font = '700 58px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(`Hilfe ${n}`, 256, 84);
    this.helpTex.needsUpdate = true;
    // Ema-Holztafel
    const e = this.emaCanvas.getContext('2d'), W = 340, H = 250;
    e.clearRect(0, 0, W, H);
    e.fillStyle = '#d8b27a'; e.beginPath(); e.moveTo(20, 60); e.lineTo(W / 2, 8); e.lineTo(W - 20, 60); e.lineTo(W - 20, H - 12); e.lineTo(20, H - 12); e.closePath(); e.fill();
    e.strokeStyle = '#7a5530'; e.lineWidth = 6; e.stroke();
    e.fillStyle = '#a8281e'; e.beginPath(); e.arc(W / 2, 40, 9, 0, 7); e.fill();
    e.fillStyle = enabled ? '#1a0d08' : 'rgba(26,13,8,.4)'; e.textAlign = 'center'; e.textBaseline = 'middle';
    e.font = '700 86px "Shippori Mincho", "Hiragino Mincho ProN", serif'; e.fillText('助', W / 2, 120);
    e.font = '600 38px "Shippori Mincho", Georgia, serif'; e.fillText(`Hilfe ${n}`, W / 2, 200);
    this.emaTex.needsUpdate = true;
    this.brassMat.color.set(enabled ? 0xd9b26a : 0x6e6254); this.brassMat.roughness = enabled ? 0.18 : 0.6;
    this.bronzeMat.color.set(enabled ? 0x7d5a32 : 0x4a4038);
    this.helpEnabled = enabled;
  }
  setHelpVisible(v) { this.helpGroup.visible = v; }
  animateHelpPress() {
    if (this.helpStyle === 'temple') {
      const s = this.tStriker, b = this.tBell;
      this._tween(1800, (k) => {
        // Klöppel holt aus und schlägt an, Glocke schwingt gedämpft nach
        const hit = 0.14;
        s.rotation.y = k < hit ? -1.1 - Math.sin(k / hit * Math.PI / 2) * 0.35 + (k / hit) * 0.0 : k < hit + 0.06 ? -1.45 + ((k - hit) / 0.06) * 0.95 : -0.5 - Math.min(1, (k - hit - 0.06) / 0.35) * 0.6;
        const kk = Math.max(0, k - hit - 0.06);
        b.rotation.z = Math.sin(kk * 40) * Math.exp(-kk * 4) * 0.12;
        b.rotation.x = Math.sin(kk * 33) * Math.exp(-kk * 4) * 0.05;
      }, () => { s.rotation.y = -1.1; b.rotation.set(0, 0, 0); });
    } else {
      const p = this.deskPlunger, d = this.deskDome;
      this._tween(900, (k) => {
        p.position.y = 0.92 - (k < 0.12 ? Math.sin(k / 0.12 * Math.PI) * 0.12 : 0);
        const w = k > 0.06 ? Math.sin((k - 0.06) * 70) * Math.exp(-(k - 0.06) * 6) * 0.025 : 0;
        d.scale.set(1 + w, 1 - w, 1 + w);
      }, () => d.scale.set(1, 1, 1));
    }
  }

  // ---------- Professor Quak ----------
  _buildFrog() {
    this.frogObj = new Frog();
    const f = this.frog = this.frogObj.group;
    f.position.set(0, 0.15, -7.3);
    f.scale.setScalar(0.7);
    this.rig.add(f);
    this.scene.add(this.frogObj.tongue);
  }

  _buildHuman() {
    const h = this.human = new THREE.Group();
    this.humanMat = new THREE.MeshPhysicalMaterial({ color: 0x3d6fb6, roughness: 0.5, clearcoat: 0.3 });
    const skinM = new THREE.MeshStandardMaterial({ color: 0xe7b994, roughness: 0.6 });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(1.6, 2.2, 8, 24), this.humanMat); torso.position.y = 1.4; torso.scale.z = 0.7; h.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(1.1, 32, 24), skinM); head.position.y = 4.4; h.add(head);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(1.15, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2.1), new THREE.MeshStandardMaterial({ color: 0x2b1d14 })); hair.position.y = 4.5; h.add(hair);
    for (const sx of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshBasicMaterial({ color: 0x111111 })); e.position.set(sx * 0.38, 4.5, 1.0); h.add(e);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 2.2, 8, 16), this.humanMat); arm.position.set(sx * 1.9, 1.6, 1.4); arm.rotation.x = 1.0; h.add(arm);
    }
    h.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    h.position.set(0, 0, -7.6); h.visible = false;
    this.rig.add(h);
  }

  setOpponent(kind, color = 0x3d6fb6) {
    this.frog.visible = kind === 'frog';
    this.human.visible = kind === 'human';
    if (kind === 'human') this.humanMat.color.set(color);
  }

  // ---------- Ausrichtung & Kamera ----------
  setOrientation(color) {
    this.orientation = color;
    this.rig.rotation.y = color === 'w' ? 0 : Math.PI;
    this._drawCoords();
    this._applyAzimuthLimits();
    this.setView(this.view || 'seat', true);
    this._drawClock();
    this._layoutCaptured();
  }
  _applyAzimuthLimits() {
    const c = this.controls; if (!c) return;
    if (this.orientation === 'w') { c.minAzimuthAngle = -1.0; c.maxAzimuthAngle = 1.0; }
    else { c.minAzimuthAngle = Math.PI - 1.0; c.maxAzimuthAngle = -Math.PI + 1.0; }
  }
  setView(view, instant = false) {
    this.view = view;
    const s = this.orientation === 'w' ? 1 : -1;
    const to = view === 'top' ? new THREE.Vector3(0, 14.5, 1.2 * s) : view === 'low' ? new THREE.Vector3(0, 8.5, 12.5 * s) : new THREE.Vector3(0, 13.5, 9.5 * s);
    const tgt = view === 'top' ? new THREE.Vector3(0, 0, 0.3 * s) : view === 'low' ? new THREE.Vector3(0, 1.2, -1.2 * s) : new THREE.Vector3(0, 0.3, -1.0 * s);
    if (instant) { this.camera.position.copy(to); this.controls.target.copy(tgt); this.controls.update(); return; }
    const from = this.camera.position.clone(), ft = this.controls.target.clone();
    this._tween(700, (k) => { const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2; this.camera.position.lerpVectors(from, to, e); this.controls.target.lerpVectors(ft, tgt, e); });
  }

  // ---------- Figuren synchronisieren ----------
  setPosition(board) {
    for (let s = 0; s < 64; s++) {
      const want = board[s], have = this.pieces.get(s);
      if (have && (!want || have.userData.piece !== want)) { this.scene.remove(have); this.pieces.delete(s); }
      if (want && (!this.pieces.has(s))) {
        const g = this.makePiece(want); g.position.set(sqX(s), BOARD_Y, sqZ(s)); this.scene.add(g); this.pieces.set(s, g);
      }
    }
  }
  resetCaptured() { for (const c of ['w', 'b']) { for (const g of this.captured[c]) this.scene.remove(g); this.captured[c] = []; } }
  setCapturedFromBoard(board) {
    // berechnet geschlagene Figuren aus dem Material (für Sprung in Stellungen)
    this.resetCaptured();
    const full = { p: 8, n: 2, b: 2, r: 2, q: 1 };
    for (const col of ['w', 'b']) {
      const cnt = { p: 0, n: 0, b: 0, r: 0, q: 0 };
      for (const p of board) if (p && (p === p.toUpperCase()) === (col === 'w') && cnt[p.toLowerCase()] !== undefined) cnt[p.toLowerCase()]++;
      for (const t of ['q', 'r', 'b', 'n', 'p']) for (let i = cnt[t]; i < full[t]; i++) {
        const g = this.makePiece(col === 'w' ? t.toUpperCase() : t); g.scale.setScalar(0.5); this.scene.add(g); this.captured[col].push(g);
      }
    }
    this._layoutCaptured();
  }
  _layoutCaptured() {
    for (const col of ['w', 'b']) {
      // Geschlagene Figuren liegen in einer Reihe vor dem Spieler, der sie geschlagen hat
      const taker = col === 'w' ? 'b' : 'w';
      const zs = taker === 'w' ? 1 : -1;
      const n = this.captured[col].length, gap = Math.min(0.5, 8.4 / Math.max(1, n));
      this.captured[col].forEach((g, i) => {
        g.scale.setScalar(0.5);
        g.position.set((-4.1 + i * gap) * zs, 0, zs * 5.15);
      });
    }
  }

  // Zug animieren; boardAfter = Brett nach dem Zug
  animateMove(m, boardAfter, ms = 320) {
    return new Promise((resolve) => {
      const g = this.pieces.get(m.from);
      if (!g) { this.setPosition(boardAfter); resolve(); return; }
      let capSq = m.captured ? (m.flags === 'e' ? m.to + (m.color === 'w' ? -8 : 8) : m.to) : null;
      if (capSq !== null) {
        const cg = this.pieces.get(capSq);
        if (cg) {
          this.pieces.delete(capSq);
          const col = cg.userData.color;
          this.captured[col].push(cg);
          const from = cg.position.clone();
          setTimeout(() => {
            this._layoutCaptured();
            const to = cg.position.clone(); cg.position.copy(from);
            this._tween(380, (k) => { cg.position.lerpVectors(from, to, k); cg.position.y = Math.sin(k * Math.PI) * 1.6; cg.scale.setScalar(1 - 0.5 * k); });
          }, ms * 0.7);
        }
      }
      if (m.flags === 'k' || m.flags === 'q') {
        const rf = m.flags === 'k' ? m.to + 1 : m.to - 2, rt = m.flags === 'k' ? m.to - 1 : m.to + 1;
        const rg = this.pieces.get(rf);
        if (rg) {
          this.pieces.delete(rf); const a = rg.position.clone(), b = new THREE.Vector3(sqX(rt), BOARD_Y, sqZ(rt));
          this._tween(ms, (k) => { rg.position.lerpVectors(a, b, k); rg.position.y = BOARD_Y + Math.sin(k * Math.PI) * 0.6; }, () => this.pieces.set(rt, rg));
        }
      }
      this.pieces.delete(m.from);
      const from = g.position.clone(), to = new THREE.Vector3(sqX(m.to), BOARD_Y, sqZ(m.to));
      const dist = from.distanceTo(to), lift = g.userData.type === 'n' ? 0.9 : Math.min(0.5, 0.15 + dist * 0.06);
      this._tween(ms, (k) => {
        const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
        g.position.lerpVectors(from, to, e); g.position.y = BOARD_Y + Math.sin(e * Math.PI) * lift;
      }, () => {
        this.pieces.set(m.to, g);
        this.cb.onSound && this.cb.onSound(m.captured ? 'capture' : 'move');
        this.setPosition(boardAfter);
        resolve();
      });
    });
  }

  // ---------- Markierungen ----------
  _refreshOverlays() {
    const L = this.layers;
    for (let s = 0; s < 64; s++) {
      const o = this.overlays[s]; let col = null, op = 0;
      if (L.last.includes(s)) { col = 0xf4d35e; op = 0.38; }
      if (L.marks.has(s)) { const m = L.marks.get(s); col = m.color; op = m.opacity ?? 0.5; }
      if (L.hover === s) { col = 0xfff3c4; op = 0.35; }
      if (L.sel === s) { col = 0x6cc36b; op = 0.55; }
      if (L.check === s) { col = 0xff2a1a; op = 0.6; }
      o.material.opacity = op; if (col !== null) o.material.color.set(col);
    }
  }
  setLastMove(from, to) { this.layers.last = from === undefined || from === null ? [] : [from, to]; this._refreshOverlays(); }
  setCheck(sq) { this.layers.check = sq; this._refreshOverlays(); }
  setSelected(sq) {
    if (this.lifted && this.lifted !== this.pieces.get(sq) && !this.drag) this.lifted.position.y = BOARD_Y;
    this.lifted = null;
    this.layers.sel = sq; this._refreshOverlays();
    const g = sq !== null && sq !== undefined ? this.pieces.get(sq) : null;
    if (g) { this.lifted = g; g.position.y = BOARD_Y + 0.18; }
  }
  setMarks(list = []) { this.layers.marks = new Map(list.map((m) => [m.sq, m])); this._refreshOverlays(); }
  showTargets(targets = [], board = null) {
    this.dots.forEach(({ d, ring }) => { d.visible = false; ring.visible = false; });
    targets.forEach((t, i) => {
      if (i >= this.dots.length) return;
      const occupied = board && board[t];
      const m = occupied ? this.dots[i].ring : this.dots[i].d;
      m.position.set(sqX(t), BOARD_Y + 0.004, sqZ(t)); m.visible = true;
    });
  }

  setArrows(list = []) {
    while (this.arrowsGroup.children.length) { const c = this.arrowsGroup.children[0]; this.arrowsGroup.remove(c); if (c.geometry) c.geometry.dispose(); }
    for (const a of list) {
      const x1 = sqX(a.from), z1 = sqZ(a.from), x2 = sqX(a.to), z2 = sqZ(a.to);
      const len = Math.hypot(x2 - x1, z2 - z1); if (len < 0.01) continue;
      const w = (a.width || 0.16), hw = w * 2.6, hl = 0.42, start = 0.25, L = len - 0.15;
      const s = new THREE.Shape();
      s.moveTo(start, -w / 2); s.lineTo(L - hl, -w / 2); s.lineTo(L - hl, -hw / 2); s.lineTo(L, 0); s.lineTo(L - hl, hw / 2); s.lineTo(L - hl, w / 2); s.lineTo(start, w / 2); s.closePath();
      const geo = new THREE.ShapeGeometry(s);
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: a.color || 0x2f9e44, transparent: true, opacity: a.opacity ?? 0.82, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
      mesh.rotation.x = -Math.PI / 2;
      const holder = new THREE.Group(); holder.add(mesh);
      holder.position.set(x1, BOARD_Y + 0.05, z1);
      holder.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
      mesh.renderOrder = 10;
      this.arrowsGroup.add(holder);
      holder.geometry = geo; // für dispose
    }
  }

  // ---------- Interaktion ----------
  _ndc(e) {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
  }
  _squareAt(e) {
    this._ndc(e);
    const p = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.boardPlane, p)) return null;
    const f = Math.floor(p.x + 4), rk = Math.floor(4 - p.z);
    if (f < 0 || f > 7 || rk < 0 || rk > 7) return null;
    return rk * 8 + f;
  }
  _pieceHitSquare(e) {
    this._ndc(e);
    const objs = [...this.pieces.values()];
    const hits = this.raycaster.intersectObjects(objs, true);
    if (!hits.length) return null;
    let o = hits[0].object; while (o.parent && !o.userData.piece) o = o.parent;
    for (const [sq, g] of this.pieces) if (g === o) return sq;
    return null;
  }
  _onDown(e) {
    if (e.button !== 0) return;
    this._ndc(e);
    const targets = [];
    if (this.clockGroup.visible) targets.push(...this.clockGroup.children);
    if (this.helpGroup.visible) targets.push(this.helpGroup);
    const hits = this.raycaster.intersectObjects(targets, true).filter((h) => { let o = h.object; while (o) { if (!o.visible) return false; o = o.parent; } return true; });
    if (hits.length) {
      const o = hits[0].object;
      if (o.userData.help) { this.cb.onHelp && this.cb.onHelp(); return; }
      const side = o.userData.clockSide || 'R';
      const color = side === 'R' ? this.orientation : (this.orientation === 'w' ? 'b' : 'w');
      this.cb.onClock && this.cb.onClock(color); return;
    }
    if (this.temple.root.visible) {
      const dh = this.raycaster.intersectObjects(this.temple.clickables, true);
      if (dh.length) {
        const name = dh[0].object.userData.decor;
        const boardHit = this._squareAt(e);
        // Deko nur, wenn nicht gerade aufs Brett gezielt wird
        if (name && (boardHit === null || dh[0].distance < this.camera.position.distanceTo(new THREE.Vector3(0, BOARD_Y, 0)) - 6)) { this.temple.poke(name); return; }
      }
    }
    const sq = this._pieceHitSquare(e) ?? this._squareAt(e);
    if (sq === null) return;
    const canPick = this.cb.canPick ? this.cb.canPick(sq) : false;
    if (canPick) {
      this.controls.enabled = false;
      this.drag = { sq, startX: e.clientX, startY: e.clientY, moving: false, group: this.pieces.get(sq) };
    }
    this.cb.onSquareDown && this.cb.onSquareDown(sq, canPick);
  }
  _onMove(e) {
    if (this.drag) {
      if (!this.drag.moving && Math.hypot(e.clientX - this.drag.startX, e.clientY - this.drag.startY) > 6) this.drag.moving = true;
      if (this.drag.moving && this.drag.group) {
        this._ndc(e);
        const p = new THREE.Vector3();
        const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(BOARD_Y + 0.35));
        if (this.raycaster.ray.intersectPlane(pl, p)) { this.drag.group.position.set(p.x, BOARD_Y + 0.35, p.z + 0.15); }
        const sq = this._squareAt(e); if (sq !== this.layers.hover) { this.layers.hover = sq; this._refreshOverlays(); }
      }
      return;
    }
    if (e.target !== this.renderer.domElement) return;
    { this._ndc(e); const pw = new THREE.Vector3(); if (this.raycaster.ray.intersectPlane(this.boardPlane, pw)) this.frogObj.setPointer(pw); }
    if (this.layers.sel !== null && this.layers.sel !== undefined) { const hs = this._squareAt(e); if (hs !== this.layers.hover) { this.layers.hover = hs; this._refreshOverlays(); } }
    else if (this.layers.hover !== null) { this.layers.hover = null; this._refreshOverlays(); }
    // Hover-Cursor
    this._ndc(e);
    const hv = [];
    if (this.clockGroup.visible) hv.push(this.clockButtons.L, this.clockButtons.R);
    if (this.helpGroup.visible) hv.push(this.helpGroup);
    const hits = this.raycaster.intersectObjects(hv, true).filter((h) => { let o = h.object; while (o) { if (!o.visible) return false; o = o.parent; } return true; });
    let pointer = hits.length > 0 || (this.temple.root.visible && this.raycaster.intersectObjects(this.temple.clickables, true).length > 0 && this._squareAt(e) === null);
    if (!pointer) { const sq = this._pieceHitSquare(e); pointer = sq !== null && this.cb.canPick && this.cb.canPick(sq); }
    this.renderer.domElement.style.cursor = pointer ? 'pointer' : 'default';
  }
  _onUp(e) {
    const d = this.drag; if (!d) return;
    this.drag = null; this.controls.enabled = true;
    this.layers.hover = null; this._refreshOverlays();
    if (d.moving) {
      const to = this._squareAt(e);
      if (d.group) d.group.position.set(sqX(d.sq), this.layers.sel === d.sq ? BOARD_Y + 0.18 : BOARD_Y, sqZ(d.sq));
      if (to !== null && to !== d.sq) this.cb.onDrop && this.cb.onDrop(d.sq, to);
      else this.cb.onDragCancel && this.cb.onDragCancel(d.sq);
    }
  }

  // Bildschirmposition des Frosch-Kopfes für Sprechblasen
  frogScreenPos() {
    const v = new THREE.Vector3();
    const target = this.frog.visible ? this.frogObj.head : this.human;
    target.getWorldPosition(v); v.y += this.frog.visible ? 2.4 : 6;
    v.project(this.camera);
    const r = this.renderer.domElement.getBoundingClientRect();
    return { x: (v.x + 1) / 2 * r.width, y: (1 - v.y) / 2 * r.height, visible: v.z < 1 };
  }
  boardScreenRect() {
    const r = this.renderer.domElement.getBoundingClientRect();
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, z] of [[-4.65, -4.65], [4.65, -4.65], [-4.65, 4.65], [4.65, 4.65]]) {
      const v = new THREE.Vector3(x, BOARD_Y, z).project(this.camera);
      const sx = (v.x + 1) / 2 * r.width + r.left, sy = (1 - v.y) / 2 * r.height + r.top;
      x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
    }
    return { x0, y0, x1, y1, W: r.width, H: r.height, left: r.left, top: r.top };
  }
  frogTalk(ms = 1800) { this.frogObj.talk(ms); }
  frogMood(mood) { this.frogObj.mood(mood); }
  frogThink(on) { this.frogObj.think(on); }
  frogLook(sq) { this.frogObj.lookAtSquare(sq === null || sq === undefined ? null : new THREE.Vector3(sqX(sq), BOARD_Y, sqZ(sq))); }
  frogReach(from, to) {
    if (!this.frog.visible) return Promise.resolve();
    return this.frogObj.reach(new THREE.Vector3(sqX(from), BOARD_Y, sqZ(from)), new THREE.Vector3(sqX(to), BOARD_Y, sqZ(to)));
  }
  frogPressClock(color) {
    if (!this.frog.visible || !this.clockGroup.visible) return Promise.resolve();
    const side = color === this.orientation ? 'R' : 'L';
    const p = new THREE.Vector3(); this.clockButtons[side].getWorldPosition(p); p.y += 0.2;
    return this.frogObj.tongueTo(p);
  }

  // ---------- Animation ----------
  _tween(ms, fn, done) { this.tweens.push({ t0: performance.now(), ms, fn, done }); }
  _tick() {
    const now = performance.now(), t = (now - this.t0) / 1000;
    this.tweens = this.tweens.filter((tw) => {
      const k = Math.min(1, (now - tw.t0) / tw.ms); tw.fn(k);
      if (k >= 1) { tw.done && tw.done(); return false; }
      return true;
    });
    if (this.fireflies && this.fireflies.visible) for (const f of this.fireflies.children) { const u = f.userData; f.position.set(u.base.x + Math.sin(t * u.sp + u.ph) * 0.8, u.base.y + Math.sin(t * u.sp * 1.3 + u.ph) * 0.5, u.base.z + Math.cos(t * u.sp + u.ph) * 0.6); f.material.opacity = 0.35 + 0.65 * Math.max(0, Math.sin(t * 2 * u.sp + u.ph)); }
    if (this.frog.visible) this.frogObj.update(t, this.camera);
    const dt = Math.min(0.05, t - (this._lastT || t)); this._lastT = t;
    this.atmos.update(t, dt);
    this.temple.update(t, dt);
    this.controls.update();
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera);
    if (this.cb.onFrame) this.cb.onFrame();
  }
}
