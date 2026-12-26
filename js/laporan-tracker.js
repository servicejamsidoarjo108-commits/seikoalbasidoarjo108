/* ============================================================
   MODUL TRACKER / DRILL-DOWN LAPORAN KEUANGAN (L/R, NERACA, ARUS KAS)
   Keamanan: Owner-Only + RLS + Anti-XSS + Anti-CSV Injection
   Bahasa: Indonesia (ID), English (EN), Mandarin (ZH)
   ============================================================ */
(function () {
  if (window._horoposLaporanTrackerInit) return;
  window._horoposLaporanTrackerInit = true;

  // --- 1. PENGAMANAN & AKSES GLOBAL AMAN ---
  function getDb() { return typeof db !== 'undefined' ? db : (window.db || {}); }
  function getSb() { return typeof supabaseClient !== 'undefined' ? supabaseClient : (window.supabaseClient || null); }
  function isOwnerSafe() { return typeof isPemilik === 'function' && isPemilik() === true; }

  function getLang() {
    const raw = (
      localStorage.getItem('ta_lang') ||
      localStorage.getItem('horopos_lang') ||
      localStorage.getItem('lang') ||
      'id'
    ).toLowerCase();
    if (raw.startsWith('zh')) return 'zh';
    if (raw.startsWith('en')) return 'en';
    return 'id';
  }

  function escHtml(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtRp(n) {
    if (typeof rp === 'function') return rp(Number(n || 0));
    const num = Number(n || 0);
    const sign = num < 0 ? '-' : '';
    return sign + 'Rp ' + Math.abs(Math.round(num)).toLocaleString('id-ID');
  }

  function getDirectText(el) {
    if (!el) return '';
    const direct = Array.from(el.childNodes || [])
      .filter(n => n.nodeType === 3)
      .map(n => n.textContent || '')
      .join(' ')
      .trim();
    return direct || String(el.textContent || '').trim();
  }

  function parseRpText(txt) {
    const s = String(txt || '').trim();
    if (!s) return 0;
    const match = s.match(/\(?\s*[-−]?\s*(?:Rp|RM|S\$|\$|¥)?\s*\d[\d.,]*\s*\)?/i);
    if (!match) return 0;
    const token = match[0].trim();
    const isNeg = token.includes('-') || token.includes('−') || (token.startsWith('(') && token.endsWith(')'));
    const numPart = (token.match(/\d[\d.,]*/) || [''])[0];
    if (!numPart) return 0;

    const cur = (typeof getMataUang === 'function') ? getMataUang() : 'IDR';
    const isIdr = cur === 'IDR';
    let normalized = numPart;
    if (isIdr) {
      normalized = normalized.replace(/\./g, '').replace(',', '.');
    } else {
      const lastDot = normalized.lastIndexOf('.');
      const lastComma = normalized.lastIndexOf(',');
      if (lastDot > lastComma) {
        normalized = normalized.replace(/,/g, '');
      } else if (lastComma > lastDot) {
        normalized = normalized.replace(/\./g, '').replace(',', '.');
      }
    }
    const val = Number(normalized);
    if (!Number.isFinite(val)) return 0;
    return isNeg ? -val : val;
  }

  function fmtDate(iso) {
    if (!iso) return '-';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso).slice(0, 10);
    const pad = x => String(x).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function safeCsvCell(v) {
    let s = String(v == null ? '' : v).replace(/\r?\n/g, ' ');
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }

  function fmtMetode(m) {
    if (!m) return '-';
    return typeof labelMetode === 'function' ? labelMetode(m) : m;
  }

  function fmtSumber(s) {
    if (!s) return '-';
    const lang = getLang();
    const map = {
      jual: { id: 'Penjualan', en: 'Sales', zh: '销售' },
      servis: { id: 'Servis', en: 'Service', zh: '维修' },
      baterai: { id: 'Baterai', en: 'Battery', zh: '电池' },
      mdr: { id: 'MDR', en: 'MDR', zh: '手续费' },
      kas_kecil: { id: 'Kas Kecil', en: 'Petty Cash', zh: '备用金' },
      rekonsiliasi: { id: 'Rekonsiliasi', en: 'Reconciliation', zh: '对账调整' },
      beban_bulanan: { id: 'Beban Bulanan', en: 'Monthly Expense', zh: '月度费用' },
      pembelian: { id: 'Pembelian', en: 'Purchase', zh: '采购' },
      pelunasan_hutang: { id: 'Pelunasan Hutang', en: 'Debt Payment', zh: '应付还款' },
      modal: { id: 'Modal', en: 'Capital', zh: '资本' },
      prive: { id: 'Prive', en: 'Drawings', zh: '提款' },
      lainnya: { id: 'Lainnya', en: 'Other', zh: '其他' }
    };
    return (map[s] && map[s][lang]) || s;
  }

  function fmtTipe(tp) {
    if (!tp) return '-';
    const lang = getLang();
    const map = {
      produk: { id: 'Produk', en: 'Product', zh: '商品' },
      sparepart: { id: 'Sparepart', en: 'Spare Part', zh: '配件' },
      stok_baterai: { id: 'Baterai', en: 'Battery', zh: '电池' }
    };
    return (map[tp] && map[tp][lang]) || tp;
  }

  // --- 2. KAMUS 3 BAHASA (ID / EN / ZH) ---
  const DICT = {
    id: {
      hint: '💡 Mode Audit Pemilik: Klik angka atau baris mana saja di Laba Rugi, Neraca, atau Arus Kas untuk melacak rincian transaksinya.',
      loading: 'Memuat rincian transaksi dari database...',
      errLoad: 'Gagal memuat rincian: ',
      noData: 'Tidak ada rincian transaksi untuk pos ini pada periode terpilih.',
      searchPh: 'Cari nomor nota, nama, barang, atau keterangan...',
      btnCsv: '📥 Export CSV',
      btnClose: 'Tutup',
      btnNota: '🧾 Nota',
      lblReportVal: 'Angka di Laporan',
      lblDetailSum: 'Total Rincian',
      lblCount: 'Jumlah Baris',
      statusMatch: '✅ 100% Cocok',
      statusDiff: '⚠️ Selisih',
      ghostWarn: '🚨 Ditemukan mutasi FIFO hantu (nota induk sudah terhapus)! Ini penyebab HPP membengkak.',
      colDate: 'Tanggal',
      colRef: 'Ref / ID',
      colDesc: 'Keterangan / Item',
      colStatus: 'Status',
      colAmount: 'Nominal',
      stPaid: 'Lunas',
      stUnpaid: 'Belum Lunas',
      stGhost: 'TERHAPUS / HANTU',
      stDebt: 'Hutang',
      stActive: 'Aktif',
      stIn: 'Masuk',
      stOut: 'Keluar',
      periodAll: 'Posisi Saat Ini (Akumulasi)',
      saldoLabaDesc: 'Saldo Laba (Akumulasi Laba Bersih / Aset - Kewajiban - Modal)',
      custDefault: 'Pelanggan',
      walkIn: 'Walk-in',
      batteryDefault: 'Baterai',
      bankDefault: 'Bank',
      batchLbl: 'Batch',
      unitMonth: 'bln',
      buyLbl: 'Beli',
      diffLbl: 'selisih',
      noBankId: 'Tanpa Bank ID',
      supplierLbl: 'Supplier',
      dueLbl: 'JT',
      totalLbl: 'Total',
      eqModal: 'Modal',
      eqPrive: 'Prive',
      stOff: 'Nonaktif',
      pphDesc: 'Omzet YTD s/d bln lalu: {ytd} | Omzet bln ini: {cur} | Omzet kena pajak (>Rp 500 jt, PP 55/2022): {tax} → PPh 0,5%: {pph}',
      clickTrace: 'Klik untuk melacak rincian',
      titles: {
        lr_pen_jual: 'Lacak: Penjualan Produk',
        lr_pen_servis: 'Lacak: Pendapatan Servis',
        lr_pen_baterai: 'Lacak: Ganti Baterai',
        lr_pen_lain: 'Lacak: Pendapatan Lain-Lain',
        lr_total_pendapatan: 'Lacak: Total Pendapatan',
        lr_hpp_produk: 'Lacak: HPP Produk (FIFO)',
        lr_hpp_part: 'Lacak: HPP Sparepart (FIFO)',
        lr_hpp_baterai: 'Lacak: HPP Baterai (FIFO)',
        lr_total_hpp: 'Lacak: Total HPP (FIFO)',
        lr_beban_mdr: 'Lacak: Biaya Bank (MDR)',
        lr_beban_baterai_gratis: 'Lacak: Beban Baterai Gratis / Internal',
        lr_beban_kas_kecil: 'Lacak: Beban Kas Kecil',
        lr_beban_bulanan: 'Lacak: Beban Bulanan',
        lr_beban_lain: 'Lacak: Beban Operasional Lainnya',
        lr_beban_komisi: 'Lacak: Beban Komisi Karyawan',
        lr_beban_penyusutan: 'Lacak: Penyusutan Aset Tetap',
        lr_beban_rusak: 'Lacak: Beban Barang Rusak & Pemakaian Internal',
        lr_beban_audit: 'Lacak: Selisih Audit Stok',
        lr_beban_pph: 'Lacak: PPh Final UMKM (0,5%)',
        nr_kas_tunai: 'Lacak Neraca: Kas Tunai',
        nr_saldo_bank: 'Lacak Neraca: Saldo Bank',
        nr_piutang: 'Lacak Neraca: Piutang (Servis & Nota PO)',
        nr_persediaan: 'Lacak Neraca: Persediaan (Batch FIFO)',
        nr_aset_tetap: 'Lacak Neraca: Aset Tetap (Nilai Buku)',
        nr_hutang: 'Lacak Neraca: Hutang Supplier',
        nr_dp_servis: 'Lacak Neraca: DP Servis Aktif',
        nr_utang_komisi: 'Lacak Neraca: Utang Komisi Karyawan',
        nr_ekuitas: 'Lacak Neraca: Modal Disetor, Prive & Saldo Laba',
        ak_default: 'Lacak Arus Kas: Rincian Mutasi Kas'
      }
    },
    en: {
      hint: '💡 Owner Audit Mode: Click any figure or row in Income Statement, Balance Sheet, or Cash Flow to trace its source transactions.',
      loading: 'Loading transaction details from database...',
      errLoad: 'Failed to load details: ',
      noData: 'No source transactions found for this line item in the selected period.',
      searchPh: 'Search receipt ID, name, item, or notes...',
      btnCsv: '📥 Export CSV',
      btnClose: 'Close',
      btnNota: '🧾 Receipt',
      lblReportVal: 'Report Figure',
      lblDetailSum: 'Details Total',
      lblCount: 'Row Count',
      statusMatch: '✅ 100% Matched',
      statusDiff: '⚠️ Difference',
      ghostWarn: '🚨 Orphan FIFO mutation detected (source receipt was deleted)! This inflates COGS.',
      colDate: 'Date',
      colRef: 'Ref / ID',
      colDesc: 'Description / Item',
      colStatus: 'Status',
      colAmount: 'Amount',
      stPaid: 'Paid',
      stUnpaid: 'Unpaid',
      stGhost: 'DELETED / ORPHAN',
      stDebt: 'Payable',
      stActive: 'Active',
      stIn: 'Cash In',
      stOut: 'Cash Out',
      periodAll: 'Current Position (Cumulative)',
      saldoLabaDesc: 'Retained Earnings (Accumulated Net Profit / Assets - Liabilities - Capital)',
      custDefault: 'Customer',
      walkIn: 'Walk-in',
      batteryDefault: 'Battery',
      bankDefault: 'Bank',
      batchLbl: 'Batch',
      unitMonth: 'mos',
      buyLbl: 'Cost',
      diffLbl: 'diff',
      noBankId: 'Missing Bank ID',
      supplierLbl: 'Supplier',
      dueLbl: 'Due',
      totalLbl: 'Total',
      eqModal: 'Capital',
      eqPrive: 'Drawings',
      stOff: 'Inactive',
      pphDesc: 'Prior YTD Revenue: {ytd} | This Month Revenue: {cur} | Taxable Revenue (>Rp 500M, PP 55/2022): {tax} → 0.5% Tax: {pph}',
      clickTrace: 'Click to trace details',
      titles: {
        lr_pen_jual: 'Trace: Product Sales',
        lr_pen_servis: 'Trace: Service Fees',
        lr_pen_baterai: 'Trace: Battery Replacement',
        lr_pen_lain: 'Trace: Other Income',
        lr_total_pendapatan: 'Trace: Total Revenue',
        lr_hpp_produk: 'Trace: Product COGS (FIFO)',
        lr_hpp_part: 'Trace: Spare Parts COGS (FIFO)',
        lr_hpp_baterai: 'Trace: Battery COGS (FIFO)',
        lr_total_hpp: 'Trace: Total COGS (FIFO)',
        lr_beban_mdr: 'Trace: Bank Fees (MDR)',
        lr_beban_baterai_gratis: 'Trace: Free / Internal Battery Expense',
        lr_beban_kas_kecil: 'Trace: Petty Cash Expenses',
        lr_beban_bulanan: 'Trace: Monthly Fixed Expenses',
        lr_beban_lain: 'Trace: Other Operating Expenses',
        lr_beban_komisi: 'Trace: Employee Commission',
        lr_beban_penyusutan: 'Trace: Fixed Asset Depreciation',
        lr_beban_rusak: 'Trace: Damaged Goods & Internal Use Expense',
        lr_beban_audit: 'Trace: Stock Audit Variance',
        lr_beban_pph: 'Trace: UMKM Final Tax (0.5%)',
        nr_kas_tunai: 'Trace Balance Sheet: Cash on Hand',
        nr_saldo_bank: 'Trace Balance Sheet: Bank Balances',
        nr_piutang: 'Trace Balance Sheet: Receivables (Service & PO)',
        nr_persediaan: 'Trace Balance Sheet: Inventory (FIFO Batches)',
        nr_aset_tetap: 'Trace Balance Sheet: Fixed Assets (Book Value)',
        nr_hutang: 'Trace Balance Sheet: Supplier Payables',
        nr_dp_servis: 'Trace Balance Sheet: Active Service Deposits',
        nr_utang_komisi: 'Trace Balance Sheet: Unpaid Commissions',
        nr_ekuitas: 'Trace Balance Sheet: Capital, Drawings & Retained Earnings',
        ak_default: 'Trace Cash Flow: Cash Movements'
      }
    },
    zh: {
      hint: '💡 店主审计模式：点击损益表、资产负债表或现金流量表中的任意数字或行，即可追踪明细单据。',
      loading: '正在从数据库加载明细...',
      errLoad: '加载明细失败：',
      noData: '所选期间内该项目暂无明细记录。',
      searchPh: '搜索单号、客户、商品或备注...',
      btnCsv: '📥 导出 CSV',
      btnClose: '关闭',
      btnNota: '🧾 单据',
      lblReportVal: '报表金额',
      lblDetailSum: '明细合计',
      lblCount: '记录条数',
      statusMatch: '✅ 100% 核对一致',
      statusDiff: '⚠️ 存在差额',
      ghostWarn: '🚨 检测到孤立 FIFO 变动记录（原始单据已删除），这会导致成本虚高！',
      colDate: '日期',
      colRef: '单号 / ID',
      colDesc: '说明 / 项目',
      colStatus: '状态',
      colAmount: '金额',
      stPaid: '已结清',
      stUnpaid: '未结清',
      stGhost: '已删除 / 孤立记录',
      stDebt: '应付赊账',
      stActive: '有效',
      stIn: '流入',
      stOut: '流出',
      periodAll: '当前时点（累计）',
      saldoLabaDesc: '未分配利润（累计净利润 / 资产 - 负债 - 资本）',
      custDefault: '客户',
      walkIn: '散客',
      batteryDefault: '电池',
      bankDefault: '银行',
      batchLbl: '批次',
      unitMonth: '个月',
      buyLbl: '购入',
      diffLbl: '差异',
      noBankId: '缺少银行ID',
      supplierLbl: '供应商',
      dueLbl: '到期',
      totalLbl: '合计',
      eqModal: '资本',
      eqPrive: '提款',
      stOff: '未启用',
      pphDesc: '截至上月累计营业额: {ytd} | 本月营业额: {cur} | 应税营业额 (>Rp 5亿, PP 55/2022): {tax} → 0.5% 税额: {pph}',
      clickTrace: '点击追踪明细',
      titles: {
        lr_pen_jual: '追踪：商品销售收入',
        lr_pen_servis: '追踪：维修服务收入',
        lr_pen_baterai: '追踪：更换电池收入',
        lr_pen_lain: '追踪：其他收入',
        lr_total_pendapatan: '追踪：总收入',
        lr_hpp_produk: '追踪：商品销售成本 (FIFO)',
        lr_hpp_part: '追踪：配件成本 (FIFO)',
        lr_hpp_baterai: '追踪：电池成本 (FIFO)',
        lr_total_hpp: '追踪：总销售成本 (FIFO)',
        lr_beban_mdr: '追踪：银行手续费 (MDR)',
        lr_beban_baterai_gratis: '追踪：免费 / 内部电池费用',
        lr_beban_kas_kecil: '追踪：备用金支出',
        lr_beban_bulanan: '追踪：月度固定费用',
        lr_beban_lain: '追踪：其他营业费用',
        lr_beban_komisi: '追踪：员工提成费用',
        lr_beban_penyusutan: '追踪：固定资产折旧',
        lr_beban_rusak: '追踪：商品损耗与内部领用费用',
        lr_beban_audit: '追踪：库存盘点差异',
        lr_beban_pph: '追踪：小微所得税 (0.5%)',
        nr_kas_tunai: '追踪资产负债表：库存现金',
        nr_saldo_bank: '追踪资产负债表：银行存款',
        nr_piutang: '追踪资产负债表：应收款（维修与 PO 订单）',
        nr_persediaan: '追踪资产负债表：存货 (FIFO 批次)',
        nr_aset_tetap: '追踪资产负债表：固定资产净值',
        nr_hutang: '追踪资产负债表：应付供应商账款',
        nr_dp_servis: '追踪资产负债表：预收维修定金',
        nr_utang_komisi: '追踪资产负债表：应付员工提成',
        nr_ekuitas: '追踪资产负债表：实收资本、提款与留存收益',
        ak_default: '追踪现金流：现金变动明细'
      }
    }
  };

  function t(key) {
    const lang = getLang();
    return (DICT[lang] && DICT[lang][key]) || DICT.id[key] || key;
  }

  function getTitleForId(id, fallbackLabel) {
    const lang = getLang();
    const map = (DICT[lang] && DICT[lang].titles) || DICT.id.titles;
    if (map[id]) return map[id];
    if (id.includes('gratis') || /baterai\s*gratis|free\s*battery|免费电池/i.test(fallbackLabel || '')) {
      return map.lr_beban_baterai_gratis;
    }
    if (id.startsWith('ak_')) {
      return fallbackLabel ? `${map.ak_default} — ${fallbackLabel}` : map.ak_default;
    }
    return fallbackLabel || id;
  }

  // --- 3. PERIODE & HELPER DATA ---
  function getPeriode() {
    const elB = document.getElementById('keuFilterBulan');
    const elT = document.getElementById('keuFilterTahun');
    const now = new Date();
    const bln = elB ? Number(elB.value) : now.getMonth();
    const thn = elT ? Number(elT.value) : now.getFullYear();
    const dAwal = new Date(thn, bln, 1, 0, 0, 0, 0);
    const dAkhir = new Date(thn, bln + 1, 1, 0, 0, 0, 0);
    const label = `${String(bln + 1).padStart(2, '0')}/${thn}`;
    return { bln, thn, dAwal, dAkhir, awalISO: dAwal.toISOString(), akhirISO: dAkhir.toISOString(), label };
  }

  function inPeriod(iso, p) {
    if (!iso) return false;
    const d = new Date(iso);
    return !isNaN(d.getTime()) && d.getMonth() === p.bln && d.getFullYear() === p.thn;
  }

  function lookupItemName(tipe, itemId) {
    const D = getDb();
    const sid = String(itemId || '');
    if (tipe === 'produk') {
      const f = (D.produk || []).find(x => String(x.id) === sid);
      return f ? f.nama : sid;
    }
    if (tipe === 'sparepart') {
      const f = (D.sparePart || []).find(x => String(x.id) === sid);
      return f ? f.nama : sid;
    }
    if (tipe === 'stok_baterai') {
      const f = (D.stokBaterai || []).find(x => String(x.id) === sid);
      return f ? (f.tipe || f.nama || sid) : sid;
    }
    return sid || '-';
  }

  function checkRefStatus(refTipe, refId) {
    const D = getDb();
    if (!refId) return { label: '-', kind: 'neutral' };
    const sid = String(refId);
    if (refTipe === 'penjualan') {
      const trx = (D.jual || []).find(x => String(x.id) === sid);
      if (!trx) return { label: t('stGhost'), kind: 'ghost' };
      const st = String(trx.status_bayar || trx.status || 'lunas').toLowerCase();
      return st.includes('belum')
        ? { label: t('stUnpaid'), kind: 'warn' }
        : { label: t('stPaid'), kind: 'ok' };
    }
    if (refTipe === 'servis') {
      const srv = (D.servis || []).find(x => String(x.id) === sid);
      return srv ? { label: srv.status || t('stActive'), kind: 'ok' } : { label: t('stGhost'), kind: 'ghost' };
    }
    if (refTipe === 'baterai') {
      const bat = (D.baterai || []).find(x => String(x.id) === sid || String(x.group_id) === sid);
      return bat ? { label: t('stPaid'), kind: 'ok' } : { label: t('stGhost'), kind: 'ghost' };
    }
    return { label: refTipe || '-', kind: 'neutral' };
  }

  // --- 4. PENGUMPUL DATA PER POS (READ-ONLY) ---
  async function fetchRowsForId(id, p, rowLabel) {
    const D = getDb();
    const sb = getSb();
    const rows = [];
    let isCumulative = id.startsWith('nr_');
    let hasGhost = false;

    const pushRow = (waktu, ref, desc, statusObj, amount, notaId) => {
      if (statusObj && statusObj.kind === 'ghost') hasGhost = true;
      rows.push({
        waktu: waktu || '',
        ref: ref || '-',
        desc: desc || '-',
        status: statusObj ? statusObj.label : '-',
        statusKind: statusObj ? statusObj.kind : 'neutral',
        amount: Number(amount || 0),
        notaId: notaId || ''
      });
    };

    const descServis = (s) => {
      const cust = s.customer || s.cust_nama || s.nama || t('custDefault');
      const unit = s.produk || s.merek || s.jam || '';
      const ket = [s.keluhan, s.catatan].filter(Boolean).join(' • ');
      return [cust, unit, ket].filter(Boolean).join(' — ');
    };

    const kasBln = (D.kas || []).filter(k => inPeriod(k.waktu, p));

    // === A. LABA RUGI (100% sinkron dengan hitungLaporan() di app-fixed-v24.js) ===
    if (id === 'lr_pen_jual' || id === 'lr_total_pendapatan') {
      (D.jual || []).filter(x => inPeriod(x.waktu, p)).forEach(j => {
        const nom = Number(j.total || 0);
        const st = String(j.status_bayar || 'lunas').toLowerCase().includes('belum')
          ? { label: t('stUnpaid'), kind: 'warn' }
          : { label: t('stPaid'), kind: 'ok' };
        const poTag = j.no_po ? `[PO: ${j.no_po}] ` : '';
        pushRow(j.waktu, j.id, `${poTag}${j.cust_nama || j.customer || t('walkIn')} (${fmtMetode(j.metode)})`, st, nom, j.id);
      });
    }
    if (id === 'lr_pen_servis' || id === 'lr_total_pendapatan') {
      (D.servis || []).filter(s => inPeriod(s.tgl_selesai, p)).forEach(s => {
        const nom = Number(s.biaya_pelanggan || 0);
        if (nom === 0) return;
        const st = s.paid ? { label: t('stPaid'), kind: 'ok' } : { label: s.status || t('stUnpaid'), kind: 'warn' };
        pushRow(s.tgl_selesai, s.id, descServis(s), st, nom, '');
      });
    }
    if (id === 'lr_pen_baterai' || id === 'lr_total_pendapatan') {
      (D.baterai || []).filter(b => inPeriod(b.tgl_ganti, p)).forEach(b => {
        const nom = Number(b.biaya || 0);
        if (nom === 0) return;
        const met = b.metode ? ` (${fmtMetode(b.metode)})` : '';
        pushRow(b.tgl_ganti || b.waktu, b.id, `${b.customer || '-'} — ${b.tipe || b.tipe_baterai || b.produk || t('batteryDefault')}${met}`, { label: t('stPaid'), kind: 'ok' }, nom, '');
      });
    }
    if (id === 'lr_pen_lain' || id === 'lr_total_pendapatan') {
      kasBln.filter(k => ['kas_kecil', 'rekonsiliasi'].includes(k.sumber) && k.jenis === 'masuk').forEach(k => {
        pushRow(k.waktu, k.ref_id || k.id, `${k.keterangan || '-'} (${fmtSumber(k.sumber)})`, { label: t('stIn'), kind: 'ok' }, Number(k.nominal || 0), '');
      });
    }

    if (['lr_hpp_produk', 'lr_hpp_part', 'lr_hpp_baterai', 'lr_total_hpp'].includes(id) && sb) {
      let q = sb.from('stok_batch_mutasi')
        .select('id, batch_id, tipe, item_id, ref_tipe, ref_id, qty, harga_beli, created_at')
        .neq('ref_tipe', 'audit')
        .gte('created_at', p.awalISO)
        .lt('created_at', p.akhirISO)
        .order('created_at', { ascending: false });
      if (id === 'lr_hpp_produk') q = q.eq('tipe', 'produk');
      else if (id === 'lr_hpp_part') q = q.eq('tipe', 'sparepart');
      else if (id === 'lr_hpp_baterai') q = q.eq('tipe', 'stok_baterai');

      const { data, error } = await q;
      if (error) throw error;
      (data || []).forEach(m => {
        const sub = Number(m.qty || 0) * Number(m.harga_beli || 0);
        const nama = lookupItemName(m.tipe, m.item_id);
        const st = checkRefStatus(m.ref_tipe, m.ref_id);
        const notaLink = m.ref_tipe === 'penjualan' && st.kind !== 'ghost' ? m.ref_id : '';
        pushRow(
          m.created_at,
          `${m.ref_id} (#${m.id})`,
          `${nama} — ${m.qty} × ${fmtRp(m.harga_beli)} [${t('batchLbl')} #${m.batch_id || '-'}]`,
          st,
          sub,
          notaLink
        );
      });
    }

    if (id === 'lr_beban_mdr') {
      kasBln.filter(k => k.jenis === 'keluar' && k.sumber === 'mdr').forEach(k => {
        pushRow(k.waktu, k.ref_id || k.id, `${k.keterangan || 'MDR'} (${fmtMetode(k.metode)})`, { label: t('stOut'), kind: 'warn' }, k.nominal, '');
      });
    }
    const isKatBatPrive = (kat) => (
      typeof window.isKategoriBateraiPrive === 'function'
        ? window.isKategoriBateraiPrive(kat)
        : ['PRIVE', 'SAUDARA', 'PRIBADI', 'KELUARGA'].includes(String(kat || '').trim().toUpperCase())
    );

    if (id === 'lr_beban_baterai_gratis' || id.includes('gratis') || /baterai\s*gratis|free\s*battery|免费电池/i.test(rowLabel || '')) {
      let sourceList = Array.isArray(D.bateraiGratis) && D.bateraiGratis.length ? D.bateraiGratis : null;
      if (!sourceList && sb) {
        const { data, error } = await sb.from('pemakaian_baterai_gratis')
          .select('id, nama_baterai, qty, hpp_satuan, total_hpp, kategori, no_nota, keterangan, dibuat_oleh, created_at')
          .gte('created_at', p.awalISO)
          .lt('created_at', p.akhirISO)
          .order('created_at', { ascending: false });
        if (!error && Array.isArray(data)) sourceList = data;
      }
      const list = (sourceList || []).filter(x => inPeriod(x.created_at || x.waktu, p) && !isKatBatPrive(x.kategori));
      list.forEach(x => {
        const qty = Number(x.qty || 1);
        const hppSat = Number(x.hpp_satuan || 0);
        const tot = Number(x.total_hpp ?? (qty * hppSat));
        const ket = [
          `${x.nama_baterai || t('batteryDefault')} — ${qty} × ${fmtRp(hppSat)}`,
          x.keterangan || '',
          x.dibuat_oleh ? `(${x.dibuat_oleh})` : ''
        ].filter(Boolean).join(' • ');
        pushRow(
          x.created_at || x.waktu,
          x.no_nota || String(x.id || '-').slice(0, 12),
          ket,
          { label: x.kategori || t('stOut'), kind: 'warn' },
          tot,
          ''
        );
      });
    }
    if (id === 'lr_beban_kas_kecil') {
      kasBln.filter(k => k.jenis === 'keluar' && (k.sumber === 'kas_kecil' || String(k.keterangan || '').toLowerCase().includes('kas kecil'))).forEach(k => {
        pushRow(k.waktu, k.ref_id || k.id, k.keterangan || '-', { label: t('stOut'), kind: 'warn' }, k.nominal, '');
      });
    }
    if (id === 'lr_beban_bulanan') {
      kasBln.filter(k => k.jenis === 'keluar' && k.sumber === 'beban_bulanan').forEach(k => {
        pushRow(k.waktu, k.ref_id || k.id, k.keterangan || '-', { label: t('stOut'), kind: 'warn' }, k.nominal, '');
      });
    }
    if (id === 'lr_beban_lain') {
      const excl = ['mdr', 'pembelian', 'pelunasan_hutang', 'kas_kecil', 'beban_bulanan', 'prive', 'modal'];
      kasBln.filter(k => k.jenis === 'keluar' && !excl.includes(k.sumber)).forEach(k => {
        pushRow(k.waktu, k.ref_id || k.id, `${k.keterangan || '-'} (${fmtSumber(k.sumber)})`, { label: t('stOut'), kind: 'warn' }, k.nominal, '');
      });
    }
    if (id === 'lr_beban_komisi' && sb) {
      const { data, error } = await sb.from('komisi_karyawan')
        .select('id, waktu, user_name, tipe, ref_id, nominal_komisi, sudah_dibayar, keterangan')
        .gte('waktu', p.awalISO).lt('waktu', p.akhirISO).order('waktu', { ascending: false });
      if (error) throw error;
      (data || []).forEach(k => {
        const st = k.sudah_dibayar ? { label: t('stPaid'), kind: 'ok' } : { label: t('stUnpaid'), kind: 'warn' };
        pushRow(k.waktu, k.ref_id || k.id, `${k.user_name || '-'} — ${k.keterangan || k.tipe || ''}`, st, k.nominal_komisi, '');
      });
    }
    if (id === 'lr_beban_penyusutan' && sb) {
      const { data, error } = await sb.from('aset_tetap').select('*').eq('aktif', true);
      if (error) throw error;
      const refDate = new Date(p.thn, p.bln, 15);
      (data || []).forEach(a => {
        const beli = new Date(a.tgl_beli);
        const umur = Math.max(1, Number(a.umur_bulan || 48));
        const blnBerjalan = (refDate.getFullYear() - beli.getFullYear()) * 12 + (refDate.getMonth() - beli.getMonth()) + 1;
        const susut = (blnBerjalan >= 1 && blnBerjalan <= umur)
          ? Math.round((Number(a.harga_perolehan || 0) - Number(a.nilai_sisa || 0)) / umur)
          : 0;
        pushRow(a.tgl_beli, `AST-${a.id}`, `${a.nama} (${umur} ${t('unitMonth')}, ${t('buyLbl')} ${fmtRp(a.harga_perolehan)})`, { label: t('stActive'), kind: 'ok' }, susut, '');
      });
    }
    if ((id === 'lr_beban_rusak' || id === 'lr_beban_audit') && sb) {
      const { data, error } = await sb.from('audit_barang')
        .select('id, waktu, nama_produk, selisih, nilai_selisih, catatan')
        .gte('waktu', p.awalISO).lt('waktu', p.akhirISO).order('waktu', { ascending: false });
      if (error) throw error;
      const rgxRusak = /^\s*\[(RUSAK|EXPIRED|INTERNAL)\]/i;
      const filtered = (data || []).filter(a => {
        const isRusak = rgxRusak.test(String(a.catatan || ''));
        return id === 'lr_beban_rusak' ? isRusak : !isRusak;
      });
      filtered.forEach(a => {
        const beban = -Number(a.nilai_selisih || 0);
        pushRow(a.waktu, a.id, `${a.nama_produk || '-'} (${t('diffLbl')}: ${a.selisih}) ${a.catatan || ''}`, { label: beban > 0 ? t('stOut') : t('stIn'), kind: beban > 0 ? 'warn' : 'ok' }, beban, '');
      });
    }
    if (id === 'lr_beban_pph') {
      const BATAS_BEBAS_PPH = 500000000;
      const pphAktif = localStorage.getItem('horopos_pph_emkm') === '1';
      let omzetYtdSebelumnya = 0;
      if (typeof hitungLaporan === 'function') {
        for (let m = 0; m < p.bln; m++) {
          omzetYtdSebelumnya += Number(hitungLaporan(m, p.thn).totalPendapatan || 0);
        }
      }
      const L = typeof hitungLaporan === 'function' ? hitungLaporan(p.bln, p.thn) : { totalPendapatan: 0 };
      const omzetBulanIni = Number(L.totalPendapatan || 0);
      const omzetKenaPajak = Math.max(0, (omzetYtdSebelumnya + omzetBulanIni) - BATAS_BEBAS_PPH) - Math.max(0, omzetYtdSebelumnya - BATAS_BEBAS_PPH);
      const pph = pphAktif ? Math.round(omzetKenaPajak * 0.005) : 0;
      const descPph = t('pphDesc')
        .replace('{ytd}', fmtRp(omzetYtdSebelumnya))
        .replace('{cur}', fmtRp(omzetBulanIni))
        .replace('{tax}', fmtRp(omzetKenaPajak))
        .replace('{pph}', fmtRp(pph));
      pushRow(
        p.akhirISO,
        'PPH-0.5%',
        descPph,
        pphAktif ? { label: t('stActive'), kind: 'ok' } : { label: t('stOff'), kind: 'neutral' },
        pph,
        ''
      );
    }

    // === B. NERACA ===
    if (id === 'nr_kas_tunai') {
      (D.kas || []).filter(k => k.metode === 'tunai')
        .slice().sort((a, b) => new Date(b.waktu) - new Date(a.waktu))
        .forEach(k => {
          const signed = k.jenis === 'masuk' ? Number(k.nominal || 0) : -Number(k.nominal || 0);
          pushRow(k.waktu, k.ref_id || k.id, `${k.keterangan || '-'} (${fmtSumber(k.sumber)})`, { label: k.jenis === 'masuk' ? t('stIn') : t('stOut'), kind: k.jenis === 'masuk' ? 'ok' : 'warn' }, signed, '');
        });
    }
    if (id === 'nr_saldo_bank') {
      (D.bank || []).forEach(b => {
        const sal = typeof saldoBankSistem === 'function' ? saldoBankSistem(b) : Number(b.saldo_awal || 0);
        pushRow(b.updated_at || '', b.id, `${b.nama || b.bank || t('bankDefault')} (${b.no_rek || '-'})`, { label: t('stActive'), kind: 'ok' }, sal, '');
      });
      (D.kas || []).filter(k => k.metode !== 'tunai' && !k.bank_id).forEach(k => {
        const signed = k.jenis === 'masuk' ? Number(k.nominal || 0) : -Number(k.nominal || 0);
        pushRow(k.waktu, k.ref_id || k.id, `⚠️ ${t('noBankId')}: ${k.keterangan || '-'} (${fmtMetode(k.metode)})`, { label: t('stUnpaid'), kind: 'warn' }, signed, '');
      });
    }
    if (id === 'nr_piutang') {
      (D.servis || [])
        .filter(s => ['selesai', 'diambil'].includes(String(s.status || '').trim().toLowerCase()) && !s.paid && Number(s.sisa || 0) > 0)
        .forEach(s => {
          pushRow(s.waktu, s.id, `${descServis(s)} (DP: ${fmtRp(s.dp || 0)})`, { label: s.status || t('stUnpaid'), kind: 'warn' }, Number(s.sisa || 0), '');
        });
      (D.jual || [])
        .filter(j => String(j.status_bayar || '').trim().toLowerCase() === 'belum_lunas')
        .forEach(j => {
          const nom = Number(j.sisa || 0) > 0 ? Number(j.sisa) : Number(j.total || 0);
          const poTag = j.no_po ? `[PO: ${j.no_po}] ` : '[Nota PO] ';
          const cust = j.cust_nama || j.customer || t('walkIn');
          const met = j.metode ? ` (${fmtMetode(j.metode)})` : '';
          pushRow(j.waktu, j.id, `${poTag}${cust}${met}`, { label: t('stUnpaid'), kind: 'warn' }, nom, j.id);
        });
      (D.baterai || [])
        .filter(b => b.paid === false && Number(b.sisa ?? b.biaya ?? 0) > 0)
        .forEach(b => {
          const cust = b.customer || b.cust_nama || t('custDefault');
          const tipe = b.tipe || b.tipe_baterai || b.produk || t('batteryDefault');
          pushRow(b.tgl_ganti || b.waktu, b.id, `${cust} — ${tipe}`, { label: t('stUnpaid'), kind: 'warn' }, Number(b.sisa ?? b.biaya ?? 0), '');
        });
    }
    if (id === 'nr_persediaan' && sb) {
      const { data, error } = await sb.from('stok_batch')
        .select('id, tipe, item_id, tgl_masuk, qty_sisa, harga_beli, referensi')
        .gt('qty_sisa', 0)
        .order('tgl_masuk', { ascending: true });
      if (error) throw error;
      (data || []).forEach(b => {
        const sub = Number(b.qty_sisa || 0) * Number(b.harga_beli || 0);
        const nama = lookupItemName(b.tipe, b.item_id);
        pushRow(b.tgl_masuk, `B#${b.id}`, `${nama} — ${b.qty_sisa} × ${fmtRp(b.harga_beli)} [${b.referensi || fmtTipe(b.tipe)}]`, { label: fmtTipe(b.tipe), kind: 'ok' }, sub, '');
      });
    }
    if (id === 'nr_aset_tetap' && sb) {
      const { data, error } = await sb.from('aset_tetap').select('*').eq('aktif', true);
      if (error) throw error;
      const now = new Date();
      (data || []).forEach(a => {
        const beli = new Date(a.tgl_beli);
        const umur = Math.max(1, Number(a.umur_bulan || 48));
        const blnPakai = Math.max(0, Math.min(umur, (now.getFullYear() - beli.getFullYear()) * 12 + (now.getMonth() - beli.getMonth()) + 1));
        const susutBln = (Number(a.harga_perolehan || 0) - Number(a.nilai_sisa || 0)) / umur;
        const buku = Math.max(Number(a.nilai_sisa || 0), Math.round(Number(a.harga_perolehan || 0) - (susutBln * blnPakai)));
        pushRow(a.tgl_beli, `AST-${a.id}`, `${a.nama} (${t('buyLbl')}: ${fmtRp(a.harga_perolehan)}, ${blnPakai}/${umur} ${t('unitMonth')})`, { label: t('stActive'), kind: 'ok' }, buku, '');
      });
    }
    if (id === 'nr_hutang') {
      (D.pembelian || []).filter(x => x.status === 'hutang').forEach(x => {
        pushRow(x.waktu || x.tgl, x.no_faktur || x.id, `${t('supplierLbl')}: ${x.supplier_nama || x.supplier_id || '-'} (${t('dueLbl')}: ${x.jatuh_tempo || '-'})`, { label: t('stDebt'), kind: 'warn' }, x.total, '');
      });
    }
    if (id === 'nr_dp_servis') {
      (D.servis || []).filter(s => !['selesai', 'diambil'].includes(String(s.status || '').trim().toLowerCase()) && Number(s.dp || 0) > 0).forEach(s => {
        const tot = Number(s.biaya_pelanggan ?? s.total ?? s.biaya ?? 0);
        pushRow(s.waktu, s.id, `${descServis(s)} (${t('totalLbl')}: ${fmtRp(tot)})`, { label: s.status || t('stActive'), kind: 'warn' }, s.dp, '');
      });
    }
    if (id === 'nr_utang_komisi' && sb) {
      const { data, error } = await sb.from('komisi_karyawan')
        .select('id, waktu, user_name, tipe, ref_id, nominal_komisi, keterangan')
        .eq('sudah_dibayar', false).order('waktu', { ascending: false });
      if (error) throw error;
      (data || []).forEach(k => {
        pushRow(k.waktu, k.ref_id || k.id, `${k.user_name || '-'} — ${k.keterangan || k.tipe || ''}`, { label: t('stUnpaid'), kind: 'warn' }, k.nominal_komisi, '');
      });
    }
    if (id === 'nr_ekuitas' && sb) {
      const [resEk, resBatPrive] = await Promise.all([
        sb.from('ekuitas_transaksi').select('*').order('tanggal', { ascending: false }),
        sb.from('pemakaian_baterai_gratis').select('id, nama_baterai, qty, hpp_satuan, total_hpp, kategori, keterangan, created_at').order('created_at', { ascending: false })
      ]);
      if (resEk.error) throw resEk.error;
      let netModal = 0;
      (resEk.data || []).forEach(e => {
        const isPrive = e.jenis === 'prive';
        const signed = isPrive ? -Number(e.nominal || 0) : Number(e.nominal || 0);
        netModal += signed;
        const eqLbl = isPrive ? t('eqPrive') : (e.jenis === 'modal' ? t('eqModal') : (e.jenis || '-'));
        pushRow(e.tanggal, `EQ-${e.id}`, `${eqLbl} — ${e.keterangan || '-'} (${fmtMetode(e.metode)})`, { label: isPrive ? t('stOut') : t('stIn'), kind: isPrive ? 'warn' : 'ok' }, signed, '');
      });
      const batPriveList = (!resBatPrive.error && Array.isArray(resBatPrive.data))
        ? resBatPrive.data.filter(x => isKatBatPrive(x.kategori))
        : (D.bateraiGratis || []).filter(x => isKatBatPrive(x.kategori));
      batPriveList.forEach(x => {
        const qty = Number(x.qty || 1);
        const hppSat = Number(x.hpp_satuan || 0);
        const tot = Number(x.total_hpp ?? (qty * hppSat));
        if (tot === 0) return;
        netModal -= tot;
        pushRow(
          x.created_at,
          `BAT-${String(x.id || '-').slice(0, 8)}`,
          `${t('eqPrive')} (${t('batteryDefault')}: ${x.nama_baterai || '-'} × ${qty}) — ${x.keterangan || '-'}`,
          { label: x.kategori || t('eqPrive'), kind: 'warn' },
          -tot,
          ''
        );
      });
      const elEk = document.getElementById('nr_ekuitas');
      const totalEkuitas = elEk ? parseRpText(getDirectText(elEk)) : 0;
      const saldoLaba = totalEkuitas - netModal;
      if (saldoLaba !== 0) {
        pushRow(new Date().toISOString(), 'SALDO-LABA', t('saldoLabaDesc'), { label: t('stActive'), kind: 'ok' }, saldoLaba, '');
      }
    }

    // === C. ARUS KAS (KHUSUS ID ak_* DI #konten_arus_kas) ===
    if (id.startsWith('ak_') && !id.startsWith('ak_tab_') && !id.startsWith('ak_konten_')) {
      const key = (id + ' ' + (rowLabel || '')).toLowerCase();
      const sumberOps = ['jual', 'servis', 'baterai'];
      const sumberRestock = ['pembelian', 'pelunasan_hutang'];
      let filtered = [];

      if (key.includes('masuk') && (key.includes('ops') || key.includes('jual') || key.includes('servis'))) {
        filtered = kasBln.filter(k => k.jenis === 'masuk' && sumberOps.includes(k.sumber));
      } else if (key.includes('masuk') && key.includes('lain')) {
        filtered = kasBln.filter(k => k.jenis === 'masuk' && !sumberOps.includes(k.sumber));
      } else if (key.includes('masuk')) {
        filtered = kasBln.filter(k => k.jenis === 'masuk');
      } else if (key.includes('mdr') || key.includes('bank')) {
        filtered = kasBln.filter(k => k.jenis === 'keluar' && k.sumber === 'mdr');
      } else if (key.includes('kecil') || key.includes('petty') || key.includes('_kk')) {
        filtered = kasBln.filter(k => k.jenis === 'keluar' && (k.sumber === 'kas_kecil' || String(k.keterangan || '').toLowerCase().includes('kas kecil')));
      } else if (key.includes('bulanan') || key.includes('tetap')) {
        filtered = kasBln.filter(k => k.jenis === 'keluar' && k.sumber === 'beban_bulanan');
      } else if (key.includes('restock') || key.includes('beli') || key.includes('sup')) {
        filtered = kasBln.filter(k => k.jenis === 'keluar' && sumberRestock.includes(k.sumber));
      } else if (key.includes('keluar') && (key.includes('ops') || key.includes('beban') || key.includes('lain'))) {
        filtered = kasBln.filter(k => k.jenis === 'keluar' && k.sumber !== 'mdr' && !sumberRestock.includes(k.sumber));
      } else if (key.includes('keluar')) {
        filtered = kasBln.filter(k => k.jenis === 'keluar');
      } else if (key.includes('bersih') || key.includes('net')) {
        filtered = kasBln;
      }

      const isNetMode = !key.includes('masuk') && !key.includes('keluar') && !key.includes('mdr') && !key.includes('kecil') && !key.includes('restock') && !key.includes('bulanan');
      filtered.slice().sort((a, b) => new Date(b.waktu) - new Date(a.waktu)).forEach(k => {
        const isIn = k.jenis === 'masuk';
        const val = isNetMode ? (isIn ? Number(k.nominal || 0) : -Number(k.nominal || 0)) : Number(k.nominal || 0);
        const notaLink = k.sumber === 'jual' && String(k.ref_id || '').startsWith('TRX') ? k.ref_id : '';
        pushRow(
          k.waktu,
          k.ref_id || k.id,
          `${k.keterangan || '-'} [${fmtMetode(k.metode)} / ${fmtSumber(k.sumber)}]`,
          { label: isIn ? t('stIn') : t('stOut'), kind: isIn ? 'ok' : 'warn' },
          val,
          notaLink
        );
      });
    }

    return { rows, isCumulative, hasGhost };
  }

  // --- 5. UI MODAL DRILL-DOWN ---
  function ensureStyle() {
    if (document.getElementById('styleLaporanTracker')) return;
    const st = document.createElement('style');
    st.id = 'styleLaporanTracker';
    st.textContent = `
      .lt-clickable {
        cursor: pointer !important;
        text-decoration: underline dotted #2563eb;
        text-underline-offset: 3px;
        transition: background 0.15s ease;
        user-select: none;
        -webkit-user-select: none;
        -webkit-tap-highlight-color: rgba(37, 99, 235, 0.18);
      }
      .lt-clickable:hover { background: #eff6ff !important; color: #1d4ed8 !important; }
      #ltOverlay {
        position: fixed; inset: 0; z-index: 9985;
        background: rgba(15, 23, 42, 0.6);
        display: none; align-items: center; justify-content: center; padding: 12px;
      }
      #ltBox {
        background: #fff; color: #0f172a; border-radius: 14px;
        width: 100%; max-width: 780px; max-height: 90vh;
        display: flex; flex-direction: column; overflow: hidden;
        box-shadow: 0 18px 45px rgba(0, 0, 0, 0.35);
        font-family: system-ui, -apple-system, sans-serif;
      }
      .lt-head {
        background: #0f172a; color: #fff; padding: 12px 16px;
        display: flex; justify-content: space-between; align-items: center; gap: 8px;
      }
      .lt-head h4 { margin: 0 !important; padding: 0 !important; border: none !important; color: #fff !important; font-size: 14.5px !important; }
      .lt-sub { font-size: 11.5px; color: #cbd5e1; margin-top: 2px; }
      .lt-summary {
        display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;
        padding: 10px 14px; background: #f8fafc; border-bottom: 1px solid #e2e8f0;
      }
      .lt-stat { background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 7px 10px; }
      .lt-stat-lbl { font-size: 11px; color: #64748b; font-weight: 600; }
      .lt-stat-val { font-size: 13.5px; font-weight: 800; color: #0f172a; margin-top: 2px; }
      .lt-toolbar {
        display: flex; gap: 8px; padding: 10px 14px; border-bottom: 1px solid #e2e8f0; flex-wrap: wrap;
      }
      .lt-search {
        flex: 1; min-width: 180px; padding: 7px 10px; border: 1px solid #cbd5e1;
        border-radius: 8px; font-size: 12.5px; outline: none;
      }
      .lt-btn {
        border: none !important; border-radius: 8px !important; padding: 7px 12px !important;
        font-size: 12px !important; font-weight: 700 !important; cursor: pointer;
        width: auto !important; height: auto !important; margin: 0 !important;
        display: inline-flex !important; align-items: center !important; gap: 5px;
      }
      .lt-btn-csv { background: #15803d !important; color: #fff !important; }
      .lt-btn-close { background: #334155 !important; color: #fff !important; }
      .lt-body { overflow-y: auto; flex: 1; padding: 10px 14px; }
      .lt-table { width: 100%; border-collapse: collapse; font-size: 12px; }
      .lt-table th {
        text-align: left; padding: 7px 8px; background: #f1f5f9; color: #334155;
        border-bottom: 1px solid #cbd5e1; position: sticky; top: 0; font-weight: 700;
      }
      .lt-table td { padding: 7px 8px; border-bottom: 1px solid #f1f5f9; vertical-align: top; }
      .lt-amt { text-align: right; font-weight: 700; white-space: nowrap; }
      .lt-badge { display: inline-block; padding: 2px 7px; border-radius: 999px; font-size: 10.5px; font-weight: 700; white-space: nowrap; }
      .lt-b-ok { background: #dcfce7; color: #166534; }
      .lt-b-warn { background: #fef3c7; color: #92400e; }
      .lt-b-ghost { background: #fee2e2; color: #991b1b; }
      .lt-b-neutral { background: #e2e8f0; color: #334155; }
      .lt-ghost-banner {
        background: #fef2f2; border: 1px solid #fecaca; border-left: 4px solid #dc2626;
        color: #991b1b; padding: 8px 12px; margin: 10px 14px 0; border-radius: 8px;
        font-size: 12px; font-weight: 700;
      }
      .lt-nota-link {
        display: inline-block; margin-top: 3px; font-size: 10.5px; font-weight: 700;
        color: #2563eb; text-decoration: none; background: #eff6ff; padding: 2px 6px; border-radius: 5px;
      }
      .lt-hint-bar {
        background: #eff6ff; border: 1px solid #bfdbfe; color: #1e3a8a;
        border-radius: 8px; padding: 7px 10px; font-size: 12px; font-weight: 600; margin: 8px 0;
      }
      @media (max-width: 560px) {
        .lt-summary { grid-template-columns: 1fr; }
        .lt-table th:nth-child(1), .lt-table td:nth-child(1) { font-size: 11px; }
      }
    `;
    document.head.appendChild(st);
  }

  function ensureModal() {
    ensureStyle();
    let ov = document.getElementById('ltOverlay');
    if (ov) return ov;
    ov = document.createElement('div');
    ov.id = 'ltOverlay';
    ov.addEventListener('click', e => { if (e.target === ov) ov.style.display = 'none'; });
    ov.innerHTML = `<div id="ltBox"></div>`;
    document.body.appendChild(ov);
    return ov;
  }

  function exportRowsCsv(title, rows) {
    if (!isOwnerSafe()) return;
    const header = [t('colDate'), t('colRef'), t('colDesc'), t('colStatus'), t('colAmount')];
    const lines = [header.map(safeCsvCell).join(',')];
    rows.forEach(r => {
      lines.push([fmtDate(r.waktu), r.ref, r.desc, r.status, r.amount].map(safeCsvCell).join(','));
    });
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `horopos-track-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function openTracker(id, el) {
    if (!isOwnerSafe()) return;
    const ov = ensureModal();
    const box = document.getElementById('ltBox');
    const p = getPeriode();

    let rowLabel = '';
    const tr = el.closest('tr');
    if (tr && tr.firstElementChild && tr.firstElementChild !== el) {
      rowLabel = tr.firstElementChild.textContent.trim();
    }
    const title = getTitleForId(id, rowLabel);
    const reportVal = parseRpText(getDirectText(el));

    ov.style.display = 'flex';
    box.innerHTML = `
      <div class="lt-head">
        <div><h4>🔍 ${escHtml(title)}</h4><div class="lt-sub">${escHtml(p.label)}</div></div>
        <button type="button" class="lt-btn lt-btn-close" id="ltBtnCloseTop">${escHtml(t('btnClose'))}</button>
      </div>
      <div style="padding:28px;text-align:center;color:#475569;font-size:13px;">⏳ ${escHtml(t('loading'))}</div>
    `;
    document.getElementById('ltBtnCloseTop').addEventListener('click', () => { ov.style.display = 'none'; });

    try {
      const { rows, isCumulative, hasGhost } = await fetchRowsForId(id, p, rowLabel);
      const totalDetail = rows.reduce((s, r) => s + Number(r.amount || 0), 0);
      const diff = reportVal - totalDetail;
      const isMatch = Math.abs(diff) <= 1;

      const statusBadge = isMatch
        ? `<span class="lt-badge lt-b-ok">${escHtml(t('statusMatch'))}</span>`
        : `<span class="lt-badge lt-b-warn">${escHtml(t('statusDiff'))}: ${escHtml(fmtRp(diff))}</span>`;

      box.innerHTML = `
        <div class="lt-head">
          <div>
            <h4>🔍 ${escHtml(title)}</h4>
            <div class="lt-sub">${escHtml(isCumulative ? t('periodAll') : p.label)}</div>
          </div>
          <button type="button" class="lt-btn lt-btn-close" id="ltBtnClose">${escHtml(t('btnClose'))}</button>
        </div>
        ${hasGhost ? `<div class="lt-ghost-banner">${escHtml(t('ghostWarn'))}</div>` : ''}
        <div class="lt-summary">
          <div class="lt-stat">
            <div class="lt-stat-lbl">${escHtml(t('lblReportVal'))}</div>
            <div class="lt-stat-val">${escHtml(fmtRp(reportVal))}</div>
          </div>
          <div class="lt-stat">
            <div class="lt-stat-lbl">${escHtml(t('lblDetailSum'))}</div>
            <div class="lt-stat-val">${escHtml(fmtRp(totalDetail))}</div>
          </div>
          <div class="lt-stat">
            <div class="lt-stat-lbl">${escHtml(t('lblCount'))}: ${rows.length}</div>
            <div class="lt-stat-val" style="margin-top:4px;">${statusBadge}</div>
          </div>
        </div>
        <div class="lt-toolbar">
          <input type="text" id="ltSearchInput" class="lt-search" placeholder="${escHtml(t('searchPh'))}">
          <button type="button" class="lt-btn lt-btn-csv" id="ltBtnCsv">${escHtml(t('btnCsv'))}</button>
        </div>
        <div class="lt-body" id="ltTableWrap"></div>
      `;

      const renderTable = (filterText) => {
        const q = String(filterText || '').trim().toLowerCase();
        const list = q
          ? rows.filter(r =>
              String(r.ref).toLowerCase().includes(q) ||
              String(r.desc).toLowerCase().includes(q) ||
              String(r.status).toLowerCase().includes(q) ||
              fmtDate(r.waktu).toLowerCase().includes(q)
            )
          : rows;

        const wrap = document.getElementById('ltTableWrap');
        if (!list.length) {
          wrap.innerHTML = `<div style="text-align:center;padding:24px;color:#64748b;font-size:13px;">${escHtml(t('noData'))}</div>`;
          return;
        }
        const badgeCls = k => k === 'ok' ? 'lt-b-ok' : k === 'warn' ? 'lt-b-warn' : k === 'ghost' ? 'lt-b-ghost' : 'lt-b-neutral';
        wrap.innerHTML = `
          <table class="lt-table">
            <thead>
              <tr>
                <th>${escHtml(t('colDate'))}</th>
                <th>${escHtml(t('colRef'))}</th>
                <th>${escHtml(t('colDesc'))}</th>
                <th>${escHtml(t('colStatus'))}</th>
                <th style="text-align:right;">${escHtml(t('colAmount'))}</th>
              </tr>
            </thead>
            <tbody>
              ${list.map(r => `
                <tr>
                  <td style="white-space:nowrap;color:#475569;">${escHtml(fmtDate(r.waktu))}</td>
                  <td style="font-family:monospace;font-size:11px;">
                    ${escHtml(r.ref)}
                    ${r.notaId ? `<div><a class="lt-nota-link" href="nota/?id=${encodeURIComponent(r.notaId)}" target="_blank" rel="noopener noreferrer">${escHtml(t('btnNota'))}</a></div>` : ''}
                  </td>
                  <td>${escHtml(r.desc)}</td>
                  <td><span class="lt-badge ${badgeCls(r.statusKind)}">${escHtml(r.status)}</span></td>
                  <td class="lt-amt">${escHtml(fmtRp(r.amount))}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        `;
      };

      renderTable('');
      document.getElementById('ltBtnClose').addEventListener('click', () => { ov.style.display = 'none'; });
      document.getElementById('ltSearchInput').addEventListener('input', e => renderTable(e.target.value));
      document.getElementById('ltBtnCsv').addEventListener('click', () => exportRowsCsv(id, rows));
    } catch (err) {
      box.innerHTML = `
        <div class="lt-head">
          <h4>⚠️ ${escHtml(title)}</h4>
          <button type="button" class="lt-btn lt-btn-close" id="ltBtnCloseErr">${escHtml(t('btnClose'))}</button>
        </div>
        <div style="padding:20px;color:#b91c1c;font-size:13px;">${escHtml(t('errLoad') + (err.message || err))}</div>
      `;
      document.getElementById('ltBtnCloseErr').addEventListener('click', () => { ov.style.display = 'none'; });
    }
  }

  // --- 6. PASANG KLIK OTOMATIS KE SEMUA BARIS LAPORAN (KHUSUS PEMILIK) ---
  const TRACKABLE_IDS = [
    'lr_pen_jual', 'lr_pen_servis', 'lr_pen_baterai', 'lr_pen_lain', 'lr_total_pendapatan',
    'lr_hpp_produk', 'lr_hpp_part', 'lr_hpp_baterai', 'lr_total_hpp',
    'lr_beban_mdr', 'lr_beban_baterai_gratis', 'lr_beban_kas_kecil', 'lr_beban_bulanan',
    'lr_beban_lain', 'lr_beban_komisi', 'lr_beban_penyusutan', 'lr_beban_rusak', 'lr_beban_audit', 'lr_beban_pph',
    'nr_kas_tunai', 'nr_saldo_bank', 'nr_piutang', 'nr_persediaan', 'nr_aset_tetap',
    'nr_hutang', 'nr_dp_servis', 'nr_utang_komisi', 'nr_ekuitas'
  ];

  function bindClickableRows() {
    if (!isOwnerSafe()) return;
    ensureStyle();

    const infoEl = document.getElementById('keuPeriodeInfo');
    if (infoEl && infoEl.parentElement) {
      let hint = document.getElementById('ltHintBar');
      if (!hint) {
        hint = document.createElement('div');
        hint.id = 'ltHintBar';
        hint.className = 'lt-hint-bar';
        infoEl.parentElement.insertBefore(hint, infoEl.nextSibling);
      }
      const txt = t('hint');
      if (hint.textContent !== txt) hint.textContent = txt;
    }

    const akIds = Array.from(document.querySelectorAll('#konten_arus_kas [id^="ak_"]')).map(el => el.id);
    const allIds = [...new Set([...TRACKABLE_IDS, ...akIds])];

    allIds.forEach(id => {
      const el = document.getElementById(id);
      if (!el || (el.closest && el.closest('#akuntansi'))) return;
      if (!el.classList.contains('lt-clickable')) {
        el.classList.add('lt-clickable');
        el.dataset.ltId = id;
      }
      const ttl = t('clickTrace');
      if (el.title !== ttl) el.title = ttl;
    });

    document.querySelectorAll('#keuangan tr').forEach(tr => {
      if (!/baterai\s*gratis|free\s*battery|免费电池/i.test(tr.textContent || '')) return;
      const valCell = tr.querySelector('[id^="lr_"]') || tr.lastElementChild;
      if (valCell) {
        if (!valCell.classList.contains('lt-clickable')) {
          valCell.classList.add('lt-clickable');
          valCell.dataset.ltId = valCell.id || 'lr_beban_baterai_gratis';
        }
        const ttl = t('clickTrace');
        if (valCell.title !== ttl) valCell.title = ttl;
      }
    });
  }

  document.addEventListener('click', (e) => {
    if (!isOwnerSafe()) return;
    if (e.target && e.target.closest && e.target.closest('#akuntansi')) return;
    let target = e.target && e.target.closest ? e.target.closest('.lt-clickable') : null;
    if (!target && e.target && e.target.closest) {
      const tr = e.target.closest('#keuangan tr');
      if (tr) target = tr.querySelector('.lt-clickable');
    }
    if (!target || (target.closest && !target.closest('#keuangan'))) return;
    const id = target.id || target.dataset.ltId;
    if (id) openTracker(id, target);
  });

  setInterval(bindClickableRows, 400);
  window._horoposLaporanTrackerLoaded = true;
})();
