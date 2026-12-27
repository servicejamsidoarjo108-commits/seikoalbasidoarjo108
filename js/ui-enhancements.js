// === HOROPOS UI ENHANCEMENTS (TERJEMAHAN POS DINAMIS + FILTER PHYSICAL STOCK COUNT) ===
(function () {
  if (window._horoposUiEnhancementsLoaded) return;
  window._horoposUiEnhancementsLoaded = true;

  if (!document.getElementById('cssFilterStokFisik')) {
    const st = document.createElement('style');
    st.id = 'cssFilterStokFisik';
    st.textContent = `
      .psc-cat-hidden { display: none !important; }
      .psc-filter-bar { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0 10px; }
      .psc-filter-btn {
        padding: 6px 12px; border-radius: 999px; border: 1.5px solid #cbd5e1;
        background: #f8fafc; color: #0f1f3d; font-size: 12px; font-weight: 700;
        cursor: pointer; transition: 0.15s; min-height: auto; width: auto;
      }
      .psc-filter-btn.active {
        background: #0f1f3d; color: #fbbf24; border-color: #0f1f3d;
      }
    `;
    document.head.appendChild(st);
  }

  let kategoriAktif = 'all';

  function getLangAktif() {
    return (localStorage.getItem('ta_lang') || 'id').toLowerCase();
  }

  function getLabelKategori() {
    const lang = getLangAktif();
    if (lang.startsWith('zh')) return { all: '全部', watch: '手表', part: '配件', battery: '电池' };
    if (lang.startsWith('en')) return { all: 'All', watch: 'Watch', part: 'Spare Part', battery: 'Battery' };
    return { all: 'Semua', watch: 'Jam', part: 'Spare Part', battery: 'Baterai' };
  }

  function cariContainerModal(searchInput) {
    let el = searchInput.parentElement;
    while (el && el !== document.body) {
      if (
        el.dataset.pscModalRoot === '1' ||
        el.querySelector('input[type="number"], input[placeholder="-"]')
      ) {
        el.dataset.pscModalRoot = '1';
        return el;
      }
      el = el.parentElement;
    }
    return searchInput.parentElement;
  }

  function deteksiKategoriBaris(row) {
    const badges = row.querySelectorAll('span, div, b, small');
    for (const el of badges) {
      if (el.children.length > 0) continue;
      const t = (el.textContent || '').trim().toLowerCase();
      if (/^(watch|watches|jam|produk|product|手表)$/.test(t)) return 'watch';
if (/^(part|parts|spare\s*part|spare\s*parts|sparepart|配件)$/.test(t)) return 'part';
if (/^(bat|batt|baterai|battery|batteries|电池)$/.test(t)) return 'battery';
    }
    return 'other';
  }

  function terapkanFilterStokFisik(modal) {
    if (!modal) return;
    const inputs = modal.querySelectorAll('input[type="number"], input[placeholder="-"]');
    inputs.forEach(inp => {
      let row = inp.parentElement;
      while (row && row !== modal && !row.querySelector('span, b')) {
        row = row.parentElement;
      }
      if (!row || row === modal) return;

      if (kategoriAktif === 'all') {
        row.classList.remove('psc-cat-hidden');
      } else {
        row.classList.toggle('psc-cat-hidden', deteksiKategoriBaris(row) !== kategoriAktif);
      }
    });
  }

  function pasangFilterStokFisik() {
    const searchInput = Array.from(document.querySelectorAll('input')).find(el => {
    if (el.id === 'cariMasterHarga') return false;
    const ph = (el.placeholder || '').toLowerCase();
    return /search item name|cari nama barang|搜索商品名称/.test(ph) && el.offsetParent !== null;
    });

    if (!searchInput) return;

    const modal = cariContainerModal(searchInput);
    if (!modal) return;

    const lbl = getLabelKategori();
    let bar = document.getElementById('filterBarStokFisik');

    if (!bar) {
      kategoriAktif = 'all';
      bar = document.createElement('div');
      bar.id = 'filterBarStokFisik';
      bar.className = 'psc-filter-bar';

      ['all', 'watch', 'part', 'battery'].forEach(key => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'psc-filter-btn' + (key === 'all' ? ' active' : '');
        btn.dataset.kat = key;
        btn.textContent = lbl[key];
        btn.addEventListener('click', () => {
          kategoriAktif = key;
          bar.querySelectorAll('.psc-filter-btn').forEach(b => {
            b.classList.toggle('active', b.dataset.kat === key);
          });
          terapkanFilterStokFisik(modal);
        });
        bar.appendChild(btn);
      });

      searchInput.insertAdjacentElement('afterend', bar);

      if (!modal.dataset.pscObsBound) {
        modal.dataset.pscObsBound = '1';
        const obs = new MutationObserver(() => terapkanFilterStokFisik(modal));
        obs.observe(modal, { childList: true, subtree: true });
      }
    } else {
      bar.querySelectorAll('.psc-filter-btn').forEach(b => {
        const k = b.dataset.kat;
        if (lbl[k] && b.textContent !== lbl[k]) b.textContent = lbl[k];
      });
    }
  }

  function terjemahkanPosDinamis() {
    const lang = getLangAktif();
    if (lang === 'id') return;

    const btnCartTxt = lang.startsWith('zh') ? '+ 加入购物车' : '+ Add to Cart';
    const stokTxt = lang.startsWith('zh') ? '库存' : 'Stock';

    document.querySelectorAll('button').forEach(btn => {
      const t = (btn.textContent || '').trim();
      if (/^\+\s*Tambah ke Keranjang$/i.test(t)) {
        btn.textContent = btnCartTxt;
      } else if (/^(\d+)rb$/i.test(t)) {
        btn.textContent = lang.startsWith('zh')
          ? t.replace(/^(\d+)rb$/i, (_, n) => (Number(n) / 10) + '万')
          : t.replace(/rb$/i, 'k');
      }
    });

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
    let node;
    while ((node = walker.nextNode())) {
      if (node.parentElement && ['SCRIPT', 'STYLE'].includes(node.parentElement.tagName)) continue;
      if (/\bStok\s+\d+/i.test(node.nodeValue)) {
        node.nodeValue = node.nodeValue.replace(/\bStok(\s+\d+)/gi, stokTxt + '$1');
      }
    }
  }
  function sembunyikanModalNonPemilik() {
    if (typeof isPemilik !== 'function') return;
    const owner = isPemilik();

    // Jika Pemilik login, pastikan elemen yang pernah disembunyikan tampil kembali
    if (owner) {
      document.querySelectorAll('[data-hidden-non-owner="1"]').forEach(el => {
        el.style.display = '';
        delete el.dataset.hiddenNonOwner;
      });
      return;
    }

    // Jika Admin / Kasir, sembunyikan semua input Cost Price / Harga Beli
    document.querySelectorAll('label').forEach(lbl => {
      const txt = (lbl.textContent || '').trim();
      if (!/^(cost\s*price|harga\s*beli|harga\s*modal|进货价|成本价)\b/i.test(txt)) return;

      const parent = lbl.parentElement;
      const inputsDiParent = parent ? parent.querySelectorAll('input, select, textarea') : [];

      if (parent && inputsDiParent.length === 1) {
        parent.style.display = 'none';
        parent.dataset.hiddenNonOwner = '1';
      } else {
        lbl.style.display = 'none';
        lbl.dataset.hiddenNonOwner = '1';
        const next = lbl.nextElementSibling;
        if (next && next.tagName === 'INPUT') {
          next.style.display = 'none';
          next.dataset.hiddenNonOwner = '1';
        }
      }
    });
  }
  function sembunyikanModalNonPemilik() {
    if (typeof isPemilik !== 'function') return;
    const owner = isPemilik();

    // Jika Pemilik login, pastikan elemen yang pernah disembunyikan tampil kembali
    if (owner) {
      document.querySelectorAll('[data-hidden-non-owner="1"]').forEach(el => {
        el.style.display = '';
        delete el.dataset.hiddenNonOwner;
      });
      return;
    }

    // Jika Admin / Kasir, sembunyikan semua input Cost Price / Harga Beli
    document.querySelectorAll('label').forEach(lbl => {
      const txt = (lbl.textContent || '').trim();
      if (!/^(cost\s*price|harga\s*beli|harga\s*modal|进货价|成本价)\b/i.test(txt)) return;

      const parent = lbl.parentElement;
      const inputsDiParent = parent ? parent.querySelectorAll('input, select, textarea') : [];

      if (parent && inputsDiParent.length === 1) {
        parent.style.display = 'none';
        parent.dataset.hiddenNonOwner = '1';
      } else {
        lbl.style.display = 'none';
        lbl.dataset.hiddenNonOwner = '1';
        const next = lbl.nextElementSibling;
        if (next && next.tagName === 'INPUT') {
          next.style.display = 'none';
          next.dataset.hiddenNonOwner = '1';
        }
      }
    });
  }

    setInterval(() => {
    pasangFilterStokFisik();
    terjemahkanPosDinamis();
    sembunyikanModalNonPemilik();
  }, 500);
})();

// === TRIGGER HARGA KHUSUS BATERAI VIA AWALAN '#' DI bProduk ===
(function () {
  if (window._batHargaKhususV2) return;
  window._batHargaKhususV2 = true;

  if (typeof window.normText !== 'function') {
    window.normText = function (s) {
      return String(s || '').toLowerCase().trim().replace(/\s+/g, ' ');
    };
  }

  const mapHargaKhusus = {};
  let sedangTarik = false;
  let sudahTarik = false;

  async function tarikHargaKhusus(paksa = false) {
    if (sedangTarik || (sudahTarik && !paksa)) return;
    if (typeof supabaseClient === 'undefined' || !supabaseClient) return;
    sedangTarik = true;
    try {
      const { data, error } = await supabaseClient
        .from('stok_baterai')
        .select('id, harga_khusus')
        .not('harga_khusus', 'is', null);
      if (!error && Array.isArray(data) && data.length > 0) {
        data.forEach(r => {
          const nil = Number(r.harga_khusus || 0);
          if (nil > 0) mapHargaKhusus[r.id] = nil;
        });
        sudahTarik = true;
        updateInfoTriggerKhusus();
      }
    } catch (_) {
    } finally {
      sedangTarik = false;
    }
  }

  function cariSbTerpilih() {
    const id = document.getElementById('bTipeSel')?.value;
    const list = (typeof db !== 'undefined' && Array.isArray(db.stokBaterai)) ? db.stokBaterai : [];
    return list.find(x => x.id === id) || null;
  }

  function getHargaKhusus(sb) {
    if (!sb) return 0;
    if ('harga_khusus' in sb) return Number(sb.harga_khusus || 0);
    return Number(mapHargaKhusus[sb.id] || 0);
  }

  function updateInfoTriggerKhusus() {
    const inp = document.getElementById('bProduk');
    if (!inp) return;

    let badge = document.getElementById('infoTriggerHargaKhusus');
    if (!badge) {
      badge = document.createElement('div');
      badge.id = 'infoTriggerHargaKhusus';
      badge.style.cssText = 'font-size:11.5px;font-weight:700;color:#b45309;margin-top:4px;display:none;';
      inp.insertAdjacentElement('afterend', badge);
    }

    const raw = (inp.value || '').trim();
    const sb = cariSbTerpilih();
    const hk = getHargaKhusus(sb);

    if (raw.startsWith('#') && !sudahTarik) tarikHargaKhusus();

    if (raw.startsWith('#') && hk > 0) {
      const lang = (localStorage.getItem('ta_lang') || 'id').toLowerCase();
      const nominal = 'Rp ' + hk.toLocaleString('id-ID');
      if (lang.startsWith('zh')) {
        badge.textContent = `⚡ 特价已启用：${nominal}（小票自动隐藏 #）`;
      } else if (lang.startsWith('en')) {
        badge.textContent = `⚡ Special Price active: ${nominal} (# auto-removed on receipt)`;
      } else {
        badge.textContent = `⚡ Harga Khusus aktif: ${nominal} (di nota tetap bersih tanpa #)`;
      }
      badge.style.display = 'block';
    } else {
      badge.style.display = 'none';
    }
  }

  document.addEventListener('input', e => {
    if (e.target && e.target.id === 'bProduk') updateInfoTriggerKhusus();
  });
  document.addEventListener('change', e => {
    if (e.target && (e.target.id === 'bTipeSel' || e.target.id === 'bProduk')) {
      if (!sudahTarik) tarikHargaKhusus();
      updateInfoTriggerKhusus();
    }
  });

  // Hook addBateraiCart agar harga di keranjang langsung pakai harga_khusus saat ada '#'
  function pasangHookAddBaterai() {
    if (typeof window.addBateraiCart !== 'function' || window._addBatKhususV2Hooked) return;
    window._addBatKhususV2Hooked = true;
    const _origAdd = window.addBateraiCart;

        window.addBateraiCart = function () {
      const inp = document.getElementById('bProduk');
      const raw = (inp?.value || '').trim();
      const sb = cariSbTerpilih();
      const hk = getHargaKhusus(sb);

      if (raw.startsWith('#')) {
        // Bersihkan '#' (dan '(...)' jika ada) sebelum masuk keranjang & nota
        const bersih = raw.replace(/^\s*#\s*(\([^)]*\)\s*)?/, '').trim() || '-';
        if (inp) inp.value = bersih;

        if (sb && hk > 0) {
          const origHargaJual = sb.harga_jual;
          const punyaCamel = 'hargaJual' in sb;
          const origCamel = sb.hargaJual;

          sb.harga_jual = hk;
          if (punyaCamel) sb.hargaJual = hk;
          try {
            return _origAdd.apply(this, arguments);
          } finally {
            sb.harga_jual = origHargaJual;
            if (punyaCamel) sb.hargaJual = origCamel;
            setTimeout(updateInfoTriggerKhusus, 50);
          }
        }
      }
      return _origAdd.apply(this, arguments);
    };
  }

  pasangHookAddBaterai();
  setInterval(() => {
    pasangHookAddBaterai();
    if (!sudahTarik && typeof db !== 'undefined' && Array.isArray(db.stokBaterai) && db.stokBaterai.length > 0) {
      tarikHargaKhusus();
    }
  }, 1500);
})();

// === AUDIT SISTEM V3 (3 BAHASA + CEK MODUL JS, TABEL FIFO/EMKM, & KEAMANAN SERVER) ===
window.auditSistem = async function () {
  const rawLang = (localStorage.getItem('ta_lang') || 'id').toLowerCase();
  const lang = rawLang.startsWith('zh') ? 'zh' : (rawLang.startsWith('en') ? 'en' : 'id');

  const T = {
    id: {
      judul: '=== AUDIT SISTEM HOROPOS ===',
      modul: 'Modul JS hilang',
      fungsi: 'Fungsi inti hilang',
      html: 'Elemen HTML hilang',
      tabel: 'Tabel Supabase error',
      keamanan: 'Keamanan Token (Server)',
      aman: '🔒 Aman (Supabase Secrets)',
      bocor: '⚠️ Sisa token di browser',
      ok: '✅ Semua sistem & keamanan berjalan normal!',
      detail: 'Buka Console (F12) untuk detail.',
      gagal: 'Gagal akses'
    },
    en: {
      judul: '=== HOROPOS SYSTEM AUDIT ===',
      modul: 'Missing JS modules',
      fungsi: 'Missing core functions',
      html: 'Missing HTML elements',
      tabel: 'Supabase table errors',
      keamanan: 'Token Security (Server)',
      aman: '🔒 Secure (Supabase Secrets)',
      bocor: '⚠️ Token left in browser',
      ok: '✅ All systems & security are healthy!',
      detail: 'Open Console (F12) for details.',
      gagal: 'Access failed'
    },
    zh: {
      judul: '=== HOROPOS 系统自检 ===',
      modul: '缺失的 JS 模块',
      fungsi: '缺失的核心函数',
      html: '缺失的 HTML 元素',
      tabel: 'Supabase 数据表错误',
      keamanan: '令牌安全 (服务器)',
      aman: '🔒 安全 (Supabase Secrets)',
      bocor: '⚠️ 浏览器仍有残留令牌',
      ok: '✅ 所有系统与安全状态正常！',
      detail: '请打开控制台 (F12) 查看详情。',
      gagal: '访问失败'
    }
  }[lang];

  const laporan = { modulHilang: [], fungsiHilang: [], htmlHilang: [], tabelError: [], keamananToken: 'AMAN' };

  // 1. Cek Modul JS Eksternal
  const modulCek = [
    ['kamus-bahasa.js', typeof I18N_DICT !== 'undefined' && typeof terjemahkanTeks === 'function'],
    ['ui-enhancements.js', !!window._horoposUiEnhancementsLoaded],
    ['booking-online.js', !!window._horoposBookingOnlineLoaded],
    ['foto-servis.js', !!window._horoposFotoServisLoaded],
    ['master-fifo-ai.js', !!window._horoposMasterFifoAiLoaded],
    ['stok-kartu-rusak.js', !!window._horoposStokKartuRusakLoaded]
  ];
  modulCek.forEach(([nama, aktif]) => { if (!aktif) laporan.modulHilang.push(nama); });

  // 2. Cek Fungsi Inti
  const fungsiWajib = [
    'login', 'logout', 'bukaMenu', 'render', 'prosesBayar',
    'simpanSemuaServis', 'simpanBaterai', 'simpanProduk',
    'hitungLaporanKeuangan', 'terapkanBahasa', 'simpanAuditGlobal',
    'openWA', 'kirimTelegram'
  ];
  fungsiWajib.forEach(fn => { if (typeof window[fn] !== 'function') laporan.fungsiHilang.push(fn); });

  // 3. Cek Elemen HTML Inti
  const htmlWajib = [
    'msg', 'selProduk', 'cartList', 'sNama', 'bTipeSel', 'listStokBaterai',
    'listBaterai', 'bCari', 'sbTipe', 'sbStok', 'pNama', 'pMerek', 'pHBeli',
    'pHJual', 'pStok', 'listProduk', 'spNama', 'listSparePart', 'supNama',
    'listSupplier', 'listHutang', 'kasTunai', 'kasNonTunai', 'kasTotal',
    'listKas', 'listBank', 'kasNominal', 'kasKet', 'listPelanggan',
    'cariPelanggan', 'lapOmzet', 'lapServis', 'lapBat', 'lapLabaKotor',
    'lr_laba_bersih', 'lr_total_pendapatan', 'nr_total_aset', 'ak_arus_bersih',
    'tkNama', 'tkTelp', 'setMdrCcBca', 'setMdrDcBca', 'listAuditLog',
    'listAuditGlobal', 'listLaporanAuditRingkas', 'auditCatatanMassal'
  ];
  htmlWajib.forEach(id => { if (!document.getElementById(id)) laporan.htmlHilang.push(id); });

  // 4. Cek Tabel Supabase (Umum + Khusus Pemilik)
  const tabelWajib = [
    'settings', 'produk', 'sparepart', 'stok_baterai', 'jual', 'jual_items',
    'servis', 'servis_parts', 'servis_baterai', 'baterai', 'kas', 'pelanggan',
    'bank', 'supplier', 'pembelian', 'audit_barang', 'audit_log', 'booking_online'
  ];
  if (typeof isPemilik === 'function' && isPemilik()) {
    tabelWajib.push('modal_barang', 'stok_batch', 'stok_batch_mutasi', 'aset_tetap', 'ekuitas_transaksi');
  }

  for (const tabel of tabelWajib) {
    try {
      const { error } = await supabaseClient.from(tabel).select('*', { head: true, count: 'exact' }).limit(1);
      if (error) laporan.tabelError.push(`${tabel}: ${error.message}`);
    } catch (_) {
      laporan.tabelError.push(`${tabel}: ${T.gagal}`);
    }
  }

  // 5. Cek Keamanan Token (Pastikan tidak ada token WA/Telegram tertinggal di browser)
  const adaTokenLokal = !!(
    (localStorage.getItem('ta_wa_api_token') || '').trim() ||
    (localStorage.getItem('ta_tg_token') || '').trim()
  );
  if (adaTokenLokal) laporan.keamananToken = 'BOCOR_LOKAL';

  console.log(T.judul, laporan);

  const totalMasalah =
    laporan.modulHilang.length +
    laporan.fungsiHilang.length +
    laporan.htmlHilang.length +
    laporan.tabelError.length +
    (adaTokenLokal ? 1 : 0);

  alert(
    `${T.judul}\n\n` +
    `${T.modul}: ${laporan.modulHilang.length}\n` +
    `${T.fungsi}: ${laporan.fungsiHilang.length}\n` +
    `${T.html}: ${laporan.htmlHilang.length}\n` +
    `${T.tabel}: ${laporan.tabelError.length}\n` +
    `${T.keamanan}: ${adaTokenLokal ? T.bocor : T.aman}\n\n` +
    (totalMasalah === 0 ? T.ok : T.detail)
  );
};

// === STATUS KUOTA DATABASE SUPABASE (KHUSUS PEMILIK DI SETTING → SISTEM & AUDIT) ===
(function () {
  if (window._kuotaSupabaseLoaded) return;
  window._kuotaSupabaseLoaded = true;

  function teksKuota() {
    const lang = (localStorage.getItem('ta_lang') || 'id').toLowerCase();
    if (lang.startsWith('zh')) {
      return {
        judul: '🗄️ 数据库容量状态 (Supabase)',
        btn: '🔄 检查容量',
        loading: '正在读取容量...',
        belum: '点击“检查容量”查看实时数据库使用情况。',
        terpakai: '已使用',
        dari: '共',
        sisa: '剩余',
        aman: '🟢 状态安全',
        pantau: '🟡 注意观察',
        penuh: '🔴 接近上限',
        produk: '商品',
        servis: '维修单',
        jual: '销售单',
        pelanggan: '客户',
        batch: 'FIFO批次',
        log: '审计日志',
        dicek: '最后检查',
        catatan: '注：此处显示 PostgreSQL 数据库容量 (免费额度 500 MB)。带宽 (Egress 5 GB/月) 可在 Supabase 控制台查看。',
        gagal: '读取失败：'
      };
    }
    if (lang.startsWith('en')) {
      return {
        judul: '🗄️ Database Quota Status (Supabase)',
        btn: '🔄 Check Quota',
        loading: 'Checking quota...',
        belum: 'Tap "Check Quota" to view live database usage.',
        terpakai: 'Used',
        dari: 'of',
        sisa: 'Free',
        aman: '🟢 Healthy',
        pantau: '🟡 Monitor',
        penuh: '🔴 Almost Full',
        produk: 'Products',
        servis: 'Services',
        jual: 'Sales',
        pelanggan: 'Customers',
        batch: 'FIFO Batches',
        log: 'Audit Logs',
        dicek: 'Last checked',
        catatan: 'Note: Shows PostgreSQL database storage (500 MB free limit). Monthly Egress (5 GB) is visible in Supabase Dashboard.',
        gagal: 'Failed to check: '
      };
    }
    return {
      judul: '🗄️ Status Kuota Database (Supabase)',
      btn: '🔄 Cek Kuota',
      loading: 'Mengambil data kuota...',
      belum: 'Klik "Cek Kuota" untuk melihat pemakaian database secara langsung.',
      terpakai: 'Terpakai',
      dari: 'dari',
      sisa: 'Sisa',
      aman: '🟢 Aman & Lega',
      pantau: '🟡 Perlu Dipantau',
      penuh: '🔴 Hampir Penuh',
      produk: 'Produk',
      servis: 'Servis',
      jual: 'Penjualan',
      pelanggan: 'Pelanggan',
      batch: 'Batch FIFO',
      log: 'Audit Log',
      dicek: 'Terakhir dicek',
      catatan: 'Info: Menampilkan kapasitas Database PostgreSQL (batas gratis 500 MB). Kuota Egress (5 GB/bln) dapat dipantau di Dashboard Supabase.',
      gagal: 'Gagal cek kuota: '
    };
  }

  window.cekKuotaSupabase = async function () {
    const body = document.getElementById('isiKuotaSupabase');
    const btn = document.getElementById('btnCekKuotaSupa');
    if (!body) return;
    if (typeof isPemilik !== 'function' || !isPemilik()) return;

    const t = teksKuota();
    if (btn) { btn.disabled = true; btn.textContent = t.loading; }

    try {
      const { data, error } = await supabaseClient.rpc('get_status_kuota_supabase');
      if (error) throw error;

      const dbMb = Number(data.db_mb || 0);
      const limitMb = Number(data.limit_mb || 500);
      const sisaMb = Number(data.sisa_mb || 0);
      const persen = Math.min(100, Math.max(0, Number(data.persen || 0)));
      const c = data.counts || {};

      let warna = '#16a34a', bgBadge = '#dcfce7', txtBadge = '#166534', statusTxt = t.aman;
      if (persen >= 85) {
        warna = '#dc2626'; bgBadge = '#fee2e2'; txtBadge = '#991b1b'; statusTxt = t.penuh;
      } else if (persen >= 70) {
        warna = '#d97706'; bgBadge = '#fef3c7'; txtBadge = '#92400e'; statusTxt = t.pantau;
      }

      const fmt = n => Number(n || 0).toLocaleString('id-ID');
      const waktu = data.checked_at
        ? new Date(data.checked_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        : '-';

      body.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <div>
            <span style="font-size:22px;font-weight:800;color:#0f172a;">${dbMb.toFixed(2)} MB</span>
            <span style="font-size:13px;color:#475569;"> ${t.dari} ${limitMb} MB (<b>${persen}%</b>)</span>
          </div>
          <span style="padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700;background:${bgBadge};color:${txtBadge};">
            ${statusTxt}
          </span>
        </div>

        <div style="width:100%;height:12px;background:#e2e8f0;border-radius:999px;overflow:hidden;margin-bottom:6px;">
          <div style="width:${Math.max(persen, 2)}%;height:100%;background:${warna};border-radius:999px;transition:width .35s;"></div>
        </div>

        <div style="display:flex;justify-content:space-between;font-size:12px;color:#64748b;margin-bottom:12px;">
          <span>${t.terpakai}: <b>${dbMb.toFixed(2)} MB</b></span>
          <span>${t.sisa}: <b>${sisaMb.toFixed(2)} MB</b></span>
        </div>

        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:10px;">
          ${[
            [t.produk, c.produk],
            [t.servis, c.servis],
            [t.jual, c.jual],
            [t.pelanggan, c.pelanggan],
            [t.batch, c.stok_batch],
            [t.log, c.audit_log]
          ].map(([lbl, val]) => `
            <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:8px;text-align:center;">
              <div style="font-size:11px;color:#64748b;font-weight:600;">${lbl}</div>
              <div style="font-size:16px;font-weight:800;color:#0f172a;margin-top:2px;">${fmt(val)}</div>
            </div>
          `).join('')}
        </div>

        <div style="font-size:11.5px;color:#64748b;line-height:1.45;">
          ${t.catatan}<br>
          <span>${t.dicek}: <b>${waktu}</b></span>
        </div>
      `;
    } catch (err) {
      const safeEsc = (v) => (typeof esc === 'function' ? esc(v) : String(v ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));
      body.innerHTML = `<div style="color:#b91c1c;font-size:13px;font-weight:600;">${t.gagal}${safeEsc(err.message || err)}</div>`;
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = t.btn; }
    }
  };

  function pasangKartuKuotaSupabase() {
    const pemilik = typeof isPemilik === 'function' && isPemilik();
    let card = document.getElementById('cardKuotaSupabase');

    if (!pemilik) {
      if (card) card.style.display = 'none';
      return;
    }

    const anchor = document.getElementById('cardAuditTrail')
      || document.querySelector('button[onclick="auditSistem()"]')?.closest('.card');
    if (!anchor) return;

    const t = teksKuota();
    if (!card) {
      card = document.createElement('div');
      card.id = 'cardKuotaSupabase';
      card.className = 'card';
      card.style.cssText = 'background:#ffffff;color:#0f172a;border:1px solid #e2e8f0;';
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <h3 id="judulKuotaSupa" style="margin:0;color:#0f172a;">${t.judul}</h3>
          <button id="btnCekKuotaSupa" type="button" class="btn blue" onclick="cekKuotaSupabase()" style="width:auto;padding:7px 14px;font-size:13px;">${t.btn}</button>
        </div>
        <div id="isiKuotaSupabase" style="font-size:13px;color:#475569;">${t.belum}</div>
      `;
      anchor.parentElement.insertBefore(card, anchor);
    } else {
      card.style.display = '';
      const j = document.getElementById('judulKuotaSupa');
      const b = document.getElementById('btnCekKuotaSupa');
      if (j && j.textContent !== t.judul) j.textContent = t.judul;
      if (b && !b.disabled && b.textContent !== t.btn) b.textContent = t.btn;
    }
  }

  setInterval(pasangKartuKuotaSupabase, 800);
})();

// === STATUS KUOTA CLOUDINARY (KHUSUS PEMILIK DI SETTING → SISTEM & AUDIT) ===
(function () {
  if (window._kuotaCloudinaryLoaded) return;
  window._kuotaCloudinaryLoaded = true;

  function teksCld() {
    const lang = (localStorage.getItem('ta_lang') || 'id').toLowerCase();
    if (lang.startsWith('zh')) {
      return {
        judul: '☁️ 图片存储容量状态 (Cloudinary)',
        btn: '🔄 检查容量',
        loading: '正在读取...',
        belum: '点击“检查容量”查看实时 Cloudinary 额度使用情况。',
        dari: '共',
        kredit: '积分 (Credits)',
        terpakai: '已用',
        sisa: '剩余',
        aman: '🟢 状态安全',
        pantau: '🟡 注意观察',
        penuh: '🔴 接近上限',
        foto: '图片总数',
        storage: '已占空间',
        bandwidth: '流量 (30天)',
        transform: '图片压缩/转换',
        dicek: '最后检查',
        catatan: '注：Cloudinary 免费版每月提供 25 Credits（综合计算存储、流量与图片压缩）。',
        gagal: '读取失败：'
      };
    }
    if (lang.startsWith('en')) {
      return {
        judul: '☁️ Media Storage Quota (Cloudinary)',
        btn: '🔄 Check Quota',
        loading: 'Checking...',
        belum: 'Tap "Check Quota" to view live Cloudinary usage.',
        dari: 'of',
        kredit: 'Credits',
        terpakai: 'Used',
        sisa: 'Free',
        aman: '🟢 Healthy',
        pantau: '🟡 Monitor',
        penuh: '🔴 Almost Full',
        foto: 'Total Photos',
        storage: 'Storage Used',
        bandwidth: 'Bandwidth (30d)',
        transform: 'Transformations',
        dicek: 'Last checked',
        catatan: 'Note: Cloudinary Free plan includes 25 Credits/month (shared across storage, bandwidth & image optimization).',
        gagal: 'Failed to check: '
      };
    }
    return {
      judul: '☁️ Status Kuota Foto (Cloudinary)',
      btn: '🔄 Cek Kuota',
      loading: 'Mengambil data...',
      belum: 'Klik "Cek Kuota" untuk melihat pemakaian Cloudinary secara langsung.',
      dari: 'dari',
      kredit: 'Kredit',
      terpakai: 'Terpakai',
      sisa: 'Sisa',
      aman: '🟢 Aman & Lega',
      pantau: '🟡 Perlu Dipantau',
      penuh: '🔴 Hampir Penuh',
      foto: 'Total Foto',
      storage: 'Penyimpanan',
      bandwidth: 'Bandwidth (30 hr)',
      transform: 'Kompresi / Ubah',
      dicek: 'Terakhir dicek',
      catatan: 'Info: Paket gratis Cloudinary memakai sistem 25 Kredit/bulan (gabungan penyimpanan, bandwidth, dan kompresi foto).',
      gagal: 'Gagal cek kuota: '
    };
  }

  function fmtUkuran(mb) {
    const n = Number(mb || 0);
    return n >= 1024 ? (n / 1024).toFixed(2) + ' GB' : n.toFixed(2) + ' MB';
  }

  window.cekKuotaCloudinary = async function () {
    const body = document.getElementById('isiKuotaCloudinary');
    const btn = document.getElementById('btnCekKuotaCld');
    if (!body) return;
    if (typeof isPemilik !== 'function' || !isPemilik()) return;

    const t = teksCld();
    if (btn) { btn.disabled = true; btn.textContent = t.loading; }

    try {
      const { data, error } = await supabaseClient.functions.invoke('cek-kuota-cloudinary');
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      const used = Number(data.credits_used || 0);
      const limit = Number(data.credits_limit || 25);
      const sisa = Math.max(0, limit - used);
      const persen = Math.min(100, Math.max(0, Number(data.credits_percent || (used / limit) * 100)));

      let warna = '#16a34a', bgBadge = '#dcfce7', txtBadge = '#166534', statusTxt = t.aman;
      if (persen >= 85) {
        warna = '#dc2626'; bgBadge = '#fee2e2'; txtBadge = '#991b1b'; statusTxt = t.penuh;
      } else if (persen >= 70) {
        warna = '#d97706'; bgBadge = '#fef3c7'; txtBadge = '#92400e'; statusTxt = t.pantau;
      }

      const fmt = n => Number(n || 0).toLocaleString('id-ID');
      const waktu = data.checked_at
        ? new Date(data.checked_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        : '-';

      body.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <div>
            <span style="font-size:22px;font-weight:800;color:#0f172a;">${used.toFixed(2)}</span>
            <span style="font-size:13px;color:#475569;"> ${t.dari} ${limit} ${t.kredit} (<b>${persen.toFixed(1)}%</b>)</span>
          </div>
          <span style="padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700;background:${bgBadge};color:${txtBadge};">
            ${statusTxt}
          </span>
        </div>

        <div style="width:100%;height:12px;background:#e2e8f0;border-radius:999px;overflow:hidden;margin-bottom:6px;">
          <div style="width:${Math.max(persen, 2)}%;height:100%;background:${warna};border-radius:999px;transition:width .35s;"></div>
        </div>

        <div style="display:flex;justify-content:space-between;font-size:12px;color:#64748b;margin-bottom:12px;">
          <span>${t.terpakai}: <b>${used.toFixed(2)} ${t.kredit}</b></span>
          <span>${t.sisa}: <b>${sisa.toFixed(2)} ${t.kredit}</b></span>
        </div>

        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:10px;">
          ${[
            [t.foto, fmt(data.resources)],
            [t.storage, fmtUkuran(data.storage_mb)],
            [t.bandwidth, fmtUkuran(data.bandwidth_mb)],
            [t.transform, fmt(data.transformations)]
          ].map(([lbl, val]) => `
            <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:8px;text-align:center;">
              <div style="font-size:11px;color:#64748b;font-weight:600;">${lbl}</div>
              <div style="font-size:16px;font-weight:800;color:#0f172a;margin-top:2px;">${val}</div>
            </div>
          `).join('')}
        </div>

        <div style="font-size:11.5px;color:#64748b;line-height:1.45;">
          ${t.catatan}<br>
          <span>Plan: <b>${(typeof esc === 'function' ? esc(data.plan || 'Free') : String(data.plan || 'Free').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])))}</b> • ${t.dicek}: <b>${waktu}</b></span>
        </div>
      `;
    } catch (err) {
      const safeEsc = (v) => (typeof esc === 'function' ? esc(v) : String(v ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));
      body.innerHTML = `<div style="color:#b91c1c;font-size:13px;font-weight:600;">${t.gagal}${safeEsc(err.message || err)}</div>`;
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = t.btn; }
    }
  };

  function pasangKartuKuotaCloudinary() {
    const pemilik = typeof isPemilik === 'function' && isPemilik();
    let card = document.getElementById('cardKuotaCloudinary');

    if (!pemilik) {
      if (card) card.style.display = 'none';
      return;
    }

    const supaCard = document.getElementById('cardKuotaSupabase');
    const anchor = supaCard || document.getElementById('cardAuditTrail');
    if (!anchor) return;

    const t = teksCld();
    if (!card) {
      card = document.createElement('div');
      card.id = 'cardKuotaCloudinary';
      card.className = 'card';
      card.style.cssText = 'background:#ffffff;color:#0f172a;border:1px solid #e2e8f0;';
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <h3 id="judulKuotaCld" style="margin:0;color:#0f172a;">${t.judul}</h3>
          <button id="btnCekKuotaCld" type="button" class="btn blue" onclick="cekKuotaCloudinary()" style="width:auto;padding:7px 14px;font-size:13px;">${t.btn}</button>
        </div>
        <div id="isiKuotaCloudinary" style="font-size:13px;color:#475569;">${t.belum}</div>
      `;
      if (supaCard) supaCard.insertAdjacentElement('afterend', card);
      else anchor.parentElement.insertBefore(card, anchor);
    } else {
      card.style.display = '';
      const j = document.getElementById('judulKuotaCld');
      const b = document.getElementById('btnCekKuotaCld');
      if (j && j.textContent !== t.judul) j.textContent = t.judul;
      if (b && !b.disabled && b.textContent !== t.btn) b.textContent = t.btn;
    }
  }

  setInterval(pasangKartuKuotaCloudinary, 800);
})();

// === TERJEMAHAN LABEL KODE AKSI AUDIT TRAIL (ID / EN / ZH) ===
(function () {
  if (window._auditAksiI18nLoaded) return;
  window._auditAksiI18nLoaded = true;

  // Format: KODE_ASLI: [Indonesia, Inggris, Mandarin]
  const AKSI_MAP = {
    ABSEN_MASUK:         ['ABSEN MASUK',         'CLOCK IN',            '上班打卡'],
    ABSEN_PULANG:        ['ABSEN PULANG',        'CLOCK OUT',           '下班打卡'],
    AKSES_MENU:          ['AKSES MENU',          'MENU ACCESS',         '菜单权限'],
    AMBIL_SERVIS:        ['AMBIL SERVIS',        'SERVICE PICKUP',      '维修取件'],
    AUDIT_STOK:          ['AUDIT STOK',          'STOCK AUDIT',         '库存盘点'],
    BACKUP_CSV:          ['BACKUP CSV',          'CSV BACKUP',          '导出 CSV'],
    BATERAI:             ['BATERAI',             'BATTERY',             '电池'],
    BEBAN_TETAP:         ['BEBAN TETAP',         'FIXED EXPENSE',       '固定费用'],
    EDIT_BATERAI:        ['EDIT BATERAI',        'EDIT BATTERY',        '编辑电池'],
    EDIT_KARYAWAN:       ['EDIT KARYAWAN',       'EDIT STAFF',          '编辑员工'],
    HAPUS_BATERAI:       ['HAPUS BATERAI',       'DELETE BATTERY',      '删除电池'],
    HAPUS_JUAL:          ['HAPUS PENJUALAN',     'DELETE SALE',         '删除销售'],
    HAPUS_KAS:           ['HAPUS KAS',           'DELETE CASH',         '删除现金'],
    HAPUS_PRODUK:        ['HAPUS PRODUK',        'DELETE PRODUCT',      '删除商品'],
    HAPUS_SERVIS:        ['HAPUS SERVIS',        'DELETE SERVICE',      '删除维修'],
    HAPUS_STOK_BATERAI:  ['HAPUS STOK BATERAI',  'DELETE BATTERY STOCK','删除电池库存'],
    KAS_KECIL:           ['KAS KECIL',           'PETTY CASH',          '备用金'],
    LOGIN:               ['LOGIN',               'LOGIN',               '登录'],
    LOGOUT:              ['LOGOUT',              'LOGOUT',              '退出登录'],
    MASTER_HARGA:        ['MASTER HARGA',        'PRICE MASTER',        '价格主档'],
    PELUNASAN_SERVIS:    ['PELUNASAN SERVIS',    'SERVICE SETTLEMENT',  '维修结清'],
    PEMBELIAN:           ['PEMBELIAN',           'PURCHASE',            '采购'],
    PRODUK:              ['PRODUK',              'PRODUCT',             '商品'],
    PRODUCT:             ['PRODUK',              'PRODUCT',             '商品'],
    QUOTE_APPROVAL:      ['ESTIMASI SERVIS',     'QUOTE APPROVAL',      '维修报价'],
    RESTOCK:             ['RESTOCK',             'RESTOCK',             '补货'],
    SERVIS_GABUNGAN:     ['SERVIS',              'SERVICE',             '维修单'],
    SETTING:             ['PENGATURAN',          'SETTINGS',            '系统设置'],
    SETTING_DISKON:      ['ATURAN DISKON',       'DISCOUNT SETTINGS',   '折扣设置'],
    SETTING_GARANSI:     ['ATURAN GARANSI',      'WARRANTY SETTINGS',   '保修设置'],
    SETTING_KOMISI:      ['ATURAN KOMISI',       'COMMISSION SETTINGS', '提成设置'],
    SETTING_MDR:         ['ATURAN MDR',          'MDR SETTINGS',        '手续费设置'],
    STATUS_SERVIS:       ['STATUS SERVIS',       'SERVICE STATUS',      '维修状态'],
    TAMBAH_BATERAI:      ['TAMBAH BATERAI',      'ADD BATTERY',         '新增电池'],
    TAMBAH_SPAREPART:    ['TAMBAH SPARE PART',   'ADD SPARE PART',      '新增配件'],
    TRANSAKSI:           ['TRANSAKSI',           'TRANSACTION',         '交易'],
    TUTUP_KASIR:         ['TUTUP KASIR',         'SHIFT CLOSING',       '交班结算']
  };

  function getLangIdx() {
    const lang = (localStorage.getItem('ta_lang') || 'id').toLowerCase();
    if (lang.startsWith('zh')) return 2;
    if (lang.startsWith('en')) return 1;
    return 0;
  }

  function terjemahkanLabelAudit() {
    const box = document.getElementById('listAuditLog');
    if (!box) return;
    const idx = getLangIdx();

    const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT, null, false);
    let node;
    while ((node = walker.nextNode())) {
      const raw = node._aksiOrig !== undefined ? node._aksiOrig : node.nodeValue;
      const m = raw.match(/^(\s*)([A-Z][A-Z0-9_]{2,})(\s*:?\s*)$/);
      if (!m) continue;

      const kode = m[2];
      const map = AKSI_MAP[kode];
      if (!map) continue;

      if (node._aksiOrig === undefined) node._aksiOrig = raw;
      const hasil = m[1] + map[idx] + m[3];
      if (node.nodeValue !== hasil) node.nodeValue = hasil;
    }
  }

  // Pantau otomatis setiap kali daftar Audit Trail di-render atau difilter
  let obsDipasang = false;
  function pasangPemantauAudit() {
    const box = document.getElementById('listAuditLog');
    if (!box) return;
    terjemahkanLabelAudit();
    if (!obsDipasang) {
      obsDipasang = true;
      const obs = new MutationObserver(() => terjemahkanLabelAudit());
      obs.observe(box, { childList: true, subtree: true });
    }
  }

  setInterval(pasangPemantauAudit, 600);
  document.addEventListener('click', e => {
    if (e.target && e.target.closest('button, [id^="btnLang_"]')) {
      setTimeout(terjemahkanLabelAudit, 120);
    }
  });
})();

// === BATASI MENU SETTING HANYA PERANGKAT & BAHASA UNTUK NON-PEMILIK ===
(function () {
  if (window._restrictSettingTabLoaded) return;
  window._restrictSettingTabLoaded = true;

  function cariTabPerangkat() {
    const btns = Array.from(document.querySelectorAll('.status-pill-btn[data-stab]'));
    return btns.find(b => {
      const stab = (b.dataset.stab || '').toLowerCase();
      const txt = (b.textContent || '').toLowerCase();
      return /(perangkat|device|printer|bahasa|lang|设备|语言)/.test(stab + ' ' + txt);
    }) || null;
  }

  function kunciSettingNonPemilik() {
    if (typeof isPemilik !== 'function') return;
    const btns = Array.from(document.querySelectorAll('.status-pill-btn[data-stab]'));
    if (!btns.length) return;

    const btnAllowed = cariTabPerangkat();
    if (!btnAllowed) return;
    const allowedStab = btnAllowed.dataset.stab;

    // Pemilik tetap melihat semua tab setting
    if (isPemilik()) {
      btns.forEach(b => { b.style.display = ''; });
      return;
    }

    // Kasir & Admin: sembunyikan semua tab kecuali Perangkat & Bahasa
    btns.forEach(b => {
      b.style.display = (b === btnAllowed) ? '' : 'none';
    });

    // Otomatis arahkan ke tab Perangkat & Bahasa agar isi tab lain tidak terbuka
    if (!btnAllowed.classList.contains('active') && typeof window.gantiTabSetting === 'function') {
      window.gantiTabSetting(allowedStab);
    }
  }

  function pasangHookTabSetting() {
    if (typeof window.gantiTabSetting !== 'function' || window._gantiTabSettingHooked) return;
    window._gantiTabSettingHooked = true;
    const _orig = window.gantiTabSetting;
    window.gantiTabSetting = function (tab) {
      if (typeof isPemilik === 'function' && !isPemilik()) {
        const btnAllowed = cariTabPerangkat();
        if (btnAllowed && btnAllowed.dataset.stab) {
          return _orig.call(this, btnAllowed.dataset.stab);
        }
      }
      return _orig.apply(this, arguments);
    };
  }

  setInterval(() => {
    pasangHookTabSetting();
    kunciSettingNonPemilik();
  }, 400);
})();

// === DISKON FAKTUR PEMBELIAN SUPPLIER (% BERTINGKAT / Rp) — OTOMATIS KE FIFO & NERACA ===
(function () {
  if (window._diskonPembelianLoaded) return;
  window._diskonPembelianLoaded = true;

  function teksDiskonPb() {
    const lang = (localStorage.getItem('ta_lang') || 'id').toLowerCase();
    if (lang.startsWith('zh')) {
      return {
        label: '🏷️ 供应商折扣（支持阶梯折扣，如 30+2）',
        persen: '%（百分比）',
        nominal: 'Rp（固定金额）',
        phPersen: '例: 10 或 30+2',
        phNominal: '例: 250000',
        subtotal: '小计',
        diskon: '供应商折扣',
        netto: '净总额（计入 FIFO 与账务）',
        info: '保存时将按比例自动扣减每件商品的进价。'
      };
    }
    if (lang.startsWith('en')) {
      return {
        label: '🏷️ Supplier Discount (supports tiered, e.g. 30+2)',
        persen: '% (Percent)',
        nominal: 'Rp (Amount)',
        phPersen: 'e.g. 10 or 30+2',
        phNominal: 'e.g. 250000',
        subtotal: 'Subtotal',
        diskon: 'Supplier Discount',
        netto: 'Net Total (FIFO & Accounting)',
        info: 'Unit cost of each item is reduced proportionally on save.'
      };
    }
    return {
      label: '🏷️ Diskon Supplier (bisa bertingkat, mis. 30+2)',
      persen: '% (Persen)',
      nominal: 'Rp (Nominal)',
      phPersen: 'Contoh: 10 atau 30+2',
      phNominal: 'Contoh: 250000',
      subtotal: 'Subtotal',
      diskon: 'Diskon Supplier',
      netto: 'Total Netto (Masuk FIFO & Kas/Hutang)',
      info: 'Harga beli tiap barang otomatis dipotong proporsional saat disimpan.'
    };
  }

  function getBarisAktif() {
    if (typeof barisPembelian === 'undefined' || !Array.isArray(barisPembelian)) return [];
    return barisPembelian.filter(b => b && b.item_id && Number(b.qty || 0) >= 1);
  }

  function parseDiskonInput(tipe, rawText) {
    const str = String(rawText || '').trim();
    if (!str) return { rasio: 1, nominal: 0, label: '' };

    if (tipe === 'persen') {
      const parts = str.split('+')
        .map(s => parseFloat(s.replace(/,/g, '.').replace(/[^0-9.]/g, '')))
        .filter(n => !isNaN(n) && n > 0)
        .map(n => Math.min(100, n));

      if (!parts.length) return { rasio: 1, nominal: 0, label: '' };

      const rasio = parts.reduce((acc, p) => acc * (1 - p / 100), 1);
      const efektif = Number(((1 - rasio) * 100).toFixed(2));
      const label = parts.length > 1
        ? ` (${parts.join('%+')}% = ${efektif}%)`
        : ` (${parts[0]}%)`;
      return { rasio, nominal: 0, label };
    }

    // Mode Nominal (Rp): mendukung titik ribuan (250.000) maupun penjumlahan (200000+50000)
    const nominal = str.split('+')
      .map(s => parseInt(s.replace(/[^0-9]/g, ''), 10))
      .filter(n => !isNaN(n) && n > 0)
      .reduce((a, b) => a + b, 0);

    return { rasio: 1, nominal, label: '' };
  }

  function hitungNettoPembelian() {
    const items = getBarisAktif();
    const subtotal = items.reduce((s, b) => s + (Number(b.qty || 0) * Number(b.harga || 0)), 0);
    const tipe = document.getElementById('pbDiskonTipe')?.value || 'persen';
    const rawText = document.getElementById('pbDiskonNilai')?.value || '';
    const parsed = parseDiskonInput(tipe, rawText);

    let rasio = 1;
    if (subtotal > 0) {
      if (tipe === 'persen') {
        rasio = parsed.rasio;
      } else if (parsed.nominal > 0) {
        const potongan = Math.min(subtotal, parsed.nominal);
        rasio = Math.max(0, (subtotal - potongan) / subtotal);
      }
    }

    const hargaBaru = items.map(b => Math.max(0, Math.round(Number(b.harga || 0) * rasio)));
    const totalNetto = items.reduce((s, b, i) => s + (Number(b.qty || 0) * hargaBaru[i]), 0);
    const diskonAktual = Math.max(0, subtotal - totalNetto);

    return { items, subtotal, diskonAktual, totalNetto, hargaBaru, ketDiskon: parsed.label };
  }

  function fmtRp(n) {
    return 'Rp ' + Math.round(Number(n || 0)).toLocaleString('id-ID');
  }

  function updateRingkasDiskonPb() {
    const infoEl = document.getElementById('infoRingkasDiskonPb');
    const inp = document.getElementById('pbDiskonNilai');
    const tipe = document.getElementById('pbDiskonTipe')?.value || 'persen';
    const t = teksDiskonPb();

    if (inp) inp.placeholder = tipe === 'persen' ? t.phPersen : t.phNominal;
    if (!infoEl) return;

    const h = hitungNettoPembelian();
    if (h.subtotal <= 0 || h.diskonAktual <= 0) {
      infoEl.style.display = 'none';
      infoEl.innerHTML = '';
      return;
    }

    infoEl.style.display = 'block';
    infoEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;font-size:12px;color:#475569;margin-bottom:3px;">
        <span>${t.subtotal}</span><span>${fmtRp(h.subtotal)}</span>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:12px;color:#15803d;font-weight:700;margin-bottom:5px;">
        <span>${t.diskon}${h.ketDiskon}</span><span>- ${fmtRp(h.diskonAktual)}</span>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:14px;color:#0f172a;font-weight:800;border-top:1px dashed #cbd5e1;padding-top:5px;">
        <span>${t.netto}</span><span>${fmtRp(h.totalNetto)}</span>
      </div>
      <div style="font-size:11px;color:#64748b;margin-top:4px;">${t.info}</div>
    `;
  }

  function pasangBoxDiskonPembelian() {
    const ov = document.getElementById('overlayPembelian');
    const btn = document.getElementById('btnKirimPembelian');
    if (!ov || !btn) return;

    const t = teksDiskonPb();
    let box = document.getElementById('boxDiskonPembelian');
    if (!box) {
      box = document.createElement('div');
      box.id = 'boxDiskonPembelian';
      box.style.cssText = 'background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px;margin:10px 0;';
      box.innerHTML = `
        <label id="lblDiskonPb" style="display:block;font-size:12px;font-weight:700;color:#334155;margin-bottom:6px;">${t.label}</label>
        <div style="display:flex;gap:8px;align-items:center;">
          <select id="pbDiskonTipe" style="width:135px;padding:8px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;color:#0f172a;font-size:13px;">
            <option value="persen">${t.persen}</option>
            <option value="nominal">${t.nominal}</option>
          </select>
          <input id="pbDiskonNilai" type="text" placeholder="${t.phPersen}"
            style="flex:1;padding:8px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;color:#0f172a;font-size:14px;">
        </div>
        <div id="infoRingkasDiskonPb" style="display:none;margin-top:8px;padding-top:8px;border-top:1px solid #e2e8f0;"></div>
      `;
      btn.insertAdjacentElement('beforebegin', box);

      document.getElementById('pbDiskonTipe').addEventListener('change', updateRingkasDiskonPb);
      document.getElementById('pbDiskonNilai').addEventListener('input', updateRingkasDiskonPb);
    } else {
      const lbl = document.getElementById('lblDiskonPb');
      const sel = document.getElementById('pbDiskonTipe');
      if (lbl && lbl.textContent !== t.label) lbl.textContent = t.label;
      if (sel && sel.options.length >= 2) {
        if (sel.options[0].textContent !== t.persen) sel.options[0].textContent = t.persen;
        if (sel.options[1].textContent !== t.nominal) sel.options[1].textContent = t.nominal;
      }
    }
  }

  function pasangHookPembelian() {
    if (typeof window.bukaFormPembelian === 'function' && !window._bukaPbDiskonHooked) {
      window._bukaPbDiskonHooked = true;
      const _origBuka = window.bukaFormPembelian;
      window.bukaFormPembelian = function () {
        const res = _origBuka.apply(this, arguments);
        pasangBoxDiskonPembelian();
        const inp = document.getElementById('pbDiskonNilai');
        if (inp) inp.value = '';
        updateRingkasDiskonPb();
        return res;
      };
    }

    if (typeof window.hitungTotalPembelian === 'function' && !window._hitungPbDiskonHooked) {
      window._hitungPbDiskonHooked = true;
      const _origHitung = window.hitungTotalPembelian;
      window.hitungTotalPembelian = function () {
        const res = _origHitung.apply(this, arguments);
        updateRingkasDiskonPb();
        return res;
      };
    }

    if (typeof window.kirimPembelian === 'function' && !window._kirimPbDiskonHooked) {
      window._kirimPbDiskonHooked = true;
      const _origKirim = window.kirimPembelian;
      window.kirimPembelian = async function () {
        const h = hitungNettoPembelian();
        const adaDiskon = h.diskonAktual > 0 && h.items.length > 0;
        const backup = adaDiskon ? h.items.map(b => ({ ref: b, harga: b.harga })) : [];

        if (adaDiskon) {
          h.items.forEach((b, i) => { b.harga = h.hargaBaru[i]; });
        }

        try {
          return await _origKirim.apply(this, arguments);
        } finally {
          const ov = document.getElementById('overlayPembelian');
          const masihTerbuka = ov && ov.style.display !== 'none';
          if (masihTerbuka && backup.length) {
            backup.forEach(x => { x.ref.harga = x.harga; });
            updateRingkasDiskonPb();
          } else if (!masihTerbuka) {
            const inp = document.getElementById('pbDiskonNilai');
            if (inp) inp.value = '';
            updateRingkasDiskonPb();
          }
        }
      };
    }
  }

  setInterval(() => {
    pasangBoxDiskonPembelian();
    pasangHookPembelian();
  }, 500);
})();

// === TAMBAH MASTER BARANG BARU LANGSUNG DI FORM PEMBELIAN SUPPLIER ===
(function () {
  if (window._quickAddMasterPbLoaded) return;
  window._quickAddMasterPbLoaded = true;

  function teksQuickPb() {
    const lang = (localStorage.getItem('ta_lang') || 'id').toLowerCase();
    if (lang.startsWith('zh')) {
      return {
        btnToggle: '⚡ 商品不在列表？直接新建主档',
        judul: '快速新建商品（初始库存 0）',
        produk: '手表 / 商品',
        part: '配件',
        bat: '电池',
        namaPh: '商品名称 / 配件名 / 电池型号 *',
        merekPh: '品牌（可选，仅手表）',
        jualPh: '售价 Rp（可选）',
        simpan: '💾 保存并加入采购单',
        proses: '保存中...',
        batal: '取消',
        wajibNama: '请填写商品名称',
        sukses: '已新建并自动加入采购单！'
      };
    }
    if (lang.startsWith('en')) {
      return {
        btnToggle: '⚡ Item not listed? Quick Add Master',
        judul: 'Quick Add New Item (Initial Stock 0)',
        produk: 'Watch / Product',
        part: 'Spare Part',
        bat: 'Battery',
        namaPh: 'Product Name / Spare Part / Battery Type *',
        merekPh: 'Brand (optional, watches only)',
        jualPh: 'Selling Price Rp (optional)',
        simpan: '💾 Save & Add to Invoice',
        proses: 'Saving...',
        batal: 'Cancel',
        wajibNama: 'Item name is required',
        sukses: 'Created and added to purchase invoice!'
      };
    }
    return {
      btnToggle: '⚡ Barang belum ada di master? Buat Cepat di Sini',
      judul: 'Buat Master Barang Baru (Stok Awal 0)',
      produk: 'Produk (Jam)',
      part: 'Spare Part',
      bat: 'Baterai',
      namaPh: 'Nama Produk / Spare Part / Tipe Baterai *',
      merekPh: 'Merek (opsional, khusus Jam)',
      jualPh: 'Harga Jual Rp (opsional)',
      simpan: '💾 Simpan & Masukkan ke Faktur',
      proses: 'Menyimpan...',
      batal: 'Batal',
      wajibNama: 'Nama barang wajib diisi',
      sukses: 'Master dibuat & otomatis masuk ke daftar pembelian!'
    };
  }

  window.toggleQuickAddPb = function (paksaTutup) {
    const panel = document.getElementById('panelQuickAddPb');
    if (!panel) return;
    const buka = paksaTutup ? false : (panel.style.display === 'none');
    panel.style.display = buka ? 'block' : 'none';
    if (buka) {
      const inp = document.getElementById('qaPbNama');
      if (inp) inp.focus();
    }
  };

  window.aturFieldQuickAddPb = function () {
    const tipe = document.getElementById('qaPbTipe')?.value || 'produk';
    const merek = document.getElementById('qaPbMerek');
    if (merek) merek.style.display = tipe === 'produk' ? '' : 'none';
  };

  window.simpanQuickAddPb = async function () {
    const t = teksQuickPb();
    const tipe = document.getElementById('qaPbTipe')?.value || 'produk';
    const nama = (document.getElementById('qaPbNama')?.value || '').trim();
    const merek = (document.getElementById('qaPbMerek')?.value || '').trim();
    const hargaJual = Math.max(0, Math.round(Number(document.getElementById('qaPbJual')?.value || 0)));

    if (!nama) {
      if (typeof flash === 'function') flash(t.wajibNama, 'err');
      else alert(t.wajibNama);
      return;
    }

    const btn = document.getElementById('btnSimpanQaPb');
    if (btn) { btn.disabled = true; btn.textContent = t.proses; }

    try {
      const gen = typeof genId === 'function'
        ? genId
        : (p => p + Date.now() + Math.random().toString(36).slice(2, 6));

      let newId, tabel, payload;
      if (tipe === 'produk') {
        newId = gen('PRD');
        tabel = 'produk';
        payload = { id: newId, nama, merek: merek || '-', harga_jual: hargaJual, stok: 0 };
      } else if (tipe === 'sparepart') {
        newId = gen('SP');
        tabel = 'sparepart';
        payload = { id: newId, nama, kategori: 'Lainnya', harga_jual: hargaJual, stok: 0, min_stok: 2 };
      } else {
        newId = gen('SB');
        tabel = 'stok_baterai';
        payload = { id: newId, tipe: nama, harga_jual: hargaJual, stok: 0 };
      }

      const { error } = await supabaseClient.from(tabel).insert([payload]);
      if (error) throw error;

      // Masukkan langsung ke memori lokal db agar dropdown langsung mengenali item baru
      payload.harga_beli = 0;
      if (typeof db !== 'undefined') {
        if (tipe === 'produk' && Array.isArray(db.produk)) db.produk.unshift(payload);
        else if (tipe === 'sparepart' && Array.isArray(db.sparePart)) db.sparePart.unshift(payload);
        else if (tipe === 'stok_baterai' && Array.isArray(db.stokBaterai)) db.stokBaterai.unshift(payload);
      }

      // Catat di Audit Log
      if (typeof catatLog === 'function') {
        catatLog('MASTER_HARGA', `Tambah master ${tabel}: ${nama} (Modal Rp 0, Jual Rp ${hargaJual.toLocaleString('id-ID')})`);
      }

      // Otomatis masukkan ke baris pembelian (isi baris kosong pertama atau tambah baris baru)
      if (typeof barisPembelian !== 'undefined' && Array.isArray(barisPembelian)) {
        const kosongIdx = barisPembelian.findIndex(b => !b.item_id);
        const entry = { tipe, item_id: newId, qty: 1, harga: 0, harga_jual: hargaJual };
        if (kosongIdx > -1) barisPembelian[kosongIdx] = entry;
        else barisPembelian.push(entry);

        if (typeof renderBarisPembelian === 'function') renderBarisPembelian();
      }

      // Reset & tutup mini-form
      if (document.getElementById('qaPbNama')) document.getElementById('qaPbNama').value = '';
      if (document.getElementById('qaPbMerek')) document.getElementById('qaPbMerek').value = '';
      if (document.getElementById('qaPbJual')) document.getElementById('qaPbJual').value = '';
      toggleQuickAddPb(true);

      if (typeof flash === 'function') flash(t.sukses, 'ok');
    } catch (err) {
      const errPfx = typeof t3 === 'function' ? t3('Gagal: ', 'Failed: ', '失败：') : 'Gagal: ';
      if (typeof flash === 'function') flash(errPfx + (err.message || err), 'err');
      else alert(errPfx + (err.message || err));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = t.simpan; }
    }
  };

  function pasangQuickAddPb() {
    const ov = document.getElementById('overlayPembelian');
    const anchor = document.getElementById('boxDiskonPembelian') || document.getElementById('btnKirimPembelian');
    if (!ov || !anchor) return;

    const t = teksQuickPb();
    let wrap = document.getElementById('wrapQuickAddPb');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'wrapQuickAddPb';
      wrap.style.cssText = 'margin:8px 0;';
      const inpCss = 'width:100%;box-sizing:border-box;padding:8px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;color:#0f172a;font-size:13px;margin-bottom:6px;';
      wrap.innerHTML = `
        <button id="btnToggleQaPb" type="button" onclick="toggleQuickAddPb()"
          style="width:100%;padding:8px 10px;border:1.5px dashed #0284c7;border-radius:8px;background:#f0f9ff;color:#0369a1;font-weight:700;font-size:12.5px;cursor:pointer;">
          ${t.btnToggle}
        </button>
        <div id="panelQuickAddPb" style="display:none;margin-top:8px;padding:10px;border-radius:10px;background:#f8fafc;border:1px solid #cbd5e1;">
          <div id="lblQaPbJudul" style="font-size:12.5px;font-weight:700;color:#0f172a;margin-bottom:8px;">${t.judul}</div>
          <select id="qaPbTipe" onchange="aturFieldQuickAddPb()" style="${inpCss}">
            <option value="produk">${t.produk}</option>
            <option value="sparepart">${t.part}</option>
            <option value="stok_baterai">${t.bat}</option>
          </select>
          <input id="qaPbNama" type="text" placeholder="${t.namaPh}" style="${inpCss}">
          <input id="qaPbMerek" type="text" placeholder="${t.merekPh}" style="${inpCss}">
          <input id="qaPbJual" type="number" min="0" placeholder="${t.jualPh}" style="${inpCss}">
          <div style="display:flex;gap:6px;margin-top:4px;">
            <button id="btnSimpanQaPb" type="button" onclick="simpanQuickAddPb()"
              style="flex:1;padding:8px;border:none;border-radius:8px;background:#16a34a;color:#fff;font-weight:700;font-size:13px;cursor:pointer;">
              ${t.simpan}
            </button>
            <button id="btnBatalQaPb" type="button" onclick="toggleQuickAddPb(true)"
              style="padding:8px 12px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;color:#475569;font-weight:600;font-size:13px;cursor:pointer;">
              ${t.batal}
            </button>
          </div>
        </div>
      `;
      anchor.insertAdjacentElement('beforebegin', wrap);
    } else {
      const b = document.getElementById('btnToggleQaPb');
      if (b && b.textContent.trim() !== t.btnToggle) b.textContent = t.btnToggle;
    }
  }

  setInterval(pasangQuickAddPb, 500);
})();

// === POS LINTAS MENU (PRODUK + SPARE PART + BATERAI GARANSI / BONUS) ===
(function () {
  if (window._posLintasMenuLoaded) return;
  window._posLintasMenuLoaded = true;
  const _t3 = (id, en, zh) => {
    if (typeof t3 === 'function') return t3(id, en, zh);
    const l = (localStorage.getItem('ta_lang') || localStorage.getItem('horopos_lang') || 'id').toLowerCase();
    return l.startsWith('zh') ? zh : (l.startsWith('en') ? en : id);
  };

  function cariMasterPos(tipe, id) {
    if (typeof db === 'undefined') return null;
    if (tipe === 'sparepart') return (db.sparePart || []).find(x => x.id === id);
    if (tipe === 'stok_baterai') return (db.stokBaterai || []).find(x => x.id === id);
    return (db.produk || []).find(x => x.id === id);
  }

  function totalQtyDiCart(tipe, id) {
    if (typeof cart === 'undefined') return 0;
    return cart
      .filter(c => (c.tipe || 'produk') === tipe && c.id === id)
      .reduce((s, c) => s + Number(c.qty || 0), 0);
  }

  // Override ubahQtyCart agar mendukung stok produk, sparepart, dan baterai
  window.ubahQtyCart = function (i, delta) {
    const c = cart[i];
    if (!c) return;
    const tipe = c.tipe || 'produk';
    const m = cariMasterPos(tipe, c.id);
    if (delta > 0 && m && totalQtyDiCart(tipe, c.id) + delta > (m.stok || 0)) {
      const sisa = m.stok || 0;
      return flash(_t3(`Stok tidak cukup (sisa ${sisa})`, `Insufficient stock (${sisa} left)`, `库存不足（剩余 ${sisa}）`), 'err');
    }
    c.qty += delta;
    if (c.qty <= 0) cart.splice(i, 1);
    renderCart();
  };

  // Override renderCart agar menampilkan ikon, badge BONUS, dan info GARANSI baterai
  window.renderCart = function () {
    const el = document.getElementById('cartList');
    if (!el) return;
    el.innerHTML = cart.length
      ? cart.map((c, i) => {
          const tipe = c.tipe || 'produk';
          const m = cariMasterPos(tipe, c.id);
          const safeEsc = (v) => (typeof esc === 'function' ? esc(v) : String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])));
          let thumb = '';
          if (tipe === 'produk' && m && m.foto && /^(https?:\/\/|data:image\/)/i.test(String(m.foto))) {
            thumb = `<img src="${safeEsc(m.foto)}" style="width:44px;height:44px;object-fit:contain;border-radius:8px;border:1px solid #cbd5e1;background:#f8fafc;flex-shrink:0;">`;
          } else {
            const ikon = tipe === 'sparepart' ? '⚙️' : (tipe === 'stok_baterai' ? '🔋' : '⌚');
            const bg = tipe === 'sparepart' ? '#fef3c7' : (tipe === 'stok_baterai' ? '#dbeafe' : '#e2e8f0');
            thumb = `<div style="width:44px;height:44px;border-radius:8px;background:${bg};display:flex;align-items:center;justify-content:center;font-size:20px;flex-shrink:0;">${ikon}</div>`;
          }

          const badges = [];
          if (tipe === 'sparepart') badges.push(`<span style="font-size:10.5px;padding:1px 6px;border-radius:5px;background:#fef3c7;color:#92400e;font-weight:700;">${_t3('Spare Part', 'Spare Part', '配件')}</span>`);
          if (c.bonus) badges.push(`<span style="font-size:10.5px;padding:1px 6px;border-radius:5px;background:#dcfce7;color:#166534;font-weight:700;">${_t3('🎁 BONUS Rp 0', '🎁 FREE Rp 0', '🎁 赠送 Rp 0')}</span>`);
          if (tipe === 'stok_baterai' && c.garansi_bulan > 0 && !c.bonus) {
            const jamTxt = c.nama_jam ? ` • ${esc(c.nama_jam.replace(/^\s*#\s*(\([^)]*\)\s*)?/, ''))}` : '';
            const garLbl = _t3(`🛡️ Garansi ${c.garansi_bulan} bln`, `🛡️ Warranty ${c.garansi_bulan} mos`, `🛡️ 保修 ${c.garansi_bulan} 个月`);
            badges.push(`<span style="font-size:10.5px;padding:1px 6px;border-radius:5px;background:#dbeafe;color:#1e40af;font-weight:700;">${garLbl}${jamTxt}</span>`);
          }
          if (tipe === 'stok_baterai' && c.pakai_khusus && !c.bonus) {
            badges.push(`<span style="font-size:10.5px;padding:1px 6px;border-radius:5px;background:#fae8ff;color:#86198f;font-weight:700;">${_t3('⚡ Harga Khusus', '⚡ Special Price', '⚡ 特价')}</span>`);
          }

          return `<div class="cart-item" style="gap:10px;">
            <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">
              ${thumb}
              <div style="min-width:0;">
                <strong style="font-size:15px;color:#0f1f3d;display:block;">${esc(c.nama)}</strong>
                ${badges.length ? `<div style="display:flex;flex-wrap:wrap;gap:4px;margin:2px 0;">${badges.join('')}</div>` : ''}
                <small style="color:#475569;font-weight:600;">${c.qty} × ${rp(c.harga)} = <b style="color:${c.bonus ? '#15803d' : '#b45309'}">${rp(c.harga * c.qty)}</b></small>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
              <button type="button" class="btn-sm ghost" onclick="ubahQtyCart(${i},-1)" style="padding:4px 10px;min-height:34px;">−</button>
              <button type="button" class="btn-sm ghost" onclick="ubahQtyCart(${i},1)" style="padding:4px 10px;min-height:34px;">+</button>
              <button type="button" class="btn-sm danger" onclick="hapusCart(${i})" style="padding:4px 10px;min-height:34px;">✕</button>
            </div>
          </div>`;
        }).join('')
      : `<div class="empty">${_t3('Belum ada item dipilih', 'No items selected yet', '尚未选择商品')}</div>`;
    if (typeof updateTotalKasir === 'function') updateTotalKasir();
  };

  window.bukaPanelLintasPos = function (mode) {
    const pPart = document.getElementById('panelPosSparepart');
    const pBat = document.getElementById('panelPosBaterai');
    if (!pPart || !pBat) return;
    if (mode === 'sparepart') {
      const buka = pPart.style.display === 'none';
      pPart.style.display = buka ? 'block' : 'none';
      pBat.style.display = 'none';
      if (buka) isiOpsiSparepartPos();
    } else if (mode === 'baterai') {
      const buka = pBat.style.display === 'none';
      pBat.style.display = buka ? 'block' : 'none';
      pPart.style.display = 'none';
      if (buka) { isiOpsiBateraiPos(); updatePreviewBateraiPos(); }
    } else {
      pPart.style.display = 'none';
      pBat.style.display = 'none';
    }
  };

  window.isiOpsiSparepartPos = function () {
    const sel = document.getElementById('posSpSelect');
    const q = (document.getElementById('posSpCari')?.value || '').toLowerCase().trim();
    if (!sel || typeof db === 'undefined') return;
    const list = (db.sparePart || []).filter(s => (s.stok || 0) > 0 && (!q || (s.nama || '').toLowerCase().includes(q)));
    const lblStok = _t3('Stok', 'Stock', '库存');
    sel.innerHTML = list.length
      ? list.map(s => `<option value="${esc(s.id)}">${esc(s.nama)} (${lblStok}: ${s.stok} • ${rp(s.harga_jual || 0)})</option>`).join('')
      : `<option value="">${_t3('-- Tidak ada spare part tersedia --', '-- No spare parts available --', '-- 暂无可用配件 --')}</option>`;
  };

  window.isiOpsiBateraiPos = function () {
    const sel = document.getElementById('posBatSelect');
    const q = (document.getElementById('posBatCari')?.value || '').toLowerCase().trim();
    if (!sel || typeof db === 'undefined') return;
    const list = (db.stokBaterai || []).filter(b => (b.stok || 0) > 0 && (!q || (b.tipe || '').toLowerCase().includes(q)));
    const lblStok = _t3('Stok', 'Stock', '库存');
    sel.innerHTML = list.length
      ? list.map(b => `<option value="${esc(b.id)}">${esc(b.tipe)} (${lblStok}: ${b.stok} • ${rp(b.harga_jual || 0)})</option>`).join('')
      : `<option value="">${_t3('-- Tidak ada baterai tersedia --', '-- No batteries available --', '-- 暂无可用电池 --')}</option>`;
  };

  window.updatePreviewBateraiPos = function () {
    const mode = document.getElementById('posBatMode')?.value || 'garansi';
    const boxGar = document.getElementById('boxPosBatGaransi');
    const info = document.getElementById('infoPosBatHarga');
    if (boxGar) boxGar.style.display = mode === 'garansi' ? 'block' : 'none';

    const id = document.getElementById('posBatSelect')?.value;
    const b = cariMasterPos('stok_baterai', id);
    if (!info || !b) { if (info) info.textContent = ''; return; }

    if (mode === 'bonus') {
      info.innerHTML = `<span style="color:#15803d;font-weight:700;">${_t3('🎁 Bonus Rp 0 (stok & FIFO tetap terpotong)', '🎁 Free Rp 0 (stock & FIFO still deducted)', '🎁 赠送 Rp 0（库存与 FIFO 照常扣减）')}</span>`;
    } else if (mode === 'garansi') {
      const jam = document.getElementById('posBatJam')?.value || '';
      const pakaiKhusus = /^\s*#/.test(jam) && Number(b.harga_khusus) > 0;
      const harga = pakaiKhusus ? Number(b.harga_khusus) : Number(b.harga_jual || 0);
      info.innerHTML = pakaiKhusus
        ? `<span style="color:#86198f;font-weight:700;">${_t3('⚡ Harga Khusus', '⚡ Special Price', '⚡ 特价')}: ${rp(harga)}</span>`
        : `<span style="color:#0369a1;font-weight:600;">${_t3('Harga', 'Price', '价格')}: ${rp(harga)} • ${_t3('Otomatis terbit kartu garansi', 'Warranty card issued automatically', '自动生成保修卡')}</span>`;
    } else {
      info.innerHTML = `<span style="color:#475569;font-weight:600;">${_t3('🛒 Eceran (Tanpa Garansi)', '🛒 Retail (No Warranty)', '🛒 零售（无保修）')}: ${rp(b.harga_jual || 0)}</span>`;
    }

    if (typeof terapkanBahasa === 'function') terapkanBahasa();
  };

  window.tambahSparepartKeCart = function () {
    const id = document.getElementById('posSpSelect')?.value;
    const qty = Math.max(1, Math.floor(Number(document.getElementById('posSpQty')?.value || 1)));
    const isBonus = !!document.getElementById('posSpBonus')?.checked;
    const s = cariMasterPos('sparepart', id);
    if (!s) return flash(_t3('Pilih spare part terlebih dahulu', 'Please select a spare part first', '请先选择配件'), 'err');
    if (totalQtyDiCart('sparepart', id) + qty > (s.stok || 0)) {
      const sisa = s.stok || 0;
      return flash(_t3(`Stok spare part tidak cukup (sisa ${sisa})`, `Insufficient spare part stock (${sisa} left)`, `配件库存不足（剩余 ${sisa}）`), 'err');
    }

    const harga = isBonus ? 0 : Number(s.harga_jual || 0);
    const existing = cart.find(c => c.tipe === 'sparepart' && c.id === id && !!c.bonus === isBonus);
    if (existing) existing.qty += qty;
    else cart.push({ tipe: 'sparepart', id, nama: s.nama, harga, qty, bonus: isBonus });

    if (document.getElementById('posSpQty')) document.getElementById('posSpQty').value = 1;
    if (document.getElementById('posSpBonus')) document.getElementById('posSpBonus').checked = false;
    renderCart();
    bukaPanelLintasPos('tutup');
    flash(_t3('Spare part masuk keranjang', 'Spare part added to cart', '配件已加入购物车'), 'ok');
  };

  window.tambahBateraiKeCart = function () {
    const id = document.getElementById('posBatSelect')?.value;
    const qty = Math.max(1, Math.floor(Number(document.getElementById('posBatQty')?.value || 1)));
    const mode = document.getElementById('posBatMode')?.value || 'garansi';
    const b = cariMasterPos('stok_baterai', id);
    if (!b) return flash(_t3('Pilih baterai terlebih dahulu', 'Please select a battery first', '请先选择电池'), 'err');
    if (totalQtyDiCart('stok_baterai', id) + qty > (b.stok || 0)) {
      const sisa = b.stok || 0;
      return flash(_t3(`Stok baterai tidak cukup (sisa ${sisa})`, `Insufficient battery stock (${sisa} left)`, `电池库存不足（剩余 ${sisa}）`), 'err');
    }

    const isBonus = mode === 'bonus';
    const garansiBln = mode === 'garansi' ? Math.max(1, Number(document.getElementById('posBatGaransi')?.value || 12)) : 0;
    const namaJam = mode === 'garansi' ? (document.getElementById('posBatJam')?.value || '').trim() : '';
    if (mode === 'garansi' && !namaJam.replace(/^\s*#\s*/, '').trim()) {
      return flash(_t3('Isi Merek/Tipe Jam untuk baterai bergaransi', 'Enter Watch Brand/Model for warranty battery', '请填写保修电池的手表品牌/型号'), 'err');
    }
    const pakaiKhusus = mode === 'garansi' && /^\s*#/.test(namaJam) && Number(b.harga_khusus) > 0;
    const harga = isBonus ? 0 : (pakaiKhusus ? Number(b.harga_khusus) : Number(b.harga_jual || 0));

    if (mode === 'garansi') {
      cart.push({
        tipe: 'stok_baterai', id, nama: b.tipe, harga, qty,
        bonus: false, garansi_bulan: garansiBln, nama_jam: namaJam, pakai_khusus: pakaiKhusus
      });
    } else {
      const existing = cart.find(c => c.tipe === 'stok_baterai' && c.id === id && !!c.bonus === isBonus && !(c.garansi_bulan > 0));
      if (existing) existing.qty += qty;
      else cart.push({ tipe: 'stok_baterai', id, nama: b.tipe, harga, qty, bonus: isBonus, garansi_bulan: 0, nama_jam: '' });
    }

    if (document.getElementById('posBatQty')) document.getElementById('posBatQty').value = 1;
    if (document.getElementById('posBatJam')) document.getElementById('posBatJam').value = '';
    renderCart();
    bukaPanelLintasPos('tutup');
    flash(
      mode === 'garansi'
        ? _t3('Baterai + Garansi masuk keranjang', 'Battery + Warranty added to cart', '电池 + 保修已加入购物车')
        : _t3('Baterai masuk keranjang', 'Battery added to cart', '电池已加入购物车'),
      'ok'
    );
  };

  function pasangPanelLintasPos() {
    const cartList = document.getElementById('cartList');
    if (!cartList) return;
    const lang = (typeof getLangAktif === 'function') ? getLangAktif() : (localStorage.getItem('ta_lang') || 'id');
    const existing = document.getElementById('wrapPosLintasMenu');
    if (existing) {
      if (existing.dataset.lang === lang) return;
      existing.remove();
    }

    const inp = 'width:100%;box-sizing:border-box;padding:8px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;color:#0f172a;font-size:13px;margin-bottom:6px;';
    const wrap = document.createElement('div');
    wrap.id = 'wrapPosLintasMenu';
    wrap.dataset.lang = lang;
    wrap.style.cssText = 'margin:8px 0 10px 0;';
    wrap.innerHTML = `
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button type="button" onclick="bukaPanelLintasPos('sparepart')"
          style="flex:1;min-width:130px;padding:8px 10px;border:1.5px dashed #d97706;border-radius:8px;background:#fffbeb;color:#b45309;font-weight:700;font-size:12.5px;cursor:pointer;">
          ${_t3('⚙️ + Spare Part', '⚙️ + Spare Part', '⚙️ + 配件')}
        </button>
        <button type="button" onclick="bukaPanelLintasPos('baterai')"
          style="flex:1;min-width:130px;padding:8px 10px;border:1.5px dashed #2563eb;border-radius:8px;background:#eff6ff;color:#1d4ed8;font-weight:700;font-size:12.5px;cursor:pointer;">
          ${_t3('🔋 + Baterai / Garansi', '🔋 + Battery / Warranty', '🔋 + 电池 / 保修')}
        </button>
      </div>

      <div id="panelPosSparepart" style="display:none;margin-top:8px;padding:10px;border-radius:10px;background:#fffbeb;border:1px solid #fde68a;">
        <div style="font-size:12.5px;font-weight:700;color:#92400e;margin-bottom:6px;"><span>${_t3('⚙️ Tambah Spare Part ke Keranjang', '⚙️ Add Spare Part to Cart', '⚙️ 添加配件到购物车')}</span></div>
        <input id="posSpCari" type="text" placeholder="${_t3('Cari mesin jam / spare part...', 'Search movement / spare part...', '搜索机芯 / 配件...')}" oninput="isiOpsiSparepartPos()" style="${inp}">
        <select id="posSpSelect" style="${inp}"></select>
        <div style="display:flex;gap:8px;align-items:center;margin-bottom:6px;">
        <input id="posSpQty" type="number" min="1" value="1" style="${inp}width:80px;margin-bottom:0;">
      <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;color:#166534;cursor:pointer;white-space:nowrap;">
      <input id="posSpBonus" type="checkbox"><span>${_t3('🎁 Bonus Rp 0', '🎁 Free Rp 0', '🎁 赠送 Rp 0')}</span>
      </label>
        </div>
        <div style="display:flex;gap:6px;">
          <button type="button" onclick="tambahSparepartKeCart()" style="flex:1;padding:8px;border:none;border-radius:8px;background:#d97706;color:#fff;font-weight:700;font-size:13px;cursor:pointer;">${_t3('+ Masukkan Keranjang', '+ Add to Cart', '+ 加入购物车')}</button>
          <button type="button" onclick="bukaPanelLintasPos('tutup')" style="padding:8px 12px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;color:#475569;font-weight:600;cursor:pointer;">${_t3('Batal', 'Cancel', '取消')}</button>
        </div>
      </div>

      <div id="panelPosBaterai" style="display:none;margin-top:8px;padding:10px;border-radius:10px;background:#eff6ff;border:1px solid #bfdbfe;">
        <div style="font-size:12.5px;font-weight:700;color:#1e40af;margin-bottom:6px;"><span>${_t3('🔋 Tambah Baterai ke Keranjang', '🔋 Add Battery to Cart', '🔋 添加电池到购物车')}</span></div>
        <input id="posBatCari" type="text" placeholder="${_t3('Cari tipe baterai (mis. 626, AA, Renata)...', 'Search battery type (e.g. 626, AA, Renata)...', '搜索电池型号（如 626, AA, Renata）...')}" oninput="isiOpsiBateraiPos();updatePreviewBateraiPos();" style="${inp}">
        <select id="posBatSelect" onchange="updatePreviewBateraiPos()" style="${inp}"></select>
        <div style="display:flex;gap:6px;margin-bottom:6px;">
          <select id="posBatMode" onchange="updatePreviewBateraiPos()" style="${inp}flex:1;margin-bottom:0;">
            <option value="garansi">${_t3('🛡️ Pasang + Garansi (Jam Tangan)', '🛡️ Install + Warranty (Watch)', '🛡️ 安装 + 保修（手表）')}</option>
            <option value="eceran">${_t3('🛒 Eceran (Tanpa Garansi)', '🛒 Retail (No Warranty)', '🛒 零售（无保修）')}</option>
            <option value="bonus">${_t3('🎁 Bonus Rp 0 (Jam Dinding / Mesin)', '🎁 Free Rp 0 (Wall Clock / Movement)', '🎁 赠送 Rp 0（挂钟 / 机芯）')}</option>
          </select>
          <input id="posBatQty" type="number" min="1" value="1" style="${inp}width:70px;margin-bottom:0;">
        </div>
        <div id="boxPosBatGaransi" style="margin-bottom:6px;">
          <input id="posBatJam" type="text" placeholder="${_t3('Merek/Tipe Jam (awali # untuk harga khusus 626/920)', 'Watch Brand/Model (prefix # for 626/920 special price)', '手表品牌/型号（加 # 启用 626/920 特价）')}" oninput="updatePreviewBateraiPos()" style="${inp}">
          <select id="posBatGaransi" style="${inp}margin-bottom:2px;">
            <option value="12">${_t3('Garansi 12 Bulan', '12-Month Warranty', '12个月保修')}</option>
            <option value="6">${_t3('Garansi 6 Bulan', '6-Month Warranty', '6个月保修')}</option>
            <option value="3">${_t3('Garansi 3 Bulan', '3-Month Warranty', '3个月保修')}</option>
            <option value="1">${_t3('Garansi 1 Bulan', '1-Month Warranty', '1个月保修')}</option>
            <option value="24">${_t3('Garansi 24 Bulan', '24-Month Warranty', '24个月保修')}</option>
          </select>
          <div style="font-size:11px;color:#475569;"><span>${_t3('Tip: Isi Nama & No. HP Pelanggan di POS agar kartu garansi mudah dicari saat klaim.', 'Tip: Enter Customer Name & Phone in POS so warranty cards are easy to look up during claims.', '提示：在收银台填写客户姓名与电话，方便日后查询保修卡。')}</span></div>
        </div>
        <div id="infoPosBatHarga" style="font-size:12px;margin-bottom:8px;"></div>
        <div style="display:flex;gap:6px;">
          <button type="button" onclick="tambahBateraiKeCart()" style="flex:1;padding:8px;border:none;border-radius:8px;background:#2563eb;color:#fff;font-weight:700;font-size:13px;cursor:pointer;">${_t3('+ Masukkan Keranjang', '+ Add to Cart', '+ 加入购物车')}</button>
          <button type="button" onclick="bukaPanelLintasPos('tutup')" style="padding:8px 12px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;color:#475569;font-weight:600;cursor:pointer;">${_t3('Batal', 'Cancel', '取消')}</button>
        </div>
      </div>
    `;
    cartList.insertAdjacentElement('beforebegin', wrap);
    if (typeof terapkanBahasa === 'function') terapkanBahasa();
  }

  setInterval(pasangPanelLintasPos, 500);
})();

// === VALIDASI FORM POS & TOMBOL CEPAT GARANSI PRODUK (ID / EN / ZH) ===
(function () {
  if (window._validasiPosLoaded) return;
  window._validasiPosLoaded = true;

  const T_VP = {
    id: {
      opt0: 'Tanpa (0)',
      opt6: '6 Bln (180)',
      opt12: '1 Thn (365)',
      opt24: '2 Thn (730)',
      errTunai: '⚠️ Nominal uang tunai belum diisi!',
      errHpBat: '⚠️ No. Telepon wajib diisi agar WA Kode Klaim Baterai terkirim!',
      errMerkBat: '⚠️ Merek/Tipe Jam pada baterai bergaransi belum diisi!',
      warnGaransi: (v) => `• Garansi Produk masih di angka default (${v} hari) — belum dipilih 6 Bln / 1 Thn / 2 Thn.`,
      warnNama: '• Nama Pelanggan masih kosong.',
      warnHp: '• No. Telepon Pelanggan masih kosong.',
      confirmHdr: '⚠️ Periksa kembali sebelum simpan:\n\n',
      confirmFtr: '\n\nKlik CANCEL untuk melengkapi dulu, atau OK jika memang ingin lanjut.'
    },
    en: {
      opt0: 'None (0)',
      opt6: '6 Mos (180)',
      opt12: '1 Yr (365)',
      opt24: '2 Yrs (730)',
      errTunai: '⚠️ Cash amount has not been entered!',
      errHpBat: '⚠️ Phone number is required to send the Battery Warranty Claim Code via WA!',
      errMerkBat: '⚠️ Watch Brand/Model for the warranted battery is empty!',
      warnGaransi: (v) => `• Product Warranty is still at default (${v} days) — 6 Mos / 1 Yr / 2 Yrs not selected yet.`,
      warnNama: '• Customer Name is empty.',
      warnHp: '• Customer Phone Number is empty.',
      confirmHdr: '⚠️ Please double-check before saving:\n\n',
      confirmFtr: '\n\nClick CANCEL to complete the fields, or OK to proceed anyway.'
    },
    zh: {
      opt0: '无保修 (0)',
      opt6: '6个月 (180)',
      opt12: '1年 (365)',
      opt24: '2年 (730)',
      errTunai: '⚠️ 尚未输入现金金额！',
      errHpBat: '⚠️ 必须填写手机号，以便通过 WhatsApp 发送电池保修索赔码！',
      errMerkBat: '⚠️ 保修电池的手表品牌/型号尚未填写！',
      warnGaransi: (v) => `• 产品保修仍为默认值（${v}天）— 尚未选择 6个月 / 1年 / 2年。`,
      warnNama: '• 客户姓名尚未填写。',
      warnHp: '• 客户手机号尚未填写。',
      confirmHdr: '⚠️ 保存前请再次核对：\n\n',
      confirmFtr: '\n\n点击“取消”返回补充，或点击“确定”继续保存。'
    }
  };

  const _lang = () => localStorage.getItem('ta_lang') || 'id';
  const _t = (k) => (T_VP[_lang()] || T_VP.id)[k];

  function sorotKolom(el) {
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.focus();
    const prevBorder = el.style.border;
    const prevShadow = el.style.boxShadow;
    el.style.border = '2px solid #dc2626';
    el.style.boxShadow = '0 0 0 3px rgba(220,38,38,0.2)';
    setTimeout(() => {
      el.style.border = prevBorder;
      el.style.boxShadow = prevShadow;
    }, 3000);
  }

  // 1. Pasang tombol pilih cepat di bawah input garansiHari (auto-update saat ganti bahasa)
  function pasangTombolGaransiCepat() {
    const inp = document.getElementById('garansiHari');
    if (!inp) return;

    const lang = _lang();
    const existing = document.getElementById('wrapGaransiCepat');
    if (existing) {
      if (existing.dataset.lang === lang) return;
      existing.remove();
    }

    if (!inp.dataset.boundValidasi) {
      inp.dataset.sudahDiubah = '0';
      inp.dataset.boundValidasi = '1';
      inp.addEventListener('input', () => { inp.dataset.sudahDiubah = '1'; });
    }

    const wrap = document.createElement('div');
    wrap.id = 'wrapGaransiCepat';
    wrap.dataset.lang = lang;
    wrap.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap;margin-top:6px;';

    const opsi = [
      { label: _t('opt0'), val: 0 },
      { label: _t('opt6'), val: 180 },
      { label: _t('opt12'), val: 365 },
      { label: _t('opt24'), val: 730 }
    ];

    opsi.forEach(o => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = o.label;
      btn.style.cssText = 'padding:4px 8px;font-size:11.5px;font-weight:600;border-radius:6px;border:1px solid #cbd5e1;background:#f8fafc;color:#334155;cursor:pointer;';
      btn.onclick = () => {
        inp.value = o.val;
        inp.dataset.sudahDiubah = '1';
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        wrap.querySelectorAll('button').forEach(b => {
          b.style.background = '#f8fafc';
          b.style.color = '#334155';
          b.style.borderColor = '#cbd5e1';
        });
        btn.style.background = '#2563eb';
        btn.style.color = '#fff';
        btn.style.borderColor = '#2563eb';
      };
      wrap.appendChild(btn);
    });

    inp.insertAdjacentElement('afterend', wrap);
  }

  // 2. Validasi sebelum transaksi POS diproses (capture phase)
  let _bypassValidasi = false;
  document.addEventListener('click', function (e) {
    if (_bypassValidasi) return;
    const btn = e.target.closest('button');
    if (!btn) return;

    const onclickStr = (btn.getAttribute('onclick') || '').toLowerCase();
    const isTombolBayarPos =
      onclickStr.includes('prosesbayar') ||
      onclickStr.includes('prosesjual') ||
      onclickStr.includes('bayartransaksi') ||
      onclickStr.includes('checkout');

    if (!isTombolBayarPos) return;

    const keranjang = Array.isArray(window.cart) ? window.cart : [];
    if (!keranjang.length) return;

    const elNama = document.getElementById('custNama');
    const elHp = document.getElementById('custHp');
    const elBayar = document.getElementById('bayar');
    const elGaransi = document.getElementById('garansiHari');

    const nama = (elNama?.value || '').trim();
    const hp = (elHp?.value || '').replace(/\D/g, '');
    const adaBateraiGaransi = keranjang.some(i => i.tipe === 'stok_baterai' && Number(i.garansi_bulan || 0) > 0 && !i.bonus);
    const adaProdukJam = keranjang.some(i => !i.tipe || i.tipe === 'produk');

    // A. BLOKIR KERAS: Uang tunai kurang / kosong
    const metodeAktif = document.querySelector('.pay-method.active, .metode-btn.active')?.dataset?.metode ||
                        document.getElementById('metodeBayar')?.value || '';
    if (metodeAktif === 'tunai' && elBayar) {
      const bayarVal = Number(elBayar.value || 0);
      if (bayarVal <= 0) {
        e.preventDefault();
        e.stopImmediatePropagation();
        sorotKolom(elBayar);
        if (typeof flash === 'function') flash(_t('errTunai'), 'err');
        return;
      }
    }

    // B. BLOKIR KERAS: Baterai + Garansi wajib ada No. HP & Merek Jam
    if (adaBateraiGaransi) {
      if (hp.length < 9) {
        e.preventDefault();
        e.stopImmediatePropagation();
        sorotKolom(elHp);
        if (typeof flash === 'function') flash(_t('errHpBat'), 'err');
        return;
      }
      const tanpaMerk = keranjang.find(i => i.tipe === 'stok_baterai' && Number(i.garansi_bulan || 0) > 0 && !String(i.nama_jam || '').replace(/^\s*#\s*/, '').trim());
      if (tanpaMerk) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (typeof flash === 'function') flash(_t('errMerkBat'), 'err');
        return;
      }
    }

    // C. PERINGATAN KONFIRMASI: Garansi belum diubah / Nama & HP kosong
    const peringatan = [];
    let elFokus = null;

    if (adaProdukJam && elGaransi && elGaransi.dataset.sudahDiubah !== '1') {
      peringatan.push(_t('warnGaransi')(elGaransi.value || 0));
      if (!elFokus) elFokus = elGaransi;
    }
    if (!nama) {
      peringatan.push(_t('warnNama'));
      if (!elFokus) elFokus = elNama;
    }
    if (!hp) {
      peringatan.push(_t('warnHp'));
      if (!elFokus) elFokus = elHp;
    }

    if (peringatan.length) {
      e.preventDefault();
      e.stopImmediatePropagation();
      const lanjut = confirm(_t('confirmHdr') + peringatan.join('\n') + _t('confirmFtr'));
      if (!lanjut) {
        sorotKolom(elFokus);
        return;
      }
      _bypassValidasi = true;
      btn.click();
      setTimeout(() => { _bypassValidasi = false; }, 300);
    }
  }, true);

  setInterval(() => {
    pasangTombolGaransiCepat();
    const elGaransi = document.getElementById('garansiHari');
    if (elGaransi && Array.isArray(window.cart) && window.cart.length === 0) {
      elGaransi.dataset.sudahDiubah = '0';
    }
  }, 600);
})();

// === AUTO-REFRESH & BERSIHKAN CART SAAT LOGOUT / GANTI LOGIN ===
(function () {
  if (window._autoResetAuthLoaded) return;
  window._autoResetAuthLoaded = true;

  let wasLoggedIn = false;
  let lastUserId = null;

  function bersihkanMemoriDanRefresh() {
    try {
      if (Array.isArray(window.cart)) window.cart.length = 0;
      if (Array.isArray(window.bateraiCart)) window.bateraiCart.length = 0;
      if (Array.isArray(window.servisCart)) window.servisCart.length = 0;
    } catch (_) {}
    window.location.reload();
  }

  function pasangListenerAuth() {
    if (typeof supabaseClient === 'undefined' || !supabaseClient?.auth) {
      setTimeout(pasangListenerAuth, 400);
      return;
    }

    supabaseClient.auth.onAuthStateChange((event, session) => {
      const uid = session?.user?.id || null;

      if (uid) {
        // Jika ganti akun tanpa reload halaman, langsung refresh agar data & cart bersih total
        if (lastUserId && lastUserId !== uid) {
          bersihkanMemoriDanRefresh();
          return;
        }
        wasLoggedIn = true;
        lastUserId = uid;
      } else if (event === 'SIGNED_OUT' && wasLoggedIn) {
        // Baru saja logout (manual atau sesi habis otomatis) -> refresh bersih
        wasLoggedIn = false;
        lastUserId = null;
        bersihkanMemoriDanRefresh();
      }
    });
  }

  pasangListenerAuth();
})();

// === AUTO-DETEKSI SERVIS KACA / NON-GARANSI (ID / EN / ZH) ===
(function () {
  if (window._autoNonGaransiServisLoaded) return;
  window._autoNonGaransiServisLoaded = true;

  const T_NG = {
    id: {
      banner: '⚠️ Terdeteksi pekerjaan Kaca/Custom — otomatis disetel Tanpa Garansi. Pastikan pelanggan diinfokan.',
      tag: '[TANPA GARANSI]'
    },
    en: {
      banner: '⚠️ Glass/Custom work detected — automatically set to No Warranty. Please inform the customer.',
      tag: '[NO WARRANTY]'
    },
    zh: {
      banner: '⚠️ 检测到表镜/定制维修 — 已自动设为无保修。请务必告知客户。',
      tag: '[无保修]'
    }
  };

  const _lang = () => localStorage.getItem('ta_lang') || 'id';
  const _t = (k) => (T_NG[_lang()] || T_NG.id)[k];

  const RGX_NON_GARANSI = /(kaca|kristal|crystal|mika|poles|custom|glass|acrylic|polish|表镜|玻璃|抛光|定制)/i;

  function cariOpsiTanpaGaransi(sel) {
    if (!sel) return null;
    for (const opt of sel.options) {
      if (opt.value === 'tanpa') return opt.value;
    }
    return null;
  }

  function tampilkanBanner(sel, aktif) {
    let info = document.getElementById('infoAutoNonGaransi');
    if (!aktif) {
      if (info) info.style.display = 'none';
      return;
    }
    if (!info) {
      info = document.createElement('div');
      info.id = 'infoAutoNonGaransi';
      info.style.cssText = 'margin-top:5px;padding:6px 10px;border-radius:6px;background:#fef3c7;border:1px solid #f59e0b;color:#92400e;font-size:12px;font-weight:600;';
      sel.insertAdjacentElement('afterend', info);
    }
    info.textContent = _t('banner');
    info.style.display = 'block';
  }

  function pasangListenerServis() {
    const elKeluhan = document.getElementById('sKeluhan');
    const elGaransi = document.getElementById('sGaransi');
    if (!elKeluhan || !elGaransi) return;

    // Update teks banner jika bahasa diganti saat banner sedang tampil
    const info = document.getElementById('infoAutoNonGaransi');
    if (info && info.style.display !== 'none') info.textContent = _t('banner');

    if (elKeluhan.dataset.boundNonGaransi) return;
    elKeluhan.dataset.boundNonGaransi = '1';

    elKeluhan.addEventListener('input', () => {
      const cocok = RGX_NON_GARANSI.test(elKeluhan.value || '');
      if (cocok) {
        const valTanpa = cariOpsiTanpaGaransi(elGaransi);
        if (valTanpa && !elGaransi.disabled && elGaransi.value !== valTanpa) {
          elGaransi.value = valTanpa;
          elGaransi.dispatchEvent(new Event('change', { bubbles: true }));
        }
        tampilkanBanner(elGaransi, true);
      } else {
        tampilkanBanner(elGaransi, false);
      }
    });

    document.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      const oc = (btn.getAttribute('onclick') || '').toLowerCase();
      if (!oc.includes('tambahservis') && !oc.includes('addservis') && !oc.includes('tambahkekeranjangservis')) return;

      const tanpaGaransi = elGaransi.value === 'tanpa';
      if (tanpaGaransi && elKeluhan.value.trim() && !/\[(tanpa garansi|no warranty|无保修)\]/i.test(elKeluhan.value)) {
        elKeluhan.value = elKeluhan.value.trim() + ' ' + _t('tag');
      }
    }, true);
  }

  setInterval(pasangListenerServis, 800);
})();

// === MENU BLAST WA PROMOSI RESMI (KHUSUS PEMILIK - ID / EN / ZH) ===
(function () {
  if (window._blastWaPromoLoaded) return;
  window._blastWaPromoLoaded = true;

  const T_BL = {
    id: {
      btnFloat: '📢 Blast WA Promo',
      title: '📢 Blast WA Promosi Resmi',
      sub: 'Khusus Pemilik • Nama diambil otomatis dari database pelanggan',
      lblIsi: 'Isi Promosi (Diisi Pemilik):',
      phIsi: 'Contoh: Diskon 15% untuk pembelian jam tangan Seiko & Alba serta gratis cek ketahanan air hingga 31 Desember 2026.',
      lblPrev: 'Pratinjau Pesan Resmi:',
      lblTest: 'Uji Coba Kirim ke Nomor Sendiri Dulu:',
      btnTest: 'Tes Kirim',
      btnSending: 'Mengirim...',
      lblTarget: 'Target Pelanggan',
      btnAll: 'Pilih Semua',
      btnClear: 'Kosongkan',
      phCari: 'Cari nama / nomor HP...',
      noteDelay: '⏱️ Jeda otomatis acak 5–9 detik/pesan agar nomor WA aman. Disarankan maks. 40–50 nomor per sesi.',
      btnStop: '⏹ Berhenti',
      btnStart: '🚀 Kirim Blast WA',
      emptyCust: 'Belum ada data pelanggan dengan nomor WA valid.',
      errToken: 'Token Fonnte belum diatur di menu Pengaturan.',
      errNoIsi: 'Silakan isi materi promosinya terlebih dahulu.',
      errNoHp: 'Masukkan nomor WA tujuan tes yang valid.',
      errNoTarget: 'Pilih minimal 1 pelanggan.',
      okTest: (hp) => '✅ Pesan tes berhasil dikirim ke ' + hp,
      errTest: (m) => '❌ Gagal kirim tes: ' + m,
      confirmClose: 'Pengiriman masih berjalan. Yakin ingin menghentikan & menutup?',
      confirmStart: (n) => `Kirim WA Promosi resmi ke ${n} pelanggan?\n\nPastikan pesan sudah dites ke nomor sendiri terlebih dahulu.`,
      progSend: (i, t, nama, hp) => `Mengirim (${i}/${t}): ${nama} (${hp})...`,
      stStop: 'Dihentikan',
      stDone: 'Selesai',
      progEnd: (st, ok, err, t) => `${st} — Berhasil: ${ok}, Gagal: ${err} dari ${t} pelanggan.`,
      flashEnd: (st, ok, err) => `📢 Blast WA ${st}: ${ok} terkirim, ${err} gagal`,
      samplePromo: '[Isi promosi Anda akan tampil di sini]',
      tpl: (nama, toko, isi) =>
        `Yth. Bapak/Ibu ${nama},\n\n` +
        `Salam hangat dari *${toko}*.\n` +
        `Terima kasih telah mempercayakan kebutuhan jam tangan serta perawatan arloji Anda kepada kami.\n\n` +
        `Sebagai bentuk apresiasi bagi pelanggan setia, kami menginformasikan penawaran spesial berikut:\n\n` +
        `✨ *INFORMASI PROMO* ✨\n${isi}\n\n` +
        `Apabila Bapak/Ibu memerlukan informasi lebih lanjut atau ingin berkonsultasi mengenai perawatan jam tangan, silakan membalas pesan ini atau berkunjung langsung ke toko kami.\n\n` +
        `Hormat kami,\n*${toko}*`
    },
    en: {
      btnFloat: '📢 WA Promo Blast',
      title: '📢 Official WA Promo Blast',
      sub: 'Owner Only • Customer names are fetched automatically from database',
      lblIsi: 'Promotion Content (Filled by Owner):',
      phIsi: 'Example: Enjoy 15% off Seiko & Alba watches plus free water-resistance check until Dec 31, 2026.',
      lblPrev: 'Official Message Preview:',
      lblTest: 'Test Send to Your Own Number First:',
      btnTest: 'Send Test',
      btnSending: 'Sending...',
      lblTarget: 'Target Customers',
      btnAll: 'Select All',
      btnClear: 'Clear',
      phCari: 'Search name / phone...',
      noteDelay: '⏱️ Random 5–9s delay per message to keep your WA number safe. Recommended max 40–50 per session.',
      btnStop: '⏹ Stop',
      btnStart: '🚀 Start WA Blast',
      emptyCust: 'No customers with a valid WA number found.',
      errToken: 'Fonnte token is not configured in Settings.',
      errNoIsi: 'Please enter your promotion message first.',
      errNoHp: 'Please enter a valid test WA number.',
      errNoTarget: 'Select at least 1 customer.',
      okTest: (hp) => '✅ Test message sent to ' + hp,
      errTest: (m) => '❌ Test send failed: ' + m,
      confirmClose: 'Blast is still running. Are you sure you want to stop and close?',
      confirmStart: (n) => `Send official WA Promo to ${n} customer(s)?\n\nPlease make sure you have tested the message on your own number first.`,
      progSend: (i, t, nama, hp) => `Sending (${i}/${t}): ${nama} (${hp})...`,
      stStop: 'Stopped',
      stDone: 'Completed',
      progEnd: (st, ok, err, t) => `${st} — Sent: ${ok}, Failed: ${err} out of ${t} customer(s).`,
      flashEnd: (st, ok, err) => `📢 WA Blast ${st}: ${ok} sent, ${err} failed`,
      samplePromo: '[Your promotion details will appear here]',
      tpl: (nama, toko, isi) =>
        `Dear ${nama},\n\n` +
        `Warm greetings from *${toko}*.\n` +
        `Thank you for trusting us with your timepiece and watch care needs.\n\n` +
        `As a token of appreciation for our valued customers, we are pleased to share this special offer:\n\n` +
        `✨ *SPECIAL PROMOTION* ✨\n${isi}\n\n` +
        `Should you need further information or wish to consult regarding watch care, feel free to reply to this message or visit our store.\n\n` +
        `Best regards,\n*${toko}*`
    },
    zh: {
      btnFloat: '📢 WA 促销群发',
      title: '📢 官方 WhatsApp 促销群发',
      sub: '仅限店主 • 客户姓名自动从数据库获取',
      lblIsi: '促销内容（由店主填写）：',
      phIsi: '例如：即日起至2026年12月31日，选购精工/雅柏手表享85折优惠，并赠送免费防水检测。',
      lblPrev: '官方消息预览：',
      lblTest: '先发送到自己的号码进行测试：',
      btnTest: '测试发送',
      btnSending: '发送中...',
      lblTarget: '目标客户',
      btnAll: '全选',
      btnClear: '清空',
      phCari: '搜索姓名/手机号...',
      noteDelay: '⏱️ 每条消息随机间隔 5–9 秒，保护 WA 账号安全。建议每次最多发送 40–50 位客户。',
      btnStop: '⏹ 停止',
      btnStart: '🚀 开始群发',
      emptyCust: '暂无有效 WhatsApp 号码的客户。',
      errToken: '尚未在设置中配置 Fonnte 令牌。',
      errNoIsi: '请先填写促销内容。',
      errNoHp: '请输入有效的测试号码。',
      errNoTarget: '请至少选择 1 位客户。',
      okTest: (hp) => '✅ 测试消息已发送至 ' + hp,
      errTest: (m) => '❌ 测试发送失败：' + m,
      confirmClose: '群发仍在进行中，确定要停止并关闭吗？',
      confirmStart: (n) => `确定向 ${n} 位客户发送官方促销消息吗？\n\n请先确保已用自己的号码测试过消息内容。`,
      progSend: (i, t, nama, hp) => `正在发送 (${i}/${t})：${nama} (${hp})...`,
      stStop: '已停止',
      stDone: '已完成',
      progEnd: (st, ok, err, t) => `${st} — 成功：${ok}，失败：${err}（共 ${t} 位客户）。`,
      flashEnd: (st, ok, err) => `📢 WA 群发${st}：成功 ${ok}，失败 ${err}`,
      samplePromo: '[您的促销内容将显示在此处]',
      tpl: (nama, toko, isi) =>
        `尊敬的 ${nama} 您好，\n\n` +
        `来自 *${toko}* 的诚挚问候。\n` +
        `感谢您一直以来对本店手表选购与专业保养服务的信任。\n\n` +
        `为回馈尊贵客户，特向您奉上以下专属优惠：\n\n` +
        `✨ *专属促销资讯* ✨\n${isi}\n\n` +
        `如需了解更多详情或咨询手表保养服务，欢迎直接回复本消息或莅临本店。\n\n` +
        `此致敬礼，\n*${toko}*`
    }
  };

  const _lang = () => localStorage.getItem('ta_lang') || 'id';
  const _t = (k) => (T_BL[_lang()] || T_BL.id)[k];

  let sedangKirim = false;
  let stopBlast = false;

  const escHtml = (s) => String(s || '').replace(/[&<>"']/g, m => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[m]));

  function normalisasiHp(hp) {
    let d = String(hp || '').replace(/\D/g, '');
    if (d.startsWith('0')) d = '62' + d.slice(1);
    else if (d.startsWith('8')) d = '62' + d;
    return d;
  }

  function ambilDaftarPelangganValid() {
    const sumber = (typeof db !== 'undefined' && Array.isArray(db.pelanggan)) ? db.pelanggan : [];
    const unik = new Map();
    sumber.forEach(p => {
      const hp = normalisasiHp(p.telp || p.hp || '');
      if (hp.length < 10) return;
      if (!unik.has(hp)) {
        unik.set(hp, { nama: (p.nama || 'Pelanggan').trim(), hp });
      }
    });
    return Array.from(unik.values()).sort((a, b) => a.nama.localeCompare(b.nama));
  }

  function susunPesanResmi(namaPelanggan, isiPromo) {
    const tokoObj = (typeof getToko === 'function') ? getToko() : {};
    const namaToko = tokoObj.nama_toko || tokoObj.nama || 'Toko Jam & Service';
    const isi = (isiPromo || _t('samplePromo')).trim();
    const defNama = typeof t3 === 'function' ? t3('Pelanggan', 'Customer', '客户') : 'Pelanggan';
    const nama = (namaPelanggan || defNama).trim();
    return _t('tpl')(nama, namaToko, isi);
  }

  async function kirimViaFonnte(targetHp, pesan) {
    const nomor = String(targetHp || '').replace(/\D/g, '');
    if (nomor.length < 9) {
      throw new Error(typeof t3 === 'function' ? t3('Nomor HP tidak valid', 'Invalid phone number', '电话号码无效') : 'Nomor HP tidak valid');
    }

    const { data, error } = await supabaseClient.functions.invoke('kirim-notif-aman', {
      body: { channel: 'wa', target: nomor, message: pesan }
    });
    if (error) {
      throw new Error(error.message || (typeof t3 === 'function' ? t3('Gagal menghubungi Server WA', 'Failed to reach WA server', '无法连接 WA 服务器') : 'Gagal menghubungi Server WA'));
    }
    if (!data || data.ok === false) {
      throw new Error(data?.error || data?.data?.reason || (typeof t3 === 'function' ? t3('Gagal mengirim via Fonnte', 'Fonnte error', 'Fonnte 发送失败') : 'Fonnte error'));
    }
    return data;
  }

  function buatModalBlast() {
    const lama = document.getElementById('modalBlastWaPromo');
    if (lama) lama.remove();

    const modal = document.createElement('div');
    modal.id = 'modalBlastWaPromo';
    modal.style.cssText = 'display:none;position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,0.6);align-items:center;justify-content:center;padding:14px;';
    modal.innerHTML = `
      <div style="background:#fff;width:100%;max-width:780px;max-height:92vh;overflow-y:auto;border-radius:14px;box-shadow:0 20px 50px rgba(0,0,0,0.25);padding:18px;font-family:inherit;">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e2e8f0;padding-bottom:10px;margin-bottom:14px;">
          <div>
            <h3 style="margin:0;font-size:17px;color:#0f172a;">${_t('title')}</h3>
            <div style="font-size:12px;color:#64748b;">${_t('sub')}</div>
          </div>
          <button type="button" id="btnTutupBlast" style="border:none;background:#f1f5f9;color:#334155;border-radius:8px;padding:6px 12px;font-weight:700;cursor:pointer;">✕</button>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px;">
          <div>
            <label style="display:block;font-weight:700;font-size:13px;margin-bottom:5px;color:#1e293b;">${_t('lblIsi')}</label>
            <textarea id="blastIsiPromo" rows="5" placeholder="${escHtml(_t('phIsi'))}" style="width:100%;box-sizing:border-box;padding:10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;font-family:inherit;"></textarea>

            <label style="display:block;font-weight:700;font-size:13px;margin:12px 0 5px;color:#1e293b;">${_t('lblPrev')}</label>
            <pre id="blastPreview" style="white-space:pre-wrap;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:10px;font-size:12px;color:#14532d;margin:0;max-height:220px;overflow-y:auto;font-family:inherit;line-height:1.45;"></pre>

            <div style="margin-top:12px;padding:10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
              <label style="display:block;font-weight:700;font-size:12px;margin-bottom:4px;color:#334155;">${_t('lblTest')}</label>
              <div style="display:flex;gap:6px;">
                <input id="blastTestHp" type="text" placeholder="0813xxxxxxxx" style="flex:1;padding:7px 9px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;">
                <button type="button" id="btnBlastTest" style="padding:7px 12px;background:#0284c7;color:#fff;border:none;border-radius:6px;font-weight:600;font-size:12px;cursor:pointer;">${_t('btnTest')}</button>
              </div>
            </div>
          </div>

          <div style="display:flex;flex-direction:column;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <label style="font-weight:700;font-size:13px;color:#1e293b;">${_t('lblTarget')} (<span id="blastCountDipilih">0</span>/<span id="blastCountTotal">0</span>)</label>
              <div style="display:flex;gap:6px;">
                <button type="button" id="btnBlastPilihSemua" style="font-size:11px;padding:3px 8px;border:1px solid #cbd5e1;background:#f8fafc;border-radius:5px;cursor:pointer;">${_t('btnAll')}</button>
                <button type="button" id="btnBlastBatalSemua" style="font-size:11px;padding:3px 8px;border:1px solid #cbd5e1;background:#f8fafc;border-radius:5px;cursor:pointer;">${_t('btnClear')}</button>
              </div>
            </div>
            <input id="blastCariCust" type="text" placeholder="${escHtml(_t('phCari'))}" style="width:100%;box-sizing:border-box;padding:7px 9px;border:1px solid #cbd5e1;border-radius:6px;font-size:12.5px;margin-bottom:8px;">
            <div id="blastListCust" style="flex:1;min-height:240px;max-height:320px;overflow-y:auto;border:1px solid #e2e8f0;border-radius:8px;padding:6px;background:#fff;"></div>
            <div style="font-size:11px;color:#64748b;margin-top:6px;">${_t('noteDelay')}</div>
          </div>
        </div>

        <div id="blastProgressWrap" style="display:none;margin-top:14px;padding:10px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;">
          <div id="blastProgressText" style="font-size:12.5px;font-weight:700;color:#1e40af;margin-bottom:6px;">...</div>
          <div style="height:8px;background:#dbeafe;border-radius:99px;overflow:hidden;">
            <div id="blastProgressBar" style="height:100%;width:0%;background:#2563eb;transition:width 0.3s;"></div>
          </div>
        </div>

        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;padding-top:12px;border-top:1px solid #e2e8f0;">
          <button type="button" id="btnBlastStop" style="display:none;padding:9px 16px;background:#dc2626;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;">${_t('btnStop')}</button>
          <button type="button" id="btnBlastMulai" style="padding:9px 18px;background:#16a34a;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;">${_t('btnStart')}</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const elIsi = document.getElementById('blastIsiPromo');
    const elPrev = document.getElementById('blastPreview');
    const elList = document.getElementById('blastListCust');
    const elCari = document.getElementById('blastCariCust');

    function updatePreview() {
      const checked = elList.querySelector('input[type="checkbox"]:checked');
      const contohNama = checked ? checked.dataset.nama : 'Budi Santoso';
      elPrev.textContent = susunPesanResmi(contohNama, elIsi.value);
    }

    function updateCounter() {
      const semua = elList.querySelectorAll('input[type="checkbox"]');
      const dipilih = elList.querySelectorAll('input[type="checkbox"]:checked');
      document.getElementById('blastCountTotal').textContent = semua.length;
      document.getElementById('blastCountDipilih').textContent = dipilih.length;
      updatePreview();
    }

    function renderDaftar() {
      const daftar = ambilDaftarPelangganValid();
      if (!daftar.length) {
        elList.innerHTML = `<div style="padding:16px;text-align:center;color:#94a3b8;font-size:12.5px;">${_t('emptyCust')}</div>`;
        updateCounter();
        return;
      }
      elList.innerHTML = daftar.map((p, idx) => `
        <label class="blast-row" data-cari="${escHtml((p.nama + ' ' + p.hp).toLowerCase())}" style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-bottom:1px solid #f1f5f9;cursor:pointer;font-size:12.5px;">
          <input type="checkbox" checked data-nama="${escHtml(p.nama)}" data-hp="${escHtml(p.hp)}" style="width:15px;height:15px;">
          <span style="flex:1;font-weight:600;color:#0f172a;">${idx + 1}. ${escHtml(p.nama)}</span>
          <span style="color:#64748b;font-size:11.5px;">${escHtml(p.hp)}</span>
        </label>
      `).join('');
      elList.querySelectorAll('input[type="checkbox"]').forEach(cb => cb.addEventListener('change', updateCounter));
      updateCounter();
    }

    elIsi.addEventListener('input', updatePreview);
    elCari.addEventListener('input', () => {
      const q = elCari.value.toLowerCase().trim();
      elList.querySelectorAll('.blast-row').forEach(r => {
        r.style.display = (!q || r.dataset.cari.includes(q)) ? 'flex' : 'none';
      });
    });

    document.getElementById('btnBlastPilihSemua').onclick = () => {
      elList.querySelectorAll('.blast-row').forEach(r => {
        if (r.style.display !== 'none') r.querySelector('input').checked = true;
      });
      updateCounter();
    };
    document.getElementById('btnBlastBatalSemua').onclick = () => {
      elList.querySelectorAll('input[type="checkbox"]').forEach(cb => { cb.checked = false; });
      updateCounter();
    };

    document.getElementById('btnTutupBlast').onclick = () => {
      if (sedangKirim && !confirm(_t('confirmClose'))) return;
      stopBlast = true;
      modal.style.display = 'none';
    };

    document.getElementById('btnBlastTest').onclick = async () => {
      const isi = elIsi.value.trim();
      const hpTest = normalisasiHp(document.getElementById('blastTestHp').value);
      if (!isi) return alert(_t('errNoIsi'));
      if (hpTest.length < 10) return alert(_t('errNoHp'));
      const btn = document.getElementById('btnBlastTest');
      btn.disabled = true; btn.textContent = _t('btnSending');
      try {
        await kirimViaFonnte(hpTest, susunPesanResmi('Owner (Test)', isi));
        if (typeof flash === 'function') flash(_t('okTest')(hpTest));
        else alert(_t('okTest')(hpTest));
      } catch (e) {
        alert(_t('errTest')(e.message));
      } finally {
        btn.disabled = false; btn.textContent = _t('btnTest');
      }
    };

    document.getElementById('btnBlastStop').onclick = () => { stopBlast = true; };

    document.getElementById('btnBlastMulai').onclick = async () => {
      const isi = elIsi.value.trim();
      if (!isi) return alert(_t('errNoIsi'));
      const target = Array.from(elList.querySelectorAll('input[type="checkbox"]:checked')).map(cb => ({
        nama: cb.dataset.nama,
        hp: cb.dataset.hp
      }));
      if (!target.length) return alert(_t('errNoTarget'));
      if (!confirm(_t('confirmStart')(target.length))) return;

      sedangKirim = true;
      stopBlast = false;
      const btnMulai = document.getElementById('btnBlastMulai');
      const btnStop = document.getElementById('btnBlastStop');
      const wrapProg = document.getElementById('blastProgressWrap');
      const txtProg = document.getElementById('blastProgressText');
      const barProg = document.getElementById('blastProgressBar');

      btnMulai.disabled = true;
      btnStop.style.display = 'inline-block';
      wrapProg.style.display = 'block';

      let sukses = 0, gagal = 0;
      for (let i = 0; i < target.length; i++) {
        if (stopBlast) break;
        const p = target[i];
        txtProg.textContent = _t('progSend')(i + 1, target.length, p.nama, p.hp);
        try {
          await kirimViaFonnte(p.hp, susunPesanResmi(p.nama, isi));
          sukses++;
        } catch (err) {
          console.error('Blast gagal:', p.hp, err);
          gagal++;
        }
        barProg.style.width = Math.round(((i + 1) / target.length) * 100) + '%';

        if (i < target.length - 1 && !stopBlast) {
          const jedaMs = 5000 + Math.floor(Math.random() * 4000);
          await new Promise(r => setTimeout(r, jedaMs));
        }
      }

      sedangKirim = false;
      btnMulai.disabled = false;
      btnStop.style.display = 'none';
      const statusAkhir = stopBlast ? _t('stStop') : _t('stDone');
      txtProg.textContent = _t('progEnd')(statusAkhir, sukses, gagal, target.length);
      if (typeof catatLog === 'function') {
        catatLog('BLAST_WA', `Blast WA Promo (${statusAkhir}): ${sukses} OK, ${gagal} fail`);
      }
      if (typeof flash === 'function') flash(_t('flashEnd')(statusAkhir, sukses, gagal));
    };

    modal._refreshDaftar = renderDaftar;
  }

  function bukaModalBlast() {
    buatModalBlast();
    const m = document.getElementById('modalBlastWaPromo');
    m._refreshDaftar();
    m.style.display = 'flex';
  }

  function pasangTombolBlastPemilik() {
    const isOwner = (typeof isPemilik === 'function' && isPemilik());
    let btn = document.getElementById('btnMenuBlastWaPromo');

    if (!isOwner) {
      if (btn) btn.remove();
      return;
    }
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'btnMenuBlastWaPromo';
      btn.type = 'button';
      btn.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:999;padding:10px 15px;border-radius:999px;border:none;background:#15803d;color:#fff;font-weight:700;font-size:13px;box-shadow:0 6px 18px rgba(21,128,61,0.35);cursor:pointer;';
      btn.onclick = bukaModalBlast;
      document.body.appendChild(btn);
    }
    btn.textContent = _t('btnFloat');
  }

  setInterval(pasangTombolBlastPemilik, 1500);
})();

// === KELOLA PROMO / DISKON KATALOG & POS (KHUSUS PEMILIK - ID / EN / ZH) ===
(function () {
  if (window._promoManagerLoaded) return;
  window._promoManagerLoaded = true;

  const T_PR = {
    id: {
      btnFloat: '🏷️ Promo Katalog',
      title: '🏷️ Kelola Diskon Katalog & POS',
      sub: 'Ketik % atau Harga Promo (saling hitung otomatis) • Berlaku di Katalog & Kasir POS',
      phCari: 'Cari nama jam atau merek...',
      tabAll: 'Semua Produk',
      tabPromo: '🔥 Sedang Promo',
      lblNormal: 'Normal',
      lblPct: 'Diskon (%)',
      lblPrice: 'Harga Promo (Rp)',
      lblEnd: 'Sampai Tgl (opsional)',
      btnSave: 'Simpan',
      btnOff: 'Matikan',
      okSave: '✅ Promo berhasil disimpan',
      okOff: 'Promo dimatikan',
      errSave: 'Gagal simpan promo: ',
      errPrice: 'Harga promo harus lebih kecil dari harga normal.',
      empty: 'Produk tidak ditemukan.'
    },
    en: {
      btnFloat: '🏷️ Catalog Promo',
      title: '🏷️ Manage Catalog & POS Discounts',
      sub: 'Type % or Promo Price (auto-sync) • Applies to Catalog & POS',
      phCari: 'Search watch name or brand...',
      tabAll: 'All Products',
      tabPromo: '🔥 Active Promos',
      lblNormal: 'Normal',
      lblPct: 'Discount (%)',
      lblPrice: 'Promo Price (Rp)',
      lblEnd: 'Valid Until (optional)',
      btnSave: 'Save',
      btnOff: 'Turn Off',
      okSave: '✅ Promo saved',
      okOff: 'Promo removed',
      errSave: 'Failed to save promo: ',
      errPrice: 'Promo price must be lower than normal price.',
      empty: 'No products found.'
    },
    zh: {
      btnFloat: '🏷️ 目录促销',
      title: '🏷️ 管理目录与收银台折扣',
      sub: '输入百分比或促销价（自动换算）• 同步生效于目录与收银台',
      phCari: '搜索手表名称或品牌...',
      tabAll: '全部产品',
      tabPromo: '🔥 促销中',
      lblNormal: '原价',
      lblPct: '折扣 (%)',
      lblPrice: '促销价 (Rp)',
      lblEnd: '截止日期（选填）',
      btnSave: '保存',
      btnOff: '关闭',
      okSave: '✅ 促销已保存',
      okOff: '促销已关闭',
      errSave: '保存促销失败：',
      errPrice: '促销价必须低于原价。',
      empty: '未找到产品。'
    }
  };

  const _lang = () => localStorage.getItem('ta_lang') || 'id';
  const _t = (k) => (T_PR[_lang()] || T_PR.id)[k];
  const esc = (s) => String(s || '').replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
  const rp = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

  function isPromoAktif(p) {
    const today = new Date().toLocaleDateString('en-CA');
    if (p.promo_sampai && p.promo_sampai < today) return false;
    const normal = Number(p.harga_jual || 0);
    return (Number(p.harga_promo || 0) > 0 && Number(p.harga_promo) < normal) ||
           (Number(p.diskon_persen || 0) > 0 && Number(p.diskon_persen) < 100);
  }

  function bukaModalPromo() {
    const lama = document.getElementById('modalKelolaPromo');
    if (lama) lama.remove();

    let modeFilter = 'all';
    const modal = document.createElement('div');
    modal.id = 'modalKelolaPromo';
    modal.style.cssText = 'display:flex;position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,0.6);align-items:center;justify-content:center;padding:14px;';
    modal.innerHTML = `
      <div style="background:#fff;width:100%;max-width:760px;max-height:90vh;display:flex;flex-direction:column;border-radius:14px;box-shadow:0 20px 50px rgba(0,0,0,0.25);padding:16px;font-family:inherit;">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e2e8f0;padding-bottom:10px;margin-bottom:10px;">
          <div>
            <h3 style="margin:0;font-size:16px;color:#0f172a;">${_t('title')}</h3>
            <div style="font-size:12px;color:#64748b;">${_t('sub')}</div>
          </div>
          <button type="button" id="btnTutupPromo" style="border:none;background:#f1f5f9;color:#334155;border-radius:8px;padding:6px 12px;font-weight:700;cursor:pointer;">✕</button>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <input id="promoCari" type="text" placeholder="${esc(_t('phCari'))}" style="flex:1;min-width:180px;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;">
          <button type="button" id="tabPromoAll" style="padding:7px 12px;border-radius:8px;border:1px solid #0f172a;background:#0f172a;color:#fff;font-size:12px;font-weight:700;cursor:pointer;">${_t('tabAll')}</button>
          <button type="button" id="tabPromoOnly" style="padding:7px 12px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;color:#0f172a;font-size:12px;font-weight:700;cursor:pointer;">${_t('tabPromo')}</button>
        </div>
        <div id="promoListWrap" style="flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding-right:2px;"></div>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById('btnTutupPromo').onclick = () => modal.remove();
    const elCari = document.getElementById('promoCari');
    const elList = document.getElementById('promoListWrap');
    const btnAll = document.getElementById('tabPromoAll');
    const btnOnly = document.getElementById('tabPromoOnly');

    function updateTabStyle() {
      btnAll.style.background = modeFilter === 'all' ? '#0f172a' : '#fff';
      btnAll.style.color = modeFilter === 'all' ? '#fff' : '#0f172a';
      btnOnly.style.background = modeFilter === 'promo' ? '#dc2626' : '#fff';
      btnOnly.style.color = modeFilter === 'promo' ? '#fff' : '#0f172a';
      btnOnly.style.borderColor = modeFilter === 'promo' ? '#dc2626' : '#cbd5e1';
    }

    function renderList() {
      const q = (elCari.value || '').toLowerCase().trim();
      const sumber = (typeof db !== 'undefined' && Array.isArray(db.produk)) ? db.produk : [];
      const items = sumber.filter(p => {
        if (modeFilter === 'promo' && !isPromoAktif(p)) return false;
        if (q && !((p.nama || '') + ' ' + (p.merek || '')).toLowerCase().includes(q)) return false;
        return true;
      }).sort((a, b) => (isPromoAktif(b) - isPromoAktif(a)) || (a.nama || '').localeCompare(b.nama || ''));

      if (!items.length) {
        elList.innerHTML = `<div style="text-align:center;padding:28px;color:#94a3b8;font-size:13px;">${_t('empty')}</div>`;
        return;
      }

      elList.innerHTML = items.map(p => {
        const normal = Number(p.harga_jual || 0);
        const aktif = isPromoAktif(p);
        const pctVal = Number(p.diskon_persen || 0) > 0 ? Number(p.diskon_persen)
          : (Number(p.harga_promo || 0) > 0 && normal > 0 ? Number((((normal - p.harga_promo) / normal) * 100).toFixed(1)) : '');
        const hpVal = Number(p.harga_promo || 0) > 0 ? Number(p.harga_promo)
          : (pctVal > 0 ? Math.round(normal * (100 - pctVal) / 100) : '');
        return `
          <div class="pr-row" data-id="${esc(p.id)}" data-normal="${normal}" style="border:1px solid ${aktif ? '#fca5a5' : '#e2e8f0'};background:${aktif ? '#fef2f2' : '#fff'};border-radius:10px;padding:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
              <div style="font-weight:700;font-size:13px;color:#0f172a;">
                ${esc(p.nama)} ${aktif ? `<span style="background:#dc2626;color:#fff;font-size:10.5px;padding:2px 6px;border-radius:99px;margin-left:4px;">-${Math.round(pctVal || 0)}%</span>` : ''}
              </div>
              <div style="font-size:12px;color:#475569;white-space:nowrap;">${_t('lblNormal')}: <b>${rp(normal)}</b></div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(115px,1fr));gap:6px;align-items:end;">
              <div>
                <div style="font-size:11px;color:#64748b;margin-bottom:2px;">${_t('lblPct')}</div>
                <input type="number" step="0.5" min="0" max="99" class="pr-pct" value="${pctVal}" placeholder="0" style="width:100%;box-sizing:border-box;padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:12.5px;">
              </div>
              <div>
                <div style="font-size:11px;color:#64748b;margin-bottom:2px;">${_t('lblPrice')}</div>
                <input type="number" min="0" class="pr-hp" value="${hpVal}" placeholder="${normal}" style="width:100%;box-sizing:border-box;padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:12.5px;">
              </div>
              <div>
                <div style="font-size:11px;color:#64748b;margin-bottom:2px;">${_t('lblEnd')}</div>
                <input type="date" class="pr-end" value="${esc(p.promo_sampai || '')}" style="width:100%;box-sizing:border-box;padding:5px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;">
              </div>
              <div style="display:flex;gap:5px;">
                <button type="button" class="pr-save" style="flex:1;padding:7px 8px;background:#16a34a;color:#fff;border:none;border-radius:6px;font-weight:700;font-size:12px;cursor:pointer;">${_t('btnSave')}</button>
                ${aktif ? `<button type="button" class="pr-off" style="padding:7px 8px;background:#e2e8f0;color:#334155;border:none;border-radius:6px;font-weight:700;font-size:12px;cursor:pointer;">${_t('btnOff')}</button>` : ''}
              </div>
            </div>
          </div>
        `;
      }).join('');

      // Sinkronisasi 2 arah (% <-> Harga Promo) + Simpan
      elList.querySelectorAll('.pr-row').forEach(row => {
        const id = row.dataset.id;
        const normal = Number(row.dataset.normal || 0);
        const inpPct = row.querySelector('.pr-pct');
        const inpHp = row.querySelector('.pr-hp');
        const inpEnd = row.querySelector('.pr-end');

        inpPct.addEventListener('input', () => {
          const pct = parseFloat(inpPct.value);
          if (!isNaN(pct) && pct > 0 && pct < 100 && normal > 0) {
            inpHp.value = Math.round(normal * (100 - pct) / 100);
          } else if (!inpPct.value || pct <= 0) {
            inpHp.value = '';
          }
        });

        inpHp.addEventListener('input', () => {
          const hp = parseFloat(inpHp.value);
          if (!isNaN(hp) && hp > 0 && hp < normal && normal > 0) {
            inpPct.value = Number((((normal - hp) / normal) * 100).toFixed(1));
          } else if (!inpHp.value || hp <= 0) {
            inpPct.value = '';
          }
        });

        row.querySelector('.pr-save').onclick = async () => {
          const pct = parseFloat(inpPct.value) || 0;
          const hp = parseFloat(inpHp.value) || 0;
          const end = inpEnd.value || null;
          if (hp > 0 && hp >= normal) return alert(_t('errPrice'));
          const payload = {
            diskon_persen: pct > 0 && pct < 100 ? pct : 0,
            harga_promo: hp > 0 && hp < normal ? hp : null,
            promo_sampai: (pct > 0 || hp > 0) ? end : null
          };
          try {
            const { error } = await supabaseClient.from('produk').update(payload).eq('id', id);
            if (error) throw error;
            const p = db.produk.find(x => x.id === id);
            if (p) Object.assign(p, payload);
            if (typeof flash === 'function') flash(_t('okSave'));
            renderList();
          } catch (e) {
            alert(_t('errSave') + (e.message || e));
          }
        };

        const btnOff = row.querySelector('.pr-off');
        if (btnOff) {
          btnOff.onclick = async () => {
            const payload = { diskon_persen: 0, harga_promo: null, promo_sampai: null };
            try {
              const { error } = await supabaseClient.from('produk').update(payload).eq('id', id);
              if (error) throw error;
              const p = db.produk.find(x => x.id === id);
              if (p) Object.assign(p, payload);
              if (typeof flash === 'function') flash(_t('okOff'));
              renderList();
            } catch (e) {
              alert(_t('errSave') + (e.message || e));
            }
          };
        }
      });
    }

    elCari.addEventListener('input', renderList);
    btnAll.onclick = () => { modeFilter = 'all'; updateTabStyle(); renderList(); };
    btnOnly.onclick = () => { modeFilter = 'promo'; updateTabStyle(); renderList(); };
    updateTabStyle();
    renderList();
  }

  function pasangTombolPromo() {
    const isOwner = (typeof isPemilik === 'function' && isPemilik());
    let btn = document.getElementById('btnMenuKelolaPromo');
    if (!isOwner) {
      if (btn) btn.remove();
      return;
    }
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'btnMenuKelolaPromo';
      btn.type = 'button';
      btn.style.cssText = 'position:fixed;right:16px;bottom:62px;z-index:999;padding:10px 15px;border-radius:999px;border:none;background:#dc2626;color:#fff;font-weight:700;font-size:13px;box-shadow:0 6px 18px rgba(220,38,38,0.35);cursor:pointer;';
      btn.onclick = bukaModalPromo;
      document.body.appendChild(btn);
    }
    btn.textContent = _t('btnFloat');
  }

  setInterval(pasangTombolPromo, 1500);
})();

// === AUTO-I18N OBSERVER (OTOMATIS TERJEMAHKAN DOM DINAMIS, PLACEHOLDER & FLASH) ===
(function () {
  if (window._autoI18nObserverInit) return;
  window._autoI18nObserverInit = true;

  function getLang() {
    const raw = (localStorage.getItem('ta_lang') || 'id').toLowerCase();
    return raw.startsWith('zh') ? 'zh' : (raw.startsWith('en') ? 'en' : 'id');
  }

  function cariTerjemahan(teks, lang) {
    if (!teks || lang === 'id') return teks;
    const trimmed = String(teks).trim();
    if (!trimmed) return teks;
    if (typeof window.terjemahkanTeks === 'function') {
      return window.terjemahkanTeks(trimmed, lang);
    }
    if (typeof I18N_DICT !== 'undefined' && I18N_DICT[trimmed]?.[lang]) {
      return I18N_DICT[trimmed][lang];
    }
    return teks;
  }

    let sedangJalan = false;
  let timer = null;
  const obs = new MutationObserver(() => {
    if (sedangJalan) return;
    clearTimeout(timer);
    timer = setTimeout(() => sapuRoot(document.body), 80);
  });

  function sapuRoot(root) {
    if (sedangJalan || !root) return;
    sedangJalan = true;
    obs.disconnect(); // Hentikan pantauan sementara saat menyapu agar tidak loop
    try {
      const lang = getLang();

      // 1. Sapu semua Text Node
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
      let node;
      while ((node = walker.nextNode())) {
        const p = node.parentElement;
        if (!p) continue;
        if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'CODE', 'PRE'].includes(p.tagName)) continue;
        if (p.closest('[id^="btnLang_"], [contenteditable="true"], .psc-filter-bar')) continue;

        if (node._i18nAutoBase === undefined) {
          node._i18nAutoBase = node.nodeValue;
        }
        const base = node._i18nAutoBase;
        const trimmed = base.trim();
        if (!trimmed) continue;

        if (lang === 'id') {
          if (node.nodeValue !== base) node.nodeValue = base;
          continue;
        }

        const hasil = cariTerjemahan(trimmed, lang);
        if (hasil && hasil !== trimmed) {
          const baru = base.replace(trimmed, hasil);
          if (node.nodeValue !== baru) node.nodeValue = baru;
        }
      }

      // 2. Sapu atribut placeholder & title
      const els = root.querySelectorAll ? root.querySelectorAll('[placeholder], [title]') : [];
      els.forEach(el => {
        if (el.closest('[id^="btnLang_"], .psc-filter-bar')) return;

        if (el.hasAttribute('placeholder')) {
          if (el.dataset.i18nPh === undefined) el.dataset.i18nPh = el.getAttribute('placeholder') || '';
          const origPh = el.dataset.i18nPh;
          const targetPh = lang === 'id' ? origPh : cariTerjemahan(origPh, lang);
          if (el.getAttribute('placeholder') !== targetPh) el.setAttribute('placeholder', targetPh);
        }

        if (el.hasAttribute('title')) {
          if (el.dataset.i18nTitle === undefined) el.dataset.i18nTitle = el.getAttribute('title') || '';
          const origT = el.dataset.i18nTitle;
          const targetT = lang === 'id' ? origT : cariTerjemahan(origT, lang);
          if (el.getAttribute('title') !== targetT) el.setAttribute('title', targetT);
        }
      });
    } finally {
      sedangJalan = false;
      obs.observe(document.body, { childList: true, subtree: true }); // Aktifkan lagi setelah selesai
    }
  }

  // 3. Otomatis terjemahkan pop-up window.flash() dari I18N_DICT
  function pasangHookFlash() {
    if (typeof window.flash !== 'function' || window._flashAutoI18nHooked) return;
    window._flashAutoI18nHooked = true;
    const _origFlash = window.flash;
    window.flash = function (msg, tipe) {
      const lang = getLang();
      const teks = lang === 'id' ? msg : cariTerjemahan(String(msg || ''), lang);
      return _origFlash.call(this, teks, tipe);
    };
  }

  function mulai() {
    pasangHookFlash();
    sapuRoot(document.body);
    obs.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mulai);
  } else {
    mulai();
  }

  // Jalankan ulang saat ganti bahasa
  document.addEventListener('click', e => {
    if (e.target && e.target.closest('[id^="btnLang_"]')) {
      setTimeout(() => sapuRoot(document.body), 80);
    }
  });
})();

// === STATUS KUOTA WHATSAPP (FONNTE) — KHUSUS PEMILIK DI SETTING → SISTEM & AUDIT ===
(function () {
  if (window._kuotaFonnteLoaded) return;
  window._kuotaFonnteLoaded = true;

  function teksFnt() {
    const lang = (localStorage.getItem('ta_lang') || 'id').toLowerCase();
    if (lang.startsWith('zh')) {
      return {
        judul: '📲 WhatsApp 额度状态 (Fonnte)',
        btn: '🔄 检查额度',
        loading: '正在读取...',
        belum: '点击“检查额度”查看 Fonnte 剩余消息额度与设备连接状态。',
        sisa: '剩余消息额度',
        pesan: '条消息',
        konek: '🟢 已连接',
        putus: '🔴 未连接',
        nomor: '绑定号码',
        paket: '当前套餐',
        terkirim: '已发消息',
        exp: '有效期至',
        dicek: '最后检查',
        gagal: '检查失败：'
      };
    }
    if (lang.startsWith('en')) {
      return {
        judul: '📲 WhatsApp Gateway Quota (Fonnte)',
        btn: '🔄 Check Quota',
        loading: 'Checking...',
        belum: 'Tap "Check Quota" to view live Fonnte message quota & device connection status.',
        sisa: 'Remaining Quota',
        pesan: 'messages',
        konek: '🟢 Connected',
        putus: '🔴 Disconnected',
        nomor: 'Device Number',
        paket: 'Package',
        terkirim: 'Messages Sent',
        exp: 'Valid Until',
        dicek: 'Last checked',
        gagal: 'Failed to check: '
      };
    }
    return {
      judul: '📲 Status Kuota WhatsApp (Fonnte)',
      btn: '🔄 Cek Kuota',
      loading: 'Mengambil data...',
      belum: 'Klik "Cek Kuota" untuk melihat sisa kuota pesan & status koneksi WA Fonnte secara langsung.',
      sisa: 'Sisa Kuota',
      pesan: 'pesan',
      konek: '🟢 Terhubung',
      putus: '🔴 Terputus',
      nomor: 'Nomor WA',
      paket: 'Paket',
      terkirim: 'Pesan Terkirim',
      exp: 'Masa Aktif',
      dicek: 'Terakhir dicek',
      gagal: 'Gagal cek kuota: '
    };
  }

  window.cekKuotaFonnte = async function () {
    const body = document.getElementById('isiKuotaFonnte');
    const btn = document.getElementById('btnCekKuotaFnt');
    if (!body) return;
    if (typeof isPemilik !== 'function' || !isPemilik()) return;

    const t = teksFnt();
    if (btn) { btn.disabled = true; btn.textContent = t.loading; }

    try {
      const { data, error } = await supabaseClient.functions.invoke('kirim-notif-aman', {
        body: { channel: 'fonnte_status' }
      });
      if (error) throw error;
      if (!data?.ok) throw new Error(data?.error || data?.data?.reason || (typeof t3 === 'function' ? t3('Token tidak valid', 'Invalid token', '无效令牌') : 'Token tidak valid'));

      const d = data.data || {};
      const isConn = String(d.device_status || '').toLowerCase() === 'connect';
      const rawQuota = d.quota;
      const numQuota = Number(rawQuota);
      const isNum = rawQuota !== '' && rawQuota !== null && rawQuota !== undefined && !isNaN(numQuota);
      const quotaTxt = isNum ? numQuota.toLocaleString('id-ID') : (rawQuota || '-');
      const sentTxt = Number(d.messages || 0).toLocaleString('id-ID');
      const waktu = data.checked_at
        ? new Date(data.checked_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        : '-';

      const badgeBg = isConn ? '#dcfce7' : '#fee2e2';
      const badgeTxt = isConn ? '#166534' : '#991b1b';
      const safeEsc = (v) => (typeof esc === 'function' ? esc(v) : String(v ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));

      body.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <div>
            <div style="font-size:11.5px;color:#64748b;font-weight:600;">${t.sisa}</div>
            <span style="font-size:24px;font-weight:800;color:${isNum && numQuota < 50 ? '#dc2626' : '#0f172a'};">${safeEsc(quotaTxt)}</span>
            ${isNum ? `<span style="font-size:13px;color:#475569;"> ${t.pesan}</span>` : ''}
          </div>
          <span style="padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700;background:${badgeBg};color:${badgeTxt};">
            ${isConn ? t.konek : t.putus}
          </span>
        </div>

        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:10px;">
          ${[
            [t.nomor, d.device || '-'],
            [t.paket, d.package || '-'],
            [t.terkirim, sentTxt],
            [t.exp, d.expired || '-']
          ].map(([lbl, val]) => `
            <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:8px;text-align:center;">
              <div style="font-size:11px;color:#64748b;font-weight:600;">${lbl}</div>
              <div style="font-size:14px;font-weight:800;color:#0f172a;margin-top:2px;word-break:break-word;">${safeEsc(val)}</div>
            </div>
          `).join('')}
        </div>

        <div style="font-size:11.5px;color:#64748b;">
          ${d.name ? `${typeof t3 === 'function' ? t3('Perangkat', 'Device', '设备') : 'Device'}: <b>${safeEsc(d.name)}</b> • ` : ''}${t.dicek}: <b>${safeEsc(waktu)}</b>
        </div>
      `;
    } catch (err) {
      const safeEsc = (v) => (typeof esc === 'function' ? esc(v) : String(v ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));
      body.innerHTML = `<div style="color:#b91c1c;font-size:13px;font-weight:600;">${t.gagal}${safeEsc(err.message || err)}</div>`;
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = t.btn; }
    }
  };

  function pasangKartuKuotaFonnte() {
    const pemilik = typeof isPemilik === 'function' && isPemilik();
    let card = document.getElementById('cardKuotaFonnte');

    if (!pemilik) {
      if (card) card.style.display = 'none';
      return;
    }

    const cldCard = document.getElementById('cardKuotaCloudinary');
    const supaCard = document.getElementById('cardKuotaSupabase');
    const anchor = cldCard || supaCard || document.getElementById('cardAuditTrail');
    if (!anchor) return;

    const t = teksFnt();
    if (!card) {
      card = document.createElement('div');
      card.id = 'cardKuotaFonnte';
      card.className = 'card';
      card.style.cssText = 'background:#ffffff;color:#0f172a;border:1px solid #e2e8f0;';
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <h3 id="judulKuotaFnt" style="margin:0;color:#0f172a;">${t.judul}</h3>
          <button id="btnCekKuotaFnt" type="button" class="btn blue" onclick="cekKuotaFonnte()" style="width:auto;padding:7px 14px;font-size:13px;">${t.btn}</button>
        </div>
        <div id="isiKuotaFonnte" style="font-size:13px;color:#475569;">${t.belum}</div>
      `;
      if (cldCard || supaCard) anchor.insertAdjacentElement('afterend', card);
      else anchor.parentElement.insertBefore(card, anchor);
    } else {
      card.style.display = '';
      const j = document.getElementById('judulKuotaFnt');
      const b = document.getElementById('btnCekKuotaFnt');
      if (j && j.textContent !== t.judul) j.textContent = t.judul;
      if (b && !b.disabled && b.textContent !== t.btn) b.textContent = t.btn;
    }
  }

  setInterval(pasangKartuKuotaFonnte, 800);
})();

