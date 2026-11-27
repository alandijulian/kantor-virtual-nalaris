// ============================================================
// DUNIA 3D — gedung, lobby, area kerja, ruang CEO, dekorasi
// Mengembalikan daftar collider (persegi panjang) untuk tabrakan
// ============================================================
import * as THREE from 'three';
import { COMPANY } from './data.js';

const colliders = [];
function block(x1, z1, x2, z2) { colliders.push({ x1: Math.min(x1, x2), x2: Math.max(x1, x2), z1: Math.min(z1, z2), z2: Math.max(z1, z2) }); }

const M = {};
function m(name, color, opts = {}) {
  if (!M[name]) M[name] = new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...opts });
  return M[name];
}

function box(scene, w, h, d, x, y, z, material, { shadow = true, collide = false } = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow; mesh.receiveShadow = true;
  scene.add(mesh);
  if (collide) block(x - w / 2, z - d / 2, x + w / 2, z + d / 2);
  return mesh;
}

/** Papan tulisan dari canvas */
export function makeSign(text, { w = 4, h = 0.8, bg = '#111827', fg = '#FFFFFF', size = 64, sub = '' } = {}) {
  const c = document.createElement('canvas');
  const scale = 128;
  c.width = Math.round(w * scale); c.height = Math.round(h * scale);
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 ${size}px Inter, Arial, sans-serif`;
  g.fillText(text, c.width / 2, sub ? c.height * 0.4 : c.height / 2);
  if (sub) { g.font = `500 ${Math.round(size * 0.5)}px Inter, Arial, sans-serif`; g.globalAlpha = 0.85; g.fillText(sub, c.width / 2, c.height * 0.75); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }));
}

function floorText(scene, text, x, z, w = 6, color = '#111827') {
  const s = makeSign(text, { w, h: 0.9, bg: 'rgba(0,0,0,0)', fg: color, size: 70 });
  s.material.transparent = true;
  s.rotation.x = -Math.PI / 2; s.position.set(x, 0.03, z);
  scene.add(s);
}

function desk(scene, x, z, { dim = false } = {}) {
  // Meja di depan karyawan (karyawan berdiri di z, meja di z + 0.9)
  const dz = z + 0.9;
  box(scene, 1.8, 0.08, 0.85, x, 0.76, dz, m('deskTop', '#E7DCCB'));
  box(scene, 1.7, 0.72, 0.06, x, 0.38, dz + 0.38, m('deskFront', '#CFC3B0'));
  [-0.8, 0.8].forEach(o => box(scene, 0.06, 0.72, 0.8, x + o, 0.38, dz, m('deskLeg', '#BFB3A0'), { shadow: false }));
  block(x - 0.95, dz - 0.45, x + 0.95, dz + 0.45);
  // Monitor (membelakangi pengunjung, layar menghadap karyawan)
  box(scene, 0.75, 0.45, 0.05, x, 1.08, dz - 0.15, m('monitor', '#1F2937'));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.38),
    dim ? m('screenOff', '#111827') : m('screenOn', '#7DD3FC', { emissive: '#38BDF8', emissiveIntensity: 0.6 }));
  screen.position.set(x, 1.08, dz - 0.18); screen.rotation.y = Math.PI; scene.add(screen);
  box(scene, 0.08, 0.2, 0.08, x, 0.9, dz - 0.15, m('monitor', '#1F2937'), { shadow: false });
  // Kursi di belakang karyawan
  box(scene, 0.5, 0.08, 0.5, x, 0.5, z - 0.35, m('chair', '#374151'));
  box(scene, 0.5, 0.6, 0.08, x, 0.82, z - 0.6, m('chair', '#374151'));
}

function plant(scene, x, z, s = 1) {
  box(scene, 0.45 * s, 0.45 * s, 0.45 * s, x, 0.225 * s, z, m('pot', '#8B5E3C'), { collide: true });
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.45 * s, 10, 8), m('leaf', '#3F8F4E'));
  leaf.position.set(x, 0.75 * s, z); leaf.castShadow = true; scene.add(leaf);
}

function tree(scene, x, z) {
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 1.6, 8), m('trunk', '#7A5230'));
  trunk.position.set(x, 0.8, z); trunk.castShadow = true; scene.add(trunk);
  const top = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.4, 10), m('pine', '#2F7D45'));
  top.position.set(x, 2.6, z); top.castShadow = true; scene.add(top);
  block(x - 0.3, z - 0.3, x + 0.3, z + 0.3);
}

export function buildWorld(scene) {
  colliders.length = 0;
  const glass = m('glass', '#9CC9E3', { transparent: true, opacity: 0.32, roughness: 0.1, metalness: 0.1 });
  const wall = m('wall', '#F4F3EF');
  const H = 3.2; // tinggi dinding

  // Tanah, jalan, plaza
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), m('grass', '#9BC08A'));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(16, 14), m('plaza', '#D8D3C7'));
  plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, 0.01, 7); plaza.receiveShadow = true; scene.add(plaza);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(140, 6), m('road', '#5B6168'));
  road.rotation.x = -Math.PI / 2; road.position.set(0, 0.012, 18); scene.add(road);

  // Lantai gedung
  const floor = (w, d, x, z, color, name) => {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m(name, color));
    f.rotation.x = -Math.PI / 2; f.position.set(x, 0.02, z); f.receiveShadow = true; scene.add(f);
  };
  floor(40, 8, 0, -4, '#EEF0F2', 'fLobby');
  floor(40, 22, 0, -19, '#E2E6EB', 'fOffice');
  floor(13, 10, 12.5, -23.5, '#B9BFC7', 'fMusik');
  floor(8, 6, 0, -27, '#C9A57E', 'fCeo');

  // Dinding luar: depan kaca dengan pintu x -2..2
  box(scene, 18, H, 0.25, -11, H / 2, 0, glass, { shadow: false, collide: true });
  box(scene, 18, H, 0.25, 11, H / 2, 0, glass, { shadow: false, collide: true });
  box(scene, 0.25, H, 30, -20, H / 2, -15, wall, { collide: true });
  box(scene, 0.25, H, 30, 20, H / 2, -15, wall, { collide: true });
  box(scene, 40, H, 0.25, 0, H / 2, -30, wall, { collide: true });
  // Kusen pintu
  box(scene, 0.25, H, 0.4, -2.1, H / 2, 0, m('frame', '#111827'));
  box(scene, 0.25, H, 0.4, 2.1, H / 2, 0, m('frame', '#111827'));
  box(scene, 4.45, 0.3, 0.4, 0, H - 0.15, 0, m('frame', '#111827'));

  // Papan nama perusahaan
  const signBoard = makeSign(COMPANY.toUpperCase(), { w: 9, h: 1.1, size: 72, sub: 'Kantor Virtual' });
  signBoard.position.set(0, H + 0.8, 0.2); scene.add(signBoard);
  const signFrame = box(scene, 9.3, 1.4, 0.15, 0, H + 0.8, 0.1, m('frame', '#111827'));

  // Batas lobby ↔ area kantor (partisi kaca setinggi pinggang), celah gerbang x -3..3
  box(scene, 17, 1.1, 0.15, -11.5, 0.55, -8, glass, { shadow: false, collide: true });
  box(scene, 17, 1.1, 0.15, 11.5, 0.55, -8, glass, { shadow: false, collide: true });
  [-3, 3].forEach(x => box(scene, 0.3, 1.2, 0.5, x, 0.6, -8, m('gate', '#111827'), { collide: true }));
  const gateSign = makeSign('AREA KARYAWAN', { w: 3.2, h: 0.55, size: 56, sub: 'Wajib kartu tamu' });
  gateSign.position.set(0, 3.0, -8); scene.add(gateSign);
  const gateSignBack = gateSign.clone(); gateSignBack.rotation.y = Math.PI; gateSignBack.position.z = -8.02; scene.add(gateSignBack);
  box(scene, 6.3, 0.12, 0.12, 0, 2.65, -8, m('frame', '#111827'));
  [-3.1, 3.1].forEach(x => box(scene, 0.12, 2.65, 0.12, x, 1.32, -8, m('frame', '#111827')));

  // Meja resepsionis
  box(scene, 4, 1.05, 0.9, 0, 0.525, -6, m('reception', '#111827'), { collide: true });
  box(scene, 4.2, 0.06, 1.0, 0, 1.08, -6, m('receptionTop', '#E7DCCB'));
  const recSign = makeSign('RESEPSIONIS', { w: 2.4, h: 0.45, size: 52 });
  recSign.position.set(0, 0.6, -5.53); scene.add(recSign);

  // Dua pos security di kiri dan kanan pintu
  [4.2, -4.2].forEach(x => {
    box(scene, 1.1, 1.0, 0.7, x, 0.5, -0.8, m('post', '#1C2B4A'), { collide: true });
    const secSign = makeSign('SECURITY', { w: 1.0, h: 0.3, size: 44, bg: '#1C2B4A' });
    secSign.position.set(x, 0.75, -0.44); scene.add(secSign);
  });

  // Ruang tamu (kiri lobby)
  floorText(scene, 'RUANG TAMU', -12, -1.2, 5);
  [[-14, -4.8], [-10, -4.8]].forEach(([x, z]) => {
    box(scene, 2.6, 0.45, 0.9, x, 0.225, z, m('sofa', '#4B6A88'), { collide: true });
    box(scene, 2.6, 0.6, 0.25, x, 0.6, z - 0.4, m('sofa', '#4B6A88'));
  });
  box(scene, 2.2, 0.4, 1.0, -12, 0.2, -3, m('table', '#C9A57E'), { collide: true });
  plant(scene, -18.8, -1.2); plant(scene, -18.8, -6.8);

  // Ruang presentasi (kanan lobby)
  floorText(scene, 'RUANG PRESENTASI', 12, -1.2, 6);
  const screen = makeSign('PT NALARIS KARYA TEKNOLOGI', { w: 5.6, h: 2.6, size: 54, bg: '#0B1220',
    sub: 'Unit Video: Karier & AI  ·  Unit Musik: ditunda  ·  Target Rp20 jt/bln' });
  screen.position.set(19.8, 1.9, -4); screen.rotation.y = -Math.PI / 2; scene.add(screen);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
    const x = 13.5 + r * 2.2, z = -2.6 - c * 1.4;
    box(scene, 0.6, 0.45, 0.6, x, 0.225, z, m('seat', '#111827'), { collide: true });
  }

  // Label area kantor
  floorText(scene, 'UNIT VIDEO — KARIER & AI', -12, -9.6, 8);
  floorText(scene, 'DIVISI TEKNOLOGI', 12, -9.6, 6);
  floorText(scene, 'UNIT MUSIK (DITUNDA)', 12, -18.9, 7, '#4B5563');
  floorText(scene, 'KEPALA STAF', 0, -10.4, 4);

  // Ruang CEO (dinding kaca, pintu x -1..1)
  box(scene, 0.15, H, 6, -4, H / 2, -27, glass, { shadow: false, collide: true });
  box(scene, 0.15, H, 6, 4, H / 2, -27, glass, { shadow: false, collide: true });
  box(scene, 3, H, 0.15, -2.5, H / 2, -24, glass, { shadow: false, collide: true });
  box(scene, 3, H, 0.15, 2.5, H / 2, -24, glass, { shadow: false, collide: true });
  const ceoSign = makeSign('RUANG CEO', { w: 2.2, h: 0.45, size: 52, sub: '' });
  ceoSign.position.set(0, 2.9, -23.9); scene.add(ceoSign);
  const noEntry = makeSign('DILARANG MASUK', { w: 2.2, h: 0.35, size: 44, bg: '#B91C1C' });
  noEntry.position.set(0, 2.45, -23.9); scene.add(noEntry);
  plant(scene, -3.3, -29.3, 0.9); plant(scene, 3.3, -29.3, 0.9);

  // Partisi rendah Unit Musik
  box(scene, 0.12, 1.1, 10, 6.2, 0.55, -24.5, glass, { shadow: false, collide: true });

  // Dekorasi luar
  [[-12, 6], [12, 6], [-18, 12], [18, 12], [-26, -6], [26, -6], [-26, -20], [26, -20], [-8, -36], [8, -36]].forEach(([x, z]) => tree(scene, x, z));
  plant(scene, -3, 1.2); plant(scene, 3, 1.2);
  // Batas dunia
  block(-60, -60, 60, -45); block(-60, 25, 60, 60); block(-60, -60, -45, 60); block(45, -60, 60, 60);

  return { colliders, entranceSign: [signBoard, signFrame], desk: (x, z, opts) => desk(scene, x, z, opts) };
}

/** Geser posisi agar tidak menembus collider (sumbu x dan z diselesaikan terpisah) */
export function resolveMove(pos, dx, dz, r = 0.35) {
  const hit = (x, z) => colliders.some(c => x + r > c.x1 && x - r < c.x2 && z + r > c.z1 && z - r < c.z2);
  if (!hit(pos.x + dx, pos.z)) pos.x += dx;
  if (!hit(pos.x, pos.z + dz)) pos.z += dz;
}
