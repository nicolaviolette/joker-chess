// Atmosphäre: Lichtkegel mit Staub, Kerze, Tee mit Dampf, Regen am Fenster, Nebel, Lampenschwingen
import * as THREE from 'three';

function softDot(size = 64, inner = 'rgba(255,255,255,1)') {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, inner); gr.addColorStop(0.35, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function beamTex() {
  const c = document.createElement('canvas'); c.width = 8; c.height = 256;
  const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.3)'); gr.addColorStop(0.85, 'rgba(255,255,255,0.03)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 8, 256);
  return new THREE.CanvasTexture(c);
}
function rainTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512;
  const g = c.getContext('2d'); g.clearRect(0, 0, 256, 512);
  for (let i = 0; i < 140; i++) {
    const x = Math.random() * 256, y = Math.random() * 512, l = 8 + Math.random() * 26;
    g.strokeStyle = `rgba(200,220,255,${0.15 + Math.random() * 0.35})`; g.lineWidth = 0.6 + Math.random();
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - l * 0.12, y + l); g.stroke();
  }
  for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(220,235,255,0.35)'; g.beginPath(); g.arc(Math.random() * 256, Math.random() * 512, 1 + Math.random() * 2, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function mistTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  for (let i = 0; i < 60; i++) {
    const x = Math.random() * 512, y = 30 + Math.random() * 70, r = 20 + Math.random() * 60;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 128);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; return t;
}

export class Atmosphere {
  constructor(scene, refs) {
    this.scene = scene; this.refs = refs; // refs: { lampParts: [meshes], spot, win }
    const root = this.root = new THREE.Group(); scene.add(root);
    const dot = softDot();

    // Lichtkegel unter der Lampe
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 5.2, 11, 48, 1, true),
      new THREE.MeshBasicMaterial({ map: beamTex(), color: 0xffd9a8, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.beam.position.set(0, 10.9, 2); this.beam.renderOrder = 5; root.add(this.beam);
    // Lichthof um die Glühbirne
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: 0xffd9a8, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.halo.scale.set(4.5, 4.5, 1); this.halo.position.set(0, 16.4, 2); root.add(this.halo);

    // Staub im Licht
    const N = 320; const pos = new Float32Array(N * 3); this.dustSeed = [];
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2, y = 0.6 + Math.random() * 14, rad = Math.random() * (0.8 + (16 - y) * 0.38);
      pos[i * 3] = Math.cos(a) * rad; pos[i * 3 + 1] = y; pos[i * 3 + 2] = 2 + Math.sin(a) * rad;
      this.dustSeed.push({ x: pos[i * 3], z: pos[i * 3 + 2], ph: Math.random() * 6.28, sp: 0.05 + Math.random() * 0.12 });
    }
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dust = new THREE.Points(dg, new THREE.PointsMaterial({ map: dot, size: 0.07, color: 0xffe2b8, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
    root.add(this.dust);

    // Kerze (links hinten auf dem Tisch)
    const candle = this.candle = new THREE.Group(); candle.position.set(-8.7, 0, -4.4); root.add(candle);
    const brass = new THREE.MeshStandardMaterial({ color: 0xc9a25a, metalness: 0.9, roughness: 0.3 });
    const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.18, 32), brass); holder.position.y = 0.09; holder.castShadow = true; candle.add(holder);
    const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 1.6, 24), new THREE.MeshStandardMaterial({ color: 0xf5ead2, roughness: 0.7, emissive: 0x3a2200, emissiveIntensity: 0.25 }));
    wax.position.y = 0.98; wax.castShadow = true; candle.add(wax);
    const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.14), new THREE.MeshBasicMaterial({ color: 0x111111 })); wick.position.y = 1.84; candle.add(wick);
    this.flame = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffc35c }));
    this.flame.scale.set(1, 2.4, 1); this.flame.position.y = 2.05; candle.add(this.flame);
    this.flameCore = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff6d8 })); this.flameCore.scale.set(1, 2, 1); this.flameCore.position.y = 1.98; candle.add(this.flameCore);
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: 0xffa040, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.glow.scale.set(1.6, 1.6, 1); this.glow.position.y = 2.05; candle.add(this.glow);
    this.candleLight = new THREE.PointLight(0xff9a3c, 7, 16, 2); this.candleLight.position.y = 2.3; candle.add(this.candleLight);

    // Tee für den Professor (rechts hinten)
    const tea = this.tea = new THREE.Group(); tea.position.set(8.6, 0, -4.3); root.add(tea);
    const china = new THREE.MeshPhysicalMaterial({ color: 0xf7f3ea, roughness: 0.25, clearcoat: 0.8 });
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.7, 0.08, 40), china); saucer.position.y = 0.04; saucer.castShadow = true; tea.add(saucer);
    const pts = [[0.001, 0], [0.32, 0], [0.38, 0.06], [0.52, 0.4], [0.62, 0.8], [0.58, 0.8], [0.48, 0.42], [0.001, 0.38]].map(([x, y]) => new THREE.Vector2(x, y));
    const cup = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), china); cup.position.y = 0.08; cup.castShadow = true; tea.add(cup);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 10, 20, Math.PI * 1.3), china); handle.position.set(0.62, 0.5, 0); handle.rotation.z = -Math.PI * 0.65; tea.add(handle);
    const liquid = new THREE.Mesh(new THREE.CircleGeometry(0.55, 32), new THREE.MeshStandardMaterial({ color: 0x7a3d12, roughness: 0.15 })); liquid.rotation.x = -Math.PI / 2; liquid.position.y = 0.8; tea.add(liquid);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.02, 6, 40), new THREE.MeshStandardMaterial({ color: 0x3c8f3a })); band.rotation.x = Math.PI / 2; band.position.y = 0.7; tea.add(band);
    this.steam = [];
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
      s.position.y = 0.9; tea.add(s); this.steam.push({ s, ph: i / 5 });
    }

    // Matcha-Schale (Tempel)
    const chawan = this.chawan = new THREE.Group(); chawan.position.set(8.6, 0, -4.3); root.add(chawan);
    const glaze = new THREE.MeshPhysicalMaterial({ color: 0x3a2a22, roughness: 0.35, clearcoat: 0.7 });
    const cp = [[0.001, 0], [0.3, 0], [0.33, 0.08], [0.62, 0.42], [0.7, 0.78], [0.66, 0.8], [0.58, 0.45], [0.001, 0.2]].map(([x, y]) => new THREE.Vector2(x, y));
    const bowl = new THREE.Mesh(new THREE.LatheGeometry(cp, 40), glaze); bowl.castShadow = true; chawan.add(bowl);
    const drip = new THREE.Mesh(new THREE.TorusGeometry(0.69, 0.05, 8, 40), new THREE.MeshPhysicalMaterial({ color: 0xc9a77a, roughness: 0.3, clearcoat: 0.8 })); drip.rotation.x = Math.PI / 2; drip.position.y = 0.76; chawan.add(drip);
    const matcha = new THREE.Mesh(new THREE.CircleGeometry(0.6, 32), new THREE.MeshStandardMaterial({ color: 0x7fae3a, roughness: 0.6 })); matcha.rotation.x = -Math.PI / 2; matcha.position.y = 0.7; chawan.add(matcha);
    const foam = new THREE.Mesh(new THREE.CircleGeometry(0.35, 24), new THREE.MeshStandardMaterial({ color: 0xb8d67a, roughness: 0.8 })); foam.rotation.x = -Math.PI / 2; foam.position.set(0.08, 0.705, 0.05); chawan.add(foam);
    const whisk = new THREE.Group(); whisk.position.set(-1.0, 0, 0.6); chawan.add(whisk);
    const bamboo = new THREE.MeshStandardMaterial({ color: 0xe0c48a, roughness: 0.8 });
    const handle2 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.5, 16), bamboo); handle2.position.y = 0.25; whisk.add(handle2);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; const tine = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.45), bamboo); tine.position.set(Math.cos(a) * 0.16, 0.72, Math.sin(a) * 0.16); tine.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); whisk.add(tine); }
    this.matchaSteam = this.steam.map(({ ph }) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); chawan.add(s); return { s, ph }; });
    // Räucherstäbchen (Tempel)
    const incense = this.incense = new THREE.Group(); incense.position.set(-8.7, 0, -4.4); root.add(incense);
    const bronzeI = new THREE.MeshStandardMaterial({ color: 0x6b4a2a, metalness: 0.8, roughness: 0.45 });
    const ip = [[0.001, 0], [0.4, 0], [0.5, 0.1], [0.55, 0.45], [0.5, 0.5], [0.001, 0.42]].map(([x, y]) => new THREE.Vector2(x, y));
    incense.add(new THREE.Mesh(new THREE.LatheGeometry(ip, 32), bronzeI));
    const ash = new THREE.Mesh(new THREE.CircleGeometry(0.48, 24), new THREE.MeshStandardMaterial({ color: 0xbdb3a2 })); ash.rotation.x = -Math.PI / 2; ash.position.y = 0.44; incense.add(ash);
    this.smoke = [];
    for (const [x, z, tilt] of [[-0.1, 0, -0.08], [0.08, 0.06, 0.06], [0.02, -0.1, 0.02]]) {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.6), new THREE.MeshStandardMaterial({ color: 0x7a3a1e })); st.position.set(x, 1.2, z); st.rotation.z = tilt; incense.add(st);
      const ember = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff6a20 })); ember.position.set(x - Math.sin(tilt) * 0.8, 2.0, z); incense.add(ember);
      for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: 0xd8d4cc, transparent: true, opacity: 0, depthWrite: false })); incense.add(s); this.smoke.push({ s, ph: i / 6 + Math.random() * 0.1, x: ember.position.x, z }); }
    }
    // Regen am Fenster
    this.rainTex = rainTex(); this.rainTex.repeat.set(2, 2);
    this.rain = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 11.6), new THREE.MeshBasicMaterial({ map: this.rainTex, transparent: true, opacity: 0.8, depthWrite: false }));
    if (refs.win) { this.rain.position.set(0, 0, 0.05); refs.win.add(this.rain); }

    // Nebel (Teich)
    this.mistTex = mistTex();
    this.mist = new THREE.Group(); root.add(this.mist);
    for (const [y, z, sc] of [[1.2, -12, 1], [3.5, -18, 1.4], [-1.5, -9, 0.8]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(70 * sc, 9 * sc), new THREE.MeshBasicMaterial({ map: this.mistTex.clone(), color: 0xcfeee0, transparent: true, opacity: 0.55, depthWrite: false }));
      m.material.map.needsUpdate = true; m.position.set(0, y, z); this.mist.add(m);
    }
  }

  apply(T) {
    const d = T.decor;
    this.dust.visible = !!d.dust; this.dust.material.color.set(T.light.spot);
    this.beam.visible = !!d.beam; this.beam.material.opacity = (d.beam || 0) * 0.75; this.beam.material.color.set(T.light.spot);
    this.halo.material.color.set(T.light.spot); this.halo.material.opacity = d.beam ? 0.75 : 0.35;
    this.candle.visible = !!d.candle; this.candleLight.visible = !!d.candle;
    this.tea.visible = !!d.tea && d.teaStyle !== 'matcha';
    this.chawan.visible = !!d.tea && d.teaStyle === 'matcha';
    this.incense.visible = !!d.incense;
    this.rain.visible = !!d.rain;
    this.mist.visible = !!d.mist;
  }

  update(t, dt) {
    // Lampe schwingt ganz leicht
    const sway = Math.sin(t * 0.45) * 0.07, swayZ = Math.cos(t * 0.33) * 0.05;
    for (const m of this.refs.lampParts) { m.position.x = sway * (m.userData.k || 1); m.position.z = 2 + swayZ * (m.userData.k || 1); }
    if (this.refs.spot) { this.refs.spot.position.x = sway; this.refs.spot.position.z = 2 + swayZ; }
    this.beam.position.x = sway * 0.6; this.halo.position.x = sway; this.halo.position.z = 2 + swayZ;
    if (this.dust.visible) {
      const a = this.dust.geometry.attributes.position;
      for (let i = 0; i < this.dustSeed.length; i++) {
        const s = this.dustSeed[i];
        let y = a.array[i * 3 + 1] + s.sp * dt; if (y > 14.5) y = 0.6;
        a.array[i * 3] = s.x + Math.sin(t * 0.3 + s.ph) * 0.35; a.array[i * 3 + 1] = y; a.array[i * 3 + 2] = s.z + Math.cos(t * 0.25 + s.ph) * 0.35;
      }
      a.needsUpdate = true;
      this.dust.material.opacity = 0.45 + Math.sin(t * 0.7) * 0.1;
    }
    if (this.candle.visible) {
      const n = Math.sin(t * 13) * 0.5 + Math.sin(t * 7.3 + 1) * 0.3 + Math.sin(t * 23.1) * 0.2;
      this.flame.scale.set(1 + n * 0.08, 2.4 + n * 0.35, 1 + n * 0.08);
      this.flame.position.x = Math.sin(t * 2.7) * 0.02;
      this.candleLight.intensity = 7 + n * 1.6;
      this.glow.material.opacity = 0.5 + n * 0.1;
    }
    if (this.tea.visible) for (const st of this.steam) {
      const k = (t * 0.22 + st.ph) % 1;
      st.s.position.set(Math.sin((k + st.ph) * 6) * 0.18, 0.9 + k * 2.4, Math.cos((k + st.ph) * 5) * 0.1);
      const sc = 0.35 + k * 1.1; st.s.scale.set(sc, sc, 1);
      st.s.material.opacity = Math.sin(k * Math.PI) * 0.22;
    }
    if (this.chawan.visible) for (const st of this.matchaSteam) {
      const k = (t * 0.18 + st.ph) % 1;
      st.s.position.set(Math.sin((k + st.ph) * 6) * 0.2, 0.8 + k * 2.2, Math.cos((k + st.ph) * 5) * 0.12);
      const sc = 0.3 + k * 1.0; st.s.scale.set(sc, sc, 1); st.s.material.opacity = Math.sin(k * Math.PI) * 0.16;
    }
    if (this.incense.visible) for (const sm of this.smoke) {
      const k = (t * 0.09 + sm.ph) % 1;
      sm.s.position.set(sm.x + Math.sin(t * 0.9 + k * 7 + sm.ph * 5) * (0.05 + k * 0.6), 2.05 + k * 5.5, sm.z + Math.cos(t * 0.7 + k * 5) * k * 0.4);
      const sc = 0.12 + k * 1.3; sm.s.scale.set(sc * 0.7, sc, 1); sm.s.material.opacity = (k < 0.1 ? k * 10 : 1) * (1 - k) * 0.22;
    }
    if (this.rain.visible) this.rainTex.offset.y = (this.rainTex.offset.y + dt * 0.55) % 1;
    if (this.mist.visible) this.mist.children.forEach((m, i) => { m.material.map.offset.x = (t * (0.006 + i * 0.004)) % 1; });
  }
}
