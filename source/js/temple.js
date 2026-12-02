// Japanischer Tempel: Shoji-Wände, Lacksäulen, Laternen, Tatami, Kirschblüten
import * as THREE from 'three';
import { JapanDecor } from './japan.js';

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// Shoji: warm hinterleuchtetes Papier mit Holzgitter
function shojiTex() {
  return canvasTex(1024, 512, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h * 0.55, 30, w / 2, h * 0.55, w * 0.7);
    gr.addColorStop(0, '#fff1d2'); gr.addColorStop(0.55, '#f0d6a4'); gr.addColorStop(1, '#b88d55');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.globalAlpha = 0.05; for (let i = 0; i < 6000; i++) { g.fillStyle = Math.random() > 0.5 ? '#7a5a30' : '#ffffff'; g.fillRect(Math.random() * w, Math.random() * h, 2, 1); }
    g.globalAlpha = 1; g.fillStyle = '#2a1a10';
    const panels = 8, pw = w / panels;
    for (let p = 0; p <= panels; p++) g.fillRect(p * pw - 7, 0, 14, h);
    for (let p = 0; p < panels; p++) {
      for (let k = 1; k < 3; k++) g.fillRect(p * pw + (pw * k) / 3 - 2, 0, 4, h);
      for (let k = 1; k < 6; k++) g.fillRect(p * pw, (h * k) / 6 - 2, pw, 4);
    }
    g.fillRect(0, 0, w, 16); g.fillRect(0, h - 22, w, 22);
    // Silhouette eines Kirschzweigs hinter dem Papier
    g.strokeStyle = 'rgba(60,35,20,0.35)'; g.lineCap = 'round';
    const branch = (x, y, a, len, wd) => { if (len < 8) return; const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len; g.lineWidth = wd; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
      if (len < 30) { g.fillStyle = 'rgba(200,90,110,0.28)'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(x2 + (Math.random() - 0.5) * 14, y2 + (Math.random() - 0.5) * 14, 4 + Math.random() * 4, 0, 7); g.fill(); } }
      branch(x2, y2, a - 0.35 - Math.random() * 0.2, len * 0.72, wd * 0.7); branch(x2, y2, a + 0.3 + Math.random() * 0.25, len * 0.66, wd * 0.7); };
    branch(w * 0.06, h * 0.15, 0.25, 120, 9); branch(w * 0.95, h * 0.1, Math.PI - 0.35, 100, 8);
  });
}
function tatamiTex() {
  const t = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#a99a62'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(${90 + Math.random() * 40},${85 + Math.random() * 30},40,0.25)`; g.fillRect(0, y, w, 1.5); }
    g.fillStyle = '#2b2a22'; g.fillRect(0, 0, 18, h); g.fillRect(w - 18, 0, 18, h);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6); return t;
}
function lanternTex(kanji) {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#c23a2b'; g.fillRect(0, 0, w, h);
    g.globalAlpha = 0.18; g.fillStyle = '#000'; for (let y = 0; y < h; y += 18) g.fillRect(0, y, w, 3); g.globalAlpha = 1;
    g.fillStyle = '#1a0d08'; g.font = '700 150px "Shippori Mincho", "Hiragino Mincho ProN", "Yu Mincho", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(kanji, w * 0.25, h / 2 + 6); g.fillText(kanji, w * 0.75, h / 2 + 6);
  });
}
function soft() {
  return canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
}

export class TempleDecor {
  constructor(scene) {
    const root = this.root = new THREE.Group(); scene.add(root); root.visible = false;
    const lacquer = new THREE.MeshPhysicalMaterial({ color: 0xa8281e, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.2 });
    const black = new THREE.MeshPhysicalMaterial({ color: 0x120c0a, roughness: 0.3, clearcoat: 0.9 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x3a2416, roughness: 0.8 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xc9a45c, metalness: 0.9, roughness: 0.3 });
    // Shoji-Wand hinten (leuchtet von selbst)
    const shoji = new THREE.Mesh(new THREE.PlaneGeometry(64, 28), new THREE.MeshBasicMaterial({ map: shojiTex(), fog: true }));
    shoji.position.set(0, 4, -24); root.add(shoji);
    // seitliche Shoji, schräg
    for (const sx of [-1, 1]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(30, 28), new THREE.MeshBasicMaterial({ map: shojiTex(), color: 0x9a8060 })); s.position.set(sx * 27, 4, -10); s.rotation.y = -sx * 1.1; root.add(s); }
    // Tatami-Boden
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshStandardMaterial({ map: tatamiTex(), roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -7.45; floor.receiveShadow = true; root.add(floor);
    // Rote Lacksäulen + Querbalken
    for (const x of [-14, 14]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.8, 34, 32), lacquer); c.position.set(x, 9, -13); root.add(c);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.1, 0.8, 32), black); base.position.set(x, -7.1, -13); root.add(base);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.07, 8, 32), gold); ring.rotation.x = Math.PI / 2; ring.position.set(x, 13, -13); root.add(ring);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(34, 1.0, 1.0), black); beam.position.set(0, 17.5, -13); root.add(beam);
    const beam2 = new THREE.Mesh(new THREE.BoxGeometry(31, 0.6, 0.8), lacquer); beam2.position.set(0, 16.2, -13); root.add(beam2);
    // Papierlaternen (Chōchin)
    this.lanterns = [];
    const lt = lanternTex('灯'), dot = soft();
    for (const [x, y, z] of [[-8.6, 5.4, -7.6], [8.6, 5.4, -7.6]]) {
      const g = new THREE.Group(); g.position.set(x, y, z); root.add(g);
      const body = new THREE.Mesh(new THREE.SphereGeometry(1.1, 32, 24), new THREE.MeshStandardMaterial({ map: lt, emissive: 0xff7a3d, emissiveMap: lt, emissiveIntensity: 0.9, roughness: 0.9 }));
      body.scale.set(1, 1.35, 1); g.add(body);
      for (const yy of [-1.42, 1.42]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.28, 24), black); cap.position.y = yy; g.add(cap); }
      for (let k = -3; k <= 3; k++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1.1 * Math.sqrt(1 - (k / 4) ** 2), 0.018, 6, 40), black); r.rotation.x = Math.PI / 2; r.position.y = k * 0.37; g.add(r); }
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 9), black); cord.position.y = 6; g.add(cord);
      const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 0.7, 8), new THREE.MeshStandardMaterial({ color: 0xc9a45c })); tassel.position.y = -1.95; g.add(tassel);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: 0xff8a40, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })); halo.scale.set(5.5, 6.5, 1); g.add(halo);
      const light = new THREE.PointLight(0xff8a40, 6, 18, 2); g.add(light);
      this.lanterns.push({ g, light, ph: Math.random() * 6 });
    }
    // Große weiße Papierlaterne als Hauptlicht über dem Brett
    const main = this.mainLantern = new THREE.Group(); main.position.set(0, 16.2, 2); root.add(main);
    const paper = new THREE.Mesh(new THREE.SphereGeometry(1.5, 32, 24), new THREE.MeshStandardMaterial({ color: 0xfff3dc, emissive: 0xffd9a0, emissiveIntensity: 1.1, roughness: 0.9 }));
    paper.scale.set(1, 1.15, 1); main.add(paper);
    for (let k = -3; k <= 3; k++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1.5 * Math.sqrt(1 - (k / 4) ** 2), 0.02, 6, 48), wood); r.rotation.x = Math.PI / 2; r.position.y = k * 0.42; main.add(r); }
    for (const yy of [-1.65, 1.65]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.22, 24), black); cap.position.y = yy; main.add(cap); }
    // Kirschblüten (InstancedMesh)
    const petal = new THREE.Shape(); petal.moveTo(0, -0.08); petal.quadraticCurveTo(0.09, -0.02, 0.05, 0.07); petal.lineTo(0, 0.05); petal.lineTo(-0.05, 0.07); petal.quadraticCurveTo(-0.09, -0.02, 0, -0.08);
    const N = this.N = 140;
    this.petals = new THREE.InstancedMesh(new THREE.ShapeGeometry(petal), new THREE.MeshStandardMaterial({ color: 0xffc3d3, emissive: 0x552030, emissiveIntensity: 0.3, side: THREE.DoubleSide, roughness: 0.8 }), N);
    this.petalData = [];
    for (let i = 0; i < N; i++) this.petalData.push(this._newPetal(true));
    root.add(this.petals);
    this.dummy = new THREE.Object3D();
    this.japan = new JapanDecor(root, (n) => this.onPoke && this.onPoke(n));
    this.clickables = this.japan.clickables;
    this.lanterns.forEach((l, i) => { l.g.traverse((o) => { o.userData.decor = 'lantern'; }); l.g.userData.idx = i; this.clickables.push(l.g); });
  }
  poke(name) {
    if (name === 'lantern') this.lanternPoke = performance.now();
    this.japan.poke(name);
  }
  sakuraStorm() { this.storm = performance.now(); }
  setDarumaEyes(n) { this.japan.setDarumaEyes(n); }
  _newPetal(anyY) {
    return { x: Math.random() * 30 - 15, y: anyY ? Math.random() * 16 : 15 + Math.random() * 3, z: -12 + Math.random() * 16, vy: 0.35 + Math.random() * 0.4, ph: Math.random() * 6.28, rs: 0.6 + Math.random() * 1.4, s: 0.9 + Math.random() * 1.2 };
  }
  setVisible(v) { this.root.visible = v; }
  update(t, dt) {
    if (!this.root.visible) return;
    const lk = this.lanternPoke ? (performance.now() - this.lanternPoke) / 1000 : 99;
    for (const l of this.lanterns) { l.g.rotation.z = Math.sin(t * 0.6 + l.ph) * 0.03 + (lk < 4 ? Math.sin(lk * 3.2 + l.ph) * 0.22 * Math.exp(-lk * 0.8) : 0); l.light.intensity = 6 + Math.sin(t * 9 + l.ph) * 0.4 + Math.sin(t * 3.7) * 0.3; }
    this.mainLantern.rotation.z = Math.sin(t * 0.45) * 0.02; this.mainLantern.position.x = Math.sin(t * 0.45) * 0.07;
    const sk = this.storm ? (performance.now() - this.storm) / 1000 : 99;
    const boost = sk < 6 ? 1 + 5 * Math.sin(Math.min(1, sk / 6) * Math.PI) : 1;
    for (let i = 0; i < this.N; i++) {
      const p = this.petalData[i];
      p.y -= p.vy * dt * boost; p.x += (Math.sin(t * 0.8 + p.ph) * 0.006 + 0.004) * boost * (boost > 1 ? 4 : 1);
      if (p.x > 16) p.x = -16;
      if (p.y < -0.2) Object.assign(p, this._newPetal(false));
      this.dummy.position.set(p.x + Math.sin(t * 1.3 + p.ph) * 0.4, p.y, p.z + Math.cos(t * 1.1 + p.ph) * 0.3);
      this.dummy.rotation.set(t * p.rs + p.ph, t * p.rs * 0.7, Math.sin(t + p.ph));
      this.dummy.scale.setScalar(p.s);
      this.dummy.updateMatrix(); this.petals.setMatrixAt(i, this.dummy.matrix);
    }
    this.petals.instanceMatrix.needsUpdate = true;
    this.japan.update(t);
  }
}
