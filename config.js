// ============================================================
// KONFIGURASI KANTOR VIRTUAL — PT Nalaris Karya Teknologi
// Isi nilai di bawah setelah backend dan Firebase siap.
// Jika dibiarkan kosong, kantor tetap bisa dibuka dalam MODE OFFLINE
// (satu pemain, data karyawan bawaan, buku tamu tidak tersimpan).
// ============================================================

export const CONFIG = {
  // URL Web App Google Apps Script (berakhiran /exec)
  GAS_URL: 'https://script.google.com/macros/s/AKfycbyFTrt5Isy6tHOgrwtTxrhr08Zi_pw6Zrs_QAJdyEPmNYqVvPneH7rP5tPQ1twlEFf7dg/exec',

  // Konfigurasi Firebase (Project settings → General → Your apps → Web app → firebaseConfig)
  FIREBASE: {
    apiKey: 'AIzaSyA9bC4HVzVJsXCmROpm-CS5-pHuiTP3nBs',
    authDomain: 'kantor-virtual-nalaris.firebaseapp.com',
    databaseURL: 'https://kantor-virtual-nalaris-default-rtdb.asia-southeast1.firebasedatabase.app',   // WAJIB untuk Realtime Database, contoh: https://nama-project-default-rtdb.asia-southeast1.firebasedatabase.app
    projectId: 'kantor-virtual-nalaris',
    appId: '1:530810102966:web:923df53afaa9d0906db217'
  },

  // Nama ruang multiplayer (ganti jika ingin membuat kantor terpisah untuk uji coba)
  CEO_UID: 'KRHmb0SXmQSyQYkNp79eu1cun9U2',
  ROOM: 'kantor-utama'
};
