// ============================================================
// KARAKTER LOW-POLY — CEO (AJ), karyawan AI, resepsionis, security, tamu
// Semua karakter menghadap ke arah +z saat rotation.y = 0
// ============================================================
import * as THREE from 'three';

const geo = {
  leg:   new THREE.BoxGeometry(0.17, 0.8, 0.19),
  torso: new THREE.BoxGeometry(0.5, 0.62, 0.28),
  arm:   new THREE.BoxGeometry(0.13, 0.58, 0.15),
  head:  new THREE.SphereGeometry(0.17, 18, 14),
  hair:  new THREE.SphereGeometry(0.182, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
  shoe:  new THREE.BoxGeometry(0.19, 0.08, 0.26)
};

const matCache = new Map();
function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...opts }));
  return matCache.get(key);
}

function logoTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#111111'; g.lineWidth = 10;
  g.beginPath(); g.arc(64, 64, 46, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#111111'; g.font = 'bold 48px Inter, Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('AJ', 64, 67);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
let _logo = null;

/**
 * Membuat karakter.
 * opts: { shirt, pants, skin, hair, type: 'ceo'|'ai'|'resepsionis'|'security'|'guest', dim }
 */
export function makeCharacter(opts = {}) {
  const o = Object.assign({ shirt: '#4B6A88', pants: '#2B2F36', skin: '#E0B48C', hair: '#1A1A1A', type: 'guest' }, opts);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const meshes = [];
  const add = (parent, m) => { m.castShadow = true; parent.add(m); meshes.push(m); return m; };

  // Kaki (pivot di pinggul)
  const legL = new THREE.Group(); legL.position.set(0.12, 0.8, 0);
  const legR = new THREE.Group(); legR.position.set(-0.12, 0.8, 0);
  [legL, legR].forEach(p => {
    const l = add(p, new THREE.Mesh(geo.leg, mat(o.pants))); l.position.y = -0.4;
    const s = add(p, new THREE.Mesh(geo.shoe, mat(o.type === 'ceo' ? '#111111' : '#2A2A2A'))); s.position.set(0, -0.78, 0.03);
    body.add(p);
  });

  // Badan
  const torso = add(body, new THREE.Mesh(geo.torso, mat(o.shirt)));
  torso.position.y = 1.11;

  if (o.type === 'ceo') {
    // Blazer hitam terbuka dengan kaos putih berlogo AJ
    const tee = add(body, new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.6, 0.02), mat('#FFFFFF')));
    tee.position.set(0, 1.11, 0.145);
    _logo = _logo || logoTexture();
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), new THREE.MeshStandardMaterial({ map: _logo }));
    logo.position.set(0, 1.22, 0.157);
    body.add(logo);
  }
  if (o.type === 'security') {
    const belt = add(body, new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.07, 0.3), mat('#111111')));
    belt.position.y = 0.83;
    const badge = add(body, new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.02), mat('#E6B422', { metalness: 0.6, roughness: 0.3 })));
    badge.position.set(0.13, 1.25, 0.145);
  }
  if (o.type === 'resepsionis') {
    const scarf = add(body, new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.02), mat('#F2C14E')));
    scarf.position.set(0, 1.36, 0.145);
  }

  // Lengan (pivot di bahu). Tangan kanan karakter ada di sisi -x.
  const armL = new THREE.Group(); armL.position.set(0.33, 1.38, 0);
  const armR = new THREE.Group(); armR.position.set(-0.33, 1.38, 0);
  [armL, armR].forEach(p => {
    const a = add(p, new THREE.Mesh(geo.arm, mat(o.shirt))); a.position.y = -0.29;
    const h = add(p, new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.12), mat(o.skin))); h.position.y = -0.62;
    body.add(p);
  });
  if (o.type === 'ceo') {
    // Jam tangan perak di pergelangan kanan
    const watch = add(armR, new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.16), mat('#C9CED6', { metalness: 0.8, roughness: 0.25 })));
    watch.position.y = -0.53;
  }
  let baton = null;
  if (o.type === 'security') {
    baton = add(armR, new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.55, 8), mat('#151515')));
    baton.position.set(0, -0.66, 0.22);
    baton.rotation.x = Math.PI / 2;
  }

  // Kepala
  const head = new THREE.Group(); head.position.y = 1.6; body.add(head);
  add(head, new THREE.Mesh(geo.head, mat(o.skin)));
  const hair = add(head, new THREE.Mesh(geo.hair, mat(o.hair)));
  if (o.type === 'ceo') { hair.rotation.x = -0.35; hair.position.set(0, 0.015, -0.02); hair.scale.set(1, 1.05, 1.1); }
  else { hair.position.y = 0.01; }

  if (o.type === 'ceo') {
    // Kacamata
    const frame = mat('#111111');
    [-0.065, 0.065].forEach(x => {
      const ring = add(head, new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.009, 6, 16), frame));
      ring.position.set(x, 0.02, 0.165);
    });
    const bridge = add(head, new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.01, 0.01), frame));
    bridge.position.set(0, 0.025, 0.17);
  }
  if (o.type === 'security') {
    const cap = add(head, new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.09, 18), mat('#1C2B4A')));
    cap.position.y = 0.13;
    const brim = add(head, new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.02, 0.14), mat('#111827')));
    brim.position.set(0, 0.09, 0.17);
  }
  // Mata sederhana
  if (o.type !== 'ceo') {
    [-0.06, 0.06].forEach(x => {
      const e = add(head, new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), mat('#111111')));
      e.position.set(x, 0.03, 0.155);
    });
  }
  // Antena = penanda karyawan AI (termasuk resepsionis & security)
  let glow = null;
  if (o.type === 'ai' || o.type === 'resepsionis' || o.type === 'security') {
    const stick = add(head, new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), mat('#9CA3AF')));
    stick.position.set(0.06, 0.25, -0.02);
    glow = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8),
      new THREE.MeshStandardMaterial({ color: o.dim ? '#6B7280' : '#38BDF8', emissive: o.dim ? '#000000' : '#0EA5E9', emissiveIntensity: o.dim ? 0 : 1.2 }));
    glow.position.set(0.06, 0.34, -0.02);
    head.add(glow);
  }

  root.userData = { legL, legR, armL, armR, head, body, baton, glow, walkT: 0, swing: 0, meshes };
  return root;
}

/** Animasi berjalan. speed: 0 = diam, 1 = jalan, 2 = lari */
export function animateCharacter(ch, dt, speed) {
  const u = ch.userData;
  if (speed > 0.05) u.walkT += dt * (speed > 1.5 ? 13 : 8);
  else u.walkT *= 0.85;
  const amp = speed > 1.5 ? 0.9 : speed > 0.05 ? 0.55 : 0;
  const s = Math.sin(u.walkT) * amp;
  u.legL.rotation.x = s;
  u.legR.rotation.x = -s;
  u.armL.rotation.x = -s * 0.8;
  if (u.swing > 0) {
    // Ayunan pentung security
    u.swing = Math.max(0, u.swing - dt);
    const p = 1 - u.swing / 0.4;
    u.armR.rotation.x = -2.6 + p * 3.2;
  } else {
    u.armR.rotation.x = s * 0.8;
  }
  u.body.position.y = speed > 0.05 ? Math.abs(Math.sin(u.walkT)) * 0.04 : 0;
}

export function startSwing(ch) { ch.userData.swing = 0.4; }

/** Efek kilat merah saat terkena pentung */
export function flashCharacter(ch, on) {
  ch.userData.meshes.forEach(m => {
    if (!m.material.emissive) return;
    if (on) {
      if (!m.userData.origMat) { m.userData.origMat = m.material; m.material = m.material.clone(); }
      m.material.emissive.set('#B91C1C'); m.material.emissiveIntensity = 0.8;
    } else if (m.userData.origMat) {
      m.material = m.userData.origMat; delete m.userData.origMat;
    }
  });
}
