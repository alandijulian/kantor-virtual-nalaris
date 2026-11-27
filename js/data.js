// ============================================================
// DATA BAWAAN — karyawan, zona, dan aturan kantor
// Data karyawan bisa ditimpa dari Google Sheets (sheet "Karyawan")
// ============================================================

export const COMPANY = 'PT Nalaris Karya Teknologi';

// Posisi dalam meter. Sumbu x: kiri(-)/kanan(+), z: depan gedung = 0, makin dalam makin negatif.
// type: 'ceo' | 'ai' | 'resepsionis' | 'security'
export const DEFAULT_STAFF = [
  { id: 'ceo', nama: 'Alandi Julian', jabatan: 'CEO', unit: 'Direksi', type: 'ceo',
    tugas: 'Menetapkan visi, target, anggaran, dan menyetujui keputusan penting.',
    status: 'Sedang meninjau laporan', x: 0, z: -27.6, desk: true },

  { id: 'resepsionis', nama: 'Rara', jabatan: 'Resepsionis', unit: 'Lobby', type: 'resepsionis',
    tugas: 'Menyambut tamu, mengisi buku tamu, dan memberi kartu tamu.',
    status: 'Siap melayani tamu', x: 0, z: -7.1 },

  { id: 'security', nama: 'Pak Bima', jabatan: 'Security', unit: 'Lobby', type: 'security',
    tugas: 'Menjaga pintu masuk, mengarahkan tamu ke resepsionis, dan menindak pelanggaran.',
    status: 'Berjaga', x: 4.2, z: -1.6 },

  { id: 'security2', nama: 'Pak Dodi', jabatan: 'Security', unit: 'Lobby', type: 'security',
    tugas: 'Membantu Pak Bima saat ada lebih dari satu tamu yang melanggar.',
    status: 'Berjaga', x: -4.2, z: -1.6 },

  { id: 'kepala-staf', nama: 'Kepala Staf AI', jabatan: 'Kepala Staf', unit: 'Kantor CEO', type: 'ai',
    tugas: 'Membagi tugas harian, merangkum laporan, dan meneruskan masalah ke CEO.',
    status: 'Menyusun ringkasan 20.00 WIB', x: 0, z: -12.9, desk: true },

  // Unit Video — Strategi & Riset
  { id: 'riset-niche', nama: 'Riset Niche & Tren', jabatan: 'Strategi & Riset', unit: 'Unit Video', type: 'ai',
    tugas: 'Memilih topik karier & AI yang ramai untuk 7 hari ke depan.', status: 'Memetakan topik minggu depan', x: -16, z: -12.9, desk: true },
  { id: 'analis-kinerja', nama: 'Analis Kinerja', jabatan: 'Strategi & Riset', unit: 'Unit Video', type: 'ai',
    tugas: 'Membaca views, retensi, dan pendapatan, lalu memberi rekomendasi.', status: 'Membaca data YouTube', x: -12, z: -12.9, desk: true },
  // Unit Video — Produksi Konten
  { id: 'penulis-naskah', nama: 'Penulis Naskah', jabatan: 'Produksi Konten', unit: 'Unit Video', type: 'ai',
    tugas: 'Menulis naskah video panjang, judul, caption, dan hashtag.', status: 'Menulis naskah video panjang', x: -16, z: -16.9, desk: true },
  { id: 'produser-video', nama: 'Produser Video', jabatan: 'Produksi Konten', unit: 'Unit Video', type: 'ai',
    tugas: 'Membuat suara, visual, render di Shotstack, dan memotong Shorts.', status: 'Render 1 panjang → 3 Shorts', x: -12, z: -16.9, desk: true },
  { id: 'qc', nama: 'QC & Kepatuhan', jabatan: 'Produksi Konten', unit: 'Unit Video', type: 'ai',
    tugas: 'Mengecek fakta, hak cipta, aturan platform, dan label konten AI.', status: 'Memeriksa 2 video', x: -8, z: -16.9, desk: true },
  // Unit Video — Distribusi & Keuangan
  { id: 'publikasi', nama: 'Publikasi', jabatan: 'Distribusi & Keuangan', unit: 'Unit Video', type: 'ai',
    tugas: 'Menjadwalkan dan mengunggah video ke 4 platform.', status: 'Menjadwalkan tayang 17.00', x: -16, z: -20.9, desk: true },
  { id: 'keuangan', nama: 'Keuangan & Admin', jabatan: 'Distribusi & Keuangan', unit: 'Perusahaan', type: 'ai',
    tugas: 'Mencatat biaya dan pendapatan per unit, memberi peringatan batas anggaran.', status: 'Biaya bulan ini aman', x: -12, z: -20.9, desk: true },

  // Divisi Teknologi
  { id: 'developer', nama: 'Developer AI', jabatan: 'Divisi Teknologi', unit: 'Divisi Teknologi', type: 'ai',
    tugas: 'Mengerjakan backlog pengembangan AJ AutoPilot dan kantor virtual. Perubahan dipasang setelah disetujui CEO.',
    status: 'Mengerjakan backlog', x: 12, z: -12.9, desk: true },

  // Unit Musik (ditunda)
  { id: 'riset-genre', nama: 'Riset Genre & Playlist', jabatan: 'Unit Musik', unit: 'Unit Musik', type: 'ai', dim: true,
    tugas: 'Memetakan genre dan playlist yang cocok.', status: 'Ditunda', x: 8, z: -20.9, desk: true },
  { id: 'penulis-lirik', nama: 'Penulis Lirik', jabatan: 'Unit Musik', unit: 'Unit Musik', type: 'ai', dim: true,
    tugas: 'Menyusun draf lirik; CEO menyunting versi final.', status: 'Ditunda', x: 12, z: -20.9, desk: true },
  { id: 'produser-suno', nama: 'Produser Suno', jabatan: 'Unit Musik', unit: 'Unit Musik', type: 'ai', dim: true,
    tugas: 'Membuat dan memilih versi lagu terbaik di Suno.', status: 'Ditunda', x: 16, z: -20.9, desk: true },
  { id: 'qc-musik', nama: 'QC Hak Cipta & Metadata', jabatan: 'Unit Musik', unit: 'Unit Musik', type: 'ai', dim: true,
    tugas: 'Mengecek kemiripan lagu, peniruan suara, dan metadata.', status: 'Ditunda', x: 8, z: -25.9, desk: true },
  { id: 'distribusi-musik', nama: 'Distribusi & Promosi', jabatan: 'Unit Musik', unit: 'Unit Musik', type: 'ai', dim: true,
    tugas: 'Mengunggah ke distributor dan pitching playlist.', status: 'Ditunda', x: 12, z: -25.9, desk: true },
  { id: 'analis-royalti', nama: 'Analis Royalti', jabatan: 'Unit Musik', unit: 'Unit Musik', type: 'ai', dim: true,
    tugas: 'Memantau stream dan lagu yang lolos ambang 1.000 stream.', status: 'Ditunda', x: 16, z: -25.9, desk: true }
];

// Zona (persegi panjang x1..x2, z1..z2 dengan z1 < z2)
export const ZONES = {
  building: { x1: -20, x2: 20, z1: -30, z2: 0 },
  lobby:    { x1: -20, x2: 20, z1: -8,  z2: 0 },
  office:   { x1: -20, x2: 20, z1: -30, z2: -8.3 },
  ceo:      { x1: -4,  x2: 4,  z1: -30, z2: -24 }
};

export const SPAWN = { x: 0, z: 9 };
export const RECEPTION_POINT = { x: 0, z: -4.6 };
export const SECURITY_POST = { x: 4.2, z: -1.6 };
export const MAX_HP = 3;

export const VIOLATIONS = {
  TANPA_KARTU: 'Masuk area kantor tanpa kartu tamu',
  RUANG_CEO:   'Masuk Ruang CEO tanpa izin',
  BERLARI:     'Berlari di dalam gedung'
};

export function inZone(z, p) {
  return p.x >= z.x1 && p.x <= z.x2 && p.z >= z.z1 && p.z <= z.z2;
}
