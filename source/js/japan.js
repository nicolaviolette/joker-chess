// Japanische Deko mit Easter Eggs: Byōbu mit Fuji, Maneki-neko, Daruma, Bonsai, Origami-Kraniche, Fächer, Fūrin
import * as THREE from 'three';

const P = (o) => new THREE.MeshPhysicalMaterial(o);
const Std = (o) => new THREE.MeshStandardMaterial(o);
function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

// Goldener Paravent mit Fuji, roter Sonne, Wellen und Kranichen
function byobuTex() {
  return tex(2048, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#b58a35'); gr.addColorStop(1, '#7a5516'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.globalAlpha = 0.12; g.strokeStyle = '#7a5a18'; for (let x = 0; x < w; x += 64) for (let y = 0; y < h; y += 64) g.strokeRect(x + (y / 64 % 2) * 32, y, 64, 64); g.globalAlpha = 1;
    // goldene Wolkenbänder
    g.fillStyle = 'rgba(240,205,120,0.45)';
    for (const [x, y, l] of [[150, 90, 420], [1300, 70, 520], [700, 150, 360], [1650, 180, 300]]) { g.beginPath(); g.ellipse(x + l / 2, y, l / 2, 26, 0, 0, 7); g.fill(); }
    // Fuji
    g.fillStyle = '#4b5d7a'; g.beginPath(); g.moveTo(560, 470); g.lineTo(940, 150); g.quadraticCurveTo(1010, 120, 1080, 150); g.lineTo(1480, 470); g.closePath(); g.fill();
    g.fillStyle = '#f5f1e6'; g.beginPath(); g.moveTo(870, 210); g.lineTo(940, 150); g.quadraticCurveTo(1010, 120, 1080, 150); g.lineTo(1150, 210);
    for (let x = 1150; x >= 870; x -= 35) g.lineTo(x, 210 + ((x / 35) % 2 ? 34 : 8)); g.closePath(); g.fill();
    // rote Sonne
    g.fillStyle = '#c0392b'; g.beginPath(); g.arc(1560, 140, 70, 0, 7); g.fill();
    // Wellen (Hokusai-Anklang)
    for (let i = 0; i < 9; i++) {
      const x0 = i * 240 - 60, y0 = 430;
      g.fillStyle = '#1f3c6e'; g.beginPath(); g.moveTo(x0, h); g.quadraticCurveTo(x0 + 60, y0 - 40, x0 + 150, y0 - 20); g.quadraticCurveTo(x0 + 120, y0 + 10, x0 + 160, y0 + 30); g.quadraticCurveTo(x0 + 220, y0 + 50, x0 + 260, h); g.fill();
      g.strokeStyle = '#f5f1e6'; g.lineWidth = 5; g.beginPath(); g.moveTo(x0 + 70, y0 - 12); g.quadraticCurveTo(x0 + 110, y0 - 40, x0 + 150, y0 - 20); g.stroke();
      g.fillStyle = '#f5f1e6'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x0 + 120 + k * 8, y0 - 28 + k * 4, 5, 0, 7); g.fill(); }
    }
    // fliegende Kraniche
    g.strokeStyle = '#2a1a10'; g.lineWidth = 4; g.lineJoin = 'round';
    for (const [x, y, s] of [[300, 230, 1], [370, 205, 0.8], [430, 240, 0.7], [1820, 290, 0.9]]) { g.beginPath(); g.moveTo(x - 34 * s, y); g.quadraticCurveTo(x - 18 * s, y - 16 * s, x, y); g.quadraticCurveTo(x + 18 * s, y - 16 * s, x + 34 * s, y); g.stroke(); }
  });
}
function fanTex() {
  return tex(512, 256, (g, w, h) => {
    g.fillStyle = '#f6efe0'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c0392b'; g.beginPath(); g.arc(w / 2, h * 0.55, 46, 0, 7); g.fill();
    g.strokeStyle = '#1f3c6e'; g.lineWidth = 6; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(w / 2, h + 40, 120 + i * 30, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
  });
}

// Origami-Kranich aus flachen Dreiecken
function craneGeo() {
  const v = [
    // Körper (zwei Rauten)
    0, 0, -0.35, 0.18, 0.12, 0, 0, 0, 0.35, 0, 0, -0.35, -0.18, 0.12, 0, 0, 0, 0.35,
    // Flügel
    0, 0.12, -0.12, 0.75, 0.42, -0.05, 0, 0.12, 0.15, 0, 0.12, -0.12, -0.75, 0.42, -0.05, 0, 0.12, 0.15,
    // Hals + Kopf
    0, 0.05, 0.3, 0.03, 0.55, 0.55, -0.03, 0.55, 0.55, 0.03, 0.55, 0.55, 0, 0.5, 0.72, -0.03, 0.55, 0.55,
    // Schwanz
    0, 0.05, -0.3, 0.03, 0.5, -0.62, -0.03, 0.5, -0.62,
  ];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
}

export class JapanDecor {
  constructor(root, onPoke) {
    this.onPoke = onPoke; this.clickables = []; this.anim = {};
    const lacq = P({ color: 0x120c0a, roughness: 0.3, clearcoat: 0.9 });
    const tag = (obj, name) => { obj.traverse((o) => { o.userData.decor = name; if (o.isMesh) o.castShadow = true; }); this.clickables.push(obj); return obj; };

    // --- Byōbu (Paravent) hinter dem Frosch ---
    const byobu = this.byobu = new THREE.Group(); byobu.position.set(0, -7.45, -10.6); root.add(byobu);
    const bt = byobuTex(); const panels = 6, pw = 3.5, ph = 11.2;
    for (let i = 0; i < panels; i++) {
      const t = bt.clone(); t.needsUpdate = true; t.repeat.set(1 / panels, 1); t.offset.set(i / panels, 0);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), Std({ map: t, roughness: 0.55, metalness: 0.45, emissive: 0x2a1c06, emissiveIntensity: 0.08 }));
      const a = (i % 2 ? -1 : 1) * 0.28;
      m.position.set((i - (panels - 1) / 2) * pw * 0.96, ph / 2, (i % 2) * 0.9); m.rotation.y = a; byobu.add(m);
      const frameTop = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.14, 0.12), lacq); frameTop.position.set(m.position.x, ph, m.position.z); frameTop.rotation.y = a; byobu.add(frameTop);
    }
    tag(byobu, 'byobu');

    // --- Maneki-neko (Winkekatze) ---
    const neko = this.neko = new THREE.Group(); neko.position.set(8.4, 0, -2.6); neko.rotation.y = -0.6; root.add(neko);
    const white = P({ color: 0xfbf8f2, roughness: 0.35, clearcoat: 0.6 });
    const red = Std({ color: 0xc0392b, roughness: 0.5 });
    const goldM = Std({ color: 0xe0b84a, metalness: 0.9, roughness: 0.25 });
    const blackM = Std({ color: 0x1a1a1a });
    const pinkM = Std({ color: 0xf2a0b0 });
    const add = (p, geo, mat, [x, y, z], [sx, sy, sz] = [1, 1, 1]) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); p.add(m); return m; };
    add(neko, new THREE.SphereGeometry(0.55, 32, 24), white, [0, 0.55, 0], [1, 1.05, 0.9]);
    add(neko, new THREE.SphereGeometry(0.5, 32, 24), white, [0, 1.35, 0.05], [1.1, 0.95, 1]);
    for (const sx of [-1, 1]) {
      const ear = add(neko, new THREE.ConeGeometry(0.17, 0.3, 16), white, [sx * 0.33, 1.78, 0], [1, 1, 0.6]); ear.rotation.z = -sx * 0.3;
      const inner = add(neko, new THREE.ConeGeometry(0.1, 0.18, 12), pinkM, [sx * 0.33, 1.76, 0.06], [1, 1, 0.3]); inner.rotation.z = -sx * 0.3;
      const eye = add(neko, new THREE.TorusGeometry(0.08, 0.018, 6, 16, Math.PI), blackM, [sx * 0.2, 1.42, 0.5]); eye.rotation.z = 0;
      for (const dy of [-0.03, 0.03]) { const w = add(neko, new THREE.BoxGeometry(0.35, 0.008, 0.008), blackM, [sx * 0.42, 1.25 + dy, 0.4]); w.rotation.z = sx * dy * 4; }
    }
    add(neko, new THREE.SphereGeometry(0.045, 10, 8), pinkM, [0, 1.3, 0.53]);
    const collar = add(neko, new THREE.TorusGeometry(0.42, 0.05, 8, 32), red, [0, 0.98, 0.04]); collar.rotation.x = Math.PI / 2 + 0.15;
    add(neko, new THREE.SphereGeometry(0.09, 16, 12), goldM, [0, 0.9, 0.47]);
    const koban = add(neko, new THREE.SphereGeometry(0.22, 24, 12), goldM, [0.22, 0.6, 0.45], [0.75, 1, 0.15]); koban.rotation.z = -0.2;
    this.nekoArm = new THREE.Group(); this.nekoArm.position.set(-0.42, 1.05, 0.15); neko.add(this.nekoArm);
    add(this.nekoArm, new THREE.CapsuleGeometry(0.11, 0.45, 6, 12), white, [0, 0.3, 0]);
    add(this.nekoArm, new THREE.SphereGeometry(0.06, 8, 6), pinkM, [0, 0.62, 0.08]);
    tag(neko, 'neko');

    // --- Daruma ---
    const daruma = this.daruma = new THREE.Group(); daruma.position.set(-8.4, 0, -2.4); daruma.rotation.y = 0.6; root.add(daruma);
    const dBody = new THREE.Group(); daruma.add(dBody); this.dBody = dBody;
    add(dBody, new THREE.SphereGeometry(0.6, 32, 24), P({ color: 0xc0281f, roughness: 0.3, clearcoat: 0.8 }), [0, 0.68, 0], [1, 1.15, 0.95]);
    add(dBody, new THREE.SphereGeometry(0.4, 32, 24), Std({ color: 0xf3e3c8, roughness: 0.6 }), [0, 0.88, 0.32], [1, 0.85, 0.5]);
    this.dEyes = [];
    for (const sx of [-1, 1]) {
      add(dBody, new THREE.SphereGeometry(0.11, 16, 12), Std({ color: 0xffffff }), [sx * 0.15, 0.95, 0.5], [1, 1, 0.4]);
      this.dEyes.push(add(dBody, new THREE.SphereGeometry(0.06, 12, 10), blackM, [sx * 0.15, 0.95, 0.55], [1, 1, 0.4]));
      const brow = add(dBody, new THREE.TorusGeometry(0.11, 0.02, 6, 16, Math.PI), blackM, [sx * 0.15, 1.04, 0.5]); brow.rotation.z = 0;
    }
    const beard = add(dBody, new THREE.TorusGeometry(0.2, 0.025, 6, 20, Math.PI), blackM, [0, 0.78, 0.53]); beard.rotation.z = Math.PI;
    add(dBody, new THREE.TorusGeometry(0.42, 0.02, 6, 40), goldM, [0, 0.45, 0.05]).rotation.x = Math.PI / 2;
    this.setDarumaEyes(1);
    tag(daruma, 'daruma');

    // --- Bonsai ---
    const bonsai = this.bonsai = new THREE.Group(); bonsai.position.set(-6.0, 0, -5.55); root.add(bonsai);
    add(bonsai, new THREE.BoxGeometry(1.0, 0.3, 0.6), P({ color: 0x2c4f6e, roughness: 0.25, clearcoat: 0.8 }), [0, 0.15, 0]);
    add(bonsai, new THREE.BoxGeometry(0.92, 0.04, 0.52), Std({ color: 0x4a3a28 }), [0, 0.31, 0]);
    const bark = Std({ color: 0x5a3b26, roughness: 0.9 });
    let px = 0, py = 0.3;
    for (const [dx, dy, r] of [[0.1, 0.35, 0.08], [-0.15, 0.3, 0.07], [0.2, 0.3, 0.06], [-0.05, 0.25, 0.05]]) {
      const a = new THREE.Vector3(px, py, 0), b = new THREE.Vector3(px + dx, py + dy, 0), d = b.clone().sub(a);
      const seg = add(bonsai, new THREE.CylinderGeometry(r * 0.8, r, d.length(), 8), bark, [(a.x + b.x) / 2, (a.y + b.y) / 2, 0]);
      seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); px += dx; py += dy;
    }
    const leaf = Std({ color: 0x3f7a3a, roughness: 0.8 });
    for (const [x, y, z, s] of [[0.15, 1.35, 0, 0.32], [-0.3, 1.05, 0.05, 0.26], [0.35, 0.95, -0.05, 0.22], [-0.05, 1.5, 0.05, 0.2], [0.45, 1.2, 0.05, 0.18]]) add(bonsai, new THREE.SphereGeometry(s, 16, 12), leaf, [x, y, z], [1.6, 0.6, 1.2]);
    tag(bonsai, 'bonsai');

    // --- Origami-Kranich ---
    const cg = craneGeo();
    const crane = this.crane = new THREE.Group(); crane.position.set(6.1, 0.02, -5.6); crane.rotation.y = 2.4; root.add(crane);
    const cm = new THREE.Mesh(cg, Std({ color: 0xd8443a, roughness: 0.7, side: THREE.DoubleSide, flatShading: true })); cm.scale.setScalar(0.9); crane.add(cm);
    tag(crane, 'crane');

    // --- Fächer (Sensu) ---
    const fan = this.fan = new THREE.Group(); fan.position.set(6.6, 0.03, -1.7); fan.rotation.y = 0.5; root.add(fan);
    const fm = new THREE.Mesh(new THREE.RingGeometry(0.25, 1.0, 40, 1, Math.PI * 0.1, Math.PI * 0.8), Std({ map: fanTex(), side: THREE.DoubleSide, roughness: 0.8 }));
    fm.rotation.x = -Math.PI / 2; fan.add(fm);
    for (let i = 0; i <= 10; i++) { const a = Math.PI * 0.1 + i / 10 * Math.PI * 0.8; const rib = add(fan, new THREE.BoxGeometry(0.02, 0.012, 1.0), Std({ color: 0x3a2414 }), [Math.cos(a) * 0.5, 0.01, -Math.sin(a) * 0.5]); rib.rotation.y = Math.PI / 2 - a; }
    tag(fan, 'fan');

    // --- Senbazuru (Kranich-Ketten) ---
    this.strings = [];
    const paperCols = [0xe74c3c, 0xf1c40f, 0x2ecc71, 0x3498db, 0x9b59b6, 0xff8fab, 0xffffff, 0xe67e22];
    for (const [x, z, ph] of [[-7.7, -6.1, 0], [7.7, -6.1, 1.7]]) {
      const s = new THREE.Group(); s.position.set(x, 7.6, z); root.add(s);
      add(s, new THREE.CylinderGeometry(0.008, 0.008, 5.2), Std({ color: 0xddd0b0 }), [0, -2.6, 0]);
      for (let i = 0; i < 8; i++) { const c = new THREE.Mesh(cg, Std({ color: paperCols[(i + (ph > 0 ? 3 : 0)) % 8], side: THREE.DoubleSide, flatShading: true, roughness: 0.7 })); c.scale.setScalar(0.45); c.position.y = -0.4 - i * 0.6; c.rotation.y = i * 0.8; s.add(c); }
      add(s, new THREE.SphereGeometry(0.06, 8, 6), Std({ color: 0xc0392b }), [0, -5.25, 0]);
      tag(s, 'senbazuru'); this.strings.push({ s, ph });
    }

    // --- Fūrin (Windspiel) ---
    const furin = this.furin = new THREE.Group(); furin.position.set(-5.4, 4.7, -5.6); root.add(furin);
    add(furin, new THREE.CylinderGeometry(0.008, 0.008, 2.0), Std({ color: 0x222222 }), [0, 1.0, 0]);
    const glass = add(furin, new THREE.SphereGeometry(0.32, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.6), P({ color: 0xbfe3ff, roughness: 0.05, transmission: 0.6, transparent: true, opacity: 0.75, side: THREE.DoubleSide }), [0, 0, 0]);
    glass.rotation.x = 0;
    const paint = add(furin, new THREE.TorusGeometry(0.27, 0.02, 6, 30), Std({ color: 0xc0392b }), [0, -0.12, 0]); paint.rotation.x = Math.PI / 2;
    this.furinStrip = new THREE.Group(); this.furinStrip.position.y = -0.2; furin.add(this.furinStrip);
    add(this.furinStrip, new THREE.CylinderGeometry(0.005, 0.005, 0.5), Std({ color: 0x222222 }), [0, -0.25, 0]);
    add(this.furinStrip, new THREE.PlaneGeometry(0.22, 0.7), Std({ color: 0xf1c40f, side: THREE.DoubleSide }), [0, -0.85, 0]);
    tag(furin, 'furin');
  }

  setDarumaEyes(n) { this.dEyes.forEach((e, i) => { e.visible = i === 0 ? n >= 1 : n >= 2; }); }

  poke(name) {
    this.anim[name] = performance.now();
    this.onPoke && this.onPoke(name);
  }

  update(t) {
    const now = performance.now(), since = (k) => (this.anim[k] ? (now - this.anim[k]) / 1000 : 99);
    // Winkekatze: winkt immer ein bisschen, angestupst wild
    const nk = since('neko');
    this.nekoArm.rotation.x = nk < 2.2 ? Math.sin(nk * 16) * 0.7 - 0.3 : Math.sin(t * 2.2) * 0.35 - 0.2;
    this.neko.position.y = nk < 0.4 ? Math.sin(nk / 0.4 * Math.PI) * 0.25 : 0;
    // Daruma wackelt und steht wieder auf (七転び八起き)
    const dk = since('daruma');
    this.dBody.rotation.z = dk < 3 ? Math.sin(dk * 9) * 0.45 * Math.exp(-dk * 1.6) : 0;
    // Bonsai: ein Blatt-Zittern
    const bk = since('bonsai'); this.bonsai.rotation.z = bk < 1 ? Math.sin(bk * 30) * 0.04 * (1 - bk) : 0;
    // Kranich hüpft und flattert
    const ck = since('crane'); this.crane.position.y = 0.02 + (ck < 0.8 ? Math.sin(ck / 0.8 * Math.PI) * 0.8 : 0); this.crane.rotation.y = 2.4 + (ck < 0.8 ? ck * 7.85 : 0);
    // Fächer klappt
    const fk = since('fan'); this.fan.scale.setScalar(fk < 0.6 ? 1 - Math.sin(fk / 0.6 * Math.PI) * 0.5 : 1);
    // Kranich-Ketten wiegen im Wind
    const sk = since('senbazuru');
    for (const st of this.strings) { st.s.rotation.z = Math.sin(t * 0.7 + st.ph) * 0.03 + (sk < 3 ? Math.sin(sk * 5) * 0.15 * Math.exp(-sk) : 0); st.s.rotation.y = t * 0.15 + st.ph; }
    // Fūrin
    const wk = since('furin');
    this.furin.rotation.z = Math.sin(t * 1.3) * 0.05 + (wk < 3 ? Math.sin(wk * 8) * 0.25 * Math.exp(-wk * 1.2) : 0);
    this.furinStrip.rotation.x = Math.sin(t * 2.1) * 0.25 + (wk < 3 ? Math.sin(wk * 11) * 0.5 * Math.exp(-wk) : 0);
    // Paravent: kurzes goldenes Aufschimmern
    const yk = since('byobu');
    this.byobu.children.forEach((m) => { if (m.material && m.material.emissiveIntensity !== undefined) m.material.emissiveIntensity = 0.08 + (yk < 1.5 ? Math.sin(yk / 1.5 * Math.PI) * 0.7 : 0); });
  }
}
