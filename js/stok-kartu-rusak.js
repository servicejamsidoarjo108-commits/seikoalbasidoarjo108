/* ============================================================
   MODUL KARTU STOK PER BARANG & BARANG RUSAK / PEMAKAIAN INTERNAL
   Keamanan: Owner-Only (isPemilik() === true) + Anti-XSS (safeEsc + data-*)
   Database: Anti-Dobel Potong FIFO (update stok master + insert audit_barang)
   Bahasa: Indonesia (ID), English (EN), Mandarin (ZH)
   ============================================================ */
(function () {
  if (window._horoposStokKartuRusakInit) return;
  window._horoposStokKartuRusakInit = true;

  // --- 0. HELPER AKSES & KEAMANAN KETAT ---
  const safeEsc = (v) => (
    typeof esc === 'function'
      ? esc(v)
      : String(v ?? '').replace(/[&<>"']/g, m => ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;'
        }[m]))
  );

  function isOwnerOnly() {
    return typeof isPemilik === 'function' && isPemilik() === true;
  }

  function getDb() {
    return typeof db !== 'undefined' ? db : (window.db || {});
  }

  function getSb() {
    return typeof supabaseClient !== 'undefined' ? supabaseClient : (window.supabaseClient || null);
  }

  function getLang() {
    if (typeof getLangAktif === 'function') return getLangAktif();
    const raw = String(
      localStorage.getItem('ta_lang') ||
      localStorage.getItem('horopos_lang') ||
      localStorage.getItem('lang') ||
      'id'
    ).toLowerCase();
    if (raw.startsWith('zh') || raw.startsWith('cn')) return 'zh';
    if (raw.startsWith('en')) return 'en';
    return 'id';
  }

  function fmtRp(n) {
    if (typeof rp === 'function') return rp(Number(n || 0));
    const num = Number(n || 0);
    return (num < 0 ? '-' : '') + 'Rp ' + Math.abs(Math.round(num)).toLocaleString('id-ID');
  }

  function fmtDateTime(iso) {
    if (!iso) return '-';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso).slice(0, 16);
    const pad = x => String(x).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function makeAuditId() {
    if (typeof genId === 'function') return genId('AUD');
    return 'AUD' + Date.now() + Math.random().toString(36).slice(2, 6);
  }

  function makeIsoNow() {
    return typeof nowISO === 'function' ? nowISO() : new Date().toISOString();
  }

  const RUSAK_PREFIX_RGX = /^\s*\[(RUSAK|EXPIRED|INTERNAL)\]/i;

  // --- 1. KAMUS 3 BAHASA (ID / EN / ZH) ---
  const DICT = {
    id: {
      btnKartu: '📋 Kartu Stok',
      btnRusakOpen: '⚠️ Barang Rusak / Pakai Internal',
      errOwner: 'Akses ditolak: Fitur ini khusus Pemilik.',
      errNoItem: 'Barang tidak ditemukan di database.',
      errNoSb: 'Koneksi database tidak tersedia.',
      katProduk: 'Produk (Jam)',
      katPart: 'Spare Part',
      katBat: 'Stok Baterai',
      lblKategori: 'Kategori',
      lblStokKini: 'Stok Saat Ini',
      lblModalMaster: 'Modal Master',
      period30: '30 Hari Terakhir',
      periodAll: 'Semua Riwayat',
      ksTitle: '📋 Kartu Stok Barang (FIFO)',
      ksClose: 'Tutup',
      ksLoading: '⏳ Memuat riwayat batch & mutasi FIFO...',
      ksEmpty: 'Belum ada riwayat pergerakan stok pada periode ini.',
      ksOpeningRow: 'Saldo Awal Periode (sebelum 30 hari terakhir)',
      ksSyncWarn: 'ℹ️ Selisih saldo riwayat vs stok master disesuaikan dengan titik awal stok saat ini.',
      colTgl: 'Tanggal',
      colRef: 'Jenis & Referensi',
      colIn: 'Masuk',
      colOut: 'Keluar',
      colBal: 'Sisa',
      colCost: 'Modal FIFO',
      sumIn: 'Total Masuk',
      sumOut: 'Total Keluar',
      refInBatch: 'Masuk Batch',
      refOutSale: 'Penjualan',
      refOutSrv: 'Servis',
      refOutBat: 'Ganti Baterai',
      refOutFreeBat: 'Baterai Gratis',
      refOutKanibal: 'Kanibal',
      refOutAudit: 'Penyesuaian / Rusak',
      refOutOther: 'Keluar Stok',

      rkTitle: '⚠️ Barang Rusak & Pemakaian Internal',
      tabInput: '📝 Catat Pengeluaran',
      tabHistory: '📜 Riwayat',
      lblTipe: 'Tipe Barang',
      lblCariItem: 'Cari & Pilih Barang',
      phCariItem: '🔍 Ketik nama barang / merek / tipe...',
      optKosong: '-- Tidak ada barang berstok tersedia --',
      lblQty: 'Qty Keluar *',
      lblKat: 'Kategori Pengeluaran *',
      optRusak: '[RUSAK] Barang Rusak / Pecah (mis. strap getas, kaca pecah)',
      optExpired: '[EXPIRED] Kedaluwarsa / Bocor (mis. baterai bocor)',
      optInternal: '[INTERNAL] Pemakaian Internal (mis. strap jam etalase)',
      badgeRusak: 'RUSAK',
      badgeExpired: 'KEDALUWARSA',
      badgeInternal: 'INTERNAL',
      lblAlasan: 'Alasan / Catatan *',
      phAlasan: 'Contoh: Strap karet getas saat dicek di etalase',
      infoFifo: '💡 Stok otomatis dikurangi dari batch FIFO tertua (tanpa dobel potong) dan nilainya masuk ke baris khusus di Laba Rugi SAK EMKM.',
      btnSubmit: '💾 Simpan Pengeluaran Stok',
      btnSaving: '⏳ Menyimpan...',
      errPilihBarang: 'Pilih barang terlebih dahulu.',
      errQtyBulat: 'Qty keluar wajib angka bulat lebih dari 0.',
      errQtyLebih: 'Qty keluar melebihi stok saat ini',
      errAlasan: 'Alasan / catatan wajib diisi.',
      confirmSimpan: 'Kurangi stok "{nama}" sebanyak {qty} pcs sebagai [{kat}]?',
      okSaved: 'Pengeluaran stok berhasil dicatat ({nama} -{qty}).',
      errFail: 'Gagal menyimpan pengeluaran stok: ',
      histEmpty: 'Belum ada riwayat barang rusak atau pemakaian internal.',
      histLoading: '⏳ Memuat riwayat dari database...',
      colHistItem: 'Barang',
      colHistQty: 'Qty',
      colHistVal: 'Nilai Beban',
      colHistNote: 'Kategori & Alasan',
      pcs: 'pcs'
    },
    en: {
      btnKartu: '📋 Stock Card',
      btnRusakOpen: '⚠️ Damaged / Internal Use',
      errOwner: 'Access denied: Owner-only feature.',
      errNoItem: 'Item not found in database.',
      errNoSb: 'Database connection unavailable.',
      katProduk: 'Product (Watch)',
      katPart: 'Spare Part',
      katBat: 'Battery Stock',
      lblKategori: 'Category',
      lblStokKini: 'Current Stock',
      lblModalMaster: 'Master Cost',
      period30: 'Last 30 Days',
      periodAll: 'All History',
      ksTitle: '📋 Item Stock Card (FIFO)',
      ksClose: 'Close',
      ksLoading: '⏳ Loading FIFO batches & movement history...',
      ksEmpty: 'No stock movements recorded in this period.',
      ksOpeningRow: 'Opening Balance (prior to last 30 days)',
      ksSyncWarn: 'ℹ️ Running balance anchored to current master stock.',
      colTgl: 'Date',
      colRef: 'Type & Reference',
      colIn: 'In',
      colOut: 'Out',
      colBal: 'Balance',
      colCost: 'FIFO Cost',
      sumIn: 'Total In',
      sumOut: 'Total Out',
      refInBatch: 'Batch In',
      refOutSale: 'Sales',
      refOutSrv: 'Service',
      refOutBat: 'Battery Repl.',
      refOutFreeBat: 'Free Battery',
      refOutKanibal: 'Cannibalized',
      refOutAudit: 'Adjustment / Damaged',
      refOutOther: 'Stock Out',

      rkTitle: '⚠️ Damaged Goods & Internal Use',
      tabInput: '📝 Record Write-Off',
      tabHistory: '📜 History',
      lblTipe: 'Item Type',
      lblCariItem: 'Search & Select Item',
      phCariItem: '🔍 Type item name / brand / model...',
      optKosong: '-- No items with available stock --',
      lblQty: 'Qty Out *',
      lblKat: 'Category *',
      optRusak: '[RUSAK] Damaged / Broken (e.g. brittle strap, cracked glass)',
      optExpired: '[EXPIRED] Expired / Leaking (e.g. leaking battery)',
      optInternal: '[INTERNAL] Internal Use (e.g. display watch replacement strap)',
      badgeRusak: 'DAMAGED',
      badgeExpired: 'EXPIRED',
      badgeInternal: 'INTERNAL',
      lblAlasan: 'Reason / Notes *',
      phAlasan: 'e.g., Rubber strap cracked during showcase check',
      infoFifo: '💡 Stock is automatically deducted from the oldest FIFO batch (no double deduction) and posted to a dedicated SAK EMKM Income Statement line.',
      btnSubmit: '💾 Save Stock Write-Off',
      btnSaving: '⏳ Saving...',
      errPilihBarang: 'Please select an item first.',
      errQtyBulat: 'Quantity must be a whole number greater than 0.',
      errQtyLebih: 'Quantity exceeds current stock',
      errAlasan: 'Reason / notes are required.',
      confirmSimpan: 'Deduct {qty} pcs from "{nama}" under [{kat}]?',
      okSaved: 'Stock write-off saved ({nama} -{qty}).',
      errFail: 'Failed to save stock write-off: ',
      histEmpty: 'No damaged goods or internal use records yet.',
      histLoading: '⏳ Loading history from database...',
      colHistItem: 'Item',
      colHistQty: 'Qty',
      colHistVal: 'Expense Value',
      colHistNote: 'Category & Reason',
      pcs: 'pcs'
    },
    zh: {
      btnKartu: '📋 库存卡',
      btnRusakOpen: '⚠️ 商品损耗 / 内部领用',
      errOwner: '访问被拒绝：仅限店主使用。',
      errNoItem: '数据库中未找到该商品。',
      errNoSb: '数据库连接不可用。',
      katProduk: '商品（手表）',
      katPart: '配件',
      katBat: '电池库存',
      lblKategori: '类别',
      lblStokKini: '当前库存',
      lblModalMaster: '主库成本',
      period30: '最近 30 天',
      periodAll: '全部记录',
      ksTitle: '📋 商品库存卡 (FIFO)',
      ksClose: '关闭',
      ksLoading: '⏳ 正在加载 FIFO 批次与出入库明细...',
      ksEmpty: '所选期间内暂无库存变动记录。',
      ksOpeningRow: '期初结存（30 天前）',
      ksSyncWarn: 'ℹ️ 结存余额已与当前主库库存对齐。',
      colTgl: '日期',
      colRef: '类型与单号',
      colIn: '入库',
      colOut: '出库',
      colBal: '结存',
      colCost: 'FIFO 成本',
      sumIn: '入库合计',
      sumOut: '出库合计',
      refInBatch: '批次入库',
      refOutSale: '销售出库',
      refOutSrv: '维修领用',
      refOutBat: '更换电池',
      refOutFreeBat: '免费电池',
      refOutKanibal: '拆件出库',
      refOutAudit: '盘点 / 损耗',
      refOutOther: '其他出库',

      rkTitle: '⚠️ 商品损耗与内部领用',
      tabInput: '📝 登记出库',
      tabHistory: '📜 历史记录',
      lblTipe: '商品类型',
      lblCariItem: '搜索并选择商品',
      phCariItem: '🔍 输入商品名称 / 品牌 / 型号...',
      optKosong: '-- 暂无有库存的商品 --',
      lblQty: '出库数量 *',
      lblKat: '出库类别 *',
      optRusak: '[RUSAK] 损坏 / 破损（如表带老化断裂、表镜破裂）',
      optExpired: '[EXPIRED] 过期 / 漏液（如电池漏液）',
      optInternal: '[INTERNAL] 内部领用（如展柜样表更换表带）',
      badgeRusak: '损耗',
      badgeExpired: '过期',
      badgeInternal: '内部领用',
      lblAlasan: '原因 / 备注 *',
      phAlasan: '例如：展柜检查时发现胶带老化开裂',
      infoFifo: '💡 系统将自动由数据库触发器按最早 FIFO 批次扣减库存（避免重复扣减），并计入损益表独立费用行。',
      btnSubmit: '💾 保存库存出库',
      btnSaving: '⏳ 正在保存...',
      errPilihBarang: '请先选择商品。',
      errQtyBulat: '出库数量必须为大于 0 的整数。',
      errQtyLebih: '出库数量超过当前库存',
      errAlasan: '请填写原因或备注。',
      confirmSimpan: '确定将“{nama}”扣减 {qty} 件（类别：[{kat}]）吗？',
      okSaved: '已记录损耗/内部领用（{nama} -{qty}）。',
      errFail: '保存失败：',
      histEmpty: '暂无商品损耗或内部领用记录。',
      histLoading: '⏳ 正在加载历史记录...',
      colHistItem: '商品',
      colHistQty: '数量',
      colHistVal: '费用金额',
      colHistNote: '类别与原因',
      pcs: '件'
    }
  };

  function t(key) {
    const L = getLang();
    return (DICT[L] && DICT[L][key]) || DICT.id[key] || key;
  }

  function labelTipe(tipe) {
    if (tipe === 'produk') return t('katProduk');
    if (tipe === 'sparepart') return t('katPart');
    return t('katBat');
  }

  function findItem(tipe, id) {
    const D = getDb();
    const sid = String(id || '');
    if (tipe === 'produk') {
      const it = (D.produk || []).find(x => String(x.id) === sid);
      return it ? { raw: it, tabel: 'produk', tipe: 'produk', id: it.id, nama: it.nama || sid, sub: it.merek || '', stok: Number(it.stok || 0), beli: Number(it.harga_beli || 0) } : null;
    }
    if (tipe === 'sparepart') {
      const it = (D.sparePart || []).find(x => String(x.id) === sid);
      return it ? { raw: it, tabel: 'sparepart', tipe: 'sparepart', id: it.id, nama: it.nama || sid, sub: it.kategori || '', stok: Number(it.stok || 0), beli: Number(it.harga_beli || 0) } : null;
    }
    if (tipe === 'stok_baterai') {
      const it = (D.stokBaterai || []).find(x => String(x.id) === sid);
      return it ? { raw: it, tabel: 'stok_baterai', tipe: 'stok_baterai', id: it.id, nama: it.tipe || it.nama || sid, sub: '', stok: Number(it.stok || 0), beli: Number(it.harga_beli || 0) } : null;
    }
    return null;
  }

  // --- 2. STYLING MODAL MANDIRI ---
  function ensureStyles() {
    if (document.getElementById('skrStyle')) return;
    const st = document.createElement('style');
    st.id = 'skrStyle';
    st.textContent = `
      .skr-overlay {
        position: fixed; inset: 0; background: rgba(15, 23, 42, 0.62);
        z-index: 9998; display: none; align-items: center; justify-content: center; padding: 14px;
      }
      .skr-modal {
        background: #fff; color: #0f172a; width: 100%; max-width: 780px; max-height: 90vh;
        border-radius: 14px; box-shadow: 0 22px 48px rgba(15, 23, 42, 0.28);
        display: flex; flex-direction: column; overflow: hidden;
      }
      .skr-head {
        display: flex; justify-content: space-between; align-items: center; gap: 10px;
        padding: 13px 16px; background: #0f1f3d; color: #fff;
      }
      .skr-head h3 { margin: 0; font-size: 15.5px; font-weight: 800; color: #fff; }
      .skr-close {
        background: rgba(255,255,255,0.14); color: #fff; border: 1px solid rgba(255,255,255,0.25);
        border-radius: 8px; padding: 5px 11px; font-size: 12px; font-weight: 700; cursor: pointer;
      }
      .skr-body { padding: 14px 16px; overflow-y: auto; flex: 1; font-size: 13px; }
      .skr-meta {
        display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between;
        background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; margin-bottom: 10px;
      }
      .skr-pills { display: flex; gap: 6px; flex-wrap: wrap; }
      .skr-pill {
        border: 1px solid #cbd5e1; background: #fff; color: #334155; border-radius: 8px;
        padding: 5px 11px; font-size: 12px; font-weight: 700; cursor: pointer;
      }
      .skr-pill.active { background: #1d4ed8; color: #fff; border-color: #1d4ed8; }
      .skr-table-wrap { overflow-x: auto; border: 1px solid #e2e8f0; border-radius: 10px; }
      .skr-table { width: 100%; border-collapse: collapse; font-size: 12px; }
      .skr-table th {
        background: #f1f5f9; color: #334155; text-align: left; padding: 8px;
        border-bottom: 1px solid #cbd5e1; white-space: nowrap; font-weight: 700;
      }
      .skr-table td { padding: 7px 8px; border-bottom: 1px solid #f1f5f9; vertical-align: middle; }
      .skr-num { text-align: right !important; font-variant-numeric: tabular-nums; white-space: nowrap; }
      .skr-in { color: #15803d; font-weight: 700; }
      .skr-out { color: #b91c1c; font-weight: 700; }
      .skr-bal { color: #0f172a; font-weight: 800; }
      .skr-btn-card {
        background: #0f172a; color: #fbbf24; border: 1px solid #1e293b;
        font-weight: 700; cursor: pointer;
      }
      .skr-btn-rusak-bar {
        background: #991b1b; color: #fff; border: none; border-radius: 8px;
        padding: 8px 13px; font-size: 12.5px; font-weight: 700; cursor: pointer;
        display: inline-flex; align-items: center; gap: 6px;
      }
      .skr-badge-kat {
        display: inline-block; padding: 2px 7px; border-radius: 999px; font-size: 10.5px; font-weight: 800;
      }
      .skr-kat-rusak { background: #fee2e2; color: #991b1b; }
      .skr-kat-expired { background: #fef3c7; color: #92400e; }
      .skr-kat-internal { background: #dbeafe; color: #1e40af; }
    `;
    document.head.appendChild(st);
  }

  // --- 3. FITUR 1: MODAL KARTU STOK PER BARANG ---
  let _ksState = { tipe: '', id: '', period: '30' };

  function ensureModalKartuStok() {
    ensureStyles();
    let ov = document.getElementById('modalKartuStok');
    if (ov) return ov;
    ov = document.createElement('div');
    ov.id = 'modalKartuStok';
    ov.className = 'skr-overlay';
    ov.innerHTML = `<div class="skr-modal" id="boxKartuStok"></div>`;
    ov.addEventListener('click', (e) => {
      if (e.target === ov) ov.style.display = 'none';
    });
    document.body.appendChild(ov);
    return ov;
  }

  function formatMutasiRef(m) {
    const rt = String(m.ref_tipe || '').toLowerCase();
    const rid = m.ref_id ? ` (${m.ref_id})` : '';
    if (rt === 'penjualan' || rt === 'jual') return `🛒 ${t('refOutSale')}${rid}`;
    if (rt === 'servis') return `🔧 ${t('refOutSrv')}${rid}`;
    if (rt === 'baterai') return `🔋 ${t('refOutBat')}${rid}`;
    if (rt === 'baterai_gratis') return `🎁 ${t('refOutFreeBat')}${rid}`;
    if (rt === 'kanibal') return `⚙️ ${t('refOutKanibal')}${rid}`;
    if (rt === 'audit') {
      // Coba cocokkan dengan catatan audit_barang di memori jika ada
      const D = getDb();
      const aud = (D.auditBarang || []).find(a => String(a.id) === String(m.ref_id));
      const cat = aud && aud.catatan ? ` — ${aud.catatan}` : rid;
      return `⚠️ ${t('refOutAudit')}${cat}`;
    }
    return `📤 ${m.ref_tipe || t('refOutOther')}${rid}`;
  }

  async function muatDanRenderKartuStok() {
    if (!isOwnerOnly()) return;
    const box = document.getElementById('boxKartuStok');
    if (!box) return;

    const item = findItem(_ksState.tipe, _ksState.id);
    if (!item) {
      if (typeof flash === 'function') flash(t('errNoItem'), 'err');
      document.getElementById('modalKartuStok').style.display = 'none';
      return;
    }

    const sb = getSb();
    if (!sb) {
      if (typeof flash === 'function') flash(t('errNoSb'), 'err');
      return;
    }

    box.innerHTML = `
      <div class="skr-head">
        <h3>${safeEsc(t('ksTitle'))}</h3>
        <button type="button" class="skr-close" id="btnCloseKartuStok">${safeEsc(t('ksClose'))}</button>
      </div>
      <div class="skr-body">
        <div class="skr-meta">
          <div>
            <div style="font-size:15px;font-weight:800;color:#0f172a;">${safeEsc(item.nama)}${item.sub ? ` <span style="font-weight:600;color:#64748b;">(${safeEsc(item.sub)})</span>` : ''}</div>
            <div style="font-size:12px;color:#475569;margin-top:2px;">
              ${safeEsc(t('lblKategori'))}: <b>${safeEsc(labelTipe(item.tipe))}</b> &nbsp;•&nbsp;
              ${safeEsc(t('lblStokKini'))}: <b style="color:#1d4ed8;">${Number(item.stok)} ${safeEsc(t('pcs'))}</b> &nbsp;•&nbsp;
              ${safeEsc(t('lblModalMaster'))}: <b>${safeEsc(fmtRp(item.beli))}</b>
            </div>
          </div>
          <div class="skr-pills">
            <button type="button" class="skr-pill ${_ksState.period === '30' ? 'active' : ''}" data-period="30">${safeEsc(t('period30'))}</button>
            <button type="button" class="skr-pill ${_ksState.period === 'all' ? 'active' : ''}" data-period="all">${safeEsc(t('periodAll'))}</button>
          </div>
        </div>
        <div id="ksTableContainer" style="padding:20px;text-align:center;color:#64748b;">${safeEsc(t('ksLoading'))}</div>
      </div>
    `;

    box.querySelector('#btnCloseKartuStok').addEventListener('click', () => {
      document.getElementById('modalKartuStok').style.display = 'none';
    });
    box.querySelectorAll('.skr-pill[data-period]').forEach(btn => {
      btn.addEventListener('click', () => {
        _ksState.period = btn.dataset.period;
        muatDanRenderKartuStok();
      });
    });

    try {
      const [resIn, resOut] = await Promise.all([
        sb.from('stok_batch')
          .select('*')
          .eq('tipe', item.tipe)
          .eq('item_id', String(item.id))
          .order('tgl_masuk', { ascending: true }),
        sb.from('stok_batch_mutasi')
          .select('id, batch_id, created_at, qty, harga_beli, ref_tipe, ref_id')
          .eq('tipe', item.tipe)
          .eq('item_id', String(item.id))
          .order('created_at', { ascending: true })
      ]);

      if (resIn.error) throw resIn.error;
      if (resOut.error) throw resOut.error;

      const events = [];
      (resIn.data || []).forEach(b => {
        const qtyIn = Number(b.qty_awal || 0);
        if (qtyIn <= 0) return;
        const ts = b.created_at || b.tgl_masuk || '';
        const refTxt = b.referensi ? `${t('refInBatch')} (${b.referensi})` : `${t('refInBatch')} #${b.id}`;
        events.push({
          ts,
          timeMs: ts ? new Date(ts).getTime() : 0,
          orderBias: 0,
          idNum: Number(b.id || 0),
          refLabel: `📥 ${refTxt}`,
          masuk: qtyIn,
          keluar: 0,
          hargaBeli: Number(b.harga_beli || 0)
        });
      });

      (resOut.data || []).forEach(m => {
        const qtyOut = Number(m.qty || 0);
        if (qtyOut <= 0) return;
        const ts = m.created_at || '';
        events.push({
          ts,
          timeMs: ts ? new Date(ts).getTime() : 0,
          orderBias: 1,
          idNum: Number(m.id || 0),
          refLabel: formatMutasiRef(m),
          masuk: 0,
          keluar: qtyOut,
          hargaBeli: Number(m.harga_beli || 0)
        });
      });

      events.sort((a, b) => {
        if (a.timeMs !== b.timeMs) return a.timeMs - b.timeMs;
        if (a.orderBias !== b.orderBias) return a.orderBias - b.orderBias;
        return a.idNum - b.idNum;
      });

      // Hitung saldo berjalan; jika ada riwayat pra-FIFO yang tidak tercatat di batch awal, jangkarkan ke stok master saat ini
      const netAll = events.reduce((s, e) => s + e.masuk - e.keluar, 0);
      const anchorOffset = Number(item.stok || 0) - netAll;
      let running = anchorOffset;
      events.forEach(e => {
        running += (e.masuk - e.keluar);
        e.saldo = running;
      });

      const cutoffMs = Date.now() - (30 * 24 * 60 * 60 * 1000);
      let shown = events;
      let openingBalance = anchorOffset;
      let hasPriorRows = false;

      if (_ksState.period === '30') {
        shown = events.filter(e => !e.timeMs || e.timeMs >= cutoffMs);
        const prior = events.filter(e => e.timeMs && e.timeMs < cutoffMs);
        if (prior.length > 0) {
          hasPriorRows = true;
          openingBalance = prior[prior.length - 1].saldo;
        }
      }

      const wrap = document.getElementById('ksTableContainer');
      if (!wrap) return;

      if (!shown.length && !hasPriorRows) {
        wrap.innerHTML = `<div style="padding:24px;text-align:center;color:#64748b;">${safeEsc(t('ksEmpty'))}</div>`;
        return;
      }

      const totIn = shown.reduce((s, e) => s + e.masuk, 0);
      const totOut = shown.reduce((s, e) => s + e.keluar, 0);

      const openingHtml = (_ksState.period === '30' && (hasPriorRows || anchorOffset !== 0))
        ? `<tr style="background:#f8fafc;color:#475569;font-style:italic;">
            <td>-</td>
            <td>${safeEsc(t('ksOpeningRow'))}</td>
            <td class="skr-num">-</td>
            <td class="skr-num">-</td>
            <td class="skr-num skr-bal">${Number(openingBalance)}</td>
            <td class="skr-num">-</td>
          </tr>`
        : '';

      wrap.style.padding = '0';
      wrap.style.textAlign = 'left';
      wrap.innerHTML = `
        <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:8px;font-size:12px;color:#334155;">
          <span>${safeEsc(t('sumIn'))}: <b class="skr-in">+${totIn} ${safeEsc(t('pcs'))}</b></span>
          <span>•</span>
          <span>${safeEsc(t('sumOut'))}: <b class="skr-out">-${totOut} ${safeEsc(t('pcs'))}</b></span>
          ${anchorOffset !== 0 ? `<span style="color:#64748b;">• ${safeEsc(t('ksSyncWarn'))}</span>` : ''}
        </div>
        <div class="skr-table-wrap">
          <table class="skr-table">
            <thead>
              <tr>
                <th>${safeEsc(t('colTgl'))}</th>
                <th>${safeEsc(t('colRef'))}</th>
                <th class="skr-num">${safeEsc(t('colIn'))}</th>
                <th class="skr-num">${safeEsc(t('colOut'))}</th>
                <th class="skr-num">${safeEsc(t('colBal'))}</th>
                <th class="skr-num">${safeEsc(t('colCost'))}</th>
              </tr>
            </thead>
            <tbody>
              ${openingHtml}
              ${shown.map(e => `
                <tr>
                  <td style="white-space:nowrap;color:#475569;">${safeEsc(fmtDateTime(e.ts))}</td>
                  <td>${safeEsc(e.refLabel)}</td>
                  <td class="skr-num ${e.masuk > 0 ? 'skr-in' : ''}">${e.masuk > 0 ? '+' + e.masuk : '-'}</td>
                  <td class="skr-num ${e.keluar > 0 ? 'skr-out' : ''}">${e.keluar > 0 ? '-' + e.keluar : '-'}</td>
                  <td class="skr-num skr-bal">${Number(e.saldo)}</td>
                  <td class="skr-num">${safeEsc(fmtRp(e.hargaBeli))}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } catch (err) {
      const wrap = document.getElementById('ksTableContainer');
      if (wrap) {
        wrap.innerHTML = `<div style="padding:16px;color:#b91c1c;font-weight:600;">${safeEsc(err.message || err)}</div>`;
      }
    }
  }

  window.bukaKartuStokBarang = function (tipe, id) {
    if (!isOwnerOnly()) {
      if (typeof flash === 'function') flash(t('errOwner'), 'err');
      return;
    }
    const normTipe = tipe === 'baterai' ? 'stok_baterai' : String(tipe || 'produk');
    _ksState = { tipe: normTipe, id: String(id || ''), period: '30' };
    const ov = ensureModalKartuStok();
    ov.style.display = 'flex';
    muatDanRenderKartuStok();
  };

  // --- 4. FITUR 2: MODAL BARANG RUSAK & PEMAKAIAN INTERNAL ---
  let _rkState = { tab: 'input', tipe: 'produk', q: '', selectedId: '', saving: false };

  function ensureModalBarangRusak() {
    ensureStyles();
    let ov = document.getElementById('modalBarangRusak');
    if (ov) return ov;
    ov = document.createElement('div');
    ov.id = 'modalBarangRusak';
    ov.className = 'skr-overlay';
    ov.innerHTML = `<div class="skr-modal" id="boxBarangRusak" style="max-width:680px;"></div>`;
    ov.addEventListener('click', (e) => {
      if (e.target === ov && !_rkState.saving) ov.style.display = 'none';
    });
    document.body.appendChild(ov);
    return ov;
  }

  function kumpulkanOpsiBarang(tipe, query) {
    const D = getDb();
    const q = String(query || '').trim().toLowerCase();
    let list = [];
    if (tipe === 'produk') {
      list = (D.produk || []).map(p => ({
        id: String(p.id),
        nama: p.nama || String(p.id),
        extra: [p.merek, p.barcode].filter(Boolean).join(' • '),
        stok: Number(p.stok || 0),
        beli: Number(p.harga_beli || 0)
      }));
    } else if (tipe === 'sparepart') {
      list = (D.sparePart || []).map(sp => ({
        id: String(sp.id),
        nama: sp.nama || String(sp.id),
        extra: sp.kategori || '',
        stok: Number(sp.stok || 0),
        beli: Number(sp.harga_beli || 0)
      }));
    } else {
      list = (D.stokBaterai || []).map(sb => ({
        id: String(sb.id),
        nama: sb.tipe || sb.nama || String(sb.id),
        extra: '',
        stok: Number(sb.stok || 0),
        beli: Number(sb.harga_beli || 0)
      }));
    }
    return list.filter(x => x.stok > 0 && (!q || x.nama.toLowerCase().includes(q) || x.extra.toLowerCase().includes(q)));
  }

  function parseBadgeKategori(catatan) {
    const m = String(catatan || '').match(RUSAK_PREFIX_RGX);
    const code = m ? m[1].toUpperCase() : 'RUSAK';
    const clean = String(catatan || '').replace(RUSAK_PREFIX_RGX, '').trim();
    if (code === 'EXPIRED') return { cls: 'skr-kat-expired', lbl: t('badgeExpired'), reason: clean };
    if (code === 'INTERNAL') return { cls: 'skr-kat-internal', lbl: t('badgeInternal'), reason: clean };
    return { cls: 'skr-kat-rusak', lbl: t('badgeRusak'), reason: clean };
  }

  function isiDropdownBarangRusak() {
    const sel = document.getElementById('rkSelectItem');
    if (!sel) return;
    const list = kumpulkanOpsiBarang(_rkState.tipe, _rkState.q);
    if (!list.length) {
      sel.innerHTML = `<option value="">${safeEsc(t('optKosong'))}</option>`;
      _rkState.selectedId = '';
      return;
    }
    if (!list.some(x => x.id === _rkState.selectedId)) {
      _rkState.selectedId = list[0].id;
    }
    sel.innerHTML = list.map(x => {
      const label = `${x.nama}${x.extra ? ' (' + x.extra + ')' : ''} — ${t('lblStokKini')}: ${x.stok} • ${fmtRp(x.beli)}`;
      const selected = x.id === _rkState.selectedId ? ' selected' : '';
      return `<option value="${safeEsc(x.id)}"${selected}>${safeEsc(label)}</option>`;
    }).join('');
    updateMaxQtyBarangRusak();
  }

  function updateMaxQtyBarangRusak() {
    const sel = document.getElementById('rkSelectItem');
    const qtyEl = document.getElementById('rkInputQty');
    if (!sel || !qtyEl) return;
    _rkState.selectedId = sel.value;
    const item = findItem(_rkState.tipe, _rkState.selectedId);
    if (item) {
      qtyEl.max = String(Math.max(1, item.stok));
    }
  }

  async function renderTabRiwayatRusak() {
    const wrap = document.getElementById('rkTabContent');
    if (!wrap) return;
    const D = getDb();
    let list = (D.auditBarang || []).filter(a => RUSAK_PREFIX_RGX.test(String(a.catatan || '')));

    const sb = getSb();
    if (sb) {
      wrap.innerHTML = `<div style="padding:18px;text-align:center;color:#64748b;">${safeEsc(t('histLoading'))}</div>`;
      const { data, error } = await sb.from('audit_barang')
        .select('id, waktu, tipe, nama_produk, stok_sistem, stok_fisik, selisih, harga_beli, nilai_selisih, catatan, user_name')
        .order('waktu', { ascending: false })
        .limit(200);
      if (!error && Array.isArray(data)) {
        list = data.filter(a => RUSAK_PREFIX_RGX.test(String(a.catatan || '')));
      }
    }

    if (!list.length) {
      wrap.innerHTML = `<div style="padding:24px;text-align:center;color:#64748b;">${safeEsc(t('histEmpty'))}</div>`;
      return;
    }

    wrap.innerHTML = `
      <div class="skr-table-wrap">
        <table class="skr-table">
          <thead>
            <tr>
              <th>${safeEsc(t('colTgl'))}</th>
              <th>${safeEsc(t('colHistItem'))}</th>
              <th class="skr-num">${safeEsc(t('colHistQty'))}</th>
              <th class="skr-num">${safeEsc(t('colHistVal'))}</th>
              <th>${safeEsc(t('colHistNote'))}</th>
            </tr>
          </thead>
          <tbody>
            ${list.map(r => {
              const info = parseBadgeKategori(r.catatan);
              const qtyOut = Math.abs(Number(r.selisih || 0));
              const beban = Math.abs(Number(r.nilai_selisih || 0));
              return `
                <tr>
                  <td style="white-space:nowrap;color:#475569;">${safeEsc(fmtDateTime(r.waktu))}</td>
                  <td>
                    <strong>${safeEsc(r.nama_produk || '-')}</strong>
                    <div style="font-size:11px;color:#64748b;">${safeEsc(labelTipe(r.tipe))} (${Number(r.stok_sistem || 0)} → ${Number(r.stok_fisik || 0)})</div>
                  </td>
                  <td class="skr-num skr-out">-${qtyOut}</td>
                  <td class="skr-num" style="font-weight:700;">${safeEsc(fmtRp(beban))}</td>
                  <td>
                    <span class="skr-badge-kat ${info.cls}">${safeEsc(info.lbl)}</span>
                    <span style="margin-left:4px;">${safeEsc(info.reason || '-')}</span>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  async function simpanBarangRusakInternal() {
    if (!isOwnerOnly()) {
      if (typeof flash === 'function') flash(t('errOwner'), 'err');
      return;
    }
    if (_rkState.saving) return;

    const sb = getSb();
    if (!sb) {
      if (typeof flash === 'function') flash(t('errNoSb'), 'err');
      return;
    }

    const tipe = document.getElementById('rkSelectTipe')?.value || 'produk';
    const itemId = document.getElementById('rkSelectItem')?.value || '';
    const rawQty = Number(document.getElementById('rkInputQty')?.value || 0);
    const kategori = document.getElementById('rkSelectKat')?.value || 'RUSAK';
    const alasan = String(document.getElementById('rkInputAlasan')?.value || '').trim();

    if (!itemId) return typeof flash === 'function' ? flash(t('errPilihBarang'), 'err') : alert(t('errPilihBarang'));
    if (!Number.isInteger(rawQty) || rawQty <= 0) {
      return typeof flash === 'function' ? flash(t('errQtyBulat'), 'err') : alert(t('errQtyBulat'));
    }
    if (!alasan) {
      return typeof flash === 'function' ? flash(t('errAlasan'), 'err') : alert(t('errAlasan'));
    }

    // Pastikan harga_beli sudah terisi di memori jika belum tersinkron
    const itemAwal = findItem(tipe, itemId);
    if (!itemAwal) return typeof flash === 'function' ? flash(t('errNoItem'), 'err') : alert(t('errNoItem'));
    if (itemAwal.beli === 0 && typeof muatModalBarang === 'function') {
      try { await muatModalBarang(); } catch (_) {}
    }

    const item = findItem(tipe, itemId);
    if (!item) return typeof flash === 'function' ? flash(t('errNoItem'), 'err') : alert(t('errNoItem'));
    if (rawQty > item.stok) {
      const msg = `${t('errQtyLebih')} (${item.stok} ${t('pcs')}).`;
      return typeof flash === 'function' ? flash(msg, 'err') : alert(msg);
    }

    const katAman = ['RUSAK', 'EXPIRED', 'INTERNAL'].includes(kategori) ? kategori : 'RUSAK';
    const konfirmTxt = t('confirmSimpan')
      .replace('{nama}', item.nama)
      .replace('{qty}', String(rawQty))
      .replace('{kat}', katAman);
    if (!confirm(konfirmTxt)) return;

    const btn = document.getElementById('rkBtnSubmit');
    _rkState.saving = true;
    if (btn) { btn.disabled = true; btn.textContent = t('btnSaving'); }

    try {
      // Ambil harga batch FIFO tertua yang masih aktif sebagai estimasi nilai_selisih paling presisi (fallback ke harga_beli master)
      let hargaBeliUnit = Number(item.beli || 0);
      let nilaiSelisih = -(rawQty * hargaBeliUnit);
      try {
        const { data: batches } = await sb.from('stok_batch')
          .select('qty_sisa, harga_beli')
          .eq('tipe', item.tipe)
          .eq('item_id', String(item.id))
          .gt('qty_sisa', 0)
          .order('tgl_masuk', { ascending: true })
          .order('id', { ascending: true });
        if (Array.isArray(batches) && batches.length > 0) {
          let sisaPotong = rawQty;
          let totalFifoCost = 0;
          for (const b of batches) {
            if (sisaPotong <= 0) break;
            const ambilQty = Math.min(sisaPotong, Number(b.qty_sisa || 0));
            totalFifoCost += ambilQty * Number(b.harga_beli || 0);
            sisaPotong -= ambilQty;
          }
          if (sisaPotong > 0) totalFifoCost += sisaPotong * hargaBeliUnit;
          nilaiSelisih = -Math.round(totalFifoCost);
          hargaBeliUnit = Math.round(totalFifoCost / rawQty);
        }
      } catch (_) {}

      const stokLama = item.stok;
      const stokBaru = stokLama - rawQty;
      const catatanFinal = `[${katAman}] ${alasan}`;
      const userName = sessionStorage.getItem('ta_user') || 'pemilik';

      // ANTI-DOBEL POTONG FIFO: Cukup update stok di tabel master; trigger AUTO_SYNC di Supabase otomatis memotong batch FIFO tertua.
      const { error: errUpd } = await sb.from(item.tabel).update({ stok: stokBaru }).eq('id', item.id);
      if (errUpd) throw errUpd;

      const { error: errAud } = await sb.from('audit_barang').insert([{
        id: makeAuditId(),
        waktu: makeIsoNow(),
        tipe: item.tipe,
        nama_produk: item.nama,
        stok_sistem: stokLama,
        stok_fisik: stokBaru,
        selisih: -rawQty,
        harga_beli: hargaBeliUnit,
        nilai_selisih: nilaiSelisih,
        catatan: catatanFinal,
        user_name: userName
      }]);
      if (errAud) throw errAud;

      const logAksi = katAman === 'INTERNAL' ? 'PEMAKAIAN_INTERNAL' : 'BARANG_RUSAK';
      if (typeof catatLog === 'function') {
        await catatLog(logAksi, `${catatanFinal} — ${item.nama} (-${rawQty} pcs, stok ${stokLama} -> ${stokBaru})`);
      }
      if (typeof tarikSemuaData === 'function') {
        await tarikSemuaData();
      }

      if (typeof flash === 'function') {
        flash(t('okSaved').replace('{nama}', item.nama).replace('{qty}', String(rawQty)), 'ok');
      }

      _rkState.saving = false;
      _rkState.tab = 'history';
      renderModalBarangRusak();
    } catch (err) {
      _rkState.saving = false;
      if (btn) { btn.disabled = false; btn.textContent = t('btnSubmit'); }
      const msg = t('errFail') + (err.message || err);
      if (typeof flash === 'function') flash(msg, 'err');
      else alert(msg);
    }
  }

  function renderModalBarangRusak() {
    if (!isOwnerOnly()) return;
    const box = document.getElementById('boxBarangRusak');
    if (!box) return;

    box.innerHTML = `
      <div class="skr-head" style="background:#7f1d1d;">
        <h3>${safeEsc(t('rkTitle'))}</h3>
        <button type="button" class="skr-close" id="btnCloseBarangRusak">${safeEsc(t('ksClose'))}</button>
      </div>
      <div class="skr-body">
        <div class="skr-pills" style="margin-bottom:12px;">
          <button type="button" class="skr-pill ${_rkState.tab === 'input' ? 'active' : ''}" data-rktab="input">${safeEsc(t('tabInput'))}</button>
          <button type="button" class="skr-pill ${_rkState.tab === 'history' ? 'active' : ''}" data-rktab="history">${safeEsc(t('tabHistory'))}</button>
        </div>
        <div id="rkTabContent"></div>
      </div>
    `;

    box.querySelector('#btnCloseBarangRusak').addEventListener('click', () => {
      if (!_rkState.saving) document.getElementById('modalBarangRusak').style.display = 'none';
    });
    box.querySelectorAll('.skr-pill[data-rktab]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (_rkState.saving) return;
        _rkState.tab = btn.dataset.rktab;
        renderModalBarangRusak();
      });
    });

    if (_rkState.tab === 'history') {
      renderTabRiwayatRusak();
      return;
    }

    const wrap = document.getElementById('rkTabContent');
    wrap.innerHTML = `
      <div style="background:#fffbeb;border:1px solid #fde68a;color:#92400e;border-radius:8px;padding:8px 10px;font-size:12px;margin-bottom:10px;line-height:1.45;">
        ${safeEsc(t('infoFifo'))}
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin-bottom:10px;">
        <div>
          <label style="font-size:12px;font-weight:700;display:block;margin-bottom:4px;">${safeEsc(t('lblTipe'))}</label>
          <select id="rkSelectTipe" style="width:100%;padding:8px;">
            <option value="produk" ${_rkState.tipe === 'produk' ? 'selected' : ''}>${safeEsc(t('katProduk'))}</option>
            <option value="sparepart" ${_rkState.tipe === 'sparepart' ? 'selected' : ''}>${safeEsc(t('katPart'))}</option>
            <option value="stok_baterai" ${_rkState.tipe === 'stok_baterai' ? 'selected' : ''}>${safeEsc(t('katBat'))}</option>
          </select>
        </div>
        <div>
          <label style="font-size:12px;font-weight:700;display:block;margin-bottom:4px;">${safeEsc(t('lblKat'))}</label>
          <select id="rkSelectKat" style="width:100%;padding:8px;">
            <option value="RUSAK">${safeEsc(t('optRusak'))}</option>
            <option value="EXPIRED">${safeEsc(t('optExpired'))}</option>
            <option value="INTERNAL">${safeEsc(t('optInternal'))}</option>
          </select>
        </div>
      </div>

      <div style="margin-bottom:10px;">
        <label style="font-size:12px;font-weight:700;display:block;margin-bottom:4px;">${safeEsc(t('lblCariItem'))}</label>
        <input type="text" id="rkCariItem" value="${safeEsc(_rkState.q)}" placeholder="${safeEsc(t('phCariItem'))}" style="width:100%;padding:8px;margin-bottom:6px;box-sizing:border-box;">
        <select id="rkSelectItem" style="width:100%;padding:8px;"></select>
      </div>

      <div style="display:grid;grid-template-columns:130px 1fr;gap:10px;margin-bottom:12px;">
        <div>
          <label style="font-size:12px;font-weight:700;display:block;margin-bottom:4px;">${safeEsc(t('lblQty'))}</label>
          <input type="number" id="rkInputQty" min="1" step="1" value="1" style="width:100%;padding:8px;box-sizing:border-box;">
        </div>
        <div>
          <label style="font-size:12px;font-weight:700;display:block;margin-bottom:4px;">${safeEsc(t('lblAlasan'))}</label>
          <input type="text" id="rkInputAlasan" placeholder="${safeEsc(t('phAlasan'))}" style="width:100%;padding:8px;box-sizing:border-box;">
        </div>
      </div>

      <button type="button" id="rkBtnSubmit" class="btn danger" style="width:100%;padding:10px;font-weight:800;">${safeEsc(t('btnSubmit'))}</button>
    `;

    isiDropdownBarangRusak();

    wrap.querySelector('#rkSelectTipe').addEventListener('change', (e) => {
      _rkState.tipe = e.target.value;
      _rkState.selectedId = '';
      isiDropdownBarangRusak();
    });
    wrap.querySelector('#rkCariItem').addEventListener('input', (e) => {
      _rkState.q = e.target.value;
      isiDropdownBarangRusak();
    });
    wrap.querySelector('#rkSelectItem').addEventListener('change', updateMaxQtyBarangRusak);
    wrap.querySelector('#rkBtnSubmit').addEventListener('click', simpanBarangRusakInternal);
  }

  window.bukaModalBarangRusak = function (defaultTipe, defaultId) {
    if (!isOwnerOnly()) {
      if (typeof flash === 'function') flash(t('errOwner'), 'err');
      return;
    }
    const normTipe = defaultTipe === 'baterai' ? 'stok_baterai' : (defaultTipe || 'produk');
    _rkState = {
      tab: 'input',
      tipe: ['produk', 'sparepart', 'stok_baterai'].includes(normTipe) ? normTipe : 'produk',
      q: '',
      selectedId: defaultId ? String(defaultId) : '',
      saving: false
    };
    const ov = ensureModalBarangRusak();
    ov.style.display = 'flex';
    renderModalBarangRusak();
  };

  // --- 5. INJEKSI DOM TOMBOL KARTU STOK & BARANG RUSAK (KHUSUS PEMILIK) ---
  function extractIdFromOnclick(card, fnName) {
    const btn = card.querySelector(`button[onclick*="${fnName}("]`);
    if (!btn) return '';
    if (btn.dataset && btn.dataset.id) return btn.dataset.id;
    const raw = btn.getAttribute('onclick') || '';
    const m = raw.match(new RegExp(fnName + "\\(\\s*['\"]([^'\"]+)['\"]\\s*\\)"));
    return m ? m[1] : '';
  }

  function buatTombolKartuStok(tipe, id, extraStyle) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-sm skr-btn-card skr-injected-ks';
    if (extraStyle) btn.style.cssText = extraStyle;
    btn.dataset.tipe = tipe;
    btn.dataset.id = String(id);
    btn.textContent = t('btnKartu');
    btn.addEventListener('click', function () {
      window.bukaKartuStokBarang(this.dataset.tipe, this.dataset.id);
    });
    return btn;
  }

  function bersihkanInjeksiJikaBukanPemilik() {
    document.querySelectorAll('.skr-injected-ks, .skr-injected-rusak').forEach(el => el.remove());
  }

  function injeksiTombolDaftar() {
    if (!isOwnerOnly()) {
      bersihkanInjeksiJikaBukanPemilik();
      return;
    }
    ensureStyles();
    const lblKartu = t('btnKartu');
    const lblRusak = t('btnRusakOpen');

    // 1. Daftar Produk (#listProduk)
    const listProduk = document.getElementById('listProduk');
    if (listProduk) {
      listProduk.querySelectorAll('.item-card').forEach(card => {
        const existing = card.querySelector('.skr-injected-ks');
        if (existing) {
          if (existing.textContent !== lblKartu) existing.textContent = lblKartu;
          return;
        }
        const chk = card.querySelector('input.chk-barcode');
        const id = (chk && chk.value) || extractIdFromOnclick(card, 'editProduk');
        const actionRow = card.lastElementChild;
        if (id && actionRow) {
          actionRow.appendChild(buatTombolKartuStok('produk', id));
        }
      });
    }

    // 2. Daftar Spare Part (#listSparePart)
    const listSp = document.getElementById('listSparePart');
    if (listSp) {
      listSp.querySelectorAll('.item-card').forEach(card => {
        const existing = card.querySelector('.skr-injected-ks');
        if (existing) {
          if (existing.textContent !== lblKartu) existing.textContent = lblKartu;
          return;
        }
        const id = extractIdFromOnclick(card, 'editSparePart') || extractIdFromOnclick(card, 'hapusSparePart');
        const actionRow = card.lastElementChild;
        if (id && actionRow) {
          actionRow.appendChild(buatTombolKartuStok('sparepart', id));
        }
      });
    }

    // 3. Daftar Stok Baterai (#listStokBaterai)
    const listSb = document.getElementById('listStokBaterai');
    if (listSb) {
      listSb.querySelectorAll('.item-card').forEach(card => {
        const existing = card.querySelector('.skr-injected-ks');
        if (existing) {
          if (existing.textContent !== lblKartu) existing.textContent = lblKartu;
          return;
        }
        const id = extractIdFromOnclick(card, 'editStokBaterai') || extractIdFromOnclick(card, 'hapusStokBaterai');
        const actionRow = card.lastElementChild;
        if (id && actionRow) {
          actionRow.appendChild(buatTombolKartuStok('stok_baterai', id));
        }
      });
    }

    // 4. Master Harga (#listMasterHarga)
    const listMh = document.getElementById('listMasterHarga');
    if (listMh) {
      listMh.querySelectorAll('button[data-tipe][data-id]').forEach(saveBtn => {
        if (!/simpanSatuMasterHarga/.test(saveBtn.getAttribute('onclick') || '')) return;
        const row = saveBtn.parentElement;
        if (!row) return;
        const existing = row.querySelector('.skr-injected-ks');
        if (existing) {
          if (existing.textContent !== lblKartu) existing.textContent = lblKartu;
          return;
        }
        const tipe = saveBtn.dataset.tipe;
        const id = saveBtn.dataset.id;
        if (tipe && id) {
          row.appendChild(buatTombolKartuStok(tipe, id, 'height:34px;padding:0 10px;white-space:nowrap;'));
        }
      });
    }

    // 5. Tombol Pembuka Modal "⚠️ Barang Rusak / Pakai Internal" di Produk, Semua Stok, dan Master Harga
    // 5a. Area Produk (sebelah tombol Kanibal atau di atas Daftar Produk)
    const btnKanibal = document.querySelector('#produk button[onclick*="bukaModalKanibal"]');
    if (btnKanibal && btnKanibal.parentElement) {
      const wrapP = btnKanibal.parentElement;
      wrapP.style.display = 'flex';
      wrapP.style.flexWrap = 'wrap';
      wrapP.style.gap = '8px';
      wrapP.style.maxWidth = '100%';
      wrapP.style.boxSizing = 'border-box';
      let btnP = document.getElementById('btnRusakProduk');
      if (!btnP) {
        btnP = document.createElement('button');
        btnP.type = 'button';
        btnP.id = 'btnRusakProduk';
        btnP.className = 'btn skr-injected-rusak';
        btnP.style.cssText = 'background:#991b1b;color:#fff;flex:1 1 100%;max-width:100%;box-sizing:border-box;white-space:normal;';
        btnP.addEventListener('click', () => window.bukaModalBarangRusak('produk'));
        wrapP.appendChild(btnP);
      }
      if (btnP.textContent !== lblRusak) btnP.textContent = lblRusak;
    }

    // 5b. Area Semua Stok / Inventaris (#semua_stok toolbar)
    const btnCetakStok = document.querySelector('#semua_stok button[onclick*="cetakSemuaStok"]');
    if (btnCetakStok && btnCetakStok.parentElement) {
      const wrapSS = btnCetakStok.parentElement;
      wrapSS.style.flexWrap = 'wrap';
      wrapSS.style.maxWidth = '100%';
      wrapSS.style.boxSizing = 'border-box';
      let btnSS = document.getElementById('btnRusakSemuaStok');
      if (!btnSS) {
        btnSS = document.createElement('button');
        btnSS.type = 'button';
        btnSS.id = 'btnRusakSemuaStok';
        btnSS.className = 'btn-sm danger skr-injected-rusak';
        btnSS.style.cssText = 'max-width:100%;box-sizing:border-box;white-space:normal;';
        btnSS.addEventListener('click', () => window.bukaModalBarangRusak('produk'));
        wrapSS.appendChild(btnSS);
      }
      if (btnSS.textContent !== lblRusak) btnSS.textContent = lblRusak;
    }

    // 5c. Area Master Harga (#cardMasterHarga)
    const cariMhWrap = document.getElementById('cariMasterHarga')?.parentElement;
    if (cariMhWrap) {
      cariMhWrap.style.flexWrap = 'wrap';
      cariMhWrap.style.maxWidth = '100%';
      cariMhWrap.style.boxSizing = 'border-box';
      let btnMH = document.getElementById('btnRusakMasterHarga');
      if (!btnMH) {
        btnMH = document.createElement('button');
        btnMH.type = 'button';
        btnMH.id = 'btnRusakMasterHarga';
        btnMH.className = 'skr-btn-rusak-bar skr-injected-rusak';
        btnMH.style.cssText = 'max-width:100%;box-sizing:border-box;white-space:normal;';
        btnMH.addEventListener('click', () => window.bukaModalBarangRusak('produk'));
        cariMhWrap.appendChild(btnMH);
      }
      if (btnMH.textContent !== lblRusak) btnMH.textContent = lblRusak;
    }

    // 5d. Area Spare Part & Stok Baterai (akses cepat Pemilik)
    const listSpEl = document.getElementById('listSparePart');
    if (listSpEl && listSpEl.parentElement) {
      let btnSp = document.getElementById('btnRusakSparepart');
      if (!btnSp) {
        btnSp = document.createElement('button');
        btnSp.type = 'button';
        btnSp.id = 'btnRusakSparepart';
        btnSp.className = 'skr-btn-rusak-bar skr-injected-rusak';
        btnSp.style.cssText = 'margin-bottom:10px;max-width:100%;box-sizing:border-box;white-space:normal;';
        btnSp.addEventListener('click', () => window.bukaModalBarangRusak('sparepart'));
        listSpEl.parentElement.insertBefore(btnSp, listSpEl);
      }
      if (btnSp.textContent !== lblRusak) btnSp.textContent = lblRusak;
    }

    const listSbEl = document.getElementById('listStokBaterai');
    if (listSbEl && listSbEl.parentElement) {
      let btnSb = document.getElementById('btnRusakBaterai');
      if (!btnSb) {
        btnSb = document.createElement('button');
        btnSb.type = 'button';
        btnSb.id = 'btnRusakBaterai';
        btnSb.className = 'skr-btn-rusak-bar skr-injected-rusak';
        btnSb.style.cssText = 'margin-bottom:10px;max-width:100%;box-sizing:border-box;white-space:normal;';
        btnSb.addEventListener('click', () => window.bukaModalBarangRusak('stok_baterai'));
        listSbEl.parentElement.insertBefore(btnSb, listSbEl);
      }
      if (btnSb.textContent !== lblRusak) btnSb.textContent = lblRusak;
    }
  }

  // Jalankan injeksi ringan berbasis interval & hook render agar selalu sinkron saat ganti menu / bahasa / login
  setInterval(injeksiTombolDaftar, 500);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injeksiTombolDaftar);
  } else {
    setTimeout(injeksiTombolDaftar, 100);
  }

  window._horoposStokKartuRusakLoaded = true;
})();
