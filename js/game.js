// ============================================================
// KANTOR VIRTUAL 3D — PT Nalaris Karya Teknologi
// Logika utama: pemain, kamera, NPC, security, resepsionis, multiplayer
// ============================================================
import * as THREE from 'three';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { DEFAULT_STAFF, ZONES, SPAWN, RECEPTION_POINT, MAX_HP, VIOLATIONS, COMPANY, inZone } from './data.js';
import { makeCharacter, animateCharacter, startSwing, flashCharacter } from './characters.js';
import { buildWorld, resolveMove } from './world.js';
import { apiGet, apiPost, gasReady, firebaseReady, connectRealtime, ceoReady, isCeoUid } from './net.js';

const $ = id => document.getElementById(id);
const isTouch = matchMedia('(pointer: coarse)').matches;
const SESSION = (crypto.randomUUID && crypto.randomUUID()) || String(Date.now()) + Math.random().toString(16).slice(2);

// ---------- Renderer, scene, kamera ----------
const container = $('scene');
const renderer = new THREE.WebGLRenderer({ antialias: !isTouch });
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = !isTouch;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(innerWidth, innerHeight);
Object.assign(labelRenderer.domElement.style, { position: 'fixed', inset: '0', pointerEvents: 'none' });
container.appendChild(labelRenderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#CFE3F1');
scene.fog = new THREE.Fog('#CFE3F1', 55, 110);

const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 200);
scene.add(new THREE.HemisphereLight('#FFFFFF', '#9BB38A', 0.9));
const sun = new THREE.DirectionalLight('#FFF6E5', 1.6);
sun.position.set(18, 30, 14);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 80 });
scene.add(sun);
// Lampu redup di Unit Musik (ditunda) dibuat dengan lantai gelap; area aktif mendapat lampu tambahan
const officeLight = new THREE.PointLight('#FFFFFF', 0.6, 30); officeLight.position.set(-10, 5, -16); scene.add(officeLight);

const world = buildWorld(scene);

// ---------- Label ----------
function makeLabel(name, status, cls = '') {
  const el = document.createElement('div');
  el.className = 'label ' + cls;
  el.innerHTML = `<span class="nm"></span>${status !== null ? '<span class="st"></span>' : ''}`;
  el.querySelector('.nm').textContent = name;
  if (status !== null) el.querySelector('.st').textContent = status;
  const obj = new CSS2DObject(el);
  obj.position.set(0, 2.15, 0);
  return obj;
}
function makeBubble() {
  const el = document.createElement('div');
  el.className = 'bubble';
  el.hidden = true;
  const obj = new CSS2DObject(el);
  obj.position.set(0, 2.75, 0);
  return obj;
}
function say(entity, text, { cls = '', ms = 4200 } = {}) {
  const el = entity.bubble.element;
  el.textContent = text;
  el.className = 'bubble ' + cls;
  el.hidden = false;
  clearTimeout(entity.bubbleTimer);
  entity.bubbleTimer = setTimeout(() => { el.hidden = true; }, ms);
}

// ---------- Karyawan / NPC ----------
const SHIRTS = { ai: '#E5E7EB', ceo: '#111111', resepsionis: '#7F1D3A', security: '#1C2B4A' };
const AI_SHIRTS = ['#CBD5E1', '#BAE6FD', '#C7D2FE', '#BBF7D0', '#FDE68A', '#FBCFE8', '#DDD6FE'];
const staff = [];
const pickables = [];

DEFAULT_STAFF.forEach((d, i) => {
  const shirt = d.type === 'ai' ? AI_SHIRTS[i % AI_SHIRTS.length] : SHIRTS[d.type];
  const ch = makeCharacter({
    type: d.type, dim: d.dim, shirt,
    pants: d.type === 'ceo' ? '#111111' : d.type === 'security' ? '#1C2B4A' : '#374151',
    hair: d.type === 'resepsionis' ? '#3B2416' : '#1A1A1A',
    skin: ['#E0B48C', '#C68E5E', '#F1C9A0', '#A9744F'][i % 4]
  });
  ch.position.set(d.x, 0, d.z);
  scene.add(ch);
  if (d.desk) world.desk(d.x, d.z, { dim: d.dim });
  const label = makeLabel(d.nama, d.status, d.dim ? 'dim' : '');
  const bubble = makeBubble();
  ch.add(label); ch.add(bubble);
  const ent = { data: { ...d }, ch, label, bubble, home: { x: d.x, z: d.z }, t: Math.random() * 10 };
  ch.traverse(o => { if (o.isMesh) { o.userData.staffId = d.id; pickables.push(o); } });
  staff.push(ent);
});
const byId = id => staff.find(s => s.data.id === id);
const receptionist = byId('resepsionis');

// ---------- CEO: hanya ada di kantor saat CEO sungguhan masuk ----------
// Karakter CEO bawaan tidak ditampilkan. Kursi CEO kosong sampai CEO login.
const ceoEnt = byId('ceo');
ceoEnt.ch.visible = false;
ceoEnt.label.element.classList.add('hide');
// Papan status di samping pintu Ruang CEO (berseberangan dengan papan DILARANG MASUK)
const ceoDesk = makeLabel('CEO di luar kantor', null, 'ceo');
ceoDesk.position.set(2.5, 1.75, -23.85);
scene.add(ceoDesk);
let ceoOnline = false;
function setCeoOnline(on) {
  ceoOnline = on;
  ceoEnt.data.status = on ? 'Sedang di kantor' : 'Sedang di luar kantor';
  ceoDesk.element.querySelector('.nm').textContent = on ? 'CEO sedang di kantor' : 'CEO di luar kantor';
}
const ceoName = () => ceoEnt.data.nama.slice(0, 20);
const ceoFirst = () => ceoEnt.data.nama.split(' ')[0];

function refreshStaffLabel(ent) {
  ent.label.element.querySelector('.nm').textContent = ent.data.nama;
  const st = ent.label.element.querySelector('.st');
  if (st) st.textContent = ent.data.status;
}

// Penunjuk arah ke resepsionis
const marker = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.55, 4), new THREE.MeshStandardMaterial({ color: '#F59E0B', emissive: '#F59E0B', emissiveIntensity: 0.6 }));
marker.rotation.x = Math.PI;
marker.position.set(0, 2.6, -7.1);
marker.visible = false;
scene.add(marker);

// ---------- Pemain ----------
const player = {
  name: 'Tamu', color: '#2563EB', x: SPAWN.x, z: SPAWN.z, rot: Math.PI, hp: MAX_HP,
  badge: false, kartu: '', strikes: 0, ko: false, speed: 0, hits: 0,
  wanted: false, wn: 0, wr: '', j: 0, ceo: false,
  flags: { office: false, ceo: false }, runTime: 0, lastRunViolation: -99
};
let me = null;          // karakter pemain
let meLabel = null, meBubble = null;
const meEnt = {};       // untuk say()
let started = false;
let net = null;         // koneksi Firebase

function createPlayer() {
  me = player.ceo
    ? makeCharacter({ type: 'ceo', shirt: '#111111', pants: '#111111', hair: '#1A1A1A', skin: '#E0B48C' })
    : makeCharacter({ type: 'guest', shirt: player.color, pants: '#1F2937' });
  me.position.set(player.x, 0, player.z);
  me.rotation.y = player.rot;
  meLabel = makeLabel(player.name, '', player.ceo ? 'me ceo' : 'me');
  meBubble = makeBubble();
  me.add(meLabel); me.add(meBubble);
  meEnt.bubble = meBubble;
  scene.add(me);
  updatePlayerLabel();
}
function updatePlayerLabel() {
  meLabel.element.querySelector('.nm').textContent = player.name;
  meLabel.element.querySelector('.st').textContent = player.ceo ? 'CEO' : player.badge ? `Tamu · ${player.kartu}` : 'Belum lapor';
}

// ---------- HUD ----------
function updateHud() {
  $('hudName').textContent = player.name;
  const b = $('hudBadge');
  b.textContent = player.ceo ? 'CEO · akses semua ruangan' : player.badge ? `Kartu tamu ${player.kartu}` : 'Belum lapor resepsionis';
  b.classList.toggle('ok', player.badge && !player.ceo);
  b.classList.toggle('ceo', player.ceo);
  document.querySelector('.hp').hidden = player.ceo;
  document.querySelectorAll('.hp-seg').forEach((s, i) => s.classList.toggle('empty', i >= player.hp));
}
function toast(text, type = '', ms = 3600) {
  const el = document.createElement('div');
  el.className = 'toast-item ' + type;
  el.textContent = text;
  $('toast').prepend(el);
  while ($('toast').children.length > 3) $('toast').lastChild.remove();
  setTimeout(() => el.remove(), ms);
}

// ---------- Modal ----------
function openModal(title, html) {
  $('modalTitle').textContent = title;
  $('modalBody').innerHTML = html;
  $('modal').hidden = false;
  setTimeout(() => ($('modalBody').querySelector('input, select, button') || $('modalClose')).focus(), 30);
}
function closeModal() { $('modal').hidden = true; }
$('modalClose').onclick = closeModal;
$('modal').addEventListener('click', e => { if (e.target === $('modal')) closeModal(); });
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function showStaffInfo(ent) {
  const d = ent.data;
  const tag = d.type === 'ceo' ? `<span class="tag">Manusia · CEO · ${ceoOnline ? 'di kantor' : 'di luar kantor'}</span>`
    : d.dim ? '<span class="tag off">Karyawan AI · unit ditunda</span>' : '<span class="tag ai">Karyawan AI</span>';
  openModal(d.nama, `${tag}
    <p class="info-row"><b>Jabatan</b>${esc(d.jabatan)} · ${esc(d.unit)}</p>
    <p class="info-row"><b>Tugas</b>${esc(d.tugas)}</p>
    <p class="info-row"><b>Status sekarang</b>${esc(d.status)}</p>
    <button class="btn wide" id="infoOk">Tutup</button>`);
  $('infoOk').onclick = closeModal;
}

function openGuestBook() {
  openModal('Buku Tamu', `
    <p class="info-row">Halo, <strong>${esc(player.name)}</strong>. Silakan isi keperluan kunjungan Anda.</p>
    <form id="guestForm">
      <label for="gKeperluan">Keperluan</label>
      <select id="gKeperluan">
        <option>Melihat-lihat kantor</option>
        <option>Kunjungan bisnis</option>
        <option>Kolaborasi konten</option>
        <option>Bertemu CEO</option>
        <option>Lainnya</option>
      </select>
      <label for="gAsal">Asal / instansi (opsional)</label>
      <input id="gAsal" maxlength="40" placeholder="Contoh: Universitas, perusahaan, atau kota">
      <div style="height:16px"></div>
      <button class="btn primary wide" type="submit" id="gSubmit">Daftar & ambil kartu tamu</button>
    </form>`);
  $('guestForm').addEventListener('submit', async e => {
    e.preventDefault();
    const btn = $('gSubmit');
    btn.disabled = true; btn.textContent = 'Memproses…';
    const keperluan = $('gKeperluan').value;
    const res = await apiPost('daftarTamu', { nama: player.name, keperluan, asal: $('gAsal').value.trim(), sesi: SESSION });
    player.kartu = (res && res.success && res.data && res.data.kartu) || 'T-' + String(Math.floor(1000 + Math.random() * 9000));
    player.badge = true;
    closeModal();
    updateHud(); updatePlayerLabel();
    say(receptionist, `Terima kasih, ${player.name}. Ini kartu tamu ${player.kartu}. Silakan berkeliling. Ruang CEO tidak boleh dimasuki ya.`, { ms: 6500 });
    toast(`Kartu tamu ${player.kartu} aktif. Area karyawan terbuka untuk Anda.`, 'ok');
    if (keperluan === 'Bertemu CEO') setTimeout(() => toast('CEO bisa dihubungi lewat chat jika sedang online.', ''), 1500);
    if (!gasReady()) setTimeout(() => toast('Mode offline: buku tamu belum tersimpan ke database.', 'warn'), 2200);
  });
}

// ---------- Aturan & security (satu tuan rumah untuk semua tamu) ----------
// Browser "tuan rumah" (tamu online paling lama) menjalankan otak kedua security
// dan menulis keadaannya ke Firebase. Browser lain hanya menampilkan.
// Mode offline: browser ini sendiri yang menjadi tuan rumah.
const DOOR = { x: 0, z: 0 };
const secs = ['security', 'security2'].map(id => {
  const ent = byId(id);
  return {
    id, ent, post: { x: ent.home.x, z: ent.home.z },
    st: { x: ent.home.x, z: ent.home.z, r: 0, m: 'post', tg: '', sw: 0, s: 0, say: { i: 0, t: '', c: '' }, hit: { i: 0, u: '' } },
    view: { sw: null, sayI: null, hitI: null }, cooldown: 0, pending: -1, pendingTg: '', lastSent: 0, sig: '', lastSay: 0, gotRemote: false
  };
});
const isSecurity = ent => secs.some(s => s.ent === ent);
const myId = () => (net ? net.uid : 'local');
let playersAll = {};
let isHost = true;
const hostMem = { lastWn: new Map(), greeted: new Set() };
const angleTo = (from, to) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));

function violation(type, severe = false) {
  if (player.ko) return;
  player.strikes++;
  const text = VIOLATIONS[type];
  apiPost('catatPelanggaran', { nama: player.name, kartu: player.kartu, jenis: text, strike: player.strikes, sesi: SESSION });
  if (severe || player.strikes >= 2) {
    player.wanted = true;
    toast(`Pelanggaran: ${text}. Security mengejar Anda!`, 'danger');
  } else {
    toast(`Peringatan pertama: ${text}.`, 'warn');
  }
  player.wn++;
  player.wr = text;
  sendState(true);
}

function checkRules(dt, now, moving, running) {
  if (player.ceo) return; // CEO bebas ke semua ruangan
  const p = { x: player.x, z: player.z };
  const inside = inZone(ZONES.building, p);
  const inCeo = inZone(ZONES.ceo, p);
  const inOffice = inZone(ZONES.office, p) && !inCeo;

  if (inCeo && !player.flags.ceo) { player.flags.ceo = true; violation('RUANG_CEO', true); }
  if (!inCeo) player.flags.ceo = false;

  if (inOffice && !player.flags.office) {
    player.flags.office = true;
    if (!player.badge) violation('TANPA_KARTU');
  }
  if (!inZone(ZONES.office, p)) player.flags.office = false;

  if (inside && running && moving) player.runTime += dt; else player.runTime = 0;
  if (player.runTime > 1.2 && now - player.lastRunViolation > 8) {
    player.lastRunViolation = now; player.runTime = 0;
    violation('BERLARI');
  }
}

// Pukulan diterima dari security (dipicu oleh keputusan tuan rumah)
function hitPlayer(sec) {
  if (player.ko || player.ceo) return;
  player.hp = Math.max(0, player.hp - 1);
  player.hits++;
  updateHud();
  flashCharacter(me, true); setTimeout(() => flashCharacter(me, false), 220);
  $('hitFlash').classList.add('on'); setTimeout(() => $('hitFlash').classList.remove('on'), 60);
  shake = 0.35;
  say(meEnt, 'BUK!', { cls: 'hit', ms: 700 });
  const dx = player.x - sec.st.x, dz = player.z - sec.st.z;
  const d = Math.hypot(dx, dz) || 1;
  resolveMove(player, (dx / d) * 0.6, (dz / d) * 0.6);
  if (player.hp <= 0) knockOut();
  else toast(`Kena pentung! HP tersisa ${player.hp}.`, 'danger', 2200);
  sendState(true);
}

function knockOut() {
  player.ko = true;
  player.wanted = false;
  $('ko').hidden = false;
  apiPost('catatPelanggaran', { nama: player.name, kartu: player.kartu, jenis: 'HP habis (dikeluarkan dari gedung)', strike: player.strikes, sesi: SESSION });
  sendState(true);
  setTimeout(() => {
    Object.assign(player, { x: SPAWN.x, z: SPAWN.z, rot: Math.PI, hp: MAX_HP, badge: false, kartu: '', strikes: 0, ko: false, runTime: 0, wanted: false });
    player.flags = { office: false, ceo: false };
    me.position.set(player.x, 0, player.z);
    $('ko').hidden = true;
    updateHud(); updatePlayerLabel();
    toast('Anda kembali di depan gedung. Silakan lapor ke resepsionis.', '', 4500);
    sendState(true);
  }, 2600);
}

// --- Pemilihan tuan rumah: tamu aktif dengan waktu masuk paling awal ---
function computeHost() {
  if (!net) { isHost = true; return; }
  const now = net.serverNow();
  let best = null;
  Object.entries(playersAll).forEach(([uid, p]) => {
    if (!p || typeof p.j !== 'number') return;
    const fresh = uid === net.uid || (typeof p.t === 'number' && now - p.t < 6000);
    if (!fresh) return;
    if (!best || p.j < best.j || (p.j === best.j && uid < best.uid)) best = { uid, j: p.j };
  });
  const was = isHost;
  isHost = !best || best.uid === net.uid;
  if (isHost && !was) {
    // Baru menjadi tuan rumah: lanjutkan dari keadaan terakhir, tanpa mengulang ucapan lama
    hostMem.lastWn.clear(); hostMem.greeted.clear();
    secs.forEach(s => { s.cooldown = 0; s.pending = -1; });
  }
}

function allPlayers() {
  const list = [{ uid: myId(), n: player.name, x: player.x, z: player.z, b: player.badge ? 1 : 0,
    w: player.wanted ? 1 : 0, wn: player.wn, wr: player.wr, ko: player.ko ? 1 : 0, ceo: player.ceo }];
  if (net) Object.entries(playersAll).forEach(([uid, p]) => {
    if (uid === net.uid || !p || typeof p.x !== 'number') return;
    if (typeof p.t === 'number' && net.serverNow() - p.t > 15000) return;
    const ceo = isCeoUid(uid);
    list.push({ uid, n: p.n || 'Tamu', x: p.x, z: p.z, b: p.b, w: ceo ? 0 : p.w, wn: p.wn || 0, wr: p.wr || '', ko: p.ko, ceo });
  });
  return list;
}

function secSay(s, text, cls = '') {
  s.st.say = { i: s.st.say.i + 1, t: text.slice(0, 140), c: cls };
  s.lastSay = performance.now();
}

// Otak security, hanya berjalan di browser tuan rumah
function hostTick(dt) {
  const list = allPlayers();
  const byUid = new Map(list.map(p => [p.uid, p]));

  // 1) Laporan pelanggaran baru (penghitung wn naik)
  list.forEach(p => {
    const prev = hostMem.lastWn.get(p.uid);
    hostMem.lastWn.set(p.uid, p.wn || 0);
    if (prev === undefined || (p.wn || 0) <= prev || p.w || p.ceo) return;
    const near = secs.reduce((a, b) => Math.hypot(a.st.x - p.x, a.st.z - p.z) <= Math.hypot(b.st.x - p.x, b.st.z - p.z) ? a : b);
    secSay(near, `Peringatan untuk ${p.n}: ${p.wr}. Sekali lagi akan saya tindak.`, 'danger');
  });

  // 2) Pelanggar yang belum dikejar → security yang bebas
  list.filter(p => p.w && !p.ko && !secs.some(s => s.st.tg === p.uid)).forEach(p => {
    const s = secs.find(x => !x.st.tg);
    if (!s) return;
    s.st.tg = p.uid; s.st.m = 'chase';
    secSay(s, s === secs[0] ? `Berhenti, ${p.n}! ${p.wr}!` : `Saya bantu! Berhenti, ${p.n}!`, 'danger');
  });

  // 3) Sambutan untuk tamu yang mendekati pintu
  const greeter = secs[0];
  if (!greeter.st.tg && performance.now() - greeter.lastSay > 2500) {
    const p = list.find(q => !hostMem.greeted.has(q.uid) && (!q.b || q.ceo) && Math.hypot(q.x - DOOR.x, q.z - DOOR.z) < 7);
    if (p) {
      hostMem.greeted.add(p.uid);
      if (p.ceo) secSay(greeter, `Selamat datang, Pak ${p.n.split(' ')[0]}! Kantor aman terkendali.`);
      else secSay(greeter, `Selamat datang di ${COMPANY}, ${p.n}! Silakan lapor ke resepsionis dulu ya.`);
    }
  }

  // 4) Gerakan tiap security
  secs.forEach(s => {
    const st = s.st;
    s.cooldown -= dt;
    let speed = 0;
    const tgt = st.tg ? byUid.get(st.tg) : null;
    if (st.tg && (!tgt || !tgt.w || tgt.ko)) { st.tg = ''; st.m = 'return'; }

    if (st.m === 'chase' && tgt) {
      const dx = tgt.x - st.x, dz = tgt.z - st.z, d = Math.hypot(dx, dz);
      if (d > 1.1) { const step = Math.min(d - 1.0, 5.2 * dt); st.x += (dx / d) * step; st.z += (dz / d) * step; speed = 2; }
      st.r = Math.atan2(dx, dz);
      if (d < 1.4 && s.cooldown <= 0) { st.sw++; s.cooldown = 1.0; s.pending = 0.18; s.pendingTg = tgt.uid; }
    } else if (st.m === 'return') {
      const dx = s.post.x - st.x, dz = s.post.z - st.z, d = Math.hypot(dx, dz);
      if (d > 0.1) { const step = Math.min(d, 3 * dt); st.x += (dx / d) * step; st.z += (dz / d) * step; st.r = Math.atan2(dx, dz); speed = 1; }
      else st.m = 'post';
    } else {
      // Berjaga: menoleh ke tamu terdekat
      let nearest = null, nd = 7;
      list.forEach(p => { const d = Math.hypot(p.x - st.x, p.z - st.z); if (d < nd) { nd = d; nearest = p; } });
      const want = nearest ? Math.atan2(nearest.x - st.x, nearest.z - st.z) : 0;
      const target = angleTo(st.r, want);
      st.r += (target - st.r) * Math.min(1, dt * 4);
    }
    if (s.pending >= 0) {
      s.pending -= dt;
      if (s.pending < 0) {
        const t = byUid.get(s.pendingTg);
        if (t && Math.hypot(t.x - st.x, t.z - st.z) < 1.8) st.hit = { i: st.hit.i + 1, u: t.uid };
      }
    }
    st.s = speed;
    st.x = +st.x.toFixed(2); st.z = +st.z.toFixed(2); st.r = +st.r.toFixed(2);

    if (net) {
      const now = performance.now();
      const sig = JSON.stringify(st);
      if (now - s.lastSent > 100 && (sig !== s.sig || now - s.lastSent > 2000)) { s.lastSent = now; s.sig = sig; net.sendSecurity(s.id, st); }
    }
  });
}

// Keadaan security dari Firebase (dipakai browser yang bukan tuan rumah)
function onSecurity(all) {
  secs.forEach(s => {
    const r = all[s.id];
    if (!r || typeof r.x !== 'number') return;
    if (!s.gotRemote) {
      // Data pertama: samakan penghitung agar ucapan/pukulan lama tidak diputar ulang
      s.gotRemote = true;
      s.view.sw = r.sw || 0; s.view.sayI = (r.say && r.say.i) || 0; s.view.hitI = (r.hit && r.hit.i) || 0;
      s.ent.ch.position.set(r.x, 0, r.z);
    }
    if (isHost) return;
    s.st = { x: r.x, z: r.z, r: r.r || 0, m: r.m || 'post', tg: r.tg || '', sw: r.sw || 0, s: r.s || 0,
      say: r.say || { i: 0, t: '', c: '' }, hit: r.hit || { i: 0, u: '' } };
  });
}

// Menampilkan security (semua browser)
function renderSecs(dt) {
  secs.forEach(s => {
    const c = s.ent.ch, st = s.st, v = s.view;
    if (isHost) { c.position.set(st.x, 0, st.z); c.rotation.y = st.r; }
    else {
      const k = Math.min(1, dt * 10);
      c.position.x += (st.x - c.position.x) * k;
      c.position.z += (st.z - c.position.z) * k;
      c.rotation.y = c.rotation.y + (angleTo(c.rotation.y, st.r) - c.rotation.y) * k;
    }
    if (v.sw === null) v.sw = st.sw; else if (st.sw !== v.sw) { startSwing(c); v.sw = st.sw; }
    if (v.sayI === null) v.sayI = st.say.i;
    else if (st.say.i !== v.sayI) { v.sayI = st.say.i; if (st.say.t) say(s.ent, st.say.t, { cls: st.say.c, ms: 4800 }); }
    if (v.hitI === null) v.hitI = st.hit.i;
    else if (st.hit.i !== v.hitI) {
      const n = Math.max(1, Math.min(3, st.hit.i - v.hitI));
      v.hitI = st.hit.i;
      if (st.hit.u === myId() && started) for (let i = 0; i < n; i++) hitPlayer(s);
    }
    // Status di label: berjaga / mengejar siapa / kembali ke pos
    const who = st.tg === myId() ? player.name : (playersAll[st.tg] && playersAll[st.tg].n) || 'tamu';
    const status = st.m === 'chase' ? `Mengejar ${who}` : st.m === 'return' ? 'Kembali ke pos' : 'Berjaga';
    if (status !== v.status) { v.status = status; s.ent.label.element.querySelector('.st').textContent = status; }
    const dd = Math.hypot(player.x - c.position.x, player.z - c.position.z);
    s.ent.label.element.classList.toggle('far', dd > 5 && st.m !== 'chase');
    s.ent.label.element.classList.toggle('hide', !started || (dd > 10 && st.m !== 'chase'));
    animateCharacter(c, dt, st.s || 0);
  });
}

// ---------- Input ----------
const keys = new Set();
const joy = { x: 0, y: 0, id: null };
let runHeld = false;
let camYaw = 0, camDist = 11, shake = 0;

addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') {
    if (e.key === 'Escape') { e.target.blur(); closeModal(); }
    return;
  }
  if (!started) return;
  keys.add(e.key.toLowerCase());
  if (e.key === 'Enter' && $('modal').hidden) { $('chat').hidden = false; $('chatInput').focus(); e.preventDefault(); }
  if (e.key.toLowerCase() === 'e' && !$('actBtn').hidden) $('actBtn').click();
  if (e.key === 'Escape') closeModal();
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

// Joystick layar sentuh
const joyEl = $('joy'), knob = $('joyKnob');
joyEl.addEventListener('pointerdown', e => { joy.id = e.pointerId; joyEl.setPointerCapture(e.pointerId); moveJoy(e); e.stopPropagation(); });
joyEl.addEventListener('pointermove', e => { if (e.pointerId === joy.id) moveJoy(e); });
const endJoy = e => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; knob.style.transform = ''; };
joyEl.addEventListener('pointerup', endJoy); joyEl.addEventListener('pointercancel', endJoy);
function moveJoy(e) {
  const r = joyEl.getBoundingClientRect();
  let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  const max = r.width / 2 - 20, d = Math.hypot(dx, dy);
  if (d > max) { dx = dx / d * max; dy = dy / d * max; }
  knob.style.transform = `translate(${dx}px, ${dy}px)`;
  joy.x = dx / max; joy.y = -dy / max;
}
const runBtn = $('runBtn');
runBtn.addEventListener('pointerdown', e => { runHeld = true; runBtn.classList.add('on'); e.stopPropagation(); });
['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => runBtn.addEventListener(ev, () => { runHeld = false; runBtn.classList.remove('on'); }));

// Kamera: seret untuk memutar, roda/cubit untuk zoom, ketuk karakter untuk info
const pointers = new Map();
let dragMoved = 0, pinchStart = 0, pinchDist = 0;
renderer.domElement.addEventListener('pointerdown', e => {
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  dragMoved = 0;
  if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinchStart = Math.hypot(a.x - b.x, a.y - b.y); pinchDist = camDist; }
});
renderer.domElement.addEventListener('pointermove', e => {
  const p = pointers.get(e.pointerId); if (!p) return;
  if (pointers.size === 2) {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    camDist = THREE.MathUtils.clamp(pinchDist * pinchStart / Math.max(d, 1), 5, 24);
    dragMoved = 99; return;
  }
  const dx = e.clientX - p.x;
  dragMoved += Math.abs(dx) + Math.abs(e.clientY - p.y);
  camYaw -= dx * 0.006;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
});
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
renderer.domElement.addEventListener('pointerup', e => {
  pointers.delete(e.pointerId);
  if (dragMoved > 8 || !started) return;
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(pickables, false).find(h => h.object.userData.staffId !== 'ceo' || h.object.userData.remoteCeo);
  if (hit) { const ent = byId(hit.object.userData.staffId); if (ent) interactWith(ent); }
});
renderer.domElement.addEventListener('pointercancel', e => pointers.delete(e.pointerId));
renderer.domElement.addEventListener('wheel', e => { camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.01, 5, 24); }, { passive: true });

function interactWith(ent) {
  if (player.ceo && ent === receptionist) { say(receptionist, `Selamat datang kembali, Pak ${ceoFirst()}. Ada ${remotes.size} tamu online saat ini.`); return; }
  if (player.ceo && isSecurity(ent)) { say(ent, `Siap, Pak ${ceoFirst()}! Kantor aman.`); return; }
  if (ent === ceoEnt && player.ceo) return;
  if (ent === receptionist) {
    const d = Math.hypot(player.x - RECEPTION_POINT.x, player.z - RECEPTION_POINT.z);
    if (d > 2.6) { showStaffInfo(ent); return; }
    if (player.badge) say(receptionist, `Kartu tamu ${player.kartu} Anda sudah aktif. Selamat berkeliling!`);
    else openGuestBook();
    return;
  }
  if (isSecurity(ent) && !player.badge) say(ent, 'Silakan ke meja resepsionis di depan sana untuk mengambil kartu tamu.');
  showStaffInfo(ent);
}

// Tombol aksi kontekstual
let actTarget = null;
$('actBtn').onclick = () => { if (actTarget) interactWith(actTarget); };
function updateActButton() {
  let best = null, bestD = 2.3;
  const dRec = Math.hypot(player.x - RECEPTION_POINT.x, player.z - RECEPTION_POINT.z);
  if (dRec < 2.4) best = receptionist;
  else {
    staff.forEach(s => {
      if (s === ceoEnt) return; // karakter bawaan CEO tidak ada di kantor
      const d = Math.hypot(player.x - s.ch.position.x, player.z - s.ch.position.z);
      if (d < bestD) { bestD = d; best = s; }
    });
    // CEO sungguhan yang sedang online (dilihat oleh tamu)
    remotes.forEach(r => {
      if (!r.ceo) return;
      const d = Math.hypot(player.x - r.ch.position.x, player.z - r.ch.position.z);
      if (d < bestD) { bestD = d; best = ceoEnt; }
    });
  }
  if (best !== actTarget) {
    actTarget = best;
    const btn = $('actBtn');
    if (!best || player.ko) { btn.hidden = true; return; }
    btn.textContent = best === receptionist ? (player.badge || player.ceo ? 'Sapa Resepsionis' : 'Lapor ke Resepsionis') : `Lihat ${best.data.nama}`;
    btn.hidden = false;
  }
}

// ---------- Multiplayer ----------
const remotes = new Map();
let lastSend = 0, lastSent = '';
function sendState(force = false) {
  if (!net) return;
  const now = performance.now();
  const st = { n: player.name, c: player.color, x: +player.x.toFixed(2), z: +player.z.toFixed(2), r: +player.rot.toFixed(2),
    hp: player.hp, b: player.badge ? 1 : 0, k: player.kartu, s: player.speed > 1.5 ? 2 : player.speed > 0.05 ? 1 : 0, h: player.hits, ko: player.ko ? 1 : 0,
    j: player.j, w: player.wanted ? 1 : 0, wn: player.wn, wr: player.wr };
  const sig = JSON.stringify(st);
  if (!force && (now - lastSend < 100 || (sig === lastSent && now - lastSend < 3000))) return;
  lastSend = now; lastSent = sig;
  net.send(st);
}
function onPlayers(all) {
  playersAll = all;
  computeHost();
  const seen = new Set();
  Object.entries(all).forEach(([uid, st]) => {
    if (!net || uid === net.uid || !st || typeof st.x !== 'number') return;
    if (typeof st.t === 'number' && net.serverNow() - st.t > 15000) return; // tamu yang lama tidak aktif
    seen.add(uid);
    let r = remotes.get(uid);
    if (!r) {
      const ceo = isCeoUid(uid);
      const ch = ceo
        ? makeCharacter({ type: 'ceo', shirt: '#111111', pants: '#111111', hair: '#1A1A1A', skin: '#E0B48C' })
        : makeCharacter({ type: 'guest', shirt: /^#[0-9a-fA-F]{6}$/.test(st.c) ? st.c : '#6B7280', pants: '#1F2937' });
      ch.position.set(st.x, 0, st.z);
      const label = makeLabel(st.n || 'Tamu', '', ceo ? 'ceo' : '');
      const bubble = makeBubble();
      ch.add(label); ch.add(bubble);
      scene.add(ch);
      r = { ch, label, bubble, st, h: st.h || 0, ceo };
      if (ceo) {
        // CEO bisa diketuk untuk melihat profilnya
        ch.traverse(o => { if (o.isMesh) { o.userData.staffId = 'ceo'; o.userData.remoteCeo = true; pickables.push(o); } });
        if (started) toast(`CEO ${ceoName()} baru saja masuk kantor.`, 'ok');
      }
      remotes.set(uid, r);
    }
    if ((st.h || 0) > r.h) { say(r, 'BUK!', { cls: 'hit', ms: 700 }); flashCharacter(r.ch, true); setTimeout(() => flashCharacter(r.ch, false), 220); }
    r.h = st.h || 0;
    r.st = st;
    r.label.element.querySelector('.nm').textContent = st.n || 'Tamu';
    if (r.ceo) { r.label.element.querySelector('.st').textContent = 'CEO'; return; }
    const bar = '<span class="bar">' + [0, 1, 2].map(i => `<i class="${i < st.hp ? '' : 'e'}"></i>`).join('') + '</span>';
    r.label.element.querySelector('.st').innerHTML = esc(st.b ? `Tamu · ${st.k || ''}` : 'Belum lapor') + bar;
  });
  remotes.forEach((r, uid) => {
    if (seen.has(uid)) return;
    scene.remove(r.ch); r.label.element.remove(); r.bubble.element.remove(); remotes.delete(uid);
    if (r.ceo) {
      for (let i = pickables.length - 1; i >= 0; i--) if (pickables[i].userData.remoteCeo) pickables.splice(i, 1);
      if (started) toast(`CEO ${ceoName()} sudah meninggalkan kantor.`, '');
    }
  });
  setCeoOnline(player.ceo || [...remotes.values()].some(r => r.ceo));
  updateOnline();
}
function updateOnline() {
  const el = $('online');
  el.textContent = net ? `Online · ${remotes.size + 1} orang` : 'Offline · 1 orang';
  el.classList.toggle('live', !!net);
}
function onChat(msg) {
  if (!msg || !msg.m) return;
  const log = $('chatLog');
  log.querySelector('.empty')?.remove();
  const row = document.createElement('div');
  row.className = 'msg' + (isCeoUid(msg.u) ? ' ceo' : '');
  row.innerHTML = `<b></b><span></span>`;
  row.querySelector('b').textContent = (msg.n || 'Tamu') + (isCeoUid(msg.u) ? ' (CEO)' : '') + ':';
  row.querySelector('span').textContent = msg.m;
  log.appendChild(row);
  while (log.children.length > 30) log.firstChild.remove();
  log.scrollTop = log.scrollHeight;
  if (net && msg.u === net.uid) say(meEnt, msg.m, { ms: 5000 });
  else if (remotes.has(msg.u)) say(remotes.get(msg.u), msg.m, { ms: 5000 });
}
$('chatBtn').onclick = () => { $('chat').hidden = !$('chat').hidden; if (!$('chat').hidden && !isTouch) $('chatInput').focus(); };
$('chatForm').addEventListener('submit', e => {
  e.preventDefault();
  const text = $('chatInput').value.trim();
  if (!text) return;
  $('chatInput').value = '';
  if (net) net.chat(player.name, text);
  else onChat({ n: player.name, m: text, u: 'local' }), say(meEnt, text, { ms: 5000 });
  if (!isTouch) $('chatInput').blur();
});
$('chatLog').innerHTML = '<div class="empty">Belum ada pesan. Sapa tamu lain di sini.</div>';

$('helpBtn').onclick = () => { openModal('Cara bermain', `
  <p class="info-row"><b>Bergerak</b>${isTouch ? 'Joystick di kiri bawah. Tahan tombol Lari untuk berlari.' : 'W A S D atau panah. Tahan Shift untuk berlari.'}</p>
  <p class="info-row"><b>Kamera</b>${isTouch ? 'Geser layar untuk memutar, cubit untuk zoom.' : 'Seret mouse untuk memutar, roda mouse untuk zoom.'}</p>
  <p class="info-row"><b>Interaksi</b>Ketuk karyawan untuk melihat tugasnya. ${isTouch ? 'Tombol aksi muncul saat Anda dekat.' : 'Tekan E saat dekat. Enter untuk chat.'}</p>
  <p class="info-row"><b>Tata tertib</b>Lapor ke resepsionis sebelum masuk area karyawan, jangan masuk Ruang CEO, dan jangan berlari di dalam gedung. Pelanggaran kedua membuat security menindak sampai HP habis.</p>
  <button class="btn primary wide" id="helpOk">Mengerti</button>`); $('helpOk').onclick = closeModal; };

// ---------- Mulai ----------
document.querySelectorAll('.swatch').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.swatch').forEach(x => { x.classList.remove('active'); x.setAttribute('aria-pressed', 'false'); });
  b.classList.add('active'); b.setAttribute('aria-pressed', 'true');
  player.color = b.dataset.color;
}));
$('netStatus').textContent = [
  firebaseReady() ? 'Multiplayer: aktif' : 'Multiplayer: belum dikonfigurasi (mode offline)',
  gasReady() ? 'Database: terhubung' : 'Database: belum dikonfigurasi'
].join(' · ');

const netHandlers = {
  onPlayers, onChat, onSecurity,
  onStatus: s => { if (s === 'terputus') toast('Koneksi multiplayer terputus, mencoba lagi…', 'warn'); }
};

function enterOffice() {
  $('start').hidden = true;
  $('hud').hidden = false;
  if (isTouch) { $('joy').hidden = false; $('runBtn').hidden = false; }
  createPlayer();
  updateHud();
  started = true;
  camYaw = 0;
}

// Masuk sebagai tamu
$('startForm').addEventListener('submit', async e => {
  e.preventDefault();
  let name = $('guestName').value.trim().slice(0, 20) || 'Tamu';
  // Nama CEO tidak bisa dipakai tamu agar tidak membingungkan
  if (name.toLowerCase() === ceoEnt.data.nama.toLowerCase()) name = (name + ' (Tamu)').slice(0, 20);
  player.name = name;
  enterOffice();
  toast('Jalan ke pintu masuk. Security akan mengarahkan Anda.', '', 4500);
  net = await connectRealtime(netHandlers);
  updateOnline();
  if (net) { player.j = net.serverNow(); toast('Terhubung. Tamu lain bisa melihat Anda.', 'ok'); sendState(true); }
});

// Masuk sebagai CEO
const CEO_ERR = {
  'offline': 'Mode CEO butuh koneksi Firebase. Periksa config.js.',
  'bukan-ceo': 'Akun ini bukan akun CEO.',
  'auth/invalid-credential': 'Email atau kata sandi salah.',
  'auth/wrong-password': 'Email atau kata sandi salah.',
  'auth/user-not-found': 'Email atau kata sandi salah.',
  'auth/invalid-email': 'Format email tidak valid.',
  'auth/too-many-requests': 'Terlalu banyak percobaan. Tunggu beberapa menit.',
  'auth/operation-not-allowed': 'Login Email/Password belum diaktifkan di Firebase Authentication.',
  'auth/network-request-failed': 'Koneksi internet bermasalah. Coba lagi.'
};
$('ceoBtn').onclick = () => {
  $('startForm').hidden = true; $('ceoForm').hidden = false; $('ceoErr').hidden = true;
  if (!ceoReady()) { $('ceoErr').textContent = 'Mode CEO belum disiapkan: isi CEO_UID di config.js (lihat README).'; $('ceoErr').hidden = false; }
  $('ceoEmail').focus();
};
$('ceoBack').onclick = () => { $('ceoForm').hidden = true; $('startForm').hidden = false; };
$('ceoForm').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('ceoSubmit'), err = $('ceoErr');
  err.hidden = true;
  if (!ceoReady()) { err.textContent = 'Mode CEO belum disiapkan: isi CEO_UID di config.js (lihat README).'; err.hidden = false; return; }
  btn.disabled = true; btn.textContent = 'Memeriksa…';
  const res = await connectRealtime(netHandlers, { email: $('ceoEmail').value.trim(), password: $('ceoPass').value });
  btn.disabled = false; btn.textContent = 'Masuk ke Kantor';
  if (!res || res.error) {
    err.textContent = CEO_ERR[res && res.error] || 'Login gagal. Coba lagi.';
    err.hidden = false;
    return;
  }
  $('ceoPass').value = '';
  net = res;
  player.ceo = true;
  player.name = ceoName();
  player.color = '#111111';
  enterOffice();
  setCeoOnline(true);
  updateOnline();
  player.j = net.serverNow();
  sendState(true);
  toast(`Selamat datang, Pak ${ceoFirst()}. Anda bisa masuk ke semua ruangan.`, 'ok', 5000);
});

// Data karyawan dari Google Sheets (menimpa data bawaan bila tersedia)
apiGet('karyawan').then(rows => {
  if (!Array.isArray(rows)) return;
  rows.forEach(r => {
    const ent = byId(r.id);
    if (!ent) return;
    ['nama', 'jabatan', 'unit', 'tugas', 'status'].forEach(k => { if (r[k]) ent.data[k] = String(r[k]); });
    refreshStaffLabel(ent);
  });
});

// ---------- Loop ----------
const clock = new THREE.Clock();
const camTarget = new THREE.Vector3();
let introT = 0;

function updatePlayer(dt, now) {
  let ix = 0, iy = 0;
  if (keys.has('w') || keys.has('arrowup')) iy += 1;
  if (keys.has('s') || keys.has('arrowdown')) iy -= 1;
  if (keys.has('a') || keys.has('arrowleft')) ix -= 1;
  if (keys.has('d') || keys.has('arrowright')) ix += 1;
  ix += joy.x; iy += joy.y;
  const mag = Math.min(1, Math.hypot(ix, iy));
  const running = keys.has('shift') || runHeld;
  let moving = false;
  if (!player.ko && $('modal').hidden && mag > 0.12) {
    const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);   // depan (menjauhi kamera)
    const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);    // kanan
    let mx = fx * iy + rx * ix, mz = fz * iy + rz * ix;
    const ml = Math.hypot(mx, mz); mx /= ml; mz /= ml;
    const spd = (running ? 6.2 : 3.4) * mag;
    resolveMove(player, mx * spd * dt, mz * spd * dt);
    const target = Math.atan2(mx, mz);
    let diff = target - player.rot;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    player.rot += diff * Math.min(1, dt * 12);
    player.speed = running ? 2 : 1;
    moving = true;
  } else player.speed = 0;
  me.position.set(player.x, 0, player.z);
  me.rotation.y = player.rot;
  animateCharacter(me, dt, player.speed);
  checkRules(dt, now, moving, running);
}

function updateStaff(dt) {
  const dDoor = Math.hypot(player.x - 2.5, player.z + 23.85);
  ceoDesk.element.classList.toggle('hide', !started || dDoor > 12 || player.z < -24);
  staff.forEach(s => {
    if (isSecurity(s) || s === ceoEnt) return;
    s.t += dt;
    const u = s.ch.userData;
    if (s.data.desk && !s.data.dim) {
      // Gerakan mengetik
      u.armL.rotation.x = -0.9 + Math.sin(s.t * 9) * 0.08;
      u.armR.rotation.x = -0.9 + Math.cos(s.t * 8) * 0.08;
      u.head.rotation.x = Math.sin(s.t * 0.7) * 0.05;
    } else if (s.data.dim) {
      u.head.rotation.x = 0.35; // tertidur: unit ditunda
    } else {
      u.head.rotation.y = Math.sin(s.t * 0.5) * 0.3;
    }
    // Sembunyikan label yang jauh agar layar tidak penuh
    const d = Math.hypot(player.x - s.ch.position.x, player.z - s.ch.position.z);
    s.label.element.classList.toggle('far', d > 5);
    s.label.element.classList.toggle('hide', !started || d > 10);
  });
}

function updateRemotes(dt) {
  remotes.forEach(r => {
    const st = r.st, c = r.ch;
    const k = Math.min(1, dt * 10);
    c.position.x += (st.x - c.position.x) * k;
    c.position.z += (st.z - c.position.z) * k;
    let diff = (st.r || 0) - c.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    c.rotation.y += diff * k;
    c.visible = !st.ko;
    r.label.element.classList.toggle('hide', !!st.ko);
    animateCharacter(c, dt, st.s || 0);
  });
}

function updateCamera(dt) {
  let tx, tz, dist = camDist, yaw = camYaw;
  if (!started) { introT += dt; yaw = introT * 0.12; tx = 0; tz = -12; dist = 34; }
  else { tx = player.x; tz = player.z; }
  camTarget.lerp(new THREE.Vector3(tx, started ? 1.2 : 0, tz), started ? Math.min(1, dt * 8) : 1);
  const h = started ? dist * 0.78 : 22;
  camera.position.set(camTarget.x + Math.sin(yaw) * dist, camTarget.y + h, camTarget.z + Math.cos(yaw) * dist);
  if (shake > 0) { shake -= dt; camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake; }
  camera.lookAt(camTarget);
}

let lastHostCheck = 0;
function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const now = clock.elapsedTime;
  if (started) {
    updatePlayer(dt, now);
    if (now - lastHostCheck > 1) { lastHostCheck = now; computeHost(); }
    if (isHost) hostTick(dt);
    updateActButton();
    sendState();
    marker.visible = !player.badge && !player.ceo && !player.ko && player.z < 8;
    if (marker.visible) marker.position.y = 2.6 + Math.sin(now * 3) * 0.12;
    // Papan nama depan disembunyikan saat di dalam gedung agar tidak menghalangi kamera
    const inside = player.z < -0.5;
    world.entranceSign.forEach(o => { o.visible = !inside; });
  }
  renderSecs(dt);
  updateStaff(dt);
  updateRemotes(dt);
  updateCamera(dt);
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
  requestAnimationFrame(loop);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  labelRenderer.setSize(innerWidth, innerHeight);
});

window.__kantor = { player, staff, secs, scene, remotes, get isHost() { return isHost; }, get ceoOnline() { return ceoOnline; },
  debug: { onPlayers, onSecurity, setNet: n => { net = n; } } }; // untuk debugging di konsol
loop();
