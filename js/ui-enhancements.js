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
      if (/^(watch|jam|produk|手表)$/.test(t)) return 'watch';
      if (/^(part|spare\s*part|sparepart|配件)$/.test(t)) return 'part';
      if (/^(bat|baterai|battery|电池)$/.test(t)) return 'battery';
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
    return Number(mapHargaKhusus[sb.id] || sb.harga_khusus || 0);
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

// === AUDIT SISTEM V2 (3 BAHASA + CEK MODUL JS & TABEL FIFO/EMKM) ===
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
      ok: '✅ Semua sistem berjalan normal!',
      detail: 'Buka Console (F12) untuk detail.',
      gagal: 'Gagal akses'
    },
    en: {
      judul: '=== HOROPOS SYSTEM AUDIT ===',
      modul: 'Missing JS modules',
      fungsi: 'Missing core functions',
      html: 'Missing HTML elements',
      tabel: 'Supabase table errors',
      ok: '✅ All systems are healthy!',
      detail: 'Open Console (F12) for details.',
      gagal: 'Access failed'
    },
    zh: {
      judul: '=== HOROPOS 系统自检 ===',
      modul: '缺失的 JS 模块',
      fungsi: '缺失的核心函数',
      html: '缺失的 HTML 元素',
      tabel: 'Supabase 数据表错误',
      ok: '✅ 所有系统运行正常！',
      detail: '请打开控制台 (F12) 查看详情。',
      gagal: '访问失败'
    }
  }[lang];

  const laporan = { modulHilang: [], fungsiHilang: [], htmlHilang: [], tabelError: [] };

  // 1. Cek Modul JS Eksternal
  const modulCek = [
    ['kamus-bahasa.js', typeof I18N_DICT !== 'undefined' && typeof terjemahkanTeks === 'function'],
    ['ui-enhancements.js', !!window._horoposUiEnhancementsLoaded],
    ['booking-online.js', !!window._horoposBookingOnlineLoaded],
    ['foto-servis.js', !!window._horoposFotoServisLoaded],
    ['master-fifo-ai.js', !!window._horoposMasterFifoAiLoaded]
  ];
  modulCek.forEach(([nama, aktif]) => { if (!aktif) laporan.modulHilang.push(nama); });

  // 2. Cek Fungsi Inti
  const fungsiWajib = [
    'login', 'logout', 'bukaMenu', 'render', 'prosesBayar',
    'simpanSemuaServis', 'simpanBaterai', 'simpanProduk',
    'hitungLaporanKeuangan', 'terapkanBahasa', 'simpanAuditGlobal'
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

  console.log(T.judul, laporan);

  const totalMasalah =
    laporan.modulHilang.length +
    laporan.fungsiHilang.length +
    laporan.htmlHilang.length +
    laporan.tabelError.length;

  alert(
    `${T.judul}\n\n` +
    `${T.modul}: ${laporan.modulHilang.length}\n` +
    `${T.fungsi}: ${laporan.fungsiHilang.length}\n` +
    `${T.html}: ${laporan.htmlHilang.length}\n` +
    `${T.tabel}: ${laporan.tabelError.length}\n\n` +
    (totalMasalah === 0 ? T.ok : T.detail)
  );
};

  const modulCek = [
    ['kamus-bahasa.js', typeof I18N_DICT !== 'undefined' && typeof terjemahkanTeks === 'function'],
    ['ui-enhancements.js', !!window._horoposUiEnhancementsLoaded],
    ['booking-online.js', !!window._horoposBookingOnlineLoaded],
    ['foto-servis.js', !!window._horoposFotoServisLoaded],
    ['master-fifo-ai.js', !!window._horoposMasterFifoAiLoaded],
    ['quote-approval.js', !!window._horoposQuoteApprovalLoaded],
    ['laporan-emkm.js', !!window._horoposLaporanEmkmLoaded],
    ['auto-translate.js', !!window._horoposAutoTranslateLoaded],
    ['timegrapher.js', !!window._horoposTimegrapherLoaded]
  ];


