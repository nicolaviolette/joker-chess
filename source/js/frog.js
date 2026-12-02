// Professor Quak – niedlicher Chibi-Frosch mit Ausdrucks- und Animationssystem
import * as THREE from 'three';

const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
const easeOut = (k) => 1 - (1 - k) ** 3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));

export class Frog {
  constructor() {
    this.group = new THREE.Group();
    this.st = {
      mood: 'idle', moodT0: 0, moodUntil: 0, talkUntil: 0, think: false,
      lookSq: null, lookUntil: 0, pointer: null, glance: new THREE.Vector2(), nextGlance: 2,
      blinkAt: 1.5, blinkT0: -10, double: false, croakAt: 6, croakT0: -10,
      open: 0.92, yaw: 0, pitch: 0, headYaw: 0, headPitch: 0, headRoll: 0, mouth: 0, hopT0: -10, hops: 0,
      reach: null, tongue: null, lastT: 0,
    };
    this.hands = [new THREE.Vector3(), new THREE.Vector3()];
    this._build();
  }

  _build() {
    const f = this.group;
    const P = (o) => new THREE.MeshPhysicalMaterial(o);
    const skin = this.skinMat = P({ color: 0x5fbf3a, roughness: 0.5, sheen: 0.25, sheenColor: new THREE.Color(0xc8f59a), sheenRoughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.45 });
    const belly = P({ color: 0xf3eebb, roughness: 0.7, sheen: 0.15, sheenColor: new THREE.Color(0xffffff) });
    const white = P({ color: 0xffffff, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05 });
    const iris = P({ color: 0x2b1d16, roughness: 0.05, clearcoat: 1 });
    const glint = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const blush = new THREE.MeshBasicMaterial({ color: 0xff8fa8, transparent: true, opacity: 0.5, depthWrite: false });
    const lineM = new THREE.MeshStandardMaterial({ color: 0x2f4a1c, roughness: 0.6 });
    const innerM = new THREE.MeshStandardMaterial({ color: 0x9a2f45, roughness: 0.6 });
    const tongueM = this.tongueMat = new THREE.MeshStandardMaterial({ color: 0xff7d9c, roughness: 0.35 });
    const S = (r, w = 40, h = 28) => new THREE.SphereGeometry(r, w, h);
    const mesh = (geo, mat, parent, [x, y, z] = [0, 0, 0], [sx, sy, sz] = [1, 1, 1]) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; parent.add(m); return m; };

    // Körper (Pivot unten → Squash & Stretch)
    const body = this.body = new THREE.Group(); f.add(body);
    mesh(S(1.5), skin, body, [0, 1.3, 0], [1.12, 1.0, 0.95]);
    mesh(S(1.15), belly, body, [0, 1.2, 0.92], [1.0, 1.05, 0.5]);
    // Fliege
    const bowM = new THREE.MeshStandardMaterial({ color: 0xe0405a, roughness: 0.5 });
    this.bowG = new THREE.Group(); body.add(this.bowG);
    for (const sx of [-1, 1]) { const c = mesh(new THREE.ConeGeometry(0.26, 0.48, 16), bowM, this.bowG, [sx * 0.24, 2.42, 1.25]); c.rotation.z = sx * Math.PI / 2; }
    mesh(S(0.12), bowM, this.bowG, [0, 2.42, 1.33]);

    // Kopf (Pivot am Hals)
    const head = this.head = new THREE.Group(); head.position.y = 2.5; body.add(head);
    mesh(S(1.8), skin, head, [0, 1.0, 0], [1.24, 0.9, 1.02]);
    mesh(S(1.3), belly, head, [0, 0.5, 0.78], [1.15, 0.55, 0.78]);
    this.pouch = mesh(S(0.62), belly, head, [0, 0.12, 1.02], [1, 0.55, 0.8]);
    // Punkte auf dem Kopf
    const spotM = P({ color: 0x47a02a, roughness: 0.6 });
    for (const [x, y, z, r] of [[-0.9, 1.75, -0.9, 0.22], [0.7, 1.85, -1.1, 0.17], [1.5, 1.3, -0.6, 0.15], [-1.6, 1.15, -0.3, 0.13]]) mesh(S(r, 16, 12), spotM, head, [x, y, z], [1, 0.45, 1]);

    // Augen
    this.eyes = [];
    for (const sx of [-1, 1]) {
      const eg = new THREE.Group(); eg.position.set(sx * 0.95, 1.95, 0.68); eg.rotation.y = sx * 0.2; head.add(eg);
      mesh(S(0.76), skin, eg);
      const ball = mesh(S(0.66), white, eg, [0, 0, 0.15]);
      const look = new THREE.Group(); look.position.z = 0.15; eg.add(look);
      const ir = mesh(S(0.42, 32, 20), iris, look, [0, 0, 0.5], [1, 1.1, 0.45]);
      const g1 = mesh(S(0.12, 14, 10), glint, eg, [0.17 * -sx + 0.08, 0.2, 0.78]);
      const g2 = mesh(S(0.055, 10, 8), glint, eg, [-0.1 * -sx, -0.13, 0.8]);
      const lid = mesh(new THREE.SphereGeometry(0.7, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), skin, eg, [0, 0, 0.15]);
      const arc = mesh(new THREE.TorusGeometry(0.3, 0.065, 8, 24, Math.PI), iris, eg, [0, -0.02, 0.9]);
      arc.visible = false;
      const tear = mesh(S(0.11, 12, 10), new THREE.MeshPhysicalMaterial({ color: 0x9fd8ff, roughness: 0.05, transmission: 0.3, transparent: true, opacity: 0.9 }), eg, [sx * 0.25, -0.45, 0.62], [0.8, 1.2, 0.8]);
      tear.visible = false;
      this.eyes.push({ eg, ball, look, ir, lid, arc, tear, g1, g2, sx });
    }
    // Bäckchen, Nase, Mund
    for (const sx of [-1, 1]) {
      const b = mesh(S(0.32, 20, 14), blush, head, [sx * 1.5, 0.92, 1.36], [1, 0.62, 0.25]); b.rotation.y = sx * 0.95; b.castShadow = false;
      mesh(S(0.045, 8, 6), lineM, head, [sx * 0.2, 1.42, 1.76]);
    }
    const smile = this.smile = mesh(new THREE.TorusGeometry(0.4, 0.05, 10, 30, Math.PI * 0.72), lineM, head, [0, 1.12, 1.79]);
    smile.rotation.z = Math.PI + Math.PI * 0.14; smile.rotation.x = -0.18;
    const mouth = this.mouth = mesh(S(0.36, 24, 16), innerM, head, [0, 0.98, 1.74], [1.1, 0.05, 0.4]);
    mesh(S(0.2, 16, 10), tongueM, mouth, [0, -0.35, 0.3], [1, 0.6, 0.6]);

    // Doktorhut (klein und schief)
    const capM = new THREE.MeshStandardMaterial({ color: 0x23263a, roughness: 0.6 });
    const hat = this.hat = new THREE.Group(); hat.position.set(0.1, 2.5, -0.55); hat.rotation.set(-0.35, 0.3, 0.18); head.add(hat);
    mesh(new THREE.CylinderGeometry(0.5, 0.56, 0.32, 24), capM, hat);
    const board = mesh(new THREE.BoxGeometry(1.45, 0.07, 1.45), capM, hat, [0, 0.19, 0]); board.rotation.y = Math.PI / 4;
    const goldM = new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 0.6, roughness: 0.3 });
    mesh(S(0.08), goldM, hat, [0, 0.26, 0]);
    this.tassel = new THREE.Group(); this.tassel.position.set(0, 0.26, 0); hat.add(this.tassel);
    mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.8), goldM, this.tassel, [0.5, -0.05, 0.5]).rotation.z = 0.3;
    mesh(S(0.09, 10, 8), goldM, this.tassel, [0.62, -0.45, 0.5], [1, 1.6, 1]);

    // Kasa (Strohhut) für den Tempel
    const straw = new THREE.MeshStandardMaterial({ color: 0xd9b878, roughness: 0.9 });
    const kasa = this.kasa = new THREE.Group(); kasa.position.set(0, 3.0, -0.3); kasa.rotation.set(-0.3, 0, -0.12); head.add(kasa);
    mesh(new THREE.ConeGeometry(1.75, 0.75, 48, 1, true), straw, kasa, [0, 0.3, 0]).material.side = THREE.DoubleSide;
    for (let k = 1; k <= 4; k++) { const r = mesh(new THREE.TorusGeometry(1.75 * (1 - k * 0.2), 0.02, 6, 48), new THREE.MeshStandardMaterial({ color: 0xa8874e }), kasa, [0, 0.3 - 0.375 + k * 0.15, 0]); r.rotation.x = Math.PI / 2; }
    mesh(new THREE.SphereGeometry(0.1, 12, 8), new THREE.MeshStandardMaterial({ color: 0xa8281e }), kasa, [0, 0.7, 0]);
    const cordM = new THREE.MeshStandardMaterial({ color: 0xa8281e });
    for (const sx of [-1, 1]) { const c = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4), cordM, head, [sx * 1.55, 0.95, 0.55]); c.rotation.z = sx * 0.15; this['kasaCord' + sx] = c; }
    kasa.visible = false; this['kasaCord-1'].visible = this.kasaCord1.visible = false;
    // Haori-Kragen statt Fliege (Tempel)
    const haoriM = new THREE.MeshStandardMaterial({ color: 0x1f2a44, roughness: 0.7 });
    this.collar = new THREE.Group(); body.add(this.collar);
    for (const sx of [-1, 1]) { const c = mesh(new THREE.BoxGeometry(0.28, 1.5, 0.12), haoriM, this.collar, [sx * 0.42, 1.95, 1.18]); c.rotation.set(-0.25, 0, -sx * 0.5); }
    const himo = mesh(new THREE.SphereGeometry(0.11, 12, 8), new THREE.MeshStandardMaterial({ color: 0xf2e6c8 }), this.collar, [0, 1.75, 1.4]);
    this.collar.visible = false;
    this.bow = [];
    // Arme & Hände (dynamisch gestreckt)
    this.shoulders = [new THREE.Vector3(-1.35, 1.95, 0.4), new THREE.Vector3(1.35, 1.95, 0.4)];
    this.rest = [new THREE.Vector3(-1.7, 0.18, 2.35), new THREE.Vector3(1.7, 0.18, 2.35)];
    this.arms = []; this.handG = [];
    for (let i = 0; i < 2; i++) {
      const arm = mesh(new THREE.CapsuleGeometry(0.26, 1, 8, 16), skin, f);
      const hand = new THREE.Group(); f.add(hand);
      mesh(S(0.32), skin, hand, [0, 0, 0], [1.25, 0.6, 1.1]);
      for (let k = -1; k <= 1; k++) mesh(S(0.12, 12, 10), belly, hand, [k * 0.24, -0.02, 0.33], [1, 0.75, 1]);
      this.arms.push(arm); this.handG.push(hand);
      this.hands[i].copy(this.rest[i]);
    }
    // Zunge (Weltkoordinaten – wird zum Uhrdrücken benutzt!)
    const tg = this.tongue = new THREE.Group(); tg.visible = false;
    this.tongueRod = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1, 12), tongueM); tg.add(this.tongueRod);
    this.tongueTip = new THREE.Mesh(S(0.2, 16, 12), tongueM); tg.add(this.tongueTip);
  }

  setOutfit(o) {
    const t = o === 'kasa';
    this.kasa.visible = t;
    this.collar.visible = t; this.bowG.visible = !t; this.hat.visible = !t;
  }
  // ---------- Befehle ----------
  talk(ms) { this.st.talkUntil = performance.now() + ms; }
  think(on) { this.st.think = on; }
  lookAtSquare(worldPos, ms = 2600) { this.st.lookSq = worldPos ? worldPos.clone() : null; this.st.lookUntil = performance.now() + ms; }
  setPointer(worldPos) { this.st.pointer = worldPos ? worldPos.clone() : null; this.st.pointerT = performance.now(); }
  mood(m) {
    const now = performance.now(), st = this.st;
    const dur = { happy: 1700, cheer: 2400, clap: 1300, oops: 1700, surprised: 900, sad: 5000, idle: 0 }[m] ?? 1500;
    if (m === 'idle' && ['sad', 'cheer'].includes(st.mood) && now < st.moodUntil) return; // starke Gefühle nicht abschneiden
    st.mood = m; st.moodT0 = now; st.moodUntil = now + dur;
    if (m === 'happy') { st.hopT0 = now; st.hops = 1; }
    if (m === 'cheer') { st.hopT0 = now; st.hops = 2; }
  }
  // Hand greift zu einem Feld (Weltkoordinaten) und begleitet den Zug
  reach(fromW, toW) {
    const fl = this.group.worldToLocal(fromW.clone()), tl = this.group.worldToLocal(toW.clone());
    const i = fl.x >= 0 ? 1 : 0;
    const cap = (v) => { const r = this.rest[i]; const d = v.clone().sub(r); if (d.length() > 3.4) d.setLength(3.4); return r.clone().add(d).setY(Math.max(0.25, v.y + 0.35)); };
    this.st.reach = { i, a: cap(fl), b: cap(tl), t0: performance.now() };
    return new Promise((res) => setTimeout(res, 260));
  }
  // Zunge schnellt zur Uhr – resolved im Moment des Kontakts
  tongueTo(targetW, onHit) {
    this.st.tongue = { target: targetW.clone(), t0: performance.now(), hit: false, onHit };
    return new Promise((res) => { this.st.tongue.res = res; });
  }

  // ---------- Animation ----------
  update(t, camera) {
    const st = this.st, now = performance.now();
    const dt = Math.min(0.05, st.lastT ? t - st.lastT : 0.016); st.lastT = t;
    if (st.mood !== 'idle' && now > st.moodUntil && st.mood !== 'sad') st.mood = 'idle';
    if (st.mood === 'sad' && now > st.moodUntil) st.mood = 'idle';
    const mood = st.mood, mk = clamp((now - st.moodT0) / Math.max(1, st.moodUntil - st.moodT0), 0, 1);
    const talking = now < st.talkUntil;

    // --- Hüpfen (Squash & Stretch) ---
    let sy = 1, sxz = 1, y = 0;
    const hopLen = 720, hk = (now - st.hopT0) / hopLen;
    if (hk >= 0 && hk < st.hops) {
      const k = hk % 1;
      if (k < 0.18) { const s = ease(k / 0.18); sy = 1 - 0.2 * s; sxz = 1 + 0.12 * s; }
      else if (k < 0.72) { const p = (k - 0.18) / 0.54; y = Math.sin(p * Math.PI) * 1.25; sy = 1 + 0.14 * Math.sin(p * Math.PI) - 0.05; sxz = 1 - 0.06 * Math.sin(p * Math.PI); }
      else { const q = (k - 0.72) / 0.28; sy = 1 - 0.16 * Math.sin(q * Math.PI); sxz = 1 + 0.09 * Math.sin(q * Math.PI); }
    }
    // Atmen
    const br = Math.sin(t * 2.1);
    sy *= 1 + br * 0.018; sxz *= 1 - br * 0.009;
    if (mood === 'sad') { sy *= 0.96; sxz *= 1.02; }
    if (mood === 'surprised' || mood === 'oops') { const s = Math.sin(clamp(mk * 3, 0, 1) * Math.PI); sy *= 1 + 0.08 * s; }
    this.body.scale.set(sxz, sy, sxz);
    this.body.position.y = y;

    // --- Blickziel ---
    let target = null;
    if (st.reach && now - st.reach.t0 < 900) target = this.group.localToWorld((now - st.reach.t0 < 300 ? st.reach.a : st.reach.b).clone());
    else if (st.tongue) target = st.tongue.target;
    else if (talking || mood === 'clap' || mood === 'cheer') target = camera.position;
    else if (st.lookSq && now < st.lookUntil) target = st.lookSq;
    else if (st.pointer && now - st.pointerT < 4000) target = st.pointer;
    let tyaw = 0, tpitch = 0;
    if (target) {
      const v = this.head.worldToLocal(target.clone()).sub(new THREE.Vector3(0, 1.95, 0.68));
      tyaw = clamp(Math.atan2(v.x, v.z), -0.6, 0.6); tpitch = clamp(Math.atan2(-v.y, Math.hypot(v.x, v.z)), -0.5, 0.6);
    } else {
      if (t > st.nextGlance) { st.glance.set((Math.random() - 0.5) * 0.7, (Math.random() - 0.3) * 0.4); st.nextGlance = t + 1.2 + Math.random() * 2.5; }
      tyaw = st.glance.x; tpitch = st.glance.y;
    }
    if (st.think) { tyaw = Math.sin(t * 0.7) * 0.35 + 0.25; tpitch = -0.35; }
    st.yaw = damp(st.yaw, tyaw, 14, dt); st.pitch = damp(st.pitch, tpitch, 14, dt);
    for (const e of this.eyes) { e.look.rotation.y = st.yaw * 0.85; e.look.rotation.x = st.pitch * 0.8; }

    // --- Kopf ---
    let hYaw = st.yaw * 0.4, hPitch = st.pitch * 0.25, hRoll = Math.sin(t * 0.6) * 0.03;
    if (talking) { hPitch += Math.sin(t * 7.5) * 0.035; hRoll += Math.sin(t * 3.1) * 0.04; }
    if (st.think) { hRoll += 0.16; hPitch -= 0.06; }
    if (mood === 'sad') { hPitch += 0.32; hRoll -= 0.05; }
    if (mood === 'happy' || mood === 'cheer') hRoll += Math.sin(t * 9) * 0.08;
    if (mood === 'clap') hPitch += Math.sin(t * 12) * 0.04;
    if (mood === 'oops' || mood === 'surprised') hPitch -= 0.12 * Math.sin(clamp(mk * 2, 0, 1) * Math.PI);
    st.headYaw = damp(st.headYaw, hYaw, 8, dt); st.headPitch = damp(st.headPitch, hPitch, 8, dt); st.headRoll = damp(st.headRoll, hRoll, 8, dt);
    this.head.rotation.set(st.headPitch, st.headYaw, st.headRoll);
    this.tassel.rotation.z = Math.sin(t * 2.3) * 0.15 - st.headRoll * 1.5; this.tassel.rotation.x = -st.headPitch;

    // --- Augenlider & Ausdruck ---
    if (t > st.blinkAt) { st.blinkT0 = t; st.double = Math.random() < 0.25; st.blinkAt = t + 2.2 + Math.random() * 3.5; }
    const bt = t - st.blinkT0;
    let blink = bt < 0.16 ? Math.sin(bt / 0.16 * Math.PI) : 0;
    if (st.double && bt > 0.22 && bt < 0.38) blink = Math.sin((bt - 0.22) / 0.16 * Math.PI);
    let open = 0.9;
    if (st.think) open = 0.72;
    if (mood === 'sad') open = 0.42;
    if (mood === 'surprised' || mood === 'oops') open = 1.15;
    const happyEyes = mood === 'happy' || mood === 'cheer' || mood === 'clap';
    st.open = damp(st.open, happyEyes ? 0 : open, 18, dt);
    const o = clamp(st.open - blink * st.open, 0, 1.15);
    const eyeScale = 1 + Math.max(0, st.open - 1) * 0.6;
    for (const e of this.eyes) {
      e.lid.rotation.x = Math.PI / 2 - Math.min(1, o) * Math.PI * 0.95;
      e.ball.scale.setScalar(eyeScale); e.look.scale.setScalar(eyeScale * (mood === 'surprised' ? 0.85 : 1));
      e.arc.visible = happyEyes && st.open < 0.25;
      e.g1.visible = e.g2.visible = !e.arc.visible && o > 0.25;
      e.tear.visible = mood === 'sad';
      if (e.tear.visible) { const k = ((now - st.moodT0) / 1600) % 1; e.tear.position.y = -0.45 - k * 0.9; e.tear.material.opacity = 0.9 * (1 - k); }
    }

    // --- Mund ---
    let mo = 0.03;
    if (talking) mo = (0.5 + 0.5 * Math.sin(t * 15)) * (0.55 + 0.45 * Math.sin(t * 4.7)) * 0.5 + 0.06;
    if (mood === 'surprised' || mood === 'oops') mo = 0.45;
    if (happyEyes) mo = 0.35 + Math.abs(Math.sin(t * 8)) * 0.15;
    if (mood === 'sad') mo = 0.02;
    st.mouth = damp(st.mouth, mo, 22, dt);
    this.mouth.scale.y = st.mouth;
    this.smile.scale.set(1, mood === 'sad' ? -0.6 : 1, 1);
    this.smile.position.y = mood === 'sad' ? 0.9 : 1.12;

    // --- Kehlsack (Quaken) ---
    if (t > st.croakAt) { st.croakT0 = t; st.croakAt = t + 7 + Math.random() * 9; }
    const ck = t - st.croakT0;
    let pouch = ck < 0.9 ? Math.sin(ck / 0.9 * Math.PI) * (ck < 0.45 ? 1 : 0.8) : 0;
    if (st.think) pouch = 0.3 + 0.3 * (Math.sin(t * 4) * 0.5 + 0.5);
    this.pouch.scale.set(1 + pouch * 0.6, 0.55 + pouch * 0.6, 0.8 + pouch * 0.5);

    // --- Hände ---
    const goal = [this.rest[0].clone(), this.rest[1].clone()];
    for (let i = 0; i < 2; i++) goal[i].y += Math.sin(t * 2.1 + i) * 0.02;
    if (st.think) goal[1].set(0.45, 2.75, 1.75);
    if (mood === 'clap') { const c = Math.abs(Math.sin((now - st.moodT0) / 1000 * Math.PI * 5)); goal[0].set(-0.25 - c * 0.5, 2.1, 1.75); goal[1].set(0.25 + c * 0.5, 2.1, 1.75); }
    if (mood === 'oops') { goal[0].set(-1.45, 3.2, 1.5); goal[1].set(1.45, 3.2, 1.5); }
    if (mood === 'cheer' || mood === 'happy') { const w = Math.sin(t * 10) * 0.35; goal[0].set(-2.0 + w, 4.0, 0.9); goal[1].set(2.0 - w, 4.0, 0.9); }
    if (mood === 'sad') { goal[0].set(-1.2, 0.2, 2.0); goal[1].set(1.2, 0.2, 2.0); }
    if (st.reach) {
      const r = st.reach, e = now - r.t0;
      if (e < 260) goal[r.i].lerpVectors(this.rest[r.i], r.a, easeOut(e / 260));
      else if (e < 600) goal[r.i].lerpVectors(r.a, r.b, ease((e - 260) / 340));
      else if (e < 950) goal[r.i].lerpVectors(r.b, this.rest[r.i], ease((e - 600) / 350));
      else st.reach = null;
      if (st.reach) this.hands[r.i].copy(goal[r.i]);
    }
    for (let i = 0; i < 2; i++) {
      if (!st.reach || st.reach.i !== i) this.hands[i].lerp(goal[i], 1 - Math.exp(-12 * dt));
      const sh = this.shoulders[i].clone(); sh.y = sh.y * sy + y; sh.x *= sxz;
      const hp = this.hands[i];
      this.handG[i].position.copy(hp);
      this.handG[i].rotation.set(hp.y > 1.5 ? -0.9 : 0, 0, 0);
      const d = hp.clone().sub(sh), len = d.length();
      const arm = this.arms[i];
      arm.position.copy(sh).addScaledVector(d, 0.5);
      arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
      arm.scale.set(1, Math.max(0.2, len - 0.3), 1);
    }

    // --- Zunge ---
    if (st.tongue) {
      const tg = st.tongue, e = now - tg.t0;
      const mouthW = new THREE.Vector3(); this.mouth.getWorldPosition(mouthW);
      let k;
      if (e < 170) k = easeOut(e / 170);
      else if (e < 260) { k = 1; if (!tg.hit) { tg.hit = true; tg.onHit && tg.onHit(); tg.res && tg.res(); } }
      else if (e < 470) k = 1 - ease((e - 260) / 210);
      else { k = 0; this.tongue.visible = false; st.tongue = null; }
      if (st.tongue) {
        this.tongue.visible = true;
        const tip = mouthW.clone().lerp(tg.target, k);
        const d = tip.clone().sub(mouthW), len = Math.max(0.01, d.length());
        this.tongueRod.position.copy(mouthW).addScaledVector(d, 0.5);
        this.tongueRod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
        this.tongueRod.scale.set(1, len, 1);
        this.tongueTip.position.copy(tip);
        this.mouth.scale.y = 0.5;
      }
    }
  }
}
