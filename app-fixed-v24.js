// ==========================================================
//  SISTEM TOKO SEIKO ALBA SIDOARJO 108  (versi rapi + perbaikan)
//  Catatan: pengecekan role di sisi browser hanya mengatur TAMPILAN.
//  Pengamanan sebenarnya harus lewat Row Level Security (RLS) di Supabase.
// ==========================================================

// === STATE GLOBAL ===
let db = { produk: [], jual: [], servis: [], baterai: [], stokBaterai: [], sparePart: [], supplier: [], pembelian: [], kas: [], pelanggan: [], bank: [], auditBarang: [], settings: {}, auditLog: [], absensi: [], komisi: [], profilKaryawan: [] };
let cart = [], cartServis = [], cartBaterai = [], cartBateraiServis = [], cartServisGabungan = [];
let filterServisStatus = 'aktif', filterKasJenis = '', filterAuditUser = '';
let tempFotoBase64 = '', tempAuditData = {};
let statusKlaimAktif = { multiplier: 1, tipe: 'Normal' };
let modeKlaimProdukJualId = '';
db.bebanTetap = [];
let scanStream = null, scanTarget = null, scanInterval = null, scanMode = 'input';
let isProcessingPayment = false, isSavingServis = false, isSavingBaterai = false, isPayingSisaServis = false;
let realtimeChannel = null, refreshTimer = null;
let currentTenant = { toko_id: null, toko: null, profil: null, pengaturan: null };

// === KONSTANTA (ubah di sini bila aturan berubah) ===
const GARANSI_BATERAI_PENUH_BULAN = 6;     // default <= 6 bulan: gratis
const GARANSI_BATERAI_SETENGAH_BULAN = 9;  // default 7-9 bulan: bayar 50%
const MAX_KLAIM_SERVIS = 2;
const MAX_KLAIM_PRODUK = 2;
function getRules() {
  const s = db.settings || {};
  return {
    batPenuh: +(s.garansi_baterai_penuh_bulan ?? GARANSI_BATERAI_PENUH_BULAN),
    batSetengah: +(s.garansi_baterai_setengah_bulan ?? GARANSI_BATERAI_SETENGAH_BULAN),
    maxKlaim: +(s.max_klaim_servis ?? MAX_KLAIM_SERVIS),
    servisBulan: +(s.garansi_servis_bulan ?? 3)
  };
}
const NILAI_POIN = 100;                    // 1 poin = Rp 100
const TRACK_URL = 'https://horopos.com/track.html';

const TOKO_DEFAULT = {
  nama: 'HoroPOS',
  telp: '',
  alamat: '',
  footer: 'Terima kasih telah berbelanja',
  syarat: 'PEMBELIAN PRODUK:\n1. Pembeli wajib memeriksa kondisi fisik, kelengkapan, dan fungsi barang sebelum meninggalkan toko.\n2. Barang yang telah dibeli tidak dapat ditukar atau dikembalikan, kecuali terdapat cacat produksi dari pabrik.\n3. Garansi mesin berlaku sesuai dengan ketentuan yang tertera pada nota. Garansi tidak berlaku untuk aksesoris (tali, kaca, baterai) kecuali disepakati lain.\n\nGARANSI PRODUK:\n1. Klaim garansi produk wajib menyertakan nota pembelian asli atau kartu garansi.\n2. Garansi produk TIDAK BERLAKU apabila: (a) Kerusakan akibat kelalaian pengguna (terjatuh, terbentur, tergores); (b) Jam kemasukan air di luar spesifikasi; (c) Segel rusak atau pernah dibongkar oleh pihak lain.\n3. Waktu pengerjaan klaim garansi produk berkisar 7-14 hari kerja.\n\nGARANSI SERVIS (3 BULAN):\n1. Setiap servis yang telah selesai diberikan garansi pekerjaan selama 3 (tiga) bulan sejak tanggal servis selesai, kecuali dinyatakan lain pada nota.\n2. Garansi servis mencakup jaminan pekerjaan teknisi atas kerusakan yang SAMA pada bagian yang telah diservis.\n3. Garansi servis TIDAK BERLAKU apabila: (a) Kerusakan akibat kelalaian pengguna (jam terjatuh, terbentur, tergores, kemasukan air); (b) Jam pernah dibuka/diperbaiki oleh pihak lain di luar toko kami; (c) Kerusakan pada bagian yang berbeda dari yang diservis sebelumnya.\n4. Garansi servis berlaku hanya jika pelanggan dapat menunjukkan nota servis asli.\n5. Garansi servis berakhir pada pukul 23:59 WIB di tanggal terakhir masa berlaku. Klaim yang diajukan pada atau sebelum waktu tersebut tetap sah dan belum daluwarsa.\n\nKLAIM GARANSI SERVIS:\n1. Klaim garansi servis hanya dapat dilakukan selama masa garansi masih aktif (lihat tanggal garansi pada nota).\n2. Biaya jasa teknisi GRATIS (Rp 0) untuk semua klaim garansi dalam masa berlaku.\n3. Penggantian spare part atau baterai (jika diperlukan) TETAP DIKENAKAN BIAYA sesuai harga yang berlaku.\n4. Klaim garansi maksimal 2 (dua) kali per nota servis. Klaim ke-3 dan seterusnya dikenakan biaya normal.\n5. Setiap perbaikan ulang dalam rangka klaim garansi diberikan garansi baru 3 (tiga) bulan untuk pekerjaan tersebut.\n6. Keputusan teknisi mengenai penyebab kerusakan dan perlu-tidaknya penggantian spare part adalah mutlak.\n7. Waktu pengerjaan klaim garansi berkisar 3-7 hari kerja tergantung antrian.',
  syaratSingkat: 'S&K PEMBELIAN:\n1. Barang yang telah dibeli tidak dapat ditukar/dikembalikan, kecuali cacat produksi pabrik.\n2. Pembeli wajib memeriksa kondisi barang sebelum bertransaksi.\n\nS&K GARANSI PRODUK:\n1. Wajib menunjukkan nota asli saat klaim.\n2. Garansi HANGUS apabila: Jam kemasukan air, terjatuh, atau segel rusak.\n\nS&K GARANSI SERVIS:\n1. Garansi servis 3 bulan sejak tanggal selesai (s/d 23:59 tanggal terakhir).\n2. Klaim: Jasa GRATIS, spare part/baterai tetap berbayar.\n3. Klaim maksimal 2x per nota. Klaim ke-3+ dikenakan biaya normal.\n4. Garansi HANGUS jika jam dibuka/diperbaiki pihak lain.\n5. Wajib menunjukkan nota servis asli saat klaim.'
};

const DAFTAR_METODE = { '1': 'tunai', '2': 'transfer', '3': 'qris', '4': 'edc_cc_bca', '5': 'edc_cc_vm', '6': 'edc_cc_amex', '7': 'edc_dc_bca', '8': 'edc_dc_lain', '9': 'edc_dc_maestro' };
const SUMBER_KAS = ['jual','servis','baterai','manual','kas_kecil','pembelian','rekonsiliasi','pelunasan_hutang','beban_bulanan','mdr'];

const SEMUA_MENU = ['kasir', 'servis', 'baterai', 'produk', 'sparepart', 'laporan', 'pelanggan', 'karyawan', 'kas', 'supplier', 'keuangan', 'akuntansi', 'semua_stok', 'laporan_audit', 'setting'];
const MENU_BY_ROLE = {
  kasir: ['kasir', 'baterai', 'pelanggan', 'karyawan'],
  admin: ['kasir', 'baterai', 'pelanggan', 'karyawan', 'servis', 'produk', 'sparepart', 'kas', 'supplier'],
  pemilik: SEMUA_MENU
};

// Helper ambil bahasa aktif & locale tanggal (ID / EN / ZH)
function getLangAktif() {
  const l = (typeof window.getLang === 'function' ? window.getLang() : null)
    || (typeof langAktif !== 'undefined' ? langAktif : null)
    || localStorage.getItem('ta_lang')
    || localStorage.getItem('horopos_lang')
    || document.documentElement.lang
    || 'id';
  return l.startsWith('zh') ? 'zh' : (l.startsWith('en') ? 'en' : 'id');
}

function t3(id, en, zh) {
  const l = getLangAktif();
  return l === 'zh' ? zh : (l === 'en' ? en : id);
}

function getDateLocale() {
  const l = getLangAktif();
  return l === 'zh' ? 'zh-CN' : (l === 'en' ? 'en-US' : 'id-ID');
}
function _getWaLang() { return getLangAktif(); }

// === HELPER UMUM ===
const $ = id => document.getElementById(id);
const num = id => +($(id)?.value) || 0;
const txt = id => ($(id)?.value || '').trim();
const CURRENCY_MAP = {
  IDR: { sym: 'Rp ', locale: 'id-ID', dec: 0 },
  USD: { sym: '$',   locale: 'en-US', dec: 2 },
  CNY: { sym: '¥',   locale: 'zh-CN', dec: 2 },
  SGD: { sym: 'S$',  locale: 'en-SG', dec: 2 },
  MYR: { sym: 'RM ', locale: 'ms-MY', dec: 2 }
};

function getMataUang() {
  const c = localStorage.getItem('horopos_curr') || 'IDR';
  return CURRENCY_MAP[c] ? c : 'IDR';
}

function setMataUang(code) {
  if (!CURRENCY_MAP[code]) return;
  localStorage.setItem('horopos_curr', code);
  location.reload();
}

function rp(n) {
  const cfg = CURRENCY_MAP[getMataUang()];
  const val = Number(n) || 0;
  return cfg.sym + val.toLocaleString(cfg.locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: cfg.dec
  });
}
function terapkanMataUangUI() {
  const cur = getMataUang();
  const cfg = CURRENCY_MAP[cur];
  const symClean = cfg.sym.trim();
  const el = document.getElementById('setMataUang');
  if (el) el.value = cur;

  // 1. Tombol Cepat Diskon
  const presetDiskon = {
    IDR: [{ lbl: '10rb', val: 10000 }, { lbl: '20rb', val: 20000 }],
    USD: [{ lbl: '$5',   val: 5 },     { lbl: '$10',  val: 10 }],
    CNY: [{ lbl: '¥10',  val: 10 },    { lbl: '¥20',  val: 20 }],
    SGD: [{ lbl: 'S$5',  val: 5 },     { lbl: 'S$10', val: 10 }],
    MYR: [{ lbl: 'RM5',  val: 5 },     { lbl: 'RM10', val: 10 }]
  }[cur] || [{ lbl: '10rb', val: 10000 }, { lbl: '20rb', val: 20000 }];

  const d1 = document.getElementById('btnDiskonNom1');
  const d2 = document.getElementById('btnDiskonNom2');
  if (d1) { d1.textContent = presetDiskon[0].lbl; d1.onclick = () => setDiskonCepat('nominal', presetDiskon[0].val); }
  if (d2) { d2.textContent = presetDiskon[1].lbl; d2.onclick = () => setDiskonCepat('nominal', presetDiskon[1].val); }

  // 2. Tombol Cepat Bayar
  const presetBayar = {
    IDR: [{ lbl: '50rb', val: 50000 }, { lbl: '100rb', val: 100000 }, { lbl: '200rb', val: 200000 }, { lbl: '500rb', val: 500000 }],
    USD: [{ lbl: '$10',  val: 10 },    { lbl: '$20',   val: 20 },     { lbl: '$50',   val: 50 },     { lbl: '$100',  val: 100 }],
    CNY: [{ lbl: '¥50',  val: 50 },    { lbl: '¥100',  val: 100 },    { lbl: '¥200',  val: 200 },    { lbl: '¥500',  val: 500 }],
    SGD: [{ lbl: 'S$10', val: 10 },    { lbl: 'S$20',  val: 20 },     { lbl: 'S$50',  val: 50 },     { lbl: 'S$100', val: 100 }],
    MYR: [{ lbl: 'RM10', val: 10 },    { lbl: 'RM20',  val: 20 },     { lbl: 'RM50',  val: 50 },     { lbl: 'RM100', val: 100 }]
  }[cur] || [{ lbl: '50rb', val: 50000 }, { lbl: '100rb', val: 100000 }, { lbl: '200rb', val: 200000 }, { lbl: '500rb', val: 500000 }];

  presetBayar.forEach((p, i) => {
    const btn = document.getElementById('btnBayarNom' + (i + 1));
    if (btn) { btn.textContent = p.lbl; btn.onclick = () => setBayarCepat(p.val); }
  });

  // 3. Tombol Cepat Kas Kecil
  const _kkLang = (typeof _getWaLang === 'function') ? _getWaLang() : 'id';
  const kkText = {
    id: [
      { t: '+ Potong Rantai', d: 'Jasa potong rantai', tp: 'masuk' },
      { t: '+ Potong Rantai', d: 'Jasa potong rantai', tp: 'masuk' },
      { t: '+ Springbar',     d: 'Ganti springbar / pen', tp: 'masuk' },
      { t: '- Beli Galon',    d: 'Beli air galon', tp: 'keluar' },
      { t: '- Makan/Minum',   d: 'Beli makan/minum', tp: 'keluar' }
    ],
    en: [
      { t: '+ Link Resize',    d: 'Strap link resize', tp: 'masuk' },
      { t: '+ Link Resize',    d: 'Strap link resize', tp: 'masuk' },
      { t: '+ Springbar',      d: 'Replace springbar / pin', tp: 'masuk' },
      { t: '- Drinking Water', d: 'Buy drinking water', tp: 'keluar' },
      { t: '- Food/Drinks',    d: 'Food & drinks', tp: 'keluar' }
    ],
    zh: [
      { t: '+ 截表带', d: '截表带服务', tp: 'masuk' },
      { t: '+ 截表带', d: '截表带服务', tp: 'masuk' },
      { t: '+ 换生耳', d: '更换生耳/表针', tp: 'masuk' },
      { t: '- 桶装水', d: '购买桶装水', tp: 'keluar' },
      { t: '- 餐饮费', d: '餐饮支出', tp: 'keluar' }
    ]
  }[_kkLang] || [];

  const kkNom = {
    IDR: [{ l: '15rb', v: 15000 }, { l: '20rb', v: 20000 }, { l: '10rb', v: 10000 }, { l: '20rb', v: 20000 }, { l: '25rb', v: 25000 }],
    USD: [{ l: '$5',   v: 5 },     { l: '$10',  v: 10 },    { l: '$3',   v: 3 },     { l: '$5',   v: 5 },     { l: '$10',  v: 10 }],
    CNY: [{ l: '¥10',  v: 10 },    { l: '¥20',  v: 20 },    { l: '¥10',  v: 10 },    { l: '¥15',  v: 15 },    { l: '¥25',  v: 25 }],
    SGD: [{ l: 'S$5',  v: 5 },     { l: 'S$10', v: 10 },    { l: 'S$3',  v: 3 },     { l: 'S$5',  v: 5 },     { l: 'S$10', v: 10 }],
    MYR: [{ l: 'RM5',  v: 5 },     { l: 'RM10', v: 10 },    { l: 'RM5',  v: 5 },     { l: 'RM10', v: 10 },    { l: 'RM15', v: 15 }]
  }[cur] || [{ l: '15rb', v: 15000 }, { l: '20rb', v: 20000 }, { l: '10rb', v: 10000 }, { l: '20rb', v: 20000 }, { l: '25rb', v: 25000 }];

  kkNom.forEach((n, i) => {
    const btn = document.getElementById('btnKK' + (i + 1));
    const tx = kkText[i];
    if (btn && tx) {
      btn.textContent = `${tx.t} ${n.l}`;
      btn.onclick = () => setKasKecilCepat(tx.tp, n.v, tx.d);
    }
  });
  // 3b. Tombol Cepat Ongkos Servis (25rb - 250rb)
const presetServis = {
  IDR: [25000, 50000, 75000, 100000, 150000, 200000, 250000],
  USD: [10, 20, 30, 50, 75, 100, 150],
  CNY: [30, 50, 80, 100, 150, 200, 300],
  SGD: [10, 20, 30, 50, 75, 100, 150],
  MYR: [20, 40, 60, 80, 100, 150, 200]
}[cur];
if (cur !== 'IDR' && presetServis) {
  const srvBtns = [...document.querySelectorAll('button')].filter(b => /^(25|50|75|100|150|200|250)rb$/.test(b.textContent.trim()));
  srvBtns.forEach((b, i) => {
    if (presetServis[i] !== undefined) {
      b.textContent = symClean + presetServis[i];
      b.setAttribute('onclick', b.getAttribute('onclick').replace(/\d+/, presetServis[i]));
    }
  });
}

  // 4. Sapu otomatis sisa teks "(Rp)" dan "Rp 0" di seluruh halaman jika bukan IDR
  if (cur !== 'IDR') {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
    let node;
    while (node = walker.nextNode()) {
      if (node.parentElement && ['SCRIPT', 'STYLE', 'OPTION'].includes(node.parentElement.tagName)) continue;
      let t = node.nodeValue;
      if (t.includes('(Rp') || t.includes('Rp 0') || /rp\s*500[.,]000/i.test(t)) {
  node.nodeValue = t
    .replace(/\(Rp(?=\s*[\/)])/g, `(${symClean}`)
    .replace(/\bRp 0\b/g, `${cfg.sym}0`)
    .replace(/rp\s*500[.,]000/gi, `${symClean}500`);
}
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  terapkanMataUangUI();
  setTimeout(terapkanMataUangUI, 400);
  setTimeout(terapkanMataUangUI, 1200);
});

const nowISO = () => new Date().toISOString();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const genId = prefix => prefix + Date.now() + Math.random().toString(36).substring(2, 6);
const escapeLike = s => String(s ?? '').replace(/[\\%_]/g, '\\$&');
const waPhone = hp => (hp || '').replace(/\D/g, '').replace(/^0/, '62');
const tglLokal = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const tambahBulan = (tglStr, n) => { const d = new Date(tglStr + 'T00:00:00'); d.setMonth(d.getMonth() + n); return tglLokal(d); };
const linkLacak = (param, nilai) => `${TRACK_URL}?${param}=${encodeURIComponent(nilai)}`;
function normText(s) {
  return String(s || '').toLowerCase().trim().replace(/\s+/g, ' ');
}

function formatNama(str) {
  if (!str) return '';
  return str.trim().toLowerCase().replace(/\b\w/g, l => l.toUpperCase());
}

function flash(text, type = 'ok') {
  const el = $('msg'); if (!el) return;
  const _flLang = (typeof _getWaLang === 'function') ? _getWaLang() : 'id';
  const _flDict = {
    'Lengkapi Nama dan Produk': { en: 'Please fill in Name and Product', zh: '请填写姓名和产品' },
    'Anda sudah Absen Masuk hari ini!': { en: 'You have already clocked in today!', zh: '您今天已经上班打卡了！' },
    'Anda belum Absen Masuk hari ini!': { en: 'You have not clocked in today!', zh: '您今天尚未上班打卡了！' },
    'Anda sudah Absen Pulang hari ini!': { en: 'You have already clocked out today!', zh: '您今天已经下班打卡了！' },
    '✅ Absen Masuk berhasil dicatat!': { en: '✅ Clock-in recorded!', zh: '✅ 上班打卡成功！' },
    '✅ Absen Pulang berhasil dicatat!': { en: '✅ Clock-out recorded!', zh: '✅ 下班打卡成功！' },
    'Aturan komisi disimpan!': { en: 'Commission rules saved!', zh: '提成规则已保存！' },
    'Keranjang masih kosong!': { en: 'Cart is empty!', zh: '购物车为空！' },
    'Data berhasil disimpan!': { en: 'Data saved successfully!', zh: '数据保存成功！' }
  };
  if (_flLang !== 'id') {
    if (_flDict[text] && _flDict[text][_flLang]) text = _flDict[text][_flLang];
    else if (typeof I18N_DICT !== 'undefined' && I18N_DICT[text] && I18N_DICT[text][_flLang]) text = I18N_DICT[text][_flLang];
  }
  el.textContent = text; el.className = 'msg ' + type;
  clearTimeout(window.__msgT);
  window.__msgT = setTimeout(() => { el.className = 'msg'; el.textContent = ''; }, 3500);
}

function checkRequired(ids) {
  let valid = true;
  ids.forEach(id => {
    const el = $(id); if (!el) return;
    if (!el.value.trim()) { el.classList.add('input-error'); valid = false; }
    else el.classList.remove('input-error');
  });
  return valid;
}
document.addEventListener('input', e => { if (e.target && e.target.classList) e.target.classList.remove('input-error'); });

let _sedangRedirectSesiHabis = false;
function cekSesiHabisDanRedirect(err) {
  if (!err || _sedangRedirectSesiHabis) return false;
  const code = String(err.code || '');
  if (code === '42501') return false; // Hak akses biasa / Mode Hapus terkunci — JANGAN redirect
  const status = Number(err.status || err.statusCode || 0);
  const msg = String(err.message || err || '');
  const isSesiHabis = status === 401 || /jwt expired|invalid jwt|sesi tidak valid|auth session missing/i.test(msg);
  if (!isSesiHabis) return false;
  _sedangRedirectSesiHabis = true;
  try {
    flash(t3(
      'Sesi login Anda telah habis. Silakan masuk kembali.',
      'Your login session has expired. Please sign in again.',
      '您的登录会话已过期，请重新登录。'
    ), 'err');
  } catch (_) { }
  setTimeout(() => {
    Promise.resolve(typeof logout === 'function' ? logout(true) : null)
      .finally(() => { _sedangRedirectSesiHabis = false; });
  }, 600);
  return true;
}

// Jalankan query Supabase; lempar error bila gagal (supaya masuk ke catch)
async function dbOk(query) {
  const { data, error } = await query;
  if (error) {
    cekSesiHabisDanRedirect(error);
    throw error;
  }
  return data;
}

// Ubah stok secara aman (cek stok terkini + kunci optimis), delta negatif = mengurangi
async function ubahStok(tabel, id, delta) {
  for (let i = 0; i < 3; i++) {
    const { data: cur, error } = await supabaseClient.from(tabel).select('stok').eq('id', id).single();
    if (error) throw error;
    const baru = (cur.stok || 0) + delta;
    if (baru < 0) throw new Error(t3(`Stok tidak cukup (${id})`, `Insufficient stock (${id})`, `库存不足（${id}）`));
    const { data: upd, error: e2 } = await supabaseClient.from(tabel).update({ stok: baru }).eq('id', id).eq('stok', cur.stok).select('id');
    if (e2) throw e2;
    if (upd && upd.length) return baru;
  }
  throw new Error(t3('Stok sedang berubah, coba lagi', 'Stock is being updated, please try again', '库存正在变动，请重试'));
}

async function catatKas(o) {
  await dbOk(supabaseClient.from('kas').insert([{ id: genId('KAS'), waktu: nowISO(), ...o }]));
}

function getBankId(selectId, metode) {
  if (!metode || metode === 'tunai' || metode === 'hutang') return null;
  const el = $(selectId);
  if (el && el.value) return el.value;
  if (db.bank.length === 1) return db.bank[0].id; // otomatis pakai satu-satunya rekening
  return null;
}

function wajibBankNonTunai(selectId, metode) {
  if (!metode || metode === 'tunai' || metode === 'hutang') return { ok: true, bankId: null };
  const bankId = getBankId(selectId, metode);
  if (db.bank.length > 0 && !bankId) {
    flash('Pilih rekening bank tujuan terlebih dahulu untuk transaksi non-tunai', 'err');
    return { ok: false, bankId: null };
  }
  return { ok: true, bankId };
}

// Modal pembayaran aman (menggantikan prompt() angka 1-9 yang rawan salah ketik)
function pilihPembayaranModal({ judul, defaultNominal = null, maxNominal = null, labelNominal = 'Nominal (Rp)' }) {
  return new Promise(resolve => {
    let ov = $('modalBayarAman');
    if (ov) ov.remove();
    ov = document.createElement('div');
    ov.id = 'modalBayarAman';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.78);z-index:9700;display:flex;align-items:center;justify-content:center;padding:16px;';
    const gaya = 'width:100%;box-sizing:border-box;padding:10px;border:1px solid #334155;border-radius:8px;background:#0f172a;color:#f8fafc;font-size:14px;margin-bottom:10px;';
    const optBank = (db.bank || []).map(b => `<option value="${esc(b.id)}">${esc(b.nama)}${b.no ? ' (' + esc(b.no) + ')' : ''}</option>`).join('');
    ov.innerHTML = `
      <div style="background:#1e293b;color:#f8fafc;border:1px solid #334155;border-radius:12px;max-width:420px;width:100%;padding:16px;box-shadow:0 12px 30px rgba(0,0,0,.5);">
        <h3 style="margin:0 0 10px;color:#fbbf24;font-size:14px;">💳 ${esc(judul)}</h3>
        <label style="font-size:12px;color:#94a3b8;display:block;margin-bottom:4px;">${t3('Metode Pembayaran', 'Payment Method', '支付方式')}</label>
        <select id="mbaMetode" style="${gaya}">
          <option value="tunai">${t3('Tunai', 'Cash', '现金')}</option>
          <option value="transfer">${t3('Transfer', 'Transfer', '转账')}</option>
          <option value="qris">QRIS</option>
          <option value="edc_cc_bca">${t3('BCA Card (1,5%)', 'BCA Card (1.5%)', 'BCA信用卡 (1.5%)')}</option>
          <option value="edc_cc_vm">Visa/Master/JCB (2%)</option>
          <option value="edc_cc_amex">Amex (3,25%)</option>
          <option value="edc_dc_bca">${t3('Debit BCA (0,15%)', 'BCA Debit (0.15%)', 'BCA借记卡 (0.15%)')}</option>
          <option value="edc_dc_lain">${t3('Debit Bank Lain (1%)', 'Other Debit (1%)', '其他借记卡 (1%)')}</option>
          <option value="edc_dc_maestro">Maestro (2%)</option>
        </select>
        <div id="mbaWrapBank" style="display:none;">
          <label style="font-size:12px;color:#94a3b8;display:block;margin-bottom:4px;">${t3('Rekening Bank', 'Bank Account', '银行账户')}</label>
          <select id="mbaBank" style="${gaya}">${optBank || `<option value="">${t3('(Belum ada rekening)', '(No bank account)', '（暂无银行账户）')}</option>`}</select>
        </div>
        ${defaultNominal !== null ? `
          <label style="font-size:12px;color:#94a3b8;display:block;margin-bottom:4px;">${esc(labelNominal)}</label>
          <input id="mbaNominal" type="number" min="1" ${maxNominal ? `max="${maxNominal}"` : ''} value="${defaultNominal}" style="${gaya}">
        ` : ''}
        <div style="display:flex;gap:8px;margin-top:6px;">
          <button id="mbaBatal" style="flex:1;padding:10px;border:none;border-radius:8px;background:#334155;color:#e2e8f0;font-weight:700;cursor:pointer;">${t3('Batal', 'Cancel', '取消')}</button>
          <button id="mbaOk" style="flex:1;padding:10px;border:none;border-radius:8px;background:#16a34a;color:#fff;font-weight:700;cursor:pointer;">${t3('Lanjutkan', 'Continue', '继续')}</button>
        </div>
      </div>`;
    document.body.appendChild(ov);
    const selM = $('mbaMetode'), wrapB = $('mbaWrapBank'), selB = $('mbaBank');
    const syncBank = () => { wrapB.style.display = (selM.value !== 'tunai' && db.bank.length > 0) ? 'block' : 'none'; };
    selM.onchange = syncBank;
    syncBank();
    const selesai = val => { ov.remove(); resolve(val); };
    $('mbaBatal').onclick = () => selesai(null);
    $('mbaOk').onclick = () => {
      const metode = selM.value;
      const bankId = metode === 'tunai' ? null : (selB.value || null);
      if (metode !== 'tunai' && db.bank.length > 0 && !bankId) return flash('Pilih rekening bank terlebih dahulu', 'err');
      let nominal = defaultNominal;
      if (defaultNominal !== null) {
        nominal = +($('mbaNominal').value) || 0;
        if (nominal <= 0) return flash('Nominal harus lebih dari 0', 'err');
      }
      selesai({ metode, bankId, nominal });
    };
  });
}

function cariPelangganLokal(nama, telp) {
  let p = null;
  if (telp) p = db.pelanggan.find(x => x.telp === telp);
  if (!p && nama) p = db.pelanggan.find(x => (x.nama || '').toLowerCase() === nama.toLowerCase());
  return p || null;
}

// Identitas toko: pengaturan dari database, dilengkapi nilai bawaan bila kolom kosong
function getToko() {
  const tk = currentTenant.toko || {};
  const s = db.settings || {};
  const t = { ...TOKO_DEFAULT, syarat_singkat: TOKO_DEFAULT.syaratSingkat };
  if (tk.nama_toko) t.nama = tk.nama_toko;
  if (tk.alamat) t.alamat = tk.alamat;
  if (tk.no_wa) t.telp = tk.no_wa;
  if (tk.footer_struk) t.footer = tk.footer_struk;
  if (tk.syarat_wa) t.syarat = tk.syarat_wa;
  if (tk.syarat_singkat) t.syarat_singkat = tk.syarat_singkat;
  Object.keys(s).forEach(k => { if (s[k] !== null && s[k] !== undefined && s[k] !== '') t[k] = s[k]; });
  return t;
}

function emailDariInput(input) {
  const v = (input || '').trim().toLowerCase();
  return v.includes('@') ? v : (v + '@tokoseiko.com');
}

function terapkanIdentitasToko() {
  const t = getToko();
  const nama = t.nama || 'HoroPOS';
  document.title = '⌚ ' + nama;
  if ($('hdrTokoNama')) $('hdrTokoNama').textContent = nama.toUpperCase();
}

async function muatProfilDanToko(userId) {
  const { data: profil, error: e1 } = await supabaseClient
    .from('profil_user')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (e1) throw new Error(t3('Gagal membaca profil user: ', 'Failed to read user profile: ', '读取用户资料失败：') + e1.message);
  if (!profil) throw new Error(t3('Akun ini belum terdaftar di tabel profil_user. Hubungi admin.', 'This account is not registered in profil_user. Please contact admin.', '该账号尚未在 profil_user 表中注册，请联系管理员。'));
  if (profil.aktif === false) throw new Error(t3('Akun Anda sedang dinonaktifkan.', 'Your account is currently disabled.', '您的账号已被停用。'));

  const { data: toko, error: e2 } = await supabaseClient
    .from('toko')
    .select('*')
    .eq('id', profil.toko_id)
    .single();
  if (e2 || !toko) throw new Error(t3('Data toko tidak ditemukan.', 'Store data not found.', '未找到门店数据。'));
  if (toko.aktif === false) throw new Error(t3('Akses toko sedang dinonaktifkan. Hubungi pengelola.', 'Store access is currently disabled. Contact administrator.', '门店访问已被停用，请联系管理员。'));

  if (toko.masa_aktif_sampai && new Date(toko.masa_aktif_sampai) < new Date()) {
    const tglExp = new Date(toko.masa_aktif_sampai).toLocaleDateString(getDateLocale(), { day: 'numeric', month: 'long', year: 'numeric' });
    throw new Error(t3(`Masa langganan toko (${toko.nama_toko}) berakhir pada ${tglExp}. Silakan perpanjang langganan.`, `Store subscription (${toko.nama_toko}) expired on ${tglExp}. Please renew your subscription.`, `门店（${toko.nama_toko}）订阅已于 ${tglExp} 到期，请续费。`));
  }

  const { data: peng } = await supabaseClient
    .from('pengaturan_toko')
    .select('*')
    .eq('toko_id', profil.toko_id)
    .maybeSingle();

  currentTenant = { toko_id: profil.toko_id, toko, profil, pengaturan: peng || null };
  if (peng) {
  localStorage.removeItem('ta_wa_api_token');
  localStorage.removeItem('ta_tg_token');
  localStorage.setItem('ta_wa_api_aktif', peng.wa_api_aktif ? '1' : '0');
  localStorage.setItem('ta_tg_aktif', peng.tg_aktif ? '1' : '0');
}
  terapkanIdentitasToko();
  return currentTenant;
}

// === ROLE ===
const getRole = () => sessionStorage.getItem('ta_role');
const isPemilik = () => getRole() === 'pemilik';
const isAdmin = () => ['admin', 'pemilik'].includes(getRole());
const isKasir = () => getRole() === 'kasir';

// === MODE HAPUS TERKUNCI OTP TELEGRAM (HANYA DI MEMORI) ===
window._modeHapus = { aktif: false, expiresAt: 0, timer: null };

function isModeHapusAktif() {
  return !!(window._modeHapus && window._modeHapus.aktif && Date.now() < window._modeHapus.expiresAt);
}

function pesanModeHapusTerkunci() {
  return t3(
    'Mode Hapus terkunci. Buka lewat tombol 🔒 Mode Hapus (OTP Telegram).',
    'Delete Mode is locked. Unlock via 🔒 Delete Mode (Telegram OTP).',
    '删除模式已锁定。请通过 🔒 删除模式（Telegram 验证码）解锁。'
  );
}

function formatSisaModeHapus(ms) {
  const totalDetik = Math.max(0, Math.ceil(ms / 1000));
  const menit = String(Math.floor(totalDetik / 60)).padStart(2, '0');
  const detik = String(totalDetik % 60).padStart(2, '0');
  return `${menit}:${detik}`;
}

function updateTombolModeHapus() {
  const btn = $('btnModeHapus');
  if (!btn) return;
  const loggedIn = !!getRole();
  btn.style.display = loggedIn ? '' : 'none';
  if (!loggedIn) return;

  if (isModeHapusAktif()) {
    const sisa = formatSisaModeHapus(window._modeHapus.expiresAt - Date.now());
    btn.textContent = `🔓 ${t3('Mode Hapus', 'Delete Mode', '删除模式')} (${sisa})`;
    btn.style.background = '#dc2626';
    btn.style.color = '#ffffff';
    btn.style.border = '1px solid #fca5a5';
    btn.title = t3('Klik untuk mengunci kembali Mode Hapus', 'Click to lock Delete Mode again', '点击重新锁定删除模式');
  } else {
    btn.textContent = `🔒 ${t3('Mode Hapus', 'Delete Mode', '删除模式')}`;
    btn.style.background = 'rgba(255,255,255,0.14)';
    btn.style.color = '#ffffff';
    btn.style.border = '1px solid rgba(255,255,255,0.25)';
    btn.title = t3('Buka Mode Hapus dengan OTP Telegram Pemilik', 'Unlock Delete Mode with Owner Telegram OTP', '使用店主 Telegram 验证码解锁删除模式');
  }
}

function kunciModeHapus(diam = false, karenaHabis = false) {
  if (window._modeHapus && window._modeHapus.timer) {
    clearInterval(window._modeHapus.timer);
  }
  // Cabut izin di server (non-blocking) agar unlocked_until langsung dihapus
  try {
    if (typeof supabaseClient !== 'undefined' && supabaseClient) {
      supabaseClient.functions.invoke('otp-mode-hapus', { body: { action: 'lock' } }).catch(() => {});
    }
  } catch (_) { }
  window._modeHapus = { aktif: false, expiresAt: 0, timer: null };
  updateTombolModeHapus();
  if (diam && typeof renderDaftarJualHariIni === 'function') renderDaftarJualHariIni();
  if (!diam) {
    if (typeof render === 'function') render();
    if (karenaHabis) {
      flash(t3(
        'Waktu Mode Hapus habis. Tombol hapus otomatis dikunci kembali.',
        'Delete Mode expired. Delete buttons are automatically locked again.',
        '删除模式时间已到，删除按钮已自动重新锁定。'
      ), 'err');
    } else {
      flash(t3(
        'Mode Hapus dikunci kembali.',
        'Delete Mode locked again.',
        '删除模式已重新锁定。'
      ));
    }
  }
}

function aktifkanModeHapus(durasiDetik = 300) {
  if (window._modeHapus && window._modeHapus.timer) {
    clearInterval(window._modeHapus.timer);
  }
  const durasi = Math.max(10, Number(durasiDetik) || 300);
  window._modeHapus = {
    aktif: true,
    expiresAt: Date.now() + durasi * 1000,
    timer: null
  };
  window._modeHapus.timer = setInterval(() => {
    if (!isModeHapusAktif()) {
      kunciModeHapus(false, true);
    } else {
      updateTombolModeHapus();
    }
  }, 1000);
  updateTombolModeHapus();
  tutupModalModeHapus();
  if (typeof render === 'function') render();
  const menit = Math.round(durasi / 60);
  flash(t3(
    `Mode Hapus dibuka selama ${menit} menit. Hati-hati saat menghapus data!`,
    `Delete Mode unlocked for ${menit} minutes. Be careful when deleting data!`,
    `删除模式已解锁 ${menit} 分钟。删除数据时请务必小心！`
  ));
}

function klikTombolModeHapus() {
  if (isModeHapusAktif()) {
    kunciModeHapus(false, false);
  } else {
    bukaModalModeHapus();
  }
}

function bukaModalModeHapus() {
  const modal = $('modalModeHapus');
  if (!modal) return;
  if ($('mhTitle')) $('mhTitle').textContent = `🔒 ${t3('Buka Mode Hapus', 'Unlock Delete Mode', '解锁删除模式')}`;
  if ($('mhDesc')) $('mhDesc').textContent = t3(
    'Kirim kode OTP 6 digit ke Telegram Pemilik untuk membuka tombol hapus sementara.',
    'Send a 6-digit OTP code to Owner Telegram to temporarily unlock delete buttons.',
    '向店主 Telegram 发送 6 位验证码以临时解锁删除按钮。'
  );
  if ($('btnKirimOtpModeHapus')) {
    $('btnKirimOtpModeHapus').textContent = `📩 ${t3('Kirim Kode ke Telegram Pemilik', 'Send Code to Owner Telegram', '发送验证码到店主 Telegram')}`;
    $('btnKirimOtpModeHapus').disabled = false;
  }
  if ($('mhLabelKode')) $('mhLabelKode').textContent = t3('Kode OTP (6 Digit)', 'OTP Code (6 Digits)', '验证码（6位数字）');
  if ($('btnBatalModeHapus')) $('btnBatalModeHapus').textContent = t3('Batal', 'Cancel', '取消');
  if ($('btnVerifOtpModeHapus')) {
    $('btnVerifOtpModeHapus').textContent = `🔓 ${t3('Verifikasi & Buka Mode Hapus', 'Verify & Unlock Delete Mode', '验证并解锁删除模式')}`;
    $('btnVerifOtpModeHapus').disabled = false;
  }
  if ($('mhStatus')) { $('mhStatus').textContent = ''; $('mhStatus').style.color = '#475569'; }
  if ($('inputOtpModeHapus')) $('inputOtpModeHapus').value = '';
  modal.style.display = 'flex';
}

function tutupModalModeHapus() {
  const modal = $('modalModeHapus');
  if (modal) modal.style.display = 'none';
}

async function kirimOtpModeHapus() {
  const btn = $('btnKirimOtpModeHapus');
  const statusEl = $('mhStatus');
  if (!supabaseClient) return;
  if (btn) btn.disabled = true;
  if (statusEl) {
    statusEl.style.color = '#2563eb';
    statusEl.textContent = t3('Mengirim kode ke Telegram Pemilik...', 'Sending code to Owner Telegram...', '正在向店主 Telegram 发送验证码...');
  }
  try {
    const { data, error } = await supabaseClient.functions.invoke('otp-mode-hapus', {
      body: { action: 'request' }
    });
    if (error || !data?.ok) {
      const msg = data?.error || data?.message || error?.message || t3('Gagal mengirim kode OTP.', 'Failed to send OTP code.', '发送验证码失败。');
      if (statusEl) { statusEl.style.color = '#dc2626'; statusEl.textContent = msg; }
      return;
    }
    if (statusEl) {
      statusEl.style.color = '#16a34a';
      statusEl.textContent = data.message || t3('Kode OTP berhasil dikirim ke Telegram Pemilik.', 'OTP code sent to Owner Telegram.', '验证码已成功发送到店主 Telegram。');
    }
    if ($('inputOtpModeHapus')) $('inputOtpModeHapus').focus();
  } catch (e) {
    if (statusEl) {
      statusEl.style.color = '#dc2626';
      statusEl.textContent = e?.message || t3('Gagal mengirim kode OTP.', 'Failed to send OTP code.', '发送验证码失败。');
    }
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function verifikasiOtpModeHapus() {
  const input = $('inputOtpModeHapus');
  const btn = $('btnVerifOtpModeHapus');
  const statusEl = $('mhStatus');
  const kode = (input?.value || '').replace(/\D/g, '').trim();
  if (!/^\d{6}$/.test(kode)) {
    if (statusEl) {
      statusEl.style.color = '#dc2626';
      statusEl.textContent = t3('Masukkan 6 digit kode OTP angka.', 'Enter a 6-digit numeric OTP code.', '请输入 6 位数字验证码。');
    }
    return;
  }
  if (!supabaseClient) return;
  if (btn) btn.disabled = true;
  if (statusEl) {
    statusEl.style.color = '#2563eb';
    statusEl.textContent = t3('Memverifikasi kode OTP...', 'Verifying OTP code...', '正在验证验证码...');
  }
  try {
    let { data, error } = await supabaseClient.functions.invoke('otp-mode-hapus', {
      body: { action: 'verify', kode }
    });
    if (error && !data && error.context && typeof error.context.json === 'function') {
      try { data = await error.context.json(); } catch (_) { }
    }
    if (error || !data?.ok) {
      const msg = data?.error || data?.message || error?.message || t3('Kode OTP salah atau kadaluarsa.', 'Invalid or expired OTP code.', '验证码错误或已过期。');
      if (statusEl) { statusEl.style.color = '#dc2626'; statusEl.textContent = msg; }
      return;
    }
    aktifkanModeHapus(data.durasi_detik || 300);
  } catch (e) {
    if (statusEl) {
      statusEl.style.color = '#dc2626';
      statusEl.textContent = e?.message || t3('Verifikasi OTP gagal.', 'OTP verification failed.', '验证码验证失败。');
    }
  } finally {
    if (btn) btn.disabled = false;
  }
}

function tentukanRole(authUser, username) {
  const meta = authUser?.app_metadata?.role;
  if (['pemilik', 'admin', 'kasir'].includes(meta)) return meta;
  if (username === 'pemilik') return 'pemilik';
  if (username === 'admin') return 'admin';
  return 'kasir';
}

function applyRoleUI() {
  const r = getRole();
  updateTombolModeHapus();
  pasangUIHitungStok();
  aturTombolHitungStok();
  if (isPemilik()) pasangUIPembelian();
  if (isAdmin()) pasangUIBebanBulanan();
  const boleh = MENU_BY_ROLE[r] || [];
  SEMUA_MENU.forEach(m => {
    const b = document.querySelector(`button[onclick="bukaMenu('${m}')"]`);
    if (b) b.style.display = (m === 'akuntansi' ? r === 'pemilik' : boleh.includes(m)) ? 'flex' : 'none';
  });
  const tampil = (id, kondisi) => { const el = $(id); if (el) el.style.display = kondisi ? 'block' : 'none'; };
  tampil('cardAuditTrail', r === 'pemilik');
  ['wrapHargaBeliProduk', 'wrapHargaBeliBaterai', 'wrapHargaBeliRestock', 'wrapHargaBeliSparePart'].forEach(id => tampil(id, r === 'pemilik'));
  ['cardTambahBaterai', 'cardTambahSparePart'].forEach(id => tampil(id, r !== 'kasir'));
  document.body.classList.toggle('role-kasir', r === 'kasir');
  document.body.classList.toggle('role-admin', r === 'admin' || r === 'pemilik');
  if (typeof sembunyikanDropdownGaransi === 'function') sembunyikanDropdownGaransi();
}

// Otorisasi admin/pemilik: meminta username+password, lalu MENJALANKAN RPC yang
// butuh hak admin/pemilik lewat sesi login admin yang sesungguhnya (bukan sekadar
// menandai boolean di browser). Ini penting karena RPC di server memeriksa role dari
// JWT pemanggil -- menyetujui secara lokal tidak akan mengubah apa pun di server.
function _otoLang() {
  const raw = (localStorage.getItem('ta_lang') || 'id').toLowerCase();
  return raw.startsWith('zh') ? 'zh' : (raw.startsWith('en') ? 'en' : 'id');
}

function _otoTerjemahAlasan(alasan) {
  const l = _otoLang();
  let t = String(alasan || '');
  if (l === 'id') return t;
  const map = l === 'zh' ? [
    [/Diskon\s+Rp\s*([\d.,]+)\s+melebihi batas kasir\s*\(maks\s+Rp\s*([\d.,]+)\)/i, '折扣 Rp $1 超出收银员权限（最高 Rp $2）'],
    [/Diskon\s+([\d.,]+)\s*%\s+melebihi batas kasir\s*\(maks\s+([\d.,]+)\s*%\)/i, '折扣 $1% 超出收银员权限（最高 $2%）'],
    [/Garansi produk nota\s+(\S+)\s+sudah habis,\s*butuh persetujuan (?:Admin\/)?Pemilik/i, '单据 $1 的商品保修已过期，需要店主授权'],
    [/Klaim\/diskon harga baterai harus diproses oleh (?:Admin atau )?Pemilik/i, '电池保修/折扣必须由店主授权处理'],
    [/part\/baterai gratis tanpa jasa/i, '免工费赠送配件/电池需店主授权']
  ] : [
    [/Diskon\s+Rp\s*([\d.,]+)\s+melebihi batas kasir\s*\(maks\s+Rp\s*([\d.,]+)\)/i, 'Discount Rp $1 exceeds cashier limit (max Rp $2)'],
    [/Diskon\s+([\d.,]+)\s*%\s+melebihi batas kasir\s*\(maks\s+([\d.,]+)\s*%\)/i, 'Discount $1% exceeds cashier limit (max $2%)'],
    [/Garansi produk nota\s+(\S+)\s+sudah habis,\s*butuh persetujuan (?:Admin\/)?Pemilik/i, 'Product warranty on receipt $1 has expired, Owner approval required'],
    [/Klaim\/diskon harga baterai harus diproses oleh (?:Admin atau )?Pemilik/i, 'Battery warranty/discount must be approved by Owner'],
    [/part\/baterai gratis tanpa jasa/i, 'Free parts/battery without service fee requires Owner approval']
  ];
  map.forEach(([rgx, rep]) => { t = t.replace(rgx, rep); });
  return t;
}

function mintaOtorisasiModal(alasan, opts = {}) {
  const ownerOnly = !!opts?.ownerOnly;
  return new Promise(resolve => {
    let ov = $('modalOtorisasi');
    if (ov) ov.remove();
    const l = _otoLang();
    const txt = ownerOnly ? {
      id: { title: '🔒 OTORISASI KHUSUS PEMILIK', user: 'Username Pemilik', userPh: 'pemilik', pass: 'Password (tersembunyi)', batal: 'Batal', ok: 'Verifikasi' },
      en: { title: '🔒 OWNER-ONLY AUTHORIZATION', user: 'Owner Username', userPh: 'owner', pass: 'Password (hidden)', batal: 'Cancel', ok: 'Verify' },
      zh: { title: '🔒 仅限店主授权', user: '店主用户名', userPh: '店主', pass: '密码（已隐藏）', batal: '取消', ok: '验证' }
    }[l] : {
      id: { title: '🔒 OTORISASI ADMIN / PEMILIK', user: 'Username', userPh: 'admin / pemilik', pass: 'Password (tersembunyi)', batal: 'Batal', ok: 'Verifikasi' },
      en: { title: '🔒 ADMIN / OWNER AUTHORIZATION', user: 'Username', userPh: 'admin / owner', pass: 'Password (hidden)', batal: 'Cancel', ok: 'Verify' },
      zh: { title: '🔒 管理员 / 店主授权', user: '用户名', userPh: '管理员 / 店主', pass: '密码（已隐藏）', batal: '取消', ok: '验证' }
    }[l];
    ov = document.createElement('div');
    ov.id = 'modalOtorisasi';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.82);z-index:9800;display:flex;align-items:center;justify-content:center;padding:16px;';
    const gaya = 'width:100%;box-sizing:border-box;padding:10px;border:1px solid #334155;border-radius:8px;background:#0f172a;color:#f8fafc;font-size:14px;margin-bottom:10px;';
    ov.innerHTML = `
      <div style="background:#1e293b;color:#f8fafc;border:1px solid #fbbf24;border-radius:12px;max-width:380px;width:100%;padding:16px;box-shadow:0 12px 30px rgba(0,0,0,.6);">
        <h3 style="margin:0 0 6px;color:#fbbf24;font-size:14px;">${txt.title}</h3>
        <div style="font-size:12px;color:#cbd5e1;margin-bottom:12px;line-height:1.4;">${esc(_otoTerjemahAlasan(alasan))}</div>
        <label style="font-size:12px;color:#94a3b8;display:block;margin-bottom:4px;">${txt.user}</label>
        <input id="otoUser" placeholder="${txt.userPh}" autocomplete="off" autocapitalize="none" style="${gaya}">
        <label style="font-size:12px;color:#94a3b8;display:block;margin-bottom:4px;">${txt.pass}</label>
        <input id="otoPass" type="password" placeholder="••••••••" autocomplete="new-password" style="${gaya}">
        <div style="display:flex;gap:8px;margin-top:6px;">
          <button id="otoBatal" style="flex:1;padding:10px;border:none;border-radius:8px;background:#334155;color:#e2e8f0;font-weight:700;cursor:pointer;">${txt.batal}</button>
          <button id="otoOk" style="flex:1;padding:10px;border:none;border-radius:8px;background:#fbbf24;color:#0f172a;font-weight:700;cursor:pointer;">${txt.ok}</button>
        </div>
      </div>`;
    document.body.appendChild(ov);
    const selesai = val => { ov.remove(); resolve(val); };
    const kirim = () => {
      const u = ($('otoUser').value || '').trim().toLowerCase();
      const p = $('otoPass').value || '';
      if (!u || !p) return flash(t3('Username dan password wajib diisi', 'Username and password are required', '必须填写用户名和密码'), 'err');
      selesai({ u, p });
    };
    $('otoBatal').onclick = () => selesai(null);
    $('otoOk').onclick = kirim;
    $('otoPass').addEventListener('keypress', e => { if (e.key === 'Enter') kirim(); });
    $('otoUser').focus();
  });
}

async function panggilRpcDenganOtorisasi(alasan, rpcName, args, opts = {}) {
  const ownerOnly = !!opts?.ownerOnly;
  const l = _otoLang();
  const msg = {
    id: { batal: 'Dibatalkan', noLib: 'Library Supabase tidak ditemukan', failLogin: 'Login otorisasi gagal: ', wrongStore: 'Akun otorisasi bukan dari toko ini', notAdmin: ' bukan Admin/Pemilik', notOwner: ' bukan Pemilik (override ini khusus Pemilik)' },
    en: { batal: 'Cancelled', noLib: 'Supabase library not found', failLogin: 'Authorization login failed: ', wrongStore: 'Authorization account does not belong to this store', notAdmin: ' is not an Admin/Owner', notOwner: ' is not an Owner (this override is Owner-only)' },
    zh: { batal: '已取消', noLib: '未找到 Supabase 库', failLogin: '授权登录失败：', wrongStore: '该授权账号不属于本店', notAdmin: ' 不是管理员/店主', notOwner: ' 不是店主（此特批仅限店主）' }
  }[l];

  const kred = await mintaOtorisasiModal(alasan, { ownerOnly });
  if (!kred) return { data: null, error: { message: msg.batal } };
  const { u, p } = kred;

  const lib = window.supabase;
  if (!lib || !lib.createClient) return { data: null, error: { message: msg.noLib } };
  const tmp = lib.createClient(supabaseClient.supabaseUrl, supabaseClient.supabaseKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  try {
    const { data: sesi, error: loginErr } = await tmp.auth.signInWithPassword({ email: emailDariInput(u), password: p });
    if (loginErr) return { data: null, error: { message: msg.failLogin + loginErr.message } };
    const { data: profOto } = await tmp.from('profil_user').select('role, toko_id').eq('user_id', sesi.user.id).maybeSingle();
    const role = profOto?.role || tentukanRole(sesi.user, u);
    if (profOto && currentTenant.toko_id && profOto.toko_id !== currentTenant.toko_id) return { data: null, error: { message: msg.wrongStore } };
    if (ownerOnly) {
      if (role !== 'pemilik') return { data: null, error: { message: u + msg.notOwner } };
    } else if (role !== 'admin' && role !== 'pemilik') {
      return { data: null, error: { message: u + msg.notAdmin } };
    }

    const hasil = await tmp.rpc(rpcName, args);
    await catatLog('OTORISASI', `${alasan} - diproses oleh ${u}`);
    return hasil;
  } finally {
    try { await tmp.auth.signOut({ scope: 'local' }); } catch (_) { }
  }
}

// Mengisi field harga_beli pada db.produk/db.sparePart/db.stokBaterai dari tabel
// modal_barang, HANYA untuk admin/pemilik (get_modal_batch menolak role lain).
async function muatModalBarang() {
  try {
    const [p, sp, sb] = await Promise.all([
      isPemilik() ? supabaseClient.rpc('get_modal_batch', { p_tipe: 'produk' }) : Promise.resolve({ data: [] }),
      isPemilik() ? supabaseClient.rpc('get_modal_batch', { p_tipe: 'sparepart' }) : Promise.resolve({ data: [] }),
      isPemilik() ? supabaseClient.rpc('get_modal_batch', { p_tipe: 'stok_baterai' }) : Promise.resolve({ data: [] })
    ]);
    const map = rows => { const m = {}; (rows || []).forEach(r => { m[r.item_id] = r.harga_beli; }); return m; };
    const mp = map(p.data), msp = map(sp.data), msb = map(sb.data);
    db.produk.forEach(x => { x.harga_beli = mp[x.id] || 0; });
    db.sparePart.forEach(x => { x.harga_beli = msp[x.id] || 0; });
    db.stokBaterai.forEach(x => { x.harga_beli = msb[x.id] || 0; });
  } catch (e) { console.error('Gagal memuat modal barang:', e); }
}

// Simpan satu nilai modal lewat RPC (hanya admin/pemilik, lihat migrasi_1_modal_barang.sql)
async function simpanModal(tipe, itemId, hargaBeli) {
  const { error } = await supabaseClient.rpc('set_modal', { p_tipe: tipe, p_item_id: itemId, p_harga_beli: hargaBeli });
  if (error) throw error;
}

// Hitungan stok yang dikirim kasir hari ini (khusus admin/pemilik),
// dipakai renderAuditGlobal() untuk cross-check Sistem vs Kasir vs Admin.
db.auditDraftHariIni = {};
async function muatAuditDraftHariIni() {
  try {
    const { data, error } = await supabaseClient.rpc('get_audit_draft_hari_ini');
    if (error) throw error;
    const map = {};
    (data || []).forEach(r => { map[`${r.tipe}_${r.item_id}`] = r; });
    db.auditDraftHariIni = map;
  } catch (e) { console.error('Gagal memuat hitungan kasir:', e); db.auditDraftHariIni = {}; }
}
// 'baterai' dipakai sebagai kunci tampilan lama di renderAuditGlobal, tapi di
// database (audit_draft/modal_barang) tipe baterai selalu 'stok_baterai'.
const tipeDb = t => t === 'baterai' ? 'stok_baterai' : t;

// === CACHE FOTO PRODUK (agar tidak ditarik ulang tiap refresh & hemat egress) ===
let produkFotoCache = {};
let fotoSudahDimuat = false;

// Helper paginasi otomatis agar >1.000 baris tetap terambil penuh
async function ambilSemuaHalaman(tabel, select = '*', urut = null, asc = true, pageSize = 1000) {
  let semua = [], from = 0;
  while (true) {
    let q = supabaseClient.from(tabel).select(select).range(from, from + pageSize - 1);
    if (urut) q = q.order(urut, { ascending: asc });
    const { data, error } = await q;
    if (error) return { data: null, error };
    const rows = data || [];
    semua = semua.concat(rows);
    if (rows.length < pageSize) break;
    from += pageSize;
  }
  return { data: semua, error: null };
}

// === AMBIL DATA DARI CLOUD (HEMAT EGRESS + DUKUNG >1.000 PRODUK) ===
// === CACHE BERSAMA LAPORAN KEUANGAN (30 detik, kunci: toko_id|bulan|tahun|nama) ===
window.__cacheKeu = window.__cacheKeu || {};
window.__resetCacheKeuangan = function () { window.__cacheKeu = {}; };
window.__ambilCacheKeu = function (nama, bln, thn, buatQuery) {
  const kunci = [currentTenant.toko_id || '-', bln, thn, nama].join('|');
  const c = window.__cacheKeu[kunci];
  if (c && Date.now() - c.t < 30000) return c.p;
  const p = Promise.resolve(buatQuery()).then(res => {
    if (res && res.error) delete window.__cacheKeu[kunci];
    return res;
  });
  window.__cacheKeu[kunci] = { t: Date.now(), p };
  return p;
};

async function tarikSemuaData(muatFoto = false) {
  if (!supabaseClient) return;
  if (typeof window.__resetCacheKeuangan === 'function') window.__resetCacheKeuangan();
  try {
    const ambil = (tabel, select = '*', urut, asc = true, limit) => {
      let q = supabaseClient.from(tabel).select(select);
      if (urut) q = q.order(urut, { ascending: asc });
      if (limit) q = q.limit(limit);
      return q;
    };
    const perluFoto = muatFoto || !fotoSudahDimuat;
        const KOLOM_PRODUK = perluFoto
      ? 'id,nama,merek,barcode,harga_jual,stok,foto,diskon_persen,harga_promo,promo_sampai,updated_at'
      : 'id,nama,merek,barcode,harga_jual,stok,diskon_persen,harga_promo,promo_sampai,updated_at';
    const KOLOM_SPAREPART = 'id,nama,kategori,harga_jual,harga_servis,stok,min_stok,updated_at';
    const KOLOM_BATERAI = 'id,tipe,harga_jual,harga_khusus,harga_servis,stok,min_stok,updated_at';
    const hasil = await Promise.all([
      supabaseClient.from('settings').select('*').eq('id', 'toko').maybeSingle(),
      ambilSemuaHalaman('produk', KOLOM_PRODUK, 'nama'),
      ambilSemuaHalaman('sparepart', KOLOM_SPAREPART, 'nama'),
      ambilSemuaHalaman('stok_baterai', KOLOM_BATERAI, 'tipe'),
      ambil('jual', '*, jual_items(*)', 'waktu', false, 500),
      ambil('servis', '*, servis_parts(*), servis_baterai(*)', 'waktu', false, 500),
      ambil('baterai', '*', 'waktu', false, 500),
      ambil('kas', '*', 'waktu', false, 1000),
      ambilSemuaHalaman('pelanggan', '*', 'nama'),
      ambil('bank'), ambil('supplier'),
      ambil('pembelian', '*', 'waktu', false, 300),
      ambil('audit_barang', '*', 'waktu', false, 300),
      ambil('audit_log', '*', 'waktu', false, 500),
      ambil('beban_tetap', '*', 'nama'),
      ambil('absensi_karyawan', '*', 'tanggal', false, 300),
      ambil('komisi_karyawan', '*', 'waktu', false, 300),
      isPemilik() ? ambil('profil_user', '*', 'username', true, 100) : Promise.resolve({ data: [], error: null }),
      ambil('pemakaian_baterai_gratis', '*', 'created_at', false, 500)
    ]);
    hasil.forEach(r => { if (r.error) console.error('Gagal tarik data:', r.error.message); });
    const [set, p, sp, sb, j, s, b, k, pel, bnk, sup, pem, aud, alog, bbt, abs, kom, profKar, batGratis] = hasil;
    const pakai = (r, lama) => (r.error ? lama : (r.data || []));

    if (set.data) db.settings = set.data;
    const prodBaru = pakai(p, db.produk);
    if (perluFoto && !p.error) {
      fotoSudahDimuat = true;
      prodBaru.forEach(x => { if (x.foto) produkFotoCache[x.id] = x.foto; });
    } else {
      prodBaru.forEach(x => { if (!x.foto && produkFotoCache[x.id]) x.foto = produkFotoCache[x.id]; });
    }
    db.produk = prodBaru;
    db.sparePart = pakai(sp, db.sparePart);
    db.stokBaterai = pakai(sb, db.stokBaterai);
    db.jual = j.error ? db.jual : (j.data || []).map(x => ({ ...x, items: x.jual_items || [] }));
    db.servis = s.error ? db.servis : (s.data || []).map(x => ({ ...x, parts: x.servis_parts || [], baterai: x.servis_baterai || [] }));
    db.baterai = pakai(b, db.baterai);
    db.kas = pakai(k, db.kas);
    db.pelanggan = pakai(pel, db.pelanggan);
    db.bank = pakai(bnk, db.bank);
    db.supplier = pakai(sup, db.supplier);
    db.pembelian = pakai(pem, db.pembelian);
    db.auditBarang = pakai(aud, db.auditBarang);
    db.auditLog = pakai(alog, db.auditLog);
    db.bebanTetap = pakai(bbt, db.bebanTetap);
    db.absensi = pakai(abs, db.absensi || []);
    db.komisi = pakai(kom, db.komisi || []);
    db.bateraiGratis = pakai(batGratis, db.bateraiGratis || []);
    db.profilKaryawan = pakai(profKar, db.profilKaryawan || []);
    if (isAdmin()) { await muatModalBarang(); await muatAuditDraftHariIni(); }
    render();
    if ($('pSerial') && !$('pId')?.value && (!$('pSerial').value || /^(?:sas|HPos)\d+$/i.test($('pSerial').value.trim()))) {
    $('pSerial').value = generateNextBarcodeSas();
    }
  } catch (e) { console.error('Gagal tarik data:', e); }
}

// === REAL-TIME SYNC ===
function jadwalRefresh() { clearTimeout(refreshTimer); refreshTimer = setTimeout(tarikSemuaData, 800); }

let sesiCheckTimer = null;
let sedangKickSesi = false;

async function daftarkanSesiTunggal(userId) {
  if (!userId || !supabaseClient) return;
  try {
    await supabaseClient.auth.signOut({ scope: 'others' });
  } catch (_) { }
  const token = genId('SES');
  localStorage.setItem('ta_session_token', token);
  localStorage.setItem('ta_uid', userId);
  sessionStorage.setItem('ta_session_token', token);
  sessionStorage.setItem('ta_uid', userId);
  try {
    const payloadSesi = {
      user_id: userId,
      session_token: token,
      device_info: (navigator.userAgent || '').slice(0, 120),
      updated_at: nowISO()
    };
    if (currentTenant.toko_id) payloadSesi.toko_id = currentTenant.toko_id;
    const { error } = await supabaseClient.from('sesi_aktif').upsert(payloadSesi);
    if (error) console.warn('Gagal simpan sesi_aktif:', error.message);
  } catch (e) { console.warn('Tabel sesi_aktif belum dibuat:', e.message); }
}

async function verifikasiSesiTunggal() {
  if (sedangKickSesi || !supabaseClient) return true;
  const uid = localStorage.getItem('ta_uid') || sessionStorage.getItem('ta_uid');
  const lokal = localStorage.getItem('ta_session_token') || sessionStorage.getItem('ta_session_token');
  if (!uid || !lokal) return true;
  try {
    const { data, error } = await supabaseClient.from('sesi_aktif').select('session_token').eq('user_id', uid).maybeSingle();
    if (error || !data) return true;
    if (data.session_token && data.session_token !== lokal) {
      sedangKickSesi = true;
      alert(t3('⚠️ Akun ini baru saja login di perangkat lain.\nAnda akan dikeluarkan demi keamanan.', '⚠️ This account just logged in on another device.\nYou will be signed out for security.', '⚠️ 该账号刚刚在其他设备登录。\n为保障安全，您将被退出登录。'));
      await logout(true);
      sedangKickSesi = false;
      return false;
    }
  } catch (_) { }
  return true;
}

function mulaiPantauSesi() {
  if (sesiCheckTimer) clearInterval(sesiCheckTimer);
  sesiCheckTimer = setInterval(() => {
    if (sessionStorage.getItem('ta_logged') === '1') verifikasiSesiTunggal();
  }, 10000);
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && sessionStorage.getItem('ta_logged') === '1') {
    verifikasiSesiTunggal();
  }
});

function setupRealtime() {
  if (!supabaseClient) return;
  if (realtimeChannel) supabaseClient.removeChannel(realtimeChannel);
  realtimeChannel = supabaseClient.channel('realtime-db');
  ['produk', 'sparepart', 'stok_baterai', 'jual', 'servis', 'baterai', 'kas', 'pelanggan'].forEach(t => {
    realtimeChannel.on('postgres_changes', { event: '*', schema: 'public', table: t }, jadwalRefresh);
  });
  // Pantau sesi_aktif secara realtime: jika perangkat lain login, langsung tendang!
  const uid = localStorage.getItem('ta_uid') || sessionStorage.getItem('ta_uid');
  if (uid) {
    realtimeChannel.on('postgres_changes', {
      event: '*', schema: 'public', table: 'sesi_aktif', filter: `user_id=eq.${uid}`
    }, payload => {
      const baru = payload?.new?.session_token;
      const lokal = localStorage.getItem('ta_session_token') || sessionStorage.getItem('ta_session_token');
      if (baru && lokal && baru !== lokal && !sedangKickSesi) {
        sedangKickSesi = true;
        alert(t3('⚠️ Akun ini baru saja login di perangkat lain.\nAnda akan dikeluarkan demi keamanan.', '⚠️ This account just logged in on another device.\nYou will be signed out for security.', '⚠️ 该账号刚刚在其他设备登录。\n为保障安全，您将被退出登录。'));
        logout(true).finally(() => { sedangKickSesi = false; });
      }
    });
  }
  realtimeChannel.subscribe();
  mulaiPantauSesi();
}

// === LOGIN & LOGOUT ===
async function login() {
  const btn = document.querySelector('#loginOverlay button');
  const setErr = m => { const el = $('loginErr'); if (el) el.textContent = m; };
  const lang = localStorage.getItem('ta_lang') || 'id';
  const tLogin = (id, en, zh) => lang === 'en' ? en : (lang === 'zh' ? zh : id);

  setErr('');
  if (typeof supabaseClient === 'undefined' || !supabaseClient) {
    return setErr(tLogin('Koneksi database belum siap. Muat ulang halaman.', 'Database connection not ready. Please reload.', '数据库连接未就绪，请刷新页面。'));
  }

  const user = txt('loginUser').toLowerCase();
  const pass = $('pinInput')?.value || '';
  if (!user || !pass) {
    return setErr(tLogin('Username dan Password wajib diisi!', 'Username and Password are required!', '请输入用户名和密码！'));
  }

  if (btn) { btn.disabled = true; btn.textContent = tLogin('Memeriksa...', 'Checking...', '正在验证...'); }
  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email: emailDariInput(user), password: pass });
    if (error) throw error;

    const tenant = await muatProfilDanToko(data.user.id);
    sessionStorage.setItem('ta_logged', '1');
    sessionStorage.setItem('ta_user', tenant.profil.username || user);
    sessionStorage.setItem('ta_role', tenant.profil.role || tentukanRole(data.user, user));
    sessionStorage.setItem('ta_toko_id', tenant.toko_id);
    await daftarkanSesiTunggal(data.user?.id);

    if (btn) btn.textContent = tLogin('Memuat Data...', 'Loading Data...', '正在加载数据...');
    fotoSudahDimuat = false;
    await tarikSemuaData(true);
    setupRealtime();
    await catatLog('LOGIN', 'Berhasil masuk sistem');

    $('loginOverlay').classList.add('hidden');
    applyRoleUI();
    bukaMenu('home');
    cekBannerLangganan();
    flash(tLogin('Login Berhasil!', 'Login Successful!', '登录成功！'));
  } catch (e) {
    console.error('Gagal login:', e);
    try { await supabaseClient.auth.signOut(); } catch (_) { }
    sessionStorage.clear();
    currentTenant = { toko_id: null, toko: null, profil: null, pengaturan: null };
    setErr(e.message || tLogin('Login gagal', 'Login failed', '登录失败'));
  } finally {
    if (btn) { btn.textContent = tLogin('Masuk', 'Sign In', '登录'); btn.disabled = false; }
  }
}

async function logout(paksa = false) {
  // Cabut izin Mode Hapus di server SEBELUM sesi diakhiri (non-blocking)
  try { if (supabaseClient) supabaseClient.functions.invoke('otp-mode-hapus', { body: { action: 'lock' } }).catch(() => {}); } catch (_) { }
  if (supabaseClient) {
    if (!paksa) await catatLog('LOGOUT', 'User keluar dari sistem');
    fotoSudahDimuat = false; produkFotoCache = {};
    if (realtimeChannel) supabaseClient.removeChannel(realtimeChannel);
    realtimeChannel = null;
    await supabaseClient.auth.signOut();
  }
  if (sesiCheckTimer) { clearInterval(sesiCheckTimer); sesiCheckTimer = null; }
  kunciModeHapus(true);
  tutupModalModeHapus();
  localStorage.removeItem('ta_session_token');
  localStorage.removeItem('ta_uid');
  sessionStorage.clear();
  cart = []; cartServis = []; cartBaterai = []; cartBateraiServis = []; cartServisGabungan = [];
  tempAuditData = {}; modeKlaimProdukJualId = ''; statusKlaimAktif = { multiplier: 1, tipe: 'Normal' };
  currentTenant = { toko_id: null, toko: null, profil: null, pengaturan: null };
  document.title = '⌚ HoroPOS';
  if ($('hdrTokoNama')) $('hdrTokoNama').textContent = 'HOROPOS';
  db = { produk: [], jual: [], servis: [], baterai: [], stokBaterai: [], sparePart: [], supplier: [], pembelian: [], kas: [], pelanggan: [], bank: [], auditBarang: [], settings: {}, auditLog: [], bebanTetap: [], auditDraftHariIni: {} };
  ['btnHitungStok', 'overlayHitungStok', 'overlayPembelian', 'kartuBebanBulanan', 'kartuLogoToko', 'modalOtorisasi', 'modalBayarAman'].forEach(id => { const el = $(id); if (el) el.remove(); });
  const btnPB = $('btnCatatPembelian'); if (btnPB && btnPB.parentElement) btnPB.parentElement.remove();
  if ($('userInfo')) $('userInfo').textContent = '👤';
  document.body.classList.remove('role-admin', 'role-kasir');
  $('loginOverlay').classList.remove('hidden');
  $('loginUser').value = '';
  $('pinInput').value = '';
}

function bukaMenu(tabId) {
  if (tabId === 'akuntansi' && !isPemilik()) return flash(t3('Akses ditolak. Khusus Pemilik.', 'Access denied. Owner only.', '拒绝访问。仅限店主。'), 'err');
  if (SEMUA_MENU.includes(tabId) && !(MENU_BY_ROLE[getRole()] || []).includes(tabId)) return flash('Akses ditolak.', 'err');
  document.querySelectorAll('section').forEach(x => x.classList.remove('active'));
  const target = $(tabId);
  if (target) target.classList.add('active');
  const btnBack = document.querySelector('main > div > button[onclick="bukaMenu(\'home\')"]');
  if (btnBack) btnBack.parentElement.style.display = (tabId === 'home') ? 'none' : 'block';
  window.scrollTo(0, 0);
  aturTombolHitungStok(tabId);
  render();
  if (tabId === 'akuntansi' && isPemilik() && typeof initPanelAkuntansi === 'function') {
    initPanelAkuntansi();
    muatTabAkuntansiAktif();
  }
  if (tabId === 'setting') { isiFormSetting(true); muatPrefApiSetting(); if (isPemilik()) { pasangUILogoSetting(); renderPreviewLogo(); if (typeof tampilkanPanelAksesMenu === 'function') tampilkanPanelAksesMenu(); } if (typeof terapkanBahasa === 'function') terapkanBahasa();}
}

// === PRODUK & STOK ===
function kunciRestockKeSupplier(namaItem) {
  const label = namaItem ? `"${namaItem}"` : t3('Barang ini', 'This item', '该商品');
  const pesan = t3(
    `${label} sudah terdaftar.\n\nPenambahan stok pembelian wajib dilakukan lewat menu Pembelian Supplier agar Batch FIFO & Kas/Hutang tercatat akurat.\n\nBuka menu Pembelian Supplier sekarang?`,
    `${label} is already registered.\n\nAdding purchase stock must be done via the Supplier Purchase menu so FIFO Batches & Cash/Payables remain accurate.\n\nOpen the Supplier Purchase menu now?`,
    `${label} 已登记。\n\n新增采购库存必须通过“供应商采购”菜单录入，以确保 FIFO 批次及现金/应付账款准确无误。\n\n现在打开供应商采购菜单吗？`
  );
  if (confirm(pesan)) {
    bukaMenu('supplier');
  }
}

async function simpanProduk() {
  if (!isAdmin()) return flash('Akses ditolak. Hanya Admin yang bisa mengubah produk.', 'err');
  if (!checkRequired(['pNama', 'pHJual'])) return flash('Lengkapi kolom wajib', 'err');

  const id = txt('pId'), nama = txt('pNama'), merek = txt('pMerek'), barcode = txt('pSerial');
  const hargaBeli = num('pHBeli'), hargaJual = num('pHJual'), stokInput = num('pStok');
  if (hargaBeli < 0 || hargaJual < 0 || stokInput < 0) return flash('Harga/stok tidak boleh negatif', 'err');

  const existing = id ? null : db.produk.find(p => p.nama.toLowerCase() === nama.toLowerCase() && (p.merek || '').toLowerCase() === merek.toLowerCase());
  const targetId = id || existing?.id;
  if (barcode && db.produk.some(p => p.barcode === barcode && p.id !== targetId)) return flash('Barcode sudah dipakai produk lain', 'err');

  try {
    if (id) {
      const prev = db.produk.find(p => p.id === id);
      if (prev && stokInput > Number(prev.stok || 0)) {
        kunciRestockKeSupplier(nama || prev.nama);
        return;
      }
      const data = { nama, merek, barcode, harga_jual: hargaJual, stok: stokInput, updated_at: nowISO() };
      if (tempFotoBase64) data.foto = tempFotoBase64;
      await dbOk(supabaseClient.from('produk').update(data).eq('id', id));
      if (isPemilik()) {
        await simpanModal('produk', id, hargaBeli);
      }
      flash('Produk diperbarui');
    } else if (existing) {
      if (stokInput > 0) {
        kunciRestockKeSupplier(nama || existing.nama);
        return;
      }
      const data = { harga_jual: hargaJual, updated_at: nowISO() };
      if (barcode && !existing.barcode) data.barcode = barcode;
      if (tempFotoBase64) data.foto = tempFotoBase64;
      await dbOk(supabaseClient.from('produk').update(data).eq('id', existing.id));
      if (isPemilik() && hargaBeli > 0) {
        await simpanModal('produk', existing.id, hargaBeli);
      }
      flash('Produk diperbarui');
    } else {
      const newId = genId('PRD');
      if (isPemilik()) {
        await simpanModal('produk', newId, hargaBeli);
      }
      const data = { id: newId, nama, merek, barcode, harga_jual: hargaJual, stok: stokInput, updated_at: nowISO() };
      if (tempFotoBase64) data.foto = tempFotoBase64;
      await dbOk(supabaseClient.from('produk').insert([data]));
      flash('Produk baru ditambahkan');
    }
    await catatLog('PRODUK', (id ? 'Edit' : 'Tambah/Restock') + ' produk: ' + nama);
    const adaFotoBaru = !!tempFotoBase64;
    resetFormProduk();
    tarikSemuaData(adaFotoBaru);
  } catch (e) { flash('Gagal menyimpan produk: ' + e.message, 'err'); }
}

function generateNextBarcodeSas() {
  const list = (typeof db !== 'undefined' && Array.isArray(db.produk)) ? db.produk : [];
  let maxNum = 0;

  list.forEach(p => {
    const kode = String(p.serial || p.barcode || '').trim();
    const match = kode.match(/^HPos(\d+)$/i);
    if (match) {
      const num = parseInt(match[1], 10);
      if (!isNaN(num) && num > maxNum) maxNum = num;
    }
  });

  return 'HPos' + String(maxNum + 1).padStart(5, '0');
}

function resetFormProduk() {
  ['pId', 'pNama', 'pMerek', 'pHBeli', 'pHJual', 'pStok', 'pSerial', 'pFoto'].forEach(x => { if ($(x)) $(x).value = ''; });
  tempFotoBase64 = '';
  if ($('pSerial')) $('pSerial').value = generateNextBarcodeSas();
}

function editProduk(id) {
  if (!isAdmin()) return flash('Akses ditolak.', 'err');
  const p = db.produk.find(x => x.id === id);
  if (!p) return;
  $('pId').value = p.id; $('pNama').value = p.nama; $('pMerek').value = p.merek || '';
  $('pHBeli').value = isPemilik() ? (p.harga_beli || '') : '';
  $('pHJual').value = p.harga_jual; $('pStok').value = p.stok; $('pSerial').value = p.barcode || '';
  window.scrollTo(0, 0);
}

async function hapusProduk(id) {
  if (!isModeHapusAktif()) return flash(pesanModeHapusTerkunci(), 'err');
  if (!isPemilik()) return flash('Hanya Pemilik yang bisa menghapus produk', 'err');
  if (!confirm(t3('Hapus produk ini?', 'Delete this product?', '确定删除此商品吗？'))) return;
  try {
    await dbOk(supabaseClient.from('produk').delete().eq('id', id));
    await catatLog('HAPUS_PRODUK', 'Menghapus produk ID: ' + id);
    flash('Dihapus');
    tarikSemuaData();
  } catch (e) { flash('Gagal menghapus (produk mungkin sudah ada di transaksi): ' + e.message, 'err'); }
}

async function prosesRestock() {
  if (!isAdmin()) return flash('Akses ditolak.', 'err');
  const tipe = $('rsTipe')?.value, id = $('rsItem')?.value;
  let item = null;
  if (id) {
    if (tipe === 'produk') item = db.produk.find(x => x.id == id);
    else if (tipe === 'sparepart') item = db.sparePart.find(x => x.id == id);
    else item = db.stokBaterai.find(x => x.id == id);
  }
  kunciRestockKeSupplier(item ? (item.nama || item.tipe) : '');
}


async function lunasiHutang(id) {
  if (!isAdmin()) return flash('Akses ditolak.', 'err');
  const p = db.pembelian.find(x => x.id === id);
  if (!p || p.status !== 'hutang') return flash('Hutang tidak ditemukan / sudah lunas', 'err');
  const bayar = await pilihPembayaranModal({ judul: `Lunasi Hutang ${p.supplier_nama} (${rp(p.total)})` });
  if (!bayar) return;
  try {
    // Atomik di server: status hutang dikunci, jadi tidak bisa dibayar dua kali
    const { error } = await supabaseClient.rpc('lunasi_hutang', { p_id: id, p_metode: bayar.metode, p_bank_id: bayar.bankId });
    if (error) throw error;
    flash('Hutang dilunasi');
    tarikSemuaData();
  } catch (e) { flash('Gagal melunasi hutang: ' + e.message, 'err'); tarikSemuaData(); }
}

// === TRANSAKSI KASIR (JUAL) ===
function getHargaPromoAktif(p) {
  if (!p) return 0;
  const normal = Number(p.harga_jual || 0);
  const today = new Date().toLocaleDateString('en-CA');
  if (p.promo_sampai && p.promo_sampai < today) return normal;
  if (Number(p.harga_promo || 0) > 0 && Number(p.harga_promo) < normal) return Number(p.harga_promo);
  if (Number(p.diskon_persen || 0) > 0 && Number(p.diskon_persen) < 100) {
    return Math.round(normal * (100 - Number(p.diskon_persen)) / 100);
  }
  return normal;
}

function addCart() {
  const id = $('selProduk').value, qty = Math.floor(num('qty'));
  const p = db.produk.find(x => x.id === id);
  if (!p) return flash('Pilih produk', 'err');
  if (qty < 1) return flash('Qty tidak valid', 'err');
  const existing = cart.find(c => c.id === id);
  if ((existing?.qty || 0) + qty > p.stok) return flash('Stok tidak cukup', 'err');
  const hargaAktif = getHargaPromoAktif(p);
  const labelNama = hargaAktif < Number(p.harga_jual || 0) ? `${p.nama} [PROMO]` : p.nama;
  if (existing) existing.qty += qty;
  else cart.push({ id, nama: labelNama, harga: hargaAktif, qty });
  $('qty').value = 1;
  renderCart();
}
function hapusCart(i) { cart.splice(i, 1); renderCart(); }

function renderCart() {
  $('cartList').innerHTML = cart.length
    ? cart.map((c, i) => {
        const p = db.produk.find(x => x.id === c.id);
        const fotoOk = p && p.foto && /^(https?:\/\/|data:image\/)/i.test(String(p.foto));
        const thumb = fotoOk
          ? `<img src="${esc(p.foto)}" style="width:44px;height:44px;object-fit:contain;border-radius:8px;border:1px solid #cbd5e1;background:#f8fafc;flex-shrink:0;">`
          : `<div style="width:44px;height:44px;border-radius:8px;background:#e2e8f0;display:flex;align-items:center;justify-content:center;font-size:20px;flex-shrink:0;">⌚</div>`;
        return `<div class="cart-item" style="gap:10px;">
          <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">
            ${thumb}
            <div style="min-width:0;">
              <strong style="font-size:15px;color:#0f1f3d;display:block;">${esc(c.nama)}</strong>
              <small style="color:#475569;font-weight:600;">${c.qty} × ${rp(c.harga)} = <b style="color:#b45309">${rp(c.harga * c.qty)}</b></small>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
            <button type="button" class="btn-sm ghost" onclick="ubahQtyCart(${i},-1)" style="padding:4px 10px;min-height:34px;">−</button>
            <button type="button" class="btn-sm ghost" onclick="ubahQtyCart(${i},1)" style="padding:4px 10px;min-height:34px;">+</button>
            <button type="button" class="btn-sm danger" onclick="hapusCart(${i})" style="padding:4px 10px;min-height:34px;">✕</button>
          </div>
        </div>`;
      }).join('')
    : `<div class="empty">${t3('Belum ada item dipilih', 'No items selected yet', '尚未选择商品')}</div>`;
  updateTotalKasir();
}

// Satu sumber perhitungan untuk tampilan & pembayaran
function hitungTotalKasir() {
  const subtotal = cart.reduce((s, c) => s + c.harga * c.qty, 0);
  const tipe = $('tipeDiskon')?.value || 'nominal';
  const nilai = Math.max(0, num('nilaiDiskon'));
  let potongan = tipe === 'nominal' ? nilai : subtotal * Math.min(nilai, 100) / 100;
  potongan = Math.min(Math.round(potongan), subtotal);
  const setelahDiskon = subtotal - potongan;
  const pel = cariPelangganLokal(txt('custNama'), txt('custHp'));
  const saldo = pel ? (pel.poin || 0) : 0;
  const maxPoin = Math.min(saldo, Math.floor(setelahDiskon / NILAI_POIN));
  const tukarInput = Math.max(0, Math.floor(num('tukarPoin')));
  const tukarPoin = Math.min(tukarInput, maxPoin);
  const potonganPoin = tukarPoin * NILAI_POIN;
  return { subtotal, tipe, nilai, potongan, saldo, maxPoin, tukarInput, tukarPoin, potonganPoin, total: setelahDiskon - potonganPoin };
}

function updateTotalKasir() {
  const h = hitungTotalKasir();
  const metode = $('metodeBayar')?.value || 'tunai';
  const mdr = hitungMDR(h.total, metode);
  $('cartTotal').innerHTML = `
    <div class="cs-row"><span>${t3('Subtotal', 'Subtotal', '小计')}</span><b>${rp(h.subtotal)}</b></div>
    ${h.potongan > 0 ? `<div class="cs-row" style="color:#b91c1c;"><span>${t3('Diskon', 'Discount', '折扣')}</span><b>-${rp(h.potongan)}</b></div>` : ''}
    ${h.potonganPoin > 0 ? `<div class="cs-row" style="color:#b45309;"><span>${t3('Tukar Poin', 'Redeem Points', '积分抵扣')}</span><b>-${rp(h.potonganPoin)}</b></div>` : ''}
    <div class="cs-row total"><span>${t3('TOTAL BAYAR', 'TOTAL DUE', '应付总额')}</span><span>${rp(h.total)}</span></div>`;
  const el = $('mdrInfo'), netEl = $('netTerimaInfo');
  if (el) {
    if (mdr > 0) {
      el.style.display = 'flex'; $('mdrValue').textContent = '-' + rp(mdr);
      if (netEl) { netEl.style.display = 'flex'; $('netTerimaValue').textContent = rp(Math.max(0, h.total - mdr)); }
    } else {
      el.style.display = 'none';
      if (netEl) netEl.style.display = 'none';
    }
  }
  const wrapTunai = $('wrapTunaiKasir');
  if (wrapTunai) wrapTunai.style.display = metode === 'tunai' ? 'block' : 'none';
}

async function prosesBayar() {
  if (isProcessingPayment) return flash('Transaksi sedang diproses, mohon tunggu...', 'err');
  if (!cart.length) return flash('Keranjang kosong', 'err');

  const h = hitungTotalKasir();
  const metode = $('metodeBayar').value;
  const bayar = num('bayar');
  if (h.tukarInput > h.maxPoin) return flash(`Poin melebihi batas (maksimal ${h.maxPoin} poin)`, 'err');
  if (metode === 'tunai' && bayar < h.total) return flash('Uang kurang', 'err');

  const cekBank = wajibBankNonTunai('bankKasir', metode);
  if (!cekBank.ok) return;

  isProcessingPayment = true;
  const btn = document.querySelector('button[onclick="prosesBayar()"]');
  if (btn) { btn.disabled = true; btn.innerHTML = 'Memproses...'; }

  try {
    const bankId = cekBank.bankId;
    const cNama = formatNama(txt('custNama')), cHp = txt('custHp');
    const items = cart.map(c => ({
      tipe: c.tipe || 'produk',
      produk_id: c.id,
      qty: c.qty,
      bonus: !!c.bonus,
      garansi_bulan: c.garansi_bulan || 0,
      nama_jam: c.nama_jam || ''
    }));

    // Satu panggilan atomik: harga, stok, diskon, poin, dan MDR semua dihitung ULANG
    // di server (lihat rpc_penjualan.sql), bukan dipercaya dari browser.
    const rpcArgs = {
      p_items: items, p_metode: metode, p_bayar: metode === 'tunai' ? bayar : h.total,
      p_diskon_tipe: h.tipe, p_diskon_nilai: h.nilai, p_tukar_poin: h.tukarPoin,
      p_cust_nama: cNama || null, p_cust_hp: cHp || null, p_bank_id: bankId,
      p_garansi_hari: num('garansiHari')
    };
    const rpcResult = await supabaseClient.rpc('proses_penjualan', rpcArgs);
    let data = rpcResult.data, error = rpcResult.error;
    if (error && /melebihi batas kasir/i.test(error.message) && isKasir()) {
      // Diskon di atas batas: kasir tidak bisa memprosesnya sendiri. Admin/pemilik
      // memasukkan password, dan transaksi BENAR-BENAR dijalankan oleh RPC sebagai admin.
      const ulang = await panggilRpcDenganOtorisasi(error.message, 'proses_penjualan', rpcArgs);
      data = ulang.data; error = ulang.error;
    }
    if (error) throw error;

    const trxHeader = {
      id: data.id, waktu: nowISO(), subtotal: data.subtotal, diskon: data.diskon, total: data.total,
      bayar: metode === 'tunai' ? bayar : data.total, kembali: metode === 'tunai' ? (bayar - data.total) : 0,
      metode, cust_nama: cNama, cust_hp: cHp, poin_dipakai: h.tukarPoin, poin_didapat: data.poin_didapat,
      garansi_hari: Number(data.garansi_hari ?? $('garansiHari')?.value ?? 0),
      items: data.items.map(i => ({ jual_id: data.id, produk_id: i.produk_id, nama: i.nama, harga: i.harga, qty: i.qty }))
    };
    db.jual.unshift(trxHeader);
        // Buat kode klaim rahasia & kirim e-warranty otomatis via Fonnte untuk baterai bergaransi dari Lintas POS
    if (Array.isArray(data.baterai_garansi) && data.baterai_garansi.length && cHp) {
      try {
        const daftarKode = [];
        for (const item of data.baterai_garansi) {
          const kode = buatKodeKlaim();
          await supabaseClient.from('garansi_kode').insert({
            toko_id: currentTenant.toko_id,
            baterai_id: String(item.id),
            kode: kode,
            kuota: 1
          });
          daftarKode.push(`• ${item.produk}: *${kode}* (Exp: ${item.tgl_expired || '-'})`);
        }
          if (daftarKode.length) {
          const namaWa = cNama || 'Pelanggan';
          const langWa = (typeof _getWaLang === 'function') ? _getWaLang() : (localStorage.getItem('ta_lang') || 'id');
          const notaBatId = data.baterai_garansi[0]?.group_id || data.baterai_garansi[0]?.id || '';
          const linkNotaBat = notaBatId ? `\n\n📄 *Kartu E-Warranty & PDF:*\nhttps://horopos.com/nota/?id=${encodeURIComponent(notaBatId)}` : '';
          const linkNotaEn  = notaBatId ? `\n\n📄 *E-Warranty Card & PDF:*\nhttps://horopos.com/nota/?id=${encodeURIComponent(notaBatId)}` : '';
          const linkNotaZh  = notaBatId ? `\n\n📄 *电子保修卡 / PDF:*\nhttps://horopos.com/nota/?id=${encodeURIComponent(notaBatId)}` : '';

          const pesanWA = {
            id: `Halo ${namaWa},\nTerima kasih telah mengganti baterai jam tangan Anda.\n\n*E-WARRANTY & KODE KLAIM*\n${daftarKode.join('\n')}\n\nSimpan pesan ini. Tunjukkan kode di atas saat melakukan klaim garansi.${linkNotaBat}`,
            en: `Hello ${namaWa},\nThank you for replacing your watch battery with us.\n\n*E-WARRANTY & CLAIM CODE*\n${daftarKode.join('\n')}\n\nPlease save this message and show the code above when claiming your warranty.${linkNotaEn}`,
            zh: `您好 ${namaWa}，\n感谢您在本店更换手表电池。\n\n*电子保修单与索赔码*\n${daftarKode.join('\n')}\n\n请保存此消息，申请保修时请出示上方索赔码。${linkNotaZh}`
          };
          openWA(cHp, pesanWA[langWa] || pesanWA.id, true);
        }
      } catch (e) {
        console.error('Gagal kirim e-warranty baterai POS:', e);
      }
    }
    catatKomisiOtomatis('jual', data.id, data.total, `Penjualan ${data.id}`);
    const isBonusBat = isPemilik() && document.querySelector('input[name="optBonusBat"]:checked')?.value === 'ya';
    const selectedBateraiId = $('selectBonusBaterai')?.value;
    if (isBonusBat && selectedBateraiId) {
      try {
        const resBat = await catatBateraiGratis({
          bateraiId: selectedBateraiId,
          kategori: 'BONUS',
          keterangan: 'Bonus pembelian jam',
          noNota: data.id,
          qty: 1
        });
        trxHeader.bonus_baterai = resBat.nama_baterai;
      } catch (errBat) {
        flash('Transaksi tersimpan, tapi baterai gratis gagal dicatat: ' + errBat.message, 'err');
      }
    }
    flash('Transaksi berhasil');
    try { cetakStruk(data.id); } catch (e) { console.error(e); flash('Transaksi tersimpan, tetapi struk gagal dicetak: ' + e.message, 'err'); }

    cart = [];
    ['custNama', 'custHp'].forEach(x => { if ($(x)) $(x).value = ''; });
    ['bayar', 'nilaiDiskon', 'tukarPoin', 'infoPoin'].forEach(x => { if ($(x)) $(x).value = 0; });
    const radioTidak = document.querySelector('input[name="optBonusBat"][value="tidak"]');
    if (radioTidak) radioTidak.checked = true;
    togglePilihBonusBaterai(false);
    renderCart();
    tarikSemuaData();
  } catch (e) {
    flash('Gagal: ' + e.message, 'err');
  } finally {
    isProcessingPayment = false;
    if (btn) { btn.disabled = false; btn.innerHTML = 'Proses & Cetak Struk'; }
  }
}

function cetakStruk(trxId) {
  if (!trxId) return;
  window.open(`https://horopos.com/nota/?id=${encodeURIComponent(trxId)}`, '_blank', 'noopener');
}

function cekPoinPelanggan(nama) {
  const info = $('infoPoin'), inputPoin = $('tukarPoin');
  if (!info) return;
  const telp = txt('custHp');
  const p = cariPelangganLokal(nama, telp);
  if (p) {
    info.value = p.poin || 0;
    if (inputPoin) inputPoin.max = p.poin || 0;
    if (nama && !telp && p.telp && /\d/.test(p.telp)) $('custHp').value = p.telp;
  } else {
    info.value = 0;
    if (inputPoin) { inputPoin.value = 0; inputPoin.max = 0; }
  }
  updateTotalKasir();
}

// === SERVIS ===
function addPartServis() {
  const id = $('selSparePart').value, qty = Math.floor(num('qtyPart'));
  const sp = db.sparePart.find(x => x.id === id);
  if (!sp || qty < 1) return flash('Data tidak valid', 'err');
  const gratis = !!$('chkPartGratis')?.checked;
  const totalQtyDiCart = cartServis.filter(c => c.id === id).reduce((s, c) => s + c.qty, 0);
  if (totalQtyDiCart + qty > sp.stok) return flash('Stok tidak cukup', 'err');

  const hargaServis = (sp.harga_servis !== null && sp.harga_servis !== undefined && sp.harga_servis !== '')
    ? +sp.harga_servis
    : (+sp.harga_jual || 0);
  const harga = gratis ? 0 : hargaServis;

  const existing = cartServis.find(c => c.id === id && !!c.gratis === gratis);
  if (existing) existing.qty += qty;
  else cartServis.push({ id: sp.id, nama: sp.nama, harga, qty, gratis });

  $('qtyPart').value = 1;
  if ($('chkPartGratis')) $('chkPartGratis').checked = false;
  renderServisCart(); hitungTotalServis();
}
function hapusPartServis(i) { cartServis.splice(i, 1); renderServisCart(); hitungTotalServis(); }

function renderServisCart() {
  $('cartServisList').innerHTML = cartServis.length
    ? cartServis.map((c, i) => {
        const sp = db.sparePart.find(x => x.id === c.id);
        const tag = c.gratis
          ? ` <span class="badge ok" style="font-size:10px;background:#0f766e;color:#fff;">${t3('Gratis (Termasuk Jasa)', 'Free (Included)', '免费（含工费）')}</span>`
          : (sp && sp.harga_servis !== null && sp.harga_servis !== undefined && +sp.harga_servis !== +sp.harga_jual
              ? ` <span class="badge proses" style="font-size:10px;">${t3('Harga Servis', 'Service Price', '维修价')}</span>` : '');
        return `<div class="cart-item"><div><strong>${esc(c.nama)}</strong> x${c.qty}${tag}<br><small>${rp(c.harga * c.qty)}</small></div><button class="btn-sm danger" onclick="hapusPartServis(${i})">${t3('Batal', 'Remove', '取消')}</button></div>`;
      }).join('')
    : `<div class="empty">${t3('Belum ada part', 'No parts added', '暂无配件')}</div>`;
  $('cartServisTotal').textContent = rp(cartServis.reduce((s, c) => s + c.harga * c.qty, 0));
}

function addBateraiServis() {
  const id = $('selBateraiServis').value, qty = Math.floor(num('qtyBaterai'));
  const sb = db.stokBaterai.find(x => x.id === id);
  if (!sb || qty < 1) return flash('Data tidak valid', 'err');
  const gratis = !!$('chkBateraiGratis')?.checked;
  const totalQtyDiCart = cartBateraiServis.filter(c => c.id === id).reduce((s, c) => s + c.qty, 0);
  if (totalQtyDiCart + qty > sb.stok) return flash('Stok tidak cukup', 'err');

  const hargaServis = (sb.harga_servis !== null && sb.harga_servis !== undefined && sb.harga_servis !== '')
    ? +sb.harga_servis
    : (+sb.harga_jual || 0);
  const harga = gratis ? 0 : hargaServis;

  const existing = cartBateraiServis.find(c => c.id === id && !!c.gratis === gratis);
  if (existing) existing.qty += qty;
  else cartBateraiServis.push({ id: sb.id, nama: sb.tipe, harga, qty, gratis });

  $('qtyBaterai').value = 1;
  if ($('chkBateraiGratis')) $('chkBateraiGratis').checked = false;
  renderBateraiServisCart(); hitungTotalServis();
}
function hapusBateraiServis(i) { cartBateraiServis.splice(i, 1); renderBateraiServisCart(); hitungTotalServis(); }

function renderBateraiServisCart() {
  const el = $('cartBateraiServisList'), totalEl = $('cartBateraiServisTotal');
  if (el) {
    el.innerHTML = cartBateraiServis.length
      ? cartBateraiServis.map((c, i) => {
          const sb = db.stokBaterai.find(x => x.id === c.id);
          const tag = c.gratis
            ? ' <span class="badge ok" style="font-size:10px;background:#0f766e;color:#fff;">Gratis (Termasuk Jasa)</span>'
            : (sb && sb.harga_servis !== null && sb.harga_servis !== undefined && +sb.harga_servis !== +sb.harga_jual
                ? ' <span class="badge proses" style="font-size:10px;">Harga Servis</span>' : '');
          return `<div class="cart-item"><div><strong>${esc(c.nama)}</strong> x${c.qty}${tag}<br><small>${rp(c.harga * c.qty)}</small></div><button class="btn-sm danger" onclick="hapusBateraiServis(${i})">Batal</button></div>`;
        }).join('')
      : '<div class="empty">Belum ada baterai</div>';
  }
  if (totalEl) totalEl.textContent = rp(cartBateraiServis.reduce((s, c) => s + c.harga * c.qty, 0));
}

function hitungTotalServis() {
  const isKlaim = !!txt('sParentId') || !!modeKlaimProdukJualId;
  const rawGaransi = $('sGaransi')?.value || 'luar';
  const garansi = (rawGaransi === 'garansi' && !isPemilik()) ? 'luar' : rawGaransi;
  const gratisJasa = isKlaim || (isPemilik() && garansi === 'garansi');
  const jasa = gratisJasa ? 0 : num('sJasa');
  const totalParts = cartServis.reduce((s, c) => s + c.harga * c.qty, 0);
  const totalBaterai = cartBateraiServis.reduce((s, c) => s + c.harga * c.qty, 0);
  const totalBiaya = jasa + totalParts + totalBaterai;
  const label = isKlaim ? `${rp(totalBiaya)} (${t3('Klaim', 'Claim', '索赔')})` : (gratisJasa ? `${rp(totalBiaya)} (${t3('Jasa Gratis', 'Free Labor', '免工费')})` : rp(totalBiaya));
  if ($('sTotalBiayaDisplay')) $('sTotalBiayaDisplay').innerText = label;
}

// 1. Masukkan jam ke list keranjang
function tambahKeKeranjangServis() {
  if (!checkRequired(['sNama', 'sProduk'])) return flash('Lengkapi Nama dan Produk', 'err');

  const customer = formatNama($('sNama').value), telp = txt('sHp');
    const listKondisi = Array.from(document.querySelectorAll('.chk-kondisi:checked')).map(cb => {
    const lbl = document.querySelector(`label[for="${cb.id}"]`);
    return lbl ? lbl.textContent.trim() : cb.value;
  });
  const kondisiLain = txt('sKondisiLain');
  if (kondisiLain) listKondisi.push(kondisiLain);
  const kondisiFisik = listKondisi.length ? listKondisi.join(', ') : '-';

  const produk = txt('sProduk'), keluhan = txt('sKeluhan'), catatan = txt('sCatatan');
  const parentId = txt('sParentId');
  const isKlaim = !!parentId;
  const isKlaimProduk = !!modeKlaimProdukJualId;
  const parentJualId = modeKlaimProdukJualId;
  const rawGaransi = $('sGaransi')?.value || 'luar';
  const garansi = (rawGaransi === 'garansi' && !isPemilik()) ? 'luar' : rawGaransi;

  if (isKlaim) {
    const parent = db.servis.find(x => x.id === parentId);
    const terpakai = (parent?.klaim_count || 0) + cartServisGabungan.filter(i => i.parentId === parentId).length;
    if (!parent || !bisaKlaimGaransi(parent) || terpakai >= getRules().maxKlaim) return flash('Kuota klaim garansi untuk nota ini sudah habis', 'err');
  }
  if (isKlaimProduk) {
    const jualInduk = db.jual.find(x => x.id === parentJualId);
    const terpakai = db.servis.filter(s => s.is_klaim_produk && s.parent_jual_id === parentJualId).length
      + cartServisGabungan.filter(i => i.isKlaimProduk && i.parentJualId === parentJualId).length;
    if (!jualInduk || terpakai >= MAX_KLAIM_PRODUK) return flash(t3(
      `Kuota klaim garansi produk untuk nota ini sudah habis (${MAX_KLAIM_PRODUK}/${MAX_KLAIM_PRODUK})`,
      `Product warranty claim quota for this receipt is exhausted (${MAX_KLAIM_PRODUK}/${MAX_KLAIM_PRODUK})`,
      `此单据的商品保修索赔次数已用完 (${MAX_KLAIM_PRODUK}/${MAX_KLAIM_PRODUK})`
    ), 'err');
  }

  const jasa = (isKlaim || isKlaimProduk || garansi === 'garansi') ? 0 : num('sJasa');
  const totalParts = cartServis.reduce((s, c) => s + c.harga * c.qty, 0);
  const totalBaterai = cartBateraiServis.reduce((s, c) => s + c.harga * c.qty, 0);
  const biayaPelanggan = jasa + totalParts + totalBaterai;

    cartServisGabungan.push({
    customer, telp, produk, keluhan, catatan, kondisiFisik, garansi, isKlaim, parentId,
    isKlaimProduk, parentJualId,
    jasa, totalParts, totalBaterai, biayaPelanggan,
    fotoKondisi: tempFotoKondisiServis.filter(Boolean),
    parts: [...cartServis], baterai: [...cartBateraiServis]
  });

  renderKeranjangServis();

  // Reset form per-jam (nama & HP dibiarkan), termasuk mode klaim agar tidak menular ke jam berikutnya
  ['sProduk', 'sKeluhan', 'sCatatan'].forEach(x => { if ($(x)) $(x).value = ''; });
  if (typeof resetFotoKondisiServis === 'function') resetFotoKondisiServis();
  $('sJasa').value = 0;
  if (typeof sembunyikanDropdownGaransi === 'function') sembunyikanDropdownGaransi();
  resetModeKlaim();
  if (isKlaimProduk) { modeKlaimProdukJualId = ''; const b = $('klaimBanner'); if (b) b.style.display = 'none'; }
  document.querySelectorAll('.chk-kondisi').forEach(cb => cb.checked = false);
  if ($('sKondisiLain')) $('sKondisiLain').value = '';

  cartServis = []; cartBateraiServis = [];
  renderServisCart(); renderBateraiServisCart(); hitungTotalServis();
  window.scrollTo(0, 0);
  flash('Jam berhasil ditambahkan ke list');
}

// 2. Tampilkan list
function renderKeranjangServis() {
  const card = $('cardKeranjangServis'), cardBayar = $('cardPembayaranServis'), list = $('listKeranjangServis');
  if (!cartServisGabungan.length) {
    if (card) card.style.display = 'none';
    if (cardBayar) cardBayar.style.display = 'none';
    if ($('srvEmptyHint')) $('srvEmptyHint').style.display = 'block';
    if ($('sTotalBiayaDisplay')) $('sTotalBiayaDisplay').innerText = 'Rp 0';
    return;
  }
  if ($('srvEmptyHint')) $('srvEmptyHint').style.display = 'none';
  if (card) card.style.display = 'block';
  if (cardBayar) cardBayar.style.display = 'block';
  if (list) {
    list.innerHTML = cartServisGabungan.map((item, index) => `
      <div class="item-servis-cart">
        <div class="info">
          <strong>${index + 1}. ${esc(item.produk)}${item.isKlaim ? ' (Klaim)' : ''}</strong><br>
          Keluhan: ${esc(item.keluhan || '-')} | Biaya: ${rp(item.biayaPelanggan)}
        </div>
        <button class="btn-sm danger" onclick="hapusItemKeranjangServis(${index})">X</button>
      </div>`).join('');
  }
  updateTotalGroupServis();
}

// 3. Total & DP gabungan
function updateTotalGroupServis() {
  const grandTotal = cartServisGabungan.reduce((s, item) => s + item.biayaPelanggan, 0);
  const dpGroup = Math.min(Math.max(0, num('sDpGroup')), grandTotal);
  if ($('sTotalBiayaGroup')) $('sTotalBiayaGroup').value = rp(grandTotal);
  if ($('sSisaGroup')) $('sSisaGroup').value = rp(Math.max(0, grandTotal - dpGroup));
  if ($('sTotalBiayaDisplay')) $('sTotalBiayaDisplay').innerText = rp(grandTotal);

  const metodeDp = $('metodeDpGroup')?.value || 'tunai';
  const mdrDp = hitungMDR(dpGroup, metodeDp);
  const elMdr = $('mdrDpInfo');
  if (elMdr) {
    if (mdrDp > 0) { elMdr.style.display = 'flex'; $('mdrDpValue').textContent = '-' + rp(mdrDp); }
    else elMdr.style.display = 'none';
  }
}

function hapusItemKeranjangServis(index) { cartServisGabungan.splice(index, 1); renderKeranjangServis(); }

// Kosongkan list TANPA konfirmasi (dipakai setelah simpan berhasil)
function resetKeranjangServis() {
  cartServisGabungan = [];
  if ($('sDpGroup')) $('sDpGroup').value = 0;
  renderKeranjangServis();
}
function batalKeranjangServis() {
  if (!confirm(t3('Kosongkan semua list servis?', 'Clear all items in the service list?', '清空所有维修列表项吗？'))) return;
  resetKeranjangServis();
}

// 6. Simpan semua servis ke database & cetak nota
async function simpanSemuaServis() {
  if (isSavingServis) return;
  if (!cartServisGabungan.length) return flash('List kosong. Klik "Tambah Jam Ini ke List".', 'err');

  const btn = document.querySelector('.sticky-bottom-bar .btn-simpan');
  isSavingServis = true;
  if (btn) { btn.innerHTML = 'Memproses...'; btn.disabled = true; }

  const grandTotal = cartServisGabungan.reduce((s, item) => s + item.biayaPelanggan, 0);
  const dpGroup = Math.min(Math.max(0, num('sDpGroup')), grandTotal);
  const metodeDp = $('metodeDpGroup')?.value || 'tunai';
  let bankId = null;
  if (dpGroup > 0) {
    const cekBank = wajibBankNonTunai('bankDp', metodeDp);
    if (!cekBank.ok) { isSavingServis = false; if (btn) { btn.innerHTML = '💾 Proses & Cetak'; btn.disabled = false; } return; }
    bankId = cekBank.bankId;
  }

  const items = cartServisGabungan.map(item => ({
    customer: item.customer, telp: item.telp, produk: item.produk, keluhan: item.keluhan,
    catatan: item.catatan, kondisi_fisik: item.kondisiFisik, garansi: item.garansi,
    is_klaim: item.isKlaim, parent_id: item.parentId || null, jasa: item.jasa,
    is_klaim_produk: !!item.isKlaimProduk, parent_jual_id: item.parentJualId || null,
        parts: item.parts.map(c => ({ id: c.id, nama: c.nama, harga: c.harga, qty: c.qty, gratis: !!c.gratis })),
    baterai: item.baterai.map(c => ({ id: c.id, nama: c.nama, harga: c.harga, qty: c.qty, gratis: !!c.gratis }))
  }));

  try {
    // Satu panggilan atomik: insert servis + parts + baterai, potong stok,
    // catat DP & MDR, tambah poin, dan cek kuota klaim -- lihat rpc_servis.sql
    const rpcArgs = { p_items: items, p_dp: dpGroup, p_metode_dp: metodeDp, p_bank_id: bankId };
    let { data, error } = await supabaseClient.rpc('proses_simpan_servis', rpcArgs);
    if (error && /(persetujuan (?:Admin\/)?Pemilik|khusus Pemilik|otorisasi Pemilik|hanya Pemilik)/i.test(error.message) && !isPemilik()) {
      // Override garansi habis / part-baterai gratis tanpa jasa / garansi manual:
      // hanya Pemilik yang dapat menyetujui (dijalankan langsung lewat sesi Pemilik).
      const ulang = await panggilRpcDenganOtorisasi(error.message, 'proses_simpan_servis', rpcArgs, { ownerOnly: true });
      data = ulang.data; error = ulang.error;
    }
    if (error) throw error;
    if (typeof simpanFotoKondisiPascaRpc === 'function') {
      await simpanFotoKondisiPascaRpc(data, cartServisGabungan);
    }

    flash('Semua servis berhasil disimpan!');
    const hasilCetak = data.items.map((h, i) => ({ ...items[i], srvId: h.id, dpAlokasi: h.dp, sisaAlokasi: h.sisa, biayaPelanggan: h.biaya_pelanggan }));
    try { cetakNotaGabunganServisByData(hasilCetak, data.group_id, dpGroup); } catch (e) { console.error(e); flash('Servis tersimpan, tetapi nota gagal dicetak: ' + e.message, 'err'); }
    resetKeranjangServis();
    ['sNama', 'sHp'].forEach(x => { if ($(x)) $(x).value = ''; });
    tarikSemuaData();
  } catch (e) {
    flash('Gagal: ' + e.message, 'err');
  } finally {
    isSavingServis = false;
    if (btn) { btn.innerHTML = '💾 Simpan Servis'; btn.disabled = false; }
  }
}


// 7. Nota gabungan dari data keranjang
function cetakNotaGabunganServisByData(listData, groupId, dpGroup = 0) {
  const notaId = groupId || listData?.[0]?.srvId || listData?.[0]?.id;
  if (!notaId) return;
  window.open(`https://horopos.com/nota/?id=${encodeURIComponent(notaId)}`, '_blank', 'noopener');
}

async function bayarSisaServis(id) {
  if (isPayingSisaServis) return;
  const s = db.servis.find(x => x.id === id);
  if (!s || s.sisa <= 0) return;

  const res = await pilihPembayaranModal({
    judul: t3(
  `Pelunasan Servis ${s.id} (Sisa: ${rp(s.sisa)})`,
  `Service Balance Payment ${s.id} (Balance: ${rp(s.sisa)})`,
  `维修余款结算 ${s.id} (余款: ${rp(s.sisa)})`
),
defaultNominal: s.sisa,
labelNominal: t3('Nominal Bayar (Rp)', 'Payment Amount (Rp)', '支付金额 (Rp)')
  });
  if (!res) return;

  isPayingSisaServis = true;
  try {
    const { data, error } = await supabaseClient.rpc('bayar_sisa_servis_aman', {
      p_id: id, p_nominal: res.nominal, p_metode: res.metode, p_bank_id: res.bankId
    });
    if (error) throw error;
        flash(data?.paid ? t3('LUNAS', 'PAID', '已付清') : t3(`Sisa ${rp(data?.sisa ?? 0)}`, `Balance ${rp(data?.sisa ?? 0)}`, `余款 ${rp(data?.sisa ?? 0)}`));
    await tarikSemuaData();
    if (data?.paid && s.status === 'selesai') {
      if (confirm(t3(
        'Tagihan sudah LUNAS!\n\nApakah pelanggan langsung mengambil jam sekarang? (Lanjut ke Tanda Tangan Pengambilan)',
        'Bill is PAID!\n\nIs the customer picking up the watch now? (Proceed to Pickup Signature)',
        '账单已付清！\n\n客户现在取表吗？（继续前往取件签名）'
      ))) {
        bukaModalAmbilServis(id);
      }
    }
  } catch (e) {
    if (/bayar_sisa_servis_aman/i.test(e.message || '')) {
      return flash('Jalankan migrasi_perbaikan_keamanan.sql di Supabase terlebih dahulu.', 'err');
    }
    flash('Gagal melunasi: ' + e.message, 'err');
    tarikSemuaData();
  } finally {
    isPayingSisaServis = false;
  }
}

async function ubahStatusServis(id) {
  const s = db.servis.find(x => x.id === id);
  if (!s) return;
  if (String(s.quote_status || '').toLowerCase() === 'ditolak') {
    const lang = (localStorage.getItem('ta_lang') || 'id').toLowerCase();
    const l = lang.startsWith('zh') ? 'zh' : (lang.startsWith('en') ? 'en' : 'id');
    const msg = {
      id: `❌ TIDAK BISA LANJUT: Pelanggan (${s.customer}) telah MENOLAK estimasi untuk ${s.produk}.\n\nBuat estimasi baru jika ada negosiasi ulang, atau siapkan unit untuk diambil.`,
      en: `❌ CANNOT PROCEED: Customer (${s.customer}) has DECLINED the quote for ${s.produk}.\n\nCreate a new quote if renegotiated, or prepare the watch for pickup.`,
      zh: `❌ 无法继续：客户 (${s.customer}) 已拒绝 ${s.produk} 的维修报价。\n\n如需重新协商请修改报价，否则请准备退还手表。`
    };
    alert(msg[l] || msg.id);
    return;
  }
  if (s.status === 'diambil') return flash('Servis sudah diambil, status tidak bisa diubah kembali.', 'err');

  const flow = ['antri', 'proses', 'selesai', 'diambil'];
  const nextStatus = flow[flow.indexOf(s.status) + 1];
  if (nextStatus === 'diambil') {
    if (!s.paid && s.sisa > 0) return flash('Lunasi sisa tagihan dulu sebelum jam diambil.', 'err');
    return bukaModalAmbilServis(id);
  }

  const updateData = { status: nextStatus };
  if (nextStatus === 'selesai' && !s.tgl_selesai) {
    const tanpaGaransi = !!s.is_klaim || !!s.is_klaim_produk || s.garansi === 'tanpa' || /\[(tanpa garansi|no warranty|无保修)\]|tanpa garansi/i.test(s.keluhan || '');
    const bulan = tanpaGaransi ? 0 : +(db.settings.garansi_servis_bulan ?? 3);
    updateData.tgl_selesai = nowISO();
    updateData.garansi_servis_bulan = bulan;
    updateData.tgl_garansi_servis_sampai = bulan > 0 ? tambahBulan(tglLokal(), bulan) : null;
  }

  try {
    await dbOk(supabaseClient.from('servis').update(updateData).eq('id', id));
    await catatLog('STATUS_SERVIS', `Ubah status ${s.id} menjadi ${nextStatus}`);
    if (nextStatus === 'selesai') catatKomisiOtomatis('servis', s.id, s.biaya_pelanggan || 0, `Servis selesai ${s.id} (${s.produk})`);
    flash(`Status menjadi ${nextStatus}`);
    tarikSemuaData();
  } catch (e) { flash('Gagal ubah status: ' + e.message, 'err'); }
}

async function hapusServis(id) {
  if (!isModeHapusAktif()) return flash(pesanModeHapusTerkunci(), 'err');
  if (!isAdmin()) return flash('Akses ditolak.', 'err');
  const s = db.servis.find(x => x.id === id);
  if (!s) return;
  if (!confirm(t3('Hapus servis ini?\n\nStok part/baterai akan dikembalikan, catatan kas/MDR servis ini ikut dibatalkan, dan kuota klaim (jika ada) dikembalikan.', 'Delete this service ticket?\n\nPart/battery stock will be restored, cash/MDR entries will be reversed, and any claim quota will be restored.', '确定删除此维修单吗？\n\n配件/电池库存将回滚，相关现金/MDR记录将撤销，保修额度（如有）也将恢复。'))) return;
  try {
    const { error } = await supabaseClient.rpc('hapus_servis_aman', { p_id: id });
        if (error) throw error;
    await catatLog('HAPUS_SERVIS', `Menghapus servis ${s.id} (${s.customer || '-'} - ${s.produk || '-'})`);
    flash('Servis dihapus & stok/kas dikembalikan secara atomik');
    tarikSemuaData();
  } catch (e) {
    if (cekSesiHabisDanRedirect(e)) return;
    if (/hapus_servis_aman/i.test(e.message || '')) {
      return flash('Jalankan migrasi_perbaikan_keamanan.sql di Supabase terlebih dahulu.', 'err');
    }
    flash('Gagal menghapus: ' + e.message, 'err');
    tarikSemuaData();
  }
}

// === KLAIM GARANSI SERVIS ===
function bisaKlaimGaransi(s) {
  if (!s || s.is_klaim || !s.tgl_garansi_servis_sampai || s.status !== 'diambil') return false;
  if (new Date() > new Date(s.tgl_garansi_servis_sampai + 'T23:59:59')) return false;
  if ((s.klaim_count || 0) >= getRules().maxKlaim) return false;
  return true;
}

function resetModeKlaim() {
  if ($('sParentId')) $('sParentId').value = '';
  if ($('sJasa')) $('sJasa').readOnly = false;
  if ($('sGaransi')) {
    $('sGaransi').value = 'luar';
    $('sGaransi').disabled = false;
  }
  const banner = $('klaimBanner');
  if (banner) banner.style.display = 'none';
  if (typeof sembunyikanDropdownGaransi === 'function') sembunyikanDropdownGaransi();
}

function mulaiKlaimGaransi(id) {
  const s = db.servis.find(x => x.id === id);
  if (!s || !bisaKlaimGaransi(s)) return flash(t3('Tidak bisa diklaim', 'Cannot be claimed', '无法索赔'), 'err');
  if (!confirm(t3(
    `KLAIM GARANSI\n\nPelanggan: ${s.customer}\nSisa kuota: ${getRules().maxKlaim - (s.klaim_count || 0)}x\n\nLanjut?`,
    `WARRANTY CLAIM\n\nCustomer: ${s.customer}\nRemaining quota: ${getRules().maxKlaim - (s.klaim_count || 0)}x\n\nContinue?`,
    `保修索赔\n\n客户: ${s.customer}\n剩余次数: ${getRules().maxKlaim - (s.klaim_count || 0)}次\n\n继续？`
  ))) return;
  $('sNama').value = s.customer; $('sHp').value = s.telp || ''; $('sProduk').value = s.produk;
  $('sGaransi').value = 'luar'; $('sGaransi').disabled = true;
  $('sJasa').value = 0; $('sJasa').readOnly = true; $('sParentId').value = s.id;
  const banner = $('klaimBanner');
  if (banner) {
    banner.style.display = 'block';
    banner.innerHTML = `<b>${t3('MODE KLAIM GARANSI', 'WARRANTY CLAIM MODE', '维修保修索赔模式')}</b> - ${t3('Dari', 'From', '来自')}: ${esc(s.id)}<br><button class="btn-sm danger" onclick="batalKlaimGaransi()">${t3('Batal Klaim', 'Cancel Claim', '取消索赔')}</button>`;
  }
  bukaMenu('servis'); window.scrollTo(0, 0); hitungTotalServis();
}

function batalKlaimGaransi() {
  resetModeKlaim();
  $('sJasa').value = 0;
  if ($('sGaransi')) $('sGaransi').value = 'luar';
  ['sNama', 'sHp', 'sProduk', 'sKeluhan'].forEach(x => { if ($(x)) $(x).value = ''; });
  hitungTotalServis(); flash(t3('Klaim dibatalkan', 'Claim cancelled', '已取消索赔'));
}

// === BATERAI ===
async function tambahStokBaterai() {
  if (!isAdmin()) return flash('Akses ditolak.', 'err');
  const tipe = txt('sbTipe').toUpperCase();
  if (!tipe) return flash('Tipe wajib', 'err');
  const stokInput = Math.max(0, Math.floor(num('sbStok')));
  const hargaBeli = Math.max(0, num('sbBeli'));
  const sb = db.stokBaterai.find(x => x.tipe.toUpperCase() === tipe);
  try {
    if (sb) {
      kunciRestockKeSupplier(tipe);
      return;
    } else {
      const newId = genId('SB');
      if (isPemilik()) await simpanModal('stok_baterai', newId, hargaBeli);
      await dbOk(supabaseClient.from('stok_baterai').insert([{ id: newId, tipe, min_stok: num('sbMin'), harga_jual: num('sbJual'), stok: stokInput }]));
    }
    await catatLog('TAMBAH_BATERAI', 'Menambah stok baterai: ' + tipe);
    flash('Stok baterai berhasil ditambahkan');
    ['sbTipe', 'sbBeli', 'sbJual'].forEach(id => { if ($(id)) $(id).value = ''; });
    $('sbStok').value = 0;
    tarikSemuaData();
  } catch (e) { flash('Gagal: ' + e.message, 'err'); }
}


function pilihBaterai() {
  const sb = db.stokBaterai.find(x => x.id === $('bTipeSel').value);
  if (!sb) return;
  cekKlaimBaterai(txt('bNama'));
}

// Klaim garansi baterai: isi form otomatis dari riwayat (nama, HP, nama jam persis sama),
// supaya sistem bisa mengenali riwayat & menghitung garansi 0% / 50% / penuh sendiri.
function mulaiKlaimBaterai(id) {
  const b = db.baterai.find(x => x.id === id); if (!b) return;
  bukaMenu('baterai');
  $('bNama').value = b.customer || ''; $('bHp').value = b.telp || ''; $('bProduk').value = b.produk || '';
  $('bTgl').value = tglLokal();
  const sbCocok = db.stokBaterai.find(x => x.id === b.sb_id || (x.tipe || '').toUpperCase() === (b.tipe || '').toUpperCase());
  if (sbCocok && sbCocok.stok > 0 && $('bTipeSel')) $('bTipeSel').value = sbCocok.id;
  cekKlaimBaterai(txt('bNama'));
  window.scrollTo(0, 0);
  flash('Data klaim terisi otomatis. Pastikan tipe baterai lalu klik tambah ke list.');
}

function addBateraiCart() {
  const produk = txt('bProduk'), sbId = $('bTipeSel').value;
  if (!produk) return flash('Isi Nama Produk / Jam terlebih dahulu!', 'err');
  if (!sbId) return flash('Pilih Tipe Baterai terlebih dahulu!', 'err');
  const sb = db.stokBaterai.find(x => x.id === sbId);
  if (!sb) return flash('Data baterai tidak ditemukan!', 'err');
  if (sb.stok < 1) return flash('Stok baterai habis!', 'err');

  // Hitung ulang status garansi tepat sebelum masuk keranjang agar tidak pernah stale
  cekKlaimBaterai(txt('bNama'));

  const isKlaimItem = !!(statusKlaimAktif.tipe && statusKlaimAktif.tipe !== 'Normal');
  const refBatId = isKlaimItem && window._lastRefBateraiId ? String(window._lastRefBateraiId) : null;

  const existing = cartBaterai.find(c => normText(c.produk) === normText(produk) && c.sbId === sbId);
  if (existing) {
    if (existing.qty + 1 > sb.stok) return flash(t3('Stok baterai tidak mencukupi!', 'Insufficient battery stock!', '电池库存不足！'), 'err');
    existing.qty += 1;
    if (refBatId && !existing.klaimBateraiId) existing.klaimBateraiId = refBatId;
  } else {
    cartBaterai.push({
      produk, sbId, tipe: sb.tipe,
      harga: Math.round((sb.harga_jual || 0) * statusKlaimAktif.multiplier),
      qty: 1,
      jenisKlaim: statusKlaimAktif.tipe,
      klaimBateraiId: refBatId,
      klaimKode: null
    });
  }
  $('bProduk').value = ''; $('bTipeSel').value = '';
  renderBateraiCart();
  flash(t3('Baterai berhasil ditambahkan ke list', 'Battery added to list', '电池已添加到列表'));
}

function renderBateraiCart() {
  const listEl = $('cartBateraiList'), cardList = $('cardListBaterai'), cardBayar = $('cardPembayaranBaterai'), stickyBar = $('stickyBaterai');
  if (!cartBaterai.length) {
    if (cardList) cardList.style.display = 'none';
    if (cardBayar) cardBayar.style.display = 'none';
    if (stickyBar) stickyBar.style.display = 'none';
    if ($('batEmptyHint')) $('batEmptyHint').style.display = 'block';
    return;
  }
  if ($('batEmptyHint')) $('batEmptyHint').style.display = 'none';
  if (cardList) cardList.style.display = 'block';
  if (cardBayar) cardBayar.style.display = 'block';
  if (stickyBar) stickyBar.style.display = 'flex';
  if (listEl) {
    listEl.innerHTML = cartBaterai.map((c, i) => `
      <div class="item-servis-cart">
        <div class="info">
          <strong>${i + 1}. ${esc(c.produk)} (${esc(c.tipe)}) x${c.qty}</strong><br>
          ${t3('Harga', 'Price', '单价')}: ${rp(c.harga)} | ${t3('Subtotal', 'Subtotal', '小计')}: ${rp(c.harga * c.qty)}
        </div>
        <button type="button" class="btn-sm danger" onclick="hapusBateraiCart(${i})">X</button>
      </div>`).join('');
  }
  updateTotalBaterai();
}

function updateTotalBaterai() {
  const total = cartBaterai.reduce((s, c) => s + (c.harga * c.qty), 0);
  if ($('displayTotalBaterai')) $('displayTotalBaterai').innerText = rp(total);
  const mdr = hitungMDR(total, $('metodeBaterai')?.value);
  const elMdr = $('mdrBateraiInfo');
  if (elMdr) {
    if (mdr > 0) { elMdr.style.display = 'flex'; $('mdrBateraiValue').textContent = '-' + rp(mdr); }
    else elMdr.style.display = 'none';
  }
}

function batalKeranjangBaterai() {
  if (!confirm(t3('Kosongkan list baterai?', 'Clear battery list?', '清空电池列表吗？'))) return;
  cartBaterai = [];
  renderBateraiCart();
}
function hapusBateraiCart(i) { cartBaterai.splice(i, 1); renderBateraiCart(); }

function buatKodeKlaim() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let kode = '';
  for (let i = 0; i < 6; i++) kode += chars[Math.floor(Math.random() * chars.length)];
  return kode;
}

async function simpanBaterai() {
  if (isSavingBaterai) return;
  if (!checkRequired(['bNama'])) return flash(t3('Nama Pelanggan wajib diisi', 'Customer Name is required', '必须填写客户姓名'), 'err');
  if (!cartBaterai.length) return flash(t3('Keranjang baterai masih kosong', 'Battery cart is empty', '电池购物车为空'), 'err');

  const nama = formatNama($('bNama').value), telp = txt('bHp');
  const metode = $('metodeBaterai').value;
  const garansi = num('bGaransi');
  const tglGanti = $('bTgl').value || tglLokal();
  const cekBank = wajibBankNonTunai('bankBaterai', metode);
  if (!cekBank.ok) return;
  const bankId = cekBank.bankId;

  const totalBiaya = cartBaterai.reduce((s, c) => s + (c.harga * c.qty), 0);
  const totalHargaNormal = cartBaterai.reduce((s, c) => {
    const sb = db.stokBaterai.find(x => x.id === c.sbId);
    return s + ((sb ? sb.harga_jual : 0) * c.qty);
  }, 0);

  isSavingBaterai = true;
  try {
    const adaKlaim = cartBaterai.some(c => c.jenisKlaim && c.jenisKlaim !== 'Normal');
    const refBateraiId = cartBaterai.find(c => c.klaimBateraiId)?.klaimBateraiId
      || (window._lastRefBateraiId ? String(window._lastRefBateraiId) : null);

    if (adaKlaim && refBateraiId) {
      const teksPrompt = t3(
        '🔐 Minta pelanggan menyebutkan/mengetik KODE KLAIM dari WA E-Warranty:',
        '🔐 Ask the customer to provide/enter the CLAIM CODE from E-Warranty WA:',
        '🔐 请顾客提供/输入电子保修单（WA）上的索赔码：'
      );
      const inputKode = prompt(teksPrompt);
      if (!inputKode || !inputKode.trim()) {
        isSavingBaterai = false;
        return flash(t3('Klaim dibatalkan: Kode klaim wajib diisi', 'Claim cancelled: Claim code is required', '索赔已取消：必须填写索赔码'), 'err');
      }
      const kodeBersih = inputKode.trim().toUpperCase();
      // verifikasi_kode_klaim bersifat read-only; pemotongan kuota atomik dilakukan di RPC proses_ganti_baterai
      const { data: cek, error: errCek } = await supabaseClient.rpc('verifikasi_kode_klaim', {
        p_baterai_id: refBateraiId,
        p_kode: kodeBersih
      });
      if (errCek || !cek?.ok) {
        isSavingBaterai = false;
        return flash('❌ ' + (cek?.msg || errCek?.message || t3('Kode klaim tidak cocok', 'Invalid claim code', '索赔码不匹配')), 'err');
      }
      cartBaterai.forEach(c => {
        if (c.jenisKlaim && c.jenisKlaim !== 'Normal') {
          c.klaimBateraiId = c.klaimBateraiId || refBateraiId;
          c.klaimKode = kodeBersih;
        }
      });
      flash(t3(`✅ Kode klaim valid! Sisa kuota: ${cek.sisa}`, `✅ Valid claim code! Remaining quota: ${cek.sisa}`, `✅ 索赔码有效！剩余次数：${cek.sisa}`));
    }

    const items = cartBaterai.map(c => {
      const itemPayload = { produk: c.produk, sb_id: c.sbId, harga: c.harga, qty: c.qty, jenis_klaim: c.jenisKlaim };
      if (c.klaimBateraiId) itemPayload.klaim_baterai_id = String(c.klaimBateraiId);
      if (c.klaimKode) itemPayload.klaim_kode = String(c.klaimKode);
      return itemPayload;
    });
    const rpcArgs = {
      p_items: items, p_customer: nama, p_telp: telp || null, p_tgl_ganti: tglGanti,
      p_garansi_bulan: garansi, p_metode: metode, p_bank_id: bankId
    };

    let { data, error } = await supabaseClient.rpc('proses_ganti_baterai', rpcArgs);
    if (error && /(diproses oleh (?:Admin atau )?Pemilik|khusus Pemilik|persetujuan Pemilik|hanya Pemilik)/i.test(error.message) && !isPemilik()) {
      // Harga di bawah normal / klaim tanpa kode valid: hanya Pemilik yang dapat melakukan override.
      const ulang = await panggilRpcDenganOtorisasi(
        t3(
          `Klaim/diskon baterai ${nama}: normal ${rp(totalHargaNormal)}, dibayar ${rp(totalBiaya)}`,
          `Battery claim/discount ${nama}: normal ${rp(totalHargaNormal)}, paid ${rp(totalBiaya)}`,
          `电池保修/折扣 ${nama}：原价 ${rp(totalHargaNormal)}，实付 ${rp(totalBiaya)}`
        ),
        'proses_ganti_baterai', rpcArgs, { ownerOnly: true }
      );
      data = ulang.data; error = ulang.error;
    }
    if (error) throw error;

    await catatLog('BATERAI', `Ganti baterai ${items.length} item untuk ${nama} (${rp(data.total)})`);
    catatKomisiOtomatis('baterai', data.items?.[0]?.id || 'BAT', items.reduce((a, x) => a + (x.qty || 1), 0), `Ganti baterai ${nama}`);
    const listCetak = (data.items || []).map((h, i) => ({
      ...items[i],
      id: h.id,
      group_id: h.group_id || data.group_id || h.id,
      tgl_expired: h.tgl_expired,
      biaya: h.biaya,
      kode_klaim: h.kode_klaim || null
    }));
    try { cetakStrukGabunganBaterai(listCetak, nama, telp, data.total); } catch (e) { console.error(e); flash(t3('Data tersimpan, tetapi struk gagal dicetak: ', 'Data saved, but receipt failed to print: ', '数据已保存，但小票打印失败：') + e.message, 'err'); }

    // Ambil kode klaim yang dibuat otomatis oleh server (RPC proses_ganti_baterai) untuk WA E-Warranty Fonnte
    if (garansi > 0 && telp) {
      const daftarKode = [];
      for (const item of listCetak) {
        if ((!item.jenis_klaim || item.jenis_klaim === 'Normal') && item.kode_klaim) {
          daftarKode.push(`• ${item.produk}: *${item.kode_klaim}* (Exp: ${item.tgl_expired || '-'})`);
        }
      }
      if (daftarKode.length) {
        const notaBatId = listCetak[0]?.group_id || listCetak[0]?.id || '';
        const linkNotaBat = notaBatId ? `\n\n📄 *Kartu E-Warranty & PDF:*\nhttps://horopos.com/nota/?id=${encodeURIComponent(notaBatId)}` : '';
        const linkNotaEn  = notaBatId ? `\n\n📄 *E-Warranty Card & PDF:*\nhttps://horopos.com/nota/?id=${encodeURIComponent(notaBatId)}` : '';
        const linkNotaZh  = notaBatId ? `\n\n📄 *电子保修卡 / PDF:*\nhttps://horopos.com/nota/?id=${encodeURIComponent(notaBatId)}` : '';

        const pesanWA = {
          id: `Halo ${nama},\nTerima kasih telah mengganti baterai jam tangan Anda.\n\n*E-WARRANTY & KODE KLAIM*\n${daftarKode.join('\n')}\n\nSimpan pesan ini. Tunjukkan kode di atas saat melakukan klaim garansi.${linkNotaBat}`,
          en: `Hello ${nama},\nThank you for replacing your watch battery with us.\n\n*E-WARRANTY & CLAIM CODE*\n${daftarKode.join('\n')}\n\nPlease save this message and show the code above when claiming your warranty.${linkNotaEn}`,
          zh: `您好 ${nama}，\n感谢您在本店更换手表电池。\n\n*电子保修单与索赔码*\n${daftarKode.join('\n')}\n\n请保存此消息，申请保修时请出示以上索赔码。${linkNotaZh}`
        }[getLangAktif()];
        openWA(telp, pesanWA, true);
      }
    }

    cartBaterai = [];
    renderBateraiCart();
    ['bNama', 'bHp', 'bProduk'].forEach(id => { if ($(id)) $(id).value = ''; });
    statusKlaimAktif = { multiplier: 1, tipe: 'Normal' };
    window._lastRefBateraiId = null;
    if ($('infoKlaimBaterai')) $('infoKlaimBaterai').style.display = 'none';
    tarikSemuaData();
  } catch (e) {
    flash(t3('Gagal: ', 'Failed: ', '失败：') + (e?.message || e), 'err');
    tarikSemuaData();
  } finally { isSavingBaterai = false; }
}


async function hapusBaterai(id) {
  if (!isModeHapusAktif()) return flash(pesanModeHapusTerkunci(), 'err');
  if (!isPemilik()) return flash('Hanya Pemilik yang bisa menghapus', 'err');
  if (!confirm(t3('Hapus data riwayat baterai ini?', 'Delete this battery history record?', '确定删除此电池历史记录吗？'))) return;
  try {
    await dbOk(supabaseClient.from('baterai').delete().eq('id', id));
    await catatLog('HAPUS_BATERAI', 'Menghapus riwayat baterai ID: ' + id);
    flash('Dihapus');
    tarikSemuaData();
  } catch (e) { flash('Gagal: ' + e.message, 'err'); }
}

async function editStokBaterai(id) {
  if (!isAdmin()) return flash('Akses ditolak', 'err');
  const sb = db.stokBaterai.find(x => x.id === id);
  if (!sb) return;
  const min = prompt(t3('Min Stok:', 'Min Stock:', '最低库存：'), sb.min_stok); if (min === null) return;
  const beli = prompt(t3('Harga Beli:', 'Purchase Price:', '进货价：'), sb.harga_beli); if (beli === null) return;
  const jual = prompt(t3('Harga Jual:', 'Selling Price:', '售价：'), sb.harga_jual); if (jual === null) return;
  try {
    await dbOk(supabaseClient.from('stok_baterai').update({ min_stok: +min || 0, harga_jual: +jual || 0 }).eq('id', id));
    if (isPemilik()) await simpanModal('stok_baterai', id, +beli || 0);
    await catatLog('EDIT_BATERAI', 'Mengubah data baterai: ' + sb.tipe);
    flash('Data baterai diperbarui');
    tarikSemuaData();
  } catch (e) { flash('Gagal: ' + e.message, 'err'); }
}


async function hapusStokBaterai(id) {
  if (!isModeHapusAktif()) return flash(pesanModeHapusTerkunci(), 'err');
  if (!isPemilik()) return flash('Hanya Pemilik yang bisa menghapus', 'err');
  if (!confirm(t3('Hapus tipe baterai ini?', 'Delete this battery type?', '确定删除此电池型号吗？'))) return;
  try {
    await dbOk(supabaseClient.from('stok_baterai').delete().eq('id', id));
    await catatLog('HAPUS_STOK_BATERAI', 'Menghapus tipe baterai ID: ' + id);
    flash('Tipe baterai dihapus');
    tarikSemuaData();
  } catch (e) { flash('Gagal menghapus (mungkin sudah dipakai di transaksi): ' + e.message, 'err'); }
}

function cekKlaimBaterai(nama) {
  const infoKlaim = $('infoKlaimBaterai');
  const reset = () => { statusKlaimAktif = { multiplier: 1, tipe: 'Normal' }; if (infoKlaim) infoKlaim.style.display = 'none'; };
  window._lastRefBateraiId = null;
  const produkInput = normText(txt('bProduk'));
  const namaNorm = normText(nama);
  if (!namaNorm || !produkInput || produkInput === '-') return reset();

  const telp = txt('bHp').replace(/\D/g, '');
  const tglBaru = new Date(($('bTgl')?.value || tglLokal()) + 'T00:00:00');

  const riwayat = db.baterai
    .filter(b => (normText(b.customer) === namaNorm || (telp && (b.telp || '').replace(/\D/g, '') === telp)) && normText(b.produk) === produkInput)
    .sort((a, b) => new Date(b.waktu || b.tgl_ganti) - new Date(a.waktu || a.tgl_ganti));
  if (!riwayat.length) return reset();

  const tglLama = new Date(riwayat[0].tgl_ganti + 'T00:00:00');
  if (isNaN(tglBaru.getTime()) || isNaN(tglLama.getTime())) return reset();

  let selisih = (tglBaru.getFullYear() - tglLama.getFullYear()) * 12 + (tglBaru.getMonth() - tglLama.getMonth());
  if (tglBaru.getDate() < tglLama.getDate()) selisih--;

  const terakhir = riwayat[0];
  window._lastRefBateraiId = terakhir.id; 
  const isDariPos = String(terakhir.group_id || '').startsWith('TRX');
  const sudahPernahKlaim = (terakhir.jenis_klaim && terakhir.jenis_klaim !== 'Normal') || (!isDariPos && Number(terakhir.biaya || 0) === 0);

  let pesan, warna, warnaTeks;
  if (sudahPernahKlaim) {
    statusKlaimAktif = { multiplier: 1, tipe: 'Normal' };
    pesan = `❌ SUDAH PERNAH KLAIM (${terakhir.jenis_klaim || 'Gratis'} pada ${new Date(terakhir.tgl_ganti).toLocaleDateString(getDateLocale())}). Klaim baterai hanya 1x & harga khusus tidak berlaku. Biaya: Full`;
    warna = '#fee2e2'; warnaTeks = '#7f1d1d';
  } else if (selisih <= getRules().batPenuh) {
    statusKlaimAktif = { multiplier: 0, tipe: 'Garansi (Gratis)' };
    pesan = `✅ MASIH GARANSI (Bulan ke-${selisih}, belum pernah klaim). Klaim 1x GRATIS: Rp 0`;
    warna = '#dcfce7'; warnaTeks = '#14532d';
  } else if (selisih <= getRules().batSetengah) {
    statusKlaimAktif = { multiplier: 0.5, tipe: 'Harga Khusus 50%' };
    pesan = `🎁 HARGA KHUSUS / DISKON 50% (Bulan ke-${selisih}, tidak ada klaim selama masa garansi). Biaya: 50%`;
    warna = '#fef3c7'; warnaTeks = '#78350f';
  } else {
    statusKlaimAktif = { multiplier: 1, tipe: 'Normal' };
    pesan = `❌ LEWAT GARANSI & HARGA KHUSUS (>${getRules().batSetengah} bulan, bulan ke-${selisih}). Biaya Baterai: Full`;
    warna = '#fee2e2'; warnaTeks = '#7f1d1d';
  }
  if (infoKlaim) {
    infoKlaim.style.display = 'block';
    infoKlaim.textContent = pesan;
    infoKlaim.style.background = warna;
    infoKlaim.style.color = warnaTeks;
    infoKlaim.style.border = '1.5px solid ' + warnaTeks;
  }
}

// === KAS & KEUANGAN ===
async function simpanKasManual() {
  if (!isAdmin()) return flash('Akses ditolak.', 'err');
  if (!checkRequired(['kasNominal', 'kasKet'])) return flash('Lengkapi nominal & keterangan', 'err');
  const nominal = num('kasNominal'), ket = txt('kasKet');
  const metode = $('kasMetode').value, jenis = $('kasJenis').value;
  const tgl = $('kasTgl')?.value || tglLokal();
  if (nominal <= 0) return flash('Nominal tidak valid', 'err');
  try {
    // waktu mengikuti tanggal yang dipilih agar masuk laporan bulan yang benar
    const cekBank = wajibBankNonTunai('kasBank', metode);
    if (!cekBank.ok) return;
    const waktu = tgl === tglLokal() ? nowISO() : new Date(tgl + 'T12:00:00').toISOString();
    await catatKas({ waktu, jenis, metode, nominal, keterangan: ket, sumber: 'manual', bank_id: cekBank.bankId });
    await catatLog('KAS_MANUAL', `Input kas ${jenis} - ${ket} (${rp(nominal)})`);
    flash('Kas dicatat');
    ['kasNominal', 'kasKet'].forEach(x => { $(x).value = ''; });
    tarikSemuaData();
  } catch (e) { flash('Gagal: ' + e.message, 'err'); }
}

async function tambahBank() {
  if (!isAdmin()) return flash('Akses ditolak.', 'err');
  if (!checkRequired(['bankNama'])) return flash('Nama bank wajib', 'err');
  try {
    await dbOk(supabaseClient.from('bank').insert([{ id: genId('BNK'), nama: txt('bankNama'), no: txt('bankNo'), saldo_awal: num('bankSaldoAwal') }]));
    await catatLog('TAMBAH_REKENING', 'Menambah rekening bank: ' + txt('bankNama'));
    flash('Rekening ditambahkan');
    ['bankNama', 'bankNo', 'bankSaldoAwal'].forEach(x => { if ($(x)) $(x).value = ''; });
    tarikSemuaData();
  } catch (e) { flash('Gagal: ' + e.message, 'err'); }
}

async function editBank(id) {
  if (!isAdmin()) return flash('Akses ditolak', 'err');
  const b = db.bank.find(x => x.id === id);
  if (!b) return;
  const input = prompt(t3(`Masukkan Saldo Awal baru untuk ${b.nama} (Rp):`, `Enter new Opening Balance for ${b.nama} (Rp):`, `请输入 ${b.nama} 的新期初余额（Rp）：`), b.saldo_awal);
  if (input === null) return;
  const saldo = +input;
  if (isNaN(saldo)) return flash('Nominal tidak valid', 'err');
  try {
    await dbOk(supabaseClient.from('bank').update({ saldo_awal: saldo }).eq('id', id));
    await catatLog('EDIT_BANK', `Mengubah saldo awal ${b.nama} menjadi ${rp(saldo)}`);
    flash('Saldo Awal berhasil diperbarui');
    tarikSemuaData();
  } catch (e) { flash('Gagal: ' + e.message, 'err'); }
}

async function hapusBank(id) {
  if (!isModeHapusAktif()) return flash(pesanModeHapusTerkunci(), 'err');
  if (!isAdmin() || !confirm(t3('Hapus rekening bank ini?', 'Delete this bank account?', '确定删除此银行账户吗？'))) return;
  try {
    await dbOk(supabaseClient.from('bank').delete().eq('id', id));
    await catatLog('HAPUS_BANK', 'Menghapus rekening ID: ' + id);
    flash('Rekening berhasil dihapus');
    tarikSemuaData();
  } catch (e) { flash('Gagal: ' + e.message, 'err'); }
}

const saldoBankSistem = b => {
  const masuk = db.kas.filter(k => k.bank_id === b.id && k.jenis === 'masuk').reduce((s, k) => s + k.nominal, 0);
  const keluar = db.kas.filter(k => k.bank_id === b.id && k.jenis === 'keluar').reduce((s, k) => s + k.nominal, 0);
  return (b.saldo_awal || 0) + masuk - keluar;
};

async function rekonsiliasiBank(id) {
  if (!isAdmin()) return flash('Akses ditolak', 'err');
  const b = db.bank.find(x => x.id === id);
  if (!b) return;
  const saldoSistem = saldoBankSistem(b);
  const inputSaldo = prompt(t3(`REKONSILIASI BANK ${b.nama}\n\nSaldo Sistem: ${rp(saldoSistem)}\n\nMasukkan Saldo Aktual (sesuai m-banking/ATM):`, `BANK RECONCILIATION ${b.nama}\n\nSystem Balance: ${rp(saldoSistem)}\n\nEnter Actual Balance (per m-banking/ATM):`, `银行对账 ${b.nama}\n\n系统余额：${rp(saldoSistem)}\n\n请输入实际余额（以网银/ATM为准）：`));
  if (inputSaldo === null) return;
  const saldoAktual = +inputSaldo;
  if (isNaN(saldoAktual)) return flash('Nominal tidak valid', 'err');
  const selisih = saldoAktual - saldoSistem;
  if (selisih === 0) return flash('Rekonsiliasi selesai. Saldo sudah sesuai 100%.', 'ok');

  const alasan = prompt(t3(`Selisih: ${selisih > 0 ? '+' : ''}${rp(selisih)}\n\nMasukkan alasan penyesuaian (contoh: Bunga Bank, Biaya Admin, Koreksi Transfer):`, `Difference: ${selisih > 0 ? '+' : ''}${rp(selisih)}\n\nEnter adjustment reason (e.g. Bank Interest, Admin Fee, Transfer Correction):`, `差额：${selisih > 0 ? '+' : ''}${rp(selisih)}\n\n请输入调整原因（例如：银行利息、手续费、转账更正）：`));
  if (!alasan) return flash('Alasan penyesuaian wajib diisi', 'err');
  const jenis = selisih > 0 ? 'masuk' : 'keluar', nominal = Math.abs(selisih);
  try {
    await catatKas({ jenis, metode: 'transfer', nominal, keterangan: `Penyesuaian Rekonsiliasi ${b.nama}: ${alasan}`, sumber: 'rekonsiliasi', bank_id: b.id });
    await catatLog('REKONSILIASI_BANK', `${b.nama}: ${jenis} ${rp(nominal)} - ${alasan}`);
    flash(`Rekonsiliasi berhasil. Saldo disesuaikan ${selisih > 0 ? '+' : ''}${rp(selisih)}`, 'ok');
    tarikSemuaData();
  } catch (e) { flash('Gagal: ' + e.message, 'err'); }
}

async function simpanKasKecilKasir() {
  const jenis = $('kkJenis').value, nominal = num('kkNominal'), ket = txt('kkKet');
  if (nominal <= 0) return flash('Nominal harus lebih dari 0', 'err');
  if (!ket || ket.length < 5) return flash('Keterangan wajib diisi (minimal 5 karakter)', 'err');

  // 1. Hitung total keluar hari ini (konversi ke tanggal lokal agar akurat lewat tengah malam)
  const hariIni = tglLokal();
  const totalKeluarHariIni = (db.kas || [])
    .filter(k => {
      const sumber = String(k.sumber || '').toLowerCase();
      const jenisItem = String(k.jenis || '').toLowerCase();
      if (sumber !== 'kas_kecil' || jenisItem !== 'keluar') return false;
      const rawTgl = k.waktu || k.tanggal || k.tgl || k.created_at || '';
      const tglLokalItem = String(rawTgl).includes('T')
        ? new Date(rawTgl).toLocaleDateString('en-CA')
        : String(rawTgl).slice(0, 10);
      return tglLokalItem === hariIni;
    })
    .reduce((s, k) => s + Number(k.nominal || 0), 0);

  if (jenis === 'keluar' && !isPemilik() && nominal > 200000) {
    return flash(t3(
      `Batas maksimal pengeluaran kas kecil untuk Kasir & Admin adalah ${rp(200000)}.`,
      `Maximum petty cash expense limit for Cashier & Admin is ${rp(200000)}.`,
      `收银员与管理员的备用金支出上限为 ${rp(200000)}。`
    ), 'err');
  }

  try {
    const { error } = await supabaseClient.rpc('catat_kas_kecil', {
      p_jenis: jenis,
      p_nominal: nominal,
      p_keterangan: ket
    });
    if (error) throw error;
    await catatLog('KAS_KECIL', `Input ${jenis} - ${ket} (${rp(nominal)})`);

    // 2. Notifikasi instan ke Telegram Pemilik (aman tanpa ReferenceError)
    if (typeof kirimTelegram === 'function') {
      const userAktif = (typeof currentTenant !== 'undefined' && (currentTenant?.nama_user || currentTenant?.nama)) || 'Kasir';
      const icon = jenis === 'keluar' ? '💸' : '💰';
      kirimTelegram(`${icon} *KAS KECIL (${jenis.toUpperCase()})*\n👤 Oleh: ${userAktif}\n💵 Nominal: ${rp(nominal)}\n📝 Ket: ${ket}\n📊 Total keluar hari ini: ${rp(jenis === 'keluar' ? totalKeluarHariIni + nominal : totalKeluarHariIni)}`);
    }

    flash('Kas kecil dicatat');
    ['kkNominal', 'kkKet'].forEach(x => { $(x).value = ''; });
    tarikSemuaData();
  } catch (e) { flash('Gagal mencatat kas kecil: ' + (e?.message || e), 'err'); }
}

async function hapusJual(id) {
  if (!isModeHapusAktif()) return flash(pesanModeHapusTerkunci(), 'err');
  if (!isPemilik()) return flash('Hanya Pemilik yang bisa menghapus transaksi penjualan', 'err');
  if (!confirm(t3('⚠️ Hapus transaksi penjualan ini?\n\nStok produk akan dikembalikan, dan catatan kas terkait ikut terhapus.', '⚠️ Delete this sales transaction?\n\nProduct stock will be restored and related cash records will be deleted.', '⚠️ 确定删除此销售记录吗？\n\n商品库存将恢复，相关现金记录也将一并删除。'))) return;
  try {
    const { error } = await supabaseClient.rpc('hapus_jual', { p_id: id });
    if (error) throw error;
    flash('Transaksi penjualan dihapus, stok dikembalikan');
    tarikSemuaData();
  } catch (e) { flash('Gagal menghapus: ' + e.message, 'err'); }
}

const SUMBER_KAS_OTOMATIS = ['jual', 'servis', 'baterai', 'pembelian', 'pelunasan_hutang', 'mdr'];
function isKasOtomatis(k) {
  if (!k) return false;
  const s = String(k.sumber || '').trim().toLowerCase();
  if (SUMBER_KAS_OTOMATIS.includes(s)) return true;
  if (String(k.ref_id || '').trim() !== '') return true;
  return false;
}

async function hapusKas(id) {
  if (!isModeHapusAktif()) return flash(pesanModeHapusTerkunci(), 'err');
  if (!isPemilik()) {
    return flash(t3(
      'Akses ditolak. Hanya Pemilik yang bisa menghapus transaksi kas.',
      'Access denied. Only Owner can delete cash records.',
      '拒绝访问。仅店主可删除现金记录。'
    ), 'err');
  }
  const k = (db.kas || []).find(x => x.id === id);
  if (k && isKasOtomatis(k)) {
    return flash(t3(
      'Transaksi kas otomatis tidak dapat dihapus dari menu Kas. Batalkan dari menu sumbernya agar stok & jurnal akuntansi tetap sinkron.',
      'Automatic cash entries cannot be deleted from the Cash menu. Cancel them from their source menu to keep stock & accounting journals in sync.',
      '自动现金记录不能在现金菜单中删除。请从来源菜单取消，以保持库存与会计分录同步。'
    ), 'err');
  }
  if (!confirm(t3('⚠️ Yakin ingin menghapus riwayat kas ini?\n\nTindakan ini menghapus data secara permanen dan mempengaruhi total saldo.', '⚠️ Are you sure you want to delete this cash record?\n\nThis action permanently deletes the data and affects the total balance.', '⚠️ 确定要删除此现金记录吗？\n\n此操作将永久删除数据并影响总余额。'))) return;
  try {
    const { data, error } = await supabaseClient.from('kas').delete().eq('id', id).select('id');
    if (error || !data || data.length === 0) {
      return flash(t3(
        'Gagal menghapus transaksi kas' + (error?.message ? ': ' + error.message : ' (tidak ada data terhapus / akses ditolak).'),
        'Failed to delete cash record' + (error?.message ? ': ' + error.message : ' (no rows deleted / access denied).'),
        '删除现金记录失败' + (error?.message ? '：' + error.message : '（未删除任何记录 / 访问被拒绝）。')
      ), 'err');
    }
    await catatLog('HAPUS_KAS', `Menghapus kas ${id}${k ? ` (${k.jenis} ${rp(k.nominal)} - ${k.keterangan})` : ''}`);
    flash(t3('Transaksi kas berhasil dihapus', 'Cash record deleted successfully', '现金记录已成功删除'));
    tarikSemuaData();
  } catch (e) {
    flash(t3('Gagal menghapus: ', 'Failed to delete: ', '删除失败：') + (e?.message || e), 'err');
  }
}

// === SETTINGS ===
async function simpanSetting(data, aksi, detail, pesan) {
  if (!isPemilik()) return flash('Hanya Pemilik yang bisa mengubah pengaturan.', 'err');
  try {
    const row = { id: 'toko', ...data };
    if (currentTenant.toko_id) row.toko_id = currentTenant.toko_id;
    await dbOk(supabaseClient.from('settings').upsert(row, { onConflict: 'toko_id,id' }));
    if (aksi === 'SETTING' && currentTenant.toko_id && data.nama) {
      await dbOk(supabaseClient.from('toko').update({
        nama_toko: data.nama, alamat: data.alamat || '', no_wa: data.telp || '',
        footer_struk: data.footer || '', syarat_wa: data.syarat || '', syarat_singkat: data.syarat_singkat || ''
      }).eq('id', currentTenant.toko_id));
      if (currentTenant.toko) {
        currentTenant.toko.nama_toko = data.nama;
        currentTenant.toko.alamat = data.alamat || '';
        currentTenant.toko.no_wa = data.telp || '';
      }
      terapkanIdentitasToko();
    }
    await catatLog(aksi, detail);
    flash(pesan);
    tarikSemuaData();
  } catch (e) { flash('Gagal menyimpan: ' + e.message, 'err'); }
}
const simpanToko = () => simpanSetting({ nama: txt('tkNama'), telp: txt('tkTelp'), alamat: txt('tkAlamat'), footer: txt('tkFooter'), syarat: txt('tkSyarat'), syarat_singkat: txt('tkSyaratSingkat') }, 'SETTING', 'Mengubah Identitas Toko', 'Identitas disimpan');
const simpanMDR = () => simpanSetting({
  mdr_cc_bca: num('setMdrCcBca'), mdr_cc_vm: num('setMdrCcVm'), mdr_cc_amex: num('setMdrCcAmex'),
  mdr_dc_bca: num('setMdrDcBca'), mdr_dc_lain: num('setMdrDcLain'), mdr_dc_maestro: num('setMdrDcMaestro'),
  mdr_qris_besar: num('setMdrQrisBesar'), mdr_transfer: num('setMdrTransfer')
}, 'SETTING_MDR', 'Mengubah pengaturan MDR', 'Pengaturan MDR disimpan');
const simpanGaransiServis = () => simpanSetting({
  garansi_servis_bulan: num('setGaransiServisBulan'),
  max_klaim_servis: Math.max(1, num('setMaxKlaimServis') || 2),
  garansi_baterai_penuh_bulan: num('setBatPenuhBulan'),
  garansi_baterai_setengah_bulan: num('setBatSetengahBulan')
}, 'SETTING_GARANSI', 'Mengubah aturan garansi servis & baterai', 'Aturan garansi & baterai disimpan!');
const simpanAturanDiskon = () => simpanSetting({ diskon_persen: num('setDiskonPersen'), diskon_nominal: num('setDiskonNominal') }, 'SETTING_DISKON', 'Mengubah aturan diskon', 'Aturan diskon disimpan');

function isiFormSetting(paksa = false) {
  const s = db.settings;
  if (!s) return;
  const isi = (id, val) => { const el = $(id); if (el && (paksa || el !== document.activeElement)) el.value = val; };
  isi('tkNama', s.nama || ''); isi('tkTelp', s.telp || ''); isi('tkAlamat', s.alamat || ''); isi('tkFooter', s.footer || '');
  isi('tkSyarat', s.syarat || TOKO_DEFAULT.syarat); isi('tkSyaratSingkat', s.syarat_singkat || TOKO_DEFAULT.syaratSingkat);
  isi('setGaransiServisBulan', s.garansi_servis_bulan ?? 3);
  isi('setMaxKlaimServis', s.max_klaim_servis ?? 2);
  isi('setBatPenuhBulan', s.garansi_baterai_penuh_bulan ?? 6);
  isi('setBatSetengahBulan', s.garansi_baterai_setengah_bulan ?? 9);
  isi('setMdrCcBca', s.mdr_cc_bca ?? 1.5); isi('setMdrCcVm', s.mdr_cc_vm ?? 2); isi('setMdrCcAmex', s.mdr_cc_amex ?? 3.25);
  isi('setMdrDcBca', s.mdr_dc_bca ?? 0.15); isi('setMdrDcLain', s.mdr_dc_lain ?? 1); isi('setMdrDcMaestro', s.mdr_dc_maestro ?? 2);
  isi('setMdrQrisBesar', s.mdr_qris_besar ?? 0.7); isi('setMdrTransfer', s.mdr_transfer ?? 0);
  isi('setDiskonPersen', s.diskon_persen ?? 10); isi('setDiskonNominal', s.diskon_nominal ?? 20000);
}

// === LABEL & MDR ===
function labelMetode(m) {
  const labels = {
    tunai: t3('Tunai', 'Cash', '现金'),
    transfer: t3('Transfer', 'Transfer', '转账'),
    qris: 'QRIS',
    hutang: t3('Hutang', 'Debt', '赊账'),
    edc_cc_bca: t3('BCA Card', 'BCA Card', 'BCA信用卡'),
    edc_cc_vm: 'Visa/Master/JCB',
    edc_cc_amex: 'Amex',
    edc_dc_bca: t3('Debit BCA', 'BCA Debit', 'BCA借记卡'),
    edc_dc_lain: t3('Debit Bank Lain', 'Other Debit', '其他借记卡'),
    edc_dc_maestro: 'Maestro'
  };
  return labels[m] || m;
}

function hitungMDR(total, metode) {
  if (!metode || metode === 'tunai' || metode === 'hutang') return 0;
  const s = db.settings || {};
  const v = (k, def) => (s[k] === null || s[k] === undefined || s[k] === '') ? def : +s[k];   // nilai 0 tetap dihormati
  const pct = (k, def) => Math.round(total * v(k, def) / 100);
  switch (metode) {
    case 'transfer': return v('mdr_transfer', 0);
    case 'qris': return total <= 100000 ? 0 : pct('mdr_qris_besar', 0.7);
    case 'edc_cc_bca': return pct('mdr_cc_bca', 1.5);
    case 'edc_cc_vm': return pct('mdr_cc_vm', 2);
    case 'edc_cc_amex': return pct('mdr_cc_amex', 3.25);
    case 'edc_dc_bca': return pct('mdr_dc_bca', 0.15);
    case 'edc_dc_lain': return pct('mdr_dc_lain', 1);
    case 'edc_dc_maestro': return pct('mdr_dc_maestro', 2);
    default: return 0;
  }
}

function cetakHTML(html) {
  if (typeof trStruk === 'function') {
    const _imgs = [];
    html = html.replace(/data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=]+/g, m => {
      _imgs.push(m);
      return `__IMG_SAFE_${_imgs.length - 1}__`;
    });
    html = trStruk(html);
    html = html.replace(/__IMG_SAFE_(\d+)__/g, (_, i) => _imgs[i]);
  }
 
  // 3. Tampilkan Modal Preview Struk (aman di APK & Browser, selalu ada tombol Kembali)
  cetakViaBrowser(html);
}

let __lastPrintHTML = '';
function cetakViaBrowser(html) {
  __lastPrintHTML = html;
  let ov = $('modalPreviewStruk');
  if (ov) ov.remove();
  ov = document.createElement('div');
  ov.id = 'modalPreviewStruk';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.88);z-index:9950;display:flex;flex-direction:column;padding:12px;';
  ov.innerHTML = `
    <div style="max-width:460px;width:100%;margin:auto;background:#ffffff;border-radius:14px;overflow:hidden;display:flex;flex-direction:column;max-height:92vh;box-shadow:0 12px 35px rgba(0,0,0,.5);">
      <div style="background:#0f1f3d;color:#fbbf24;padding:12px 14px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <b style="font-size:15px;">🧾 Preview Nota / Struk</b>
        <button type="button" onclick="$('modalPreviewStruk').remove()" style="background:#dc2626;color:#fff;border:none;border-radius:8px;padding:8px 14px;font-weight:800;font-size:14px;">✕ Kembali</button>
      </div>
      <iframe id="framePreviewStruk" style="width:100%;flex:1;min-height:360px;border:none;background:#fff;"></iframe>
      <div style="padding:10px 12px;background:#f8fafc;border-top:1.5px solid #cbd5e1;display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <button type="button" onclick="printIframeStruk()" style="background:#2563eb;color:#fff;border:none;border-radius:10px;padding:12px;font-weight:800;font-size:14px;">🖨️ Print Browser</button>
      </div>
    </div>`;
  document.body.appendChild(ov);
  const fr = $('framePreviewStruk');
  if (fr && fr.contentWindow) {
    fr.contentWindow.document.open();
    fr.contentWindow.document.write(html);
    fr.contentWindow.document.close();
  }
}

function printIframeStruk() {
  const fr = $('framePreviewStruk');
  try {
    if (fr && fr.contentWindow) {
      fr.contentWindow.focus();
      fr.contentWindow.print();
    }
  } catch (e) {
    flash('Fitur simpan PDF tidak didukung langsung di perangkat ini. Gunakan tautan Nota Digital via WA.', 'err');
  }
}

// === AUDIT LOG & AUDIT STOK ===
async function catatLog(aksi, detail) {
  if (!supabaseClient) return;
  const { error } = await supabaseClient.from('audit_log').insert([{
    id: genId('LOG'), waktu: nowISO(),
    user_name: sessionStorage.getItem('ta_user') || 'guest',
    role: sessionStorage.getItem('ta_role') || 'guest', aksi, detail
  }]);
  if (error) {
    console.error('❌ GAGAL SIMPAN AUDIT LOG:', error.message);
    cekSesiHabisDanRedirect(error);
  }
}

function renderAuditLog() {
  const el = $('listAuditLog'); if (!el) return;
  const q = txt('cariAuditLog').toLowerCase();
  let list = db.auditLog || [];
  if (q) list = list.filter(l => (l.user_name || '').toLowerCase().includes(q) || (l.aksi || '').toLowerCase().includes(q));
  if (filterAuditUser === 'admin') list = list.filter(l => l.role === 'admin' || l.role === 'pemilik');
  else if (filterAuditUser === 'kasir') list = list.filter(l => l.role === 'kasir');
  el.innerHTML = list.length ? list.map(l => `
    <div style="font-size:12px; border-bottom:1px solid #eee; padding:8px;">
      <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
        <strong>${new Date(l.waktu).toLocaleString(getDateLocale())}</strong>
        <span class="badge ${l.role === 'admin' || l.role === 'pemilik' ? 'danger' : 'proses'}">${esc(l.user_name)} (${esc(l.role)})</span>
      </div>
      <span style="color:#0284c7; font-weight:bold;">${esc(l.aksi)}</span>: ${esc(l.detail)}
    </div>`).join('') : '<div class="empty">Belum ada aktivitas.</div>';
}

function renderAuditGlobal() {
  const card = $('cardAuditBarang');
  if (card) card.style.display = isPemilik() ? '' : 'none';
  if (!isPemilik()) return;
  const el = $('listAuditGlobal'); if (!el) return;
  const q = txt('cariAudit').toLowerCase();
  const all = [
    ...db.produk.map(p => ({ tipe: 'produk', id: p.id, nama: p.nama, sistem: p.stok })),
    ...db.sparePart.map(s => ({ tipe: 'sparepart', id: s.id, nama: s.nama, sistem: s.stok })),
    ...db.stokBaterai.map(b => ({ tipe: 'baterai', id: b.id, nama: b.tipe, sistem: b.stok }))
  ];
  const filtered = all.filter(x => !q || x.nama.toLowerCase().includes(q));
  if (!filtered.length) { el.innerHTML = '<div class="empty" style="padding:20px">Barang tidak ditemukan</div>'; return; }

  const badgeOf = t => t === 'produk' ? '<span class="badge proses" style="font-size:9px">JAM</span>' : (t === 'sparepart' ? '<span class="badge warn" style="font-size:9px">PART</span>' : '<span class="badge ok" style="font-size:9px">BAT</span>');
  el.innerHTML = `<table style="margin:0;"><thead style="position:sticky;top:0;z-index:1;background:#f8fafc"><tr><th>Tipe</th><th>Nama Barang</th><th>Sistem</th><th style="width:70px">Kasir</th><th style="width:80px">Fisik (Anda)</th></tr></thead><tbody>` +
    filtered.map(item => {
      const key = `${item.tipe}_${item.id}`;
      const val = tempAuditData[key] !== undefined ? tempAuditData[key] : '';
      const draft = (db.auditDraftHariIni || {})[`${tipeDb(item.tipe)}_${item.id}`];
      const kasirHTML = draft
        ? `<span style="font-weight:bold">${draft.stok_fisik}</span><br><small style="color:#64748b">${esc((draft.user_name||'').split('@')[0])}</small>`
        : '<span style="color:#cbd5e1">-</span>';
      const beda = draft && val !== '' && +val !== draft.stok_fisik;
      return `<tr><td>${badgeOf(item.tipe)}</td><td><strong>${esc(item.nama)}</strong></td><td style="text-align:center; font-weight:bold;">${item.sistem}</td>
        <td style="text-align:center">${kasirHTML}</td>
        <td><input type="number" min="0" id="auditFisik_${esc(key)}" value="${val}" placeholder="-" data-key="${esc(key)}" oninput="updateAuditGlobal(this.dataset.key, this.value)" style="width:100%;padding:6px;text-align:center;font-weight:bold;border:1px solid ${beda ? '#f59e0b' : '#cbd5e1'};border-radius:4px;">
        ${beda ? '<small style="color:#d97706">⚠️ beda dgn kasir</small>' : ''}</td></tr>`;
    }).join('') + '</tbody></table>';
}

function updateAuditGlobal(key, val) {
  if (val === '') delete tempAuditData[key]; else tempAuditData[key] = +val;
}

async function simpanAuditGlobal() {
  if (!isPemilik()) return flash('Akses ditolak.', 'err');
  const catatan = txt('auditCatatanMassal');
  if (!catatan) return flash('Catatan audit wajib diisi', 'err');
  const keys = Object.keys(tempAuditData);
  if (!keys.length) return flash('Belum ada stok fisik yang diisi', 'err');

  let itemBerubah = 0;
  try {
    for (const key of keys) {
      const i = key.indexOf('_');
      const tipe = key.slice(0, i), id = key.slice(i + 1);
      const fisik = Math.floor(tempAuditData[key]);
      if (isNaN(fisik) || fisik < 0) throw new Error(t3('Stok fisik tidak valid pada ', 'Invalid physical stock on ', '实物库存无效：') + key);

      let item, tabel;
      if (tipe === 'produk') { item = db.produk.find(x => x.id === id); tabel = 'produk'; }
      else if (tipe === 'sparepart') { item = db.sparePart.find(x => x.id === id); tabel = 'sparepart'; }
      else { item = db.stokBaterai.find(x => x.id === id); tabel = 'stok_baterai'; }
      if (!item) continue;

      const sistem = item.stok, hargaBeli = item.harga_beli || 0, selisih = fisik - sistem;
      if (selisih === 0) continue;
      itemBerubah++;
      const audId = genId('AUD');
      await dbOk(supabaseClient.from(tabel).update({ stok: fisik }).eq('id', id));
      await dbOk(supabaseClient.from('audit_barang').insert([{
        id: audId, waktu: nowISO(), tipe, nama_produk: item.nama || item.tipe,
        stok_sistem: sistem, stok_fisik: fisik, selisih, harga_beli: hargaBeli, nilai_selisih: selisih * hargaBeli,
        catatan, user_name: sessionStorage.getItem('ta_user') || 'admin'
      }]));

      // Sinkronisasi FIFO saat update stok sudah ditangani otomatis oleh trigger trg_fifo_sync_deferred di Supabase.
    }
    await catatLog('AUDIT_STOK', `Audit stok: ${itemBerubah} barang disesuaikan. ${catatan}`);
    flash(`Audit selesai. ${itemBerubah} barang disesuaikan.`, 'ok');
    tempAuditData = {};
    $('auditCatatanMassal').value = ''; $('cariAudit').value = '';
    tarikSemuaData();
  } catch (e) { flash('Gagal audit: ' + e.message, 'err'); tarikSemuaData(); }
}

function filterKas(v) { filterKasJenis = v; render(); }
function filterServis(v) {
  const mode = v || 'aktif';
  filterServisStatus = mode;
  document.querySelectorAll('#srvFilterPills .status-pill-btn').forEach(b => b.classList.toggle('active', b.dataset.st === mode));
  render();
}
function filterAudit(v) { filterAuditUser = v; render(); }

// === SCAN BARCODE, FOTO, CETAK BARCODE ===
function playBeep() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC(), osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = 'sine'; osc.frequency.setValueAtTime(800, ctx.currentTime);
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + 0.1);
    osc.onended = () => ctx.close();
  } catch (e) { console.log('Audio error:', e); }
}

async function scanBarcode(targetId, mode = 'input') {
  scanTarget = targetId; scanMode = mode;
  if (!('BarcodeDetector' in window)) return alert(t3('Browser tidak mendukung scan kamera. Gunakan Chrome Android.', 'Browser does not support camera scanning. Use Chrome on Android.', '浏览器不支持摄像头扫码，请使用 Android 版 Chrome。'));
  try {
    stopScan();
    scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    const video = $('scanVideo');
    video.srcObject = scanStream;
    await video.play();
    $('scanArea').style.display = 'flex';
    const detector = new BarcodeDetector({ formats: ['code_128', 'code_39', 'ean_13', 'ean_8', 'qr_code', 'upc_a', 'upc_e'] });
    scanInterval = setInterval(async () => {
      try {
        const codes = await detector.detect(video);
        if (!codes.length) return;
        playBeep();
        const nilai = codes[0].rawValue;
        stopScan();
        if (scanMode === 'kasir') prosesBarcodeKasir(nilai);
        else { $(scanTarget).value = nilai; flash('Barcode: ' + nilai); }
      } catch (e) { }
    }, 500);
  } catch (e) { stopScan(); alert(t3('Tidak bisa akses kamera: ', 'Cannot access camera: ', '无法访问摄像头：') + e.message); }
}

function stopScan() {
  if (scanInterval) clearInterval(scanInterval);
  if (scanStream) scanStream.getTracks().forEach(t => t.stop());
  const area = $('scanArea'); if (area) area.style.display = 'none';
  scanStream = null; scanInterval = null;
}

function prosesBarcodeKasir(barcode) {
  const p = db.produk.find(x => x.barcode === barcode);
  if (!p) return flash(`❌ Produk dengan barcode [${barcode}] tidak terdaftar!`, 'err');
  if (p.stok < 1) return flash(`❌ Stok ${p.nama} habis!`, 'err');
  const existing = cart.find(c => c.id === p.id);
  const hargaAktif = typeof getHargaPromoAktif === 'function' ? getHargaPromoAktif(p) : Number(p.harga_jual || 0);
  const labelNama = hargaAktif < Number(p.harga_jual || 0) ? `${p.nama} [PROMO]` : p.nama;
  if (existing) {
  if (existing.qty + 1 > p.stok) return flash('Stok tidak mencukupi!', 'err');
  existing.qty += 1;
  } else cart.push({ id: p.id, nama: labelNama, harga: hargaAktif, qty: 1 });
  renderCart();
  flash(`✅ ${p.nama} dimasukkan ke keranjang`);
}

function kompresFotoUntukAI(file, maxWidth = 1024) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file foto'));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak valid'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

async function scanFotoAI() {
  const fileInput = $('pFoto');
  if (!fileInput.files || !fileInput.files.length) return flash('Pilih foto produk terlebih dahulu', 'err');

  const loading = $('loadingAI');
  if (loading) loading.style.display = 'flex';
  flash('Membaca label dengan AI Vision...', 'ok');

  try {
    const imageBase64 = await kompresFotoUntukAI(fileInput.files[0]);
    const { data, error } = await supabaseClient.functions.invoke('scan-produk', {
      body: { imageBase64 }
    });

    if (error) throw new Error(error.message || t3('Gagal menghubungi server AI', 'Failed to reach AI server', '无法连接 AI 服务器'));
    if (data?.error) throw new Error(data.error);

    if (data?.nama && $('pNama')) $('pNama').value = data.nama;
    if (data?.merek && $('pMerek')) $('pMerek').value = data.merek;
    if (Number(data?.harga_jual) > 0 && $('pHJual')) $('pHJual').value = Number(data.harga_jual);

    flash('AI berhasil membaca label produk!');
  } catch (e) {
    console.error('Scan AI error:', e);
    flash('Gagal scan AI: ' + e.message, 'err');
  } finally {
    if (loading) loading.style.display = 'none';
  }
}

const labelBarcodeScript = nilai => JSON.stringify(nilai).replace(/</g, '\\u003c');

async function cetakBarcode(id) {
  const p = db.produk.find(x => x.id === id); if (!p) return;
  let nilai = p.barcode;
  if (!nilai) {
    // Belum ada barcode tersimpan: buat satu, SIMPAN ke database dulu,
    // baru dicetak -- supaya stiker yang keluar sama dengan yang ada di sistem
    // dan bisa dikenali saat discan di kasir.
    const maxNum = (db.produk || []).reduce((max, x) => {
    const m = String(x.barcode || '').match(/^HPos(\d+)$/i);
    return m ? Math.max(max, parseInt(m[1], 10)) : max;
    }, 0);
    nilai = 'HPos' + String(maxNum + 1).padStart(5, '0');
    try { await dbOk(supabaseClient.from('produk').update({ barcode: nilai }).eq('id', p.id)); p.barcode = nilai; }
    catch (e) { flash('Gagal menyimpan barcode: ' + e.message, 'err'); return; }
  }
  const win = window.open('', '_blank');
  if (!win) return alert(t3('Pop-up diblokir browser. Izinkan pop-up untuk mencetak barcode.', 'Pop-up blocked by browser. Please allow pop-ups to print barcodes.', '浏览器拦截了弹窗。请允许弹窗以打印条形码。'));
  win.document.write(`<html><head><title>Print Barcode</title>
    <script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.5/dist/JsBarcode.all.min.js"><\/script>
    <style>@page{size:50mm 30mm;margin:2mm}body{text-align:center;font-family:sans-serif;padding:0;margin:0;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh}h4{margin:0;font-size:10px;white-space:nowrap;overflow:hidden}p{margin:2px 0;font-size:9px}</style>
    </head><body>
      <h4>${esc(p.nama)}</h4><p>Rp ${(p.harga_jual || 0).toLocaleString('id-ID')}</p><svg id="barcode"></svg>
      <script>
        JsBarcode("#barcode", ${labelBarcodeScript(nilai)}, { format: "CODE128", width: 1.2, height: 35, displayValue: true, fontSize: 10, margin: 0 });
        window.onload = function() { setTimeout(function() { window.print(); window.close(); }, 500); }
      <\/script></body></html>`);
  win.document.close();
}

function toggleAllProduk(source) { document.querySelectorAll('.chk-barcode').forEach(cb => cb.checked = source.checked); }

async function cetakBarcodeMassal() {
  const ids = Array.from(document.querySelectorAll('.chk-barcode:checked')).map(cb => cb.value);
  if (!ids.length) return alert(t3('Pilih minimal 1 produk dengan mencentang kotaknya!', 'Select at least 1 product by checking its box!', '请至少勾选 1 件商品！'));

  // Produk yang belum punya barcode: buat & SIMPAN dulu, supaya stiker yang
  // dicetak sama dengan yang tersimpan di sistem (bisa dikenali saat discan).
  const perluSimpan = ids.map(id => db.produk.find(x => x.id === id)).filter(p => p && !p.barcode);
  for (const p of perluSimpan) {
  const maxNum = (db.produk || []).reduce((max, x) => {
  const m = String(x.barcode || '').match(/^HPos(\d+)$/i);
  return m ? Math.max(max, parseInt(m[1], 10)) : max;
    }, 0);
    const nilai = 'HPos' + String(maxNum + 1).padStart(5, '0');
    try { await dbOk(supabaseClient.from('produk').update({ barcode: nilai }).eq('id', p.id)); p.barcode = nilai; }
    catch (e) { flash(`Gagal menyimpan barcode untuk ${p.nama}: ` + e.message, 'err'); return; }
  }

  const labels = ids.map(id => {
    const p = db.produk.find(x => x.id === id); if (!p) return '';
    return `<div class="label-box">
      <div style="font-size:10px;font-weight:bold;text-overflow:ellipsis;overflow:hidden;white-space:nowrap;width:100%;text-align:center;">${esc(p.nama)}</div>
      <div style="font-size:9px;margin-bottom:2px;">Rp ${(p.harga_jual || 0).toLocaleString('id-ID')}</div>
      <svg class="barcode-svg" data-value="${esc(p.barcode)}"></svg></div>`;
  }).join('');
  const win = window.open('', '_blank');
  if (!win) return alert(t3('Pop-up diblokir browser. Izinkan pop-up untuk mencetak barcode.', 'Pop-up blocked by browser. Please allow pop-ups to print barcodes.', '浏览器拦截了弹窗。请允许弹窗以打印条形码。'));
  win.document.write(`<html><head><title>Cetak Barcode Massal</title>
    <script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.5/dist/JsBarcode.all.min.js"><\/script>
    <style>@page{size:A4;margin:5mm}body{margin:0;padding:0;display:flex;flex-wrap:wrap;align-content:flex-start;gap:2mm}.label-box{width:50mm;height:30mm;border:1px dashed #ccc;display:flex;flex-direction:column;align-items:center;justify-content:center;page-break-inside:avoid;box-sizing:border-box;padding:2mm}</style>
    </head><body>${labels}
    <script>
      document.querySelectorAll('.barcode-svg').forEach(function(svg) {
        JsBarcode(svg, svg.getAttribute('data-value'), { format: "CODE128", width: 1.2, height: 35, displayValue: true, fontSize: 10, margin: 0 });
      });
      window.onload = function() { setTimeout(function() { window.print(); window.close(); }, 500); }
    <\/script></body></html>`);
  win.document.close();
}

// === E-WARRANTY & WHATSAPP ===
async function generateDigitalWarranty(id, tipe) {
  if (typeof html2canvas === 'undefined') return flash('Library html2canvas belum dimuat', 'err');
  const toko = getToko();
  let expiryDate, title, customer, productName, serviceId, startDate;
  const fmt = d => new Date(d).toLocaleDateString(getDateLocale(), { day: 'numeric', month: 'long', year: 'numeric' });
  if (tipe === 'servis') {
    const data = db.servis.find(x => x.id === id);
    if (!data || !data.tgl_garansi_servis_sampai) return flash('Garansi servis tidak valid', 'err');
    expiryDate = fmt(data.tgl_garansi_servis_sampai);
    startDate = new Date(data.tgl_selesai || data.waktu).toLocaleDateString(getDateLocale());
    title = data.is_klaim ? 'KLAIM GARANSI SERVIS' : 'GARANSI SERVIS';
    customer = data.customer; productName = data.produk; serviceId = data.id;
  } else {
    const data = db.baterai.find(x => x.id === id);
    if (!data) return flash('Data baterai tidak valid', 'err');
    expiryDate = fmt(data.tgl_expired);
    startDate = new Date(data.tgl_ganti).toLocaleDateString(getDateLocale());
    title = 'GARANSI BATERAI'; customer = data.customer; productName = data.produk; serviceId = data.id;
  }
  const cardHTML = `<div class="warranty-card" id="warrantyCardRender"><div class="wc-header"><div><h3 class="wc-title">${esc(title)}</h3><div style="font-size:16px;font-weight:700;margin-top:4px;color:#fff;">${esc(toko.nama)}</div></div><div class="wc-id">${esc(serviceId)}</div></div><div class="wc-body"><div class="wc-row"><span class="wc-label">Pelanggan</span><span class="wc-value">${esc(customer)}</span></div><div class="wc-row"><span class="wc-label">Produk / Jam</span><span class="wc-value">${esc(productName)}</span></div><div class="wc-row"><span class="wc-label">Tanggal Mulai</span><span class="wc-value">${esc(startDate)}</span></div><div class="wc-expiry"><div class="wc-expiry-label">Berlaku Sampai</div><div class="wc-expiry-date">${esc(expiryDate)}</div></div></div><div class="wc-footer"><div>${esc(toko.alamat)}</div><div>WA: ${esc(toko.telp)}</div></div></div>`;
  let wrapper = $('premiumCardWrapper');
  if (!wrapper) { wrapper = document.createElement('div'); wrapper.id = 'premiumCardWrapper'; document.body.appendChild(wrapper); }
  wrapper.innerHTML = cardHTML;
  try {
    flash('Membuat kartu digital...', 'ok');
    const canvas = await html2canvas(wrapper.firstElementChild, { scale: 2, backgroundColor: null, useCORS: true });
    const imgData = canvas.toDataURL('image/png');
    const link = document.createElement('a'); link.download = `Garansi_${serviceId}.png`; link.href = imgData; link.click();
    const win = window.open();
    if (win) {
      win.document.write(`<body style="margin:0;display:flex;justify-content:center;align-items:center;background:#1e293b;height:100vh;flex-direction:column;"><img src="${imgData}" style="max-width:90%;max-height:80vh;border-radius:12px;"><p style="color:#fff;font-family:sans-serif;margin-top:20px;">Gambar otomatis terunduh.</p></body>`);
      win.document.close();
    }
    flash('Kartu digital berhasil dibuat!', 'ok');
  } catch (e) { flash('Gagal membuat gambar', 'err'); }
}

async function openWA(hp, text, noFallback = false) {
  let phone = waPhone(hp);
  if (phone.startsWith('8')) phone = '62' + phone;
  if (!phone || phone === '62' || phone.length < 9) return alert(t3('Nomor HP tidak valid.', 'Invalid phone number.', '手机号码无效。'));

    // Kirim WA otomatis lewat Supabase Edge Function (token aman di server)
  const apiAktif = localStorage.getItem('ta_wa_api_aktif') === '1';
  if (apiAktif && text) {
    try {
      flash('📤 Mengirim pesan WA via Server Aman...', 'ok');
      const { data, error } = await supabaseClient.functions.invoke('kirim-notif-aman', {
        body: { channel: 'wa', target: phone, message: text }
      });
      if (!error && data?.ok) {
        flash('✅ Pesan WA terkirim otomatis via Server!');
        return;
      }
      console.warn('WA Edge Function gagal:', error || data);
    } catch (e) {
      console.warn('WA API gagal, fallback ke wa.me:', e);
    }
  }
  if (noFallback) return flash('❌ WA E-Warranty gagal terkirim via Fonnte (fallback diblokir demi keamanan)', 'err');
window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text || '')}`, '_blank');
}

function shareStrukDigital(trxId) {
  const t = db.jual.find(x => x.id === trxId); if (!t) return;
  const toko = getToko(), garis = '=========================';
  const lang = (typeof _getWaLang === 'function') ? _getWaLang() : (localStorage.getItem('ta_lang') || 'id');
  const locale = lang === 'zh' ? 'zh-CN' : (lang === 'en' ? 'en-US' : 'id-ID');

  const T = {
    id: {
      judul: 'NOTA PENJUALAN', no: 'No', tgl: 'Tanggal', pembeli: 'Pembeli', daftar: 'DAFTAR BELANJA',
      sub: 'Subtotal', disc: 'Diskon', poin: 'Tukar Poin', tot: 'TOTAL', byr: 'Bayar', kmb: 'Kembali',
      garJudul: 'GARANSI PRODUK', garDur: 'Masa Garansi', garExp: 'Berlaku s/d',
      sk: 'SYARAT & KETENTUAN:',
      note: 'Simpan pesan ini sebagai bukti pembelian',
      noteGar: 'Simpan pesan ini sebagai bukti pembelian & garansi',
      dur: (h) => h === 730 ? '2 Tahun (730 hari)' : h === 365 ? '1 Tahun (365 hari)' : h === 180 ? '6 Bulan (180 hari)' : `${h} hari`
    },
    en: {
      judul: 'SALES RECEIPT', no: 'No', tgl: 'Date', pembeli: 'Customer', daftar: 'ITEMS',
      sub: 'Subtotal', disc: 'Discount', poin: 'Points Used', tot: 'TOTAL', byr: 'Paid', kmb: 'Change',
      garJudul: 'PRODUCT WARRANTY', garDur: 'Duration', garExp: 'Valid until',
      sk: 'TERMS & CONDITIONS:',
      note: 'Please keep this message as proof of purchase',
      noteGar: 'Please keep this message as proof of purchase & warranty',
      dur: (h) => h === 730 ? '2 Years (730 days)' : h === 365 ? '1 Year (365 days)' : h === 180 ? '6 Months (180 days)' : `${h} days`
    },
    zh: {
      judul: '销售单据', no: '单号', tgl: '日期', pembeli: '客户', daftar: '购物清单',
      sub: '小计', disc: '折扣', poin: '积分抵扣', tot: '总计', byr: '实付', kmb: '找零',
      garJudul: '产品保修', garDur: '保修期限', garExp: '有效期至',
      sk: '条款与细则：',
      note: '请保留此消息作为购买凭证',
      noteGar: '请保留此消息作为购买及保修凭证',
      dur: (h) => h === 730 ? '2年 (730天)' : h === 365 ? '1年 (365天)' : h === 180 ? '6个月 (180天)' : `${h}天`
    }
  }[lang] || {};

  let text = `*${toko.nama.toUpperCase()}*\n${toko.alamat}\nTelp: ${toko.telp}\n${garis}\n*${T.judul}*\n${garis}\n*${T.no}:* ${t.id}\n${T.tgl}: ${new Date(t.waktu).toLocaleString(locale)}\n${T.pembeli}: ${t.cust_nama || '-'}\n${garis}\n*${T.daftar}*\n`;
  (t.items || []).forEach(i => { text += `- ${i.nama}\n  ${i.qty} x ${rp(i.harga)} = ${rp(i.qty * i.harga)}\n`; });
  text += `${garis}\n${T.sub} : ${rp(t.subtotal)}\n`;
  if (t.diskon > 0) text += `${T.disc}   : -${rp(t.diskon)}\n`;
  if (t.poin_dipakai > 0) text += `${T.poin}: -${rp(t.poin_dipakai * NILAI_POIN)}\n`;
  text += `*${T.tot}    : ${rp(t.total)}*\n${T.byr}    : ${rp(t.bayar)}\n${T.kmb}  : ${rp(t.kembali)}\n${garis}\n`;

  const garHari = Number(t.garansi_hari || 0);
  if (garHari > 0) {
    const tglExp = new Date(new Date(t.waktu || Date.now()).getTime() + garHari * 86400000)
      .toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric' });
    text += `🛡️ *${T.garJudul}*\n${T.garDur} : ${T.dur(garHari)}\n${T.garExp} : *${tglExp}*\n${garis}\n`;
  }

  if (toko.syarat_singkat) text += `*${T.sk}*\n${toko.syarat_singkat}\n${garis}\n`;
  text += `${toko.footer}\n_${garHari > 0 ? T.noteGar : T.note}_`;
  const linkNota = `https://horopos.com/nota/?id=${encodeURIComponent(t.id)}`;
  const lblPdf = lang === 'zh' ? '电子收据 / 下载 PDF' : (lang === 'en' ? 'Digital Receipt / Save PDF' : 'Nota Resmi & Simpan PDF');
  text += `\n\n📄 *${lblPdf}:*\n${linkNota}`;
  openWA(t.cust_hp, text);
}

function _waHeader(judul) {
  const toko = getToko();
  const g = '-------------------------';
  const info = [toko.alamat, toko.telp ? `Telp: ${toko.telp}` : ''].filter(Boolean).join('\n');
  return `*${(toko.nama || 'HOROPOS').toUpperCase()}*\n${info ? info + '\n' : ''}${g}\n*${judul}*\n${g}\n`;
}

function waServisMasuk(id) {
  const s = db.servis.find(x => x.id === id);
  if (!s || !s.telp) return alert(t3('Nomor HP tidak ada', 'Phone number not available', '没有手机号码'));
  const toko = getToko(), lang = _getWaLang(), g = '-------------------------';
  const T = {
    id: { judul: 'TANDA TERIMA SERVIS', halo: `Halo *${s.customer}*, unit Anda telah kami terima.`, no: 'No', unit: 'Unit', kel: 'Keluhan', kond: 'Kondisi Awal', def: 'Normal', lacak: 'Lacak Servis', sk: 'S&K' },
    en: { judul: 'SERVICE RECEIPT', halo: `Hello *${s.customer}*, we have received your watch.`, no: 'ID', unit: 'Watch', kel: 'Issue', kond: 'Initial Condition', def: 'Normal', lacak: 'Track Service', sk: 'T&C' },
    zh: { judul: '维修收件凭证', halo: `您好 *${s.customer}*，我们已收到您的手表。`, no: '单号', unit: '手表', kel: '故障', kond: '收件外观', def: '正常', lacak: '查询进度', sk: '条款' }
  }[lang];

  const sk = toko.syarat_singkat ? `\n${g}\n*${T.sk}:* ${toko.syarat_singkat}` : '';
  const foot = toko.footer ? `\n${toko.footer}` : '';
  const text =
    _waHeader(T.judul) +
    `${T.halo}\n\n` +
    `• *${T.no}:* ${s.id}\n` +
    `• *${T.unit}:* ${s.produk}\n` +
    `• *${T.kel}:* ${s.keluhan || '-'}\n` +
    `• *${T.kond}:* _${s.kondisi_fisik || T.def}_\n\n` +
    `🔍 *${T.lacak}:*\n${linkLacak('id', s.id)}` +
    sk + foot;
  openWA(s.telp, text);
}

function waServisSelesai(id) {
  const s = db.servis.find(x => x.id === id);
  if (!s || !s.telp) return;
  const lang = _getWaLang();
  const locale = lang === 'zh' ? 'zh-CN' : (lang === 'en' ? 'en-US' : 'id-ID');
  const stMap = {
    id: { antri: 'ANTRI', proses: 'PROSES', selesai: 'SELESAI (Siap Diambil)', diambil: 'DIAMBIL' },
    en: { antri: 'RECEIVED', proses: 'IN PROGRESS', selesai: 'COMPLETED (Ready for Pickup)', diambil: 'PICKED UP' },
    zh: { antri: '已收件', proses: '维修中', selesai: '已完成（可取表）', diambil: '已取件' }
  }[lang] || {};
  const T = {
    id: { judul: 'UPDATE SERVIS', no: 'No', unit: 'Unit', st: 'Status', lunas: 'Pembayaran: *LUNAS*', sisa: 'Sisa Tagihan', garansi: 'Garansi s/d', lacak: 'Lacak' },
    en: { judul: 'SERVICE UPDATE', no: 'ID', unit: 'Watch', st: 'Status', lunas: 'Payment: *PAID*', sisa: 'Balance Due', garansi: 'Warranty until', lacak: 'Track' },
    zh: { judul: '维修进度更新', no: '单号', unit: '手表', st: '状态', lunas: '付款状态：*已结清*', sisa: '应付余款', garansi: '保修至', lacak: '查询' }
  }[lang];

  const bayar = (s.paid || Number(s.sisa || 0) <= 0) ? T.lunas : `${T.sisa}: *${rp(s.sisa)}*`;
  const gar = s.tgl_garansi_servis_sampai
    ? `\n• *${T.garansi}:* ${new Date(s.tgl_garansi_servis_sampai).toLocaleDateString(locale)}`
    : '';
  const text =
    _waHeader(T.judul) +
    `• *${T.no}:* ${s.id}\n` +
    `• *${T.unit}:* ${s.produk}\n` +
    `• *${T.st}:* *${stMap[s.status] || s.status.toUpperCase()}*\n` +
    `• ${bayar}${gar}\n\n` +
    `🔍 *${T.lacak}:* ${linkLacak('id', s.id)}`;
  openWA(s.telp, text);
}

function waReminderBaterai(id) {
  const b = db.baterai.find(x => x.id === id); if (!b || !b.telp) return;
  const toko = getToko();
  const lang = _getWaLang();
  const locale = lang === 'zh' ? 'zh-CN' : (lang === 'en' ? 'en-US' : 'id-ID');
  const sisaHari = Math.ceil((new Date(b.tgl_expired + 'T23:59:59') - new Date()) / 86400000);
  const expStr = new Date(b.tgl_expired).toLocaleDateString(locale);

  let msg = '';
  if (lang === 'en') {
    msg = `*${toko.nama.toUpperCase()}*\nBattery Warranty ${b.produk} (${b.tipe})\nExpires: ${expStr}\nStatus: ${sisaHari < 0 ? 'EXPIRED' : sisaHari + ' days left'}`;
  } else if (lang === 'zh') {
    msg = `*${toko.nama.toUpperCase()}*\n电池保修 ${b.produk} (${b.tipe})\n到期日期：${expStr}\n状态：${sisaHari < 0 ? '已过期' : '剩余 ' + sisaHari + ' 天'}`;
  } else {
    msg = `*${toko.nama.toUpperCase()}*\nGaransi Baterai ${b.produk} (${b.tipe})\nBerakhir: ${expStr}\nStatus: ${sisaHari < 0 ? 'HABIS' : 'Sisa ' + sisaHari + ' hari'}`;
  }
  openWA(b.telp, msg);
}

function waAdminLaporan() {
  const toko = getToko();
  if (!toko.telp) return flash('Isi No WA Toko di menu Setting terlebih dahulu', 'err');
  const today = new Date().toDateString();
  const hariIni = w => w && new Date(w).toDateString() === today;

  const trxHari = db.jual.filter(t => hariIni(t.waktu));
  const omzetJual = trxHari.reduce((s, t) => s + t.total, 0);
  const servisHari = db.servis.filter(s => hariIni(s.tgl_selesai));
  const omzetServis = servisHari.reduce((s, t) => s + (t.biaya_pelanggan || 0), 0);
  const batHari = db.baterai.filter(b => hariIni(b.waktu));
  const omzetBat = batHari.reduce((s, b) => s + (b.biaya || 0), 0);
  const totalOmzet = omzetJual + omzetServis + omzetBat;
  const mdrHari = db.kas.filter(k => k.sumber === 'mdr' && hariIni(k.waktu)).reduce((s, k) => s + (k.nominal || 0), 0);

  const piutang = db.servis.filter(s => !s.paid && s.sisa > 0);
  const piutangTotal = piutang.reduce((s, t) => s + t.sisa, 0);
  const servisAktif = db.servis.filter(s => s.status === 'antri' || s.status === 'proses').length;
  const prodLow = db.produk.filter(p => p.stok <= 2);
  const spLow = db.sparePart.filter(s => s.stok <= s.min_stok);
  const batLow = db.stokBaterai.filter(b => b.stok <= b.min_stok);

  const lang = _getWaLang();
  const locale = lang === 'zh' ? 'zh-CN' : (lang === 'en' ? 'en-US' : 'id-ID');
  const tgl = new Date().toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const jam = new Date().toLocaleTimeString(getDateLocale(), { hour: '2-digit', minute: '2-digit' });
  const garis = '=========================', tipis = '-------------------------';

  const T = {
    id: {
      judul: 'LAPORAN HARIAN', dikirim: 'Dikirim', omzet: 'OMZET HARI INI',
      jual: 'Penjualan Jam ', trx: 'transaksi',
      servis: 'Servis selesai', srv: 'servis',
      bat: 'Baterai       ', ganti: 'ganti',
      total: 'TOTAL', mdr: 'Biaya Bank (MDR)', net: 'Net Diterima    ',
      status: 'STATUS TOKO', aktif: 'Servis Aktif', piutang: 'Piutang Servis', nota: 'nota',
      low: '⚠️ STOK MENIPIS', prod: 'Produk', part: 'Part', batLbl: 'Baterai',
      auto: '_Laporan otomatis dari Sistem Toko_'
    },
    en: {
      judul: 'DAILY REPORT', dikirim: 'Sent', omzet: "TODAY'S REVENUE",
      jual: 'Watch Sales   ', trx: 'transactions',
      servis: 'Completed Srv ', srv: 'services',
      bat: 'Battery       ', ganti: 'replaced',
      total: 'TOTAL', mdr: 'Bank Fee (MDR)  ', net: 'Net Received    ',
      status: 'STORE STATUS', aktif: 'Active Services', piutang: 'Unpaid Services', nota: 'tickets',
      low: '⚠️ LOW STOCK', prod: 'Products', part: 'Parts', batLbl: 'Battery',
      auto: '_Automated report from Store System_'
    },
    zh: {
      judul: '每日营业报表', dikirim: '发送时间', omzet: '今日营业额',
      jual: '手表销售', trx: '笔交易',
      servis: '完成维修', srv: '单维修',
      bat: '更换电池', ganti: '次更换',
      total: '总计', mdr: '银行手续费 (MDR)', net: '实收净额',
      status: '门店状态', aktif: '进行中维修', piutang: '未结维修款', nota: '张工单',
      low: '⚠️ 库存不足', prod: '手表产品', part: '配件', batLbl: '电池',
      auto: '_系统自动生成报表_'
    }
  }[lang] || {};

  let text = `*${toko.nama.toUpperCase()}*\n${garis}\n*${T.judul}*\n${tgl}\n${T.dikirim}: ${jam}\n${garis}\n*${T.omzet}*\n${tipis}\n`;
  text += `- ${T.jual}: ${rp(omzetJual)}\n  (${trxHari.length} ${T.trx})\n`;
  text += `- ${T.servis}: ${rp(omzetServis)}\n  (${servisHari.length} ${T.srv})\n`;
  text += `- ${T.bat}: ${rp(omzetBat)}\n  (${batHari.length} ${T.ganti})\n${tipis}\n*${T.total}: ${rp(totalOmzet)}*\n`;
  if (mdrHari > 0) text += `${T.mdr}: -${rp(mdrHari)}\n${T.net}: ${rp(totalOmzet - mdrHari)}\n`;
  text += `${garis}\n*${T.status}*\n${tipis}\n${T.aktif}: ${servisAktif}\n${T.piutang}: ${rp(piutangTotal)} (${piutang.length} ${T.nota})\n${garis}\n`;
  if (prodLow.length || spLow.length || batLow.length) {
    text += `*${T.low}*\n${tipis}\n`;
    if (prodLow.length) text += `${T.prod}: ${prodLow.map(p => p.nama + ' (' + p.stok + ')').join(', ')}\n`;
    if (spLow.length) text += `${T.part}: ${spLow.map(s => s.nama + ' (' + s.stok + ')').join(', ')}\n`;
    if (batLow.length) text += `${T.batLbl}: ${batLow.map(b => b.tipe + ' (' + b.stok + ')').join(', ')}\n`;
    text += `${garis}\n`;
  }
  text += `${toko.footer}\n${T.auto}`;
  openWA(toko.telp, text);
  kirimTelegram(text);
}

// === NOTA & KARTU ===
const CSS_STRUK = `@page{margin:0}body{font-family:'Courier New',monospace;font-size:11px;width:58mm;margin:auto;padding:4px}.c{text-align:center}.b{font-weight:bold}hr{border:none;border-top:1px dashed #000;margin:4px 0}table{width:100%}`;

function cetakNotaServis(id) {
  if (!id) return;
  window.open(`https://horopos.com/nota/?id=${encodeURIComponent(id)}`, '_blank', 'noopener');
}

function cetakStrukGabunganBaterai(listData, nama, telp, totalBiaya) {
  const first = Array.isArray(listData) ? listData[0] : listData;
  const notaId = first?.group_id || first?.id;
  if (!notaId) return;
  window.open(`https://horopos.com/nota/?id=${encodeURIComponent(notaId)}`, '_blank', 'noopener');
}

function cetakKartuBaterai(id) {
  const b = (db.baterai || []).find(x => x.id === id);
  const notaId = b?.group_id || id;
  if (!notaId) return;
  window.open(`https://horopos.com/nota/?id=${encodeURIComponent(notaId)}`, '_blank', 'noopener');
}

function cetakKartuGaransiServis(id) {
  const s = (db.servis || []).find(x => x.id === id);
  if (!s || !s.tgl_garansi_servis_sampai) return flash('Belum ada garansi', 'err');
  window.open(`https://horopos.com/nota/?id=${encodeURIComponent(id)}`, '_blank', 'noopener');
}

function cetakStrukServis(id) {
  if (!id) return;
  window.open(`https://horopos.com/nota/?id=${encodeURIComponent(id)}`, '_blank', 'noopener');
}

// === PELANGGAN ===
function showCustomerHistoryById(id) {
  const p = db.pelanggan.find(x => x.id === id);
  if (p) showCustomerHistory(p.nama, p.telp);
}

const cocokPelanggan = (hp, nama, telp, namaCari) => (hp && telp && telp !== '-' && hp === telp) || (nama && nama.toLowerCase() === (namaCari || '').toLowerCase());

function showCustomerHistory(nama, telp) {
  $('modalCustName').textContent = t3(`Riwayat: ${nama}`, `History: ${nama}`, `消费记录: ${nama}`);
  const el = $('modalCustContent');
  const allTrx = [
    ...db.jual.filter(t => cocokPelanggan(t.cust_hp, t.cust_nama, telp, nama)).map(t => ({ tgl: t.waktu, tipe: 'Jual', ket: `${(t.items || []).length} item`, total: t.total })),
    ...db.servis.filter(t => cocokPelanggan(t.telp, t.customer, telp, nama)).map(t => ({ tgl: t.waktu, tipe: 'Servis', ket: t.keluhan || t.produk, total: t.biaya_pelanggan })),
    ...db.baterai.filter(t => cocokPelanggan(t.telp, t.customer, telp, nama)).map(t => ({ tgl: t.waktu, tipe: 'Baterai', ket: t.produk, total: t.biaya }))
  ].sort((a, b) => new Date(b.tgl) - new Date(a.tgl));
  el.innerHTML = allTrx.length
    ? `<table><thead><tr><th>${t3('Tanggal', 'Date', '日期')}</th><th>${t3('Transaksi', 'Transaction', '交易')}</th><th>${t3('Total', 'Total', '总计')}</th></tr></thead><tbody>`
  + allTrx.map(t => `<tr><td>${new Date(t.tgl).toLocaleDateString(getDateLocale())}</td><td><b>${t.tipe}</b><br><small>${esc(t.ket)}</small></td><td>${rp(t.total)}</td></tr>`).join('') + '</tbody></table>'
    : '<div class="empty">Belum ada riwayat.</div>';
  $('customerModal').style.display = 'block';
}

function waPelanggan(id) {
  const p = db.pelanggan.find(x => x.id === id);
  if (p) openWA(p.telp, '');
}

async function hapusPelanggan(id) {
  if (!isModeHapusAktif()) return flash(pesanModeHapusTerkunci(), 'err');
  if (!isAdmin() || !confirm(t3('Hapus pelanggan ini?', 'Delete this customer?', '确定删除此客户吗？'))) return;
  try {
    await dbOk(supabaseClient.from('pelanggan').delete().eq('id', id));
    await catatLog('HAPUS_PELANGGAN', 'Menghapus pelanggan ID: ' + id);
    flash('Pelanggan dihapus');
    tarikSemuaData();
  } catch (e) { flash('Gagal: ' + e.message, 'err'); }
}

// === SPAREPART ===
    async function tambahSparePart() {
  if (!isAdmin()) return flash('Akses ditolak.', 'err');
  if (!checkRequired(['spNama'])) return flash('Lengkapi kolom wajib', 'err');
  const nama = txt('spNama'), kategori = $('spKat').value, stokInput = Math.max(0, Math.floor(num('spStok')));
  const existing = db.sparePart.find(sp => sp.nama.toLowerCase() === nama.toLowerCase());
  try {
    if (existing) {
      kunciRestockKeSupplier(nama);
      return;
    } else {
      const newId = genId('SP');
      if (isPemilik()) await simpanModal('sparepart', newId, num('spBeli'));
      await dbOk(supabaseClient.from('sparepart').insert([{
        id: newId, nama, kategori, harga_jual: num('spJual'),
        stok: stokInput, min_stok: num('spMin'), updated_at: nowISO()
      }]));
      flash('Sparepart baru ditambahkan');
    }
    await catatLog('TAMBAH_SPAREPART', 'Simpan sparepart: ' + nama);
    ['spNama', 'spBeli', 'spJual'].forEach(id => { $(id).value = ''; });
    $('spStok').value = 0;
    tarikSemuaData();
  } catch (e) { flash('Gagal menyimpan: ' + e.message, 'err'); }
}

async function editSparePart(id) {
  if (!isAdmin()) return flash('Akses ditolak', 'err');
  const sp = db.sparePart.find(x => x.id === id); if (!sp) return;
  const nama = prompt(t3('Nama Sparepart:', 'Spare Part Name:', '配件名称：'), sp.nama); if (nama === null) return;
  let beli = null;
  if (isPemilik()) {
    beli = prompt(t3('Harga Beli:', 'Purchase Price:', '进货价：'), sp.harga_beli); if (beli === null) return;
  }
  const jual = prompt(t3('Harga Jual:', 'Selling Price:', '售价：'), sp.harga_jual); if (jual === null) return;
  const min = prompt(t3('Min Stok:', 'Min Stock:', '最低库存：'), sp.min_stok); if (min === null) return;
  try {
    await dbOk(supabaseClient.from('sparepart').update({ nama: nama.trim() || sp.nama, harga_jual: +jual || 0, min_stok: +min || 0 }).eq('id', id));
    if (isPemilik()) await simpanModal('sparepart', id, +beli || 0);
    await catatLog('EDIT_SPAREPART', 'Mengubah data sparepart: ' + (nama.trim() || sp.nama));
    flash('Sparepart diperbarui');
    tarikSemuaData();
  } catch (e) { flash('Gagal: ' + e.message, 'err'); }
}


async function hapusSparePart(id) {
  if (!isModeHapusAktif()) return flash(pesanModeHapusTerkunci(), 'err');
  if (!isPemilik()) return flash('Hanya Pemilik yang bisa menghapus', 'err');
  if (!confirm(t3('Hapus sparepart ini?', 'Delete this spare part?', '确定删除此配件吗？'))) return;
  try {
    await dbOk(supabaseClient.from('sparepart').delete().eq('id', id));
    if (isPemilik()) await supabaseClient.from('modal_barang').delete().eq('tipe', 'sparepart').eq('item_id', id);
    await catatLog('HAPUS_SPAREPART', 'Menghapus sparepart ID: ' + id);
    flash('Sparepart dihapus');
    tarikSemuaData();
  } catch (e) { flash('Gagal menghapus! Sparepart ini mungkin sudah dipakai di transaksi servis.', 'err'); }
}

// === SUPPLIER ===
async function simpanSupplier() {
  if (!isAdmin()) return flash('Akses ditolak', 'err');
  if (!checkRequired(['supNama'])) return flash('Nama wajib diisi', 'err');
  const id = txt('supId');
  const data = { nama: txt('supNama'), hp: txt('supHp'), alamat: txt('supAlamat'), catatan: txt('supCatatan') };
  try {
    if (id) await dbOk(supabaseClient.from('supplier').update(data).eq('id', id));
    else await dbOk(supabaseClient.from('supplier').insert([{ id: genId('SUP'), ...data }]));
    await catatLog('SUPPLIER', 'Simpan data supplier: ' + data.nama);
    ['supId', 'supNama', 'supHp', 'supAlamat', 'supCatatan'].forEach(x => { $(x).value = ''; });
    flash('Disimpan');
    tarikSemuaData();
  } catch (e) { flash('Gagal: ' + e.message, 'err'); }
}

function editSupplier(id) {
  if (!isAdmin()) return flash('Akses ditolak', 'err');
  const s = db.supplier.find(x => x.id === id); if (!s) return;
  $('supId').value = s.id; $('supNama').value = s.nama; $('supHp').value = s.hp || '';
  $('supAlamat').value = s.alamat || ''; $('supCatatan').value = s.catatan || '';
  window.scrollTo(0, 0);
}

async function hapusSupplier(id) {
  if (!isModeHapusAktif()) return flash(pesanModeHapusTerkunci(), 'err');
  if (!isAdmin() || !confirm(t3('Hapus supplier ini?', 'Delete this supplier?', '确定删除此供应商吗？'))) return;
  try {
    await dbOk(supabaseClient.from('supplier').delete().eq('id', id));
    await catatLog('HAPUS_SUPPLIER', 'Hapus supplier ID: ' + id);
    flash('Dihapus');
    tarikSemuaData();
  } catch (e) { flash('Gagal: ' + e.message, 'err'); }
}

// === LAPORAN ===
function isKategoriBateraiPrive(kat) {
  return ['PRIVE', 'SAUDARA', 'PRIBADI', 'KELUARGA'].includes(String(kat || '').trim().toUpperCase());
}
window.isKategoriBateraiPrive = isKategoriBateraiPrive;

function hitungLaporan(blnParam = null, thnParam = null) {
  const now = new Date();
  const bln = blnParam !== null ? Number(blnParam) : now.getMonth();
  const thn = thnParam !== null ? Number(thnParam) : now.getFullYear();
  const bulanIni = w => { if (!w) return false; const d = new Date(w); return d.getMonth() === bln && d.getFullYear() === thn; };
  const jualBln = db.jual.filter(t => bulanIni(t.waktu));
  const servisBln = db.servis.filter(s => bulanIni(s.tgl_selesai));
  const batBln = db.baterai.filter(b => bulanIni(b.tgl_ganti));
  const kasBln = db.kas.filter(k => bulanIni(k.waktu));
  // Kategori PRIVE (Saudara/Keluarga Pemilik) bukan beban usaha, sehingga dikeluarkan dari Laba Rugi
  const batGratisBln = (db.bateraiGratis || []).filter(x => bulanIni(x.created_at) && !isKategoriBateraiPrive(x.kategori));
  const jumlah = (arr, f) => arr.reduce((s, x) => s + (f(x) || 0), 0);

  const penJual = jumlah(jualBln, t => t.total);
  const penServis = jumlah(servisBln, s => s.biaya_pelanggan);
  const penBat = jumlah(batBln, b => b.biaya);
  const penLain = jumlah(kasBln.filter(k => ['kas_kecil', 'rekonsiliasi'].includes(k.sumber) && k.jenis === 'masuk'), k => k.nominal);

  let hppJual = 0, hppServis = 0, hppBat = 0;
  const mutasiBln = (db.stokBatchMutasi || []).filter(m =>
    bulanIni(m.created_at) && String(m.ref_tipe || '').toLowerCase() !== 'audit'
  );
  mutasiBln.forEach(m => {
    const nilai = Number(m.qty || 0) * Number(m.harga_beli || 0);
    if (m.tipe === 'produk') hppJual += nilai;
    else if (m.tipe === 'sparepart') hppServis += nilai;
    else if (m.tipe === 'stok_baterai') hppBat += nilai;
  });

  const bebanMdr = jumlah(kasBln.filter(k => k.sumber === 'mdr'), k => k.nominal);
  const bebanKasKecil = jumlah(kasBln.filter(k => k.sumber === 'kas_kecil' && k.jenis === 'keluar'), k => k.nominal);
  const bebanLain = jumlah(kasBln.filter(k => k.sumber === 'rekonsiliasi' && k.jenis === 'keluar'), k => k.nominal);
  const bebanBulanan = jumlah(kasBln.filter(k => k.sumber === 'beban_bulanan' && k.jenis === 'keluar'), k => k.nominal);
  const bebanBateraiGratis = jumlah(batGratisBln, x => Number(x.total_hpp ?? (Number(x.qty || 1) * Number(x.hpp_satuan || 0))));

  const omzet = penJual + penServis + penBat;
  const totalPendapatan = omzet + penLain;
  const totalHpp = hppJual + hppServis + hppBat;
  const totalBeban = bebanMdr + bebanKasKecil + bebanLain + bebanBulanan + bebanBateraiGratis;
  return {
    kasBln, penJual, penServis, penBat, penLain, omzet, totalPendapatan,
    hppJual, hppServis, hppBat, totalHpp, bebanMdr, bebanKasKecil, bebanLain, bebanBulanan, bebanBateraiGratis, totalBeban,
    labaKotorOmzet: omzet - totalHpp, labaKotor: totalPendapatan - totalHpp, labaBersih: totalPendapatan - totalHpp - totalBeban
  };
}

function gantiTabLaporan(tab) {
  ['laba_rugi', 'neraca', 'arus_kas'].forEach(t => {
    if ($('konten_' + t)) $('konten_' + t).style.display = (t === tab) ? 'block' : 'none';
    if ($('tab_' + t)) $('tab_' + t).className = (t === tab) ? 'btn-sm blue' : 'btn-sm ghost';
  });
}

function initFilterKeuangan() {
  const selB = $('keuFilterBulan'), selT = $('keuFilterTahun');
  if (!selB || !selT) return;
  const now = new Date();
  if (!selT.options.length) {
    const tahunSet = new Set([now.getFullYear(), now.getFullYear() - 1]);
    [...db.jual, ...db.kas, ...db.servis, ...db.baterai].forEach(x => {
      if (x.waktu) { const y = new Date(x.waktu).getFullYear(); if (!isNaN(y)) tahunSet.add(y); }
    });
    const sorted = Array.from(tahunSet).sort((a, b) => b - a);
    selT.innerHTML = sorted.map(y => `<option value="${y}">${y}</option>`).join('');
    selB.value = String(now.getMonth());
    selT.value = String(now.getFullYear());
  }
}

function hitungLaporanKeuangan() {
  initFilterKeuangan();
  const bln = $('keuFilterBulan') ? Number($('keuFilterBulan').value) : new Date().getMonth();
  const thn = $('keuFilterTahun') ? Number($('keuFilterTahun').value) : new Date().getFullYear();
  const namaBulan = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'][bln] || '';
  if ($('keuPeriodeInfo')) $('keuPeriodeInfo').textContent = `Periode Laba Rugi & Arus Kas: ${namaBulan} ${thn} (Neraca menampilkan posisi saat ini).`;
  const L = hitungLaporan(bln, thn);
  const set = (id, val) => { const el = $(id); if (el) el.textContent = rp(val); };

  // Laba Rugi
  set('lr_pen_jual', L.penJual); set('lr_pen_servis', L.penServis); set('lr_pen_baterai', L.penBat); set('lr_pen_lain', L.penLain);
  set('lr_total_pendapatan', L.totalPendapatan);
  set('lr_hpp_produk', L.hppJual); set('lr_hpp_part', L.hppServis); set('lr_hpp_baterai', L.hppBat);
  set('lr_total_hpp', L.totalHpp); set('lr_laba_kotor', L.labaKotor);
  pastikanBarisBebanBulanan(); set('lr_beban_bulanan', L.bebanBulanan);
  set('lr_beban_mdr', L.bebanMdr); set('lr_beban_baterai_gratis', L.bebanBateraiGratis); set('lr_beban_kas_kecil', L.bebanKasKecil); set('lr_beban_lain', L.bebanLain);
  set('lr_total_beban', L.totalBeban); set('lr_laba_bersih', L.labaBersih);

  // Neraca
  const net = f => db.kas.filter(f).reduce((s, k) => s + (k.jenis === 'masuk' ? k.nominal : -k.nominal), 0);
  const kasTunai = net(k => k.metode === 'tunai');
  const saldoBankTercatat = db.bank.reduce((s, b) => s + saldoBankSistem(b), 0);
  const nonTunaiTanpaBank = net(k => k.metode !== 'tunai' && !k.bank_id);
  const saldoBank = saldoBankTercatat + nonTunaiTanpaBank;
  const noteBank = $('nr_bank_note');
  if (noteBank) {
  if (nonTunaiTanpaBank !== 0) {
      noteBank.style.display = 'block';
  const _langBank = (localStorage.getItem('ta_lang') || 'id').toLowerCase();
      noteBank.textContent = _langBank.startsWith('zh')
        ? `⚠️ 包含 ${rp(nonTunaiTanpaBank)} 尚未绑定银行账户的非现金款项`
        : _langBank.startsWith('en')
          ? `⚠️ Includes ${rp(nonTunaiTanpaBank)} non-cash not yet linked to a bank account`
          : `⚠️ Termasuk ${rp(nonTunaiTanpaBank)} non-tunai belum terikat rekening`;
    } else {
      noteBank.style.display = 'none';
    }
  }
  const piutangServis = (db.servis || [])
    .filter(s => ['selesai', 'diambil'].includes(String(s.status || '').trim().toLowerCase()) && !s.paid && Number(s.sisa || 0) > 0)
    .reduce((s, t) => s + Number(t.sisa || 0), 0);
  const piutangPo = (db.jual || [])
    .filter(j => String(j.status_bayar || '').trim().toLowerCase() === 'belum_lunas')
    .reduce((s, j) => s + (Number(j.sisa || 0) > 0 ? Number(j.sisa) : Number(j.total || 0)), 0);
  const piutangBat = (db.baterai || [])
    .filter(b => b.paid === false && Number(b.sisa ?? b.biaya ?? 0) > 0)
    .reduce((s, b) => s + Number(b.sisa ?? b.biaya ?? 0), 0);
  const piutang = piutangServis + piutangPo + piutangBat;
  let persediaan = 0;
  db.produk.forEach(p => persediaan += p.stok * (p.harga_beli || 0));
  db.sparePart.forEach(sp => persediaan += sp.stok * (sp.harga_beli || 0));
  db.stokBaterai.forEach(sb => persediaan += sb.stok * (sb.harga_beli || 0));
  const totalAset = kasTunai + saldoBank + piutang + persediaan;
  const hutang = db.pembelian.filter(p => p.status === 'hutang').reduce((s, p) => s + p.total, 0);
  // Ekuitas diambil langsung dari akun Ekuitas (Modal + Laba Ditahan + Laba Berjalan) via RPC laporan_neraca, bukan paksaan aset - hutang
  const neracaCache = window._neracaRpcCache || null;
  const ekuitas = neracaCache ? Number(neracaCache.ekuitas || 0) : 0;
  set('nr_kas_tunai', kasTunai); set('nr_saldo_bank', saldoBank); set('nr_piutang', piutang); set('nr_persediaan', persediaan);
  set('nr_total_aset', totalAset); set('nr_hutang', hutang); set('nr_total_kewajiban', hutang);
  set('nr_ekuitas', ekuitas); set('nr_total_pasiva', hutang + ekuitas);
  renderIndikatorKeseimbanganNeraca(totalAset, hutang, ekuitas, !!neracaCache);

  // Arus Kas (berdasarkan uang yang benar-benar masuk/keluar bulan ini)
  const sum = f => L.kasBln.filter(f).reduce((s, k) => s + k.nominal, 0);
  const sumberOps = ['jual', 'servis', 'baterai'], sumberRestock = ['pembelian', 'pelunasan_hutang'];
  const masukOps = sum(k => k.jenis === 'masuk' && sumberOps.includes(k.sumber));
  const masukLain = sum(k => k.jenis === 'masuk' && !sumberOps.includes(k.sumber));
  const keluarMdr = sum(k => k.jenis === 'keluar' && k.sumber === 'mdr');
  const keluarRestock = sum(k => k.jenis === 'keluar' && sumberRestock.includes(k.sumber));
  const keluarOps = sum(k => k.jenis === 'keluar' && k.sumber !== 'mdr' && !sumberRestock.includes(k.sumber));
  const totalMasuk = masukOps + masukLain, totalKeluar = keluarMdr + keluarRestock + keluarOps;
  set('ak_masuk_operasional', masukOps); set('ak_masuk_lain', masukLain); set('ak_total_masuk', totalMasuk);
  set('ak_keluar_mdr', keluarMdr); set('ak_keluar_operasional', keluarOps); set('ak_keluar_restock', keluarRestock);
  set('ak_total_keluar', totalKeluar); set('ak_arus_bersih', totalMasuk - totalKeluar);

  if (typeof isPemilik === 'function' && isPemilik() && typeof supabaseClient !== 'undefined' && supabaseClient) {
    sinkronLaporanResmiRpc(bln, thn, L);
  }
}

function renderIndikatorKeseimbanganNeraca(totalAset, totalKewajiban, totalEkuitas, sudahTermuat = true) {
  const konten = $('konten_neraca');
  if (!konten) return;
  let el = $('nr_balance_status');
  if (!el) {
    el = document.createElement('div');
    el.id = 'nr_balance_status';
    el.style.cssText = 'margin-top:10px;padding:8px 12px;border-radius:8px;font-size:12px;font-weight:700;';
    konten.appendChild(el);
  }
  if (!sudahTermuat) {
    el.style.background = '#f8fafc';
    el.style.border = '1px solid #cbd5e1';
    el.style.color = '#475569';
    el.textContent = t3(
      '⏳ Memuat akun Ekuitas dari RPC laporan_neraca...',
      '⏳ Loading Equity accounts from laporan_neraca RPC...',
      '⏳ 正在从 laporan_neraca RPC 加载权益科目...'
    );
    return;
  }
  const pasiva = Number(totalKewajiban || 0) + Number(totalEkuitas || 0);
  const selisih = Math.round(Number(totalAset || 0) - pasiva);
  if (selisih === 0) {
    el.style.background = '#f0fdf4';
    el.style.border = '1px solid #86efac';
    el.style.color = '#166534';
    el.textContent = t3(
      `✅ Neraca Seimbang (Aset = Kewajiban + Ekuitas = ${rp(totalAset)})`,
      `✅ Balance Sheet Balanced (Assets = Liabilities + Equity = ${rp(totalAset)})`,
      `✅ 资产负债表平衡（资产 = 负债 + 权益 = ${rp(totalAset)}）`
    );
  } else {
    el.style.background = '#fef2f2';
    el.style.border = '1px solid #fca5a5';
    el.style.color = '#991b1b';
    el.textContent = t3(
      `⚠️ Neraca Tidak Seimbang — Aset: ${rp(totalAset)} | Kewajiban + Ekuitas: ${rp(pasiva)} | Selisih: ${rp(Math.abs(selisih))}`,
      `⚠️ Balance Sheet Out of Balance — Assets: ${rp(totalAset)} | Liabilities + Equity: ${rp(pasiva)} | Diff: ${rp(Math.abs(selisih))}`,
      `⚠️ 资产负债表不平衡 — 资产：${rp(totalAset)} | 负债 + 权益：${rp(pasiva)} | 差额：${rp(Math.abs(selisih))}`
    );
  }
}

function ekstrakEkuitasDariNeracaRpc(data) {
  if (!data) return null;
  if (Array.isArray(data)) {
    const barisEk = data.filter(r => {
      const grp = String(r?.kelompok || r?.kategori || r?.tipe || r?.jenis || '').toLowerCase();
      return grp.includes('ekuitas') || grp.includes('modal') || grp.includes('equity');
    });
    if (barisEk.length) {
      const total = barisEk.reduce((s, r) => s + Number(r?.saldo ?? r?.nilai ?? r?.total ?? r?.jumlah ?? 0), 0);
      return { ekuitas: total, detail: barisEk };
    }
    if (data.length === 1 && typeof data[0] === 'object') data = data[0];
    else return null;
  }
  if (typeof data === 'object') {
    const modal = Number(data.modal ?? data.modal_disetor ?? data.total_modal ?? 0);
    const labaDitahan = Number(data.laba_ditahan ?? data.saldo_laba ?? 0);
    const labaBerjalan = Number(data.laba_berjalan ?? data.laba_tahun_berjalan ?? data.laba_bersih ?? 0);
    const prive = Number(data.prive ?? data.total_prive ?? 0);
    const hasKomponen = ('modal' in data) || ('modal_disetor' in data) || ('laba_ditahan' in data) || ('laba_berjalan' in data);
    const ekuitas = ('total_ekuitas' in data)
      ? Number(data.total_ekuitas || 0)
      : (('ekuitas' in data) ? Number(data.ekuitas || 0) : (hasKomponen ? (modal - prive + labaDitahan + labaBerjalan) : null));
    if (ekuitas === null) return null;
    const totalAset = ('total_aset' in data) ? Number(data.total_aset) : null;
    const totalKewajiban = ('total_kewajiban' in data) ? Number(data.total_kewajiban) : null;
    return { ekuitas, modal, prive, labaDitahan, labaBerjalan, totalAset, totalKewajiban };
  }
  return null;
}

async function sinkronLaporanResmiRpc(bln, thn, L) {
  const reqId = (window._laporanRpcReqId = (window._laporanRpcReqId || 0) + 1);
  const awalBln = new Date(thn, bln, 1).toISOString();
  const akhirBln = new Date(thn, bln + 1, 1).toISOString();
  const set = (id, val) => { const el = $(id); if (el) el.textContent = rp(val); };

  try {
    const [resLR, resMutasi, resNeraca] = await Promise.all([
      supabaseClient.rpc('laporan_laba_rugi', { p_bulan: bln + 1, p_tahun: thn }).catch(() => ({ data: null, error: true })),
      supabaseClient.from('stok_batch_mutasi').select('tipe, qty, harga_beli, ref_tipe, created_at').neq('ref_tipe', 'audit').gte('created_at', awalBln).lt('created_at', akhirBln),
      supabaseClient.rpc('laporan_neraca').catch(() => ({ data: null, error: true }))
    ]);
    if (reqId !== window._laporanRpcReqId) return;

    // 1. Sinkronkan HPP FIFO aktual dari stok_batch_mutasi / RPC laporan_laba_rugi
    if (!resMutasi?.error && Array.isArray(resMutasi.data)) {
      db.stokBatchMutasi = resMutasi.data;
      let hppProduk = 0, hppPart = 0, hppBat = 0;
      resMutasi.data.forEach(m => {
        const nilai = Number(m.qty || 0) * Number(m.harga_beli || 0);
        if (m.tipe === 'produk') hppProduk += nilai;
        else if (m.tipe === 'sparepart') hppPart += nilai;
        else if (m.tipe === 'stok_baterai') hppBat += nilai;
      });
      const totalHpp = hppProduk + hppPart + hppBat;
      set('lr_hpp_produk', hppProduk);
      set('lr_hpp_part', hppPart);
      set('lr_hpp_baterai', hppBat);
      set('lr_total_hpp', totalHpp);
      set('lr_laba_kotor', (L?.totalPendapatan || 0) - totalHpp);
      set('lr_laba_bersih', (L?.totalPendapatan || 0) - totalHpp - (L?.totalBeban || 0));
    } else if (!resLR?.error && resLR?.data) {
      const lr = Array.isArray(resLR.data) ? resLR.data[0] : resLR.data;
      if (lr && typeof lr === 'object' && ('total_hpp' in lr || 'hpp' in lr)) {
        const totalHpp = Number(lr.total_hpp ?? lr.hpp ?? 0);
        if ('hpp_produk' in lr) set('lr_hpp_produk', Number(lr.hpp_produk || 0));
        if ('hpp_part' in lr || 'hpp_sparepart' in lr) set('lr_hpp_part', Number(lr.hpp_part ?? lr.hpp_sparepart ?? 0));
        if ('hpp_baterai' in lr) set('lr_hpp_baterai', Number(lr.hpp_baterai || 0));
        set('lr_total_hpp', totalHpp);
        set('lr_laba_kotor', (L?.totalPendapatan || 0) - totalHpp);
        set('lr_laba_bersih', (L?.totalPendapatan || 0) - totalHpp - (L?.totalBeban || 0));
      }
    }

    // 2. Sinkronkan Ekuitas & cek keseimbangan Neraca dari RPC laporan_neraca
    if (!resNeraca?.error && resNeraca?.data) {
      const parsed = ekstrakEkuitasDariNeracaRpc(resNeraca.data);
      if (parsed) {
        window._neracaRpcCache = parsed;
        const parseNum = id => {
          const el = $(id);
          if (!el) return 0;
          const direct = Array.from(el.childNodes || []).filter(n => n.nodeType === 3).map(n => n.textContent || '').join(' ').trim();
          const raw = direct || String(el.textContent || '').trim();
          const m = raw.match(/\(?\s*[-−]?\s*(?:Rp|RM|S\$|\$|¥)?\s*\d[\d.,]*\s*\)?/i);
          if (!m) return 0;
          const tok = m[0].trim();
          const neg = tok.includes('-') || tok.includes('−') || (tok.startsWith('(') && tok.endsWith(')'));
          let numPart = (tok.match(/\d[\d.,]*/) || [''])[0];
          if (!numPart) return 0;
          if (getMataUang() === 'IDR') numPart = numPart.replace(/\./g, '').replace(',', '.');
          else numPart = numPart.replace(/,/g, '');
          const v = Number(numPart);
          return Number.isFinite(v) ? (neg ? -v : v) : 0;
        };
        const totalAsetDom = parsed.totalAset !== null ? (Number(parsed.totalAset) || 0) : parseNum('nr_total_aset');
        const totalKewajibanDom = parsed.totalKewajiban !== null ? (Number(parsed.totalKewajiban) || 0) : parseNum('nr_total_kewajiban');
        const ekuitasNum = Number(parsed.ekuitas) || 0;
        set('nr_ekuitas', ekuitasNum);
        set('nr_total_pasiva', totalKewajibanDom + ekuitasNum);
        renderIndikatorKeseimbanganNeraca(totalAsetDom, totalKewajibanDom, ekuitasNum, true);
      }
    }
  } catch (e) {
    console.warn('sinkronLaporanResmiRpc:', e?.message || e);
  }
}

// === RENDER UI ===
function setSelect(id, html) {
  const el = $(id); if (!el) return;
  const prev = el.value;
  el.innerHTML = html;
  if (prev && Array.from(el.options).some(o => o.value === prev && !o.disabled)) el.value = prev;
}
const setHTML = (id, html) => { const el = $(id); if (el) el.innerHTML = html; };
const setVal = (id, val) => { const el = $(id); if (el) el.value = val; };
const jam = w => new Date(w).toLocaleTimeString(getDateLocale(), { hour: '2-digit', minute: '2-digit' });

function renderDaftarJualHariIni() {
  const wrap = $('wrapCariHistoryJual');
  const inputCari = $('cariHistoryJual');
  const infoCari = $('infoCariHistoryJual');
  const modeCariAktif = isPemilik() && isModeHapusAktif();
  const today = new Date().toDateString();
  const semuaJual = Array.isArray(db.jual) ? db.jual : [];

  if (!modeCariAktif) {
    if (wrap) wrap.style.display = 'none';
    if (inputCari) {
      inputCari.style.display = 'none';
      inputCari.value = '';
    }
    if (infoCari) infoCari.textContent = '';

    const trxHariIni = semuaJual.filter(t => t.waktu && new Date(t.waktu).toDateString() === today);
    setHTML('tblJualHariIni', trxHariIni.length ? trxHariIni.map(t => {
      const id = esc(t.id);
      return `<div class="item-card" style="margin-bottom:8px;">
      <div class="ic-head" style="margin-bottom:6px;">
        <div>
          <div style="font-size:13px;color:#475569;font-weight:700;">🕒 ${esc(jam(t.waktu))} · ${(t.items || []).length} ${t3('item', 'item', '项')} · ${esc(labelMetode(t.metode || 'tunai'))}</div>
          ${t.cust_nama ? `<div style="font-size:13px;color:#0f1f3d;font-weight:600;">👤 ${esc(t.cust_nama)}</div>` : ''}
        </div>
        <div style="font-size:16px;font-weight:900;color:#0f1f3d;white-space:nowrap;">${rp(t.total)}</div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn-sm blue" onclick="cetakStruk('${id}')">📄 PDF</button>
        <button class="btn-sm ok" onclick="shareStrukDigital('${id}')">📲 WA</button>
      </div>
    </div>`;
    }).join('') : `<div class="empty">${t3('Belum ada transaksi hari ini', 'No transactions today', '今日暂无交易')}</div>`);
    return;
  }

  if (wrap) wrap.style.display = 'block';
  if (inputCari) inputCari.style.display = '';

  const rawQ = (inputCari ? inputCari.value : '').trim();
  const q = rawQ.toLowerCase();
  const getTimeMs = t => {
    const ms = t && t.waktu ? new Date(t.waktu).getTime() : 0;
    return isNaN(ms) ? 0 : ms;
  };
  const getTglIso = t => {
    if (!t || !t.waktu) return '';
    const d = new Date(t.waktu);
    return isNaN(d.getTime()) ? String(t.waktu).slice(0, 10) : tglLokal(d);
  };
  const urutTerbaru = [...semuaJual].sort((a, b) => getTimeMs(b) - getTimeMs(a));

  let daftar = [];
  if (!q) {
    const trxHariIni = urutTerbaru.filter(t => t.waktu && new Date(t.waktu).toDateString() === today);
    if (trxHariIni.length > 0) {
      daftar = trxHariIni;
      if (infoCari) {
        infoCari.textContent = t3(
          `Menampilkan ${trxHariIni.length} transaksi hari ini. Ketik kata kunci untuk mencari seluruh riwayat.`,
          `Showing ${trxHariIni.length} transaction(s) today. Type a keyword to search all history.`,
          `显示今日 ${trxHariIni.length} 笔交易。输入关键词搜索全部历史记录。`
        );
      }
    } else {
      daftar = urutTerbaru.slice(0, 10);
      if (infoCari) {
        infoCari.textContent = daftar.length ? t3(
          `Hari ini belum ada transaksi — menampilkan ${daftar.length} transaksi terakhir.`,
          `No transactions today — showing latest ${daftar.length} transaction(s).`,
          `今日暂无交易 — 显示最近 ${daftar.length} 笔交易。`
        ) : '';
      }
    }
  } else {
    const hasil = urutTerbaru.filter(t => {
      if (String(t.id || '').toLowerCase().includes(q)) return true;
      if (String(t.cust_nama || '').toLowerCase().includes(q)) return true;
      if (String(t.cust_hp || '').toLowerCase().includes(q)) return true;
      const itemsArr = t.items || t.jual_items || [];
      if (itemsArr.some(it => String(it?.nama || '').toLowerCase().includes(q))) return true;
      if (getTglIso(t).toLowerCase().includes(q) || String(t.waktu || '').slice(0, 10).toLowerCase().includes(q)) return true;
      return false;
    });
    const totalCocok = hasil.length;
    daftar = hasil.slice(0, 20);
    if (infoCari) {
      infoCari.textContent = totalCocok > 20
        ? t3(
          `Menampilkan 20 dari ${totalCocok} hasil terbaru untuk "${rawQ}".`,
          `Showing 20 of ${totalCocok} latest results for "${rawQ}".`,
          `显示 "${rawQ}" 的最新 20 / ${totalCocok} 条结果。`
        )
        : t3(
          `Ditemukan ${totalCocok} transaksi untuk "${rawQ}".`,
          `Found ${totalCocok} transaction(s) for "${rawQ}".`,
          `找到 ${totalCocok} 笔关于 "${rawQ}" 的交易。`
        );
    }
  }

  setHTML('tblJualHariIni', daftar.length ? daftar.map(t => {
    const id = esc(t.id);
    const d = t.waktu ? new Date(t.waktu) : null;
    const validD = d && !isNaN(d.getTime());
    const tglTampil = validD ? d.toLocaleDateString(getDateLocale(), { day: '2-digit', month: 'short', year: 'numeric' }) : '-';
    const jamTampil = validD ? jam(t.waktu) : '-';
    const itemsArr = t.items || t.jual_items || [];
    const ringkasanItem = itemsArr.length ? itemsArr.map(it => `${it.nama || '-'} x${it.qty || 1}`).join(', ') : '-';
    const namaPel = t.cust_nama ? esc(t.cust_nama) : t3('Pelanggan Umum', 'Walk-in Customer', '散客');
    const hpPel = t.cust_hp ? ` · ${esc(t.cust_hp)}` : '';
    return `<div class="item-card" style="margin-bottom:8px;">
      <div class="ic-head" style="margin-bottom:6px;gap:8px;align-items:flex-start;">
        <div style="min-width:0;flex:1;">
          <div style="font-size:12px;color:#475569;font-weight:700;">📅 ${esc(tglTampil)} · 🕒 ${esc(jamTampil)} · ${esc(labelMetode(t.metode || 'tunai'))}</div>
          <div style="font-size:13px;color:#0f1f3d;font-weight:600;margin-top:3px;word-break:break-word;">
            <span style="font-family:monospace;font-size:12px;background:#f1f5f9;color:#0f172a;padding:1px 6px;border-radius:4px;">${id}</span>
            👤 ${namaPel}${hpPel}
          </div>
          <div style="font-size:12px;color:#64748b;margin-top:3px;word-break:break-word;">📦 ${esc(ringkasanItem)}</div>
        </div>
        <div style="font-size:16px;font-weight:900;color:#0f1f3d;white-space:nowrap;">${rp(t.total)}</div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn-sm blue" onclick="cetakStruk('${id}')">📄 PDF</button>
        <button class="btn-sm ok" onclick="shareStrukDigital('${id}')">📲 WA</button>
        <button class="btn-sm danger" onclick="hapusJual('${id}')">🗑️ ${t3('Hapus', 'Delete', '删除')}</button>
      </div>
    </div>`;
  }).join('') : `<div class="empty">${q
    ? t3('Tidak ada riwayat penjualan yang cocok.', 'No matching sales history found.', '未找到匹配的销售记录。')
    : t3('Belum ada transaksi penjualan', 'No sales transactions yet', '暂无销售交易')}</div>`);
}

function render() {
  if (!$('selProduk')) return;
  terapkanIdentitasToko();
  const today = new Date().toDateString();

  // 1. User & menu
  const uName = sessionStorage.getItem('ta_user') || 'Guest';
  const uRoleRaw = (getRole() || 'guest').toLowerCase();
  const langAktif = localStorage.getItem('ta_lang') || 'id';
  const roleMap = {
    pemilik: { id: 'PEMILIK', en: 'OWNER', zh: '店主' },
    admin: { id: 'ADMIN', en: 'ADMIN', zh: '管理员' },
    kasir: { id: 'KASIR', en: 'CASHIER', zh: '收银员' }
  };
  const uRole = (roleMap[uRoleRaw] && roleMap[uRoleRaw][langAktif]) || uRoleRaw.toUpperCase();
  const lblLoginAs = langAktif === 'en' ? 'Logged in as:' : (langAktif === 'zh' ? '当前登录：' : 'Login sebagai:');
  const homeUser = $('homeUser');
  if (homeUser) homeUser.innerHTML = `${lblLoginAs} <b>${esc(uName)}</b> (${esc(uRole)})`;
  if ($('userInfo')) $('userInfo').textContent = `${uName} (${uRole})`;
  if ($('userAvatar')) $('userAvatar').textContent = (uName || 'US').slice(0, 2).toUpperCase();
  const menuAdmin = $('menuAdmin'); if (menuAdmin) menuAdmin.style.display = isAdmin() ? 'grid' : 'none';  if (typeof terapkanAksesMenu === 'function') terapkanAksesMenu();
  const pemilikAktif = isPemilik() === true;
  if ($('btnCatatBateraiGratis')) $('btnCatatBateraiGratis').style.display = pemilikAktif ? '' : 'none';
  if ($('boxBonusBaterai')) {
    $('boxBonusBaterai').style.display = pemilikAktif ? 'block' : 'none';
    if (!pemilikAktif) {
      const rTdk = document.querySelector('input[name="optBonusBat"][value="tidak"]');
      if (rTdk) rTdk.checked = true;
      if ($('wrapSelectBonusBat')) $('wrapSelectBonusBat').style.display = 'none';
    }
  }
  if (!pemilikAktif && $('modalBateraiGratis')) $('modalBateraiGratis').style.display = 'none';


  // 2. Dropdown
  const lblStokOpt = t3('stok', 'stock', '库存');
  const optBank = `<option value="">${t3('-- pilih rekening --', '-- select bank --', '-- 选择银行账户 --')}</option>` + (db.bank || []).map(b => `<option value="${esc(b.id)}">${esc(b.nama)}${b.no ? ' (' + esc(b.no) + ')' : ''}</option>`).join('');
  ['kasBank', 'bankKasir', 'bankDp', 'bankBaterai', 'beBank'].forEach(id => setSelect(id, optBank));
  setSelect('selProduk', db.produk.filter(p => p.stok > 0).map(p => `<option value="${esc(p.id)}">${esc(p.nama)} (${lblStokOpt} ${p.stok}) - ${rp(p.harga_jual)}</option>`).join('') || `<option value="">${t3('Tidak ada stok', 'Out of stock', '暂无库存')}</option>`);
  setSelect('selSparePart', `<option value="">${t3('-- pilih --', '-- select --', '-- 请选择 --')}</option>` + db.sparePart.map(sp => `<option value="${esc(sp.id)}" ${sp.stok === 0 ? 'disabled' : ''}>${esc(sp.nama)} - ${lblStokOpt} ${sp.stok}</option>`).join(''));
  const optBat = `<option value="">${t3('-- pilih --', '-- select --', '-- 请选择 --')}</option>` + db.stokBaterai.map(sb => `<option value="${esc(sb.id)}" ${sb.stok === 0 ? 'disabled' : ''}>${esc(sb.tipe)} - ${lblStokOpt} ${sb.stok}</option>`).join('');
  setSelect('selBateraiServis', optBat);
  setSelect('bTipeSel', optBat);
  setSelect('beTipeSel', optBat);
  if ($('rsItem')) updateRsItem();

  // 3. Produk (dengan filter cariProduk)
  const qProd = txt('cariProduk').toLowerCase();
  const listProd = db.produk.filter(p => !qProd || (p.nama || '').toLowerCase().includes(qProd) || (p.merek || '').toLowerCase().includes(qProd) || (p.barcode || '').toLowerCase().includes(qProd));
  setHTML('listProduk', listProd.length ? `
      <div style="grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
      <label style="display:flex;align-items:center;gap:8px;margin:0;cursor:pointer;font-size:15px;">
      <input type="checkbox" id="checkAllProduk" onclick="toggleAllProduk(this)" style="width:20px;height:20px;"> ${t3('Pilih Semua', 'Select All', '全选')}
      </label>
      <button class="btn-sm ok" onclick="cetakBarcodeMassal()">🖨️ ${t3('Cetak Barcode Terpilih', 'Print Selected Barcodes', '打印所选条形码')}</button>
    </div>` +
    listProd.map(p => {
      const low = (p.stok || 0) <= 2;
      return `<div class="item-card ${low ? 'low-stock' : ''}">
        <div class="ic-head">
          <div style="display:flex;align-items:flex-start;gap:10px;">
            <input type="checkbox" class="chk-barcode" value="${esc(p.id)}" style="width:20px;height:20px;margin-top:2px;flex-shrink:0;">
            <div>
              <div class="ic-title">${esc(p.nama)}</div>
              ${p.merek ? `<div style="font-size:13px;color:#475569;font-weight:600;">${esc(p.merek)}</div>` : ''}
            </div>
          </div>
          <div class="ic-stock ${low ? 'low' : ''}">${t3('Stok', 'Stock', '库存')}: ${p.stok}${low ? ' ⚠️' : ''}</div>
        </div>
        <div class="ic-grid" style="margin-bottom:10px;">
          <div class="ic-cell"><span class="ic-lbl">${t3('Harga Jual', 'Selling Price', '售价')}</span><span class="ic-val">${rp(p.harga_jual)}</span></div>
          <div class="ic-cell"><span class="ic-lbl">${t3('Barcode', 'Barcode', '条形码')}</span><span class="ic-val" style="font-size:13px;font-weight:600;color:#475569;">${esc(p.barcode || '-')}</span></div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn-sm blue" onclick="editProduk('${esc(p.id)}')">✏️ ${t3('Edit', 'Edit', '编辑')}</button>
          <button class="btn-sm warn" onclick="cetakBarcode('${esc(p.id)}')">🏷️ ${t3('Barcode', 'Barcode', '条形码')}</button>
          ${(isPemilik() && isModeHapusAktif()) ? `<button class="btn-sm danger" onclick="hapusProduk('${esc(p.id)}')">🗑️ ${t3('Hapus', 'Delete', '删除')}</button>` : ''}
        </div>
      </div>`;
    }).join('') : `<div class="empty" style="grid-column:1/-1;">${t3('Belum ada produk', 'No products yet', '暂无商品')}</div>`);

  // 4. Sparepart
  const cariSp = txt('cariSp').toLowerCase();
  const listSp = db.sparePart.filter(sp => !cariSp || (sp.nama || '').toLowerCase().includes(cariSp) || (sp.kategori || '').toLowerCase().includes(cariSp));
  setHTML('listSparePart', listSp.length ? listSp.map(sp => {
    const low = (sp.stok || 0) <= (sp.min_stok ?? 2);
    const id = esc(sp.id);
    return `<div class="item-card ${low ? 'low-stock' : ''}">
      <div class="ic-head">
        <div>
          <div class="ic-title">${esc(sp.nama)}</div>
          <div style="font-size:13px;color:#475569;font-weight:600;">${esc(sp.kategori || '-')}</div>
        </div>
        <div class="ic-stock ${low ? 'low' : ''}">${t3('Stok', 'Stock', '库存')}: ${sp.stok}${low ? ' ⚠️' : ''}</div>
      </div>
      <div class="ic-grid" style="margin-bottom:10px;">
        <div class="ic-cell"><span class="ic-lbl">${t3('Harga Jual', 'Selling Price', '售价')}</span><span class="ic-val">${rp(sp.harga_jual)}</span></div>
        ${isPemilik() ? `<div class="ic-cell"><span class="ic-lbl">${t3('Harga Beli', 'Purchase Price', '进货价')}</span><span class="ic-val">${rp(sp.harga_beli)}</span></div>` : `<div class="ic-cell"><span class="ic-lbl">${t3('Min Stok', 'Min Stock', '最低库存')}</span><span class="ic-val">${sp.min_stok ?? 0}</span></div>`}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        ${isAdmin() ? `<button class="btn-sm blue" onclick="editSparePart('${id}')">✏️ ${t3('Edit', 'Edit', '编辑')}</button>` : ''}
        ${(isPemilik() && isModeHapusAktif()) ? `<button class="btn-sm danger" onclick="hapusSparePart('${id}')">🗑️ ${t3('Hapus', 'Delete', '删除')}</button>` : ''}
      </div>
    </div>`;
  }).join('') : `<div class="empty">${t3('Belum ada sparepart', 'No spare parts yet', '暂无配件')}</div>`);

  // 5. Stok baterai
  setHTML('listStokBaterai', db.stokBaterai.length ? db.stokBaterai.map(sb => {
    const low = (sb.stok || 0) <= (sb.min_stok ?? 5);
    const id = esc(sb.id);
    return `<div class="item-card ${low ? 'low-stock' : ''}">
      <div class="ic-head">
        <div class="ic-title">🔋 ${esc(sb.tipe)}</div>
        <div class="ic-stock ${low ? 'low' : ''}">${t3('Stok', 'Stock', '库存')}: ${sb.stok}${low ? ' ⚠️' : ''}</div>
      </div>
      <div class="ic-grid" style="margin-bottom:10px;">
        <div class="ic-cell"><span class="ic-lbl">${t3('Harga Jual', 'Selling Price', '售价')}</span><span class="ic-val">${rp(sb.harga_jual)}</span></div>
        ${isPemilik() ? `<div class="ic-cell"><span class="ic-lbl">${t3('Harga Beli', 'Purchase Price', '进货价')}</span><span class="ic-val">${rp(sb.harga_beli)}</span></div>` : `<div class="ic-cell"><span class="ic-lbl">${t3('Min Stok', 'Min Stock', '最低库存')}</span><span class="ic-val">${sb.min_stok ?? 0}</span></div>`}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        ${isAdmin() ? `<button class="btn-sm blue" onclick="editStokBaterai('${id}')">✏️ ${t3('Edit', 'Edit', '编辑')}</button>` : ''}
        ${(isPemilik() && isModeHapusAktif()) ? `<button class="btn-sm danger" onclick="hapusStokBaterai('${id}')">🗑️ ${t3('Hapus', 'Delete', '删除')}</button>` : ''}
      </div>
    </div>`;
  }).join('') : `<div class="empty">${t3('Kosong', 'Empty', '暂无数据')}</div>`);

  // 6. Servis (default: Aktif / status !== 'diambil'; saat cariServis terisi di tab Aktif, ikutkan Arsip 'diambil')
  const qSrv = txt('cariServis').toLowerCase();
  const modeSrv = filterServisStatus || 'aktif';
  document.querySelectorAll('#srvFilterPills .status-pill-btn').forEach(b => b.classList.toggle('active', b.dataset.st === modeSrv));
  const srv = db.servis.filter(s => {
    const cocokCari = !qSrv
      || String(s.id || '').toLowerCase().includes(qSrv)
      || String(s.no_servis || '').toLowerCase().includes(qSrv)
      || String(s.customer || '').toLowerCase().includes(qSrv)
      || String(s.telp || '').toLowerCase().includes(qSrv)
      || String(s.produk || '').toLowerCase().includes(qSrv)
      || String(s.keluhan || '').toLowerCase().includes(qSrv);
    if (!cocokCari) return false;
    if (modeSrv === 'aktif') return qSrv ? true : s.status !== 'diambil';
    return s.status === modeSrv;
  });
  const emptySrvMsg = qSrv
    ? t3('Servis tidak ditemukan', 'No matching service tickets found', '未找到匹配的维修单')
    : (modeSrv === 'diambil'
        ? t3('Belum ada arsip servis yang sudah diambil', 'No archived picked-up service tickets yet', '暂无已取件的归档维修单')
        : (modeSrv === 'aktif'
            ? t3('Tidak ada servis aktif', 'No active service tickets', '暂无进行中的维修单')
            : t3('Tidak ada servis', 'No service tickets', '暂无维修单')));
  setHTML('listServis', srv.length ? srv.map(s => {
    const id = esc(s.id);
    const btnBayar = (!s.paid && s.sisa > 0) ? `<button class="btn-sm ok" onclick="bayarSisaServis('${id}')">${t3('Bayar Sisa', 'Pay Balance', '结清余款')}</button>` : '';
    const btnStruk = s.paid ? `<button class="btn-sm blue" onclick="cetakStrukServis('${id}')">${t3('Struk', 'Receipt', '小票')}</button>` : '';
    const btnKartu = s.tgl_garansi_servis_sampai ? `<button class="btn-sm blue" onclick="cetakKartuGaransiServis('${id}')">${t3('Kartu', 'Card', '保修卡')}</button><button class="btn-sm ok" onclick="generateDigitalWarranty('${id}', 'servis')">📸 E-Warranty</button>` : '';
    const btnKlaim = bisaKlaimGaransi(s) ? `<button class="btn-sm warn" onclick="mulaiKlaimGaransi('${id}')">${t3('Klaim', 'Claim', '保修')} (${getRules().maxKlaim - (s.klaim_count || 0)}x)</button>` : '';
    const lblStatus = {
      antri: t3('✔ Diterima', '✔ Received', '✔ 已受理'),
      proses: t3('⚙️ Dikerjakan', '⚙️ In Progress', '⚙️ 维修中'),
      selesai: t3('✅ Selesai', '✅ Done', '✅ 已完成'),
      diambil: t3('📦 Sudah Diambil', '📦 Picked Up', '📦 已取件')
    }[s.status] || s.status.toUpperCase();
    const _l = (typeof _getWaLang === 'function') ? _getWaLang() : 'id';
    const _t = {
      id: { keluhan: 'Keluhan', kondisi: 'Kondisi Awal', total: 'Total', lunas: 'LUNAS', sisa: 'Sisa', garansi: 'Garansi s/d', diambil: 'Diambil' },
      en: { keluhan: 'Issue', kondisi: 'Initial Condition', total: 'Total', lunas: 'PAID', sisa: 'Balance', garansi: 'Warranty until', diambil: 'Picked up' },
      zh: { keluhan: '故障', kondisi: '初始外观', total: '总计', lunas: '已结清', sisa: '余额', garansi: '保修至', diambil: '已取件' }
    }[_l] || {};

    return `<div class="servis-item ${esc(s.status)}"><h4><span><span class="ticket-id-pill">${id}</span> <b style="margin-left:6px;color:#0f1f3d;">${esc(s.customer)}</b></span> <span class="badge ${esc(s.status)}">${lblStatus}</span></h4>
      <p><b style="color:#0f1f3d;">${esc(s.produk)}</b>${s.keluhan ? ' · ' + _t.keluhan + ': ' + esc(s.keluhan) : ''}</p>
      ${s.kondisi_fisik && s.kondisi_fisik !== '-' ? `<p style="color:#dc2626; font-size:11px; margin-top:2px;"><b>⚠️ ${_t.kondisi}:</b> ${esc(s.kondisi_fisik)}</p>` : ''}
      <p>${_t.total}: ${rp(s.biaya_pelanggan)} ${s.paid ? `<span class="badge ok">${_t.lunas}</span>` : `<span class="badge warn">${_t.sisa} ${rp(s.sisa)}</span>`}</p>
      ${s.tgl_garansi_servis_sampai ? `<p style="font-size:11px;color:#64748b">${_t.garansi} ${new Date(s.tgl_garansi_servis_sampai).toLocaleDateString(getDateLocale())} 23:59</p>` : ''}
      ${s.tgl_diambil ? `<p style="font-size:11px;color:#15803d;font-weight:700;">✅ ${_t.diambil}: ${new Date(s.tgl_diambil).toLocaleString('id-ID')} (${esc(s.diambil_oleh || s.customer)})</p>` : ''}
      ${Array.isArray(s.foto_kondisi) && s.foto_kondisi.some(u => /^(https?:\/\/|data:image\/)/i.test(String(u || ''))) ? `<div style="display:flex;gap:6px;margin:8px 0 6px;flex-wrap:wrap;">${s.foto_kondisi.filter(u => /^(https?:\/\/|data:image\/)/i.test(String(u || ''))).map(u => `<img src="${esc(u)}" onclick="window.open(this.src,'_blank')" style="width:56px;height:56px;object-fit:cover;border-radius:8px;border:1px solid #cbd5e1;cursor:pointer;" alt="Foto kondisi">`).join('')}</div>` : ''}
      <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">
        ${s.status === 'diambil'
          ? (s.ttd_ambil || s.tgl_diambil ? `<button class="btn-sm ok" onclick="lihatBuktiAmbil('${id}')">✍️ ${t3('Bukti Ambil', 'Pickup Proof', '取件凭证')}</button>` : '')
          : (s.status === 'selesai'
              ? `<button class="btn-sm ok" onclick="ubahStatusServis('${id}')">✍️ ${t3('Ambil &amp; TTD', 'Pickup &amp; Sign', '取件签名')}</button>`
              : `<button class="btn-sm blue" onclick="ubahStatusServis('${id}')">${t3('Status →', 'Status →', '状态 →')}</button>`)}
        <button class="btn-sm ghost" onclick="cetakNotaServis('${id}')">${t3('Nota', 'Ticket', '维修单')}</button>
        ${s.telp ? `<button class="btn-sm ok" onclick="waServisMasuk('${id}')">${t3('WA Terima', 'WA Received', 'WA 受理')}</button>` : ''}
        ${btnBayar}${btnStruk}${btnKartu}${btnKlaim}
        ${s.telp ? `<button class="btn-sm warn" onclick="waServisSelesai('${id}')">WA</button>` : ''}
        ${(isAdmin() && isModeHapusAktif()) ? `<button class="btn-sm danger" onclick="hapusServis('${id}')">${t3('Hapus', 'Delete', '删除')}</button>` : ''}
        </div></div>`;
  }).join('') : `<div class="empty">${emptySrvMsg}</div>`);
  if ($('hasilCekGaransi')) renderCekGaransi();

  // 7. Riwayat baterai
  const cariB = txt('bCari').toLowerCase();
  const listB = db.baterai.filter(b => !cariB || (b.customer || '').toLowerCase().includes(cariB) || (b.telp || '').includes(cariB) || (b.produk || '').toLowerCase().includes(cariB))
    .sort((a, b) => new Date(a.tgl_expired) - new Date(b.tgl_expired));
  setHTML('listBaterai', listB.length ? listB.map(b => {
    const sisa = Math.ceil((new Date(b.tgl_expired + 'T23:59:59') - new Date()) / 86400000);
    let cls = 'ok', label = t3('AKTIF', 'ACTIVE', '有效');
    if (sisa < 0) {cls = 'danger';label = t3('EXPIRED', 'EXPIRED', '已过期');} else if (sisa <= 30) {cls = 'warn';label = t3('HAMPIR HABIS', 'EXPIRING SOON', '即将到期');}
    const id = esc(b.id);
    return `<div class="bat-item ${cls}">
      <div style="display:flex;justify-content:space-between;align-items:center"><strong>${esc(b.customer)}</strong><span class="badge ${cls}">${label}${sisa >= 0 ? ' (' + sisa + ' ' + t3('hr', 'd', '天') + ')' : ''}</span></div>
      <div style="font-size:12px;color:#475569;margin-top:2px">${t3('Barang', 'Item', '手表')}: ${esc(b.produk)} - ${t3('Baterai', 'Battery', '电池')}: ${esc(b.tipe)}<br>${t3('Tgl', 'Date', '日期')}: ${new Date(b.tgl_ganti).toLocaleDateString(getDateLocale())} ${t3('s/d', 'to', '至')} ${new Date(b.tgl_expired).toLocaleDateString(getDateLocale())}<br>${t3('Biaya', 'Cost', '费用')}: ${rp(b.biaya)} ${b.telp ? '- ' + t3('Telp', 'Phone', '电话') + ': ' + esc(b.telp) : ''}</div>
      <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">
        ${b.telp ? `<button class="btn-sm warn" onclick="waReminderBaterai('${id}')">WA</button>` : ''}
        <button class="btn-sm blue" onclick="cetakKartuBaterai('${id}')">📄 ${t3('Nota PDF', 'PDF Receipt', 'PDF 单据')}</button>
        <button class="btn-sm warn" onclick="mulaiKlaimBaterai('${id}')">${t3('Klaim / Ganti Lagi', 'Claim / Replace', '保修/再次更换')}</button>
        ${(isPemilik() && isModeHapusAktif()) ? `<button class="btn-sm danger" onclick="hapusBaterai('${id}')">${t3('Hapus', 'Delete', '删除')}</button>` : ''}
      </div></div>`;
  }).join('') : `<div class="empty">${t3('Belum ada data', 'No data yet', '暂无数据')}</div>`);

  // 8. Transaksi & kas kecil hari ini
  renderDaftarJualHariIni();

  const semuaKK = db.kas.filter(k => k.sumber === 'kas_kecil');
  const saldoKK = semuaKK.reduce((s, k) => s + (k.jenis === 'masuk' ? (k.nominal || 0) : -(k.nominal || 0)), 0);
  const kkHari = semuaKK.filter(k => k.waktu && new Date(k.waktu).toDateString() === today);
  const kkMasuk = kkHari.filter(k => k.jenis === 'masuk').reduce((s, k) => s + (k.nominal || 0), 0);
  const kkKeluar = kkHari.filter(k => k.jenis === 'keluar').reduce((s, k) => s + (k.nominal || 0), 0);
  if ($('kkSaldoTotal')) $('kkSaldoTotal').textContent = rp(saldoKK);
  if ($('kkMasukHari')) $('kkMasukHari').textContent = rp(kkMasuk);
  if ($('kkKeluarHari')) $('kkKeluarHari').textContent = rp(kkKeluar);
  if ($('kasSaldoKecil')) $('kasSaldoKecil').textContent = rp(saldoKK);
  const listKK = kkHari.slice(0, 10);
  setHTML('listKasKecilKasir', listKK.length ? `<table><thead><tr><th>${t3('Jam', 'Time', '时间')}</th><th>${t3('Keterangan', 'Description', '说明')}</th><th>${t3('Nominal', 'Amount', '金额')}</th></tr></thead><tbody>` +
    listKK.map(k => `<tr><td>${jam(k.waktu)}</td><td>${esc(k.keterangan)}</td><td style="color:${k.jenis === 'masuk' ? '#16a34a' : '#dc2626'};font-weight:bold;">${k.jenis === 'masuk' ? '📥' : '📤'} ${rp(k.nominal)}</td></tr>`).join('') + '</tbody></table>' : `<div class="empty">${t3('Belum ada catatan kas kecil hari ini.', 'No petty cash records today.', '今日暂无零用现金记录。')}</div>`);

  // 9. Kas & bank
  const net = f => db.kas.filter(f).reduce((s, k) => s + (k.jenis === 'masuk' ? k.nominal : -k.nominal), 0);
  const saldoTunai = net(k => k.metode === 'tunai'), saldoTotal = net(() => true);
  const kasHariIni = db.kas.filter(k => k.waktu && new Date(k.waktu).toDateString() === today);
  const masukHari = kasHariIni.filter(k => k.jenis === 'masuk').reduce((s, k) => s + (k.nominal || 0), 0);
  const keluarHari = kasHariIni.filter(k => k.jenis === 'keluar').reduce((s, k) => s + (k.nominal || 0), 0);
  const nowBln = new Date().getMonth(), nowThn = new Date().getFullYear();
  const biayaGaransiBln = db.servis
    .filter(s => (s.is_klaim || s.is_klaim_produk || s.garansi === 'garansi') && s.waktu && new Date(s.waktu).getMonth() === nowBln && new Date(s.waktu).getFullYear() === nowThn)
    .reduce((s, x) => {
      const hPart = (x.parts || []).reduce((a, p) => a + ((db.sparePart.find(sp => sp.id === p.part_id)?.harga_beli || 0) * p.qty), 0);
      const hBat = (x.baterai || []).reduce((a, b) => a + ((db.stokBaterai.find(sb => sb.id === b.baterai_id)?.harga_beli || 0) * b.qty), 0);
      return s + hPart + hBat;
    }, 0);
  if ($('kasTunai')) {
    $('kasTunai').textContent = rp(saldoTunai);
    $('kasNonTunai').textContent = rp(saldoTotal - saldoTunai);
    $('kasTotal').textContent = rp(saldoTotal);
  }
  if ($('kasMasukHari')) $('kasMasukHari').textContent = rp(masukHari);
  if ($('kasKeluarHari')) $('kasKeluarHari').textContent = rp(keluarHari);
  if ($('kasGaransi')) $('kasGaransi').textContent = rp(biayaGaransiBln);
  if ($('lapKasHari')) $('lapKasHari').textContent = rp(masukHari);
  // Cocokkan tanpa peduli huruf besar/kecil atau spasi, supaya tombol filter di HTML
  // (mis. "Transfer", "MDR") tetap kena biarpun penulisannya beda dari nilai internal.
  let kasList = db.kas;
  const fk = (filterKasJenis || '').toLowerCase().trim();
  if (fk === 'masuk' || fk === 'keluar') kasList = db.kas.filter(k => k.jenis === fk);
  else if (fk === 'mdr') {
    // Tampilkan biaya MDR-nya SEKALIGUS transaksi pembayaran yang memicunya
    // (dicocokkan lewat ref_id), supaya kelihatan nominal pembayaran aslinya juga.
    const refMdr = new Set(db.kas.filter(k => k.sumber === 'mdr').map(k => k.ref_id));
    kasList = db.kas.filter(k => k.sumber === 'mdr' || refMdr.has(k.ref_id));
  }
  else if (fk && Object.values(DAFTAR_METODE).includes(fk)) kasList = db.kas.filter(k => (k.metode || '').toLowerCase() === fk);
  else if (fk && SUMBER_KAS.includes(fk)) kasList = db.kas.filter(k => (k.sumber || '').toLowerCase() === fk);
  else if (fk) kasList = []; // filter tidak dikenal -> kosongkan, jangan diam-diam tampilkan semua
  const qKas = txt('cariKas').toLowerCase();
  if (qKas) kasList = kasList.filter(k => (k.keterangan || '').toLowerCase().includes(qKas) || (k.metode || '').toLowerCase().includes(qKas) || (k.sumber || '').toLowerCase().includes(qKas));
  setHTML('listKas', kasList.slice(0, 50).map(k => `<div style="font-size:13px;border-bottom:1px solid #e2e8f0;padding:8px 4px;display:flex;justify-content:space-between;align-items:center;gap:10px;">
    <div style="min-width:0;flex:1;word-break:break-word;">
      <div style="font-size:11px;color:#64748b;">${new Date(k.waktu).toLocaleDateString(getDateLocale())} · ${esc(labelMetode(k.metode || 'tunai'))}</div>
      <div style="color:#0f172a;font-weight:600;">${esc(k.keterangan)}</div>
    </div>
    <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
      <b style="color:${k.jenis === 'masuk' ? '#15803d' : '#b91c1c'};white-space:nowrap;">${k.jenis === 'masuk' ? '+' : '-'}${rp(k.nominal)}</b>
      ${(isPemilik() && !isKasOtomatis(k) && isModeHapusAktif()) ? `<button class="btn-sm danger" onclick="hapusKas('${esc(k.id)}')" style="padding:4px 9px;min-height:28px;font-size:12px;border-radius:6px;line-height:1;">✕</button>` : ''}
    </div></div>`).join('') || `<div class="empty">${t3('Tidak ada data', 'No data', '暂无数据')}</div>`);

  setHTML('listBank', db.bank.length ? db.bank.map(b => {
    const id = esc(b.id);
    return `<div class="item-card">
      <div class="ic-head">
        <div>
          <div class="ic-title">🏦 ${esc(b.nama)}</div>
          <div style="font-size:13px;color:#475569;font-weight:600;">${t3('No. Rek', 'Acct No.', '账号')}: ${esc(b.no || '-')}</div>
        </div>
      </div>
      <div class="ic-grid" style="margin-bottom:10px;">
        <div class="ic-cell"><span class="ic-lbl">${t3('Saldo Awal', 'Opening Balance', '期初余额')}</span><span class="ic-val">${rp(b.saldo_awal)}</span></div>
        <div class="ic-cell"><span class="ic-lbl">${t3('Saldo Saat Ini', 'Current Balance', '当前余额')}</span><span class="ic-val" style="color:#0284c7;">${rp(saldoBankSistem(b))}</span></div>
      </div>
      ${isAdmin() ? `<div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn-sm warn" onclick="rekonsiliasiBank('${id}')">🔄 ${t3('Rekon', 'Reconcile', '对账')}</button>
        <button class="btn-sm blue" onclick="editBank('${id}')">✏️ ${t3('Edit', 'Edit', '编辑')}</button>
        ${isModeHapusAktif() ? `<button class="btn-sm danger" onclick="hapusBank('${id}')">🗑️ ${t3('Hapus', 'Delete', '删除')}</button>` : ''}
      </div>` : ''}
    </div>`;
  }).join('') : `<div class="empty">${t3('Belum ada rekening', 'No bank accounts yet', '暂无银行账户')}</div>`);

  // 10. Supplier & hutang
  setHTML('listSupplier', db.supplier.length ? db.supplier.map(s => {
    const id = esc(s.id);
    return `<div class="item-card">
      <div class="ic-head" style="margin-bottom:6px;">
        <div>
          <div class="ic-title">🏪 ${esc(s.nama)}</div>
          <div style="font-size:13px;color:#475569;font-weight:600;">📞 ${esc(s.hp || '-')}</div>
          ${s.alamat ? `<div style="font-size:12px;color:#64748b;">📍 ${esc(s.alamat)}</div>` : ''}
          ${s.catatan ? `<div style="font-size:12px;color:#0f1f3d;margin-top:2px;">📝 ${esc(s.catatan)}</div>` : ''}
        </div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn-sm blue" onclick="editSupplier('${id}')">✏️ ${t3('Edit', 'Edit', '编辑')}</button>
        ${(isAdmin() && isModeHapusAktif()) ? `<button class="btn-sm danger" onclick="hapusSupplier('${id}')">🗑️ ${t3('Hapus', 'Delete', '删除')}</button>` : ''}
      </div>
    </div>`;
  }).join('') : `<div class="empty">${t3('Belum ada supplier', 'No suppliers yet', '暂无供应商')}</div>`);

  const hutang = db.pembelian.filter(p => p.status === 'hutang').sort((a, b) => String(a.jatuh_tempo || '9999').localeCompare(String(b.jatuh_tempo || '9999')));
  const totalHutang = hutang.reduce((s, p) => s + (p.total || 0), 0);
  const hariIniStr = tglLokal();
  setHTML('listHutang', hutang.length
    ? `<div style="margin-bottom:10px;font-weight:800;font-size:15px;">${t3('Total Hutang Usaha', 'Total Accounts Payable', '应付账款总计')}: <span style="color:#dc2626">${rp(totalHutang)}</span> (${hutang.length} ${t3('faktur', 'invoices', '张发票')})</div>` +
      hutang.map(p => {
        const telat = p.jatuh_tempo && p.jatuh_tempo < hariIniStr;
        const tempo = p.jatuh_tempo ? `<div style="font-size:12px;font-weight:700;color:${telat ? '#dc2626' : '#64748b'};">${telat ? t3('⚠️ TERLAMBAT — ', '⚠️ OVERDUE — ', '⚠️ 已逾期 — ') : t3('Jatuh tempo: ', 'Due date: ', '到期日：')}${new Date(p.jatuh_tempo + 'T00:00:00').toLocaleDateString(getDateLocale())}</div>` : '';
        return `<div class="item-card ${telat ? 'low-stock' : ''}">
          <div class="ic-head" style="margin-bottom:6px;">
            <div>
              <div class="ic-title">${esc(p.supplier_nama)}</div>
              <div style="font-size:12px;color:#475569;">${t3('Faktur', 'Invoice', '发票')}: ${esc(p.no_faktur || p.id)} · ${new Date(p.waktu).toLocaleDateString(getDateLocale())}</div>
              ${tempo}
            </div>
            <div style="font-size:16px;font-weight:900;color:#b91c1c;white-space:nowrap;">${rp(p.total)}</div>
          </div>
          ${isAdmin() ? `<div style="display:flex;gap:8px;flex-wrap:wrap;"><button class="btn-sm ok" onclick="lunasiHutang('${esc(p.id)}')">✅ ${t3('Lunasi Hutang', 'Pay Debt', '结清欠款')}</button></div>` : ''}
        </div>`;
      }).join('')
    : `<div class="empty">${t3('Tidak ada hutang', 'No outstanding debt', '暂无欠款')}</div>`);

  if (isAdmin()) renderBebanTetap();

  // 11. Pelanggan
  const cariP = txt('cariPelanggan').toLowerCase();
  const listP = (db.pelanggan || []).filter(p => !cariP || (p.nama || '').toLowerCase().includes(cariP) || (p.telp || '').includes(cariP));
  setHTML('listPelanggan', listP.length ? listP.map(p => {
    const cocok = (hp, nama) => cocokPelanggan(hp, nama, p.telp, p.nama);
    const total = db.jual.filter(t => cocok(t.cust_hp, t.cust_nama)).reduce((s, t) => s + t.total, 0)
      + db.servis.filter(t => cocok(t.telp, t.customer)).reduce((s, t) => s + (t.biaya_pelanggan || 0), 0)
      + db.baterai.filter(t => cocok(t.telp, t.customer)).reduce((s, t) => s + (t.biaya || 0), 0);
    const id = esc(p.id);
    return `<div class="item-card">
      <div class="ic-head" style="margin-bottom:8px;">
        <div>
          <div class="ic-title">👤 ${esc(p.nama)}</div>
          <div style="font-size:13px;color:#475569;font-weight:600;">📞 ${esc(p.telp || '-')}</div>
        </div>
        <span class="badge warn" style="white-space:nowrap;">⭐ ${p.poin || 0} ${({ id: 'Poin', en: 'Pts', zh: '积分' })[_getWaLang()] || 'Poin'}</span>
      </div>
      <div class="ic-grid" style="margin-bottom:10px;">
        <div class="ic-cell" style="grid-column:span 2;flex-direction:row;justify-content:space-between;align-items:center;">
          <span class="ic-lbl">${t3('Total Belanja', 'Total Spend', '累计消费')}</span>
          <span class="ic-val">${rp(total)}</span>
        </div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn-sm blue" onclick="showCustomerHistoryById('${id}')">📋 ${t3('Riwayat', 'History', '记录')}</button>
        ${p.telp && p.telp !== '-' ? `<button class="btn-sm ok" onclick="waPelanggan('${id}')">📲 WA</button>` : ''}
        ${(isAdmin() && isModeHapusAktif()) ? `<button class="btn-sm danger" onclick="hapusPelanggan('${id}')">🗑️ ${t3('Hapus', 'Delete', '删除')}</button>` : ''}
      </div>
    </div>`;
  }).join('') : `<div class="empty">${t3('Belum ada data pelanggan', 'No customers yet', '暂无客户数据')}</div>`);

  // 12. Laporan
  const L = hitungLaporan();
  if ($('lapOmzet')) {
    $('lapOmzet').textContent = rp(L.omzet); $('lapServis').textContent = rp(L.penServis);
    $('lapBat').textContent = rp(L.penBat); $('lapLabaKotor').textContent = rp(L.labaKotorOmzet);
    $('lapPiutang').textContent = rp(db.servis.filter(s => !s.paid && s.sisa > 0).reduce((s, t) => s + t.sisa, 0));
  }
  if ($('tblLaris')) {
    const mapP = {};
    db.jual.forEach(t => (t.items || []).forEach(i => {
      if (!mapP[i.nama]) mapP[i.nama] = { qty: 0, omzet: 0 };
      mapP[i.nama].qty += (i.qty || 0); mapP[i.nama].omzet += (i.qty || 0) * (i.harga || 0);
    }));
    const topP = Object.entries(mapP).sort((a, b) => b[1].qty - a[1].qty).slice(0, 10);
    setHTML('tblLaris', topP.length ? topP.map(([nama, v]) => `<tr><td>${esc(nama)}</td><td>${v.qty}</td><td>${rp(v.omzet)}</td></tr>`).join('') : `<tr><td colspan="3" class="empty">${t3('Belum ada penjualan', 'No sales yet', '暂无销售记录')}</td></tr>`);
  }
  if ($('tblLarisSp')) {
    const mapSp = {};
    db.servis.forEach(s => (s.parts || []).forEach(p => {
      if (!mapSp[p.nama]) mapSp[p.nama] = { qty: 0, nilai: 0 };
      mapSp[p.nama].qty += (p.qty || 0); mapSp[p.nama].nilai += (p.qty || 0) * (p.harga || 0);
    }));
    const topSp = Object.entries(mapSp).sort((a, b) => b[1].qty - a[1].qty).slice(0, 10);
    setHTML('tblLarisSp', topSp.length ? topSp.map(([nama, v]) => `<tr><td>${esc(nama)}</td><td>${v.qty}</td><td>${rp(v.nilai)}</td></tr>`).join('') : `<tr><td colspan="3" class="empty">${t3('Belum ada pemakaian sparepart', 'No spare part usage yet', '暂无配件使用记录')}</td></tr>`);
  }
  if ($('stokAlert')) {
    const lblSisa = t3('sisa', 'left', '剩余');
    const low = [
      ...db.produk.filter(p => p.stok <= 2).map(p => `<div style="padding:4px 0;border-bottom:1px solid var(--border);font-size:13px;"><span class="badge proses">${t3('JAM', 'WATCH', '手表')}</span> <b>${esc(p.nama)}</b> — ${lblSisa} <b style="color:#f87171">${p.stok}</b></div>`),
      ...db.sparePart.filter(sp => sp.stok <= sp.min_stok).map(sp => `<div style="padding:4px 0;border-bottom:1px solid var(--border);font-size:13px;"><span class="badge warn">${t3('PART', 'PART', '配件')}</span> <b>${esc(sp.nama)}</b> — ${lblSisa} <b style="color:#f87171">${sp.stok}</b> (min ${sp.min_stok})</div>`),
      ...db.stokBaterai.filter(sb => sb.stok <= sb.min_stok).map(sb => `<div style="padding:4px 0;border-bottom:1px solid var(--border);font-size:13px;"><span class="badge ok">${t3('BAT', 'BAT', '电池')}</span> <b>${esc(sb.tipe)}</b> — ${lblSisa} <b style="color:#f87171">${sb.stok}</b> (min ${sb.min_stok})</div>`)
    ];
    setHTML('stokAlert', low.length ? low.join('') : `<div class="empty">${t3('Semua stok aman 👍', 'All stock levels are healthy 👍', '所有库存充足 👍')}</div>`);
  }
  setVal('lrOmzet', rp(L.omzet)); setVal('lrHpp', '-' + rp(L.totalHpp)); setVal('lrLabaKotor', rp(L.labaKotorOmzet));
  setVal('lrBebanKasKecil', '-' + rp(L.bebanKasKecil)); setVal('lrBebanMdr', '-' + rp(L.bebanMdr));
  setVal('lrPendapatanLain', '+' + rp(L.penLain)); setVal('lrLabaBersih', rp(L.labaBersih));
  if ($('lr_laba_bersih')) hitungLaporanKeuangan();

  // 13. Setting, audit
  isiFormSetting();
  if ($('listAuditGlobal')) renderAuditGlobal();
  if ($('listAuditLog')) renderAuditLog();
  if ($('listSemuaStok') && isPemilik()) renderSemuaStok();
  if ($('listLaporanAuditRingkas') && isPemilik()) renderLaporanAuditRingkas();
  if ($('listForecastStok')) renderForecastStok();
  if ($('listAbsensi')) renderKaryawan();
  renderQuickUI();
  if (typeof terapkanBahasa === 'function') terapkanBahasa();
}

function isiHargaRestock() {
  const tipe = $('rsTipe')?.value, id = $('rsItem')?.value;
  const inputHarga = $('rsHarga');
  if (!inputHarga) return;
  const m = getMasterBarang(tipe, id);
  if (m) inputHarga.value = m.harga_beli || 0;

  let info = $('rsInfoHarga');
  if (!info && inputHarga.parentElement) {
    info = document.createElement('div');
    info.id = 'rsInfoHarga';
    info.style.cssText = 'font-size:11px;margin-top:4px;color:#64748b;';
    inputHarga.parentElement.appendChild(info);
    inputHarga.addEventListener('input', () => {
      const cur = getMasterBarang($('rsTipe')?.value, $('rsItem')?.value);
      if (cur && $('rsInfoHarga')) {
        $('rsInfoHarga').innerHTML = `Jual: <b>${rp(cur.harga_jual || 0)}</b> • ${teksMargin(num('rsHarga'), cur.harga_jual || 0)}`;
      }
    });
  }
  if (info) {
    info.innerHTML = m ? `Jual: <b>${rp(m.harga_jual || 0)}</b> • ${teksMargin(m.harga_beli || 0, m.harga_jual || 0)}` : '';
  }
}

function updateRsItem() {
  const tipe = $('rsTipe').value, sel = $('rsItem');
  if (!sel) return;
  const prev = sel.value;
  let opts = '<option value="">-- pilih --</option>';
  if (tipe === 'produk') opts += db.produk.map(p => `<option value="${esc(p.id)}">${esc(p.nama)}</option>`).join('');
  if (tipe === 'sparepart') opts += db.sparePart.map(p => `<option value="${esc(p.id)}">${esc(p.nama)}</option>`).join('');
  if (tipe === 'baterai') opts += db.stokBaterai.map(p => `<option value="${esc(p.id)}">${esc(p.tipe)}</option>`).join('');
  sel.innerHTML = opts;
  if (prev && Array.from(sel.options).some(o => o.value === prev)) sel.value = prev;
  sel.onchange = isiHargaRestock;
  isiHargaRestock();
}

const toggleWrap = (wrapId, selectId, kecuali = ['tunai']) => { const w = $(wrapId), s = $(selectId); if (w && s) w.style.display = kecuali.includes(s.value) ? 'none' : 'grid'; };
function toggleKasBank() { toggleWrap('wrapKasBank', 'kasMetode'); }
function toggleBankKasir() { toggleWrap('wrapBankKasir', 'metodeBayar'); }
function toggleBankDp() { toggleWrap('wrapBankDp', $('metodeDpGroup') ? 'metodeDpGroup' : 'metodeDp'); }
function toggleBankBaterai() { toggleWrap('wrapBankBaterai', 'metodeBaterai', ['tunai', 'hutang']); }

function statusGaransiServis(s) {
  if (!s.tgl_garansi_servis_sampai) return null;
  const sisa = Math.ceil((new Date(s.tgl_garansi_servis_sampai + 'T23:59:59') - new Date()) / 86400000);
  if (sisa < 0) return { cls: 'danger', label: t3('GARANSI HABIS', 'WARRANTY EXPIRED', '保修已过期'), sisa };
  if (sisa <= 14) return { cls: 'warn', label: t3(`GARANSI ${sisa}hr`, `WARRANTY ${sisa}d`, `保修剩余 ${sisa}天`), sisa };
  return { cls: 'ok', label: `GARANSI ${sisa}hr`, sisa };
}

// === GARANSI PRODUK (klaim dari nota pembelian) ===
function tglExpiredJual(j) {
  if (!j.garansi_hari || j.garansi_hari <= 0) return null;
  const d = new Date(j.waktu); d.setDate(d.getDate() + j.garansi_hari); return d;
}
function statusGaransiProduk(j) {
  const exp = tglExpiredJual(j); if (!exp) return null;
  const sisa = Math.ceil((exp - new Date()) / 86400000);
  if (sisa < 0) return { cls: 'danger', label: t3('GARANSI HABIS', 'WARRANTY EXPIRED', '保修已过期'), sisa, exp };
  if (sisa <= 3) return { cls: 'warn', label: t3(`GARANSI ${sisa}hr`, `WARRANTY ${sisa}d`, `保修剩余 ${sisa}天`), sisa, exp };
  return { cls: 'ok', label: t3(`GARANSI ${sisa}hr`, `WARRANTY ${sisa}d`, `保修剩余 ${sisa}天`), sisa, exp };
}
function bisaKlaimGaransiProduk(j) {
  const st = statusGaransiProduk(j);
  if (!st) return false;
  const klaimTerpakai = db.servis.filter(s => s.is_klaim_produk && s.parent_jual_id === j.id).length;
  if (klaimTerpakai >= MAX_KLAIM_PRODUK) return false;
  // Kalau sudah lewat tanggal garansi, kasir tidak bisa klaim sendiri (lihat mulaiKlaimGaransiProduk)
  return true;
}

function mulaiKlaimGaransiProduk(jualId) {
  const j = db.jual.find(x => x.id === jualId); if (!j) return;
  const klaimTerpakai = db.servis.filter(s => s.is_klaim_produk && s.parent_jual_id === j.id).length;
  const sisaKuota = Math.max(0, MAX_KLAIM_PRODUK - klaimTerpakai);
  if (!bisaKlaimGaransiProduk(j)) {
    return flash(t3(
      `Nota ini tidak bisa diklaim (kuota habis ${klaimTerpakai}/${MAX_KLAIM_PRODUK} atau tidak ada garansi)`,
      `This receipt cannot be claimed (quota exhausted ${klaimTerpakai}/${MAX_KLAIM_PRODUK} or no warranty)`,
      `此单据无法索赔（保修次数已用完 ${klaimTerpakai}/${MAX_KLAIM_PRODUK} 或无保修）`
    ), 'err');
  }

  const st = statusGaransiProduk(j);
  if (st.sisa < 0) {
    if (!confirm(t3(
      `⚠️ PERINGATAN GARANSI HABIS\n\nGaransi nota ${j.id} sudah lewat ${Math.abs(st.sisa)} hari.\nSisa kuota klaim: ${sisaKuota}/${MAX_KLAIM_PRODUK}\nJangan janjikan gratis sebelum disetujui Pemilik (wajib otorisasi Pemilik saat simpan).\n\nLanjutkan?`,
      `⚠️ WARRANTY EXPIRED WARNING\n\nWarranty for receipt ${j.id} expired ${Math.abs(st.sisa)} day(s) ago.\nRemaining claim quota: ${sisaKuota}/${MAX_KLAIM_PRODUK}\nDo not promise free service before Owner approval (Owner authorization required on save).\n\nContinue?`,
      `⚠️ 保修已过期警告\n\n单据 ${j.id} 的保修期已过期 ${Math.abs(st.sisa)} 天。\n剩余索赔次数: ${sisaKuota}/${MAX_KLAIM_PRODUK}\n未经店主批准请勿承诺免费（保存时需店主授权）。\n\n是否继续？`
    ))) return;
  } else {
    if (!confirm(t3(
      `KLAIM GARANSI PRODUK\n\nNota: ${j.id}\nPelanggan: ${j.cust_nama || '-'}\nSisa kuota klaim: ${sisaKuota}/${MAX_KLAIM_PRODUK}\n\nLanjutkan?`,
      `PRODUCT WARRANTY CLAIM\n\nReceipt: ${j.id}\nCustomer: ${j.cust_nama || '-'}\nRemaining claim quota: ${sisaKuota}/${MAX_KLAIM_PRODUK}\n\nContinue?`,
      `商品保修索赔\n\n单据: ${j.id}\n客户: ${j.cust_nama || '-'}\n剩余索赔次数: ${sisaKuota}/${MAX_KLAIM_PRODUK}\n\n是否继续？`
    ))) return;
  }

  let namaBarang = j.items?.[0]?.nama || '-';
  if ((j.items || []).length > 1) {
    const pilihan = j.items.map((it, i) => `${i + 1}. ${it.nama}`).join('\n');
    const idx = prompt(t3(`Nota ini berisi beberapa barang, pilih yang diklaim:\n${pilihan}`, `This receipt contains multiple items, select the one to claim:\n${pilihan}`, `此单据包含多个商品，请选择要保修的项目：\n${pilihan}`), '1');
    if (idx === null) return;
    const i = (+idx || 1) - 1;
    if (j.items[i]) namaBarang = j.items[i].nama;
  }

  resetModeKlaim(); // bersihkan dulu sisa mode klaim SERVIS sebelumnya (kalau ada)
  $('sNama').value = j.cust_nama || ''; $('sHp').value = j.cust_hp || ''; $('sProduk').value = namaBarang;
  $('sGaransi').value = 'luar'; $('sGaransi').disabled = true;
  $('sJasa').value = 0; $('sJasa').readOnly = true;
  modeKlaimProdukJualId = j.id;
  const banner = $('klaimBanner');
  if (banner) { banner.style.display = 'block'; banner.innerHTML = `<b>${t3('MODE KLAIM GARANSI PRODUK', 'PRODUCT WARRANTY CLAIM MODE', '商品保修索赔模式')}</b> - ${t3('Dari nota', 'From receipt', '来自单据')}: ${esc(j.id)} (${t3(`Sisa kuota ${sisaKuota}/${MAX_KLAIM_PRODUK}`, `Quota left ${sisaKuota}/${MAX_KLAIM_PRODUK}`, `剩余次数 ${sisaKuota}/${MAX_KLAIM_PRODUK}`)})<br><button class="btn-sm danger" onclick="batalKlaimGaransiProduk()">${t3('Batal Klaim', 'Cancel Claim', '取消索赔')}</button>`; }
  bukaMenu('servis'); window.scrollTo(0, 0); hitungTotalServis();
  flash(t3('Mode klaim garansi produk aktif. Isi keluhan lalu "Tambah Jam Ini ke List".', 'Product warranty claim mode active. Fill in the issue then click "Add Watch to List".', '商品保修索赔模式已开启。请填写故障后点击“添加到列表”。'));
}
function batalKlaimGaransiProduk() {
  modeKlaimProdukJualId = '';
  $('sJasa').value = 0; $('sJasa').readOnly = false;
  if ($('sGaransi')) { $('sGaransi').value = 'luar'; $('sGaransi').disabled = false; }
  ['sNama', 'sHp', 'sProduk', 'sKeluhan'].forEach(x => { if ($(x)) $(x).value = ''; });
  const banner = $('klaimBanner'); if (banner) banner.style.display = 'none';
  if (typeof sembunyikanDropdownGaransi === 'function') sembunyikanDropdownGaransi();
  hitungTotalServis(); flash(t3('Klaim dibatalkan', 'Claim cancelled', '已取消索赔'));
}

function renderCekGaransi() {
  const el = $('hasilCekGaransi'); if (!el) return;
  const q = txt('cariGaransi').toLowerCase();
  if (!q) { el.innerHTML = '<div class="empty">Ketik untuk mencari garansi servis / produk</div>'; return; }

  const listServis = db.servis.filter(s => s.tgl_garansi_servis_sampai && (s.id.toLowerCase().includes(q) || (s.customer || '').toLowerCase().includes(q) || (s.telp || '').includes(q) || (s.produk || '').toLowerCase().includes(q)))
    .sort((a, b) => new Date(b.tgl_garansi_servis_sampai) - new Date(a.tgl_garansi_servis_sampai));
  const htmlServis = listServis.map(s => {
    const st = statusGaransiServis(s), id = esc(s.id);
    const klaimInfo = s.klaim_count > 0 ? ` - ${s.klaim_count}x klaim` : '';
    return `<div class="bat-item ${st.cls}" style="margin-bottom:6px"><div style="display:flex;justify-content:space-between;align-items:center"><strong>${esc(s.customer)}</strong><span class="badge ${st.cls}">${st.label}</span></div>
      <div style="font-size:12px;color:#475569;margin-top:2px">${id} - ${esc(s.produk)} <span style="color:#94a3b8">(garansi servis)</span><br>Selesai: ${new Date(s.tgl_selesai || s.waktu).toLocaleDateString(getDateLocale())} - <b>Garansi s/d: ${new Date(s.tgl_garansi_servis_sampai).toLocaleDateString(getDateLocale())}</b>${klaimInfo}<br>Telp: ${esc(s.telp || '-')}</div>
      <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap"><button class="btn-sm blue" onclick="cetakKartuGaransiServis('${id}')">Kartu</button><button class="btn-sm ok" onclick="generateDigitalWarranty('${id}', 'servis')">📸 E-Warranty</button>${s.telp ? `<button class="btn-sm warn" onclick="waServisSelesai('${id}')">WA</button>` : ''}</div></div>`;
  }).join('');

  const listProduk = db.jual.filter(j => tglExpiredJual(j) && (j.id.toLowerCase().includes(q) || (j.cust_nama || '').toLowerCase().includes(q) || (j.cust_hp || '').includes(q) || (j.items || []).some(i => i.nama.toLowerCase().includes(q))))
    .sort((a, b) => tglExpiredJual(b) - tglExpiredJual(a));
  const htmlProduk = listProduk.map(j => {
    const st = statusGaransiProduk(j), id = esc(j.id);
    const klaimTerpakai = db.servis.filter(s => s.is_klaim_produk && s.parent_jual_id === j.id).length;
    const sisaKuota = Math.max(0, MAX_KLAIM_PRODUK - klaimTerpakai);
    const namaBarang = (j.items || []).map(i => i.nama).join(', ') || '-';
    const btnKlaim = bisaKlaimGaransiProduk(j)
      ? `<button class="btn-sm warn" onclick="mulaiKlaimGaransiProduk('${id}')">${t3(`Klaim Garansi Produk (${sisaKuota}/${MAX_KLAIM_PRODUK})`, `Claim Product Warranty (${sisaKuota}/${MAX_KLAIM_PRODUK})`, `商品保修索赔 (${sisaKuota}/${MAX_KLAIM_PRODUK})`)}</button>`
      : (klaimTerpakai >= MAX_KLAIM_PRODUK ? `<span class="badge danger">${t3(`Kuota klaim habis (${klaimTerpakai}/${MAX_KLAIM_PRODUK})`, `Claim quota exhausted (${klaimTerpakai}/${MAX_KLAIM_PRODUK})`, `保修次数已用完 (${klaimTerpakai}/${MAX_KLAIM_PRODUK})`)}</span>` : '');
    return `<div class="bat-item ${st.cls}" style="margin-bottom:6px"><div style="display:flex;justify-content:space-between;align-items:center"><strong>${esc(j.cust_nama || '-')}</strong><span class="badge ${st.cls}">${st.label}</span></div>
      <div style="font-size:12px;color:#475569;margin-top:2px">${id} - ${esc(namaBarang)} <span style="color:#94a3b8">(garansi produk)</span><br>Tgl beli: ${new Date(j.waktu).toLocaleDateString(getDateLocale())} - <b>Garansi s/d: ${st.exp.toLocaleDateString(getDateLocale())}</b>${klaimTerpakai > 0 ? ` - ${klaimTerpakai}/${MAX_KLAIM_PRODUK} ${t3('klaim', 'claimed', '次索赔')}` : ''}<br>Telp: ${esc(j.cust_hp || '-')}</div>
      <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">${btnKlaim}</div></div>`;
  }).join('');

  el.innerHTML = (htmlServis + htmlProduk) || '<div class="empty">Tidak ditemukan</div>';
}

// === DIAGNOSA SISTEM (jalankan: auditSistem() di Console) ===
async function auditSistem() {
  const laporan = { fungsiHilang: [], htmlHilang: [], tabelError: [] };
  const fungsiWajib = ['login', 'logout', 'bukaMenu', 'flash', 'render', 'tarikSemuaData', 'catatLog', 'simpanProduk', 'hapusProduk', 'editProduk', 'prosesRestock', 'addCart', 'hapusCart', 'prosesBayar', 'renderCart', 'addPartServis', 'hapusPartServis', 'renderServisCart', 'addBateraiServis', 'hapusBateraiServis', 'renderBateraiServisCart', 'simpanSemuaServis', 'bayarSisaServis', 'ubahStatusServis', 'hapusServis', 'addBateraiCart', 'hapusBateraiCart', 'renderBateraiCart', 'simpanBaterai', 'pilihBaterai', 'tambahStokBaterai', 'hapusBaterai', 'simpanKasManual', 'simpanKasKecilKasir', 'tambahBank', 'simpanToko', 'simpanMDR', 'simpanGaransiServis', 'simpanAturanDiskon', 'renderAuditGlobal', 'simpanAuditGlobal', 'renderAuditLog', 'filterKas', 'filterServis', 'filterAudit', 'waAdminLaporan', 'formatNama', 'cekPoinPelanggan', 'hitungMDR', 'labelMetode', 'cetakKartuBaterai', 'lunasiHutang'];
  fungsiWajib.forEach(f => { try { if (typeof eval(f) !== 'function') laporan.fungsiHilang.push(f); } catch (e) { laporan.fungsiHilang.push(f); } });

  const htmlWajib = ['loginOverlay', 'loginUser', 'pinInput', 'homeUser', 'menuAdmin', 'selProduk', 'qty', 'cartList', 'cartTotal', 'metodeBayar', 'bayar', 'custNama', 'custHp', 'infoPoin', 'tukarPoin', 'tipeDiskon', 'nilaiDiskon', 'sNama', 'sProduk', 'sGaransi', 'sJasa', 'sParentId', 'selSparePart', 'cartServisList', 'cartServisTotal', 'selBateraiServis', 'cartBateraiServisList', 'cartBateraiServisTotal', 'sDpGroup', 'metodeDpGroup', 'listServis', 'cariGaransi', 'hasilCekGaransi', 'bNama', 'bProduk', 'bTipeSel', 'cartBateraiList', 'displayTotalBaterai', 'metodeBaterai', 'listStokBaterai', 'listBaterai', 'bCari', 'sbTipe', 'sbStok', 'pNama', 'pMerek', 'pHBeli', 'pHJual', 'pStok', 'listProduk', 'spNama', 'listSparePart', 'supNama', 'listSupplier', 'listHutang', 'kasTunai', 'kasNonTunai', 'kasTotal', 'listKas', 'listBank', 'kasNominal', 'kasKet', 'listPelanggan', 'cariPelanggan', 'lapOmzet', 'lapServis', 'lapBat', 'lapLabaKotor', 'lr_laba_bersih', 'lr_total_pendapatan', 'nr_total_aset', 'ak_arus_bersih', 'tkNama', 'tkTelp', 'setMdrCcBca', 'setMdrDcBca', 'listAuditLog', 'listAuditGlobal', 'listLaporanAuditRingkas', 'auditCatatanMassal', 'msg'];
  htmlWajib.forEach(id => { if (!$(id)) laporan.htmlHilang.push(id); });

  const tabelWajib = ['settings', 'produk', 'sparepart', 'stok_baterai', 'jual', 'jual_items', 'servis', 'servis_parts', 'servis_baterai', 'baterai', 'kas', 'pelanggan', 'bank', 'supplier', 'pembelian', 'audit_barang', 'audit_log'];
  for (const tabel of tabelWajib) {
    try {
      const { error } = await supabaseClient.from(tabel).select('id').limit(1);
      if (error) laporan.tabelError.push(`${tabel}: ${error.message}`);
    } catch (e) { laporan.tabelError.push(`${tabel}: Gagal akses`); }
  }
  console.log('=== HASIL AUDIT SISTEM ===');
  console.log('Fungsi hilang:', laporan.fungsiHilang.length ? laporan.fungsiHilang : 'aman');
  console.log('Elemen HTML hilang:', laporan.htmlHilang.length ? laporan.htmlHilang : 'aman');
  console.log('Tabel error:', laporan.tabelError.length ? laporan.tabelError : 'aman');
  alert(t3(`=== AUDIT SISTEM ===\n\nFungsi hilang: ${laporan.fungsiHilang.length}\nElemen HTML hilang: ${laporan.htmlHilang.length}\nTabel error: ${laporan.tabelError.length}\n\nBuka Console (F12) untuk detail.`, `=== SYSTEM AUDIT ===\n\nMissing functions: ${laporan.fungsiHilang.length}\nMissing HTML elements: ${laporan.htmlHilang.length}\nTable errors: ${laporan.tabelError.length}\n\nOpen Console (F12) for details.`, `=== 系统审计 ===\n\n缺失函数：${laporan.fungsiHilang.length}\n缺失 HTML 元素：${laporan.htmlHilang.length}\n错误数据表：${laporan.tabelError.length}\n\n请打开控制台 (F12) 查看详情。`));
}


// === HITUNG STOK (Opsi B: kasir menghitung BUTA, admin cross-check) ===
// Dibuat lewat JS saat login, tidak tergantung elemen HTML yang mungkin belum
// ada di index.html -- supaya fitur ini langsung aktif tanpa perlu ubah HTML.
let dataHitungStok = []; // [{tipe, id, nama}] hanya nama, TANPA angka stok sistem

function pasangUIHitungStok() {
  if ($('btnHitungStok')) return; // sudah terpasang, jangan dobel

  const btn = document.createElement('button');
  btn.id = 'btnHitungStok';
  btn.innerText = '📋 Hitung Stok';
  btn.style.cssText = 'position:fixed;right:16px;bottom:20px;z-index:900;min-width:145px;padding:10px 16px;border-radius:999px;background:#0284c7;color:#fff;border:none;font-weight:700;font-size:13px;text-align:center;box-sizing:border-box;box-shadow:0 4px 10px rgba(0,0,0,.25);display:none;';
  btn.onclick = bukaHitungStok;
  document.body.appendChild(btn);

  // Semua warna ditulis eksplisit (bukan mewarisi tema gelap aplikasi),
  // supaya teks selalu terbaca di kartu putih ini.
  const ov = document.createElement('div');
  ov.id = 'overlayHitungStok';
  ov.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(15,23,42,.65);z-index:9100;';
  ov.innerHTML = `
    <div style="background:#ffffff;color:#0f172a;max-width:480px;width:calc(100% - 24px);margin:5vh auto;border-radius:12px;max-height:90vh;display:flex;flex-direction:column;overflow:hidden;box-sizing:border-box;">
      <div style="padding:14px 16px;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;">
        <b style="color:#0f172a;font-size:16px;">📋 ${t3('Hitung Stok Fisik', 'Physical Stock Count', '实物库存盘点')}</b>
        <button onclick="tutupHitungStok()" style="border:none;background:#f1f5f9;color:#0f172a;font-size:16px;cursor:pointer;width:32px;height:32px;border-radius:8px;">✕</button>
      </div>
      <div style="padding:10px 16px;font-size:12px;color:#475569;">
        ${t3('Hitung barang di rak lalu isi jumlahnya di sini. <b style="color:#0f172a">Hasil ini hanya draft</b> untuk dicocokkan Admin/Pemilik &mdash; jumlahnya tidak langsung mengubah stok.',
             'Count items on shelves and enter quantities here. <b style="color:#0f172a">This is a draft only</b> for Admin/Owner review &mdash; it does not immediately change stock.',
             '盘点货架商品并在此填写数量。<b style="color:#0f172a">此结果仅为草稿</b>，供管理员/店主核对 &mdash; 不会立即更改库存。')}
      </div>
      <div style="padding:0 16px 10px;">
        <input id="cariHitungStok" placeholder="${t3('Cari nama barang...', 'Search item name...', '搜索商品名称...')}" oninput="renderHitungStokInput()"
          style="width:100%;box-sizing:border-box;padding:10px;border:1px solid #cbd5e1;border-radius:8px;background:#ffffff;color:#0f172a;font-size:14px;">
      </div>
      <div id="listHitungStokInput" style="flex:1;overflow-y:auto;padding:0 16px;"></div>
      <div style="padding:12px 16px;border-top:1px solid #e2e8f0;">
        <button onclick="kirimHitungStok()" style="width:100%;padding:12px;background:#16a34a;color:#ffffff;border:none;border-radius:8px;font-weight:700;font-size:15px;">${t3('Kirim Hasil Hitung', 'Submit Stock Count', '提交盘点结果')}</button>
      </div>
    </div>`;
  document.body.appendChild(ov);
}

// Tombol mengambang hanya tampil di Menu Utama supaya tidak menutupi
// tombol lain (mis. "Simpan Servis" di bagian bawah layar).
function aturTombolHitungStok(tabId) {
  const btn = $('btnHitungStok'); if (!btn) return;
  const aktif = tabId !== undefined ? tabId === 'home' : !!$('home')?.classList.contains('active');
  btn.style.display = (aktif && ['kasir', 'admin'].includes(getRole())) ? 'block' : 'none';
}

function bukaHitungStok() {
  dataHitungStok = [
    ...db.produk.map(p => ({ tipe: 'produk', id: p.id, nama: p.nama })),
    ...db.sparePart.map(s => ({ tipe: 'sparepart', id: s.id, nama: s.nama })),
    ...db.stokBaterai.map(b => ({ tipe: 'stok_baterai', id: b.id, nama: b.tipe }))
  ];
  $('cariHitungStok').value = '';
  renderHitungStokInput();
  $('overlayHitungStok').style.display = 'block';
  if ($('btnHitungStok')) $('btnHitungStok').style.display = 'none';
}
function tutupHitungStok() { $('overlayHitungStok').style.display = 'none'; aturTombolHitungStok(); }

function renderHitungStokInput() {
  const q = txt('cariHitungStok').toLowerCase();
  const list = dataHitungStok.filter(x => !q || x.nama.toLowerCase().includes(q));
  const label = t => t === 'produk' ? ['JAM', '#dbeafe', '#1e40af'] : (t === 'sparepart' ? ['PART', '#fef3c7', '#92400e'] : ['BAT', '#dcfce7', '#166534']);
  $('listHitungStokInput').innerHTML = list.length ? list.map(x => {
    const [teks, bg, fg] = label(x.tipe);
    return `
    <div style="display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid #f1f5f9;">
      <span style="font-size:10px;font-weight:700;padding:2px 6px;border-radius:6px;background:${bg};color:${fg};">${teks}</span>
      <div style="flex:1;font-size:13px;color:#0f172a;">${esc(x.nama)}</div>
      <input type="number" min="0" placeholder="-" data-tipe="${x.tipe}" data-id="${esc(x.id)}"
        style="width:70px;padding:6px;text-align:center;border:1px solid #cbd5e1;border-radius:6px;background:#ffffff;color:#0f172a;font-size:14px;">
    </div>`;
  }).join('') : '<div style="padding:16px;color:#64748b;text-align:center;">Tidak ditemukan</div>';
}

async function kirimHitungStok() {
  const entries = Array.from(document.querySelectorAll('#listHitungStokInput input'))
    .filter(el => el.value !== '')
    .map(el => ({ tipe: el.dataset.tipe, item_id: el.dataset.id, stok_fisik: Math.max(0, Math.floor(+el.value)) }));
  if (!entries.length) return flash('Isi dulu minimal 1 jumlah barang', 'err');
  try {
    const { error } = await supabaseClient.rpc('submit_audit_draft_batch', { p_entries: entries });
    if (error) throw error;
    flash(`Hasil hitung ${entries.length} barang terkirim ke Pemilik`);
    tutupHitungStok();
  } catch (e) { flash('Gagal mengirim: ' + e.message, 'err'); }
}


// === PEMBELIAN DARI SUPPLIER & HUTANG USAHA ===
// Form dibuat lewat JS (tidak perlu ubah index.html). Satu faktur bisa berisi banyak barang.
let barisPembelian = [];   // [{ tipe, item_id, qty, harga }]

function pasangUIPembelian() {
  if ($('btnCatatPembelian') || !$('listHutang')) return;
  const kartuHutang = $('listHutang').parentElement;
  const wrap = document.createElement('div');
  wrap.className = 'card';
  wrap.innerHTML = `<button id="btnCatatPembelian" class="btn" onclick="bukaFormPembelian()">🧾 ${t3('Catat Pembelian dari Supplier', 'Record Supplier Purchase', '记录供应商采购')}</button>`;
  kartuHutang.parentElement.insertBefore(wrap, kartuHutang);

  const ov = document.createElement('div');
  ov.id = 'overlayPembelian';
  ov.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(15,23,42,.65);z-index:9100;overflow-y:auto;';
  const gaya = 'width:100%;box-sizing:border-box;padding:9px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;color:#0f172a;font-size:14px;margin-bottom:8px;';
  ov.innerHTML = `
    <div style="background:#fff;color:#0f172a;max-width:520px;width:calc(100% - 24px);margin:3vh auto;border-radius:12px;box-sizing:border-box;padding:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <b style="font-size:16px">🧾 ${t3('Catat Pembelian dari Supplier', 'Record Supplier Purchase', '记录供应商采购')}</b>
        <button onclick="tutupFormPembelian()" style="border:none;background:#f1f5f9;color:#0f172a;width:32px;height:32px;border-radius:8px;font-size:16px;">✕</button>
      </div>
      <label style="font-size:12px;color:#475569">${t3('Supplier *', 'Supplier *', '供应商 *')}</label>
      <select id="pbSupplier" style="${gaya}"></select>
      <label style="font-size:12px;color:#475569">${t3('No. Faktur / Nota Supplier', 'Supplier Invoice / Receipt No.', '供应商发票/单据号')}</label>
      <input id="pbFaktur" placeholder="${t3('Opsional', 'Optional', '选填')}" style="${gaya}">
      <label style="font-size:12px;color:#475569">${t3('Pembayaran *', 'Payment *', '付款状态 *')}</label>
      <select id="pbStatus" onchange="aturFormPembelian()" style="${gaya}">
        <option value="lunas">${t3('Lunas (bayar sekarang)', 'Paid (pay now)', '已付清（立即付款）')}</option>
        <option value="hutang">${t3('Hutang (bayar nanti)', 'Credit / Debt (pay later)', '赊账（稍后付款）')}</option>
      </select>
      <div id="pbWrapLunas">
        <label style="font-size:12px;color:#475569">${t3('Metode bayar', 'Payment Method', '支付方式')}</label>
        <select id="pbMetode" onchange="aturFormPembelian()" style="${gaya}">
          <option value="tunai">${t3('Tunai', 'Cash', '现金')}</option><option value="transfer">${t3('Transfer', 'Transfer', '转账')}</option><option value="qris">QRIS</option>
        </select>
        <div id="pbWrapBank"><label style="font-size:12px;color:#475569">${t3('Dari rekening', 'From Account', '付款账户')}</label><select id="pbBank" style="${gaya}"></select></div>
      </div>
      <div id="pbWrapHutang" style="display:none">
        <label style="font-size:12px;color:#475569">${t3('Jatuh tempo pembayaran', 'Payment Due Date', '付款到期日')}</label>
        <input id="pbTempo" type="date" style="${gaya}">
      </div>
      <b style="font-size:13px">${t3('Barang yang dibeli', 'Purchased Items', '采购商品')}</b>
      <div id="pbBaris" style="margin:6px 0"></div>
      <button onclick="tambahBarisPembelian()" style="padding:8px 12px;border:1px dashed #94a3b8;background:#f8fafc;color:#0f172a;border-radius:8px;margin-bottom:10px;">${t3('+ Tambah Barang', '+ Add Item', '+ 添加商品')}</button>
      <div style="font-size:15px;font-weight:700;margin-bottom:10px;">${t3('Total', 'Total', '总计')}: <span id="pbTotal">Rp 0</span></div>
      <button id="btnKirimPembelian" onclick="kirimPembelian()" style="width:100%;padding:12px;background:#16a34a;color:#fff;border:none;border-radius:8px;font-weight:700;font-size:15px;">${t3('Simpan Pembelian', 'Save Purchase', '保存采购单')}</button>
      <div style="font-size:11px;color:#64748b;margin-top:8px;">${t3('Barang yang belum terdaftar harus dibuat dulu di menu Produk / Sparepart / Baterai (stok 0). Stok &amp; harga modal rata-rata diperbarui otomatis.', 'Unregistered items must be created first in Products / Spare Parts / Batteries (stock 0). Stock &amp; average cost update automatically.', '未登记商品请先在商品/配件/电池菜单中创建（库存为 0）。库存和平均成本将自动更新。')}</div>
    </div>`;
  document.body.appendChild(ov);
}

const OPSI_TIPE_BELI = [['produk', 'Jam'], ['sparepart', 'Sparepart'], ['stok_baterai', 'Baterai']];
function daftarBarangUntukBeli(tipe) {
  if (tipe === 'produk') return db.produk.map(x => ({ id: x.id, nama: x.nama }));
  if (tipe === 'sparepart') return db.sparePart.map(x => ({ id: x.id, nama: x.nama }));
  return db.stokBaterai.map(x => ({ id: x.id, nama: x.tipe }));
}

function bukaFormPembelian() {
  if (!isAdmin()) return flash('Akses ditolak.', 'err');
  if (!db.supplier.length) return flash('Tambahkan supplier dulu di bagian atas halaman ini', 'err');
  $('pbSupplier').innerHTML = db.supplier.map(s => `<option value="${esc(s.id)}">${esc(s.nama)}</option>`).join('');
  $('pbBank').innerHTML = (db.bank || []).map(b => `<option value="${esc(b.id)}">${esc(b.nama)}${b.no ? ' (' + esc(b.no) + ')' : ''}</option>`).join('');
  $('pbFaktur').value = ''; $('pbStatus').value = 'lunas'; $('pbMetode').value = 'tunai'; $('pbTempo').value = '';
  barisPembelian = [{ tipe: 'produk', item_id: '', qty: 1, harga: 0 }];
  aturFormPembelian(); renderBarisPembelian();
  $('overlayPembelian').style.display = 'block';
}
function tutupFormPembelian() { $('overlayPembelian').style.display = 'none'; }

function aturFormPembelian() {
  const lunas = $('pbStatus').value === 'lunas';
  $('pbWrapLunas').style.display = lunas ? 'block' : 'none';
  $('pbWrapHutang').style.display = lunas ? 'none' : 'block';
  $('pbWrapBank').style.display = (lunas && $('pbMetode').value !== 'tunai') ? 'block' : 'none';
}

function tambahBarisPembelian() { barisPembelian.push({ tipe: 'produk', item_id: '', qty: 1, harga: 0 }); renderBarisPembelian(); }
function hapusBarisPembelian(i) { barisPembelian.splice(i, 1); if (!barisPembelian.length) tambahBarisPembelian(); else renderBarisPembelian(); }

function getMasterBarang(tipe, id) {
  if (!id) return null;
  if (tipe === 'produk') return db.produk.find(x => String(x.id) === String(id)) || null;
  if (tipe === 'sparepart') return db.sparePart.find(x => String(x.id) === String(id)) || null;
  return db.stokBaterai.find(x => String(x.id) === String(id)) || null;
}

function teksMargin(beli, jual) {
  if (!jual) return '<span style="color:#64748b;">Harga jual belum diisi</span>';
  const untung = jual - beli;
  const persen = Math.round((untung / jual) * 100);
  const warna = untung < 0 ? '#dc2626' : (persen < 20 ? '#d97706' : '#16a34a');
  return `<span style="color:${warna};font-weight:600;">Margin: ${rp(untung)} (${persen}%)</span>`;
}

function ubahBarisPembelian(i, kolom, nilai) {
  const b = barisPembelian[i]; if (!b) return;
  if (kolom === 'tipe') {
    b.tipe = nilai; b.item_id = ''; b.harga = 0; b.harga_jual = 0; b.harga_jual_awal = 0;
    renderBarisPembelian(); return;
  }
  if (kolom === 'item_id') {
    b.item_id = nilai;
    const m = getMasterBarang(b.tipe, nilai);
    b.harga = m ? (m.harga_beli || 0) : 0;
    b.harga_jual = m ? (m.harga_jual || 0) : 0;
    b.harga_jual_awal = b.harga_jual;
    renderBarisPembelian(); return;
  }
  b[kolom] = Math.max(0, +nilai || 0);
  const elM = $(`pbMargin_${i}`);
  if (elM && b.item_id) elM.innerHTML = teksMargin(b.harga || 0, b.harga_jual || 0);
  hitungTotalPembelian();
}

function hitungTotalPembelian() {
  const total = barisPembelian.reduce((s, b) => s + (b.qty || 0) * (b.harga || 0), 0);
  if ($('pbTotal')) $('pbTotal').textContent = rp(total);
  return total;
}

function renderBarisPembelian() {
  const gaya = 'padding:7px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#0f172a;font-size:13px;box-sizing:border-box;';
  $('pbBaris').innerHTML = barisPembelian.map((b, i) => `
    <div style="border:1px solid #e2e8f0;border-radius:8px;padding:8px;margin-bottom:6px;">
      <div style="display:flex;gap:6px;margin-bottom:6px;">
        <select onchange="ubahBarisPembelian(${i},'tipe',this.value)" style="${gaya}width:32%;">
          ${OPSI_TIPE_BELI.map(([v, l]) => `<option value="${v}" ${b.tipe === v ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
        <select onchange="ubahBarisPembelian(${i},'item_id',this.value)" style="${gaya}flex:1;min-width:0;">
          <option value="">-- pilih barang --</option>
          ${daftarBarangUntukBeli(b.tipe).map(x => `<option value="${esc(x.id)}" ${b.item_id === x.id ? 'selected' : ''}>${esc(x.nama)}</option>`).join('')}
        </select>
        <button onclick="hapusBarisPembelian(${i})" style="border:none;background:#fee2e2;color:#b91c1c;border-radius:6px;width:32px;">✕</button>
      </div>
      <div style="display:flex;gap:6px;align-items:center;">
        <input type="number" min="1" value="${b.qty}" oninput="ubahBarisPembelian(${i},'qty',this.value)" placeholder="Qty" style="${gaya}width:20%;">
        <input type="number" min="0" value="${b.harga || ''}" oninput="ubahBarisPembelian(${i},'harga',this.value)" placeholder="Modal / unit" style="${gaya}flex:1;">
        <input type="number" min="0" value="${b.harga_jual || ''}" oninput="ubahBarisPembelian(${i},'harga_jual',this.value)" placeholder="Harga jual" style="${gaya}flex:1;">
      </div>
      ${b.item_id ? `<div id="pbMargin_${i}" style="font-size:11px;margin-top:4px;">${teksMargin(b.harga || 0, b.harga_jual || 0)}</div>` : ''}
    </div>`).join('');
  hitungTotalPembelian();
}

let sedangSimpanPembelian = false;
async function kirimPembelian() {
  if (sedangSimpanPembelian) return;
  if (!isAdmin()) return flash('Akses ditolak.', 'err');
  const items = barisPembelian.filter(b => b.item_id);
  if (!items.length) return flash('Pilih minimal 1 barang', 'err');
  if (items.some(b => !(b.qty >= 1))) return flash('Qty harus minimal 1', 'err');
  const status = $('pbStatus').value, metode = $('pbMetode').value;
  const bankId = (status === 'lunas' && metode !== 'tunai') ? ($('pbBank').value || null) : null;

  sedangSimpanPembelian = true;
  const btn = $('btnKirimPembelian'); if (btn) { btn.disabled = true; btn.textContent = 'Menyimpan...'; }
  try {
    const { data, error } = await supabaseClient.rpc('proses_pembelian_supplier', {
      p_supplier_id: $('pbSupplier').value, p_no_faktur: txt('pbFaktur') || null,
      p_items: items.map(b => ({ tipe: b.tipe, item_id: b.item_id, qty: b.qty, harga: b.harga })),
      p_status: status, p_metode: status === 'lunas' ? metode : 'tunai', p_bank_id: bankId,
      p_jatuh_tempo: status === 'hutang' ? ($('pbTempo').value || null) : null
    });
    if (error) throw error;
    for (const b of items) {
    if (b.harga_jual > 0 && b.harga_jual !== b.harga_jual_awal) {
    const tabel = b.tipe === 'produk' ? 'produk' : (b.tipe === 'sparepart' ? 'sparepart' : 'stok_baterai');
    await dbOk(supabaseClient.from(tabel).update({ harga_jual: b.harga_jual }).eq('id', b.item_id));
    }
    }

    flash(`Pembelian ${rp(data.total)} dari ${data.supplier} tersimpan (${status === 'hutang' ? 'masuk hutang usaha' : 'lunas'})`);
    tutupFormPembelian();
    tarikSemuaData();
  } catch (e) { flash('Gagal menyimpan pembelian: ' + e.message, 'err'); }
  finally { sedangSimpanPembelian = false; if (btn) { btn.disabled = false; btn.textContent = 'Simpan Pembelian'; } }
}


// === PENGELUARAN BULANAN (sewa, listrik, gaji, dll.) ===
function pasangUIBebanBulanan() {
  if ($('kartuBebanBulanan') || !$('listKas')) return;
  const kartuKas = $('listKas').parentElement;
  const kartu = document.createElement('div');
  kartu.className = 'card';
  kartu.id = 'kartuBebanBulanan';
  kartu.innerHTML = `
    <h3>${t3('Pengeluaran Bulanan (Sewa, Listrik, Gaji, dll.)', 'Monthly Expenses (Rent, Electricity, Salary, etc.)', '每月固定支出（房租、电费、工资等）')}</h3>
    <div id="ringkasBebanTetap" style="margin-bottom:8px;font-size:13px;"></div>
    <div id="listBebanTetap"></div>
    <div id="formBebanTetap" style="display:none;margin-top:10px;border-top:1px dashed #475569;padding-top:10px;">
      <label>${t3('Tambah Beban Tetap (khusus Pemilik)', 'Add Fixed Expense (Owner Only)', '添加固定支出（仅店主）')}</label>
      <input id="bbNama" placeholder="${t3('Nama beban, contoh: Sewa Toko', 'Expense name, e.g. Store Rent', '费用名称，例如：店租')}">
      <input id="bbNominal" type="number" min="0" placeholder="${t3('Nominal per bulan (Rp)', 'Monthly amount (Rp)', '每月金额（Rp）')}">
      <input id="bbTgl" type="number" min="1" max="31" placeholder="${t3('Tanggal jatuh tempo tiap bulan (1-31)', 'Monthly due date (1-31)', '每月到期日（1-31）')}">
      <button class="btn" onclick="tambahBebanTetap()">${t3('+ Tambah Beban', '+ Add Expense', '+ 添加支出')}</button>
    </div>`;
  kartuKas.parentElement.insertBefore(kartu, kartuKas);
}

const periodeSekarang = () => tglLokal().slice(0, 7);
function tglJatuhTempoBulanIni(b) {
  const [th, bl] = periodeSekarang().split('-').map(Number);
  const hariTerakhir = new Date(th, bl, 0).getDate();
  return new Date(th, bl - 1, Math.min(b.tgl_jatuh_tempo || 1, hariTerakhir));
}

function renderBebanTetap() {
  if (!$('listBebanTetap')) return;
  const per = periodeSekarang();
  const daftar = (db.bebanTetap || []).filter(b => b.aktif);
  const kasBayar = ref => db.kas.find(k => k.sumber === 'beban_bulanan' && k.ref_id === ref);
  const hariIni = new Date(); hariIni.setHours(0, 0, 0, 0);
  let totalRencana = 0, totalSudah = 0;

  $('formBebanTetap').style.display = isPemilik() ? 'block' : 'none';
  $('listBebanTetap').innerHTML = daftar.length ? daftar.map(b => {
    const bayar = kasBayar(`${b.id}@${per}`);
    const tempo = tglJatuhTempoBulanIni(b);
    const selisih = Math.round((tempo - hariIni) / 86400000);
    let status;
    totalRencana += b.nominal;
    if (bayar) { totalSudah += bayar.nominal; status = `<span style="color:#15803d;font-weight:700">✅ ${t3('Sudah dibayar', 'Paid', '已支付')} (${rp(bayar.nominal)} · ${new Date(bayar.waktu).toLocaleDateString(getDateLocale())})</span>`; }
    else if (selisih < 0) status = `<span style="color:#b91c1c;font-weight:700">⚠️ ${t3(`TERLAMBAT ${Math.abs(selisih)} hari (tgl ${b.tgl_jatuh_tempo})`, `OVERDUE ${Math.abs(selisih)} day(s) (day ${b.tgl_jatuh_tempo})`, `已逾期 ${Math.abs(selisih)} 天（每月 ${b.tgl_jatuh_tempo} 日）`)}</span>`;
    else if (selisih <= 3) status = `<span style="color:#b45309;font-weight:700">⏳ ${selisih === 0 ? t3('Jatuh tempo HARI INI', 'Due TODAY', '今日到期') : t3(`Jatuh tempo ${selisih} hari lagi`, `Due in ${selisih} day(s)`, `${selisih} 天后到期`)} (${t3('tgl', 'day', '日期')} ${b.tgl_jatuh_tempo})</span>`;
    else status = `<span style="color:#64748b">${t3(`Belum dibayar · Jatuh tempo tgl ${b.tgl_jatuh_tempo}`, `Unpaid · Due day ${b.tgl_jatuh_tempo}`, `未支付 · 每月 ${b.tgl_jatuh_tempo} 日到期`)}</span>`;
    const id = esc(b.id);
    return `<div class="item-card ${!bayar && selisih < 0 ? 'low-stock' : ''}">
      <div class="ic-head" style="margin-bottom:6px;">
        <div>
          <div class="ic-title">${esc(b.nama)}</div>
          <div style="font-size:12px;margin-top:2px;">${status}</div>
        </div>
        <div style="font-size:16px;font-weight:900;color:#0f1f3d;white-space:nowrap;">${rp(b.nominal)}</div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
        ${bayar ? '' : `<button class="btn-sm ok" onclick="bayarBebanTetap('${id}')">💵 ${t3('Bayar', 'Pay', '支付')}</button>`}
        ${isPemilik() ? `<button class="btn-sm blue" onclick="ubahBebanTetap('${id}')">✏️ ${t3('Ubah', 'Edit', '修改')}</button>${isModeHapusAktif() ? `<button class="btn-sm danger" onclick="hapusBebanTetap('${id}')">🗑️ ${t3('Hapus', 'Delete', '删除')}</button>` : ''}` : ''}
      </div>
    </div>`;
  }).join('') : `<div class="empty">${t3('Belum ada beban tetap. Pemilik bisa menambahkannya di bawah.', 'No fixed expenses yet. Owner can add them below.', '暂无固定支出。店主可在下方添加。')}</div>`;
  $('ringkasBebanTetap').innerHTML = daftar.length
    ? `${t3('Rencana bulan ini', 'Planned this month', '本月计划')}: <b>${rp(totalRencana)}</b> &nbsp;|&nbsp; ${t3('Sudah dibayar', 'Paid', '已支付')}: <b style="color:#16a34a">${rp(totalSudah)}</b> &nbsp;|&nbsp; ${t3('Sisa', 'Remaining', '剩余')}: <b style="color:#dc2626">${rp(Math.max(0, totalRencana - totalSudah))}</b>` : '';
}

async function tambahBebanTetap() {
  if (!isPemilik()) return flash('Hanya Pemilik yang bisa mengatur daftar beban', 'err');
  const nama = txt('bbNama'), nominal = num('bbNominal'), tgl = Math.floor(num('bbTgl')) || 1;
  if (!nama) return flash('Nama beban wajib diisi', 'err');
  if (nominal <= 0) return flash('Nominal harus lebih dari 0', 'err');
  if (tgl < 1 || tgl > 31) return flash('Tanggal jatuh tempo harus 1-31', 'err');
  try {
    await dbOk(supabaseClient.from('beban_tetap').insert([{ id: genId('BBN'), nama, nominal, tgl_jatuh_tempo: tgl, aktif: true }]));
    await catatLog('BEBAN_TETAP', `Menambah beban tetap: ${nama} ${rp(nominal)} tgl ${tgl}`);
    ['bbNama', 'bbNominal', 'bbTgl'].forEach(x => { $(x).value = ''; });
    flash('Beban tetap ditambahkan');
    tarikSemuaData();
  } catch (e) { flash('Gagal: ' + e.message, 'err'); }
}

async function ubahBebanTetap(id) {
  if (!isPemilik()) return flash('Hanya Pemilik yang bisa mengubah beban', 'err');
  const b = (db.bebanTetap || []).find(x => x.id === id); if (!b) return;
  const nama = prompt(t3('Nama beban:', 'Expense Name:', '费用名称：'), b.nama); if (nama === null) return;
  const nominal = prompt(t3('Nominal per bulan (Rp):', 'Monthly Amount (Rp):', '每月金额（Rp）：'), b.nominal); if (nominal === null) return;
  const tgl = prompt(t3('Tanggal jatuh tempo (1-31):', 'Due Date (1-31):', '到期日（1-31）：'), b.tgl_jatuh_tempo); if (tgl === null) return;
  if (!(+nominal > 0) || !(+tgl >= 1 && +tgl <= 31)) return flash('Nominal / tanggal tidak valid', 'err');
  try {
    await dbOk(supabaseClient.from('beban_tetap').update({ nama: nama.trim() || b.nama, nominal: +nominal, tgl_jatuh_tempo: Math.floor(+tgl) }).eq('id', id));
    await catatLog('BEBAN_TETAP', `Mengubah beban tetap: ${b.nama} -> ${nama} ${rp(+nominal)}`);
    flash('Beban diperbarui'); tarikSemuaData();
  } catch (e) { flash('Gagal: ' + e.message, 'err'); }
}

async function hapusBebanTetap(id) {
  if (!isModeHapusAktif()) return flash(pesanModeHapusTerkunci(), 'err');
  if (!isPemilik()) return flash('Hanya Pemilik yang bisa menghapus beban', 'err');
  const b = (db.bebanTetap || []).find(x => x.id === id); if (!b) return;
  if (!confirm(t3(`Hapus beban "${b.nama}" dari daftar?\n\nRiwayat pembayaran yang sudah tercatat di kas TIDAK ikut terhapus.`, `Delete expense "${b.nama}" from the list?\n\nPayment history already recorded in cash will NOT be deleted.`, `从列表中删除费用“${b.nama}”吗？\n\n已记入现金的付款记录不会被删除。`))) return;
  try {
    await dbOk(supabaseClient.from('beban_tetap').delete().eq('id', id));
    await catatLog('BEBAN_TETAP', `Menghapus beban tetap: ${b.nama}`);
    flash('Beban dihapus dari daftar'); tarikSemuaData();
  } catch (e) { flash('Gagal: ' + e.message, 'err'); }
}

async function bayarBebanTetap(id) {
  if (!isAdmin()) return flash('Akses ditolak.', 'err');
  const b = (db.bebanTetap || []).find(x => x.id === id); if (!b) return;
  const res = await pilihPembayaranModal({
    judul: t3(
  `Bayar ${b.nama} (${periodeSekarang()})`,
  `Pay ${b.nama} (${periodeSekarang()})`,
  `支付 ${b.nama} (${periodeSekarang()})`
),
defaultNominal: b.nominal,
labelNominal: t3(
  'Nominal Dibayar (Rp) — ubah bila tagihan berbeda',
  'Amount Paid (Rp) — edit if bill differs',
  '支付金额 (Rp) — 如账单有变动请修改'
)
  });
  if (!res) return;
  try {
    const { error } = await supabaseClient.rpc('bayar_beban_bulanan', { p_beban_id: id, p_metode: res.metode, p_bank_id: res.bankId, p_nominal: res.nominal, p_periode: periodeSekarang() });
    if (error) throw error;
    flash(`${b.nama} bulan ini dibayar ${rp(res.nominal)}`);
    tarikSemuaData();
  } catch (e) { flash('Gagal: ' + e.message, 'err'); tarikSemuaData(); }
}

// Baris khusus di Laba Rugi (HTML lama belum punya baris ini, jadi disisipkan lewat JS)
function pastikanBarisBebanBulanan() {
  const lblText = t3('Pengeluaran Bulanan (Sewa, Listrik, Gaji)', 'Monthly Expenses (Rent, Utilities, Payroll)', '月度固定费用（房租、水电、工资）');
  const existing = $('lr_beban_bulanan');
  if (existing) {
    const lblEl = $('lr_beban_bulanan_lbl') || (existing.closest('tr')?.cells?.[0]);
    if (lblEl) {
      lblEl.removeAttribute('data-i18n-orig');
      lblEl.dataset.i18nSkip = '1';
      lblEl.textContent = lblText;
    }
    return;
  }
  const asal = $('lr_beban_lain'); const tr = asal && asal.closest && asal.closest('tr');
  if (!tr) return;
  const klon = tr.cloneNode(true);
  klon.cells[0].removeAttribute('data-i18n-orig');
  klon.cells[0].dataset.i18nSkip = '1';
  klon.cells[0].id = 'lr_beban_bulanan_lbl';
  klon.cells[0].textContent = lblText;
  klon.cells[1].removeAttribute('data-i18n-orig');
  klon.cells[1].removeAttribute('data-lt-id');
  klon.cells[1].classList.remove('lt-clickable');
  klon.cells[1].id = 'lr_beban_bulanan';
  tr.parentElement.insertBefore(klon, tr);
}


// === LOGO TOKO DI NOTA ===
// Hanya data-URL gambar (png/jpeg/webp) yang boleh dicetak; apa pun selain itu diabaikan
// (mencegah isi settings yang dimanipulasi disisipkan ke halaman cetak).
const LOGO_VALID = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
function headerLogo(toko) {
  const src = toko && toko.logo_base64;
  return (src && LOGO_VALID.test(src))
    ? `<img src="${src}" alt="logo" style="display:block;margin:0 auto 4px;max-width:44mm;max-height:18mm;object-fit:contain;">`
    : '';
}

function resizeLogo(file, maks = 240) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file'));
    reader.onload = e => {
      const img = new Image();
      img.onerror = () => reject(new Error('File bukan gambar yang valid'));
      img.onload = () => {
        let w = img.width, h = img.height;
        const skala = Math.min(1, maks / Math.max(w, h));
        w = Math.round(w * skala); h = Math.round(h * skala);
        const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h); // latar putih (struk thermal hitam-putih)
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

function pasangUILogoSetting() {
  if ($('kartuLogoToko') || !$('tkNama')) return;
  const kartuIdentitas = $('tkNama').closest ? $('tkNama').closest('.card') : null;
  if (!kartuIdentitas) return;
  const kartu = document.createElement('div');
  kartu.className = 'card'; kartu.id = 'kartuLogoToko';
  kartu.innerHTML = `
    <h3>Logo Toko di Nota</h3>
    <div id="previewLogoToko" style="margin-bottom:8px;"></div>
    <input type="file" id="fileLogoToko" accept="image/png,image/jpeg,image/webp">
    <div style="display:flex;gap:8px;margin-top:8px;">
      <button class="btn" onclick="simpanLogoToko()">Simpan Logo</button>
      <button class="btn-sm danger" onclick="hapusLogoToko()">Hapus Logo</button>
    </div>
        <div style="font-size:11px;color:#94a3b8;margin-top:6px;">Disarankan logo berlatar transparan (PNG) atau putih agar tampil rapi di Nota Digital & PDF.</div>`;
  kartuIdentitas.parentElement.insertBefore(kartu, kartuIdentitas);
}
function renderPreviewLogo() {
  const el = $('previewLogoToko'); if (!el) return;
  const logo = headerLogo(getToko());
  el.innerHTML = logo ? `<div style="background:#fff;padding:8px;border-radius:8px;display:inline-block;">${logo}</div>` : '<span style="color:#94a3b8">Belum ada logo</span>';
}

async function simpanLogoData(dataUrl) {
  if (!isPemilik()) return flash('Hanya Pemilik yang bisa mengubah logo', 'err');
  if (dataUrl !== null && !LOGO_VALID.test(dataUrl)) return flash('File logo tidak valid (harus PNG/JPEG/WEBP)', 'err');
  if (dataUrl && dataUrl.length > 400000) return flash('Logo terlalu besar, gunakan gambar yang lebih sederhana', 'err');
  try {
    const rowLogo = { id: 'toko', logo_base64: dataUrl };
    if (currentTenant.toko_id) rowLogo.toko_id = currentTenant.toko_id;
    await dbOk(supabaseClient.from('settings').upsert(rowLogo, { onConflict: 'toko_id,id' }));
    await catatLog('SETTING', dataUrl ? 'Mengubah logo toko' : 'Menghapus logo toko');
    flash(dataUrl ? 'Logo disimpan, akan tampil di nota' : 'Logo dihapus');
    await tarikSemuaData();
  } catch (e) { flash('Gagal menyimpan logo: ' + e.message, 'err'); }
}
async function simpanLogoToko() {
  const f = $('fileLogoToko')?.files?.[0];
  if (!f) return flash('Pilih file logo dulu', 'err');
  try { await simpanLogoData(await resizeLogo(f)); if ($('fileLogoToko')) $('fileLogoToko').value = ''; }
  catch (e) { flash(e.message, 'err'); }
}
function hapusLogoToko() { if (confirm(t3('Hapus logo dari semua nota?', 'Remove logo from all receipts?', '从所有单据中删除标志吗？'))) simpanLogoData(null); }

// === INISIALISASI ===
async function inisialisasi() {
  $('pinInput')?.addEventListener('keypress', e => { if (e.key === 'Enter') login(); });
  if ($('loadingAI')) $('loadingAI').style.display = 'none';
    const CLOUDINARY_CLOUD_NAME = 'sz9gm896';
  const CLOUDINARY_UPLOAD_PRESET = 'horopos_produk';

  $('pFoto')?.addEventListener('change', async e => {
    if (!e.target.files.length) { tempFotoBase64 = ''; return; }
    try {
      flash('Mengunggah foto ke Cloudinary...');
      const fd = new FormData();
      fd.append('file', e.target.files[0]);
      fd.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

      const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, {
        method: 'POST',
        body: fd
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || t3('Upload gagal', 'Upload failed', '上传失败'));

      tempFotoBase64 = data.secure_url.replace('/upload/', '/upload/w_600,c_limit,q_auto,f_auto/');
      flash('Foto siap disimpan');
    } catch (err) {
      tempFotoBase64 = '';
      flash('Gagal upload foto: ' + err.message, 'err');
    }
  });

  // Hitung ulang klaim baterai saat data pelanggan/produk/tanggal berubah
  ['bNama', 'bProduk', 'bHp', 'bTgl'].forEach(id => $(id)?.addEventListener('change', () => cekKlaimBaterai(txt('bNama'))));
  // Total kasir & poin diperbarui saat input berubah
  ['tipeDiskon', 'nilaiDiskon', 'tukarPoin', 'metodeBayar'].forEach(id => $(id)?.addEventListener('input', updateTotalKasir));

  if (typeof supabaseClient === 'undefined' || !supabaseClient) return;
  // Sesi dicek ke server; role dibentuk ulang dari akun yang sedang login (bukan dari sessionStorage)
  const { data } = await supabaseClient.auth.getSession();
  const sesi = data?.session;
  if (!sesi) {
    Object.keys(localStorage).filter(k => k.startsWith('sb-')).forEach(k => localStorage.removeItem(k));
    localStorage.removeItem('ta_session_token');
    localStorage.removeItem('ta_uid');
    sessionStorage.clear();
    $('loginOverlay')?.classList.remove('hidden');
    return;
  }
  try {
    const tenant = await muatProfilDanToko(sesi.user.id);
    const username = tenant.profil.username || (sesi.user.email || '').split('@')[0];
    sessionStorage.setItem('ta_logged', '1');
    sessionStorage.setItem('ta_user', username);
    sessionStorage.setItem('ta_role', tenant.profil.role || tentukanRole(sesi.user, username));
    sessionStorage.setItem('ta_toko_id', tenant.toko_id);
  } catch (e) {
    await supabaseClient.auth.signOut();
    sessionStorage.clear();
    $('loginOverlay')?.classList.remove('hidden');
    if ($('loginErr')) $('loginErr').textContent = e.message || 'Sesi tidak valid';
    return;
  }
  localStorage.setItem('ta_uid', sesi.user.id);
  sessionStorage.setItem('ta_uid', sesi.user.id);
  if (!localStorage.getItem('ta_session_token')) {
    await daftarkanSesiTunggal(sesi.user.id);
  } else {
    const valid = await verifikasiSesiTunggal();
    if (!valid) return;
  }
  $('loginOverlay')?.classList.add('hidden');
  applyRoleUI();
  await tarikSemuaData();
  setupRealtime();
}
inisialisasi();


// === RAMAH ORANG TUA: TOGGLE HURUF BESAR ===
function toggleFontBesar() {
  const aktif = document.body.classList.toggle('font-xl');
  localStorage.setItem('ta_font_xl', aktif ? '1' : '0');
  flash(aktif ? 'Mode Huruf Besar AKTIF' : 'Mode Huruf Normal');
}
if (localStorage.getItem('ta_font_xl') === '1') document.body.classList.add('font-xl');

// === MENU 1 PINTU PEMILIK: SEMUA STOK, HARGA BELI & HARGA JUAL ===
let filterSemuaStokMode = 'semua';
function setFilterSemuaStok(mode) {
  filterSemuaStokMode = mode;
  renderSemuaStok();
}

function kumpulkanSemuaStok() {
  return [
    ...db.produk.map(p => ({
      kat: 'produk', label: 'JAM', nama: p.nama + (p.merek ? ` (${p.merek})` : ''),
      barcode: p.barcode || '', stok: p.stok || 0, min: 2,
      beli: p.harga_beli || 0, jual: p.harga_jual || 0
    })),
    ...db.sparePart.map(sp => ({
      kat: 'sparepart', label: 'PART', nama: sp.nama + (sp.kategori ? ` (${sp.kategori})` : ''),
      barcode: '', stok: sp.stok || 0, min: sp.min_stok ?? 2,
      beli: sp.harga_beli || 0, jual: sp.harga_jual || 0
    })),
    ...db.stokBaterai.map(sb => ({
      kat: 'baterai', label: 'BAT', nama: `Baterai ${sb.tipe}`,
      barcode: '', stok: sb.stok || 0, min: sb.min_stok ?? 5,
      beli: sb.harga_beli || 0, jual: sb.harga_jual || 0
    }))
  ];
}

function renderSemuaStok() {
  if (!isPemilik()) return;
  const all = kumpulkanSemuaStok();
  const totalModal = all.reduce((s, x) => s + (x.stok * x.beli), 0);
  const totalJual = all.reduce((s, x) => s + (x.stok * x.jual), 0);
  const menipis = all.filter(x => x.stok <= x.min).length;

  if ($('ssTotalModal')) $('ssTotalModal').textContent = rp(totalModal);
  if ($('ssTotalJual')) $('ssTotalJual').textContent = rp(totalJual);
  if ($('ssPotensiLaba')) $('ssPotensiLaba').textContent = rp(totalJual - totalModal);
  if ($('ssJumlahMenipis')) $('ssJumlahMenipis').textContent = `${menipis} item`;

  const q = txt('cariSemuaStok').toLowerCase();
  let list = all;
  if (filterSemuaStokMode === 'menipis') list = list.filter(x => x.stok <= x.min);
  else if (filterSemuaStokMode !== 'semua') list = list.filter(x => x.kat === filterSemuaStokMode);
  if (q) list = list.filter(x => x.nama.toLowerCase().includes(q) || x.barcode.toLowerCase().includes(q));

  setHTML('listSemuaStok', list.length ? list.map(x => {
    const low = x.stok <= x.min;
    const margin = x.jual - x.beli;
    const cls = x.kat === 'produk' ? 'proses' : (x.kat === 'sparepart' ? 'warn' : 'ok');
    return `
      <div class="item-card ${low ? 'low-stock' : ''}">
        <div class="ic-head">
          <div>
            <span class="badge ${cls}" style="margin-bottom:4px;">${x.label}</span>
            <div class="ic-title">${esc(x.nama)}</div>
          </div>
          <div class="ic-stock ${low ? 'low' : ''}">Stok: ${x.stok}${low ? ' ⚠️' : ''}</div>
        </div>
        <div class="ic-grid">
          <div class="ic-cell"><span class="ic-lbl">Harga Beli</span><span class="ic-val">${rp(x.beli)}</span></div>
          <div class="ic-cell"><span class="ic-lbl">Harga Jual</span><span class="ic-val">${rp(x.jual)}</span></div>
          <div class="ic-cell"><span class="ic-lbl">Laba / Unit</span><span class="ic-val ${margin >= 0 ? 'ok' : 'danger'}">${rp(margin)}</span></div>
          <div class="ic-cell"><span class="ic-lbl">Nilai Modal</span><span class="ic-val">${rp(x.stok * x.beli)}</span></div>
        </div>
      </div>`;
  }).join('') : '<div class="empty">Tidak ada barang ditemukan.</div>');
}

function cetakSemuaStok() {
  if (!isPemilik()) return flash('Khusus Pemilik', 'err');
  const toko = getToko();
  const list = kumpulkanSemuaStok();
  const totalModal = list.reduce((s, x) => s + (x.stok * x.beli), 0);
  const totalJual = list.reduce((s, x) => s + (x.stok * x.jual), 0);
  const rows = list.map((x, i) => `<tr>
    <td>${i + 1}</td><td>${x.label}</td><td>${esc(x.nama)}</td>
    <td style="text-align:center">${x.stok}</td>
    <td style="text-align:right">${rp(x.beli)}</td>
    <td style="text-align:right">${rp(x.jual)}</td>
  </tr>`).join('');
  cetakHTML(`<html><head><meta charset="UTF-8"><style>
    body{font-family:Arial,sans-serif;font-size:12px;color:#000;padding:16px}
    h2{margin:0 0 4px} table{width:100%;border-collapse:collapse;margin-top:10px}
    th,td{border:1px solid #333;padding:6px} th{background:#eee}
  </style></head><body>
    <h2>${esc(toko.nama)} — DAFTAR SEMUA STOK & HARGA</h2>
    <div>Dicetak: ${new Date().toLocaleString(getDateLocale())} | Total Nilai Modal: <b>${rp(totalModal)}</b> | Total Nilai Jual: <b>${rp(totalJual)}</b></div>
    <table><thead><tr><th>No</th><th>Tipe</th><th>Nama Barang</th><th>Stok</th><th>Harga Beli</th><th>Harga Jual</th></tr></thead><tbody>${rows}</tbody></table>
  </body></html>`);
}

// === LAPORAN AUDIT RINGKAS & KARTU AUDIT (PEMILIK) ===
function ambilDataAuditPeriode() {
  const mode = $('filterPeriodeAudit')?.value || 'bulan';
  const now = new Date();
  const todayStr = now.toDateString();
  const bln = now.getMonth(), thn = now.getFullYear();
  return (db.auditBarang || []).filter(a => {
    if (!a.waktu) return false;
    const d = new Date(a.waktu);
    if (mode === 'hari') return d.toDateString() === todayStr;
    if (mode === 'bulan') return d.getMonth() === bln && d.getFullYear() === thn;
    return true;
  });
}

function renderLaporanAuditRingkas() {
  if (!isPemilik()) return;
  const list = ambilDataAuditPeriode();
  const totalNilai = list.reduce((s, a) => s + (a.nilai_selisih || 0), 0);
  const kurangQty = list.filter(a => a.selisih < 0).reduce((s, a) => s + Math.abs(a.selisih), 0);
  const lebihQty = list.filter(a => a.selisih > 0).reduce((s, a) => s + a.selisih, 0);

  if ($('audRingkasJumlah')) $('audRingkasJumlah').textContent = `${list.length} item`;
  if ($('audRingkasNilai')) {
    $('audRingkasNilai').textContent = (totalNilai < 0 ? '-' : '+') + rp(Math.abs(totalNilai));
    $('audRingkasNilai').style.color = totalNilai < 0 ? '#b91c1c' : '#15803d';
  }
  if ($('audRingkasKurang')) $('audRingkasKurang').textContent = `-${kurangQty} qty`;
  if ($('audRingkasLebih')) $('audRingkasLebih').textContent = `+${lebihQty} qty`;

  setHTML('listLaporanAuditRingkas', list.length ? list.map(a => {
    const minus = a.selisih < 0;
    const nilaiMinus = (a.nilai_selisih || 0) < 0;
    return `
      <div class="item-card ${minus ? 'audit-minus' : 'audit-plus'}">
        <div class="ic-head">
          <div>
            <div style="font-size:12px;color:#475569;font-weight:600;">${new Date(a.waktu).toLocaleDateString(getDateLocale(), { day: 'numeric', month: 'short', year: 'numeric' })}</div>
            <div class="ic-title">${esc(a.nama_produk)}</div>
          </div>
          <span class="badge ${a.user_name === 'admin' || a.user_name === 'pemilik' ? 'danger' : 'proses'}">${esc((a.user_name || '-').toUpperCase())}</span>
        </div>
        <div class="ic-grid">
          <div class="ic-cell"><span class="ic-lbl">Sistem → Fisik</span><span class="ic-val">${a.stok_sistem} → ${a.stok_fisik}</span></div>
          <div class="ic-cell"><span class="ic-lbl">Selisih</span><span class="ic-val ${minus ? 'danger' : 'ok'}">${a.selisih > 0 ? '+' : ''}${a.selisih} qty</span></div>
          <div class="ic-cell" style="grid-column:span 2;"><span class="ic-lbl">Nilai Selisih</span><span class="ic-val ${nilaiMinus ? 'danger' : 'ok'}">${nilaiMinus ? '-' : '+'}${rp(Math.abs(a.nilai_selisih || 0))}</span></div>
        </div>
        <div class="ic-note"><b>Catatan:</b> ${esc(a.catatan || '-')}</div>
        ${(isPemilik() && isModeHapusAktif()) ? `<div style="margin-top:8px;text-align:right;"><button class="btn-sm danger" onclick="hapusAuditBarang('${esc(a.id)}')">🗑️ Hapus Riwayat Ini</button></div>` : ''}
      </div>`;
  }).join('') : '<div class="empty">Belum ada data audit pada periode ini.</div>');
}

function cetakKartuAudit() {
  if (!isPemilik()) return flash('Khusus Pemilik', 'err');
  const toko = getToko();
  const mode = $('filterPeriodeAudit')?.value || 'bulan';
  const labelPeriode = mode === 'hari' ? 'Hari Ini' : (mode === 'bulan' ? 'Bulan Ini' : 'Semua Waktu');
  const list = ambilDataAuditPeriode();
  const totalNilai = list.reduce((s, a) => s + (a.nilai_selisih || 0), 0);
  const kurangQty = list.filter(a => a.selisih < 0).reduce((s, a) => s + Math.abs(a.selisih), 0);
  const lebihQty = list.filter(a => a.selisih > 0).reduce((s, a) => s + a.selisih, 0);

  const rows = list.length ? list.map((a, i) => `<tr>
    <td>${i + 1}</td>
    <td>${new Date(a.waktu).toLocaleDateString(getDateLocale())}</td>
    <td>${esc(a.nama_produk)}</td>
    <td style="text-align:center">${a.stok_sistem}</td>
    <td style="text-align:center">${a.stok_fisik}</td>
    <td style="text-align:center;font-weight:bold">${a.selisih > 0 ? '+' : ''}${a.selisih}</td>
    <td style="text-align:right">${(a.nilai_selisih || 0) < 0 ? '-' : '+'}${rp(Math.abs(a.nilai_selisih || 0))}</td>
    <td>${esc(a.catatan || '-')}</td>
  </tr>`).join('') : '<tr><td colspan="8" style="text-align:center">Tidak ada selisih audit pada periode ini.</td></tr>';

  cetakHTML(`<html><head><meta charset="UTF-8"><style>
    body{font-family:Arial,sans-serif;font-size:13px;color:#000;padding:20px}
    .hdr{border-bottom:2px solid #000;padding-bottom:8px;margin-bottom:12px}
    .box{display:flex;gap:12px;margin-bottom:14px}
    .box div{flex:1;border:1px solid #333;padding:8px;text-align:center}
    table{width:100%;border-collapse:collapse;margin-top:8px}
    th,td{border:1px solid #333;padding:6px} th{background:#eee}
    .ttd{display:flex;justify-content:space-between;margin-top:36px;text-align:center}
    .ttd div{width:40%}
  </style></head><body>
    <div class="hdr">
      <h2 style="margin:0">KARTU AUDIT STOK — ${esc(toko.nama)}</h2>
      <div>Periode: <b>${labelPeriode}</b> | Dicetak: ${new Date().toLocaleString(getDateLocale())}</div>
    </div>
    <div class="box">
      <div>Total Item Diaudit<br><b>${list.length} item</b></div>
      <div>Barang Kurang<br><b>-${kurangQty} qty</b></div>
      <div>Barang Lebih<br><b>+${lebihQty} qty</b></div>
      <div>Selisih Bersih (Rp)<br><b>${totalNilai < 0 ? '-' : '+'}${rp(Math.abs(totalNilai))}</b></div>
    </div>
    <table>
      <thead><tr><th>No</th><th>Tanggal</th><th>Nama Barang</th><th>Sistem</th><th>Fisik</th><th>Selisih</th><th>Nilai (Rp)</th><th>Catatan</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="ttd">
      <div>Diperiksa Oleh (Admin/Kasir),<br><br><br><br>( ______________________ )</div>
      <div>Disetujui Oleh (Pemilik),<br><br><br><br>( ______________________ )</div>
    </div>
  </body></html>`);
}


// === UI TINGGAL PENCET (TAP-FIRST / MINIM KETIK) ===
function ubahQty(id, delta) {
  const el = $(id); if (!el) return;
  const val = Math.max(1, (parseInt(el.value, 10) || 1) + delta);
  el.value = val;
}

function setDiskonCepat(tipe, nilai) {
  if ($('tipeDiskon')) $('tipeDiskon').value = tipe;
  if ($('nilaiDiskon')) $('nilaiDiskon').value = nilai;
  updateTotalKasir();
}

function setBayarCepat(nilai) {
  const el = $('bayar'); if (!el) return;
  if (nilai === 'pas') {
    const h = hitungTotalKasir();
    el.value = h.total;
  } else {
    el.value = nilai;
  }
}

function setKasKecilCepat(jenis, nominal, ket) {
  if ($('kkJenis')) $('kkJenis').value = jenis;
  if ($('kkNominal')) $('kkNominal').value = nominal;
  if ($('kkKet')) $('kkKet').value = ket;
  flash(`Terisi: ${ket} (${rp(nominal)}). Tinggal klik Simpan Kas Kecil.`);
}

function isiTeks(id, teks) {
  const el = $(id); if (!el) return;
  el.value = teks;
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

function tambahKeluhan(teks) {
  const el = $('sKeluhan'); if (!el) return;
  const cur = el.value.trim();
  if (!cur) el.value = teks;
  else if (!cur.toLowerCase().includes(teks.toLowerCase())) el.value = cur + ', ' + teks;
}

function setJasaCepat(nominal) {
  if (txt('sParentId') || modeKlaimProdukJualId) return flash('Sedang mode klaim garansi (jasa otomatis Rp 0)', 'err');
  if ($('sGaransi')) $('sGaransi').value = 'luar';
  if ($('sJasa')) $('sJasa').value = nominal;
  hitungTotalServis();
}

function isiJamBaterai(merek) {
  if ($('bProduk')) $('bProduk').value = merek;
  cekKlaimBaterai(txt('bNama'));
}

function pilihBateraiCepat(sbId) {
  const sel = $('bTipeSel'); if (!sel) return;
  sel.value = sbId;
  pilihBaterai();
  renderQuickBateraiBtns();
  renderKasirProdukGrid();
}

function isiHpPelanggan(namaId, hpId) {
  const nama = txt(namaId);
  if (!nama) return;
  const p = (db.pelanggan || []).find(x => (x.nama || '').toLowerCase() === nama.toLowerCase());
  if (p && p.telp && p.telp !== '-' && $(hpId)) {
    $(hpId).value = p.telp.replace(/[^0-9]/g, '');
  }
}

function renderQuickBateraiBtns() {
  const list = (db.stokBaterai || []).filter(sb => (sb.stok || 0) > 0);
  const el = $('quickBateraiBtns');
  if (el) {
    const aktifId = $('bTipeSel')?.value || '';
    el.innerHTML = list.length ? list.map(sb => `
      <button type="button" class="tap-btn ${sb.id === aktifId ? 'active-tap' : 'ok-tap'}" onclick="pilihBateraiCepat('${esc(sb.id)}')">
        ${esc(sb.tipe)} <small>(${sb.stok})</small>
      </button>`).join('') : '<span style="font-size:13px;color:#64748b">Stok baterai kosong</span>';
  }
  const elE = $('quickBateraiEceranBtns');
  if (elE) {
    const aktifE = $('beTipeSel')?.value || '';
    elE.innerHTML = list.length ? list.map(sb => `
      <button type="button" class="tap-btn ${sb.id === aktifE ? 'active-tap' : 'ok-tap'}" onclick="pilihBateraiEceranCepat('${esc(sb.id)}')">
        ${esc(sb.tipe)} <small>(${sb.stok})</small>
      </button>`).join('') : '<span style="font-size:13px;color:#64748b">Stok baterai kosong</span>';
  }
  updateTotalBateraiEceran();
}

function renderQuickUI() {
  const dl = $('dlPelanggan');
  if (dl) {
    dl.innerHTML = (db.pelanggan || []).map(p => `<option value="${esc(p.nama)}">${esc(p.telp && p.telp !== '-' ? p.telp : '')}</option>`).join('');
  }
  renderQuickBateraiBtns();
}


async function hapusAuditBarang(id) {
  if (!isModeHapusAktif()) return flash(pesanModeHapusTerkunci(), 'err');
  if (!isPemilik()) return flash('Hanya Pemilik yang bisa menghapus riwayat audit', 'err');
  const a = (db.auditBarang || []).find(x => x.id === id);
  if (!confirm(t3(`Hapus riwayat audit "${a ? a.nama_produk : id}"?\n\nCatatan: Ini hanya menghapus baris riwayat audit, tidak mengubah stok barang saat ini.`, `Delete audit history "${a ? a.nama_produk : id}"?\n\nNote: This only removes the audit log row and does not change current stock.`, `删除盘点记录“${a ? a.nama_produk : id}”吗？\n\n注意：此操作仅删除盘点记录，不会更改当前库存。`))) return;
  try {
    await dbOk(supabaseClient.from('audit_barang').delete().eq('id', id));
    await catatLog('HAPUS_AUDIT', `Menghapus riwayat audit ${id}${a ? ` (${a.nama_produk}, selisih ${a.selisih})` : ''}`);
    flash('Riwayat audit berhasil dihapus');
    tarikSemuaData();
  } catch (e) { flash('Gagal menghapus riwayat audit: ' + e.message, 'err'); }
}


// === JUAL BATERAI ECERAN TANPA PASANG (TANPA GARANSI) ===
function toggleBankEceran() { toggleWrap('wrapBankEceran', 'beMetode', ['tunai', 'hutang']); }

function pilihBateraiEceranCepat(sbId) {
  const sel = $('beTipeSel'); if (!sel) return;
  sel.value = sbId;
  renderQuickBateraiBtns();
}

function updateTotalBateraiEceran() {
  const sbId = $('beTipeSel')?.value;
  const qty = Math.max(1, Math.floor(num('beQty')) || 1);
  const sb = db.stokBaterai.find(x => x.id === sbId);
  const total = sb ? (sb.harga_jual || 0) * qty : 0;
  if ($('beTotal')) $('beTotal').value = rp(total);
}

let sedangJualEceran = false;
async function simpanBateraiEceran() {
  if (sedangJualEceran) return;
  const sbId = $('beTipeSel')?.value;
  const qty = Math.max(1, Math.floor(num('beQty')) || 1);
  if (!sbId) return flash('Pilih tipe baterai terlebih dahulu', 'err');
  const sb = db.stokBaterai.find(x => x.id === sbId);
  if (!sb) return flash('Data baterai tidak ditemukan', 'err');
  if (qty > (sb.stok || 0)) return flash(`Stok baterai ${sb.tipe} tidak cukup (sisa ${sb.stok})`, 'err');

  const metode = $('beMetode')?.value || 'tunai';
  const cekBank = wajibBankNonTunai('beBank', metode);
  if (!cekBank.ok) return;

  sedangJualEceran = true;
  const btn = $('btnJualBateraiEceran');
  if (btn) { btn.disabled = true; btn.textContent = 'Memproses...'; }
  try {
    const harga = sb.harga_jual || 0;
    const rpcArgs = {
      p_items: [{ produk: 'Baterai Eceran (Tanpa Pasang)', sb_id: sb.id, harga, qty, jenis_klaim: 'Eceran' }],
      p_customer: 'Pembeli Eceran',
      p_telp: null,
      p_tgl_ganti: tglLokal(),
      p_garansi_bulan: 0,
      p_metode: metode,
      p_bank_id: cekBank.bankId
    };
    const { data, error } = await supabaseClient.rpc('proses_ganti_baterai', rpcArgs);
    if (error) throw error;

    await catatLog('BATERAI_ECERAN', `Jual baterai eceran ${sb.tipe} x${qty} (${rp(data.total)}) via ${labelMetode(metode)}`);
    flash(`Baterai eceran ${sb.tipe} x${qty} terjual (${rp(data.total)})`);
    try { cetakStrukBateraiEceran(sb.tipe, qty, harga, data.total, metode); } catch (e) { console.error(e); }

    if ($('beTipeSel')) $('beTipeSel').value = '';
    if ($('beQty')) $('beQty').value = 1;
    updateTotalBateraiEceran();
    tarikSemuaData();
  } catch (e) {
    flash('Gagal menjual baterai eceran: ' + e.message, 'err');
  } finally {
    sedangJualEceran = false;
    if (btn) { btn.disabled = false; btn.textContent = '💾 Jual Baterai Eceran & Cetak Struk'; }
  }
}

function cetakStrukBateraiEceran(tipe, qty, harga, total, metode) {
  const toko = getToko();
  cetakHTML(`<html><head><meta charset="UTF-8"><style>${CSS_STRUK}</style></head><body>
  ${headerLogo(toko)}<div class="c b" style="font-size:12px">${esc(toko.nama)}</div>
  <div class="c">${esc(toko.alamat)}</div><div class="c b">STRUK BATERAI ECERAN</div><hr>
  <div>Tgl: ${new Date().toLocaleString(getDateLocale())}</div>
  <div>Kasir: ${esc(sessionStorage.getItem('ta_user') || 'Admin')}</div><hr>
  <table>
    <tr><td>Baterai ${esc(tipe)}<br>${qty} x ${harga.toLocaleString('id-ID')}</td><td style="text-align:right">${total.toLocaleString('id-ID')}</td></tr>
  </table><hr>
  <table>
    <tr><td class="b">TOTAL</td><td class="b" style="text-align:right">Rp ${total.toLocaleString('id-ID')}</td></tr>
    <tr><td>Metode</td><td style="text-align:right">${esc(labelMetode(metode))}</td></tr>
  </table><hr>
  <div class="c" style="font-size:9px;">Baterai eceran tanpa pasang (tanpa garansi).<br><br>${esc(toko.footer)}</div></body></html>`);
}


// ==========================================================
//  FITUR V8: POS KATALOG, ISI KAS KECIL, SHIFT CLOSING, BACKUP
// ==========================================================

// 1. JAM REAL-TIME DI HEADER
function updateLiveClock() {
  const el = $('liveClock'); if (!el) return;
  const now = new Date();
  const tgl = now.toLocaleDateString(getDateLocale(), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const jamStr = now.toLocaleTimeString(getDateLocale(), { hour: '2-digit', minute: '2-digit' });
  el.textContent = `${tgl} • ${jamStr} WIB`;
}
updateLiveClock();
setInterval(updateLiveClock, 30000);

// 2. POS KASIR: KATALOG KARTU PRODUK BERGAMBAR & GRID METODE BAYAR
function renderKasirProdukGrid() {
  const el = $('kasirProdukGrid'); if (!el) return;
  const q = txt('cariKasirProduk').toLowerCase();
  const list = (db.produk || []).filter(p => (p.stok || 0) > 0 && (!q || (p.nama || '').toLowerCase().includes(q) || (p.merek || '').toLowerCase().includes(q) || (p.barcode || '').toLowerCase().includes(q)));
  if (!list.length) {
    el.innerHTML = '<div class="empty" style="grid-column:1/-1;">Tidak ada produk tersedia.</div>';
    return;
  }
  el.innerHTML = list.map(p => {
    const imgHTML = p.foto && /^(https?:\/\/|data:image\/)/i.test(String(p.foto))
      ? `<img src="${esc(p.foto)}" alt="${esc(p.nama)}" class="pos-prod-img">`
      : `<div class="pos-prod-placeholder">⌚</div>`;
        const normal = Number(p.harga_jual || 0);
    const hargaAktif = typeof getHargaPromoAktif === 'function' ? getHargaPromoAktif(p) : normal;
    const isPromo = hargaAktif < normal && normal > 0;
    const pct = isPromo ? Math.round(((normal - hargaAktif) / normal) * 100) : 0;
    const hargaHTML = isPromo
      ? `<div style="font-size:11px;color:#94a3b8;text-decoration:line-through;margin-bottom:1px;">${rp(normal)}</div>
         <div class="pos-prod-price" style="color:#dc2626;">${rp(hargaAktif)} <span style="background:#dc2626;color:#fff;font-size:10px;padding:1px 6px;border-radius:99px;vertical-align:middle;">-${pct}%</span></div>`
      : `<div class="pos-prod-price">${rp(normal)}</div>`;
    return `<div class="pos-prod-card">
      <div>
        ${imgHTML}
        <div class="pos-prod-name">${esc(p.nama)}</div>
        <div class="pos-prod-merek">${esc(p.merek || 'Jam Tangan')} · Stok ${p.stok}</div>
        ${hargaHTML}
      </div>
      <button type="button" class="pos-prod-btn" data-id="${esc(p.id)}" onclick="tambahProdukKeCartCepat(this.dataset.id)">+ Tambah ke Keranjang</button>
    </div>`;
  }).join('');
}

function tambahProdukKeCartCepat(id) {
  const p = db.produk.find(x => x.id === id);
  if (!p) return flash('Produk tidak ditemukan', 'err');
  if ((p.stok || 0) < 1) return flash('Stok habis', 'err');
  const existing = cart.find(c => c.id === id);
  if ((existing?.qty || 0) + 1 > p.stok) return flash(`Stok ${p.nama} tidak mencukupi (maks ${p.stok})`, 'err');
  const hargaAktif = typeof getHargaPromoAktif === 'function' ? getHargaPromoAktif(p) : Number(p.harga_jual || 0);
  const labelNama = hargaAktif < Number(p.harga_jual || 0) ? `${p.nama} [PROMO]` : p.nama;
  if (existing) existing.qty += 1;
  else cart.push({ id: p.id, nama: labelNama, harga: hargaAktif, qty: 1 });
  renderCart();
  flash(`✅ ${p.nama} ditambahkan`);
}

function ubahQtyCart(i, delta) {
  const c = cart[i]; if (!c) return;
  const p = db.produk.find(x => x.id === c.id);
  const baru = c.qty + delta;
  if (baru <= 0) { cart.splice(i, 1); }
  else if (p && baru > p.stok) { return flash(`Stok ${p.nama} hanya ${p.stok}`, 'err'); }
  else { c.qty = baru; }
  renderCart();
}

function pilihMetodeKasir(metode) {
  const sel = $('metodeBayar');
  if (sel) sel.value = metode;
  syncTombolMetodeKasir();
  toggleBankKasir();
  updateTotalKasir();
}

function syncTombolMetodeKasir() {
  const aktif = $('metodeBayar')?.value || 'tunai';
  document.querySelectorAll('#payMethodGrid .pay-btn').forEach(b => b.classList.toggle('active', b.dataset.metode === aktif));
}

// 3. TOMBOL KHUSUS ISI SALDO KAS KECIL (ADMIN / PEMILIK, TANPA BATAS RP 500.000)
function bukaIsiKasKecilModal() {
  if (!isAdmin()) return flash('Hanya Admin/Pemilik yang bisa mengisi saldo kas kecil', 'err');
  let ov = $('modalIsiKasKecil'); if (ov) ov.remove();
  ov = document.createElement('div');
  ov.id = 'modalIsiKasKecil';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.75);z-index:9700;display:flex;align-items:center;justify-content:center;padding:16px;';
  ov.innerHTML = `
    <div style="background:#fff;color:#0f172a;border:2px solid #f59e0b;border-radius:14px;max-width:440px;width:100%;padding:18px;box-shadow:0 12px 30px rgba(0,0,0,.35);">
      <h3 style="margin:0 0 10px;color:#0f1f3d;border-bottom:2px solid #fef3c7;padding-bottom:6px;">💰 ${t3('Isi Saldo / Top-Up Kas Kecil', 'Top-Up Petty Cash Balance', '零用现金充值')}</h3>
      <label>${t3('Nominal Isi Kas Kecil (Rp)', 'Petty Cash Top-Up Amount (Rp)', '零用现金充值金额（Rp）')}</label>
      <input id="ikkNominal" type="number" min="1" placeholder="${t3('Contoh: 1000000', 'e.g. 1000000', '例如：1000000')}" style="margin-bottom:8px;font-size:18px;font-weight:800;">
      <div class="tap-group">
        <button type="button" class="tap-btn ok-tap" onclick="$('ikkNominal').value=300000">${t3('300rb', '300k', '30万')}</button>
        <button type="button" class="tap-btn ok-tap" onclick="$('ikkNominal').value=500000">${t3('500rb', '500k', '50万')}</button>
        <button type="button" class="tap-btn ok-tap" onclick="$('ikkNominal').value=1000000">${t3('1 Juta', '1M', '100万')}</button>
        <button type="button" class="tap-btn ok-tap" onclick="$('ikkNominal').value=2000000">${t3('2 Juta', '2M', '200万')}</button>
      </div>
      <label>${t3('Keterangan', 'Description', '说明')}</label>
      <input id="ikkKet" value="${t3('Isi Ulang / Saldo Awal Kas Kecil', 'Top-Up / Opening Petty Cash Balance', '零用现金充值 / 期初余额')}" style="margin-bottom:14px;">
      <div style="display:flex;gap:8px;">
        <button type="button" class="btn ghost" onclick="$('modalIsiKasKecil').remove()">${t3('Batal', 'Cancel', '取消')}</button>
        <button type="button" class="btn ok" onclick="simpanIsiKasKecilAdmin()">💾 ${t3('Simpan Saldo', 'Save Balance', '保存余额')}</button>
      </div>
    </div>`;
  document.body.appendChild(ov);
  $('ikkNominal').focus();
}

async function simpanIsiKasKecilAdmin() {
  const nominal = +($('ikkNominal')?.value) || 0;
  const ket = ($('ikkKet')?.value || '').trim() || 'Isi Saldo Kas Kecil';
  if (nominal <= 0) return flash('Nominal harus lebih dari 0', 'err');
  if (ket.length < 5) return flash('Keterangan wajib diisi (minimal 5 karakter)', 'err');
  try {
    const { error } = await supabaseClient.rpc('catat_kas_kecil', {
      p_jenis: 'masuk',
      p_nominal: nominal,
      p_keterangan: ket,
      p_sumber_masuk: 'isi_dari_bank'
    });
    if (error) throw error;
    await catatLog('ISI_KAS_KECIL', `Isi saldo kas kecil sebesar ${rp(nominal)} - ${ket}`);
    $('modalIsiKasKecil')?.remove();
    flash(`Saldo kas kecil berhasil ditambah ${rp(nominal)}`);
    tarikSemuaData();
  } catch (e) { flash('Gagal mengisi kas kecil: ' + (e?.message || e), 'err'); }
}

// 4. SHIFT CLOSING (TUTUP KASIR HARIAN)
function hitungDataShiftHariIni() {
  const today = new Date().toDateString();
  const hariIni = w => w && new Date(w).toDateString() === today;
  const kasHari = (db.kas || []).filter(k => hariIni(k.waktu));

  const tunaiMasuk = kasHari.filter(k => k.metode === 'tunai' && k.jenis === 'masuk').reduce((s, k) => s + (k.nominal || 0), 0);
  const tunaiKeluar = kasHari.filter(k => k.metode === 'tunai' && k.jenis === 'keluar').reduce((s, k) => s + (k.nominal || 0), 0);
  const tunaiSistem = tunaiMasuk - tunaiKeluar;

  const nonTunaiMasuk = kasHari.filter(k => k.metode !== 'tunai' && k.jenis === 'masuk').reduce((s, k) => s + (k.nominal || 0), 0);
  const mdrHari = kasHari.filter(k => k.sumber === 'mdr').reduce((s, k) => s + (k.nominal || 0), 0);
  const jmlJual = (db.jual || []).filter(t => hariIni(t.waktu)).length;
  const jmlBat = (db.baterai || []).filter(b => hariIni(b.waktu)).length;
  const jmlSrv = (db.servis || []).filter(s => hariIni(s.waktu)).length;

  return { tunaiMasuk, tunaiKeluar, tunaiSistem, nonTunaiMasuk, mdrHari, jmlJual, jmlBat, jmlSrv };
}

function bukaShiftClosing() {
  const d = hitungDataShiftHariIni();
  let ov = $('modalShiftClosing'); if (ov) ov.remove();
  ov = document.createElement('div');
  ov.id = 'modalShiftClosing';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.78);z-index:9700;overflow-y:auto;padding:16px;';
  ov.innerHTML = `
    <div style="background:#fff;color:#0f172a;border:2px solid #0f1f3d;border-radius:14px;max-width:480px;width:100%;margin:3vh auto;padding:18px;box-shadow:0 12px 30px rgba(0,0,0,.4);">
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #e2e8f0;padding-bottom:8px;margin-bottom:12px;">
        <h3 style="margin:0;border:none;padding:0;color:#0f1f3d;">🔐 Tutup Kasir (Shift Closing)</h3>
        <button type="button" class="btn-sm ghost" onclick="$('modalShiftClosing').remove()">✕</button>
      </div>
      <div style="font-size:13px;color:#475569;margin-bottom:10px;">
        <span>Kasir</span>: <b>${esc(sessionStorage.getItem('ta_user') || '-')}</b> · <span>Tanggal</span>: <b>${new Date().toLocaleDateString(getDateLocale())}</b><br>
        <span>Transaksi Hari Ini</span>: <b>${d.jmlJual}</b> <span>Jual</span> · <b>${d.jmlSrv}</b> <span>Servis</span> · <b>${d.jmlBat}</b> <span>Baterai</span>
      </div>
      <div class="checkout-summary" style="margin-bottom:12px;">
        <div class="cs-row"><span>${t3('Tunai Masuk Hari Ini', 'Cash In Today', '今日现金收入')}</span><b style="color:#15803d;">+${rp(d.tunaiMasuk)}</b></div>
        <div class="cs-row"><span>${t3('Tunai Keluar (Kas Kecil/dll)', 'Cash Out (Petty Cash/etc)', '现金支出（零用金等）')}</span><b style="color:#b91c1c;">-${rp(d.tunaiKeluar)}</b></div>
        <div class="cs-row total"><span>${t3('Seharusnya di Laci (Sistem)', 'Expected in Drawer (System)', '系统应有现金')}</span><span>${rp(d.tunaiSistem)}</span></div>
        <div class="cs-row" style="margin-top:8px;padding-top:6px;border-top:1px solid #e2e8f0;"><span>${t3('Non-Tunai (QRIS/Transfer/EDC)', 'Non-Cash (QRIS/Transfer/EDC)', '非现金（QRIS/转账/刷卡）')}</span><b>${rp(d.nonTunaiMasuk)}</b></div>
        ${d.mdrHari > 0 ? `<div class="cs-row" style="color:#b91c1c;"><span>${t3('Potongan MDR Hari Ini', 'MDR Fee Today', '今日 MDR 手续费')}</span><b>-${rp(d.mdrHari)}</b></div>` : ''}
      </div>
      <label>${t3('Hitung Uang Tunai Fisik di Laci (Rp) *', 'Count Physical Cash in Drawer (Rp) *', '清点钱箱实际现金（Rp）*')}</label>
      <input id="scFisik" type="number" min="0" placeholder="${t3('Masukkan jumlah uang fisik...', 'Enter physical cash amount...', '输入实际现金金额...')}" oninput="hitungSelisihShift(${d.tunaiSistem})" style="font-size:18px;font-weight:800;margin-bottom:8px;">
      <div id="scSelisihBox" style="display:none;padding:10px;border-radius:10px;font-weight:800;font-size:15px;text-align:center;margin-bottom:10px;"></div>
      <label>${t3('Catatan Tutup Kasir (Opsional)', 'Shift Closing Notes (Optional)', '交班备注（选填）')}</label>
      <input id="scCatatan" placeholder="${t3('Contoh: Setor ke pemilik, sisa modal laci 200rb', 'e.g. Handed to owner, 200k drawer float left', '例如：上交店主，留备用金20万')}" style="margin-bottom:12px;">
      <p style="font-size:12px;color:#15803d;background:#f0fdf4;border:1px solid #bbf7d0;padding:8px 10px;border-radius:8px;margin-top:0;margin-bottom:10px;">
        📲 ${t3('Laporan hasil penjualan &amp; tutup kasir hari ini otomatis dikirim ke Pemilik saat disimpan.', "Today's sales &amp; shift closing report is automatically sent to the Owner when saved.", '保存后将自动把今日销售与交班报表发送给店主。')}
      </p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <button type="button" class="btn ok" onclick="simpanShiftClosing(true, true)">💾 ${t3('Simpan, Cetak &amp; Kirim', 'Save, Print &amp; Send', '保存、打印并发送')}</button>
        <button type="button" class="btn blue" onclick="simpanShiftClosing(false, true)">📲 ${t3('Simpan &amp; Kirim', 'Save &amp; Send', '保存并发送')}</button>
      </div>
    </div>`;
  document.body.appendChild(ov);
  if (typeof terapkanBahasa === 'function') terapkanBahasa();
  $('scFisik').focus();
}

function hitungSelisihShift(tunaiSistem) {
  const val = $('scFisik')?.value;
  const box = $('scSelisihBox'); if (!box) return;
  if (val === '' || val === undefined) { box.style.display = 'none'; return; }
  const fisik = Number(val) || 0;
  const selisih = fisik - tunaiSistem;
  box.style.display = 'block';
  if (selisih === 0) {
    box.style.background = '#dcfce7'; box.style.color = '#14532d'; box.style.border = '1.5px solid #16a34a';
    box.textContent = t3('✅ COCOK 100% (Selisih Rp 0)', '✅ 100% MATCH (Diff Rp 0)', '✅ 100% 一致（差额 Rp 0）');
  } else if (selisih < 0) {
    box.style.background = '#fee2e2'; box.style.color = '#7f1d1d'; box.style.border = '1.5px solid #dc2626';
    box.textContent = t3(`⚠️ KURANG ${rp(Math.abs(selisih))}`, `⚠️ SHORT ${rp(Math.abs(selisih))}`, `⚠️ 短款 ${rp(Math.abs(selisih))}`);
  } else {
    box.style.background = '#dbeafe'; box.style.color = '#1e3a8a'; box.style.border = '1.5px solid #2563eb';
    box.textContent = t3(`ℹ️ LEBIH +${rp(selisih)}`, `ℹ️ OVER +${rp(selisih)}`, `ℹ️ 溢余 +${rp(selisih)}`);
  }
}

async function simpanShiftClosing(cetak = false, kirimWA = false) {
  const fisikRaw = $('scFisik')?.value;
  if (fisikRaw === '' || fisikRaw === undefined) return flash('Masukkan jumlah uang tunai fisik di laci', 'err');
  const fisik = Math.max(0, Number(fisikRaw) || 0);
  const catatan = ($('scCatatan')?.value || '').trim();
  const d = hitungDataShiftHariIni();
  const selisih = fisik - d.tunaiSistem;
  const user = sessionStorage.getItem('ta_user') || 'kasir';
  const statusTeks = selisih === 0 ? 'COCOK' : (selisih < 0 ? `KURANG ${rp(Math.abs(selisih))}` : `LEBIH +${rp(selisih)}`);

  try {
    await catatLog('SHIFT_CLOSING', `Tutup kasir oleh ${user} | Sistem: ${rp(d.tunaiSistem)} | Fisik: ${rp(fisik)} | Selisih: ${statusTeks} | Non-Tunai: ${rp(d.nonTunaiMasuk)}${catatan ? ' | Ket: ' + catatan : ''}`);
    if (typeof supabaseClient !== 'undefined' && supabaseClient) {
    const { error: errShift } = await supabaseClient.rpc('simpan_tutup_kasir', {
    p_kasir_nama: user,
    p_tunai_masuk: Number(d.tunaiMasuk || 0),
    p_tunai_keluar: Number(d.tunaiKeluar || 0),
    p_kas_sistem: Number(d.tunaiSistem || 0),
    p_kas_fisik: Number(fisik || 0),
    p_non_tunai_masuk: Number(d.nonTunaiMasuk || 0),
    p_mdr_hari: Number(d.mdrHari || 0),
    p_jml_jual: Number(d.jmlJual ?? d.jual ?? 0),
    p_jml_servis: Number(d.jmlServis ?? d.servis ?? 0),
    p_jml_baterai: Number(d.jmlBaterai ?? d.baterai ?? 0),
    p_catatan: catatan || null
  });
  if (errShift) console.error('Gagal simpan tutup_kasir ke DB:', errShift);
}
       flash('Laporan Tutup Kasir berhasil dicatat!');
    $('modalShiftClosing')?.remove();

    if (cetak) {
      const toko = getToko();
      cetakHTML(`<html><head><meta charset="UTF-8"><style>${CSS_STRUK}</style></head><body>
        ${headerLogo(toko)}<div class="c b" style="font-size:12px">${esc(toko.nama)}</div>
        <div class="c b">LAPORAN TUTUP KASIR</div><hr>
        <div>Tgl: ${new Date().toLocaleString(getDateLocale())}</div>
        <div>Kasir: ${esc(user)}</div><hr>
        <table>
          <tr><td>Tunai Masuk</td><td style="text-align:right">${rp(d.tunaiMasuk)}</td></tr>
          <tr><td>Tunai Keluar</td><td style="text-align:right">-${rp(d.tunaiKeluar)}</td></tr>
          <tr><td class="b">Tunai Sistem</td><td class="b" style="text-align:right">${rp(d.tunaiSistem)}</td></tr>
          <tr><td class="b">Tunai Fisik</td><td class="b" style="text-align:right">${rp(fisik)}</td></tr>
          <tr><td class="b">Selisih</td><td class="b" style="text-align:right">${statusTeks}</td></tr>
        </table><hr>
        <table>
          <tr><td>Non-Tunai</td><td style="text-align:right">${rp(d.nonTunaiMasuk)}</td></tr>
          <tr><td>MDR</td><td style="text-align:right">-${rp(d.mdrHari)}</td></tr>
        </table><hr>
        ${catatan ? `<div>Ket: ${esc(catatan)}</div><hr>` : ''}
        <div class="c" style="margin-top:16px">Tanda Tangan Kasir<br><br><br>( ${esc(user)} )</div>
      </body></html>`);
    }
    const apiAktif = localStorage.getItem('ta_wa_api_aktif') === '1';
    if (kirimWA || apiAktif) {
      const toko = getToko();
      if (!toko.telp) {
        if (kirimWA) flash('Isi No WA Toko di Setting dulu untuk kirim laporan WA', 'err');
      } else {
        const todayStr = new Date().toDateString();
        const hariIni = w => w && new Date(w).toDateString() === todayStr;
        const trxHari = (db.jual || []).filter(t => hariIni(t.waktu));
        const omzetJual = trxHari.reduce((s, t) => s + (t.total || 0), 0);
        const srvHari = (db.servis || []).filter(s => hariIni(s.tgl_selesai));
        const omzetSrv = srvHari.reduce((s, t) => s + (t.biaya_pelanggan || 0), 0);
        const batHari = (db.baterai || []).filter(b => hariIni(b.waktu));
        const omzetBat = batHari.reduce((s, b) => s + (b.biaya || 0), 0);
        const totalOmzet = omzetJual + omzetSrv + omzetBat;
        const teks = `*LAPORAN TUTUP TOKO & PENJUALAN HARIAN*
${toko.nama}
Tgl: ${new Date().toLocaleString(getDateLocale())}
Kasir: *${user}*
=========================
*OMZET HARI INI*
- Penjualan Jam : ${rp(omzetJual)} (${trxHari.length} trx)
- Servis Selesai: ${rp(omzetSrv)} (${srvHari.length} srv)
- Ganti Baterai : ${rp(omzetBat)} (${batHari.length} bat)
*TOTAL OMZET    : ${rp(totalOmzet)}*
=========================
*REKAP LACI KASIR*
Tunai Masuk : ${rp(d.tunaiMasuk)}
Tunai Keluar: -${rp(d.tunaiKeluar)}
*Tunai Sistem: ${rp(d.tunaiSistem)}*
*Tunai Fisik : ${rp(fisik)}*
*Status      : ${statusTeks}*
-------------------------
Non-Tunai   : ${rp(d.nonTunaiMasuk)}
Biaya MDR   : -${rp(d.mdrHari)}
${catatan ? 'Catatan     : ' + catatan + '\n' : ''}_Laporan otomatis saat tutup kasir_`;
        await openWA(toko.telp, teks);
        await kirimTelegram(teks);
      }
    }
    tarikSemuaData();
  } catch (e) { flash('Gagal menyimpan tutup kasir: ' + e.message, 'err'); }
}

// 5. BACKUP DATA (CSV EXCEL-READY & FULL JSON)
function unduhFile(namaFile, isi, mime) {
  const blob = new Blob([isi], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = namaFile; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function keCSV(headers, rows) {
  const escCsv = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return '\uFEFF' + [headers.map(escCsv).join(','), ...rows.map(r => r.map(escCsv).join(','))].join('\n');
}

function exportCSV(modul) {
  if (!isPemilik()) return flash('Hanya Pemilik yang bisa mengekspor backup data', 'err');
  const tgl = tglLokal();
  if (modul === 'jual') {
    const rows = (db.jual || []).map(t => [t.id, t.waktu, t.cust_nama || '-', t.cust_hp || '-', t.metode, t.subtotal, t.diskon, t.total, (t.items || []).map(i => `${i.nama} x${i.qty}`).join('; ')]);
    unduhFile(`Backup_Penjualan_${tgl}.csv`, keCSV(['ID', 'Waktu', 'Pembeli', 'HP', 'Metode', 'Subtotal', 'Diskon', 'Total', 'Item'], rows), 'text/csv;charset=utf-8;');
  } else if (modul === 'servis') {
    const rows = (db.servis || []).map(s => [s.id, s.waktu, s.customer, s.telp || '-', s.produk, s.keluhan || '-', s.status, s.biaya_pelanggan, s.dp || 0, s.sisa || 0, s.paid ? 'LUNAS' : 'BELUM', s.tgl_garansi_servis_sampai || '-']);
    unduhFile(`Backup_Servis_${tgl}.csv`, keCSV(['ID', 'Waktu', 'Pelanggan', 'HP', 'Produk', 'Keluhan', 'Status', 'Total', 'DP', 'Sisa', 'Lunas', 'Garansi s/d'], rows), 'text/csv;charset=utf-8;');
  } else if (modul === 'baterai') {
    const rows = (db.baterai || []).map(b => [b.id, b.tgl_ganti, b.customer, b.telp || '-', b.produk, b.tipe, b.biaya, b.jenis_klaim || 'Normal', b.tgl_expired]);
    unduhFile(`Backup_Baterai_${tgl}.csv`, keCSV(['ID', 'Tgl Ganti', 'Pelanggan', 'HP', 'Jam', 'Tipe Baterai', 'Biaya', 'Status', 'Garansi s/d'], rows), 'text/csv;charset=utf-8;');
  } else if (modul === 'kas') {
    const rows = (db.kas || []).map(k => [k.id, k.waktu, k.jenis, k.metode, k.sumber, k.nominal, k.keterangan || '-', k.ref_id || '-']);
    unduhFile(`Backup_Kas_${tgl}.csv`, keCSV(['ID', 'Waktu', 'Jenis', 'Metode', 'Sumber', 'Nominal', 'Keterangan', 'Ref ID'], rows), 'text/csv;charset=utf-8;');
  } else if (modul === 'stok') {
    const rows = kumpulkanSemuaStok().map(x => [x.label, x.nama, x.barcode, x.stok, x.beli, x.jual, x.jual - x.beli, x.stok * x.beli]);
    unduhFile(`Backup_Stok_Harga_${tgl}.csv`, keCSV(['Kategori', 'Nama Barang', 'Barcode', 'Stok', 'Harga Beli', 'Harga Jual', 'Laba/Unit', 'Nilai Modal'], rows), 'text/csv;charset=utf-8;');
  } else if (modul === 'pelanggan') {
    const rows = (db.pelanggan || []).map(p => [p.id, p.nama, p.telp || '-', p.poin || 0, p.terakhir_transaksi || '-']);
    unduhFile(`Backup_Pelanggan_${tgl}.csv`, keCSV(['ID', 'Nama', 'HP', 'Poin', 'Transaksi Terakhir'], rows), 'text/csv;charset=utf-8;');
  }
  catatLog('BACKUP_CSV', `Ekspor data CSV: ${modul}`);
  flash(`File Excel (CSV) ${modul} berhasil diunduh!`);
}

function backupSemuaJSON() {
  if (!isPemilik()) return flash('Hanya Pemilik yang bisa mengunduh backup penuh', 'err');
  const payload = { exported_at: nowISO(), toko: getToko().nama, data: db };
  const slugToko = (getToko().nama || 'POS').replace(/[^a-zA-Z0-9]+/g, '_');
  unduhFile(`Backup_Lengkap_${slugToko}_${tglLokal()}.json`, JSON.stringify(payload, null, 2), 'application/json');
  catatLog('BACKUP_FULL', 'Mengunduh backup lengkap JSON');
  flash('Backup penuh (.json) berhasil diunduh!');
}


// ==========================================================
//  FITUR V9: POS SERVIS/BATERAI, BLUETOOTH PRINTER, WA API, FORECASTING
// ==========================================================

// 1. GRID METODE PEMBAYARAN SERVIS & BATERAI
function pilihMetodeServis(metode) {
  const sel = $('metodeDpGroup'); if (sel) sel.value = metode;
  document.querySelectorAll('#payMethodGridServis .pay-btn').forEach(b => b.classList.toggle('active', b.dataset.metode === metode));
  toggleBankDp(); updateTotalGroupServis();
}

function pilihMetodeBaterai(metode) {
  const sel = $('metodeBaterai'); if (sel) sel.value = metode;
  document.querySelectorAll('#payMethodGridBaterai .pay-btn').forEach(b => b.classList.toggle('active', b.dataset.metode === metode));
  toggleBankBaterai(); updateTotalBaterai();
}

localStorage.removeItem('ta_pakai_bt');
localStorage.removeItem('ta_rawbt_aktif');

// 3. WHATSAPP GATEWAY API (FONNTE / CUSTOM)
function muatPrefApiSetting() {
  if ($('waApiAktif')) $('waApiAktif').checked = localStorage.getItem('ta_wa_api_aktif') === '1';
  if ($('tgAktif')) $('tgAktif').checked = localStorage.getItem('ta_tg_aktif') === '1';
  terapkanBahasa();
}

async function simpanWaApiConfig() {
  const aktif = !!$('waApiAktif')?.checked;
  localStorage.removeItem('ta_wa_api_token');
  localStorage.setItem('ta_wa_api_aktif', aktif ? '1' : '0');
  if (currentTenant.toko_id && isAdmin()) {
    try {
      await dbOk(supabaseClient.from('pengaturan_toko').upsert({
        toko_id: currentTenant.toko_id, wa_api_token: '', wa_api_aktif: aktif, updated_at: nowISO()
      }, { onConflict: 'toko_id' }));
    } catch (e) { console.warn('Gagal sinkron WA API ke cloud:', e.message); }
  }
  flash('Status WhatsApp API (Server Aman) disimpan!');
}

async function tesWaApi() {
  const toko = getToko();
  if (!toko.telp) return flash('Isi No WA Toko di Identitas Toko dulu', 'err');
  await openWA(toko.telp, `Tes koneksi WA API dari *${toko.nama}* berhasil! (${new Date().toLocaleString(getDateLocale())})`);
}

// 4. FORECASTING STOK (PREDIKSI STOK HABIS 30 HARI TERAKHIR)
function renderForecastStok() {
  const el = $('listForecastStok'); if (!el) return;
  const batas30 = Date.now() - (30 * 86400000);
  const keluarMap = {}; // key: tipe_id -> qty keluar 30 hari terakhir
  const addKeluar = (key, qty) => { keluarMap[key] = (keluarMap[key] || 0) + (Number(qty) || 0); };

  (db.jual || []).filter(t => t.waktu && new Date(t.waktu).getTime() >= batas30).forEach(t => {
    (t.items || []).forEach(i => addKeluar('produk_' + i.produk_id, i.qty));
  });
  (db.servis || []).filter(s => s.waktu && new Date(s.waktu).getTime() >= batas30).forEach(s => {
    (s.parts || []).forEach(p => addKeluar('sparepart_' + p.part_id, p.qty));
    (s.baterai || []).forEach(b => addKeluar('baterai_' + b.baterai_id, b.qty));
  });
  (db.baterai || []).filter(b => b.waktu && new Date(b.waktu).getTime() >= batas30).forEach(b => {
    if (b.sb_id) addKeluar('baterai_' + b.sb_id, 1);
  });

  const semua = [
    ...db.produk.map(p => ({ key: 'produk_' + p.id, label: 'JAM', cls: 'proses', nama: p.nama, stok: p.stok || 0, min: 2 })),
    ...db.sparePart.map(sp => ({ key: 'sparepart_' + sp.id, label: 'PART', cls: 'warn', nama: sp.nama, stok: sp.stok || 0, min: sp.min_stok ?? 2 })),
    ...db.stokBaterai.map(sb => ({ key: 'baterai_' + sb.id, label: 'BAT', cls: 'ok', nama: 'Baterai ' + sb.tipe, stok: sb.stok || 0, min: sb.min_stok ?? 5 }))
  ];

  const hasil = semua.map(item => {
    const keluar30 = keluarMap[item.key] || 0;
    const perHari = keluar30 / 30;
    const estimasiHari = perHari > 0 ? Math.floor(item.stok / perHari) : (item.stok <= item.min ? 0 : 999);
    const targetStok30 = Math.max(item.min * 2, Math.ceil(keluar30 * 1.2));
    const saranBeli = Math.max(0, targetStok30 - item.stok);
    return { ...item, keluar30, estimasiHari, saranBeli };
  })
  .filter(x => x.keluar30 > 0 || x.stok <= x.min)
  .sort((a, b) => a.estimasiHari - b.estimasiHari)
  .slice(0, 15);

  if (!hasil.length) {
    el.innerHTML = '<div class="empty">Belum cukup data transaksi 30 hari terakhir untuk prediksi stok.</div>';
    return;
  }

    const _pLang = (typeof _getWaLang === 'function') ? _getWaLang() : 'id';
  const _uTxt = ({ id: 'unit', en: 'pcs', zh: '件' })[_pLang] || 'unit';
  const _hLagi = ({ id: 'hari lagi', en: 'days left', zh: '天后售罄' })[_pLang] || 'hari lagi';
  const _h90 = ({ id: '> 90 hari', en: '> 90 days', zh: '> 90 天' })[_pLang] || '> 90 hari';
  const _habis = ({ id: 'HABIS', en: 'OUT OF STOCK', zh: '已售罄' })[_pLang] || 'HABIS';
  const _cukup = ({ id: 'Cukup', en: 'Sufficient', zh: '充足' })[_pLang] || 'Cukup';

  el.innerHTML = hasil.map(x => {
    const kritis = x.estimasiHari <= 7;
    const waspada = !kritis && x.estimasiHari <= 14;
    const badgeSt = kritis ? '<span class="badge danger">🚨 KRITIS</span>' : (waspada ? '<span class="badge warn">⚠️ SEGERA RESTOCK</span>' : '<span class="badge ok">✅ AMAN</span>');
    const teksHari = x.estimasiHari >= 999 ? _h90 : (x.stok === 0 ? _habis : `~${x.estimasiHari} ${_hLagi}`);
    return `<div class="item-card ${kritis ? 'low-stock' : ''}">
      <div class="ic-head">
        <div>
          <span class="badge ${x.cls}" style="margin-right:4px;">${x.label}</span>${badgeSt}
          <div class="ic-title" style="margin-top:4px;">${esc(x.nama)}</div>
        </div>
        <div class="ic-stock ${kritis ? 'low' : ''}">Stok: ${x.stok}</div>
      </div>
      <div class="ic-grid">
        <div class="ic-cell"><span class="ic-lbl">Keluar (30 Hari)</span><span class="ic-val">${x.keluar30} ${_uTxt}</span></div>
        <div class="ic-cell"><span class="ic-lbl">Estimasi Habis</span><span class="ic-val ${kritis ? 'danger' : ''}">${teksHari}</span></div>
        <div class="ic-cell" style="grid-column:span 2;border-top:1px dashed #cbd5e1;padding-top:6px;flex-direction:row;justify-content:space-between;align-items:center;">
          <span class="ic-lbl">Rekomendasi Beli (Stok 30 Hari)</span>
          <span class="ic-val ok">${x.saranBeli > 0 ? '+' + x.saranBeli + ' ' + _uTxt : _cukup}</span>
        </div>
      </div>
    </div>`;
  }).join('');
}

// ==========================================================
//  FITUR V11: TANDA TANGAN DIGITAL PENGAMBILAN SERVIS & AUTO-WA
// ==========================================================
function bukaModalAmbilServis(id) {
  const s = db.servis.find(x => x.id === id);
  if (!s) return;

  const rawLang = (localStorage.getItem('ta_lang') || 'id').toLowerCase();
  const lang = rawLang.startsWith('zh') ? 'zh' : (rawLang.startsWith('en') ? 'en' : 'id');

  const T = {
    id: {
      errUnpaid: 'Lunasi sisa tagihan dulu sebelum jam diambil.',
      title: '🔐 Serah Terima Ketat Pengambilan',
      noSrv: 'No Servis', total: 'Total', lunas: 'LUNAS', pemilik: 'Pemilik', barang: 'Barang',
      siapa: 'Siapa yang Mengambil? *',
      mPemilik: '👤 Pemilik', mSaudara: '👥 Saudara', mKurir: '🛵 Kurir',
      lblNama: 'Nama Penerima Barang *', phNama: 'Nama yang mengambil barang',
      lblHub: 'Hubungan dengan Pemilik *', phHub: 'Contoh: Istri / Adik / Anak / Staf',
      lblResi: 'Ekspedisi / No. Resi / Plat *', phResi: 'Contoh: GoSend Instant / Grab / JNE - Resi...',
      otpTitle: '🔐 Verifikasi PIN OTP 4 Digit ke WA Pemilik',
      btnKirimOtp: '📲 Kirim PIN WA', sending: 'Mengirim...',
      phOtp: 'PIN 4 digit', btnCekOtp: 'Cek PIN',
      otpInit: 'Wajib verifikasi PIN yang dikirim ke WA pemilik sebelum serah terima.',
      otpSent: t => `✅ PIN 4 digit dikirim ke WA ${t || 'pemilik'} (berlaku 15 menit).`,
      otpSentFlash: 'PIN OTP dikirim ke WA pemilik',
      otpOk: '✅ PIN terverifikasi! Serah terima diizinkan.',
      otpOkFlash: 'PIN OTP valid',
      otpErrSend: 'Gagal kirim PIN: ',
      errNamaDulu: 'Isi nama saudara/kurir terlebih dahulu sebelum kirim PIN',
      bypassAdmin: 'Override Pemilik (HP pemilik tidak aktif / darurat)',
      fotoOpt: 'Bukti Foto Serah Terima (Opsional)',
      fotoRec: 'Bukti Foto Serah Terima / KTP (Disarankan)',
      fotoReq: 'Bukti Foto Unit & Kurir (Wajib) *',
      fotoUp: 'Mengunggah foto bukti...', fotoOk: '✅ Foto bukti terupload', fotoErr: 'Gagal upload foto: ',
      ttdPemilik: 'Tanda Tangan Penerima *',
      ttdWakil: 'Tanda Tangan Saudara/Wakil *',
      ttdKurir: 'Tanda Tangan Kurir (Opsional)',
      hintFoot: 'Struk dicetak & WA bukti serah terima dikirim ke pemilik.',
      btnUlang: '🧹 Ulangi', btnBatal: 'Batal', btnSubmit: '✅ Konfirmasi, Cetak & WA', saving: 'Menyimpan...',
      errNama: 'Nama penerima wajib diisi',
      errHub: 'Hubungan saudara/wakil wajib diisi',
      errResi: 'Info ekspedisi / resi / plat kurir wajib diisi',
      errFotoKurir: 'Bukti foto unit & kurir wajib diunggah',
      errOtpReq: 'Verifikasi PIN OTP 4 digit dari WA pemilik terlebih dahulu',
      errTtd: 'Penerima wajib tanda tangan di kotak terlebih dahulu',
      okSaved: '✅ Servis resmi diambil! Mencetak struk & mengirim WA...',
      errSave: 'Gagal menyimpan bukti pengambilan: '
    },
    en: {
      errUnpaid: 'Please settle the remaining balance before pickup.',
      title: '🔐 Strict Pickup Handover',
      noSrv: 'Service ID', total: 'Total', lunas: 'PAID', pemilik: 'Owner', barang: 'Watch',
      siapa: 'Who is Picking Up? *',
      mPemilik: '👤 Owner', mSaudara: '👥 Relative', mKurir: '🛵 Courier',
      lblNama: 'Recipient Name *', phNama: 'Name of person picking up',
      lblHub: 'Relationship to Owner *', phHub: 'e.g. Spouse / Sibling / Child / Staff',
      lblResi: 'Courier / Tracking No. / Plate *', phResi: 'e.g. GoSend / Grab / JNE - Tracking...',
      otpTitle: '🔐 4-Digit WA OTP PIN Verification to Owner',
      btnKirimOtp: '📲 Send WA PIN', sending: 'Sending...',
      phOtp: '4-digit PIN', btnCekOtp: 'Verify PIN',
      otpInit: 'PIN verification sent to owner WA is required before handover.',
      otpSent: t => `✅ 4-digit PIN sent to WA ${t || 'owner'} (valid 15 mins).`,
      otpSentFlash: 'OTP PIN sent to owner WA',
      otpOk: '✅ PIN verified! Handover authorized.',
      otpOkFlash: 'OTP PIN valid',
      otpErrSend: 'Failed to send PIN: ',
      errNamaDulu: 'Enter representative/courier name first before sending PIN',
      bypassAdmin: 'Owner Override (Owner phone off / emergency)',
      fotoOpt: 'Handover Proof Photo (Optional)',
      fotoRec: 'Handover / ID Proof Photo (Recommended)',
      fotoReq: 'Watch & Courier Proof Photo (Required) *',
      fotoUp: 'Uploading proof photo...', fotoOk: '✅ Proof photo uploaded', fotoErr: 'Photo upload failed: ',
      ttdPemilik: 'Recipient Signature *',
      ttdWakil: 'Representative Signature *',
      ttdKurir: 'Courier Signature (Optional)',
      hintFoot: 'Receipt will be printed & WA handover proof sent to owner.',
      btnUlang: '🧹 Clear', btnBatal: 'Cancel', btnSubmit: '✅ Confirm, Print & WA', saving: 'Saving...',
      errNama: 'Recipient name is required',
      errHub: 'Relationship to owner is required',
      errResi: 'Courier / tracking / plate info is required',
      errFotoKurir: 'Proof photo of watch & courier is required',
      errOtpReq: 'Please verify the 4-digit OTP PIN from owner WA first',
      errTtd: 'Recipient signature is required',
      okSaved: '✅ Watch handed over! Printing receipt & sending WA...',
      errSave: 'Failed to save handover proof: '
    },
    zh: {
      errUnpaid: '取表前请先结清余款。',
      title: '🔐 严格取表交接确认',
      noSrv: '维修单号', total: '总额', lunas: '已结清', pemilik: '表主', barang: '手表',
      siapa: '取表人身份 *',
      mPemilik: '👤 本人', mSaudara: '👥 亲友代领', mKurir: '🛵 快递/跑腿',
      lblNama: '领表人姓名 *', phNama: '请输入取表人姓名',
      lblHub: '与表主关系 *', phHub: '例如：配偶 / 兄弟姐妹 / 子女 / 员工',
      lblResi: '快递公司 / 单号 / 车牌 *', phResi: '例如：GoSend / Grab / 顺丰单号...',
      otpTitle: '🔐 向表主 WhatsApp 发送 4 位取表验证码',
      btnKirimOtp: '📲 发送验证码', sending: '发送中...',
      phOtp: '4位验证码', btnCekOtp: '验证',
      otpInit: '交接前必须验证发送至表主 WhatsApp 的 4 位验证码。',
      otpSent: t => `✅ 4位验证码已发送至 ${t || '表主'}（15分钟内有效）。`,
      otpSentFlash: '验证码已发送至表主 WhatsApp',
      otpOk: '✅ 验证码通过！允许交接。',
      otpOkFlash: '验证码有效',
      otpErrSend: '发送验证码失败：',
      errNamaDulu: '发送验证码前请先填写代领人/快递员姓名',
      bypassAdmin: '店主特批（表主手机关机/紧急情况）',
      fotoOpt: '交接凭证照片（选填）',
      fotoRec: '交接/证件凭证照片（建议）',
      fotoReq: '手表与快递员交接照片（必填）*',
      fotoUp: '正在上传凭证照片...', fotoOk: '✅ 凭证照片已上传', fotoErr: '照片上传失败：',
      ttdPemilik: '领表人签名 *',
      ttdWakil: '代领人签名 *',
      ttdKurir: '快递员签名（选填）',
      hintFoot: '确认后将自动打印凭据并向表主发送 WhatsApp 交接通知。',
      btnUlang: '🧹 重签', btnBatal: '取消', btnSubmit: '✅ 确认、打印并发送 WA', saving: '保存中...',
      errNama: '请填写领表人姓名',
      errHub: '请填写与表主的关系',
      errResi: '请填写快递/单号/车牌信息',
      errFotoKurir: '必须上传手表与快递员的交接照片',
      errOtpReq: '请先验证表主 WhatsApp 收到的 4 位验证码',
      errTtd: '请先在签名框内签名',
      okSaved: '✅ 已完成取表交接！正在打印凭据并发送 WA...',
      errSave: '保存交接记录失败：'
    }
  }[lang];

  if (!s.paid && s.sisa > 0) return flash(T.errUnpaid, 'err');

  let ov = $('modalAmbilServis'); if (ov) ov.remove();
  ov = document.createElement('div');
  ov.id = 'modalAmbilServis';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.84);z-index:9800;overflow-y:auto;padding:14px;';

  const isPrivileged = typeof isPemilik === 'function' && isPemilik();

  ov.innerHTML = `
    <div style="background:#fff;color:#0f172a;border:2px solid #0f1f3d;border-radius:14px;max-width:490px;width:100%;margin:2vh auto;padding:16px;box-shadow:0 14px 36px rgba(0,0,0,.5);">
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #e2e8f0;padding-bottom:8px;margin-bottom:10px;">
        <h3 style="margin:0;border:none;padding:0;color:#0f1f3d;font-size:15px;">${T.title}</h3>
        <button type="button" class="btn-sm ghost" onclick="$('modalAmbilServis').remove()">✕</button>
      </div>

      <div style="font-size:12.5px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:9px 11px;margin-bottom:11px;line-height:1.45;">
        <b>${T.noSrv}:</b> ${esc(s.id)} &nbsp;•&nbsp; <b>${T.total}:</b> ${rp(s.biaya_pelanggan)} <span class="badge ok">${T.lunas}</span><br>
        <b>${T.pemilik}:</b> ${esc(s.customer)} ${s.telp ? '(' + esc(s.telp) + ')' : ''}<br>
        <b>${T.barang}:</b> ${esc(s.produk)}
      </div>

      <label style="font-size:12px;font-weight:700;display:block;margin-bottom:5px;">${T.siapa}</label>
      <div id="modeAmbilGroup" style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:11px;">
        <button type="button" class="btn-sm" data-mode="pemilik" style="padding:8px 6px;font-weight:700;border:1.5px solid #0f1f3d;background:#0f1f3d;color:#fff;border-radius:8px;cursor:pointer;">${T.mPemilik}</button>
        <button type="button" class="btn-sm" data-mode="saudara" style="padding:8px 6px;font-weight:700;border:1.5px solid #cbd5e1;background:#fff;color:#0f172a;border-radius:8px;cursor:pointer;">${T.mSaudara}</button>
        <button type="button" class="btn-sm" data-mode="kurir" style="padding:8px 6px;font-weight:700;border:1.5px solid #cbd5e1;background:#fff;color:#0f172a;border-radius:8px;cursor:pointer;">${T.mKurir}</button>
      </div>

      <label id="lblTtdPenerima" style="font-size:12px;font-weight:700;">${T.lblNama}</label>
      <input id="ttdPenerima" value="${esc(s.customer || '')}" placeholder="${esc(T.phNama)}" style="margin-bottom:8px;">

      <div id="boxDetailWakil" style="display:none;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:9px;margin-bottom:10px;">
        <div id="rowHubungan" style="margin-bottom:7px;">
          <label style="font-size:11.5px;font-weight:700;">${T.lblHub}</label>
          <input id="ambilHubungan" placeholder="${esc(T.phHub)}" style="margin-top:3px;">
        </div>
        <div id="rowResiKurir" style="display:none;margin-bottom:7px;">
          <label style="font-size:11.5px;font-weight:700;">${T.lblResi}</label>
          <input id="ambilResi" placeholder="${esc(T.phResi)}" style="margin-top:3px;">
        </div>

        <div style="border-top:1px dashed #cbd5e1;padding-top:8px;margin-top:6px;">
          <div style="font-size:11.5px;font-weight:700;color:#991b1b;margin-bottom:5px;">${T.otpTitle}</div>
          <div style="display:flex;gap:6px;align-items:center;margin-bottom:6px;">
            <button type="button" class="btn-sm" id="btnKirimOtpAmbil" style="background:#0284c7;color:#fff;border:none;border-radius:7px;padding:7px 10px;font-weight:700;cursor:pointer;white-space:nowrap;">${T.btnKirimOtp}</button>
            <input id="inputOtpAmbil" type="tel" maxlength="4" placeholder="${esc(T.phOtp)}" style="width:105px;padding:6px 8px;border:1px solid #94a3b8;border-radius:7px;font-weight:700;letter-spacing:2px;text-align:center;">
            <button type="button" class="btn-sm ok" id="btnCekOtpAmbil" style="padding:7px 10px;border-radius:7px;font-weight:700;cursor:pointer;white-space:nowrap;">${T.btnCekOtp}</button>
          </div>
          <div id="statusOtpAmbil" style="font-size:11.5px;color:#64748b;">${T.otpInit}</div>
          ${isPrivileged ? `
            <label style="display:flex;align-items:center;gap:6px;margin-top:6px;font-size:11.5px;color:#7c2d12;font-weight:600;cursor:pointer;">
              <input type="checkbox" id="chkBypassOtpAdmin" style="width:15px;height:15px;">
              <span>${T.bypassAdmin}</span>
            </label>` : ''}
        </div>
      </div>

      <div id="boxFotoBuktiAmbil" style="margin-bottom:10px;">
        <label id="lblFotoBuktiAmbil" style="font-size:12px;font-weight:700;display:block;margin-bottom:4px;">${T.fotoOpt}</label>
        <input type="file" id="fileFotoAmbil" accept="image/*" capture="environment" style="font-size:12px;">
        <div id="infoFotoAmbil" style="font-size:11px;color:#15803d;margin-top:3px;"></div>
      </div>

      <label id="lblKanvasTtd" style="font-size:12px;font-weight:700;">${T.ttdPemilik}</label>
      <div style="border:2px dashed #64748b;border-radius:10px;background:#ffffff;overflow:hidden;margin-bottom:6px;">
        <canvas id="ttdCanvas" width="400" height="150" style="width:100%;height:150px;display:block;touch-action:none;cursor:crosshair;"></canvas>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <span style="font-size:11px;color:#64748b;">${T.hintFoot}</span>
        <button type="button" class="btn-sm ghost" id="btnHapusTtd" style="flex-shrink:0;">${T.btnUlang}</button>
      </div>

      <div style="display:flex;gap:8px;">
        <button type="button" class="btn ghost" onclick="$('modalAmbilServis').remove()" style="flex:0.8;">${T.btnBatal}</button>
        <button type="button" class="btn ok" id="btnSubmitTtd" style="flex:1.5;">${T.btnSubmit}</button>
      </div>
    </div>`;
  document.body.appendChild(ov);

  let modeAmbil = 'pemilik';
  let otpTerverifikasi = false;
  let fotoAmbilUrl = '';

  const setMode = m => {
    modeAmbil = m;
    otpTerverifikasi = false;
    $('statusOtpAmbil').textContent = T.otpInit;
    $('statusOtpAmbil').style.color = '#64748b';

    ov.querySelectorAll('#modeAmbilGroup button').forEach(b => {
      const aktif = b.dataset.mode === m;
      b.style.background = aktif ? '#0f1f3d' : '#fff';
      b.style.color = aktif ? '#fff' : '#0f172a';
      b.style.borderColor = aktif ? '#0f1f3d' : '#cbd5e1';
    });

    const inpPenerima = $('ttdPenerima');
    if (m === 'pemilik') {
      inpPenerima.value = s.customer || '';
      $('boxDetailWakil').style.display = 'none';
      $('lblFotoBuktiAmbil').textContent = T.fotoOpt;
      $('lblKanvasTtd').textContent = T.ttdPemilik;
    } else if (m === 'saudara') {
      if (inpPenerima.value.trim() === (s.customer || '').trim()) inpPenerima.value = '';
      $('boxDetailWakil').style.display = 'block';
      $('rowHubungan').style.display = 'block';
      $('rowResiKurir').style.display = 'none';
      $('lblFotoBuktiAmbil').textContent = T.fotoRec;
      $('lblKanvasTtd').textContent = T.ttdWakil;
    } else {
      if (inpPenerima.value.trim() === (s.customer || '').trim()) inpPenerima.value = '';
      $('boxDetailWakil').style.display = 'block';
      $('rowHubungan').style.display = 'none';
      $('rowResiKurir').style.display = 'block';
      $('lblFotoBuktiAmbil').textContent = T.fotoReq;
      $('lblKanvasTtd').textContent = T.ttdKurir;
    }
  };

  ov.querySelectorAll('#modeAmbilGroup button').forEach(b => {
    b.onclick = () => setMode(b.dataset.mode);
  });

  $('fileFotoAmbil').onchange = async e => {
    const f = e.target.files?.[0];
    if (!f) return;
    $('infoFotoAmbil').textContent = T.fotoUp;
    $('infoFotoAmbil').style.color = '#475569';
    try {
      const fd = new FormData();
      fd.append('file', f);
      fd.append('upload_preset', 'horopos_produk');
      const res = await fetch('https://api.cloudinary.com/v1_1/sz9gm896/image/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || t3('Upload gagal', 'Upload failed', '上传失败'));
      fotoAmbilUrl = data.secure_url.replace('/upload/', '/upload/q_auto,f_auto/');
      $('infoFotoAmbil').textContent = T.fotoOk;
      $('infoFotoAmbil').style.color = '#15803d';
    } catch (err) {
      fotoAmbilUrl = '';
      $('infoFotoAmbil').textContent = T.fotoErr + err.message;
      $('infoFotoAmbil').style.color = '#dc2626';
    }
  };

  const panggilOtpFn = async payload => {
    const { data: sesi } = await supabaseClient.auth.getSession();
    const token = sesi?.session?.access_token;
    const res = await fetch(`${supabaseClient.supabaseUrl}/functions/v1/otp-ambil-servis`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': supabaseClient.supabaseKey,
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
      },
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (!res.ok || !json.ok) throw new Error(json.error || 'OTP Error');
    return json;
  };

  $('btnKirimOtpAmbil').onclick = async () => {
    const namaPengambil = ($('ttdPenerima')?.value || '').trim();
    if (!namaPengambil) return flash(T.errNamaDulu, 'err');
    const btnOtp = $('btnKirimOtpAmbil');
    btnOtp.disabled = true;
    btnOtp.textContent = T.sending;
    try {
      const r = await panggilOtpFn({
        action: 'kirim_otp',
        servis_id: s.id,
        jenis_ambil: modeAmbil,
        pengambil_nama: namaPengambil,
        lang
      });
      $('statusOtpAmbil').textContent = T.otpSent(r.masked_telp);
      $('statusOtpAmbil').style.color = '#15803d';
      flash(T.otpSentFlash);
    } catch (err) {
      $('statusOtpAmbil').textContent = '❌ ' + err.message;
      $('statusOtpAmbil').style.color = '#dc2626';
      flash(T.otpErrSend + err.message, 'err');
    } finally {
      btnOtp.disabled = false;
      btnOtp.textContent = T.btnKirimOtp;
    }
  };

  $('btnCekOtpAmbil').onclick = async () => {
    const kode = ($('inputOtpAmbil')?.value || '').trim();
    const btnCek = $('btnCekOtpAmbil');
    btnCek.disabled = true;
    try {
      await panggilOtpFn({ action: 'verifikasi_otp', servis_id: s.id, kode });
      otpTerverifikasi = true;
      $('statusOtpAmbil').textContent = T.otpOk;
      $('statusOtpAmbil').style.color = '#15803d';
      flash(T.otpOkFlash);
    } catch (err) {
      otpTerverifikasi = false;
      $('statusOtpAmbil').textContent = '❌ ' + err.message;
      $('statusOtpAmbil').style.color = '#dc2626';
      flash(err.message, 'err');
    } finally {
      btnCek.disabled = false;
    }
  };

  const canvas = $('ttdCanvas');
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  let drawing = false;
  let hasSigned = false;

  const getPos = e => {
    const rect = canvas.getBoundingClientRect();
    const pt = e.touches ? e.touches[0] : e;
    return {
      x: (pt.clientX - rect.left) * (canvas.width / rect.width),
      y: (pt.clientY - rect.top) * (canvas.height / rect.height)
    };
  };

  const startDraw = e => {
    e.preventDefault();
    drawing = true;
    hasSigned = true;
    const pos = getPos(e);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
  };
  const moveDraw = e => {
    if (!drawing) return;
    e.preventDefault();
    const pos = getPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  };
  const endDraw = e => {
    if (!drawing) return;
    e.preventDefault();
    drawing = false;
    ctx.closePath();
  };

  canvas.addEventListener('mousedown', startDraw);
  canvas.addEventListener('mousemove', moveDraw);
  window.addEventListener('mouseup', endDraw);
  canvas.addEventListener('touchstart', startDraw, { passive: false });
  canvas.addEventListener('touchmove', moveDraw, { passive: false });
  canvas.addEventListener('touchend', endDraw, { passive: false });

  $('btnHapusTtd').onclick = () => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    hasSigned = false;
  };

  $('btnSubmitTtd').onclick = async () => {
    const namaInput = ($('ttdPenerima')?.value || '').trim();
    if (!namaInput) return flash(T.errNama, 'err');

    let labelPenerima = namaInput;
    if (modeAmbil === 'saudara') {
      const hub = ($('ambilHubungan')?.value || '').trim();
      if (!hub) return flash(T.errHub, 'err');
      labelPenerima = `${namaInput} (${hub})`;
    } else if (modeAmbil === 'kurir') {
      const resi = ($('ambilResi')?.value || '').trim();
      if (!resi) return flash(T.errResi, 'err');
      if (!fotoAmbilUrl) return flash(T.errFotoKurir, 'err');
      labelPenerima = `${namaInput} - ${resi}`;
    }

    if (modeAmbil !== 'pemilik') {
      const bypass = isPrivileged && !!$('chkBypassOtpAdmin')?.checked;
      if (!otpTerverifikasi && !bypass) {
        return flash(T.errOtpReq, 'err');
      }
    }

    if (modeAmbil !== 'kurir' && !hasSigned) {
      return flash(T.errTtd, 'err');
    }

    const btn = $('btnSubmitTtd');
    btn.disabled = true;
    btn.textContent = T.saving;

    const ttdDataUrl = hasSigned ? canvas.toDataURL('image/png') : '';
    const waktuAmbil = nowISO();
    const kasir = sessionStorage.getItem('ta_user') || 'admin';

    try {
      const updateData = {
        status: 'diambil',
        tgl_diambil: waktuAmbil,
        ttd_ambil: ttdDataUrl,
        diambil_oleh: labelPenerima,
        diserahkan_oleh: kasir,
        jenis_ambil: modeAmbil,
        foto_ambil: fotoAmbilUrl || null
      };
      await dbOk(supabaseClient.from('servis').update(updateData).eq('id', id));
      await catatLog('AMBIL_SERVIS', `Servis ${s.id} diambil [${modeAmbil}] oleh ${labelPenerima} (diserahkan ${kasir})`);

      let notifServerOk = false;
      try {
        await panggilOtpFn({
          action: 'kirim_notif_ambil',
          servis_id: s.id,
          diambil_oleh: labelPenerima,
          foto_ambil: fotoAmbilUrl,
          lang
        });
        notifServerOk = true;
      } catch (errNotif) {
        console.error('Notif bukti serah terima gagal:', errNotif);
      }

      Object.assign(s, updateData);
      $('modalAmbilServis')?.remove();
      flash(T.okSaved);

      try { cetakStrukServis(id); } catch (e) { console.error(e); }
      if (!notifServerOk && s.telp) {
        try { await waServisDiambil(id); } catch (e) { console.error(e); }
      }
      tarikSemuaData();

    } catch (e) {
      btn.disabled = false;
      btn.textContent = T.btnSubmit;
      flash(T.errSave + e.message, 'err');
    }
  };
}

async function waServisDiambil(id) {
  const s = db.servis.find(x => x.id === id);
  if (!s || !s.telp) return;
  const lang = _getWaLang();
  const waktu = new Date(s.tgl_diambil || Date.now()).toLocaleString('id-ID');
  const T = {
    id: { judul: 'BUKTI PENGAMBILAN', no: 'No', unit: 'Unit', oleh: 'Penerima', wkt: 'Waktu', note: 'Terima kasih. Simpan pesan ini sebagai bukti pengambilan & garansi.' },
    en: { judul: 'PICKUP RECEIPT', no: 'ID', unit: 'Watch', oleh: 'Recipient', wkt: 'Time', note: 'Thank you. Please keep this message as proof of pickup & warranty.' },
    zh: { judul: '取表凭证', no: '单号', unit: '手表', oleh: '领表人', wkt: '时间', note: '感谢信任，请保留此消息作为取表及保修凭证。' }
  }[lang];
  const text =
    _waHeader(T.judul) +
    `• *${T.no}:* ${s.id}\n` +
    `• *${T.unit}:* ${s.produk}\n` +
    `• *${T.oleh}:* ${s.diambil_oleh || s.customer}\n` +
    `• *${T.wkt}:* ${waktu}\n\n` +
    `_${T.note}_`;
  openWA(s.telp, text);
}

function lihatBuktiAmbil(id) {
  const s = db.servis.find(x => x.id === id);
  if (!s) return;
  let ov = $('modalBuktiAmbil'); if (ov) ov.remove();
  ov = document.createElement('div');
  ov.id = 'modalBuktiAmbil';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.82);z-index:9800;overflow-y:auto;padding:16px;';
  const ttdHtml = (s.ttd_ambil && LOGO_VALID.test(s.ttd_ambil))
    ? `<img src="${s.ttd_ambil}" style="width:100%;max-height:180px;object-fit:contain;border:1.5px solid #cbd5e1;border-radius:10px;background:#fff;">`
    : `<div class="empty">${t3('Tidak ada gambar tanda tangan.', 'No signature image.', '暂无签名图片。')}</div>`;
  ov.innerHTML = `
    <div style="background:#fff;color:#0f172a;border:2px solid #15803d;border-radius:14px;max-width:440px;width:100%;margin:5vh auto;padding:18px;box-shadow:0 12px 30px rgba(0,0,0,.45);">
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #e2e8f0;padding-bottom:8px;margin-bottom:12px;">
        <h3 style="margin:0;border:none;padding:0;color:#15803d;">✅ ${t3('Bukti Pengambilan Servis', 'Service Pickup Proof', '维修取件凭证')}</h3>
        <button type="button" class="btn-sm ghost" onclick="$('modalBuktiAmbil').remove()">✕</button>
      </div>
      <div style="font-size:13px;line-height:1.6;margin-bottom:12px;">
        <b>${t3('No Servis', 'Service ID', '维修单号')}:</b> ${esc(s.id)}<br>
        <b>${t3('Pelanggan', 'Customer', '客户')}:</b> ${esc(s.customer)}<br>
        <b>${t3('Barang', 'Item', '手表')}:</b> ${esc(s.produk)}<br>
        <b>${t3('Waktu Diambil', 'Picked Up At', '取件时间')}:</b> ${s.tgl_diambil ? new Date(s.tgl_diambil).toLocaleString(getDateLocale()) : '-'}<br>
        <b>${t3('Diterima Oleh', 'Received By', '领件人')}:</b> ${esc(s.diambil_oleh || s.customer)}<br>
        <b>${t3('Diserahkan Oleh', 'Handed Over By', '经手人')}:</b> ${esc(s.diserahkan_oleh || '-')}
      </div>
      <label>${t3('Tanda Tangan Penerima:', 'Recipient Signature:', '领件人签名：')}</label>
      ${ttdHtml}
      <div style="display:flex;gap:8px;margin-top:12px;">
        <button type="button" class="btn blue" onclick="cetakStrukServis('${esc(s.id)}')">🖨️ ${t3('Cetak Ulang Struk', 'Reprint Receipt', '补打小票')}</button>
        ${s.telp ? `<button type="button" class="btn ok" onclick="waServisDiambil('${esc(s.id)}')">📲 Kirim Ulang WA</button>` : ''}
      </div>
    </div>`;
  document.body.appendChild(ov);
}


// ==========================================================
//  FITUR V13: TAB SETTING RAPI, TELEGRAM BOT, & MULTI-BAHASA
// ==========================================================

function gantiTabSetting(tab) {
  ['identitas', 'garansi', 'notif', 'perangkat', 'sistem'].forEach(t => {
    const el = $('stab_' + t);
    if (el) el.style.display = (t === tab) ? 'block' : 'none';
  });
  document.querySelectorAll('#settingTabs .status-pill-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.stab === tab);
  });
}

async function simpanTgConfig() {
  const aktif = !!$('tgAktif')?.checked;
  localStorage.removeItem('ta_tg_token');
  localStorage.setItem('ta_tg_aktif', aktif ? '1' : '0');
  if (currentTenant.toko_id && isAdmin()) {
    try {
      await dbOk(supabaseClient.from('pengaturan_toko').upsert({
        toko_id: currentTenant.toko_id, tg_bot_token: '', tg_aktif: aktif, updated_at: nowISO()
      }, { onConflict: 'toko_id' }));
    } catch (e) { console.warn('Gagal sinkron Telegram ke cloud:', e.message); }
  }
  flash('Status Telegram Bot (Server Aman) disimpan!');
}

async function kirimTelegram(text) {
  const aktif = localStorage.getItem('ta_tg_aktif') === '1';
  if (!aktif || !text) return false;

  const cleanText = text.replace(/\*/g, '');
  const finalText = typeof terjemahkanTeks === 'function' ? terjemahkanTeks(cleanText) : cleanText;

  try {
    const { data, error } = await supabaseClient.functions.invoke('kirim-notif-aman', {
      body: { channel: 'telegram', message: finalText }
    });
    return !error && !!data?.ok;
  } catch (e) {
    console.warn('Telegram gagal:', e);
    return false;
  }
}

async function tesTgBot() {
  const toko = getToko();
  try {
    flash('📤 Menguji koneksi Telegram via Server...', 'ok');
    const { data, error } = await supabaseClient.functions.invoke('kirim-notif-aman', {
      body: {
        channel: 'telegram',
        message: `✈️ Tes koneksi Telegram Bot (Server Aman) dari ${toko.nama} BERHASIL! (${new Date().toLocaleString(getDateLocale())})`
      }
    });
    if (!error && data?.ok) flash('✅ Pesan tes berhasil terkirim ke Telegram!');
    else flash('Gagal kirim Telegram. Cek Secrets di Supabase.', 'err');
  } catch (e) { flash('Error Telegram: ' + e.message, 'err'); }
}


async function setBahasa(lang) {
  if (!['id', 'en', 'zh'].includes(lang)) return;
  localStorage.setItem('ta_lang', lang);
  if (isPemilik() && currentTenant.toko_id) {
    try {
      await supabaseClient.from('settings').upsert(
        { toko_id: currentTenant.toko_id, id: 'toko', bahasa_default: lang },
        { onConflict: 'toko_id,id' }
      );
    } catch (e) {}
  }
  location.reload();
}

function terapkanBahasa() {
  const lang = localStorage.getItem('ta_lang') || 'id';
  ['id', 'en', 'zh'].forEach(l => {
    const b = $('btnLang_' + l);
    if (b) b.classList.toggle('active-tap', l === lang);
  });

  // 0. Khusus tombol Login agar "Masuk" -> "Sign In" (tidak bentrok dengan filter Kas "Masuk" -> "In")
  const btnLogin = document.querySelector('#loginOverlay button');
  if (btnLogin) {
    btnLogin.textContent = lang === 'en' ? 'Sign In' : (lang === 'zh' ? '登录' : 'Masuk');
  }

  if (typeof updateTombolModeHapus === 'function') updateTombolModeHapus();

  // 1. Terjemahkan elemen teks daun saja (JANGAN pernah menimpa container yang berisi div/button/h3/p)
  const selectors = 'h2, h3, h4, label, label span, th, td, option, button, p, .lbl, .ic-lbl, .ic-val, .badge, .empty, .hdr-sub, summary, #btStatusText, .cart-total span:first-child, #quickBateraiBtns span, #quickBateraiEceranBtns span, #cardKasKecilKasir div > div:first-child, #cardIsiKasKecilAdmin div > div, #kartuLogoToko div, #previewLogoToko span, section > div:first-child > div:first-child, #cardAuditBarang > div:last-child, #modalShiftClosing span';
  document.querySelectorAll(selectors).forEach(el => {
    if (el.id && (el.id.startsWith('btnLang_') || el.id.endsWith('_lbl') || el.id === 'btnModeHapus')) return;
    if (el.dataset && el.dataset.i18nSkip === '1') return;
    if (el === btnLogin) return;

    // Khusus label yang berisi checkbox + teks (mis. "Pilih Semua") atau td dengan #nr_bank_note ("Saldo Bank")
    if ((el.tagName === 'LABEL' && el.querySelector('input[type="checkbox"]')) || (el.tagName === 'TD' && el.querySelector('#nr_bank_note'))) {
      const textNode = Array.from(el.childNodes).find(n => n.nodeType === 3 && n.textContent.trim());
      if (textNode) {
        if (!el.dataset.i18nOrig) el.dataset.i18nOrig = textNode.textContent.trim();
        textNode.textContent = (el.tagName === 'LABEL' ? ' ' : '') + terjemahkanTeks(el.dataset.i18nOrig, lang);
      }
      return;
    }

    // Khusus paragraf Kelola User (Mode Cloud) di Setting
    if (el.tagName === 'P' && el.textContent.includes('Dashboard Supabase')) {
      if (!el.dataset.i18nOrigHtml) el.dataset.i18nOrigHtml = el.innerHTML;
      if (lang === 'en') {
        el.innerHTML = 'Adding or removing users (Admin, Cashier, Owner) is done via the Supabase Dashboard.<br><br>Open <b>Authentication -&gt; Users -&gt; Add User</b> in your Supabase dashboard.<br>After creating a user in Supabase Auth, link the <b>User UID</b> to the <b>profil_user</b> table with the matching <b>toko_id</b> &amp; <b>role</b> (pemilik/admin/kasir).';
      } else if (lang === 'zh') {
        el.innerHTML = '添加或删除用户（管理员、收银员、店主）请通过 Supabase 控制台进行。<br><br>在 Supabase 控制台打开 <b>Authentication -&gt; Users -&gt; Add User</b>。<br>创建用户后，将 <b>User UID</b> 关联到 <b>profil_user</b> 表，并填写对应的 <b>toko_id</b> 与 <b>role</b>（pemilik/admin/kasir）。';
      } else {
        el.innerHTML = el.dataset.i18nOrigHtml;
      }
      return;
    }

    // Khusus elemen info singkat yang hanya berisi teks + <b> (mis. #srvEmptyHint, #batEmptyHint, catatan audit)
    if (el.id === 'srvEmptyHint' || el.id === 'batEmptyHint' || el.matches('#cardAuditBarang > div:last-child')) {
      if (!el.dataset.i18nOrig) el.dataset.i18nOrig = (el.textContent || '').replace(/\s+/g, ' ').trim();
      el.textContent = terjemahkanTeks(el.dataset.i18nOrig, lang);
      return;
    }

    if (el.querySelector('div, h1, h2, h3, h4, p, button, input, select, textarea, table, span, b, strong')) {
      // Khusus tombol menu utama yang punya <i class="fa-..."></i> + teks
      const icon = el.querySelector(':scope > i');
      if (icon && el.childNodes.length <= 3) {
        if (!el.dataset.i18nOrig) {
          const textOnly = Array.from(el.childNodes).filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
          if (textOnly) el.dataset.i18nOrig = textOnly;
        }
        if (el.dataset.i18nOrig) {
          const hasil = terjemahkanTeks(el.dataset.i18nOrig, lang);
          el.innerHTML = icon.outerHTML + ' ' + esc(hasil);
        }
      }
      return;
    }
    if (!el.dataset.i18nOrig) {
      const orig = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (orig) el.dataset.i18nOrig = orig;
    }
    if (el.dataset.i18nOrig) {
      el.textContent = terjemahkanTeks(el.dataset.i18nOrig, lang);
    }
  });

  // 1b. Terjemahkan label "Stok: X" pada kartu
  document.querySelectorAll('.ic-stock').forEach(el => {
    if (!el.dataset.i18nOrig) el.dataset.i18nOrig = el.textContent.trim();
    const orig = el.dataset.i18nOrig;
    if (lang === 'en') el.textContent = orig.replace(/^Stok:/i, 'Stock:');
    else if (lang === 'zh') el.textContent = orig.replace(/^Stok:/i, '库存:');
    else el.textContent = orig;
  });
    // 1c. Terjemahkan label "X item"
  if (lang === 'zh') {
    document.querySelectorAll('.kpi-val, .stat-val, .sum-val, div, span').forEach(el => {
      if (el.children.length === 0 && /^\d+\s+item$/i.test(el.textContent.trim())) {
        el.textContent = el.textContent.trim().replace(/item$/i, '项');
      }
    });
  }
    // 1d. Terjemahkan Log Aktivitas & Role "(pemilik)"
  if (lang !== 'id') {
    const logMap = lang === 'zh' ? [
      // Role & Auth
      [/\(pemilik\)/gi, '(店主)'],
      [/\(kasir\)/gi, '(收银员)'],
      [/\(admin\)/gi, '(管理员)'],
      [/Berhasil masuk sistem/g, '成功登录系统'],
      [/User keluar dari sistem/g, '用户退出系统'],
      [/\s*-\s*diproses oleh\s+/gi, ' - 处理人：'],

      // Absensi & Karyawan
      [/(.+?)\s+absen masuk/gi, '$1 上班打卡'],
      [/(.+?)\s+absen pulang/gi, '$1 下班打卡'],
      [/Ubah nama karyawan\s+(.+?)\s*->\s*(.+)/gi, '将员工姓名 $1 修改为 $2'],
      [/Aktifkan akun\s+/gi, '启用账号 '],
      [/Nonaktifkan akun\s+/gi, '停用账号 '],
      [/Mengubah hak akses menu untuk\s+([^\s(]+)\s*\((\d+)\s+menu\)/gi, '修改了 $1 的菜单权限（$2 项菜单）'],

      // Servis
      [/Menyimpan\s+(\d+)\s+servis untuk\s+/gi, '已为客户保存 $1 项维修：'],
      [/Ubah status\s+([^\s]+)\s+menjadi\s+selesai/gi, '将工单 $1 状态更改为已完成'],
      [/Ubah status\s+([^\s]+)\s+menjadi\s+proses/gi, '将工单 $1 状态更改为维修中'],
      [/Ubah status\s+([^\s]+)\s+menjadi\s+diambil/gi, '将工单 $1 状态更改为已取件'],
      [/Servis\s+([^\s]+)\s+diambil oleh\s+(.+?)\s*\(diserahkan\s+(.+?)\)/gi, '维修单 $1 已由 $2 取件（经手人：$3）'],
      [/Menghapus servis\s+(.+?),\s*(\d+)\s+baris kas\/MDR dibatalkan/gi, '删除了维修单 $1，已撤销 $2 条现金/手续费记录'],
      [/Buat estimasi servis\s+(\S+)\s+\((.+?)\)\s+sebesar\s+(Rp\s*[\d.,]+)/gi, '创建维修报价 $1（$2），金额 $3'],
      [/Pelanggan menyetujui estimasi\s+(\S+)\s+\((.+?)\)\s+(Rp\s*[\d.,]+)/gi, '客户已同意报价 $1（$2）$3'],
      [/Pelanggan menolak estimasi\s+(\S+)\s+\((.+?)\)\s+(Rp\s*[\d.,]+)/gi, '客户已拒绝报价 $1（$2）$3'],
      [/\|\s*Catatan:\s*/gi, '| 备注：'],


      // Penjualan & Baterai
      [/Penjualan\s+(.+?)\s+via\s+tunai/gi, '现金销售 $1'],
      [/Penjualan\s+(.+?)\s+via\s+([^\s(]+)/gi, '销售 $1（支付方式：$2）'],
      [/Menghapus transaksi penjualan\s+/gi, '删除了销售记录 '],
      [/Ganti baterai\s+(\d+)\s+item untuk\s+/gi, '更换 $1 块电池，客户：'],
      [/Jual baterai eceran\s+(.+?)\s+via\s+/gi, '零售电池 $1，支付方式：'],
      [/Menambah stok baterai:\s*/gi, '增加电池库存：'],
      [/Mengubah data baterai:\s*/gi, '修改电池信息：'],
      [/Menghapus riwayat baterai ID:\s*/gi, '删除电池记录 ID：'],
      [/Menghapus tipe baterai ID:\s*/gi, '删除电池型号 ID：'],
      [/\[Harga Khusus\]/gi, '[特价]'],

      // Produk, Sparepart, Supplier, Pelanggan, Audit
      [/Tambah\/Restock produk:\s*/gi, '新增/补货商品：'],
      [/Edit produk:\s*/gi, '编辑商品：'],
      [/Menghapus produk ID:\s*/gi, '删除商品 ID：'],
      [/Restock\s+(\d+)\s+(.+?)\s*\(Modal:/gi, '补货 $1 件 $2（成本：'],
      [/Simpan sparepart:\s*/gi, '保存配件：'],
      [/Mengubah data sparepart:\s*/gi, '修改配件信息：'],
      [/Menghapus sparepart ID:\s*/gi, '删除配件 ID：'],
      [/Simpan data supplier:\s*/gi, '保存供应商：'],
      [/Hapus supplier ID:\s*/gi, '删除供应商 ID：'],
      [/Menghapus pelanggan ID:\s*/gi, '删除客户 ID：'],
      [/Audit stok:\s*(\d+)\s+barang disesuaikan\./gi, '库存盘点：已调整 $1 件商品。'],
      [/Menghapus riwayat audit\s+/gi, '删除盘点记录 '],
      [/,\s*selisih\s+/gi, '，差异 '],
      [/Foto Produk \(Opsional\)/g, '产品照片（可选）'], 
      [/Scan Teks AI/g, 'AI 文字识别'], 
      [/Memproses gambar\.\.\./g, '正在处理图片...'],

      // Kas, Bank, Beban Tetap & Tutup Kasir
      [/Input kas\s+/gi, '录入现金 '],
      [/Input\s+(masuk|keluar)\s*-\s*/gi, '录入 $1 - '],
      [/Isi saldo kas kecil sebesar\s+/gi, '充值备用金 '],
      [/Menghapus kas\s+/gi, '删除现金记录 '],
      [/Menambah rekening bank:\s*/gi, '新增银行账户：'],
      [/Mengubah saldo awal\s+(.+?)\s+menjadi\s+/gi, '将 $1 的期初余额修改为 '],
      [/Menghapus rekening ID:\s*/gi, '删除银行账户 ID：'],
      [/Menambah beban tetap:\s*/gi, '新增固定支出：'],
      [/Mengubah beban tetap:\s*/gi, '修改固定支出：'],
      [/Menghapus beban tetap:\s*/gi, '删除固定支出：'],
      [/\btgl\s+/gi, '日期 '],
      [/Tutup kasir oleh\s+(.+?)\s*\|\s*Sistem:\s*(.+?)\s*\|\s*Fisik:\s*(.+?)\s*\|\s*Selisih:\s*(.+?)\s*\|\s*Non-Tunai:/gi, '结班收银：$1 | 系统：$2 | 实盘：$3 | 差异：$4 | 非现金：'],
      [/\|\s*Ket:\s*/gi, '| 备注：'],

      // Pengaturan & Backup
      [/Mengubah Identitas Toko/gi, '修改了店铺信息'],
      [/Mengubah logo toko/gi, '修改了店铺图标'],
      [/Menghapus logo toko/gi, '删除了店铺图标'],
      [/Mengubah aturan komisi karyawan/gi, '修改了员工提成规则'],
      [/Ekspor data CSV:\s*/gi, '导出 CSV 数据：'],
      [/Mengunduh backup lengkap JSON/gi, '下载了完整 JSON 备份'],
      [/Hapus master\s+([^\s:]+):\s*/gi, '删除主档 $1：'],
      [/Import massal\s+(\d+)\s+item\s+\(AI\/Excel\)/gi, '批量导入 $1 项主档（AI/Excel）'],
      
      // Master Harga
      [/Tambah master stok_baterai:\s*/gi, '新增电池主档：'],
      [/Tambah master sparepart:\s*/gi, '新增配件主档：'],
      [/Tambah master produk:\s*/gi, '新增商品主档：'],
      [/Tambah master\s+([^\s:]+):\s*/gi, '新增主档 $1：'],
      [/\(Modal\s+/gi, '（成本 '],
      [/,\s*Jual\s+/gi, '，售价 '],
      
    ] : [
      // Role & Auth
      [/\(pemilik\)/gi, '(owner)'],
      [/\(kasir\)/gi, '(cashier)'],
      [/\(admin\)/gi, '(admin)'],
      [/Berhasil masuk sistem/g, 'Logged into system'],
      [/User keluar dari sistem/g, 'User logged out'],
      [/\s*-\s*diproses oleh\s+/gi, ' - processed by '],

      // Absensi & Karyawan
      [/(.+?)\s+absen masuk/gi, '$1 clocked in'],
      [/(.+?)\s+absen pulang/gi, '$1 clocked out'],
      [/Ubah nama karyawan\s+(.+?)\s*->\s*(.+)/gi, 'Changed employee name $1 -> $2'],
      [/Aktifkan akun\s+/gi, 'Activated account '],
      [/Nonaktifkan akun\s+/gi, 'Deactivated account '],
      [/Mengubah hak akses menu untuk\s+([^\s(]+)\s*\((\d+)\s+menu\)/gi, 'Changed menu access for $1 ($2 menus)'],

      // Servis
      [/Menyimpan\s+(\d+)\s+servis untuk\s+/gi, 'Saved $1 service(s) for '],
      [/Ubah status\s+([^\s]+)\s+menjadi\s+selesai/gi, 'Changed status of $1 to completed'],
      [/Ubah status\s+([^\s]+)\s+menjadi\s+proses/gi, 'Changed status of $1 to in progress'],
      [/Ubah status\s+([^\s]+)\s+menjadi\s+diambil/gi, 'Changed status of $1 to picked up'],
      [/Servis\s+([^\s]+)\s+diambil oleh\s+(.+?)\s*\(diserahkan\s+(.+?)\)/gi, 'Service $1 picked up by $2 (handed over by $3)'],
      [/Menghapus servis\s+(.+?),\s*(\d+)\s+baris kas\/MDR dibatalkan/gi, 'Deleted service $1, $2 cash/MDR row(s) reversed'],
      [/Buat estimasi servis\s+(\S+)\s+\((.+?)\)\s+sebesar\s+(Rp\s*[\d.,]+)/gi, 'Created service quote $1 ($2) for $3'],
      [/Pelanggan menyetujui estimasi\s+(\S+)\s+\((.+?)\)\s+(Rp\s*[\d.,]+)/gi, 'Customer approved quote $1 ($2) $3'],
      [/Pelanggan menolak estimasi\s+(\S+)\s+\((.+?)\)\s+(Rp\s*[\d.,]+)/gi, 'Customer declined quote $1 ($2) $3'],
      [/\|\s*Catatan:\s*/gi, '| Note: '],


      // Penjualan & Baterai
      [/Penjualan\s+(.+?)\s+via\s+tunai/gi, 'Sale $1 via cash'],
      [/Penjualan\s+(.+?)\s+via\s+([^\s(]+)/gi, 'Sale $1 via $2'],
      [/Menghapus transaksi penjualan\s+/gi, 'Deleted sales transaction '],
      [/Ganti baterai\s+(\d+)\s+item untuk\s+/gi, 'Replaced $1 battery item(s) for '],
      [/Jual baterai eceran\s+(.+?)\s+via\s+/gi, 'Retail battery sale $1 via '],
      [/Menambah stok baterai:\s*/gi, 'Added battery stock: '],
      [/Mengubah data baterai:\s*/gi, 'Updated battery data: '],
      [/Menghapus riwayat baterai ID:\s*/gi, 'Deleted battery history ID: '],
      [/Menghapus tipe baterai ID:\s*/gi, 'Deleted battery type ID: '],
      [/\[Harga Khusus\]/gi, '[Special Price]'],

      // Produk, Sparepart, Supplier, Pelanggan, Audit
      [/Tambah\/Restock produk:\s*/gi, 'Added/Restocked product: '],
      [/Edit produk:\s*/gi, 'Edited product: '],
      [/Menghapus produk ID:\s*/gi, 'Deleted product ID: '],
      [/Restock\s+(\d+)\s+(.+?)\s*\(Modal:/gi, 'Restocked $1 $2 (Cost:'],
      [/Simpan sparepart:\s*/gi, 'Saved spare part: '],
      [/Mengubah data sparepart:\s*/gi, 'Updated spare part: '],
      [/Menghapus sparepart ID:\s*/gi, 'Deleted spare part ID: '],
      [/Simpan data supplier:\s*/gi, 'Saved supplier: '],
      [/Hapus supplier ID:\s*/gi, 'Deleted supplier ID: '],
      [/Menghapus pelanggan ID:\s*/gi, 'Deleted customer ID: '],
      [/Audit stok:\s*(\d+)\s+barang disesuaikan\./gi, 'Stock audit: $1 item(s) adjusted.'],
      [/Menghapus riwayat audit\s+/gi, 'Deleted audit history '],
      [/,\s*selisih\s+/gi, ', diff '],
      [/Foto Produk \(Opsional\)/g, 'Product Photo (Optional)'], 
      [/Scan Teks AI/g, 'AI Text Scan'], 
      [/Memproses gambar\.\.\./g, 'Processing image...'],     

      // Kas, Bank, Beban Tetap & Tutup Kasir
      [/Input kas\s+/gi, 'Cash entry '],
      [/Input\s+(masuk|keluar)\s*-\s*/gi, 'Entry $1 - '],
      [/Isi saldo kas kecil sebesar\s+/gi, 'Topped up petty cash by '],
      [/Menghapus kas\s+/gi, 'Deleted cash entry '],
      [/Menambah rekening bank:\s*/gi, 'Added bank account: '],
      [/Mengubah saldo awal\s+(.+?)\s+menjadi\s+/gi, 'Changed opening balance of $1 to '],
      [/Menghapus rekening ID:\s*/gi, 'Deleted bank account ID: '],
      [/Menambah beban tetap:\s*/gi, 'Added fixed expense: '],
      [/Mengubah beban tetap:\s*/gi, 'Updated fixed expense: '],
      [/Menghapus beban tetap:\s*/gi, 'Deleted fixed expense: '],
      [/\btgl\s+/gi, 'date '],
      [/Tutup kasir oleh\s+(.+?)\s*\|\s*Sistem:\s*(.+?)\s*\|\s*Fisik:\s*(.+?)\s*\|\s*Selisih:\s*(.+?)\s*\|\s*Non-Tunai:/gi, 'Shift closed by $1 | System: $2 | Actual: $3 | Diff: $4 | Non-Cash:'],
      [/\|\s*Ket:\s*/gi, '| Note: '],

      // Pengaturan & Backup
      [/Mengubah Identitas Toko/gi, 'Updated Store Identity'],
      [/Mengubah logo toko/gi, 'Updated store logo'],
      [/Menghapus logo toko/gi, 'Removed store logo'],
      [/Mengubah aturan komisi karyawan/gi, 'Updated employee commission rules'],
      [/Ekspor data CSV:\s*/gi, 'Exported CSV data: '],
      [/Mengunduh backup lengkap JSON/gi, 'Downloaded full JSON backup'],
      [/Hapus master\s+([^\s:]+):\s*/gi, 'Deleted master $1: '],
      [/Import massal\s+(\d+)\s+item\s+\(AI\/Excel\)/gi, 'Bulk imported $1 item(s) (AI/Excel)'],

      // Master Harga
      [/Tambah master stok_baterai:\s*/gi, 'Added battery master: '],
      [/Tambah master sparepart:\s*/gi, 'Added spare part master: '],
      [/Tambah master produk:\s*/gi, 'Added product master: '],
      [/Tambah master\s+([^\s:]+):\s*/gi, 'Added master $1: '],
      [/\(Modal\s+/gi, '(Cost '],
      [/,\s*Jual\s+/gi, ', Sell '],

    ];

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
    let node;
    while (node = walker.nextNode()) {
      if (node.parentElement && ['SCRIPT', 'STYLE'].includes(node.parentElement.tagName)) continue;
      let t = node.nodeValue;
      let changed = false;
      logMap.forEach(([rgx, rep]) => {
        if (rgx.test(t)) { t = t.replace(rgx, rep); changed = true; }
      });
      if (changed) node.nodeValue = t;
    }
  }

  // 2. Terjemahkan placeholder input
  document.querySelectorAll('input[placeholder], textarea[placeholder]').forEach(el => {
    if (!el.dataset.i18nPh) el.dataset.i18nPh = el.getAttribute('placeholder') || '';
    if (el.dataset.i18nPh) el.setAttribute('placeholder', terjemahkanTeks(el.dataset.i18nPh, lang));
  });
  if (typeof terapkanMataUangUI === 'function') terapkanMataUangUI();
  if (typeof refreshBahasaBookingOnline === 'function') refreshBahasaBookingOnline();
}
terapkanBahasa();


// ==========================================================
//  FITUR V21: SISTEM KARYAWAN (ABSENSI & KOMISI OTOMATIS)
// ==========================================================
async function catatKomisiOtomatis(tipe, refId, nilaiDasar, keterangan) {
  if (!supabaseClient) return;
  try {
    const s = db.settings || {};
    let nominal = 0;
    if (tipe === 'jual') {
      const pct = +(s.komisi_jual_persen ?? 1);
      nominal = Math.round((Number(nilaiDasar) || 0) * pct / 100);
    } else if (tipe === 'servis') {
      const pct = +(s.komisi_servis_persen ?? 5);
      nominal = Math.round((Number(nilaiDasar) || 0) * pct / 100);
    } else if (tipe === 'baterai') {
      const perUnit = +(s.komisi_baterai_nominal ?? 2000);
      nominal = Math.round((Number(nilaiDasar) || 1) * perUnit);
    }
    if (nominal <= 0) return;
    await supabaseClient.from('komisi_karyawan').insert([{
      id: genId('KOM'),
      waktu: nowISO(),
      user_name: sessionStorage.getItem('ta_user') || 'kasir',
      tipe,
      ref_id: refId,
      nilai_transaksi: Number(nilaiDasar) || 0,
      nominal_komisi: nominal,
      keterangan
    }]);
  } catch (e) { console.warn('Komisi belum tersimpan (pastikan SQL migrasi sudah dijalankan):', e.message); }
}

async function absenMasuk() {
  const user = sessionStorage.getItem('ta_user') || 'kasir';
  const today = tglLokal();
  const sudah = (db.absensi || []).find(a => a.user_name === user && a.tanggal === today);
  if (sudah) return flash('Anda sudah Absen Masuk hari ini!', 'err');
  try {
    await dbOk(supabaseClient.from('absensi_karyawan').insert([{
      id: genId('ABS'),
      user_name: user,
      role: getRole() || 'kasir',
      tanggal: today,
      jam_masuk: nowISO(),
      catatan: txt('absCatatan') || null
    }]));
    await catatLog('ABSEN_MASUK', `${user} absen masuk`);
    if ($('absCatatan')) $('absCatatan').value = '';
    flash('✅ Absen Masuk berhasil dicatat!');
    tarikSemuaData();
  } catch (e) { flash('Gagal absen masuk (pastikan SQL migrasi karyawan sudah dijalankan): ' + e.message, 'err'); }
}

async function absenPulang() {
  const user = sessionStorage.getItem('ta_user') || 'kasir';
  const today = tglLokal();
  const aktif = (db.absensi || []).find(a => a.user_name === user && a.tanggal === today);
  if (!aktif) return flash('Anda belum Absen Masuk hari ini!', 'err');
  if (aktif.jam_pulang) return flash('Anda sudah Absen Pulang hari ini!', 'err');
  try {
    const cat = txt('absCatatan');
    const upd = { jam_pulang: nowISO() };
    if (cat) upd.catatan = aktif.catatan ? (aktif.catatan + ' | ' + cat) : cat;
    await dbOk(supabaseClient.from('absensi_karyawan').update(upd).eq('id', aktif.id));
    await catatLog('ABSEN_PULANG', `${user} absen pulang`);
    if ($('absCatatan')) $('absCatatan').value = '';
    flash('✅ Absen Pulang berhasil dicatat!');
    tarikSemuaData();
  } catch (e) { flash('Gagal absen pulang: ' + e.message, 'err'); }
}

const simpanAturanKomisi = () => simpanSetting({
  komisi_jual_persen: num('setKomisiJual'),
  komisi_servis_persen: num('setKomisiServis'),
  komisi_baterai_nominal: num('setKomisiBaterai')
}, 'SETTING_KOMISI', 'Mengubah aturan komisi karyawan', 'Aturan komisi disimpan!');

function renderKaryawan() {
  const user = sessionStorage.getItem('ta_user') || 'kasir';
  const today = tglLokal();
  const bln = new Date().getMonth(), thn = new Date().getFullYear();
  const absAll = db.absensi || [];
  const komAll = db.komisi || [];

  const _l = (typeof _getWaLang === 'function') ? _getWaLang() : 'id';
  const _tk = {
    id: {
      belum: 'Belum Absen Masuk hari ini', masukJam: 'Masuk jam', blmPulang: 'Belum Pulang', selesai: 'Selesai',
      hari: 'hari', karyawan: 'Karyawan', hadir: 'Hadir', komisi: 'Komisi',
      masuk: 'Masuk', pulang: 'Pulang',
      emptyAbs: 'Belum ada data absensi.', emptyKom: 'Belum ada data komisi.',
      roles: { pemilik: 'PEMILIK', owner: 'PEMILIK', admin: 'ADMIN', kasir: 'KASIR', teknisi: 'TEKNISI' }
    },
    en: {
      belum: 'Not clocked in today', masukJam: 'Clocked in at', blmPulang: 'Not clocked out', selesai: 'Completed',
      hari: 'days', karyawan: 'Staff', hadir: 'Present', komisi: 'Commission',
      masuk: 'In', pulang: 'Out',
      emptyAbs: 'No attendance records yet.', emptyKom: 'No commission records yet.',
      roles: { pemilik: 'OWNER', owner: 'OWNER', admin: 'ADMIN', kasir: 'CASHIER', teknisi: 'TECHNICIAN' }
    },
    zh: {
      belum: '今日尚未上班打卡', masukJam: '上班打卡', blmPulang: '未下班打卡', selesai: '已完成',
      hari: '天', karyawan: '员工', hadir: '出勤', komisi: '提成',
      masuk: '上班', pulang: '下班',
      emptyAbs: '暂无考勤记录。', emptyKom: '暂无提成记录。',
      roles: { pemilik: '店主', owner: '店主', admin: '管理员', kasir: '收银员', teknisi: '技师' }
    }
  }[_l] || {};
  const trRole = r => (_tk.roles && _tk.roles[String(r || '').toLowerCase()]) || String(r || '').toUpperCase();

  // Status absensi hari ini untuk user yang login
  const hariIni = absAll.find(a => a.user_name === user && a.tanggal === today);
  const stBox = $('absensiStatusBox');
  if (stBox) {
    if (!hariIni) stBox.innerHTML = `👤 <b>${esc(user)}</b> — <span style="color:#b45309">${_tk.belum}</span>`;
    else if (!hariIni.jam_pulang) stBox.innerHTML = `👤 <b>${esc(user)}</b> — <span style="color:#15803d">✅ ${_tk.masukJam} ${jam(hariIni.jam_masuk)}</span> (${_tk.blmPulang})`;
    else stBox.innerHTML = `👤 <b>${esc(user)}</b> — <span style="color:#15803d">✅ ${_tk.selesai} (${jam(hariIni.jam_masuk)} – ${jam(hariIni.jam_pulang)})</span>`;
  }
  if ($('btnAbsenMasuk')) $('btnAbsenMasuk').disabled = !!hariIni;
  if ($('btnAbsenPulang')) $('btnAbsenPulang').disabled = !hariIni || !!hariIni.jam_pulang;

  // Kelola nama karyawan & aturan komisi khusus pemilik
  if ($('cardKelolaKaryawan')) $('cardKelolaKaryawan').style.display = isPemilik() ? 'block' : 'none';
  if (isPemilik()) renderKelolaKaryawan();
  if ($('cardAturanKomisi')) $('cardAturanKomisi').style.display = isPemilik() ? 'block' : 'none';
  if (db.settings) {
    if ($('setKomisiJual') && $('setKomisiJual') !== document.activeElement) $('setKomisiJual').value = db.settings.komisi_jual_persen ?? 1;
    if ($('setKomisiServis') && $('setKomisiServis') !== document.activeElement) $('setKomisiServis').value = db.settings.komisi_servis_persen ?? 5;
    if ($('setKomisiBaterai') && $('setKomisiBaterai') !== document.activeElement) $('setKomisiBaterai').value = db.settings.komisi_baterai_nominal ?? 2000;
  }

  // Filter data sesuai role (kasir hanya lihat miliknya, admin/pemilik lihat semua)
  const absView = isAdmin() ? absAll : absAll.filter(a => a.user_name === user);
  const komView = isAdmin() ? komAll : komAll.filter(k => k.user_name === user);

  const absBln = absView.filter(a => a.tanggal && new Date(a.tanggal + 'T00:00:00').getMonth() === bln && new Date(a.tanggal + 'T00:00:00').getFullYear() === thn);
  const komBln = komView.filter(k => k.waktu && new Date(k.waktu).getMonth() === bln && new Date(k.waktu).getFullYear() === thn);

  if ($('karHadirBln')) $('karHadirBln').textContent = `${absBln.length} ${_tk.hari}`;
  if ($('karKomisiBln')) $('karKomisiBln').textContent = rp(komBln.reduce((s, k) => s + (Number(k.nominal_komisi) || 0), 0));

  // Rekap per karyawan (khusus Admin/Pemilik)
  if ($('listRekapKaryawan')) {
    if (isAdmin()) {
      const map = {};
      absBln.forEach(a => { if (!map[a.user_name]) map[a.user_name] = { hadir: 0, komisi: 0 }; map[a.user_name].hadir++; });
      komBln.forEach(k => { if (!map[k.user_name]) map[k.user_name] = { hadir: 0, komisi: 0 }; map[k.user_name].komisi += (Number(k.nominal_komisi) || 0); });
      const rows = Object.entries(map);
      setHTML('listRekapKaryawan', rows.length ? `<table><thead><tr><th>${_tk.karyawan}</th><th>${_tk.hadir}</th><th>${_tk.komisi}</th></tr></thead><tbody>` +
        rows.map(([u, v]) => `<tr><td><b>${esc(u)}</b></td><td>${v.hadir} ${_tk.hari}</td><td style="color:#15803d;font-weight:800;">${rp(v.komisi)}</td></tr>`).join('') + '</tbody></table>' : '');
    } else {
      setHTML('listRekapKaryawan', '');
    }
  }

  setHTML('listAbsensi', absView.length ? absView.slice(0, 30).map(a => `
    <div class="item-card">
      <div class="ic-head" style="margin-bottom:4px;">
        <div><b>${esc(a.user_name)}</b> <span class="badge proses">${esc(trRole(a.role))}</span></div>
        <div style="font-size:12px;color:#475569;font-weight:700;">${esc(a.tanggal)}</div>
      </div>
      <div style="font-size:13px;color:#0f1f3d;">
        🟢 ${_tk.masuk}: <b>${a.jam_masuk ? jam(a.jam_masuk) : '-'}</b> &nbsp;|&nbsp; 🔴 ${_tk.pulang}: <b>${a.jam_pulang ? jam(a.jam_pulang) : '-'}</b>
      </div>
      ${a.catatan ? `<div style="font-size:12px;color:#64748b;margin-top:2px;">📝 ${esc(a.catatan)}</div>` : ''}
    </div>`).join('') : `<div class="empty">${_tk.emptyAbs}</div>`);

  setHTML('listKomisi', komView.length ? komView.slice(0, 30).map(k => `
    <div style="font-size:13px;border-bottom:1px solid #e2e8f0;padding:8px 4px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
      <div>
        <div style="font-size:11px;color:#64748b;">${new Date(k.waktu).toLocaleDateString(getDateLocale())} · <b>${esc(k.user_name)}</b> · ${esc((k.tipe || '').toUpperCase())}</div>
        <div style="color:#0f172a;font-weight:600;">${esc(k.keterangan || '-')}</div>
      </div>
      <b style="color:#15803d;white-space:nowrap;">+${rp(k.nominal_komisi)}</b>
    </div>`).join('') : `<div class="empty">${_tk.emptyKom}</div>`);
}

// ==========================================================
//  FITUR V22: KELOLA NAMA & STATUS KARYAWAN (KHUSUS PEMILIK)
// ==========================================================
function renderKelolaKaryawan() {
  const el = $('listKelolaKaryawan'); if (!el || !isPemilik()) return;
  const list = db.profilKaryawan || [];
  if (!list.length) {
    el.innerHTML = '<div class="empty">Belum ada data karyawan (jalankan SQL migrasi_kelola_karyawan_pemilik.sql di Supabase).</div>';
    return;
  }
  const myUid = localStorage.getItem('ta_uid') || sessionStorage.getItem('ta_uid');
  el.innerHTML = list.map(u => {
    const uid = esc(u.user_id);
    const aktif = u.aktif !== false;
    const isMe = u.user_id === myUid;
    return `<div class="item-card ${aktif ? '' : 'low-stock'}">
      <div class="ic-head" style="margin-bottom:6px;">
        <div>
          <div class="ic-title">👤 ${esc(u.nama || u.username)} <span style="font-size:13px;color:#64748b;font-weight:600;">(@${esc(u.username)})</span></div>
          <div style="margin-top:4px;display:flex;gap:6px;flex-wrap:wrap;">
            <span class="badge ${u.role === 'pemilik' ? 'danger' : (u.role === 'admin' ? 'warn' : 'proses')}">${esc((u.role || 'kasir').toUpperCase())}</span>
            <span class="badge ${aktif ? 'ok' : 'danger'}">${aktif ? 'AKTIF' : 'NONAKTIF'}</span>
          </div>
        </div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
        <button type="button" class="btn-sm blue" onclick="ubahNamaKaryawan('${uid}')">✏️ Ubah Nama</button>
        ${!isMe ? `<button type="button" class="btn-sm ${aktif ? 'danger' : 'ok'}" onclick="toggleAktifKaryawan('${uid}')">${aktif ? '🚫 Nonaktifkan' : '✅ Aktifkan'}</button>` : ''}
      </div>
    </div>`;
  }).join('');
}

async function ubahNamaKaryawan(userId) {
  if (!isPemilik()) return flash('Khusus Pemilik', 'err');
  const u = (db.profilKaryawan || []).find(x => x.user_id === userId);
  if (!u) return;
  const namaBaru = prompt((({ id: 'Nama Lengkap Karyawan:', en: 'Employee Full Name:', zh: '员工全名：' })[_getWaLang()] || 'Nama Lengkap Karyawan:'), u.nama || u.username || '');
  if (namaBaru === null) return;
  const userBaru = prompt(t3('Nama Tampilan / Panggilan (tampil di Header, Struk & Absensi):', 'Display Name / Nickname (shown in Header, Receipts & Attendance):', '显示名称/昵称（显示于顶部、小票和考勤）：'), u.username || '');
  if (userBaru === null) return;
  const n = namaBaru.trim(), un = userBaru.trim();
  if (!n || !un) return flash('Nama tidak boleh kosong', 'err');
  try {
    await dbOk(supabaseClient.from('profil_user').update({ nama: n, username: un }).eq('user_id', userId));
    await catatLog('EDIT_KARYAWAN', `Ubah nama karyawan ${u.username} -> ${un} (${n})`);
    const myUid = localStorage.getItem('ta_uid') || sessionStorage.getItem('ta_uid');
    if (userId === myUid) sessionStorage.setItem('ta_user', un);
        flash(({ id: `✅ Nama karyawan diperbarui menjadi ${un} (${n})`, en: `✅ Employee name updated to ${un} (${n})`, zh: `✅ 员工姓名已更新为 ${un} (${n})` })[_getWaLang()] || `✅ Nama karyawan diperbarui menjadi ${un} (${n})`);
    tarikSemuaData();
  } catch (e) {
    flash((({ id: 'Gagal mengubah nama: ', en: 'Failed to update name: ', zh: '修改姓名失败：' })[_getWaLang()] || 'Gagal mengubah nama: ') + e.message, 'err');
  }
}

async function toggleAktifKaryawan(userId) {
  if (!isPemilik()) return flash('Khusus Pemilik', 'err');
  const u = (db.profilKaryawan || []).find(x => x.user_id === userId);
  if (!u) return;
  const target = u.aktif === false;
  if (!confirm(target ? t3(`Aktifkan kembali akun ${u.username}?`, `Reactivate account ${u.username}?`, `重新启用账号 ${u.username} 吗？`) : t3(`Nonaktifkan akun ${u.username}?`, `Deactivate account ${u.username}?`, `停用账号 ${u.username} 吗？`))) return;
  try {
    await dbOk(supabaseClient.from('profil_user').update({ aktif: target }).eq('user_id', userId));
    await catatLog('STATUS_KARYAWAN', `${target ? 'Aktifkan' : 'Nonaktifkan'} akun ${u.username}`);
    flash(`Status ${u.username} diubah menjadi ${target ? 'AKTIF' : 'NONAKTIF'}`);
    tarikSemuaData();
  } catch (e) { flash('Gagal mengubah status: ' + e.message, 'err'); }
}

// === PELINDUNG ANTI DOUBLE-CLICK GLOBAL ===
(function() {
  const fungsiDilindungi = [
    'simpanKasKecilKasir', 'simpanKasManual', 'simpanIsiKasKecilAdmin',
    'simpanProduk', 'prosesRestock', 'tambahSparePart', 'tambahStokBaterai',
    'simpanBaterai', 'simpanBateraiGratisManual', 'simpanSupplier', 'simpanAuditGlobal',
    'simpanShiftClosing', 'absenMasuk', 'absenPulang',
    'bayarBebanTetap', 'tambahBebanTetap', 'kirimHitungStok'
  ];
  const sedangJalan = {};
  fungsiDilindungi.forEach(nama => {
    const asli = window[nama];
    if (typeof asli !== 'function') return;
    window[nama] = async function(...args) {
      if (sedangJalan[nama]) return;
      sedangJalan[nama] = true;
      const btn = (window.event && window.event.target && window.event.target.closest)
        ? window.event.target.closest('button') : null;
      const teksAsli = btn ? btn.innerHTML : '';
      if (btn) { btn.disabled = true; btn.innerHTML = '⏳ Memproses...'; }
      try {
        return await asli.apply(this, args);
      } finally {
        sedangJalan[nama] = false;
        if (btn) { btn.disabled = false; btn.innerHTML = teksAsli; }
      }
    };
  });
})();

// === BANNER PENGINGAT LANGGANAN H-7 ===
function cekBannerLangganan() {
  const lama = document.getElementById('bannerLanggananH7');
  if (lama) lama.remove();

  const toko = currentTenant?.toko;
  if (!toko) return;

  const tglExp = toko.masa_aktif_sampai || toko.expired_at || toko.masa_aktif || toko.aktif_hingga || toko.langganan_hingga;
  if (!tglExp) return;

  const sisaHari = Math.ceil((new Date(tglExp).setHours(23,59,59,999) - Date.now()) / 86400000);
  if (sisaHari > 7 || sisaHari < 0) return;

  const lang = localStorage.getItem('ta_lang') || 'id';
  const pesan = lang === 'en'
    ? `⚠️ Subscription expires in ${sisaHari} day(s). Please renew to avoid service interruption.`
    : lang === 'zh'
    ? `⚠️ 订阅将在 ${sisaHari} 天后到期，请及时续费以免影响使用。`
    : `⚠️ Masa aktif langganan tersisa ${sisaHari} hari lagi. Segera perpanjang agar toko tidak terkunci.`;

  const banner = document.createElement('div');
  banner.id = 'bannerLanggananH7';
  banner.style.cssText = 'background:#fef3c7;color:#92400e;border-bottom:2px solid #f59e0b;padding:10px 14px;text-align:center;font-size:13px;font-weight:700;position:sticky;top:0;z-index:999;';
  banner.textContent = pesan;
  document.body.prepend(banner);
}
// === PENGATURAN HAK AKSES MENU PER ROLE (KHUSUS PEMILIK) ===
const DAFTAR_MENU_AKSES = [
  { id: 'kasir', label: 'Kasir' },
  { id: 'servis', label: 'Servis' },
  { id: 'baterai', label: 'Baterai' },
  { id: 'produk', label: 'Produk & Stock' },
  { id: 'sparepart', label: 'Spare Part' },
  { id: 'laporan', label: 'Laporan' },
  { id: 'pelanggan', label: 'Pelanggan' },
  { id: 'karyawan', label: 'Karyawan & Absensi' },
  { id: 'kas', label: 'Kas' },
  { id: 'supplier', label: 'Supplier' },
  { id: 'keuangan', label: 'Laporan Keuangan' },
  { id: 'semua_stok', label: 'Semua Stok & Harga' },
  { id: 'laporan_audit', label: 'Laporan & Kartu Audit' },
  { id: 'setting', label: 'Setting (Printer/Bahasa)' }
];

let _defaultMenuByRole = null;
let _aksesMenuLoadedTokoId = null;

function _simpanDefaultMenuRole() {
  if (!_defaultMenuByRole && typeof MENU_BY_ROLE === 'object') {
    _defaultMenuByRole = {
      kasir: [...(MENU_BY_ROLE.kasir || [])],
      admin: [...(MENU_BY_ROLE.admin || [])]
    };
  }
}

async function muatAksesMenuCloud() {
  if (!currentTenant || !currentTenant.toko_id) return;
  if (_aksesMenuLoadedTokoId === currentTenant.toko_id) return;
  _aksesMenuLoadedTokoId = currentTenant.toko_id;
  try {
    const { data } = await supabaseClient
      .from('toko')
      .select('akses_menu')
      .eq('id', currentTenant.toko_id)
      .maybeSingle();
    if (data && data.akses_menu && typeof data.akses_menu === 'object') {
      if (!currentTenant.toko) currentTenant.toko = {};
      currentTenant.toko.akses_menu = data.akses_menu;
      terapkanAksesMenu();
    }
  } catch (e) {
    console.warn('Gagal memuat akses_menu:', e);
  }
}

function terapkanAksesMenu() {
  _simpanDefaultMenuRole();
  muatAksesMenuCloud();

  const custom = (currentTenant && currentTenant.toko && currentTenant.toko.akses_menu) || {};
  if (_defaultMenuByRole) {
    MENU_BY_ROLE.kasir = Array.isArray(custom.kasir) ? custom.kasir : [..._defaultMenuByRole.kasir];
    MENU_BY_ROLE.admin = Array.isArray(custom.admin) ? custom.admin : [..._defaultMenuByRole.admin];
  }

  const role = (getRole() || '').toLowerCase();
  const allowed = MENU_BY_ROLE[role] || [];

  document.querySelectorAll('#home button[onclick^="bukaMenu("]').forEach(btn => {
    const m = (btn.getAttribute('onclick') || '').match(/bukaMenu\(['"]([^'"]+)['"]\)/);
    if (!m) return;
    const menuId = m[1];
    const boleh = isPemilik() || allowed.includes(menuId);
    btn.style.display = boleh ? 'flex' : 'none';
  });

  const menuAdmin = $('menuAdmin');
  if (menuAdmin) {
    const adaTombolAdmin = Array.from(menuAdmin.querySelectorAll('button')).some(b => b.style.display !== 'none');
    menuAdmin.style.display = (isPemilik() || adaTombolAdmin) ? 'grid' : 'none';
  }
    // Rapikan grid menu agar dinamis (tombol ganjil melebar penuh, blok kosong disembunyikan)
  const wadahMenu = new Set();
  document.querySelectorAll('#home button[onclick*="bukaMenu"]').forEach(btn => {
    if (btn.parentElement) wadahMenu.add(btn.parentElement);
  });

  wadahMenu.forEach(box => {
    const semuaTombol = Array.from(box.children).filter(el => el.matches('button[onclick*="bukaMenu"]'));
    semuaTombol.forEach(el => { el.style.gridColumn = ''; });

    const tombolAktif = semuaTombol.filter(el => el.style.display !== 'none');
    if (tombolAktif.length === 0) {
      box.style.display = 'none';
    } else {
      box.style.display = 'grid';
      if (tombolAktif.length % 2 === 1) {
        tombolAktif[tombolAktif.length - 1].style.gridColumn = '1 / -1';
      }
    }
  });
}

function tampilkanPanelAksesMenu() {
  const card = $('cardHakAksesMenu');
  if (!card) return;
  if (!isPemilik()) {
    card.style.display = 'none';
    return;
  }
  card.style.display = 'block';
  renderCheckboxAksesMenu();
  if (typeof terapkanBahasa === 'function') terapkanBahasa();
}

function renderCheckboxAksesMenu() {
  _simpanDefaultMenuRole();
  const container = $('listCheckboxAksesMenu');
  const selRole = $('aksesRolePilih');
  if (!container || !selRole) return;

  const role = selRole.value;
  const custom = (currentTenant && currentTenant.toko && currentTenant.toko.akses_menu) || {};
  const aktif = Array.isArray(custom[role])
    ? custom[role]
    : ((_defaultMenuByRole && _defaultMenuByRole[role]) || MENU_BY_ROLE[role] || []);

  container.innerHTML = DAFTAR_MENU_AKSES.map(m => `
    <label style="display:flex;align-items:center;gap:8px;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;cursor:pointer;margin:0;font-weight:600;font-size:13px;">
      <input type="checkbox" class="chk-akses-menu" value="${m.id}" ${aktif.includes(m.id) ? 'checked' : ''} style="width:18px;height:18px;flex-shrink:0;">
      <span>${m.label}</span>
    </label>
  `).join('');
}

async function simpanAksesMenu() {
  if (!isPemilik()) return flash('Hanya Pemilik yang bisa mengubah hak akses.', 'err');
  const role = $('aksesRolePilih') ? $('aksesRolePilih').value : 'kasir';
  const terpilih = Array.from(document.querySelectorAll('.chk-akses-menu:checked')).map(el => el.value);

  try {
    const aksesLama = (currentTenant && currentTenant.toko && currentTenant.toko.akses_menu) || {};
    const aksesBaru = { ...aksesLama, [role]: terpilih };

    await dbOk(supabaseClient.from('toko').update({ akses_menu: aksesBaru }).eq('id', currentTenant.toko_id));
    if (currentTenant.toko) currentTenant.toko.akses_menu = aksesBaru;

    terapkanAksesMenu();
    await catatLog('AKSES_MENU', `Mengubah hak akses menu untuk ${role.toUpperCase()} (${terpilih.length} menu)`);
    flash(`Hak akses menu ${role.toUpperCase()} berhasil disimpan!`);
  } catch (e) {
    flash('Gagal menyimpan hak akses: ' + e.message, 'err');
  }
}

// === AUTO-MUAT MODAL BARANG UNTUK NERACA (INVENTORY / STOCK) ===
(function () {
  if (typeof window.hitungLaporanKeuangan !== 'function') return;
  const _origHitungKeu = window.hitungLaporanKeuangan;
  let _loadingModal = false;

  window.hitungLaporanKeuangan = function () {
    _origHitungKeu.apply(this, arguments);

    const semuaStok = [
      ...(db.produk || []),
      ...(db.sparePart || []),
      ...(db.stokBaterai || [])
    ];
    const belumAdaModal =
      semuaStok.length > 0 &&
      !semuaStok.some(x => Number(x.harga_beli) > 0) &&
      !db.produk.__modalSynced;

    if (belumAdaModal && !_loadingModal && typeof muatModalBarang === 'function') {
      _loadingModal = true;
      muatModalBarang().then(() => {
        if (db.produk) db.produk.__modalSynced = true;
        _loadingModal = false;
        _origHitungKeu.apply(this, arguments);
      }).catch(() => {
        _loadingModal = false;
      });
    }
  };
})();

// === HOROPOS COMPACT GRID UI (3/2 KOLOM) + QUICK CHIPS + POPUP PICKER KASIR ===
(function () {
  if (window.__hpGridUiLoaded) return;
  window.__hpGridUiLoaded = true;

  // 1. INJECT CSS GRID & POPUP
  const style = document.createElement('style');
  style.textContent = `
    /* Grid 3 kolom (normal) & 2 kolom (Huruf Besar) */
    #listProduk, #listSparePart, #listStokBaterai, #listSemuaStok {
      display: grid !important;
      grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
      gap: 8px !important;
      align-items: stretch !important;
    }
    body.hp-grid-2col #listProduk,
    body.hp-grid-2col #listSparePart,
    body.hp-grid-2col #listStokBaterai,
    body.hp-grid-2col #listSemuaStok {
      grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
      gap: 10px !important;
    }
    /* Pesan kosong tetap full width */
    #listProduk > .empty, #listSparePart > .empty,
    #listStokBaterai > .empty, #listSemuaStok > .empty {
      grid-column: 1 / -1 !important;
    }
    /* Buat kartu di dalam grid lebih ringkas */
    #listProduk > div:not(.empty),
    #listSparePart > div:not(.empty),
    #listStokBaterai > div:not(.empty),
    #listSemuaStok > div:not(.empty) {
      margin: 0 !important;
      padding: 8px !important;
      font-size: 11.5px !important;
      display: flex !important;
      flex-direction: column !important;
      justify-content: space-between !important;
      overflow: hidden !important;
      word-break: break-word !important;
    }
    body.hp-grid-2col #listProduk > div:not(.empty),
    body.hp-grid-2col #listSparePart > div:not(.empty),
    body.hp-grid-2col #listStokBaterai > div:not(.empty),
    body.hp-grid-2col #listSemuaStok > div:not(.empty) {
      padding: 10px !important;
      font-size: 13.5px !important;
    }
    /* Sembunyikan kartu saat difilter (spesifisitas lebih tinggi dari display:flex) */
    #listProduk > div.hp-hidden:not(.empty),
    #listSparePart > div.hp-hidden:not(.empty),
    #listStokBaterai > div.hp-hidden:not(.empty),
    #listSemuaStok > div.hp-hidden:not(.empty) {
      display: none !important;
    }
    /* Quick Filter Chips */
    .hp-chip-bar {
      display: flex;
      gap: 6px;
      overflow-x: auto;
      padding: 6px 2px 10px;
      margin-bottom: 4px;
      scrollbar-width: none;
    }
    .hp-chip-bar::-webkit-scrollbar { display: none; }
    .hp-chip {
      flex: 0 0 auto;
      padding: 5px 11px;
      border-radius: 999px;
      border: 1px solid #cbd5e1;
      background: #fff;
      color: #334155;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }
    .hp-chip.active {
      background: #0f1f3d;
      color: #fff;
      border-color: #0f1f3d;
    }
    .hp-chip.warn.active {
      background: #dc2626;
      border-color: #dc2626;
    }
    /* Tombol Pilih Cepat di Kasir/Servis */
    .hp-pick-btn {
      margin-top: 6px;
      width: 100%;
      padding: 8px 12px;
      border-radius: 8px;
      border: 1.5px dashed #2563eb;
      background: #eff6ff;
      color: #1d4ed8;
      font-weight: 800;
      font-size: 12.5px;
      cursor: pointer;
      text-align: center;
    }
    /* Popup Picker Modal */
    #hpPickerOverlay {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.6);
      z-index: 99999;
      display: none;
      align-items: flex-end;
      justify-content: center;
    }
    #hpPickerOverlay.open { display: flex; }
    #hpPickerBox {
      background: #f8fafc;
      width: 100%;
      max-width: 680px;
      max-height: 85vh;
      border-radius: 16px 16px 0 0;
      padding: 14px;
      display: flex;
      flex-direction: column;
      box-shadow: 0 -8px 30px rgba(0,0,0,0.25);
    }
    #hpPickerGrid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
      overflow-y: auto;
      padding-bottom: 12px;
    }
    body.hp-grid-2col #hpPickerGrid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
    .hp-pcard {
      background: #fff;
      border: 1.5px solid #e2e8f0;
      border-left: 4px solid #0f1f3d;
      border-radius: 10px;
      padding: 9px 8px;
      cursor: pointer;
      text-align: left;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 4px;
    }
    .hp-pcard:active { transform: scale(0.97); border-color: #2563eb; }
    .hp-pcard-name { font-weight: 800; font-size: 12px; color: #0f172a; line-height: 1.25; }
    .hp-pcard-sub { font-size: 11px; color: #059669; font-weight: 700; }
    body.hp-grid-2col .hp-pcard-name { font-size: 14px; }
    body.hp-grid-2col .hp-pcard-sub { font-size: 13px; }
    /* Tampilan Rapi Khusus Layar HP (2 Kolom Normal / 1 Kolom Huruf Besar) */
    @media (max-width: 600px) {
      #listProduk, #listSparePart, #listStokBaterai, #listSemuaStok {
        grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
        gap: 8px !important;
      }
      body.hp-grid-2col #listProduk,
      body.hp-grid-2col #listSparePart,
      body.hp-grid-2col #listStokBaterai,
      body.hp-grid-2col #listSemuaStok {
        grid-template-columns: 1fr !important;
      }
      /* Judul & badge stok ditumpuk atas-bawah agar nama tidak pecah per huruf */
      #listProduk > div > div:first-child,
      #listSparePart > div > div:first-child,
      #listStokBaterai > div > div:first-child,
      #listSemuaStok > div > div:first-child {
        flex-direction: column !important;
        align-items: flex-start !important;
        gap: 4px !important;
      }
      /* Kotak harga ditumpuk atas-bawah agar Cost Price tidak terpotong */
      #listStokBaterai > div > div:nth-child(2),
      #listProduk > div > div:nth-child(2),
      #listSparePart > div > div:nth-child(2),
      #listSemuaStok > div > div:nth-child(2) {
        display: flex !important;
        flex-direction: column !important;
        gap: 6px !important;
      }
      #listProduk > div:not(.empty),
      #listSparePart > div:not(.empty),
      #listStokBaterai > div:not(.empty),
      #listSemuaStok > div:not(.empty) {
        word-break: normal !important;
        overflow-wrap: break-word !important;
      }
    }
  `;
  document.head.appendChild(style);

  // 2. SAMBUNGKAN DENGAN TOMBOL "HURUF BESAR" (toggleFontBesar)
  function syncGridCols() {
    const isLarge =
      document.body.classList.contains('font-besar') ||
      document.documentElement.classList.contains('font-besar') ||
      localStorage.getItem('ta_font_besar') === '1' ||
      localStorage.getItem('hp_grid_2col') === '1';
    document.body.classList.toggle('hp-grid-2col', isLarge);
  }
  syncGridCols();

  if (typeof window.toggleFontBesar === 'function') {
    const _origToggle = window.toggleFontBesar;
    window.toggleFontBesar = function () {
      const res = _origToggle.apply(this, arguments);
      const next = !document.body.classList.contains('hp-grid-2col');
      document.body.classList.toggle('hp-grid-2col', next);
      localStorage.setItem('hp_grid_2col', next ? '1' : '0');
      return res;
    };
  }

  // 3. QUICK FILTER CHIPS UNTUK DAFTAR STOK
  const LIST_IDS = ['listProduk', 'listSparePart', 'listStokBaterai', 'listSemuaStok'];

  function attachChipBar(listId) {
    const container = document.getElementById(listId);
    if (!container) return;

    let bar = document.getElementById('chips_' + listId);
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'chips_' + listId;
      bar.className = 'hp-chip-bar';
      container.parentNode.insertBefore(bar, container);
    }

    let activeFilter = 'ALL';

        function applyFilter() {
      const cards = [...container.children].filter(el => !el.classList.contains('empty'));
      cards.forEach(card => {
        if (card.querySelector('input[type="checkbox"]') && /select all|pilih semua|全选|print selected/i.test(card.textContent || '')) return;
        const txt = (card.textContent || '').trim();
        let show = true;
        if (activeFilter === 'LOW') {
          show = /⚠️|tipis|habis|low/i.test(txt);
        } else if (activeFilter !== 'ALL') {
          const re = new RegExp('\\b' + activeFilter.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
          show = re.test(txt);
        }
        card.classList.toggle('hp-hidden', !show);
      });
    }

    function rebuildChips() {
      const cards = [...container.children].filter(el => !el.classList.contains('empty'));
      if (cards.length < 2) { bar.innerHTML = ''; return; }

      const counts = {};
      let lowCount = 0;
      cards.forEach(card => {
        if (card.querySelector('input[type="checkbox"]') && /select all|pilih semua|全选|print selected/i.test(card.textContent || '')) return;
        const txt = (card.textContent || '').replace(/[^\w\s-]/g, ' ').trim();
        const words = txt.split(/\s+/).filter(w => w.length >= 2 && !/^(BATT|PART|JAM|RP|STOCK|STOK|MIN|SELLING|PRICE|COST|PROFIT|PILIH|SELECT|SELECTED|TERPILIH|PRINT|CETAK|BARCODE|BARCODES|ALL|SEMUA)$/i.test(w));
        const key = (words[0] || '').toUpperCase();
        if (key) counts[key] = (counts[key] || 0) + 1;
        if (/⚠️|tipis|habis|low/i.test(card.textContent || '')) lowCount++;
      });

        const topKeys = Object.entries(counts)
        .filter(([, c]) => c >= 1)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 50)
        .map(([k]) => k);

      let html = `<button type="button" class="hp-chip ${activeFilter === 'ALL' ? 'active' : ''}" data-f="ALL">Semua (${cards.length})</button>`;
      topKeys.forEach(k => {
        html += `<button type="button" class="hp-chip ${activeFilter === k ? 'active' : ''}" data-f="${esc(k)}">${esc(k)}</button>`;
      });
      if (lowCount > 0) {
        html += `<button type="button" class="hp-chip warn ${activeFilter === 'LOW' ? 'active' : ''}" data-f="LOW">⚠️ Tipis (${lowCount})</button>`;
      }
      bar.innerHTML = html;
      bar.querySelectorAll('.hp-chip').forEach(btn => {
        btn.onclick = () => {
          activeFilter = btn.dataset.f;
          bar.querySelectorAll('.hp-chip').forEach(b => b.classList.toggle('active', b === btn));
          applyFilter();
        };
      });
      applyFilter();
    }

    let raf = null;
    new MutationObserver(() => {
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = null; rebuildChips(); });
    }).observe(container, { childList: true });
    rebuildChips();
  }

  // 4. POPUP GRID PICKER UNTUK DROPDOWN KASIR / SERVIS / RESTOCK
  const PICKER_SELECTS = ['selProduk', 'selSparePart', 'selBateraiServis', 'bTipeSel', 'beTipeSel', 'rsItem'];

  const overlay = document.createElement('div');
  overlay.id = 'hpPickerOverlay';
  overlay.innerHTML = `
    <div id="hpPickerBox">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <b id="hpPickerTitle" style="font-size:15px;color:#0f1f3d;">Pilih Item</b>
        <button type="button" id="hpPickerClose" style="background:#ef4444;color:#fff;border:none;border-radius:8px;padding:5px 12px;font-weight:700;cursor:pointer;">Tutup</button>
      </div>
      <input id="hpPickerSearch" type="text" placeholder="Cari cepat..." style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;margin-bottom:6px;font-size:13px;">
      <div id="hpPickerChips" class="hp-chip-bar"></div>
      <div id="hpPickerGrid"></div>
    </div>
  `;
  document.body.appendChild(overlay);

  const closePicker = () => overlay.classList.remove('open');
  overlay.addEventListener('click', e => { if (e.target === overlay) closePicker(); });
  document.getElementById('hpPickerClose').onclick = closePicker;

  function openGridPicker(selectEl, title) {
    const opts = [...selectEl.options].filter(o => o.value && !o.disabled);
    const searchEl = document.getElementById('hpPickerSearch');
    const chipsEl = document.getElementById('hpPickerChips');
    const gridEl = document.getElementById('hpPickerGrid');
    document.getElementById('hpPickerTitle').textContent = title || 'Pilih Item';
    searchEl.value = '';

    let activeBrand = 'ALL';
    const brandMap = {};
    opts.forEach(o => {
      const w = (o.text.replace(/[^\w\s-]/g, ' ').trim().split(/\s+/)[0] || '').toUpperCase();
      if (w.length >= 2) brandMap[w] = (brandMap[w] || 0) + 1;
    });
    const brands = Object.entries(brandMap).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k]) => k);

    function renderGrid() {
      const q = searchEl.value.trim().toLowerCase();
      const filtered = opts.filter(o => {
        const t = o.text.toLowerCase();
        if (q && !t.includes(q)) return false;
        if (activeBrand !== 'ALL' && !t.includes(activeBrand.toLowerCase())) return false;
        return true;
      });  
      gridEl.innerHTML = filtered.length
        ? filtered.map(o => {
            // Hanya potong pemisah antar-kolom (yang diapit spasi), bukan tanda "-" di kode seri jam
            const parts = o.text.split(/\s+[—|]\s+|\s+-\s+/);
            let rawName = (parts[0] || o.text).trim();
            const sub = parts.slice(1).join(' • ').trim();

            // Pisahkan label (stock 1) / (stok 1) jadi badge rapi
            let stockBadge = '';
            const mStock = rawName.match(/\(([^)]*(?:stok|stock|库存)[^)]*)\)/i);
            if (mStock) {
              stockBadge = mStock[1].trim();
              rawName = rawName.replace(mStock[0], '').trim();
            }

            return `<button type="button" class="hp-pcard" data-val="${esc(o.value)}">
              <div class="hp-pcard-name">${esc(rawName)}</div>
              <div class="hp-pcard-foot">
                ${sub ? `<span class="hp-pcard-sub">${esc(sub)}</span>` : '<span></span>'}
                ${stockBadge ? `<span class="hp-pcard-stock">${esc(stockBadge)}</span>` : ''}
              </div>
            </button>`;
          }).join('')
        : '<div style="grid-column:1/-1;text-align:center;padding:24px;color:#64748b;">Tidak ada item cocok</div>';

      gridEl.querySelectorAll('.hp-pcard').forEach(btn => {
        btn.onclick = () => {
          selectEl.value = btn.dataset.val;
          selectEl.dispatchEvent(new Event('change', { bubbles: true }));
          closePicker();
        };
      });
    }

    chipsEl.innerHTML =
      `<button type="button" class="hp-chip active" data-b="ALL">Semua (${opts.length})</button>` +
      brands.map(b => `<button type="button" class="hp-chip" data-b="${esc(b)}">${esc(b)}</button>`).join('');

    chipsEl.querySelectorAll('.hp-chip').forEach(c => {
      c.onclick = () => {
        activeBrand = c.dataset.b;
        chipsEl.querySelectorAll('.hp-chip').forEach(x => x.classList.toggle('active', x === c));
        renderGrid();
      };
    });

    searchEl.oninput = renderGrid;
    renderGrid();
    overlay.classList.add('open');
  }

  function initAll() {
    LIST_IDS.forEach(attachChipBar);
        // Sembunyikan label & tombol hijau lama "Pilih Cepat Tipe Baterai" (ID/EN/ZH)
    document.querySelectorAll('label, div, p, span').forEach(el => {
      const txt = (el.textContent || '').trim();
      const orig = (el.getAttribute('data-i18n-orig') || '').trim();
      if (
        el.children.length === 0 &&
        /^(Pilih Cepat Tipe Baterai|Quick Select Battery Type|快[捷速]选择电池)/i.test(txt || orig)
      ) {
        el.style.display = 'none';
        const next = el.nextElementSibling;
        if (next && next.tagName === 'DIV' && !next.querySelector('select, input')) {
          next.style.display = 'none';
        }
      }
    });
    PICKER_SELECTS.forEach(id => {
      const sel = document.getElementById(id);
      if (!sel || document.getElementById('hpBtn_' + id)) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'hpBtn_' + id;
      btn.className = 'hp-pick-btn';
      btn.textContent = '🔲 Pilih Cepat (Grid)';
      btn.onclick = () => openGridPicker(sel, 'Pilih Item');
      sel.parentNode.insertBefore(btn, sel.nextSibling);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    setTimeout(initAll, 400);
  }
})();

// =========================================================
// FITUR PEMAKAIAN BATERAI GRATIS / INTERNAL (OPSI B)
// =========================================================

async function catatBateraiGratis({ bateraiId, kategori, keterangan = '', noNota = null, qty = 1 }) {
  if (!isPemilik()) {
    throw new Error(t3('Fitur Baterai Gratis khusus Pemilik.', 'Free Battery feature is Owner-only.', '免费电池功能仅限店主使用。'));
  }
  if (!bateraiId) {
    throw new Error(t3('Tipe baterai wajib dipilih.', 'Battery type is required.', '必须选择电池型号。'));
  }
  const qtyNum = Math.floor(Number(qty || 1));
  if (!Number.isInteger(qtyNum) || qtyNum <= 0) {
    throw new Error(t3('Jumlah (Qty) wajib angka bulat minimal 1.', 'Quantity must be a whole number of at least 1.', '数量必须为至少 1 的整数。'));
  }

  const mapLegacyKat = {
    bonus_beli_jam: 'BONUS',
    kenalan_saudara: 'RELASI',
    display_rusak: 'RUSAK_DISPLAY'
  };
  const rawKat = String(kategori || 'RELASI').trim();
  const katFinal = mapLegacyKat[rawKat.toLowerCase()] || rawKat.toUpperCase();
  const allowedKat = ['BONUS', 'RELASI', 'PRIVE', 'RUSAK_DISPLAY'];
  const pKategori = allowedKat.includes(katFinal) ? katFinal : 'RELASI';

  const pKeterangan = String(keterangan || '').trim() || (pKategori === 'BONUS' ? 'Bonus pembelian jam' : '');
  if (!pKeterangan) {
    throw new Error(t3('Keterangan / nama penerima wajib diisi.', 'Description / recipient name is required.', '必须填写说明/领取人姓名。'));
  }
  const pNoNota = (noNota && String(noNota).trim()) ? String(noNota).trim() : null;

  const { data, error } = await supabaseClient.rpc('catat_baterai_gratis', {
    p_sb_id: String(bateraiId),
    p_qty: qtyNum,
    p_kategori: pKategori,
    p_no_nota: pNoNota,
    p_keterangan: pKeterangan
  });

  if (error) {
    throw new Error(t3('Gagal mencatat baterai gratis: ', 'Failed to log free battery: ', '记录免费电池失败：') + error.message);
  }

  const row = Array.isArray(data) ? data[0] : (data && typeof data === 'object' ? data : {});
  const sbMem = (db.stokBaterai || []).find(x => String(x.id) === String(bateraiId));
  const namaBat = row?.nama_baterai || row?.tipe || sbMem?.tipe || String(bateraiId);
  const hppSatuan = Number(row?.hpp_satuan ?? 0);
  const totalHpp = Number(row?.total_hpp ?? (hppSatuan * qtyNum));

  if (pKategori !== 'BONUS' && typeof kirimTelegram === 'function') {
    try {
      const namaUser = window.currentUserProfil?.nama || sessionStorage.getItem('ta_user') || 'Pemilik';
      const pesanTg = [
        'ALERT BATERAI GRATIS',
        `Kategori: ${pKategori}`,
        `Baterai: ${namaBat} (${qtyNum} pcs)`,
        totalHpp > 0 ? `HPP: ${rp(totalHpp)}` : '',
        pNoNota ? `No. Nota: ${pNoNota}` : '',
        `Keterangan: ${pKeterangan}`,
        `Dicatat oleh: ${namaUser}`
      ].filter(Boolean).join('\n');
      await kirimTelegram(pesanTg);
    } catch (_) {}
  }

  return { nama_baterai: namaBat, hpp_satuan: hppSatuan, total_hpp: totalHpp, qty: qtyNum, kategori: pKategori };
}

// --- Helper UI untuk Checkout & Modal Cepat (Khusus Pemilik) ---

async function muatDropdownBateraiGratis(selectElementId) {
  const el = document.getElementById(selectElementId);
  if (!el || !isPemilik()) return;

  const { data, error } = await supabaseClient
    .from('stok_baterai')
    .select('id, tipe, stok')
    .gt('stok', 0)
    .order('tipe', { ascending: true });

  const labelPilih = t3('-- Pilih tipe baterai --', '-- Select battery type --', '-- 选择电池型号 --');
  const labelStok = t3('Stok', 'Stock', '库存');

  const rows = (!error && Array.isArray(data)) ? data : (db.stokBaterai || []).filter(b => Number(b.stok || 0) > 0);
  el.innerHTML = `<option value="">${esc(labelPilih)}</option>` +
    rows.map(b => `<option value="${esc(b.id)}">${esc(b.tipe)} (${esc(labelStok)}: ${Number(b.stok || 0)})</option>`).join('');
}

function togglePilihBonusBaterai(aktif) {
  const wrap = document.getElementById('wrapSelectBonusBat');
  if (!wrap) return;
  if (aktif && !isPemilik()) {
    const rTdk = document.querySelector('input[name="optBonusBat"][value="tidak"]');
    if (rTdk) rTdk.checked = true;
    wrap.style.display = 'none';
    return;
  }
  wrap.style.display = aktif ? 'block' : 'none';
  if (aktif) muatDropdownBateraiGratis('selectBonusBaterai');
}

function bukaModalBateraiGratis() {
  if (!isPemilik()) {
    return flash(t3('Fitur Baterai Gratis khusus Pemilik.', 'Free Battery feature is Owner-only.', '免费电池功能仅限店主使用。'), 'err');
  }
  const modal = document.getElementById('modalBateraiGratis');
  if (!modal) return;
  if (document.getElementById('bgKategori')) document.getElementById('bgKategori').value = 'RELASI';
  if (document.getElementById('bgQty')) document.getElementById('bgQty').value = '1';
  if (document.getElementById('bgNoNota')) document.getElementById('bgNoNota').value = '';
  if (document.getElementById('bgKeterangan')) document.getElementById('bgKeterangan').value = '';
  if (typeof terapkanBahasa === 'function') terapkanBahasa();
  muatDropdownBateraiGratis('bgBateraiId');
  modal.style.display = 'flex';
}

function tutupModalBateraiGratis() {
  const modal = document.getElementById('modalBateraiGratis');
  if (modal) modal.style.display = 'none';
}

let isSavingBateraiGratis = false;
async function simpanBateraiGratisManual() {
  if (!isPemilik()) {
    return flash(t3('Fitur Baterai Gratis khusus Pemilik.', 'Free Battery feature is Owner-only.', '免费电池功能仅限店主使用。'), 'err');
  }
  if (isSavingBateraiGratis) return;
  const kategori = document.getElementById('bgKategori')?.value || 'RELASI';
  const bateraiId = document.getElementById('bgBateraiId')?.value || '';
  const qty = Number(document.getElementById('bgQty')?.value || 1);
  const noNota = (document.getElementById('bgNoNota')?.value || '').trim() || null;
  const keterangan = (document.getElementById('bgKeterangan')?.value || '').trim();

  if (!keterangan) {
    return flash(t3('Keterangan / nama penerima wajib diisi.', 'Notes / recipient name is required.', '必须填写备注或领取人姓名。'), 'err');
  }

  isSavingBateraiGratis = true;
  try {
    const res = await catatBateraiGratis({ bateraiId, kategori, keterangan, noNota, qty });
    tutupModalBateraiGratis();
    await tarikSemuaData();
    const latest = (db.bateraiGratis || [])[0];
    const hppFinal = Number(res.total_hpp || (latest && String(latest.baterai_id || '') === String(bateraiId) ? latest.total_hpp : 0) || 0);
    const infoHpp = hppFinal > 0 ? ` — FIFO: ${rp(hppFinal)}` : '';
    flash(
      t3(
        `Baterai gratis dicatat: ${res.nama_baterai} x${res.qty} [${res.kategori}]${infoHpp}`,
        `Free battery logged: ${res.nama_baterai} x${res.qty} [${res.kategori}]${infoHpp}`,
        `免费电池已记录：${res.nama_baterai} x${res.qty} [${res.kategori}]${infoHpp}`
      ),
      'ok'
    );
  } catch (err) {
    flash(err.message || String(err), 'err');
  } finally {
    isSavingBateraiGratis = false;
  }
}

function sembunyikanDropdownGaransi() {
  const sel = document.getElementById('sGaransi');
  if (!sel) return;
  const wrap = sel.parentElement;
  const optGaransi = Array.from(sel.options).find(o => o.value === 'garansi');
  const sedangKlaim = !!(document.getElementById('sParentId')?.value || (typeof modeKlaimProdukJualId !== 'undefined' && modeKlaimProdukJualId));
  const pemilik = typeof isPemilik === 'function' && isPemilik();

  if (wrap) wrap.style.display = '';
  if (wrap && wrap.parentElement) wrap.parentElement.style.gridTemplateColumns = '';

  if (pemilik) {
    if (optGaransi) { optGaransi.disabled = false; optGaransi.hidden = false; }
    if (sedangKlaim) {
      sel.value = 'luar';
      sel.disabled = true;
    } else {
      sel.disabled = false;
      if (!sel.value) sel.value = 'luar';
    }
  } else {
    // Kasir & Admin: nonaktifkan & sembunyikan opsi manual 'garansi' (hanya boleh lewat tombol Klaim Garansi),
    // namun tetap izinkan memilih 'luar' (servis berbayar bergaransi) atau 'tanpa' (kaca/kristal/poles/custom 0 bln)
    if (optGaransi) { optGaransi.disabled = true; optGaransi.hidden = true; }
    if (sedangKlaim) {
      sel.value = 'luar';
      sel.disabled = true;
    } else {
      sel.disabled = false;
      if (!sel.value || sel.value === 'garansi') sel.value = 'luar';
    }
  }
}

document.addEventListener('DOMContentLoaded', () => setTimeout(sembunyikanDropdownGaransi, 450));
setTimeout(sembunyikanDropdownGaransi, 1050);

// === MODUL AUTO-LOGOUT SEMUA AKUN ===
(function () {
  const AUTO_LOGOUT_MENIT = 10; // Ubah angka ini (misal: 15, 30, atau 60 menit)
  const KEY_LAST_ACTIVE = 'horopos_last_active';

  function catatAktivitas() {
    localStorage.setItem(KEY_LAST_ACTIVE, String(Date.now()));
  }

  ['click', 'keydown', 'touchstart', 'scroll', 'mousemove'].forEach(ev => {
    window.addEventListener(ev, catatAktivitas, { passive: true });
  });

  catatAktivitas();

  setInterval(async () => {
    if (typeof supabaseClient === 'undefined') return;
    const last = Number(localStorage.getItem(KEY_LAST_ACTIVE) || Date.now());
    const selisihMenit = (Date.now() - last) / 60000;

    if (selisihMenit >= AUTO_LOGOUT_MENIT) {
      try {
        const { data } = await supabaseClient.auth.getSession();
        if (data && data.session) {
          localStorage.removeItem(KEY_LAST_ACTIVE);
          await supabaseClient.auth.signOut();
          location.reload();
        }
      } catch (_) {}
    }
  }, 30000); // Cek setiap 30 detik
})();

// === MODUL MASTER HARGA (SETTING), TAMBAH BARU, AUTO-FILL & NONAKTIFKAN UNIFIED RESTOCK ===
(function () {
  function pasangDatalist(inputId, listId, items, onMatch) {
    const inp = $(inputId);
    if (!inp) return;
    let dl = $(listId);
    if (!dl) {
      dl = document.createElement('datalist');
      dl.id = listId;
      document.body.appendChild(dl);
      inp.setAttribute('list', listId);
      inp.addEventListener('change', () => onMatch(inp.value.trim()));
      inp.addEventListener('input', () => onMatch(inp.value.trim()));
    }
    dl.innerHTML = items.map(nama => `<option value="${esc(nama)}"></option>`).join('');
  }

  function pasangKartuMasterHarga() {
    const secSetting = $('setting');
    if (!secSetting || !isPemilik()) return;
    if ($('cardMasterHarga')) return;

    const card = document.createElement('div');
    card.className = 'card';
    card.id = 'cardMasterHarga';
    card.innerHTML = `
      <h3>💰 ${t3('Master Harga Modal & Jual (Khusus Pemilik)', 'Master Cost & Selling Price (Owner Only)', '成本与售价主数据（仅店主）')}</h3>
      <p style="font-size:12px;color:#64748b;margin-top:0">${t3('Input barang baru atau ubah harga modal & jual di satu tempat. Otomatis terpanggil saat input Produk, Spare Part, Baterai, maupun Pembelian Supplier.', 'Add new items or update cost & selling prices in one place. Auto-filled in Products, Spare Parts, Batteries, and Supplier Purchases.', '在一处录入新品或修改成本价与售价。录入商品、配件、电池或供应商采购时自动调用。')}</p>

      <!-- FORM TAMBAH MASTER BARU -->
      <div style="background:#f8fafc;border:1px dashed #cbd5e1;border-radius:10px;padding:12px;margin-bottom:14px;">
        <p style="font-weight:700;font-size:12px;color:#0f172a;margin:0 0 8px 0;">${t3('Tambah Master Barang Baru', 'Add New Master Item', '添加新主数据商品')}</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <select id="mhNewTipe" onchange="toggleFieldMasterHarga()" style="width:auto;min-width:135px;">
            <option value="produk">${t3('Produk (Jam)', 'Product (Watch)', '商品（手表）')}</option>
            <option value="sparepart">${t3('Spare Part', 'Spare Part', '配件')}</option>
            <option value="stok_baterai">${t3('Baterai', 'Battery', '电池')}</option>
          </select>
          <input id="mhNewNama" placeholder="${t3('Nama Produk / Spare Part / Tipe Baterai *', 'Product / Spare Part / Battery Type Name *', '商品 / 配件 / 电池型号名称 *')}" style="flex:1;min-width:180px;">
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <input type="number" min="0" id="mhNewBeli" placeholder="${t3('Harga Modal (Rp)', 'Cost Price (Rp)', '成本价（Rp）')}" style="flex:1;min-width:130px;">
          <input type="number" min="0" id="mhNewJual" placeholder="${t3('Harga Jual (Rp)', 'Selling Price (Rp)', '售价（Rp）')}" style="flex:1;min-width:130px;">
          <div id="mhWrapKhusus" style="display:none;flex:1;min-width:150px;">
          <input type="number" min="0" id="mhNewKhusus" placeholder="${t3('Harga Khusus (Jam Biasa)', 'Special Price (Regular Watch)', '特价（普通手表）')}" style="width:100%;box-sizing:border-box;">
          </div>
          <input id="mhNewMerek" placeholder="${t3('Merek (khusus Jam)', 'Brand (Watches only)', '品牌（仅手表）')}" style="width:150px;">
          <input id="mhNewBarcode" placeholder="${t3('Barcode / Serial', 'Barcode / Serial', '条形码 / 序列号')}" style="width:150px;">
          <input id="mhNewStok" type="number" min="0" placeholder="${t3('Stok Awal (0)', 'Initial Stock (0)', '期初库存 (0)')}" style="width:120px;">
          <label id="mhFotoWrap" style="display:inline-flex;align-items:center;gap:6px;padding:8px 12px;border:1.5px dashed #94a3b8;border-radius:8px;background:#f8fafc;cursor:pointer;font-size:13px;color:#334155;">
          <img id="mhFotoPreview" style="display:none;width:28px;height:28px;object-fit:cover;border-radius:4px;">
          <span id="mhFotoLabel">📷 ${t3('Foto Produk', 'Product Photo', '产品图片')}</span>
          <input id="mhNewFoto" type="file" accept="image/*" capture="environment" style="display:none;" onchange="uploadFotoMasterHarga(this.files[0]); this.value='';">
          </label>
          <button class="btn ok" onclick="tambahMasterHargaBaru()" style="width:auto;padding:10px 18px;">${t3('+ Simpan Master', '+ Save Master', '+ 保存主数据')}</button>
        </div>
      </div>

      <!-- CARI & FILTER -->
      <div style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
        <input id="cariMasterHarga" placeholder="${t3('🔍 Cari nama barang / tipe...', '🔍 Search item name / type...', '🔍 搜索商品名称/型号...')}" oninput="renderMasterHarga()" style="flex:1;min-width:180px;">
        <select id="filterMasterHarga" onchange="renderMasterHarga()" style="width:auto;min-width:130px;">
          <option value="semua">${t3('Semua Kategori', 'All Categories', '全部分类')}</option>
          <option value="produk">${t3('Produk (Jam)', 'Product (Watch)', '商品（手表）')}</option>
          <option value="sparepart">${t3('Spare Part', 'Spare Part', '配件')}</option>
          <option value="stok_baterai">${t3('Baterai', 'Battery', '电池')}</option>
        </select>
      </div>
      <div id="listMasterHarga" style="max-height:420px;overflow-y:auto;overflow-x:auto;border:1px solid #e2e8f0;border-radius:8px;"></div>
    `;
    secSetting.insertBefore(card, secSetting.firstChild);
  }
  
    window.tempFotoMH = '';
  window.uploadFotoMasterHarga = async function (file) {
    const inp = $('mhNewFoto');
    if (!file) return;

    const T_UP = {
      id: {
        waitBtn: '⏳ Tunggu Foto...',
        compress: '⏳ Mengompres...',
        upload: '⏳ Mengunggah...',
        retry: (c) => `⏳ Ulangi (${c}/3)...`,
        ready: '✅ Foto Siap',
        flashOk: 'Foto produk siap disimpan',
        failLbl: '❌ Gagal, Coba Lagi',
        flashErr: 'Gagal upload foto: ',
        timeout: 'Koneksi lambat (timeout)',
        fail: 'Upload gagal'
      },
      en: {
        waitBtn: '⏳ Wait Photo...',
        compress: '⏳ Compressing...',
        upload: '⏳ Uploading...',
        retry: (c) => `⏳ Retry (${c}/3)...`,
        ready: '✅ Photo Ready',
        flashOk: 'Product photo ready to save',
        failLbl: '❌ Failed, Retry',
        flashErr: 'Photo upload failed: ',
        timeout: 'Slow connection (timeout)',
        fail: 'Upload failed'
      },
      zh: {
        waitBtn: '⏳ 等待图片...',
        compress: '⏳ 正在压缩...',
        upload: '⏳ 正在上传...',
        retry: (c) => `⏳ 重试 (${c}/3)...`,
        ready: '✅ 图片就绪',
        flashOk: '产品图片已准备好保存',
        failLbl: '❌ 失败，请重试',
        flashErr: '上传图片失败：',
        timeout: '连接超时',
        fail: '上传失败'
      }
    };
    const lang = localStorage.getItem('ta_lang') || 'id';
    const t = T_UP[lang] || T_UP.id;

    const lbl = $('mhFotoLabel'), prev = $('mhFotoPreview');
    const btnSimpan = document.querySelector('button[onclick*="tambahMasterHargaBaru"]');
    const teksAsliBtn = btnSimpan ? btnSimpan.textContent : '';

    // Kunci tombol Simpan selama proses unggah agar produk tidak tersimpan sebelum foto siap
    if (btnSimpan) {
      btnSimpan.disabled = true;
      btnSimpan.style.opacity = '0.6';
      btnSimpan.textContent = t.waitBtn;
    }
    if (lbl) lbl.textContent = t.compress;

    try {
      // 1. Kompres gambar dengan batas waktu 10 detik agar tidak macet di HP/Tablet
      const fileKecil = await new Promise((resolve) => {
        let selesai = false;
        const done = (res) => { if (!selesai) { selesai = true; resolve(res); } };
        setTimeout(() => done(file), 10000);

        const img = new Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
          URL.revokeObjectURL(url);
          try {
            const max = 800;
            let w = img.width, h = img.height;
            if (w > max || h > max) {
              if (w > h) { h = Math.round(h * max / w); w = max; }
              else { w = Math.round(w * max / h); h = max; }
            }
            const c = document.createElement('canvas');
            c.width = w; c.height = h;
            c.getContext('2d').drawImage(img, 0, 0, w, h);
            c.toBlob(b => done(b || file), 'image/jpeg', 0.75);
          } catch (_) {
            done(file);
          }
        };
        img.onerror = () => { URL.revokeObjectURL(url); done(file); };
        img.src = url;
      });

      // 2. Upload ke Cloudinary dengan timeout 20 detik + auto-retry maks 3x
      let data = null;
      let lastErr = null;
      for (let coba = 1; coba <= 3; coba++) {
        if (lbl) lbl.textContent = coba === 1 ? t.upload : t.retry(coba);
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 20000);
        try {
          const fd = new FormData();
          fd.append('file', fileKecil, 'produk.jpg');
          fd.append('upload_preset', 'horopos_produk');
          const res = await fetch('https://api.cloudinary.com/v1_1/sz9gm896/image/upload', {
            method: 'POST',
            body: fd,
            signal: ctrl.signal
          });
          clearTimeout(timer);
          const json = await res.json();
          if (!res.ok) throw new Error(json.error?.message || t.fail);
          data = json;
          break;
        } catch (e) {
          clearTimeout(timer);
          lastErr = e.name === 'AbortError' ? new Error(t.timeout) : e;
          if (coba < 3) await new Promise(r => setTimeout(r, 1500));
        }
      }
      if (!data) throw lastErr || new Error(t.fail);

      window.tempFotoMH = data.secure_url.replace('/upload/', '/upload/w_600,c_limit,q_auto,f_auto/');
      if (prev) { prev.src = window.tempFotoMH; prev.style.display = 'inline-block'; }
      if (lbl) lbl.textContent = t.ready;
      flash(t.flashOk);
    } catch (err) {
      window.tempFotoMH = '';
      if (prev) prev.style.display = 'none';
      if (lbl) lbl.textContent = t.failLbl;
      flash(t.flashErr + err.message, 'err');
    } finally {
      if (inp) inp.value = '';
      if (btnSimpan) {
        btnSimpan.disabled = false;
        btnSimpan.style.opacity = '';
        btnSimpan.textContent = teksAsliBtn || '+ Simpan Master';
      }
    }
  };


  window.tambahMasterHargaBaru = async function () {
    if (!isPemilik()) return flash('Hanya Pemilik yang dapat menambah Master Harga.', 'err');
    const tipe = $('mhNewTipe')?.value || 'produk';
    const nama = txt('mhNewNama');
    const beli = Math.max(0, num('mhNewBeli'));
    const jual = Math.max(0, num('mhNewJual'));
    const merek = txt('mhNewMerek');
    let barcode = txt('mhNewBarcode');
    const stokAwal = Math.max(0, num('mhNewStok'));
    if (!nama) return flash('Nama barang / tipe baterai wajib diisi', 'err');

    try {
      let newId, data;
        if (tipe === 'produk') {
        if ((db.produk || []).some(p => p.nama.toLowerCase() === nama.toLowerCase())) return flash('Produk ini sudah ada di Master Harga', 'err');
        if (!barcode) {
          barcode = generateNextBarcodeSas();
        }
        if (barcode && (db.produk || []).some(p => p.barcode === barcode)) return flash('Barcode sudah dipakai produk lain', 'err');
        newId = genId('PRD');
        data = { id: newId, nama, merek, barcode, harga_jual: jual, stok: stokAwal, updated_at: nowISO() };
        if (window.tempFotoMH) data.foto = window.tempFotoMH;
            } else if (tipe === 'sparepart') {
        if ((db.sparePart || []).some(s => s.nama.toLowerCase() === nama.toLowerCase())) return flash('Spare Part ini sudah ada di Master Harga', 'err');
        const servisRaw = $('mhNewServis')?.value;
        const hargaServis = (servisRaw !== '' && servisRaw != null) ? Math.max(0, +servisRaw || 0) : null;
        newId = genId('SP');
        data = { id: newId, nama, kategori: 'Lainnya', harga_jual: jual, harga_servis: hargaServis, stok: stokAwal, min_stok: 2, updated_at: nowISO() };
      } else {
            const tipeBat = nama.toUpperCase();
      if ((db.stokBaterai || []).some(b => b.tipe.toUpperCase() === tipeBat)) return flash('Tipe Baterai ini sudah ada di Master Harga', 'err');
      const khusus = Math.max(0, num('mhNewKhusus'));
      const servisRaw = $('mhNewServis')?.value;
      const hargaServis = (servisRaw !== '' && servisRaw != null) ? Math.max(0, +servisRaw || 0) : null;
      newId = genId('SB');
      data = {
        id: newId,
        tipe: tipeBat,
        harga_jual: jual,
        harga_khusus: khusus > 0 ? khusus : null,
        harga_servis: hargaServis,
        stok: stokAwal,
        min_stok: 5
      };
      }
      if (isPemilik()) await simpanModal(tipe, newId, beli);
      await dbOk(supabaseClient.from(tipe).insert([data]));
      // Batch FIFO awal untuk stok > 0 sudah dibuat otomatis oleh trigger AUTO_SYNC Supabase saat insert.
      const logExtraNew = (tipe === 'stok_baterai' || tipe === 'sparepart')
        ? `${data.harga_khusus ? ', Khusus ' + rp(data.harga_khusus) : ''}${data.harga_servis !== null && data.harga_servis !== undefined ? ', Harga Servis ' + rp(data.harga_servis) : ''}`
        : '';
      await catatLog('MASTER_HARGA', `Tambah master ${tipe}: ${nama} (Modal ${rp(beli)}, Jual ${rp(jual)}${logExtraNew})`);
      ['mhNewNama', 'mhNewBeli', 'mhNewJual', 'mhNewKhusus', 'mhNewServis'].forEach(id => { if ($(id)) $(id).value = ''; });
      flash(`Master "${nama}" berhasil ditambahkan!`);
      tarikSemuaData();
      if ($('mhNewMerek')) $('mhNewMerek').value = '';
      if ($('mhNewBarcode')) $('mhNewBarcode').value = '';
      if ($('mhNewStok')) $('mhNewStok').value = '';
      window.tempFotoMH = '';
      if ($('mhFotoPreview')) $('mhFotoPreview').style.display = 'none';
      if ($('mhFotoLabel')) $('mhFotoLabel').textContent = '📷 Foto Produk';
    } catch (e) {
      flash('Gagal menambah master: ' + e.message, 'err');
    }
  };

    window.toggleFieldMasterHarga = function () {
    const val = $('mhNewTipe')?.value || 'produk';
    const isProduk = val === 'produk';
    const isBat = val === 'stok_baterai';
    const isServisItem = isBat || val === 'sparepart';
    if ($('mhNewMerek')) $('mhNewMerek').style.display = isProduk ? '' : 'none';
    if ($('mhNewBarcode')) $('mhNewBarcode').style.display = isProduk ? '' : 'none';
    if ($('mhFotoWrap')) $('mhFotoWrap').style.display = isProduk ? 'inline-flex' : 'none';
    const wrapKhusus = $('mhWrapKhusus');
    if (wrapKhusus) {
      wrapKhusus.style.display = isBat ? 'block' : 'none';
      if (!$('mhWrapServis')) {
        const div = document.createElement('div');
        div.id = 'mhWrapServis';
        div.style.cssText = 'margin-top:6px;';
        div.innerHTML = `<label style="font-size:12px;color:#0284c7;font-weight:700;">Harga Servis</label><input type="number" min="0" id="mhNewServis" placeholder="Opsional" style="width:100%;box-sizing:border-box;">`;
        wrapKhusus.insertAdjacentElement('afterend', div);
      }
      if ($('mhWrapServis')) $('mhWrapServis').style.display = isServisItem ? 'block' : 'none';
    }
  };
  
  window.renderMasterHarga = function () {
    const el = $('listMasterHarga');
    if (!el || !isPemilik()) return;
        toggleFieldMasterHarga();
        const bcEl = $('mhNewBarcode');
    if (bcEl && !bcEl.value && ($('mhNewTipe')?.value || 'produk') === 'produk' && (db.produk || []).length > 0) {
      bcEl.value = generateNextBarcodeSas();
    }
    const q = txt('cariMasterHarga').toLowerCase();
    const f = $('filterMasterHarga')?.value || 'semua';

    const semua = [
      ...(db.produk || []).map(x => ({ tipe: 'produk', label: 'JAM', id: x.id, nama: x.nama, beli: x.harga_beli || 0, jual: x.harga_jual || 0 })),
      ...(db.sparePart || []).map(x => ({ tipe: 'sparepart', label: 'PART', id: x.id, nama: x.nama, beli: x.harga_beli || 0, jual: x.harga_jual || 0, servis: x.harga_servis })),
      ...(db.stokBaterai || []).map(x => ({ tipe: 'stok_baterai', label: 'BAT', id: x.id, nama: x.tipe, beli: x.harga_beli || 0, jual: x.harga_jual || 0, khusus: x.harga_khusus || 0, servis: x.harga_servis }))
    ].filter(x => (f === 'semua' || x.tipe === f) && (!q || x.nama.toLowerCase().includes(q)));

    if (!semua.length) {
      el.innerHTML = '<div class="empty" style="padding:16px">Barang tidak ditemukan</div>';
      return;
    }

    el.innerHTML = semua.map(x => {
    const key = `${x.tipe}_${x.id}`;
    const margin = x.jual > 0 ? Math.round(((x.jual - x.beli) / x.jual) * 100) + '%' : '-';
    const inputKhusus = (x.tipe === 'stok_baterai' ? `
    <div style="flex:1;min-width:0;">
    <p style="margin:0 0 2px 0;font-size:10px;color:#d97706;font-weight:600;">Harga Khusus</p>
    <input type="number" min="0" id="mhKhusus_${esc(key)}" value="${x.khusus > 0 ? x.khusus : ''}" placeholder="Opsional" style="width:100%;padding:7px;font-size:13px;box-sizing:border-box;">
    </div>` : '') + ((x.tipe === 'stok_baterai' || x.tipe === 'sparepart') ? `
    <div style="flex:1;min-width:0;">
    <p style="margin:0 0 2px 0;font-size:10px;color:#0284c7;font-weight:600;">Harga Servis</p>
    <input type="number" min="0" id="mhServis_${esc(key)}" value="${x.servis !== null && x.servis !== undefined ? x.servis : ''}" placeholder="Opsional" style="width:100%;padding:7px;font-size:13px;box-sizing:border-box;">
    </div>` : '');
    return `<div style="padding:10px 12px;border-bottom:1px solid #e2e8f0;background:#fff;">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">
    <div style="min-width:0;">
    <span class="badge proses" style="font-size:9px;margin-right:4px;">${x.label}</span>
    <strong style="font-size:14px;word-break:break-word;">${esc(x.nama)}</strong>
    </div>
    <div style="white-space:nowrap;font-size:11px;color:#64748b;">
    <p style="display:inline;margin:0;">Margin</p>: <b>${margin}</b>
    </div>
    </div>
    <div style="display:flex;gap:6px;align-items:flex-end;">
    <div style="flex:1;min-width:0;">
    <p style="margin:0 0 2px 0;font-size:10px;color:#64748b;font-weight:600;">Harga Modal</p>
    <input type="number" min="0" id="mhBeli_${esc(key)}" value="${x.beli}" style="width:100%;padding:7px;font-size:13px;box-sizing:border-box;">
    </div>
    <div style="flex:1;min-width:0;">
    <p style="margin:0 0 2px 0;font-size:10px;color:#64748b;font-weight:600;">Harga Jual</p>
    <input type="number" min="0" id="mhJual_${esc(key)}" value="${x.jual}" style="width:100%;padding:7px;font-size:13px;box-sizing:border-box;">
    </div>
    ${inputKhusus}
    <button class="btn-sm ok" data-tipe="${esc(x.tipe)}" data-id="${esc(x.id)}" onclick="simpanSatuMasterHarga(this.dataset.tipe, this.dataset.id)" style="height:34px;padding:0 12px;white-space:nowrap;">Simpan</button>
    ${isModeHapusAktif() ? `<button class="btn-sm" data-tipe="${esc(x.tipe)}" data-id="${esc(x.id)}" data-nama="${esc(x.nama)}" onclick="hapusSatuMasterHarga(this.dataset.tipe, this.dataset.id, this.dataset.nama)" title="Hapus" style="height:34px;padding:0 10px;">🗑️</button>` : ''}
    </div>
    </div>`;
  }).join('');
  };

  window.simpanSatuMasterHarga = async function (tipe, id) {
    if (!isPemilik()) return flash('Hanya Pemilik yang dapat mengubah Master Harga.', 'err');
    const key = `${tipe}_${id}`;
    const beli = Math.max(0, +($(`mhBeli_${key}`)?.value) || 0);
    const jual = Math.max(0, +($(`mhJual_${key}`)?.value) || 0);
    try {const payload = { harga_jual: jual, updated_at: nowISO() };
    let logExtra = '';
       if (tipe === 'stok_baterai') {
      const khususRaw = $(`mhKhusus_${key}`)?.value;
      const khusus = khususRaw !== '' && khususRaw != null ? Math.max(0, +khususRaw || 0) : 0;
      payload.harga_khusus = khusus > 0 ? khusus : null;
      if (khusus > 0) logExtra += `, Khusus ${rp(khusus)}`;
    }
    if (tipe === 'stok_baterai' || tipe === 'sparepart') {
      const servisRaw = $(`mhServis_${key}`)?.value;
      const hargaServis = (servisRaw !== '' && servisRaw != null) ? Math.max(0, +servisRaw || 0) : null;
      payload.harga_servis = hargaServis;
      logExtra += (hargaServis !== null) ? `, Harga Servis ${rp(hargaServis)}` : ', Harga Servis: Normal';
    }
    await dbOk(supabaseClient.from(tipe).update(payload).eq('id', id));
    await simpanModal(tipe, id, beli);
    await catatLog('MASTER_HARGA', `Update ${tipe} (${id}): Modal ${rp(beli)}, Jual ${rp(jual)}${logExtra}`);


      flash('Master harga diperbarui!');
      tarikSemuaData();
    } catch (e) {
      flash('Gagal update harga: ' + e.message, 'err');
    }
  };
    window.hapusSatuMasterHarga = async function (tipe, id, nama) {
    if (!isModeHapusAktif()) return flash(pesanModeHapusTerkunci(), 'err');
    if (!isPemilik()) return flash('Hanya Pemilik yang dapat menghapus Master Harga.', 'err');
    if (!confirm(t3(`Hapus master "${nama}" secara permanen?\nPastikan stok item ini 0 agar tidak mengganggu stok aktif.`, `Permanently delete master item "${nama}"?\nMake sure its stock is 0 so active inventory is not affected.`, `永久删除主数据“${nama}”吗？\n请确保其库存为 0，以免影响当前库存。`))) return;
    try {
      await dbOk(supabaseClient.from(tipe).delete().eq('id', id));
      await supabaseClient.from('modal_barang').delete().eq('tipe', tipe).eq('item_id', id);
      await catatLog('MASTER_HARGA', `Hapus master ${tipe}: ${nama} (${id})`);
      flash(`Master "${nama}" dihapus!`);
      tarikSemuaData();
    } catch (e) {
      flash('Gagal menghapus: ' + e.message, 'err');
    }
  };


  function sinkronMasterHargaUI() {
      // Rapikan semua tombol Pilih Cepat, Tab Pengaturan, Kas Kecil, Uang Pas & Ekspor Excel
    document.querySelectorAll('button').forEach(btn => {
      const t = btn.textContent.trim();
      const isKecil = (t === '50rb' || t === 'Seiko' || t === 'Seiko 5');
      const isSedang = (
        t === 'Jam Mati' ||
        t.includes('Identitas') || t.includes('Identity') || t.includes('店铺信息') ||
        t.includes('Excel Penjualan') || t.includes('Excel Servis') ||
        t.includes('Potong Rantai 15rb') || t.includes('Springbar 10rb')
      );
      if (isKecil || isSedang) {
        const wrap = btn.parentElement;
                if (wrap && !wrap.dataset.gridRapi && Array.from(wrap.children).every(el => el.tagName === 'BUTTON')) {
          wrap.dataset.gridRapi = '1';
          wrap.style.display = 'grid';
          wrap.style.gridTemplateColumns = isKecil
            ? 'repeat(auto-fit, minmax(95px, 1fr))'
            : 'repeat(auto-fit, minmax(145px, 1fr))';
          wrap.style.gap = '8px';
          Array.from(wrap.children).forEach(b => {
            b.style.width = '100%';
            b.style.boxSizing = 'border-box';
            b.style.whiteSpace = 'normal';
            b.style.lineHeight = '1.25';
            b.style.padding = '10px 8px';
            b.style.textAlign = 'center';
            b.style.justifyContent = 'center';
            b.style.alignItems = 'center';
            b.style.margin = '0';
          });
        }
      }
    });

    if ($('cardRestockLain')) $('cardRestockLain').style.display = 'none';
    pasangKartuMasterHarga();
    if ($('listMasterHarga')) renderMasterHarga();

    pasangDatalist('pNama', 'dlMasterProduk', (db.produk || []).map(p => p.nama), val => {
      if (txt('pId')) return;
      const p = (db.produk || []).find(x => x.nama.toLowerCase() === val.toLowerCase());
      if (!p) return;
      if ($('pMerek') && p.merek) $('pMerek').value = p.merek;
      if ($('pHBeli') && isPemilik()) $('pHBeli').value = p.harga_beli || 0;
      if ($('pHJual')) $('pHJual').value = p.harga_jual || 0;
      if ($('pSerial') && p.barcode) $('pSerial').value = p.barcode;
    });

    pasangDatalist('spNama', 'dlMasterSparepart', (db.sparePart || []).map(s => s.nama), val => {
      const sp = (db.sparePart || []).find(x => x.nama.toLowerCase() === val.toLowerCase());
      if (!sp) return;
      if ($('spKat') && sp.kategori) $('spKat').value = sp.kategori;
      if ($('spBeli') && isPemilik()) $('spBeli').value = sp.harga_beli || 0;
      if ($('spJual')) $('spJual').value = sp.harga_jual || 0;
      if ($('spMin') && sp.min_stok !== undefined) $('spMin').value = sp.min_stok;
    });

    pasangDatalist('sbTipe', 'dlMasterBaterai', (db.stokBaterai || []).map(b => b.tipe), val => {
      const sb = (db.stokBaterai || []).find(x => x.tipe.toUpperCase() === val.toUpperCase());
      if (!sb) return;
      if ($('sbBeli') && isPemilik()) $('sbBeli').value = sb.harga_beli || 0;
      if ($('sbJual')) $('sbJual').value = sb.harga_jual || 0;
      if ($('sbMin') && sb.min_stok !== undefined) $('sbMin').value = sb.min_stok;
    });
  }

  if (typeof render === 'function') {
    const origRender = render;
    render = function (...args) {
      const res = origRender.apply(this, args);
      sinkronMasterHargaUI();
      return res;
    };
  }
  setTimeout(sinkronMasterHargaUI, 500);
})();

// === PISAHKAN MASTER HARGA KE MENU SENDIRI (KHUSUS PEMILIK) ===
(function () {
  if (window._masterHargaTerpisah) return;
  window._masterHargaTerpisah = true;

  function getLabelMenuMH() {
    const raw = (localStorage.getItem('ta_lang') || 'id').toLowerCase();
    if (raw.startsWith('zh')) return '价格主档';
    if (raw.startsWith('en')) return 'Price Master';
    return 'Master Harga';
  }

  function siapkanMenuMasterHarga() {
    const mainEl = document.querySelector('main');
    const menuAdmin = $('menuAdmin');
    if (!mainEl || !menuAdmin) return;

    // 1. Buat section khusus #master_harga
    let secMH = $('master_harga');
    if (!secMH) {
      secMH = document.createElement('section');
      secMH.id = 'master_harga';
      mainEl.appendChild(secMH);
    }

    // 2. Buat tombol menu di #menuAdmin (khusus Pemilik)
    let btnMH = $('btnMenuMasterHarga');
    if (!btnMH) {
      btnMH = document.createElement('button');
      btnMH.id = 'btnMenuMasterHarga';
      btnMH.className = 'menu-tile tile-amber';
      btnMH.setAttribute('onclick', "bukaMenu('master_harga')");
      const btnSetting = menuAdmin.querySelector("button[onclick*=\"'setting'\"]");
      if (btnSetting) menuAdmin.insertBefore(btnMH, btnSetting);
      else menuAdmin.appendChild(btnMH);
    }
    btnMH.style.display = (typeof isPemilik === 'function' && isPemilik()) ? '' : 'none';
    btnMH.innerHTML = `<i class="fa-solid fa-tags"></i> ${getLabelMenuMH()}`;

    // 3. Pindahkan kartu Master Harga dari #setting ke #master_harga
    const cardMH = $('cardMasterHarga');
    if (cardMH && cardMH.parentElement !== secMH) {
      secMH.appendChild(cardMH);
    }
  }

  // Hook bukaMenu agar bisa membuka 'master_harga' dengan aman
  if (typeof window.bukaMenu === 'function' && !window._bukaMenuMHHooked) {
    window._bukaMenuMHHooked = true;
    const _origBukaMenu = window.bukaMenu;
    window.bukaMenu = function (id) {
            if (id === 'master_harga') {
        if (typeof isPemilik === 'function' && !isPemilik()) {
          return typeof flash === 'function' && flash('Hanya Pemilik yang dapat mengakses Master Harga.', 'err');
        }
        siapkanMenuMasterHarga();
        _origBukaMenu.call(this, 'master_harga');
        const sec = $('master_harga');
        if (sec) sec.classList.add('active');
        const btnHome = document.querySelector("button[onclick*=\"bukaMenu('home')\"]");
        if (btnHome) {
          btnHome.style.display = '';
          if (btnHome.parentElement && btnHome.parentElement.style.display === 'none') {
            btnHome.parentElement.style.display = '';
          }
        }
        if (typeof window.renderMasterHarga === 'function') window.renderMasterHarga();
        window.scrollTo(0, 0);
        return;
      }
        return _origBukaMenu.apply(this, arguments);
    };
  }
  // Sinkron otomatis saat login, ganti bahasa, atau render ulang
  setInterval(siapkanMenuMasterHarga, 800);
})();

// === BLIND CASH COUNT UNTUK TUTUP KASIR (KHUSUS ROLE KASIR, ID / EN / ZH) ===
(function initBlindCloseShift() {
  if (window._blindCloseShiftInit) return;
  window._blindCloseShiftInit = true;

  function getBlindMsg() {
    const lang = (localStorage.getItem('ta_lang') || 'id').toLowerCase();
    if (lang.startsWith('zh')) {
      return '🔒 盲盘模式（收银员）：系统预期金额已隐藏。请直接清点抽屉内的实际现金并输入，系统将自动核对差异并发送报告给店主。';
    }
    if (lang.startsWith('en')) {
      return '🔒 Blind Count Mode (Cashier): System expected figures are hidden. Please count and enter the actual physical cash in the drawer; the variance will be calculated and sent to the Owner automatically.';
    }
    return '🔒 Mode Hitung Buta (Kasir): Angka sistem disembunyikan. Silakan hitung dan masukkan uang tunai fisik di laci secara jujur; selisih otomatis dihitung dan dikirim ke Pemilik.';
  }

  function terapkanBlindCloseShift() {
    if (typeof isKasir !== 'function' || !isKasir()) return;

    // Cari elemen yang memuat teks angka sistem di modal Tutup Kasir / Close Shift
    const polaSistem = /(Expected in Drawer|Seharusnya di Laci|Uang di Laci \(Sistem\)|应有现金|系统金额)/i;
    const kandidat = Array.from(document.querySelectorAll('div, table, section')).filter(el => {
      if (el.offsetParent === null) return false;
      const t = el.textContent || '';
      return polaSistem.test(t) && t.length < 600;
    });

    if (!kandidat.length) return;

    // Ambil wadah paling spesifik yang membungkus blok ringkasan angka sistem
    const boxRingkasan = kandidat[kandidat.length - 1];
    const targetWrap = boxRingkasan.closest('table') || boxRingkasan.parentElement || boxRingkasan;

    if (targetWrap.dataset.blindApplied === '1') {
      const info = document.getElementById('infoBlindCloseShift');
      if (info) info.textContent = getBlindMsg();
      return;
    }

    targetWrap.dataset.blindApplied = '1';
    targetWrap.style.display = 'none';

    const info = document.createElement('div');
    info.id = 'infoBlindCloseShift';
    info.style.cssText = 'background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a;border-radius:10px;padding:10px 12px;font-size:12.5px;line-height:1.45;margin:10px 0;font-weight:600;';
    info.textContent = getBlindMsg();
    targetWrap.insertAdjacentElement('afterend', info);
  }

  // Pantau pembukaan modal secara instan agar kasir tidak sempat melihat angka sistem
  const obs = new MutationObserver(() => terapkanBlindCloseShift());
  if (document.body) {
    obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
  }
})();

// Sembunyikan tombol "Main Menu" saat berada di halaman Dashboard (home)
(function () {
  function syncTombolMainMenu(menuAktif) {
    const isHome = menuAktif === 'home';
    document.querySelectorAll('button[onclick*="bukaMenu(\'home\')"]').forEach(btn => {
      btn.style.display = isHome ? 'none' : '';
    });
  }
  const _origBukaMenu = window.bukaMenu;
  if (typeof _origBukaMenu === 'function') {
    window.bukaMenu = function (m, ...args) {
      const res = _origBukaMenu.call(this, m, ...args);
      syncTombolMainMenu(m);
      return res;
    };
  }
  document.addEventListener('DOMContentLoaded', () => syncTombolMainMenu('home'));
})();

// === 1. ANTI-KEDIP & PINDAHKAN TOMBOL PROMO KE ATAS MENU PELANGGAN (OWNER) ===
(function () {
  if (window._promoBarAntiFlashLoaded) return;
  window._promoBarAntiFlashLoaded = true;

  // Sembunyikan paksa selama tombol masih menempel langsung di <body> (anti-flash saat reload)
  if (!document.getElementById('antiFlashPromoBtnStyle')) {
    const st = document.createElement('style');
    st.id = 'antiFlashPromoBtnStyle';
    st.textContent = `
      body > #btnMenuKelolaPromo,
      body > #btnMenuBlastWaPromo {
        display: none !important;
        visibility: hidden !important;
      }
    `;
    (document.head || document.documentElement).appendChild(st);
  }

  function pindahkanTombolPromoKePelanggan() {
    const secPelanggan = document.getElementById('pelanggan');
    if (!secPelanggan) return;

    const btnPromo = document.getElementById('btnMenuKelolaPromo');
    const btnBlast = document.getElementById('btnMenuBlastWaPromo');

    let bar = document.getElementById('ownerPromoBarPelanggan');
    if (!btnPromo && !btnBlast) {
      if (bar) bar.style.display = 'none';
      return;
    }

    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'ownerPromoBarPelanggan';
      bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px 0;padding:10px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;align-items:center;';
      const judul = secPelanggan.querySelector('h1, h2, h3');
      if (judul && judul.parentElement === secPelanggan) {
        judul.insertAdjacentElement('afterend', bar);
      } else {
        secPelanggan.prepend(bar);
      }
    }

    bar.style.display = 'flex';

    [
      { el: btnPromo, bg: '#dc2626' },
      { el: btnBlast, bg: '#15803d' }
    ].forEach(({ el, bg }) => {
      if (!el) return;
      el.style.cssText = `display:inline-flex;align-items:center;gap:6px;position:static;right:auto;bottom:auto;z-index:auto;padding:8px 14px;border-radius:8px;border:none;background:${bg};color:#fff;font-weight:700;font-size:13px;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,0.12);`;
      if (el.parentElement !== bar) bar.appendChild(el);
    });
  }

  // Pantau langsung perubahan di <body> agar pemindahan terjadi seketika (tanpa tunggu interval)
  const obs = new MutationObserver(() => pindahkanTombolPromoKePelanggan());
  if (document.body) {
    obs.observe(document.body, { childList: true });
    pindahkanTombolPromoKePelanggan();
  } else {
    document.addEventListener('DOMContentLoaded', () => {
      obs.observe(document.body, { childList: true });
      pindahkanTombolPromoKePelanggan();
    });
  }
})();

// === 2. SINKRONKAN TOTAL COST VALUE (COGS) DI ALL STOCK DENGAN FIFO (NERACA) ===
(function () {
  if (window._allStockFifoSyncLoaded) return;
  window._allStockFifoSyncLoaded = true;

  function cariElemenNilaiKartu(sec, polaLabel) {
    const semua = sec.querySelectorAll('div, span, small, p, h4');
    for (const el of semua) {
      if (el.children.length > 0) continue;
      const teks = (el.textContent || '').trim();
      if (polaLabel.test(teks)) {
        const next = el.nextElementSibling;
        if (next) return next;
      }
    }
    return null;
  }

  function hitungNilaiJualMaster() {
    if (typeof db === 'undefined') return 0;
    const sum = (arr) => (arr || []).reduce((s, x) => s + (Math.max(0, Number(x.stok || 0)) * Number(x.harga_jual || 0)), 0);
    return sum(db.produk) + sum(db.sparePart) + sum(db.stokBaterai);
  }

  async function syncAllStockFifo() {
    if (typeof isPemilik !== 'function' || !isPemilik() || typeof supabaseClient === 'undefined') return;
    const sec = document.getElementById('semua_stok');
    if (!sec) return;

    try {
      const { data, error } = await supabaseClient
        .from('stok_batch')
        .select('qty_sisa, harga_beli')
        .gt('qty_sisa', 0);

      if (error || !Array.isArray(data)) return;

      const totalFifo = data.reduce((s, b) => s + (Number(b.qty_sisa || 0) * Number(b.harga_beli || 0)), 0);
      const totalJual = hitungNilaiJualMaster();
      const potensiLaba = totalJual - totalFifo;

      const elModal = cariElemenNilaiKartu(sec, /total\s*(nilai\s*modal|cost\s*value)|总成本/i);
      const elLaba = cariElemenNilaiKartu(sec, /potensi\s*laba|potential\s*profit|潜在利润/i);

      if (elModal && typeof rp === 'function') elModal.textContent = rp(totalFifo);
      if (elLaba && typeof rp === 'function') elLaba.textContent = rp(potensiLaba);
    } catch (e) {
      console.warn('All Stock FIFO sync fallback:', e.message);
    }
  }

  // Hook renderSemuaStok & bukaMenu agar otomatis terpanggil setiap halaman dibuka/diperbarui
  if (typeof window.renderSemuaStok === 'function') {
    const _origRender = window.renderSemuaStok;
    window.renderSemuaStok = function () {
      const res = _origRender.apply(this, arguments);
      syncAllStockFifo();
      return res;
    };
  }

  if (typeof window.bukaMenu === 'function') {
    const _origBuka = window.bukaMenu;
    window.bukaMenu = function (menu) {
      const res = _origBuka.apply(this, arguments);
      if (menu === 'semua_stok') setTimeout(syncAllStockFifo, 80);
      return res;
    };
  }
})();

// === TOMBOL SCAN BARCODE DI PHYSICAL STOCK COUNT (KAMERA + AUTO +1 + 3 BAHASA) ===
(function () {
  if (window._scanBarcodeHitungStokLoaded) return;
  window._scanBarcodeHitungStokLoaded = true;

  let streamAktif = null;
  let rafId = null;
  let html5Scanner = null;
  let lastCode = '';
  let lastScanAt = 0;

  function trScan(key, a = '', b = '') {
    const lang = (localStorage.getItem('ta_lang') || 'id').toLowerCase();
    const isEn = lang.startsWith('en');
    const isZh = lang.startsWith('zh');
    const dict = {
      btnScan: isZh ? '📷 扫码' : '📷 Scan',
      title: isZh ? '📷 扫码盘点库存' : (isEn ? '📷 Scan Barcode Stock Count' : '📷 Scan Barcode Stock Count'),
      done: isZh ? '完成' : (isEn ? 'Done' : 'Selesai'),
      hintInit: isZh
        ? '请将摄像头对准手表条码（每次扫码自动 +1）'
        : (isEn ? 'Point camera at watch barcode (auto +1 per scan)' : 'Arahkan kamera ke barcode jam (otomatis +1 per scan)'),
      opening: isZh
        ? '正在打开后置摄像头...'
        : (isEn ? 'Opening rear camera...' : 'Membuka kamera belakang...'),
      ready: isZh
        ? '请将摄像头对准手表条码（自动 +1）'
        : (isEn ? 'Point camera at watch barcode (auto +1)' : 'Arahkan kamera ke barcode jam (otomatis +1)'),
      notFound: isZh
        ? `❌ 未找到条码 "${a}"`
        : (isEn ? `❌ Barcode "${a}" not found` : `❌ Barcode "${a}" tidak ditemukan`),
      hiddenFilter: isZh
        ? `⚠️ ${a} 未在当前筛选中显示`
        : (isEn ? `⚠️ ${a} is hidden by active filter` : `⚠️ ${a} tidak tampil di filter aktif`),
      added: isZh
        ? `✅ ${a} (+1 → 总计: ${b})`
        : (isEn ? `✅ ${a} (+1 → Total: ${b})` : `✅ ${a} (+1 → Total: ${b})`),
      camErr: isZh
        ? `无法打开摄像头：${a}`
        : (isEn ? `Failed to open camera: ${a}` : `Gagal membuka kamera: ${a}`),
      camDenied: isZh ? '摄像头权限被拒绝' : (isEn ? 'Camera permission denied' : 'Izin kamera ditolak')
    };
    return dict[key] || '';
  }

  function bunyiBeep(sukses = true) {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = sukses ? 'sine' : 'sawtooth';
      osc.frequency.value = sukses ? 1100 : 320;
      gain.gain.value = 0.12;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      setTimeout(() => { osc.stop(); ctx.close(); }, sukses ? 110 : 220);
    } catch (_) {}
  }

  function cariBarangByBarcode(kode) {
    const k = String(kode || '').trim().toLowerCase();
    if (!k || typeof db === 'undefined') return null;

    const p = (db.produk || []).find(x =>
      String(x.barcode || '').trim().toLowerCase() === k ||
      String(x.id || '').trim().toLowerCase() === k
    );
    if (p) return { tipe: 'produk', id: p.id, nama: p.nama };

    const sp = (db.sparePart || []).find(x =>
      String(x.barcode || '').trim().toLowerCase() === k ||
      String(x.id || '').trim().toLowerCase() === k
    );
    if (sp) return { tipe: 'sparepart', id: sp.id, nama: sp.nama };

    const bt = (db.stokBaterai || []).find(x =>
      String(x.barcode || '').trim().toLowerCase() === k ||
      String(x.id || '').trim().toLowerCase() === k ||
      String(x.tipe || '').trim().toLowerCase() === k
    );
    if (bt) return { tipe: 'stok_baterai', id: bt.id, nama: bt.tipe };

    return null;
  }

  function cariInputHitung(tipe, id) {
    const ov = document.getElementById('overlayHitungStok');
    if (!ov) return null;
    return Array.from(ov.querySelectorAll('input[data-id]')).find(
      el => el.dataset.id === id && (!el.dataset.tipe || el.dataset.tipe === tipe)
    ) || null;
  }

  function prosesHasilBarcode(kode) {
    const now = Date.now();
    const clean = String(kode || '').trim();
    if (!clean) return;
    if (clean === lastCode && now - lastScanAt < 1500) return;
    lastCode = clean;
    lastScanAt = now;

    const statusEl = document.getElementById('scanHitungStatus');
    const barang = cariBarangByBarcode(clean);

    if (!barang) {
      bunyiBeep(false);
      if (statusEl) {
        statusEl.style.background = '#fee2e2';
        statusEl.style.color = '#991b1b';
        statusEl.textContent = trScan('notFound', clean);
      }
      return;
    }

    const terapkanTambah = () => {
      const inp = cariInputHitung(barang.tipe, barang.id);
      if (!inp) {
        bunyiBeep(false);
        if (statusEl) {
          statusEl.style.background = '#fef3c7';
          statusEl.style.color = '#92400e';
          statusEl.textContent = trScan('hiddenFilter', barang.nama);
        }
        return;
      }

      const lama = parseInt(inp.value, 10);
      const baru = (isNaN(lama) ? 0 : lama) + 1;
      inp.value = String(baru);
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      inp.dispatchEvent(new Event('change', { bubbles: true }));

      inp.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const row = inp.closest('div');
      if (row) {
        const bgAsli = row.style.background;
        row.style.background = '#dcfce7';
        setTimeout(() => { row.style.background = bgAsli; }, 1200);
      }

      bunyiBeep(true);
      if (statusEl) {
        statusEl.style.background = '#dcfce7';
        statusEl.style.color = '#166534';
        statusEl.textContent = trScan('added', barang.nama, baru);
      }
    };

    if (!cariInputHitung(barang.tipe, barang.id)) {
      const cari = document.getElementById('cariHitungStok');
      if (cari && cari.value) {
        cari.value = '';
        cari.dispatchEvent(new Event('input', { bubbles: true }));
      }
      const btnAll = Array.from(document.querySelectorAll('#overlayHitungStok button'))
        .find(b => /^(all|semua|全部)$/i.test((b.textContent || '').trim()));
      if (btnAll) btnAll.click();
      setTimeout(terapkanTambah, 80);
    } else {
      terapkanTambah();
    }
  }

  async function hentikanKamera() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (streamAktif) {
      streamAktif.getTracks().forEach(t => t.stop());
      streamAktif = null;
    }
    if (html5Scanner) {
      try { await html5Scanner.stop(); } catch (_) {}
      try { html5Scanner.clear(); } catch (_) {}
      html5Scanner = null;
    }
  }

  async function tutupModalScan() {
    await hentikanKamera();
    const m = document.getElementById('modalScanHitungStok');
    if (m) m.style.display = 'none';
  }

  function muatHtml5Qrcode() {
    return new Promise((resolve, reject) => {
      if (window.Html5Qrcode) return resolve(window.Html5Qrcode);
      const s = document.createElement('script');
      s.src = 'https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js';
      s.onload = () => resolve(window.Html5Qrcode);
      s.onerror = () => reject(new Error('Failed to load scanner'));
      document.head.appendChild(s);
    });
  }

  async function bukaModalScanHitungStok() {
    let modal = document.getElementById('modalScanHitungStok');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'modalScanHitungStok';
      modal.style.cssText = 'display:none;position:fixed;inset:0;z-index:10050;background:rgba(15,23,42,0.82);align-items:center;justify-content:center;padding:12px;box-sizing:border-box;';
      modal.innerHTML = `
        <div style="background:#fff;width:100%;max-width:440px;border-radius:14px;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,0.4);">
          <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border-bottom:1px solid #e2e8f0;">
            <strong id="titleScanHitung" style="font-size:15px;color:#0f172a;"></strong>
            <button type="button" id="btnTutupScanHitung" style="border:none;background:#f1f5f9;color:#334155;border-radius:8px;padding:6px 12px;font-weight:700;cursor:pointer;"></button>
          </div>
          <div style="position:relative;background:#000;min-height:240px;display:flex;align-items:center;justify-content:center;">
            <video id="videoScanHitung" playsinline muted style="width:100%;max-height:52vh;object-fit:cover;display:none;"></video>
            <div id="fallbackScanHitung" style="width:100%;display:none;"></div>
            <div style="position:absolute;inset:22% 12%;border:2px solid rgba(34,197,94,0.85);border-radius:10px;pointer-events:none;box-shadow:0 0 0 9999px rgba(0,0,0,0.28);"></div>
          </div>
          <div id="scanHitungStatus" style="padding:10px 14px;font-size:13px;font-weight:600;background:#f8fafc;color:#334155;text-align:center;"></div>
        </div>
      `;
      document.body.appendChild(modal);
      document.getElementById('btnTutupScanHitung').onclick = tutupModalScan;
    }

    lastCode = '';
    lastScanAt = 0;
    const titleEl = document.getElementById('titleScanHitung');
    const closeBtn = document.getElementById('btnTutupScanHitung');
    const statusEl = document.getElementById('scanHitungStatus');
    const videoEl = document.getElementById('videoScanHitung');
    const fbEl = document.getElementById('fallbackScanHitung');

    if (titleEl) titleEl.textContent = trScan('title');
    if (closeBtn) closeBtn.textContent = trScan('done');
    statusEl.style.background = '#f8fafc';
    statusEl.style.color = '#334155';
    statusEl.textContent = trScan('opening');
    modal.style.display = 'flex';

    try {
      if ('BarcodeDetector' in window) {
        videoEl.style.display = 'block';
        fbEl.style.display = 'none';
        streamAktif = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false
        });
        videoEl.srcObject = streamAktif;
        await videoEl.play();

        const detector = new window.BarcodeDetector({
          formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'qr_code', 'upc_a', 'upc_e']
        });
        statusEl.textContent = trScan('ready');

        const loopScan = async () => {
          if (!streamAktif) return;
          try {
            if (videoEl.readyState >= 2) {
              const codes = await detector.detect(videoEl);
              if (codes && codes.length > 0 && codes[0].rawValue) {
                prosesHasilBarcode(codes[0].rawValue);
              }
            }
          } catch (_) {}
          rafId = requestAnimationFrame(loopScan);
        };
        rafId = requestAnimationFrame(loopScan);
      } else {
        videoEl.style.display = 'none';
        fbEl.style.display = 'block';
        const Html5Qrcode = await muatHtml5Qrcode();
        html5Scanner = new Html5Qrcode('fallbackScanHitung');
        await html5Scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 250, height: 140 } },
          (decodedText) => prosesHasilBarcode(decodedText),
          () => {}
        );
        statusEl.textContent = trScan('ready');
      }
    } catch (err) {
      statusEl.style.background = '#fee2e2';
      statusEl.style.color = '#991b1b';
      statusEl.textContent = trScan('camErr', err.message || trScan('camDenied'));
    }
  }

    function pasangTombolScanHitungStok() {
    const cari = document.getElementById('cariHitungStok');
    if (!cari) return;

    let wrap = document.getElementById('wrapCariScanHitung');
    let btn = document.getElementById('btnScanBarcodeHitung');

    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'wrapCariScanHitung';
      wrap.style.cssText = 'display:flex;gap:8px;align-items:center;margin-bottom:8px;width:100%;';
      cari.parentNode.insertBefore(wrap, cari);
      wrap.appendChild(cari);

      cari.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && cari.value.trim()) {
          const barang = cariBarangByBarcode(cari.value.trim());
          if (barang) {
            e.preventDefault();
            prosesHasilBarcode(cari.value.trim());
            cari.value = '';
            cari.dispatchEvent(new Event('input', { bubbles: true }));
          }
        }
      });
    }

    // Pastikan kotak pencarian selalu lebar penuh
    cari.style.cssText = 'flex:1 1 auto;min-width:0;width:100%;margin:0;box-sizing:border-box;';

    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'btnScanBarcodeHitung';
      btn.type = 'button';
      btn.style.cssText = 'flex:0 0 auto;width:auto;min-height:auto;padding:10px 14px;border:none;border-radius:8px;background:#0f172a;color:#fff;font-weight:700;font-size:13px;cursor:pointer;white-space:nowrap;margin:0;';
      btn.onclick = bukaModalScanHitungStok;
      wrap.appendChild(btn);
    }

    // Keluarkan bar filter ke bawah baris pencarian + Scan agar tidak menggencet input
    const filterBar = document.getElementById('filterBarStokFisik');
    if (filterBar && filterBar.parentElement === wrap) {
      wrap.insertAdjacentElement('afterend', filterBar);
    }

    const labelBtn = trScan('btnScan');
    if (btn.textContent !== labelBtn) btn.textContent = labelBtn;
  }

  const obs = new MutationObserver(() => pasangTombolScanHitungStok());
  if (document.body) {
    obs.observe(document.body, { childList: true, subtree: true });
    pasangTombolScanHitungStok();
  } else {
    document.addEventListener('DOMContentLoaded', () => {
      obs.observe(document.body, { childList: true, subtree: true });
      pasangTombolScanHitungStok();
    });
  }
})();

// === PANEL AKUNTANSI KHUSUS PEMILIK (TAHAP 3C) ===
(function initModulAkuntansiTahap3C() {
  const state = {
    tab: 'jurnal',
    inited: false,
    cache: { jurnal: null, neraca_saldo: null, laba_rugi: null, neraca: null },
    akunList: null
  };

  function getSymUang() {
    const cfg = (typeof CURRENCY_MAP !== 'undefined' && CURRENCY_MAP[getMataUang()]) || { sym: 'Rp ' };
    return String(cfg.sym || '').trim();
  }

  function fmtTglAk(v) {
    if (!v) return '-';
    const d = new Date(v);
    if (isNaN(d.getTime())) return String(v).slice(0, 10);
    return d.toLocaleDateString(getDateLocale(), { year: 'numeric', month: 'short', day: '2-digit' });
  }

  function initPanelAkuntansi() {
    if (!isPemilik()) return;
    const elDari = $('akFilterDari');
    const elSampai = $('akFilterSampai');
    if (!state.inited && elDari && elSampai) {
      const hariIni = typeof tglLokal === 'function' ? tglLokal() : new Date().toISOString().slice(0, 10);
      const awalBln = hariIni.slice(0, 8) + '01';
      if (!elDari.value) elDari.value = awalBln;
      if (!elSampai.value) elSampai.value = hariIni;
      state.inited = true;
    }
    aturFilterTanggalAkuntansi();
  }

  function aturFilterTanggalAkuntansi() {
    const wrapDari = $('akWrapDari');
    const lblSampai = $('akLblSampai');
    const isNeraca = state.tab === 'neraca';
    if (wrapDari) wrapDari.style.display = isNeraca ? 'none' : 'block';
    if (lblSampai) {
      lblSampai.textContent = isNeraca
        ? t3('Per Tanggal', 'As of Date', '截至日期')
        : t3('Sampai Tanggal', 'To Date', '截止日期');
    }
  }

  function gantiTabAkuntansi(tab) {
    if (!isPemilik()) return flash(t3('Akses ditolak. Khusus Pemilik.', 'Access denied. Owner only.', '拒绝访问。仅限店主。'), 'err');
    const tabs = ['jurnal', 'neraca_saldo', 'laba_rugi', 'neraca'];
    if (!tabs.includes(tab)) tab = 'jurnal';
    state.tab = tab;
    tabs.forEach(t => {
      const btn = $('ak_tab_' + t);
      const box = $('ak_konten_' + t);
      if (btn) btn.className = (t === tab) ? 'btn-sm blue' : 'btn-sm ghost';
      if (box) box.style.display = (t === tab) ? 'block' : 'none';
    });
    aturFilterTanggalAkuntansi();
    muatTabAkuntansiAktif();
  }

  function renderLoadingAk(boxId) {
    const box = $(boxId);
    if (!box) return;
    box.innerHTML = `<div class="empty" style="padding:20px;">⏳ ${esc(t3('Memuat data akuntansi...', 'Loading accounting data...', '正在加载会计数据...'))}</div>`;
  }

  function renderErrorAk(boxId, msg) {
    const box = $(boxId);
    if (!box) return;
    box.innerHTML = `<div style="padding:12px;border-radius:8px;background:#fef2f2;border:1px solid #fca5a5;color:#991b1b;font-size:13px;">⚠️ ${esc(t3('Gagal memuat laporan:', 'Failed to load report:', '加载报表失败：'))} ${esc(msg || '-')}</div>`;
  }

  async function muatTabAkuntansiAktif() {
    if (!isPemilik() || !supabaseClient) return;
    initPanelAkuntansi();
    const dari = $('akFilterDari')?.value || '';
    const sampai = $('akFilterSampai')?.value || '';
    const tab = state.tab;

    if (tab === 'jurnal') {
      renderLoadingAk('ak_konten_jurnal');
      try {
        let res = await supabaseClient.rpc('daftar_jurnal_umum', { p_dari: dari, p_sampai: sampai });
        if (res.error && /daftar_jurnal_umum/i.test(String(res.error.message || ''))) {
          res = await supabaseClient.rpc('laporan_jurnal_umum', { p_dari: dari, p_sampai: sampai });
        }
        if (res.error) throw res.error;
        state.cache.jurnal = res.data || [];
        renderAkuntansiJurnal(state.cache.jurnal);
      } catch (e) { renderErrorAk('ak_konten_jurnal', e?.message || e); }
    } else if (tab === 'neraca_saldo') {
      renderLoadingAk('ak_konten_neraca_saldo');
      try {
        const { data, error } = await supabaseClient.rpc('laporan_neraca_saldo', { p_dari: dari, p_sampai: sampai });
        if (error) throw error;
        state.cache.neraca_saldo = data || [];
        renderAkuntansiNeracaSaldo(state.cache.neraca_saldo);
      } catch (e) { renderErrorAk('ak_konten_neraca_saldo', e?.message || e); }
    } else if (tab === 'laba_rugi') {
      renderLoadingAk('ak_konten_laba_rugi');
      try {
        const { data, error } = await supabaseClient.rpc('laporan_laba_rugi', { p_dari: dari, p_sampai: sampai });
        if (error) throw error;
        state.cache.laba_rugi = data;
        renderAkuntansiLabaRugi(state.cache.laba_rugi);
      } catch (e) { renderErrorAk('ak_konten_laba_rugi', e?.message || e); }
    } else if (tab === 'neraca') {
      renderLoadingAk('ak_konten_neraca');
      try {
        const { data, error } = await supabaseClient.rpc('laporan_neraca', { p_sampai: sampai });
        if (error) throw error;
        state.cache.neraca = data;
        renderAkuntansiNeraca(state.cache.neraca);
      } catch (e) { renderErrorAk('ak_konten_neraca', e?.message || e); }
    }
  }

  function renderRefBadgeHtml(refTipe, refId) {
    const tipe = String(refTipe || '').trim();
    const id = String(refId || '').trim();
    if (!tipe && !id) {
      return `<span style="font-size:12px;color:var(--muted);margin-left:8px;">${esc(t3('Ref:', 'Ref:', '参考：'))} -</span>`;
    }
    const label = tipe && id ? `${tipe} · ${id}` : (id || tipe);
    if (!id) {
      return `<span style="font-size:12px;color:#0284c7;margin-left:8px;">${esc(t3('Ref:', 'Ref:', '参考：'))} ${esc(label)}</span>`;
    }
    return `<button type="button" class="ak-ref-btn" data-ak-ref-tipe="${esc(tipe)}" data-ak-ref-id="${esc(id)}" title="${esc(t3('Klik untuk lacak transaksi sumber', 'Click to trace source transaction', '点击追踪来源交易'))}" style="display:inline-flex;align-items:center;gap:4px;margin-left:8px;padding:2px 8px;border-radius:999px;border:1px solid #bae6fd;background:#f0f9ff;color:#0369a1;font-size:11.5px;font-weight:600;cursor:pointer;">🔍 ${esc(t3('Ref:', 'Ref:', '参考：'))} ${esc(label)}</button>`;
  }

  function renderAkuntansiJurnal(rows) {
    const box = $('ak_konten_jurnal');
    if (!box) return;
    const list = Array.isArray(rows) ? rows : [];
    if (!list.length) {
      box.innerHTML = `<div class="empty">${esc(t3('Belum ada jurnal umum pada periode ini.', 'No general journal entries for this period.', '该期间暂无普通日记账记录。'))}</div>`;
      return;
    }
    const html = list.map(j => {
      const noJurnal = j.nomor_jurnal || j.no_jurnal || j.kode || j.id || '-';
      const tgl = fmtTglAk(j.tanggal || j.tgl || j.created_at);
      const refTipe = j.referensi_tipe || j.ref_tipe || '';
      const refId = j.referensi_id || j.referensi || j.ref || j.ref_id || '';
      const ket = j.keterangan || j.deskripsi || '-';
      const statusRaw = String(j.status || 'POSTED').toUpperCase();
      const isRev = statusRaw === 'REVERSED';
      const statusBadge = isRev
        ? `<span class="badge" style="background:#fee2e2;color:#991b1b;">${esc(t3('REVERSED', 'REVERSED', '已冲销'))}</span>`
        : `<span class="badge" style="background:#dcfce7;color:#166534;">${esc(t3('POSTED', 'POSTED', '已过账'))}</span>`;

      const detail = Array.isArray(j.detail) ? j.detail : (Array.isArray(j.baris) ? j.baris : (Array.isArray(j.lines) ? j.lines : []));
      const rowsDetail = detail.length
        ? detail.map(d => {
            const kode = String(d.kode || d.kode_akun || '').trim();
            const nama = String(d.nama || d.nama_akun || d.akun || '').trim();
            const akunLabel = kode && nama ? `${kode} — ${nama}` : (kode || nama || '-');
            const catatanHtml = d.catatan ? `<div style="font-size:11px;color:#64748b;margin-top:2px;">${esc(d.catatan)}</div>` : '';
            return `
            <tr style="border-bottom:1px solid #f1f5f9;">
              <td style="padding:5px 6px;">${esc(akunLabel)}${catatanHtml}</td>
              <td style="padding:5px 6px;text-align:right;white-space:nowrap;">${Number(d.debit || 0) ? esc(rp(d.debit)) : '-'}</td>
              <td style="padding:5px 6px;text-align:right;white-space:nowrap;">${Number(d.kredit || 0) ? esc(rp(d.kredit)) : '-'}</td>
            </tr>`;
          }).join('')
        : `<tr>
            <td style="padding:5px 6px;">${esc(j.kode || j.kode_akun || '')} ${esc(j.nama || j.nama_akun || '-')}</td>
            <td style="padding:5px 6px;text-align:right;">${Number(j.debit || 0) ? esc(rp(j.debit)) : '-'}</td>
            <td style="padding:5px 6px;text-align:right;">${Number(j.kredit || 0) ? esc(rp(j.kredit)) : '-'}</td>
          </tr>`;

      return `
        <div style="border:1px solid var(--border);border-radius:10px;padding:10px 12px;margin-bottom:10px;background:#fff;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:6px;">
            <div style="display:flex;align-items:center;flex-wrap:wrap;gap:4px;">
              <strong style="color:#0f172a;">${esc(noJurnal)}</strong>
              <span style="font-size:12px;color:var(--muted);margin-left:6px;">${esc(tgl)}</span>
              ${renderRefBadgeHtml(refTipe, refId)}
            </div>
            ${statusBadge}
          </div>
          <div style="font-size:13px;color:#334155;margin-bottom:8px;">${esc(ket)}</div>
          <div style="overflow-x:auto;">
            <table style="width:100%;font-size:12.5px;border-collapse:collapse;">
              <thead>
                <tr style="background:#f8fafc;border-bottom:1px solid var(--border);">
                  <th style="text-align:left;padding:5px 6px;">${esc(t3('Akun', 'Account', '科目'))}</th>
                  <th style="text-align:right;padding:5px 6px;">${esc(t3('Debit', 'Debit', '借方'))}</th>
                  <th style="text-align:right;padding:5px 6px;">${esc(t3('Kredit', 'Credit', '贷方'))}</th>
                </tr>
              </thead>
              <tbody>${rowsDetail}</tbody>
            </table>
          </div>
        </div>`;
    }).join('');
    box.innerHTML = html;
  }

  function renderAkuntansiNeracaSaldo(rows) {
    const box = $('ak_konten_neraca_saldo');
    if (!box) return;
    const list = Array.isArray(rows) ? rows : (Array.isArray(rows?.rows) ? rows.rows : (Array.isArray(rows?.akun) ? rows.akun : []));
    if (!list.length) {
      box.innerHTML = `<div class="empty">${esc(t3('Belum ada data Neraca Saldo pada periode ini.', 'No Trial Balance data for this period.', '该期间暂无试算平衡表数据。'))}</div>`;
      return;
    }
    let totD = 0, totK = 0;
    const hintTitle = t3('Klik untuk lihat Buku Besar akun ini', 'Click to view General Ledger for this account', '点击查看该科目明细账');
    const body = list.map(r => {
      const kode = String(r.kode || r.kode_akun || '').trim();
      const nama = String(r.nama || r.nama_akun || '-').trim();
      const d = Number(r.debit ?? r.total_debit ?? 0);
      const k = Number(r.kredit ?? r.total_kredit ?? 0);
      const s = Number(r.saldo ?? (d - k));
      totD += d; totK += k;
      const clickAttr = kode ? `data-ak-kode="${esc(kode)}" data-ak-nama="${esc(nama)}" title="${esc(hintTitle)}" style="border-bottom:1px solid #f1f5f9;cursor:pointer;"` : 'style="border-bottom:1px solid #f1f5f9;"';
      return `
        <tr class="${kode ? 'ak-acct-row' : ''}" ${clickAttr}>
          <td style="padding:6px;font-family:monospace;color:#0369a1;font-weight:600;">${esc(kode || '-')}</td>
          <td style="padding:6px;">${esc(nama)}${kode ? ' <span style="opacity:.55;font-size:11px;">🔍</span>' : ''}</td>
          <td style="padding:6px;text-align:right;white-space:nowrap;">${esc(rp(d))}</td>
          <td style="padding:6px;text-align:right;white-space:nowrap;">${esc(rp(k))}</td>
          <td style="padding:6px;text-align:right;font-weight:600;white-space:nowrap;">${esc(rp(s))}</td>
        </tr>`;
    }).join('');
    const selisih = Math.round(totD - totK);
    const seimbang = selisih === 0;
    const badge = seimbang
      ? `<div style="margin-top:10px;padding:8px 12px;border-radius:8px;background:#f0fdf4;border:1px solid #86efac;color:#166534;font-size:12.5px;font-weight:700;">✅ ${esc(t3('Seimbang (Total Debit = Total Kredit)', 'Balanced (Total Debit = Total Credit)', '试算平衡（借方合计 = 贷方合计）'))}</div>`
      : `<div style="margin-top:10px;padding:8px 12px;border-radius:8px;background:#fef2f2;border:1px solid #fca5a5;color:#991b1b;font-size:12.5px;font-weight:700;">⚠️ ${esc(t3('Tidak Seimbang — Selisih:', 'Out of Balance — Difference:', '试算不平衡 — 差额：'))} ${esc(rp(Math.abs(selisih)))}</div>`;

    box.innerHTML = `
      <div style="font-size:11.5px;color:#64748b;margin-bottom:6px;">💡 ${esc(t3('Klik baris akun untuk membuka Buku Besar (mutasi jurnal).', 'Click any account row to open its General Ledger.', '点击任意科目行可查看明细账（日记账流水）。'))}</div>
      <div style="overflow-x:auto;">
        <table style="width:100%;font-size:13px;border-collapse:collapse;">
          <thead>
            <tr style="background:#f8fafc;border-bottom:2px solid var(--border);">
              <th style="text-align:left;padding:7px 6px;">${esc(t3('Kode', 'Code', '科目代码'))}</th>
              <th style="text-align:left;padding:7px 6px;">${esc(t3('Nama Akun', 'Account Name', '科目名称'))}</th>
              <th style="text-align:right;padding:7px 6px;">${esc(t3('Debit', 'Debit', '借方'))}</th>
              <th style="text-align:right;padding:7px 6px;">${esc(t3('Kredit', 'Credit', '贷方'))}</th>
              <th style="text-align:right;padding:7px 6px;">${esc(t3('Saldo', 'Balance', '余额'))}</th>
            </tr>
          </thead>
          <tbody>${body}</tbody>
          <tfoot>
            <tr style="border-top:2px solid #cbd5e1;font-weight:800;background:#f8fafc;">
              <td colspan="2" style="padding:8px 6px;">${esc(t3('TOTAL', 'TOTAL', '合计'))}</td>
              <td style="padding:8px 6px;text-align:right;">${esc(rp(totD))}</td>
              <td style="padding:8px 6px;text-align:right;">${esc(rp(totK))}</td>
              <td style="padding:8px 6px;text-align:right;">${esc(rp(totD - totK))}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      ${badge}`;
  }

  function renderBarisAkunKlik(arr) {
    const hintTitle = t3('Klik untuk lihat Buku Besar akun ini', 'Click to view General Ledger for this account', '点击查看该科目明细账');
    return arr.map(x => {
      const kode = String(x.kode || '').trim();
      const nama = String(x.nama || '-').trim();
      const label = kode ? `${kode} — ${nama}` : nama;
      if (kode) {
        return `<tr class="ak-acct-row" data-ak-kode="${esc(kode)}" data-ak-nama="${esc(nama)}" title="${esc(hintTitle)}" style="cursor:pointer;border-bottom:1px solid #f8fafc;"><td style="padding:4px 0 4px 12px;color:#0f172a;">${esc(label)} <span style="opacity:.55;font-size:11px;">🔍</span></td><td style="text-align:right;padding:4px 0;white-space:nowrap;">${esc(rp(x.val))}</td></tr>`;
      }
      return `<tr><td style="padding:4px 0 4px 12px;color:#475569;">${esc(label)}</td><td style="text-align:right;padding:4px 0;white-space:nowrap;">${esc(rp(x.val))}</td></tr>`;
    }).join('');
  }

  function renderAkuntansiLabaRugi(data) {
    const box = $('ak_konten_laba_rugi');
    if (!box) return;
    if (!data || (Array.isArray(data) && !data.length)) {
      box.innerHTML = `<div class="empty">${esc(t3('Belum ada data Laba Rugi pada periode ini.', 'No Profit & Loss data for this period.', '该期间暂无利润表数据。'))}</div>`;
      return;
    }
    let pendapatan = 0, hpp = 0, beban = 0;
    let barisPendapatan = [], barisHpp = [], barisBeban = [];
    const mapItem = r => ({ kode: r.kode || r.kode_akun || '', nama: r.nama || r.nama_akun || '-', val: Number(r.saldo ?? r.nilai ?? r.total ?? r.jumlah ?? 0) });

    if (Array.isArray(data) && data.length > 1) {
      data.forEach(r => {
        const grp = String(r.kelompok || r.kategori || r.tipe || '').toLowerCase();
        const item = mapItem(r);
        if (grp.includes('pendapatan') || grp.includes('revenue') || grp.includes('income')) {
          pendapatan += item.val; barisPendapatan.push(item);
        } else if (grp.includes('hpp') || grp.includes('cogs') || grp.includes('harga pokok')) {
          hpp += item.val; barisHpp.push(item);
        } else {
          beban += item.val; barisBeban.push(item);
        }
      });
    } else {
      const obj = Array.isArray(data) ? data[0] : data;
      if (Array.isArray(obj?.pendapatan)) {
        barisPendapatan = obj.pendapatan.map(mapItem);
        pendapatan = Number(obj.total_pendapatan ?? barisPendapatan.reduce((s, x) => s + x.val, 0));
      } else {
        pendapatan = Number(obj?.total_pendapatan ?? obj?.pendapatan ?? 0);
      }
      if (Array.isArray(obj?.hpp)) {
        barisHpp = obj.hpp.map(mapItem);
        hpp = Number(obj.total_hpp ?? barisHpp.reduce((s, x) => s + x.val, 0));
      } else {
        hpp = Number(obj?.total_hpp ?? obj?.hpp ?? 0);
      }
      if (Array.isArray(obj?.beban)) {
        barisBeban = obj.beban.map(mapItem);
        beban = Number(obj.total_beban ?? barisBeban.reduce((s, x) => s + x.val, 0));
      } else {
        beban = Number(obj?.total_beban ?? obj?.beban_operasional ?? obj?.beban ?? 0);
      }
    }
    const labaKotor = pendapatan - hpp;
    const labaBersih = labaKotor - beban;

    box.innerHTML = `
      <div style="font-size:11.5px;color:#64748b;margin-bottom:6px;">💡 ${esc(t3('Klik baris akun untuk membuka Buku Besar (mutasi jurnal).', 'Click any account row to open its General Ledger.', '点击任意科目行可查看明细账（日记账流水）。'))}</div>
      <table style="width:100%;font-size:14px;border-collapse:collapse;">
        <tr><td colspan="2" style="font-weight:700;color:#16a34a;padding:8px 0 4px;">${esc(t3('PENDAPATAN', 'REVENUE', '营业收入'))}</td></tr>
        ${renderBarisAkunKlik(barisPendapatan)}
        <tr style="border-bottom:1px solid #e2e8f0;font-weight:700;">
          <td style="padding:6px 0;">${esc(t3('Total Pendapatan', 'Total Revenue', '收入合计'))}</td>
          <td style="text-align:right;padding:6px 0;">${esc(rp(pendapatan))}</td>
        </tr>

        <tr><td colspan="2" style="font-weight:700;color:#ea580c;padding:10px 0 4px;">${esc(t3('HPP (FIFO)', 'COGS (FIFO)', '主营业务成本（FIFO）'))}</td></tr>
        ${renderBarisAkunKlik(barisHpp)}
        <tr style="border-bottom:1px solid #e2e8f0;font-weight:700;">
          <td style="padding:6px 0;">${esc(t3('Total HPP (FIFO)', 'Total COGS (FIFO)', 'FIFO 成本合计'))}</td>
          <td style="text-align:right;padding:6px 0;">${esc(rp(hpp))}</td>
        </tr>

        <tr style="background:#f8fafc;font-weight:800;">
          <td style="padding:8px 6px;">${esc(t3('LABA KOTOR', 'GROSS PROFIT', '毛利'))}</td>
          <td style="text-align:right;padding:8px 6px;">${esc(rp(labaKotor))}</td>
        </tr>

        <tr><td colspan="2" style="font-weight:700;color:#dc2626;padding:10px 0 4px;">${esc(t3('BEBAN OPERASIONAL', 'OPERATING EXPENSES', '营业费用'))}</td></tr>
        ${renderBarisAkunKlik(barisBeban)}
        <tr style="border-bottom:1px solid #e2e8f0;font-weight:700;">
          <td style="padding:6px 0;">${esc(t3('Total Beban Operasional', 'Total Operating Expenses', '营业费用合计'))}</td>
          <td style="text-align:right;padding:6px 0;">${esc(rp(beban))}</td>
        </tr>

        <tr style="background:rgba(22,163,74,0.12);font-weight:800;font-size:15px;">
          <td style="padding:10px 6px;">${esc(t3('LABA BERSIH', 'NET PROFIT', '净利润'))}</td>
          <td style="text-align:right;padding:10px 6px;color:${labaBersih >= 0 ? '#15803d' : '#b91c1c'};">${esc(rp(labaBersih))}</td>
        </tr>
      </table>`;
  }

  function renderAkuntansiNeraca(data) {
    const box = $('ak_konten_neraca');
    if (!box) return;
    if (!data || (Array.isArray(data) && !data.length)) {
      box.innerHTML = `<div class="empty">${esc(t3('Belum ada data Neraca pada tanggal ini.', 'No Balance Sheet data as of this date.', '截至该日期暂无资产负债表数据。'))}</div>`;
      return;
    }
    let totalAset = 0, totalKewajiban = 0, totalEkuitas = 0;
    let modal = 0, labaDitahan = 0, labaBerjalan = 0;
    let barisAset = [], barisKewajiban = [], barisEkuitas = [];
    const mapItem = r => ({ kode: r.kode || r.kode_akun || '', nama: r.nama || r.nama_akun || '-', val: Number(r.saldo ?? r.nilai ?? r.total ?? r.jumlah ?? 0) });

    if (Array.isArray(data) && data.length > 1) {
      data.forEach(r => {
        const grp = String(r.kelompok || r.kategori || r.tipe || '').toLowerCase();
        const item = mapItem(r);
        if (grp.includes('aset') || grp.includes('asset') || grp.includes('aktiva')) {
          totalAset += item.val; barisAset.push(item);
        } else if (grp.includes('kewajiban') || grp.includes('liabilit') || grp.includes('utang') || grp.includes('hutang')) {
          totalKewajiban += item.val; barisKewajiban.push(item);
        } else {
          totalEkuitas += item.val; barisEkuitas.push(item);
        }
      });
    } else {
      const obj = Array.isArray(data) ? data[0] : data;
      if (Array.isArray(obj?.aset)) {
        barisAset = obj.aset.map(mapItem);
        totalAset = Number(obj.total_aset ?? barisAset.reduce((s, x) => s + x.val, 0));
      } else {
        totalAset = Number(obj?.total_aset ?? obj?.aset ?? 0);
      }
      if (Array.isArray(obj?.kewajiban)) {
        barisKewajiban = obj.kewajiban.map(mapItem);
        totalKewajiban = Number(obj.total_kewajiban ?? barisKewajiban.reduce((s, x) => s + x.val, 0));
      } else {
        totalKewajiban = Number(obj?.total_kewajiban ?? obj?.kewajiban ?? 0);
      }
      if (Array.isArray(obj?.ekuitas)) {
        barisEkuitas = obj.ekuitas.map(mapItem);
        if ('laba_berjalan' in obj && Number(obj.laba_berjalan || 0) !== 0 && !barisEkuitas.some(x => /laba berjalan/i.test(x.nama))) {
          barisEkuitas.push({ kode: '', nama: t3('Laba Berjalan', 'Current Period Earnings', '本期利润'), val: Number(obj.laba_berjalan || 0) });
        }
        totalEkuitas = Number(obj.total_ekuitas ?? barisEkuitas.reduce((s, x) => s + x.val, 0));
      } else {
        modal = Number(obj?.modal ?? obj?.modal_disetor ?? 0);
        labaDitahan = Number(obj?.laba_ditahan ?? obj?.saldo_laba ?? 0);
        labaBerjalan = Number(obj?.laba_berjalan ?? obj?.laba_tahun_berjalan ?? 0);
        totalEkuitas = ('total_ekuitas' in (obj || {}))
          ? Number(obj.total_ekuitas || 0)
          : (('ekuitas' in (obj || {})) ? Number(obj.ekuitas || 0) : (modal + labaDitahan + labaBerjalan));
        barisEkuitas = [
          { kode: '', nama: t3('Modal', 'Capital', '实收资本'), val: modal },
          { kode: '', nama: t3('Laba Ditahan', 'Retained Earnings', '留存收益'), val: labaDitahan },
          { kode: '', nama: t3('Laba Berjalan', 'Current Period Earnings', '本期利润'), val: labaBerjalan }
        ];
      }
    }

    const totalPasiva = totalKewajiban + totalEkuitas;
    const selisih = Math.round(totalAset - totalPasiva);
    const seimbang = selisih === 0;

    const badge = seimbang
      ? `<div style="margin-top:12px;padding:8px 12px;border-radius:8px;background:#f0fdf4;border:1px solid #86efac;color:#166534;font-size:12.5px;font-weight:700;">✅ ${esc(t3(`Neraca Seimbang (Aset = Kewajiban + Ekuitas = ${rp(totalAset)})`, `Balance Sheet Balanced (Assets = Liabilities + Equity = ${rp(totalAset)})`, `资产负债表平衡（资产 = 负债 + 权益 = ${rp(totalAset)}）`))}</div>`
      : `<div style="margin-top:12px;padding:8px 12px;border-radius:8px;background:#fef2f2;border:1px solid #fca5a5;color:#991b1b;font-size:12.5px;font-weight:700;">⚠️ ${esc(t3(`Neraca Tidak Seimbang — Aset: ${rp(totalAset)} | Kewajiban + Ekuitas: ${rp(totalPasiva)} | Selisih: ${rp(Math.abs(selisih))}`, `Balance Sheet Out of Balance — Assets: ${rp(totalAset)} | Liabilities + Equity: ${rp(totalPasiva)} | Diff: ${rp(Math.abs(selisih))}`, `资产负债表不平衡 — 资产：${rp(totalAset)} | 负债 + 权益：${rp(totalPasiva)} | 差额：${rp(Math.abs(selisih))}`))}</div>`;

    box.innerHTML = `
      <div style="font-size:11.5px;color:#64748b;margin-bottom:6px;">💡 ${esc(t3('Klik baris akun untuk membuka Buku Besar (mutasi jurnal).', 'Click any account row to open its General Ledger.', '点击任意科目行可查看明细账（日记账流水）。'))}</div>
      <div class="row">
        <div>
          <h4 style="color:#0284c7;margin-bottom:8px;">${esc(t3('ASET', 'ASSETS', '资产'))}</h4>
          <table style="width:100%;font-size:13.5px;border-collapse:collapse;">
            ${renderBarisAkunKlik(barisAset)}
            <tr style="border-top:2px solid #cbd5e1;font-weight:800;">
              <td style="padding-top:8px;">${esc(t3('TOTAL ASET', 'TOTAL ASSETS', '资产总计'))}</td>
              <td style="text-align:right;padding-top:8px;">${esc(rp(totalAset))}</td>
            </tr>
          </table>
        </div>
        <div>
          <h4 style="color:#dc2626;margin-bottom:8px;">${esc(t3('KEWAJIBAN & EKUITAS', 'LIABILITIES & EQUITY', '负债与所有者权益'))}</h4>
          <table style="width:100%;font-size:13.5px;border-collapse:collapse;">
            ${renderBarisAkunKlik(barisKewajiban)}
            <tr style="border-bottom:1px solid #cbd5e1;font-weight:700;">
              <td style="padding:6px 0;">${esc(t3('TOTAL KEWAJIBAN', 'TOTAL LIABILITIES', '负债合计'))}</td>
              <td style="text-align:right;padding:6px 0;">${esc(rp(totalKewajiban))}</td>
            </tr>
            ${renderBarisAkunKlik(barisEkuitas)}
            <tr style="border-bottom:1px solid #cbd5e1;font-weight:700;">
              <td style="padding:6px 0;">${esc(t3('TOTAL EKUITAS', 'TOTAL EQUITY', '所有者权益合计'))}</td>
              <td style="text-align:right;padding:6px 0;">${esc(rp(totalEkuitas))}</td>
            </tr>
            <tr style="border-top:2px solid #cbd5e1;font-weight:800;">
              <td style="padding-top:8px;">${esc(t3('TOTAL KEWAJIBAN + EKUITAS', 'TOTAL LIABILITIES + EQUITY', '负债和所有者权益总计'))}</td>
              <td style="text-align:right;padding-top:8px;">${esc(rp(totalPasiva))}</td>
            </tr>
          </table>
        </div>
      </div>
      ${badge}`;
  }

  function tampilkanModalInfoAkuntansi(judul, bodyHtml) {
    $('modalLacakRefAkuntansi')?.remove();
    const ov = document.createElement('div');
    ov.id = 'modalLacakRefAkuntansi';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.75);z-index:9850;display:flex;align-items:center;justify-content:center;padding:14px;';
    ov.addEventListener('click', e => { if (e.target === ov) ov.remove(); });
    ov.innerHTML = `
      <div style="background:#fff;color:#0f172a;border:2px solid #0284c7;border-radius:14px;max-width:600px;width:100%;max-height:88vh;overflow-y:auto;padding:18px;box-shadow:0 12px 30px rgba(0,0,0,.35);">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #e0f2fe;padding-bottom:8px;margin-bottom:12px;gap:8px;">
          <h3 style="margin:0;color:#0f1f3d;font-size:16px;">🔍 ${esc(judul)}</h3>
          <button type="button" class="btn-sm ghost" onclick="$('modalLacakRefAkuntansi').remove()">✕</button>
        </div>
        ${bodyHtml}
        <div style="display:flex;justify-content:flex-end;margin-top:14px;">
          <button type="button" class="btn ghost" onclick="$('modalLacakRefAkuntansi').remove()">${esc(t3('Tutup', 'Close', '关闭'))}</button>
        </div>
      </div>`;
    document.body.appendChild(ov);
  }

  function lacakReferensiAkuntansi(refTipe, refId) {
    if (!isPemilik()) return flash(t3('Akses ditolak. Khusus Pemilik.', 'Access denied. Owner only.', '拒绝访问。仅限店主。'), 'err');
    const tipe = String(refTipe || '').trim().toUpperCase();
    const id = String(refId || '').trim();
    if (!id) return;

    const isJual = tipe.includes('PENJUALAN') || tipe.includes('NOTA_PO') || /^TRX/i.test(id);
    const isServis = tipe.includes('SERVIS') || /^(SRV|GRP)/i.test(id);
    const isKas = tipe.includes('KAS') || /^KAS/i.test(id);

    if (isJual) {
      const j = (db.jual || []).find(x => String(x.id) === id || String(x.no_nota || '') === id);
      if (j) {
        const itemsHtml = (j.items || []).map(it => `
          <tr style="border-bottom:1px solid #f1f5f9;">
            <td style="padding:5px 6px;">${esc(it.nama || it.nama_produk || '-')}</td>
            <td style="padding:5px 6px;text-align:center;">${esc(it.qty || 1)}</td>
            <td style="padding:5px 6px;text-align:right;">${esc(rp(it.harga || 0))}</td>
            <td style="padding:5px 6px;text-align:right;font-weight:600;">${esc(rp(Number(it.harga || 0) * Number(it.qty || 1)))}</td>
          </tr>`).join('') || `<tr><td colspan="4" style="padding:6px;color:#64748b;">-</td></tr>`;
        const btnNota = (typeof cetakStrukJual === 'function')
          ? `<button type="button" class="btn-sm blue" onclick="cetakStrukJual('${esc(j.id)}')">🖨️ ${esc(t3('Lihat / Cetak Nota', 'View / Print Receipt', '查看 / 打印小票'))}</button>`
          : '';
        tampilkanModalInfoAkuntansi(
          t3(`Rincian Penjualan (${j.id})`, `Sales Detail (${j.id})`, `销售详情 (${j.id})`),
          `<div style="font-size:13px;line-height:1.6;margin-bottom:10px;">
            <div><strong>${esc(t3('Tanggal:', 'Date:', '日期：'))}</strong> ${esc(fmtTglAk(j.waktu))}</div>
            <div><strong>${esc(t3('Pelanggan:', 'Customer:', '客户：'))}</strong> ${esc(j.customer || j.pelanggan || '-')}</div>
            <div><strong>${esc(t3('Metode:', 'Method:', '支付方式：'))}</strong> ${esc(typeof labelMetode === 'function' ? labelMetode(j.metode) : (j.metode || '-'))}</div>
            <div><strong>${esc(t3('Total:', 'Total:', '总计：'))}</strong> <strong style="color:#15803d;">${esc(rp(j.total || 0))}</strong></div>
          </div>
          <div style="overflow-x:auto;margin-bottom:10px;">
            <table style="width:100%;font-size:12.5px;border-collapse:collapse;">
              <thead><tr style="background:#f8fafc;border-bottom:1px solid var(--border);">
                <th style="text-align:left;padding:5px 6px;">${esc(t3('Item', 'Item', '商品'))}</th>
                <th style="text-align:center;padding:5px 6px;">${esc(t3('Qty', 'Qty', '数量'))}</th>
                <th style="text-align:right;padding:5px 6px;">${esc(t3('Harga', 'Price', '单价'))}</th>
                <th style="text-align:right;padding:5px 6px;">${esc(t3('Subtotal', 'Subtotal', '小计'))}</th>
              </tr></thead>
              <tbody>${itemsHtml}</tbody>
            </table>
          </div>
          ${btnNota}`
        );
        return;
      }
    }

    if (isServis) {
      const s = (db.servis || []).find(x => String(x.id) === id || String(x.group_id || '') === id);
      if (s) {
        tampilkanModalInfoAkuntansi(
          t3(`Rincian Tiket Servis (${s.id})`, `Service Ticket Detail (${s.id})`, `维修工单详情 (${s.id})`),
          `<div style="font-size:13px;line-height:1.7;">
            <div><strong>${esc(t3('Pelanggan:', 'Customer:', '客户：'))}</strong> ${esc(s.customer || '-')} (${esc(s.no_hp || '-')})</div>
            <div><strong>${esc(t3('Produk / Jam:', 'Product / Watch:', '手表 / 产品：'))}</strong> ${esc(s.produk || '-')}</div>
            <div><strong>${esc(t3('Keluhan:', 'Issue:', '故障描述：'))}</strong> ${esc(s.keluhan || '-')}</div>
            <div><strong>${esc(t3('Status:', 'Status:', '状态：'))}</strong> <span class="badge">${esc(s.status || '-')}</span></div>
            <div><strong>${esc(t3('Biaya:', 'Fee:', '费用：'))}</strong> ${esc(rp(s.biaya_pelanggan || 0))}</div>
            <div><strong>${esc(t3('DP:', 'Deposit:', '定金：'))}</strong> ${esc(rp(s.dp || 0))}</div>
            <div><strong>${esc(t3('Sisa:', 'Remaining:', '余额：'))}</strong> <strong style="color:#dc2626;">${esc(rp(s.sisa || 0))}</strong></div>
          </div>`
        );
        return;
      }
    }

    if (isKas) {
      const k = (db.kas || []).find(x => String(x.id) === id || String(x.ref_id || '') === id);
      if (k) {
        tampilkanModalInfoAkuntansi(
          t3(`Rincian Kas (${k.id})`, `Cash Entry Detail (${k.id})`, `现金记录详情 (${k.id})`),
          `<div style="font-size:13px;line-height:1.7;">
            <div><strong>${esc(t3('Tanggal:', 'Date:', '日期：'))}</strong> ${esc(fmtTglAk(k.waktu))}</div>
            <div><strong>${esc(t3('Jenis:', 'Type:', '类型：'))}</strong> ${esc(String(k.jenis || '-').toUpperCase())}</div>
            <div><strong>${esc(t3('Sumber:', 'Source:', '来源：'))}</strong> ${esc(k.sumber || '-')}</div>
            <div><strong>${esc(t3('Metode:', 'Method:', '方式：'))}</strong> ${esc(typeof labelMetode === 'function' ? labelMetode(k.metode) : (k.metode || '-'))}</div>
            <div><strong>${esc(t3('Nominal:', 'Amount:', '金额：'))}</strong> <strong>${esc(rp(k.nominal || 0))}</strong></div>
            <div><strong>${esc(t3('Keterangan:', 'Description:', '说明：'))}</strong> ${esc(k.keterangan || '-')}</div>
          </div>`
        );
        return;
      }
    }

    tampilkanModalInfoAkuntansi(
      t3(`Referensi: ${id}`, `Reference: ${id}`, `参考编号：${id}`),
      `<div style="padding:12px;border-radius:8px;background:#fffbeb;border:1px solid #fcd34d;color:#92400e;font-size:13px;">
        ℹ️ ${esc(t3(
          `Data transaksi sumber (${tipe ? tipe + ' · ' : ''}${id}) tidak ditemukan di daftar aktif (kemungkinan sudah dihapus, di-reverse, atau berada di luar rentang data lokal).`,
          `Source transaction (${tipe ? tipe + ' · ' : ''}${id}) was not found in active records (it may have been deleted, reversed, or is outside local cache).`,
          `未在当前记录中找到来源交易（${tipe ? tipe + ' · ' : ''}${id}）（可能已被删除、冲销或不在本地缓存范围内）。`
        ))}
      </div>`
    );
  }

  async function bukaBukuBesarAkun(kode, nama) {
    if (!isPemilik() || !supabaseClient) return;
    const isNeraca = state.tab === 'neraca';
    const dari = isNeraca ? '' : ($('akFilterDari')?.value || '');
    const sampai = $('akFilterSampai')?.value || '';
    const periodeLabel = isNeraca
      ? t3(`s/d ${fmtTglAk(sampai)}`, `up to ${fmtTglAk(sampai)}`, `截至 ${fmtTglAk(sampai)}`)
      : `${fmtTglAk(dari)} — ${fmtTglAk(sampai)}`;

    $('modalBukuBesarAkuntansi')?.remove();
    const ov = document.createElement('div');
    ov.id = 'modalBukuBesarAkuntansi';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.75);z-index:9800;display:flex;align-items:center;justify-content:center;padding:14px;';
    ov.addEventListener('click', e => { if (e.target === ov) ov.remove(); });
    ov.innerHTML = `
      <div style="background:#fff;color:#0f172a;border:2px solid #0284c7;border-radius:14px;max-width:860px;width:100%;max-height:90vh;overflow-y:auto;padding:18px;box-shadow:0 12px 30px rgba(0,0,0,.35);">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #e0f2fe;padding-bottom:8px;margin-bottom:12px;gap:8px;">
          <div>
            <h3 style="margin:0;color:#0f1f3d;font-size:16px;">📖 ${esc(t3('Buku Besar', 'General Ledger', '明细账'))}: ${esc(kode)} — ${esc(nama)}</h3>
            <div style="font-size:12px;color:#64748b;margin-top:2px;">${esc(t3('Periode:', 'Period:', '期间：'))} ${esc(periodeLabel)}</div>
          </div>
          <button type="button" class="btn-sm ghost" onclick="$('modalBukuBesarAkuntansi').remove()">✕</button>
        </div>
        <div id="bbBodyKonten"><div class="empty" style="padding:20px;">⏳ ${esc(t3('Memuat mutasi buku besar...', 'Loading general ledger entries...', '正在加载明细账流水...'))}</div></div>
      </div>`;
    document.body.appendChild(ov);

    const bodyEl = $('bbBodyKonten');
    try {
      const { data: coaRow, error: coaErr } = await supabaseClient
        .from('coa')
        .select('id, kode, nama, kategori, saldo_normal')
        .eq('kode', kode)
        .maybeSingle();
      if (coaErr) throw coaErr;
      if (!coaRow) {
        bodyEl.innerHTML = `<div class="empty">${esc(t3('Akun tidak ditemukan di tabel COA.', 'Account not found in COA table.', '在会计科目表中未找到该科目。'))}</div>`;
        return;
      }

      let q = supabaseClient
        .from('jurnal_detail')
        .select('id, debit, kredit, catatan, jurnal_umum!inner(id, nomor_jurnal, tanggal, referensi_tipe, referensi_id, keterangan, status)')
        .eq('coa_id', coaRow.id);
      if (dari) q = q.gte('jurnal_umum.tanggal', dari);
      if (sampai) q = q.lte('jurnal_umum.tanggal', sampai);
      const { data: rows, error: mutErr } = await q;
      if (mutErr) throw mutErr;

      const list = (rows || []).slice().sort((a, b) => {
        const ta = String(a.jurnal_umum?.tanggal || '');
        const tb = String(b.jurnal_umum?.tanggal || '');
        return ta.localeCompare(tb);
      });

      let totD = 0, totK = 0;
      const normalKredit = String(coaRow.saldo_normal || '').trim().toLowerCase() === 'kredit';
      list.forEach(r => {
        const st = String(r.jurnal_umum?.status || 'POSTED').toUpperCase();
        if (st !== 'REVERSED') {
          totD += Number(r.debit || 0);
          totK += Number(r.kredit || 0);
        }
      });
      const saldoAkhir = normalKredit ? (totK - totD) : (totD - totK);

      const trHtml = list.length
        ? list.map(r => {
            const ju = r.jurnal_umum || {};
            const st = String(ju.status || 'POSTED').toUpperCase();
            const isRev = st === 'REVERSED';
            const stBadge = isRev
              ? `<span class="badge" style="background:#fee2e2;color:#991b1b;">${esc(t3('REVERSED', 'REVERSED', '已冲销'))}</span>`
              : `<span class="badge" style="background:#dcfce7;color:#166534;">${esc(t3('POSTED', 'POSTED', '已过账'))}</span>`;
            const ketGabung = [ju.keterangan, r.catatan].filter(Boolean).join(' · ') || '-';
            return `
              <tr style="border-bottom:1px solid #f1f5f9;${isRev ? 'opacity:.6;' : ''}">
                <td style="padding:6px;white-space:nowrap;">${esc(fmtTglAk(ju.tanggal))}</td>
                <td style="padding:6px;font-family:monospace;white-space:nowrap;">${esc(ju.nomor_jurnal || '-')}</td>
                <td style="padding:6px;">${renderRefBadgeHtml(ju.referensi_tipe, ju.referensi_id)}</td>
                <td style="padding:6px;">${esc(ketGabung)}</td>
                <td style="padding:6px;text-align:right;white-space:nowrap;">${Number(r.debit || 0) ? esc(rp(r.debit)) : '-'}</td>
                <td style="padding:6px;text-align:right;white-space:nowrap;">${Number(r.kredit || 0) ? esc(rp(r.kredit)) : '-'}</td>
                <td style="padding:6px;text-align:center;">${stBadge}</td>
              </tr>`;
          }).join('')
        : `<tr><td colspan="7" class="empty" style="padding:16px;">${esc(t3('Belum ada mutasi jurnal untuk akun ini pada periode terpilih.', 'No journal mutations for this account in the selected period.', '所选期间该科目暂无日记账流水。'))}</td></tr>`;

      bodyEl.innerHTML = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;margin-bottom:12px;">
          <div style="padding:10px;border-radius:8px;background:#f8fafc;border:1px solid var(--border);">
            <div style="font-size:11.5px;color:#64748b;">${esc(t3('Total Debit (Posted)', 'Total Debit (Posted)', '借方合计（已过账）'))}</div>
            <div style="font-size:15px;font-weight:800;color:#0f172a;">${esc(rp(totD))}</div>
          </div>
          <div style="padding:10px;border-radius:8px;background:#f8fafc;border:1px solid var(--border);">
            <div style="font-size:11.5px;color:#64748b;">${esc(t3('Total Kredit (Posted)', 'Total Credit (Posted)', '贷方合计（已过账）'))}</div>
            <div style="font-size:15px;font-weight:800;color:#0f172a;">${esc(rp(totK))}</div>
          </div>
          <div style="padding:10px;border-radius:8px;background:#f0f9ff;border:1px solid #bae6fd;">
            <div style="font-size:11.5px;color:#0369a1;">${esc(t3('Saldo Akhir', 'Ending Balance', '期末余额'))}</div>
            <div style="font-size:15px;font-weight:800;color:#0369a1;">${esc(rp(saldoAkhir))}</div>
          </div>
        </div>
        <div style="overflow-x:auto;">
          <table style="width:100%;font-size:12.5px;border-collapse:collapse;">
            <thead>
              <tr style="background:#f8fafc;border-bottom:2px solid var(--border);">
                <th style="text-align:left;padding:6px;">${esc(t3('Tanggal', 'Date', '日期'))}</th>
                <th style="text-align:left;padding:6px;">${esc(t3('No. Jurnal', 'Journal No.', '凭证号'))}</th>
                <th style="text-align:left;padding:6px;">${esc(t3('Referensi', 'Reference', '参考'))}</th>
                <th style="text-align:left;padding:6px;">${esc(t3('Keterangan', 'Description', '摘要'))}</th>
                <th style="text-align:right;padding:6px;">${esc(t3('Debit', 'Debit', '借方'))}</th>
                <th style="text-align:right;padding:6px;">${esc(t3('Kredit', 'Credit', '贷方'))}</th>
                <th style="text-align:center;padding:6px;">${esc(t3('Status', 'Status', '状态'))}</th>
              </tr>
            </thead>
            <tbody>${trHtml}</tbody>
          </table>
        </div>`;
    } catch (e) {
      bodyEl.innerHTML = `<div style="padding:12px;border-radius:8px;background:#fef2f2;border:1px solid #fca5a5;color:#991b1b;font-size:13px;">⚠️ ${esc(t3('Gagal memuat Buku Besar:', 'Failed to load General Ledger:', '加载明细账失败：'))} ${esc(e?.message || e)}</div>`;
    }
  }

  document.addEventListener('click', (e) => {
    if (!isPemilik() || !e.target || !e.target.closest) return;
    const cetakBtn = e.target.closest('#modalLacakRefAkuntansi .ak-cetak-jual-btn');
    if (cetakBtn && cetakBtn.dataset.akCetakJual && typeof cetakStrukJual === 'function') {
      cetakStrukJual(cetakBtn.dataset.akCetakJual);
      return;
    }
    const refBtn = e.target.closest('.ak-ref-btn');
    if (refBtn && (refBtn.closest('#akuntansi') || refBtn.closest('#modalBukuBesarAkuntansi'))) {
      e.stopPropagation();
      lacakReferensiAkuntansi(refBtn.dataset.akRefTipe || '', refBtn.dataset.akRefId || '');
      return;
    }
    const acctRow = e.target.closest('#akuntansi .ak-acct-row');
    if (acctRow && acctRow.dataset.akKode) {
      bukaBukuBesarAkun(acctRow.dataset.akKode, acctRow.dataset.akNama || '');
    }
  });

  async function muatDaftarAkun() {
    if (Array.isArray(state.akunList) && state.akunList.length) return state.akunList;
    try {
      const { data, error } = await supabaseClient.from('coa').select('kode, nama, kategori, saldo_normal').eq('aktif', true).order('kode', { ascending: true });
      if (!error && Array.isArray(data) && data.length) {
        state.akunList = data;
        return data;
      }
    } catch (_) {}
    state.akunList = [
      { kode: '1101', nama: t3('Kas Tunai', 'Cash on Hand', '库存现金') },
      { kode: '1102', nama: t3('Bank', 'Bank', '银行存款') },
      { kode: '1103', nama: t3('Piutang Usaha', 'Accounts Receivable', '应收账款') },
      { kode: '1104', nama: t3('Persediaan Barang', 'Inventory', '存货') },
      { kode: '2101', nama: t3('Hutang Usaha', 'Accounts Payable', '应付账款') },
      { kode: '3101', nama: t3('Modal Disetor', 'Paid-in Capital', '实收资本') }
    ];
    return state.akunList;
  }

  function buatOpsiAkunHtml(selectedKode = '') {
    return (state.akunList || []).map(a =>
      `<option value="${esc(a.kode)}" ${a.kode === selectedKode ? 'selected' : ''}>${esc(a.kode)} - ${esc(a.nama)}</option>`
    ).join('');
  }

  function tambahBarisSaldoAwal(kodeDefault = '', debitDefault = '', kreditDefault = '') {
    const tbody = $('saBodyBaris');
    if (!tbody) return;
    const sym = getSymUang();
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td style="padding:4px;"><select class="sa-akun" style="margin:0;width:100%;">${buatOpsiAkunHtml(kodeDefault)}</select></td>
      <td style="padding:4px;"><input type="number" min="0" step="any" class="sa-debit" placeholder="${esc(sym)} 0" value="${esc(debitDefault)}" style="margin:0;text-align:right;" oninput="hitungTotalSaldoAwal()"></td>
      <td style="padding:4px;"><input type="number" min="0" step="any" class="sa-kredit" placeholder="${esc(sym)} 0" value="${esc(kreditDefault)}" style="margin:0;text-align:right;" oninput="hitungTotalSaldoAwal()"></td>
      <td style="padding:4px;text-align:center;"><button type="button" class="btn-sm err" onclick="this.closest('tr').remove();hitungTotalSaldoAwal();">✕</button></td>`;
    tbody.appendChild(tr);
    hitungTotalSaldoAwal();
  }

  function hitungTotalSaldoAwal() {
    let totD = 0, totK = 0;
    document.querySelectorAll('#saBodyBaris tr').forEach(tr => {
      totD += Number(tr.querySelector('.sa-debit')?.value || 0);
      totK += Number(tr.querySelector('.sa-kredit')?.value || 0);
    });
    const elD = $('saTotDebit'), elK = $('saTotKredit'), elSt = $('saStatusBalance');
    if (elD) elD.textContent = rp(totD);
    if (elK) elK.textContent = rp(totK);
    if (elSt) {
      const selisih = Math.round(totD - totK);
      if (totD > 0 && selisih === 0) {
        elSt.style.background = '#f0fdf4'; elSt.style.color = '#166534'; elSt.style.border = '1px solid #86efac';
        elSt.textContent = t3('✅ Debit = Kredit (Seimbang)', '✅ Debit = Credit (Balanced)', '✅ 借方 = 贷方（已平衡）');
      } else {
        elSt.style.background = '#fef2f2'; elSt.style.color = '#991b1b'; elSt.style.border = '1px solid #fca5a5';
        elSt.textContent = t3(
          `⚠️ Belum Seimbang — Selisih: ${rp(Math.abs(selisih))}`,
          `⚠️ Not Balanced — Difference: ${rp(Math.abs(selisih))}`,
          `⚠️ 未平衡 — 差额：${rp(Math.abs(selisih))}`
        );
      }
    }
    return { totD, totK };
  }

  async function bukaModalSaldoAwalAkuntansi() {
    if (!isPemilik()) return flash(t3('Akses ditolak. Khusus Pemilik.', 'Access denied. Owner only.', '拒绝访问。仅限店主。'), 'err');
    await muatDaftarAkun();
    $('modalSaldoAwalAkuntansi')?.remove();
    const sym = getSymUang();
    const hariIni = typeof tglLokal === 'function' ? tglLokal() : new Date().toISOString().slice(0, 10);
    const ov = document.createElement('div');
    ov.id = 'modalSaldoAwalAkuntansi';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.75);z-index:9750;display:flex;align-items:center;justify-content:center;padding:14px;';
    ov.innerHTML = `
      <div style="background:#fff;color:#0f172a;border:2px solid #0284c7;border-radius:14px;max-width:640px;width:100%;max-height:90vh;overflow-y:auto;padding:18px;box-shadow:0 12px 30px rgba(0,0,0,.35);">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #e0f2fe;padding-bottom:8px;margin-bottom:12px;">
          <h3 style="margin:0;color:#0f1f3d;">💰 ${esc(t3('Input Saldo Awal Akuntansi', 'Input Opening Balance', '录入会计期初余额'))}</h3>
          <button type="button" class="btn-sm ghost" onclick="$('modalSaldoAwalAkuntansi').remove()">✕</button>
        </div>
        <div class="row" style="margin-bottom:10px;">
          <div>
            <label>${esc(t3('Tanggal Saldo Awal', 'Opening Balance Date', '期初余额日期'))}</label>
            <input type="date" id="saTanggal" value="${esc(hariIni)}">
          </div>
          <div>
            <label>${esc(t3('Keterangan', 'Description', '摘要说明'))}</label>
            <input type="text" id="saKeterangan" value="${esc(t3('Saldo Awal Pembukuan', 'Opening Book Balance', '账簿期初余额'))}">
          </div>
        </div>
        <div style="overflow-x:auto;margin-bottom:10px;">
          <table style="width:100%;font-size:13px;border-collapse:collapse;">
            <thead>
              <tr style="background:#f8fafc;border-bottom:1px solid var(--border);">
                <th style="text-align:left;padding:6px;">${esc(t3('Akun', 'Account', '科目'))}</th>
                <th style="text-align:right;padding:6px;">${esc(t3(`Debit (${sym})`, `Debit (${sym})`, `借方 (${sym})`))}</th>
                <th style="text-align:right;padding:6px;">${esc(t3(`Kredit (${sym})`, `Credit (${sym})`, `贷方 (${sym})`))}</th>
                <th style="width:40px;"></th>
              </tr>
            </thead>
            <tbody id="saBodyBaris"></tbody>
            <tfoot>
              <tr style="border-top:2px solid #cbd5e1;font-weight:800;background:#f8fafc;">
                <td style="padding:7px 6px;">${esc(t3('TOTAL', 'TOTAL', '合计'))}</td>
                <td id="saTotDebit" style="padding:7px 6px;text-align:right;">${esc(rp(0))}</td>
                <td id="saTotKredit" style="padding:7px 6px;text-align:right;">${esc(rp(0))}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
        <div style="margin-bottom:10px;">
          <button type="button" class="btn-sm ghost" onclick="tambahBarisSaldoAwal()">+ ${esc(t3('Tambah Baris Akun', 'Add Account Row', '添加科目行'))}</button>
        </div>
        <div id="saStatusBalance" style="padding:8px 10px;border-radius:8px;font-size:12.5px;font-weight:700;margin-bottom:14px;"></div>
        <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;">
          <button type="button" class="btn ghost" onclick="$('modalSaldoAwalAkuntansi').remove()">${esc(t3('Batal', 'Cancel', '取消'))}</button>
          <button type="button" class="btn ok" onclick="simpanSaldoAwalAkuntansi()">💾 ${esc(t3('Simpan Saldo Awal', 'Save Opening Balance', '保存期初余额'))}</button>
        </div>
      </div>`;
    document.body.appendChild(ov);
    tambahBarisSaldoAwal('1101', '', '');
    tambahBarisSaldoAwal('3101', '', '');
  }

  async function simpanSaldoAwalAkuntansi() {
    if (!isPemilik()) return flash(t3('Akses ditolak. Khusus Pemilik.', 'Access denied. Owner only.', '拒绝访问。仅限店主。'), 'err');
    const tanggal = $('saTanggal')?.value || '';
    const keterangan = ($('saKeterangan')?.value || '').trim();
    if (!tanggal) return flash(t3('Tanggal wajib diisi.', 'Date is required.', '必须填写日期。'), 'err');
    if (!keterangan) return flash(t3('Keterangan wajib diisi.', 'Description is required.', '必须填写摘要说明。'), 'err');

    const baris = [];
    document.querySelectorAll('#saBodyBaris tr').forEach(tr => {
      const kode_akun = tr.querySelector('.sa-akun')?.value || '';
      const debit = Number(tr.querySelector('.sa-debit')?.value || 0);
      const kredit = Number(tr.querySelector('.sa-kredit')?.value || 0);
      if (kode_akun && (debit > 0 || kredit > 0)) {
        baris.push({ kode_akun, debit, kredit });
      }
    });
    if (baris.length < 2) {
      return flash(t3('Minimal isi 2 baris akun (Debit dan Kredit).', 'Please fill at least 2 account rows (Debit and Credit).', '请至少填写 2 行科目（借方和贷方）。'), 'err');
    }
    const { totD, totK } = hitungTotalSaldoAwal();
    if (totD <= 0 || Math.round(totD - totK) !== 0) {
      return flash(t3('Total Debit harus sama dengan Total Kredit dan lebih dari 0.', 'Total Debit must equal Total Credit and be greater than 0.', '借方合计必须等于贷方合计且大于 0。'), 'err');
    }

    try {
      const { error } = await supabaseClient.rpc('input_saldo_awal', {
        p_tanggal: tanggal,
        p_keterangan: keterangan,
        p_baris: baris
      });
      if (error) throw error;
      $('modalSaldoAwalAkuntansi')?.remove();
      flash(t3('Saldo awal berhasil dicatat.', 'Opening balance saved successfully.', '期初余额已成功记录。'));
      muatTabAkuntansiAktif();
    } catch (e) {
      flash(t3('Gagal menyimpan saldo awal: ', 'Failed to save opening balance: ', '保存期初余额失败：') + (e?.message || e), 'err');
    }
  }

  function rerenderPanelAkuntansiBahasa() {
    const sec = $('akuntansi');
    if (!sec || !sec.classList.contains('active') || !isPemilik()) return;
    aturFilterTanggalAkuntansi();
    if (state.tab === 'jurnal' && state.cache.jurnal !== null) renderAkuntansiJurnal(state.cache.jurnal);
    else if (state.tab === 'neraca_saldo' && state.cache.neraca_saldo !== null) renderAkuntansiNeracaSaldo(state.cache.neraca_saldo);
    else if (state.tab === 'laba_rugi' && state.cache.laba_rugi !== null) renderAkuntansiLabaRugi(state.cache.laba_rugi);
    else if (state.tab === 'neraca' && state.cache.neraca !== null) renderAkuntansiNeraca(state.cache.neraca);
  }

  window.initPanelAkuntansi = initPanelAkuntansi;
  window.gantiTabAkuntansi = gantiTabAkuntansi;
  window.muatTabAkuntansiAktif = muatTabAkuntansiAktif;
  window.bukaModalSaldoAwalAkuntansi = bukaModalSaldoAwalAkuntansi;
  window.tambahBarisSaldoAwal = tambahBarisSaldoAwal;
  window.hitungTotalSaldoAwal = hitungTotalSaldoAwal;
  window.simpanSaldoAwalAkuntansi = simpanSaldoAwalAkuntansi;

  if (typeof window.terapkanBahasa === 'function' && !window._akuntansiLangHooked) {
    window._akuntansiLangHooked = true;
    const _origTerapkanBahasa = window.terapkanBahasa;
    window.terapkanBahasa = function (...args) {
      const res = _origTerapkanBahasa.apply(this, args);
      rerenderPanelAkuntansiBahasa();
      return res;
    };
  }
})();
