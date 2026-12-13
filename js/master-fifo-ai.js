// === HOROPOS MODUL: PANEL BATCH FIFO + HPP FIFO KEUANGAN + SCAN NOTA GEMINI AI ===
(function () {
  if (window._horoposMasterFifoAiLoaded) return;
  window._horoposMasterFifoAiLoaded = true;

  window._draftImportAI = window._draftImportAI || [];

  function getLangModul() {
    const raw = (localStorage.getItem('ta_lang') || document.documentElement.lang || 'id').toLowerCase();
    if (raw.startsWith('zh')) return 'zh';
    if (raw.startsWith('en')) return 'en';
    return 'id';
  }

  // =========================================================================
  // 1. PANEL ANTREAN BATCH FIFO (KHUSUS PEMILIK)
  // =========================================================================
  function pasangTombolFifoMH() {
    if (typeof isPemilik !== 'function' || !isPemilik()) return;
    const card = $('cardMasterHarga');
    if (!card || $('btnLihatBatchFifo')) return;

    const box = $('boxImportMH');
    const targetGrid = box ? box.querySelector('div') : null;

    const btn = document.createElement('button');
    btn.id = 'btnLihatBatchFifo';
    btn.type = 'button';
    btn.className = 'btn';
    btn.style.cssText = 'margin:0 0 10px 0;padding:9px 12px;font-size:12px;background:#7c3aed;color:#fff;width:100%;';
    btn.textContent = '📦 Lihat Batch FIFO';
    btn.onclick = window.togglePanelBatchFifo;

    const panel = document.createElement('div');
    panel.id = 'areaBatchFifoMH';
    panel.style.cssText = 'display:none;margin:0 0 12px 0;background:#fff;border:1px solid #ddd6fe;border-radius:8px;padding:10px;';

    if (targetGrid) {
      btn.style.margin = '0';
      targetGrid.appendChild(btn);
      box.appendChild(panel);
    } else {
      const cariEl = $('cariMasterHarga')?.parentElement;
      if (cariEl) {
        card.insertBefore(btn, cariEl);
        card.insertBefore(panel, cariEl);
      } else {
        card.appendChild(btn);
        card.appendChild(panel);
      }
    }
  }

  function namaItemFifo(tipe, itemId) {
    if (tipe === 'produk') return (db.produk || []).find(x => x.id === itemId)?.nama || itemId;
    if (tipe === 'sparepart') return (db.sparePart || []).find(x => x.id === itemId)?.nama || itemId;
    return (db.stokBaterai || []).find(x => x.id === itemId)?.tipe || itemId;
  }

  function labelTipeFifo(tipe) {
    if (tipe === 'produk') return 'JAM';
    if (tipe === 'sparepart') return 'PART';
    return 'BAT';
  }

  window.togglePanelBatchFifo = async function () {
    if (!isPemilik()) return flash('Hanya Pemilik yang dapat melihat Batch FIFO.', 'err');
    const el = $('areaBatchFifoMH');
    if (!el) return;

    if (el.style.display === 'block') {
      el.style.display = 'none';
      return;
    }

    el.style.display = 'block';
    el.innerHTML = '<div style="font-size:12px;color:#6d28d9;padding:8px;">⏳ Memuat antrean batch FIFO...</div>';

    try {
      const { data, error } = await supabaseClient
        .from('stok_batch')
        .select('id, tipe, item_id, tgl_masuk, qty_awal, qty_sisa, harga_beli, referensi')
        .gt('qty_sisa', 0)
        .order('tgl_masuk', { ascending: true })
        .order('id', { ascending: true });

      if (error) throw error;
      window._cacheBatchFifo = data || [];
      window.renderPanelBatchFifo('');
    } catch (e) {
      el.innerHTML = `<div style="font-size:12px;color:#b91c1c;padding:8px;">Gagal memuat batch FIFO: ${esc(e.message)}</div>`;
    }
  };

  window.renderPanelBatchFifo = function (cari = '') {
    const el = $('areaBatchFifoMH');
    if (!el) return;
    const lang = getLangModul();
    const T = {
      id: {
        judul: 'Stok Batch (FIFO)', aktif: 'batch aktif', tutup: 'Tutup',
        totalSisa: 'Total Sisa', nilai: 'Nilai Stok FIFO',
        cari: 'Cari nama barang / no. pembelian...', masuk: 'Masuk', sisa: 'Sisa',
        kosong: 'Belum ada batch stok aktif.', locale: 'id-ID'
      },
      en: {
        judul: 'Stock Batches (FIFO)', aktif: 'active batches', tutup: 'Close',
        totalSisa: 'Total Remaining', nilai: 'FIFO Stock Value',
        cari: 'Search item name / purchase ref...', masuk: 'In', sisa: 'Rem',
        kosong: 'No active stock batches yet.', locale: 'en-US'
      },
      zh: {
        judul: '先进先出批次 (FIFO)', aktif: '个有效批次', tutup: '关闭',
        totalSisa: '剩余总数', nilai: 'FIFO 库存总值',
        cari: '搜索商品名称 / 进货单号...', masuk: '入库', sisa: '剩余',
        kosong: '暂无有效库存批次。', locale: 'zh-CN'
      }
    }[lang];

    const q = String(cari || '').toLowerCase().trim();
    const semua = (window._cacheBatchFifo || []).map(b => ({
      ...b,
      nama: namaItemFifo(b.tipe, b.item_id)
    }));
    const list = q
      ? semua.filter(b => b.nama.toLowerCase().includes(q) || (b.referensi || '').toLowerCase().includes(q))
      : semua;

    const totalNilai = list.reduce((s, b) => s + (b.qty_sisa * b.harga_beli), 0);
    const totalQty = list.reduce((s, b) => s + b.qty_sisa, 0);
    const sedangFokusCari = document.activeElement && document.activeElement.id === 'inputCariBatchFifo';

    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
        <strong style="font-size:13px;color:#4c1d95;">📦 ${T.judul} — ${list.length} ${T.aktif}</strong>
        <button type="button" class="btn-sm" onclick="$('areaBatchFifoMH').style.display='none'" style="background:#ede9fe;color:#4c1d95;border:1px solid #c4b5fd;font-weight:600;">${T.tutup}</button>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;background:#f5f3ff;border-radius:6px;padding:8px;margin-bottom:8px;font-size:12px;">
        <span>${T.totalSisa}: <b>${totalQty} pcs</b></span>
        <span>•</span>
        <span>${T.nilai}: <b>${rp(totalNilai)}</b></span>
      </div>
      <input id="inputCariBatchFifo" type="text" value="${esc(cari)}" placeholder="${T.cari}" oninput="renderPanelBatchFifo(this.value)" style="width:100%;padding:7px 10px;font-size:12px;margin-bottom:8px;box-sizing:border-box;">
      <div style="max-height:320px;overflow-y:auto;">
        ${list.length ? list.map(b => {
          const tgl = new Date(b.tgl_masuk).toLocaleDateString(T.locale, { day: '2-digit', month: 'short', year: '2-digit' });
          return `
            <div style="border-bottom:1px solid #ede9fe;padding:8px 0;font-size:12px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <div>
                  <span class="badge proses" style="font-size:9px;margin-right:4px;">${labelTipeFifo(b.tipe)}</span>
                  <strong>${esc(b.nama)}</strong>
                </div>
                <span style="font-weight:700;color:#4c1d95;">${rp(b.harga_beli)}</span>
              </div>
              <div style="display:flex;justify-content:space-between;color:#64748b;font-size:11px;margin-top:3px;">
                <span>${T.masuk}: ${tgl} • Ref: ${esc(b.referensi || '-')}</span>
                <span>${T.sisa}: <b style="color:#0f172a;">${b.qty_sisa}</b> / ${b.qty_awal}</span>
              </div>
            </div>
          `;
        }).join('') : `<div style="text-align:center;color:#64748b;font-size:12px;padding:16px;">${T.kosong}</div>`}
      </div>
    `;
  if (sedangFokusCari) {
  const inpCari = document.getElementById('inputCariBatchFifo');
  if (inpCari) {
  inpCari.focus();
  inpCari.setSelectionRange(inpCari.value.length, inpCari.value.length);
  }
  }
  };

  // =========================================================================
  // 2. LAPORAN KEUANGAN FIFO (KHUSUS PEMILIK)
  // =========================================================================
  if (typeof window.hitungLaporanKeuangan === 'function' && !window._fifoKeuanganHooked) {
    window._fifoKeuanganHooked = true;
    const _origHitungKeu = window.hitungLaporanKeuangan;

    window.hitungLaporanKeuangan = function () {
      _origHitungKeu();
      if (!isPemilik() || !supabaseClient) return;

      const bln = $('keuFilterBulan') ? Number($('keuFilterBulan').value) : new Date().getMonth();
      const thn = $('keuFilterTahun') ? Number($('keuFilterTahun').value) : new Date().getFullYear();
      const awalBln = new Date(thn, bln, 1).toISOString();
      const akhirBln = new Date(thn, bln + 1, 1).toISOString();

      const set = (id, val) => { const el = $(id); if (el) el.textContent = rp(val); };

      Promise.all([
        supabaseClient
          .from('stok_batch_mutasi')
          .select('tipe, qty, harga_beli')
          .gte('created_at', awalBln)
          .lt('created_at', akhirBln),
        supabaseClient
          .from('stok_batch')
          .select('qty_sisa, harga_beli')
          .gt('qty_sisa', 0)
      ]).then(([resMutasi, resBatch]) => {
        if (!resMutasi.error && Array.isArray(resMutasi.data) && resMutasi.data.length > 0) {
          let hppProduk = 0, hppPart = 0, hppBat = 0;
          resMutasi.data.forEach(m => {
            const nil = Number(m.qty || 0) * Number(m.harga_beli || 0);
            if (m.tipe === 'produk') hppProduk += nil;
            else if (m.tipe === 'sparepart') hppPart += nil;
            else if (m.tipe === 'stok_baterai') hppBat += nil;
          });

          const L = hitungLaporan(bln, thn);
          const totalHppFifo = hppProduk + hppPart + hppBat;
          const labaKotorFifo = L.totalPendapatan - totalHppFifo;
          const labaBersihFifo = labaKotorFifo - L.totalBeban;

          set('lr_hpp_produk', hppProduk);
          set('lr_hpp_part', hppPart);
          set('lr_hpp_baterai', hppBat);
          set('lr_total_hpp', totalHppFifo);
          set('lr_laba_kotor', labaKotorFifo);
          set('lr_laba_bersih', labaBersihFifo);

          const info = $('keuPeriodeInfo');
          if (info && !info.textContent.includes('FIFO')) {
            const lang = getLangModul();
            const tag = lang === 'zh' ? ' • 成本核算：FIFO 已启用' : (lang === 'en' ? ' • COGS: FIFO Active' : ' • HPP: FIFO Aktif');
            info.textContent += tag;
          }
        }

        if (!resBatch.error && Array.isArray(resBatch.data) && resBatch.data.length > 0) {
          const persediaanFifo = resBatch.data.reduce((s, b) => s + (Number(b.qty_sisa || 0) * Number(b.harga_beli || 0)), 0);

          const net = f => db.kas.filter(f).reduce((s, k) => s + (k.jenis === 'masuk' ? k.nominal : -k.nominal), 0);
          const kasTunai = net(k => k.metode === 'tunai');
          const saldoBankTercatat = db.bank.reduce((s, b) => s + saldoBankSistem(b), 0);
          const nonTunaiTanpaBank = net(k => k.metode !== 'tunai' && !k.bank_id);
          const saldoBank = saldoBankTercatat + nonTunaiTanpaBank;
          const piutang = db.servis.filter(s => !s.paid && s.sisa > 0).reduce((s, t) => s + t.sisa, 0);
          const hutang = db.pembelian.filter(p => p.status === 'hutang').reduce((s, p) => s + p.total, 0);

          const totalAset = kasTunai + saldoBank + piutang + persediaanFifo;
          const ekuitas = totalAset - hutang;

          set('nr_persediaan', persediaanFifo);
          set('nr_total_aset', totalAset);
          set('nr_ekuitas', ekuitas);
          set('nr_total_pasiva', hutang + ekuitas);
        }
      }).catch(err => console.warn('FIFO Keuangan fallback:', err.message));
    };
  }

  // =========================================================================
  // 3. IMPORT HARGA MODAL VIA GEMINI EDGE FUNCTION (scan-nota-modal)
  // =========================================================================
  window.scanFotoAI = function () {
    if (typeof flash === 'function') flash('Scan Teks AI pada foto produk dinonaktifkan.', 'err');
  };

  function sembunyikanTombolScanAiProduk() {
    const pFoto = $('pFoto');
    if (pFoto) {
      const wrap = pFoto.closest('div');
      if (wrap) {
        wrap.querySelectorAll('button').forEach(btn => {
          if (/scan\s*(teks|foto)\s*ai|ai\s*text\s*scan/i.test(btn.textContent || '')) {
            btn.style.display = 'none';
          }
        });
      }
    }
    const loading = $('loadingAI');
    if (loading) loading.style.display = 'none';
  }

  function pasangBoxImportAI() {
    if (typeof isPemilik !== 'function' || !isPemilik()) return;
    const card = $('cardMasterHarga');
    if (!card || $('boxImportMH')) return;

    const box = document.createElement('div');
    box.id = 'boxImportMH';
    box.style.cssText = 'margin:0 0 12px 0;padding:10px;background:#f8fafc;border:1.5px dashed #94a3b8;border-radius:10px;';
    box.innerHTML = `
      <div style="display:grid;grid-template-columns:1fr;gap:8px;">
        <button type="button" id="btnScanNotaAI" class="btn" style="margin:0;padding:10px 12px;font-size:13px;background:#0f1f3d;color:#fbbf24;" onclick="$('inpFotoNotaAI').click()">
          ✨ Scan Nota Beli (Gemini AI) — Baca Harga Modal
        </button>
      </div>
      <input type="file" id="inpFotoNotaAI" accept="image/*" style="display:none" onchange="prosesScanNotaAI(this)">
      <div id="statusScanAI" style="display:none;font-size:12px;color:#1d4ed8;margin-top:8px;font-weight:600;"></div>
      <div id="areaPreviewImportAI" style="display:none;margin-top:10px;background:#fff;border:1.5px solid #cbd5e1;border-radius:8px;padding:10px;"></div>
    `;

    const cariEl = $('cariMasterHarga')?.parentElement;
    if (cariEl) card.insertBefore(box, cariEl);
    else card.prepend(box);
  }

  function fileToCompressedBase64(file, maxWidth = 1024, quality = 0.72) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          let w = img.width, h = img.height;
          if (w > maxWidth) {
            h = Math.round((h * maxWidth) / w);
            w = maxWidth;
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve({ base64: dataUrl.split(',')[1] || '', mimeType: 'image/jpeg' });
        };
        img.onerror = () => reject(new Error('Gagal memuat gambar nota.'));
        img.src = String(reader.result || '');
      };
      reader.onerror = () => reject(new Error('Gagal membaca file nota.'));
      reader.readAsDataURL(file);
    });
  }

  function normalisasiTipe(rawTipe, nama) {
    if (['produk', 'sparepart', 'stok_baterai'].includes(rawTipe)) return rawTipe;
    const s = String(nama || '').toLowerCase();
    if (/(^|\s)(sr\d|cr\d|ag\d|377|364|371|395|2032|2025|2016|baterai|batre|battery)/.test(s)) return 'stok_baterai';
    if (/(mesin|movement|nh35|vx12|pe45|miyota|kaca|crystal|strap|rantai|crown|gasket|coil|ic\s|part)/.test(s)) return 'sparepart';
    return 'produk';
  }

  async function ekstrakErrorFunction(err, data) {
    if (data && data.error) return String(data.error);
    const ctx = err && err.context;
    if (ctx && typeof ctx.json === 'function') {
      try {
        const j = await ctx.json();
        if (j && j.error) return String(j.error);
      } catch (_) {}
    }
    if (ctx && typeof ctx.text === 'function') {
      try {
        const t = await ctx.text();
        if (t) return t.slice(0, 200);
      } catch (_) {}
    }
    return (err && err.message) || 'Gagal memanggil Edge Function scan-nota-modal';
  }

  window.prosesScanNotaAI = async function (input) {
    const file = input?.files?.[0];
    if (!file) return;
    if (!isPemilik()) return flash('Hanya Pemilik yang dapat menggunakan fitur ini.', 'err');
    if (!supabaseClient) return flash('Koneksi Supabase belum siap.', 'err');

    const st = $('statusScanAI');
    const area = $('areaPreviewImportAI');
    st.style.display = 'block';
    area.style.display = 'none';

    try {
      st.textContent = '⏳ 1/2 Mengompres foto nota...';
      const { base64, mimeType } = await fileToCompressedBase64(file, 1024, 0.72);

      st.textContent = '✨ 2/2 Mengirim ke Gemini AI...';
      const invokePromise = supabaseClient.functions.invoke('scan-nota-modal', {
        body: { imageBase64: base64, mimeType }
      });
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Timeout (>25 detik). Coba foto ulang dengan ukuran lebih kecil.')), 25000)
      );

      const { data, error } = await Promise.race([invokePromise, timeoutPromise]);
      if (error || (data && data.error)) {
        throw new Error(await ekstrakErrorFunction(error, data));
      }

      const rawItems = Array.isArray(data?.items) ? data.items : [];
      window._draftImportAI = rawItems.length
        ? rawItems.map(it => ({
            tipe: normalisasiTipe(it.tipe, it.nama),
            nama: String(it.nama || '').trim(),
            harga_beli: Number(it.harga_beli || 0),
            harga_jual: ''
          }))
        : [{ tipe: 'produk', nama: '', harga_beli: 0, harga_jual: '' }];

      st.style.display = 'none';
      window.renderPreviewImportAI();
      if (!rawItems.length) flash('Item nota tidak terdeteksi. Silakan isi manual di preview.', 'err');
    } catch (e) {
      st.style.display = 'none';
      flash('Gagal scan nota Gemini: ' + e.message, 'err');
    } finally {
      input.value = '';
    }
  };

  window.renderPreviewImportAI = function () {
    const area = $('areaPreviewImportAI');
    if (!area) return;
    const list = window._draftImportAI || [];
    const lang = getLangModul();
    const T = {
      id: {
        judul: 'Preview Harga Modal Gemini', item: 'item', tutup: 'Tutup',
        info: 'Periksa <b>Harga Beli</b> dari Gemini, lalu <b>isi Harga Jual</b> secara manual sebelum disimpan.',
        jam: 'Jam', part: 'Part', bat: 'Baterai', phNama: 'Nama barang...',
        beli: 'Harga Beli (Gemini)', jual: 'Harga Jual (Input Pemilik) *', phJual: 'Isi harga jual...',
        tambah: '+ Tambah Baris', simpan: '💾 Simpan ke Master Harga'
      },
      en: {
        judul: 'Gemini Cost Price Preview', item: 'items', tutup: 'Close',
        info: 'Check <b>Cost Price</b> from Gemini, then <b>enter Selling Price</b> manually before saving.',
        jam: 'Watch', part: 'Part', bat: 'Battery', phNama: 'Item name...',
        beli: 'Cost Price (Gemini)', jual: 'Selling Price (Owner Input) *', phJual: 'Enter selling price...',
        tambah: '+ Add Row', simpan: '💾 Save to Price Master'
      },
      zh: {
        judul: 'Gemini 进货价预览', item: '项', tutup: '关闭',
        info: '请核对 Gemini 识别的<b>进货价</b>，然后手动填写<b>售价</b>再保存。',
        jam: '手表', part: '配件', bat: '电池', phNama: '商品名称...',
        beli: '进货价 (Gemini)', jual: '售价 (店主填写) *', phJual: '填写售价...',
        tambah: '+ 添加一行', simpan: '💾 保存到价格主档'
      }
    }[lang];

    area.style.display = 'block';
    area.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
        <strong style="font-size:13px;color:#0f1f3d;">📋 ${T.judul} (${list.length} ${T.item})</strong>
        <button type="button" class="btn-sm ghost" onclick="$('areaPreviewImportAI').style.display='none'">${T.tutup}</button>
      </div>
      <div style="font-size:11px;color:#475569;margin-bottom:8px;">${T.info}</div>
      <div style="max-height:340px;overflow-y:auto;">
        ${list.map((it, idx) => `
          <div style="border:1px solid #e2e8f0;border-radius:8px;padding:8px;margin-bottom:8px;background:#f8fafc;">
            <div style="display:flex;gap:6px;margin-bottom:6px;align-items:center;">
              <select onchange="window._draftImportAI[${idx}].tipe=this.value" style="width:110px;padding:6px;font-size:12px;">
                <option value="produk" ${it.tipe === 'produk' ? 'selected' : ''}>${T.jam}</option>
                <option value="sparepart" ${it.tipe === 'sparepart' ? 'selected' : ''}>${T.part}</option>
                <option value="stok_baterai" ${it.tipe === 'stok_baterai' ? 'selected' : ''}>${T.bat}</option>
              </select>
              <input type="text" value="${esc(it.nama)}" placeholder="${T.phNama}" oninput="window._draftImportAI[${idx}].nama=this.value" style="flex:1;padding:6px 8px;font-size:12px;">
              <button type="button" class="btn-sm danger" style="padding:6px 9px;min-height:auto;" onclick="hapusBarisImportAI(${idx})">✕</button>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
              <div>
                <label style="font-size:11px;margin-bottom:2px;">${T.beli}</label>
                <input type="number" min="0" value="${it.harga_beli}" oninput="window._draftImportAI[${idx}].harga_beli=Number(this.value||0)" style="padding:6px 8px;font-size:13px;font-weight:700;">
              </div>
              <div>
                <label style="font-size:11px;margin-bottom:2px;color:#b45309;">${T.jual}</label>
                <input type="number" min="0" value="${it.harga_jual}" placeholder="${T.phJual}" oninput="window._draftImportAI[${idx}].harga_jual=this.value" style="padding:6px 8px;font-size:13px;font-weight:700;background:#fffbeb;border-color:#f59e0b;">
              </div>
            </div>
          </div>
        `).join('')}
      </div>
      <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;">
        <button type="button" class="btn-sm ghost" onclick="tambahBarisImportAI()">${T.tambah}</button>
        <button type="button" class="btn-sm ok" style="flex:1;" onclick="simpanDraftImportAI()">${T.simpan}</button>
      </div>
    `;
  };

  window.hapusBarisImportAI = function (idx) {
    window._draftImportAI.splice(idx, 1);
    window.renderPreviewImportAI();
  };

  window.tambahBarisImportAI = function () {
    window._draftImportAI.push({ tipe: 'produk', nama: '', harga_beli: 0, harga_jual: '' });
    window.renderPreviewImportAI();
  };

  window.simpanDraftImportAI = async function () {
    if (!isPemilik()) return flash('Hanya Pemilik yang dapat menyimpan Master Harga.', 'err');
    const list = (window._draftImportAI || []).filter(x => x.nama && x.nama.trim());
    if (!list.length) return flash('Daftar preview kosong.', 'err');

    const belumIsiJual = list.find(x => !x.harga_jual || Number(x.harga_jual) <= 0);
    if (belumIsiJual) return flash(`Harga Jual untuk "${belumIsiJual.nama}" belum diisi.`, 'err');

    const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
    let sukses = 0;

    try {
      for (const it of list) {
        const nama = it.nama.trim();
        const n = norm(nama);
        const beli = Number(it.harga_beli || 0);
        const jual = Number(it.harga_jual || 0);
        let itemId = null;

        if (it.tipe === 'produk') {
          const ada = (db.produk || []).find(p => norm(p.nama) === n);
          if (ada) {
            itemId = ada.id;
            await supabaseClient.from('produk').update({ harga_jual: jual }).eq('id', itemId);
          } else {
            itemId = 'PRD' + Date.now() + Math.random().toString(36).slice(2, 5);
            await supabaseClient.from('produk').insert({ id: itemId, nama, merek: '-', harga_jual: jual, stok: 0 });
          }
        } else if (it.tipe === 'sparepart') {
          const ada = (db.sparePart || []).find(p => norm(p.nama) === n);
          if (ada) {
            itemId = ada.id;
            await supabaseClient.from('sparepart').update({ harga_jual: jual }).eq('id', itemId);
          } else {
            itemId = 'SP' + Date.now() + Math.random().toString(36).slice(2, 5);
            await supabaseClient.from('sparepart').insert({ id: itemId, nama, kategori: 'Lainnya', harga_jual: jual, stok: 0, min_stok: 2 });
          }
        } else {
          const ada = (db.stokBaterai || []).find(p => norm(p.tipe) === n);
          if (ada) {
            itemId = ada.id;
            await supabaseClient.from('stok_baterai').update({ harga_jual: jual }).eq('id', itemId);
          } else {
            itemId = 'SB' + Date.now() + Math.random().toString(36).slice(2, 5);
            await supabaseClient.from('stok_baterai').insert({ id: itemId, tipe: nama, harga_jual: jual, stok: 0, min_stok: 5 });
          }
        }

        if (itemId) {
          await supabaseClient.rpc('set_modal', { p_tipe: it.tipe, p_item_id: itemId, p_harga_beli: beli });
          sukses++;
        }
      }

      $('areaPreviewImportAI').style.display = 'none';
      window._draftImportAI = [];
      flash(`Berhasil menyimpan ${sukses} item ke Master Harga.`, 'ok');
      if (typeof loadAllData === 'function') await loadAllData();
      if (typeof render === 'function') render();
    } catch (e) {
      flash('Gagal menyimpan sebagian data: ' + e.message, 'err');
    }
  };

  // 1 timer terpadu untuk semua UI Master Harga, FIFO, & AI
  setInterval(() => {
    pasangBoxImportAI();
    pasangTombolFifoMH();
    sembunyikanTombolScanAiProduk();
  }, 1000);
})();

// === MODUL CROSS-CHECK NILAI MODAL (HOROPOS vs DATABASE) — MULTI-BAHASA ===
(function () {
  if (window._crossCheckModalInit) return;
  window._crossCheckModalInit = true;

  function getLangCC() {
    const ls = (localStorage.getItem('horopos_lang') || localStorage.getItem('lang') || '').toLowerCase();
    if (ls.startsWith('zh')) return 'zh';
    if (ls.startsWith('en')) return 'en';
    if (ls.startsWith('id')) return 'id';
    const txt = document.body.innerText.slice(0, 400);
    if (/查看|库存|批次|退出/.test(txt)) return 'zh';
    if (/View FIFO|Large Text|OWNER|Logout|All Stock/i.test(txt)) return 'en';
    return 'id';
  }

  const DICT_CC = {
    id: {
      btn: '🔍 Cek DB',
      loading: '🔍 Mengecek Sinkronisasi Database...',
      title: '🔍 Cross-Check Nilai Modal',
      ok: '✅ 100% KLOP — HoroPOS, Master DB, dan FIFO sama persis.',
      warn: '⚠️ TERDETEKSI SELISIH — Cek rincian di bawah.',
      cacheWarn: (diff) => `ℹ️ Memori browser beda <b>${diff}</b> dari DB. Klik <b>Refresh Data</b> untuk menyegarkan tampilan.`,
      listTitle: (n) => `Item Selisih Master vs FIFO (${n}):`,
      stokDb: 'Stok DB',
      lblBrowser: '1. Layar HoroPOS (Browser):',
      lblMaster: '2. Database Master:',
      lblFifo: '3. Database FIFO (Neraca):',
      lblDiff: 'Selisih Master vs FIFO:',
      btnRefresh: '🔄 Refresh Data',
      btnClose: 'Tutup',
      err: 'Gagal Cross-Check:'
    },
    en: {
      btn: '🔍 Check DB',
      loading: '🔍 Checking Database Sync...',
      title: '🔍 Cost Value Cross-Check',
      ok: '✅ 100% MATCHED — HoroPOS, Master DB, and FIFO are identical.',
      warn: '⚠️ MISMATCH DETECTED — Check details below.',
      cacheWarn: (diff) => `ℹ️ Browser memory differs by <b>${diff}</b> from DB. Click <b>Refresh Data</b> to sync view.`,
      listTitle: (n) => `Master vs FIFO Mismatch Items (${n}):`,
      stokDb: 'DB Stock',
      lblBrowser: '1. HoroPOS Screen (Browser):',
      lblMaster: '2. Master Database:',
      lblFifo: '3. FIFO Database (Balance Sheet):',
      lblDiff: 'Master vs FIFO Difference:',
      btnRefresh: '🔄 Refresh Data',
      btnClose: 'Close',
      err: 'Cross-Check Failed:'
    },
    zh: {
      btn: '🔍 核对库存',
      loading: '🔍 正在核对数据库同步...',
      title: '🔍 成本价值核对 (Cross-Check)',
      ok: '✅ 100% 一致 — HoroPOS、主数据库与 FIFO 完全匹配。',
      warn: '⚠️ 检测到差异 — 请查看下方明细。',
      cacheWarn: (diff) => `ℹ️ 浏览器缓存与数据库相差 <b>${diff}</b>。请点击<b>刷新数据</b>同步显示。`,
      listTitle: (n) => `主库与 FIFO 差异项目 (${n}):`,
      stokDb: '主库库存',
      lblBrowser: '1. HoroPOS 界面 (浏览器):',
      lblMaster: '2. 主数据库 (Master):',
      lblFifo: '3. FIFO 数据库 (资产负债表):',
      lblDiff: '主库与 FIFO 差额:',
      btnRefresh: '🔄 刷新数据',
      btnClose: '关闭',
      err: '核对失败:'
    }
  };

  window.bukaCrossCheckModal = async function () {
    if (typeof isPemilik !== 'function' || !isPemilik()) return;
    const T = DICT_CC[getLangCC()] || DICT_CC.id;

    let ov = document.getElementById('ovCrossCheckModal');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'ovCrossCheckModal';
      ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:16px;';
      ov.onclick = (e) => { if (e.target === ov) ov.style.display = 'none'; };
      document.body.appendChild(ov);
    }

    ov.style.display = 'flex';
    ov.innerHTML = `<div style="background:#fff;color:#0f172a;border-radius:12px;max-width:460px;width:100%;padding:18px;box-shadow:0 10px 30px rgba(0,0,0,.25);font-family:sans-serif;">
      <div style="font-weight:700;font-size:15px;">${T.loading}</div>
    </div>`;

    try {
      const sumUI = (arr) => (arr || []).reduce((s, x) => s + (Number(x.stok || 0) * Number(x.harga_beli || 0)), 0);
      const totalBrowser = sumUI(db.produk) + sumUI(db.sparePart) + sumUI(db.stokBaterai);

      const { data, error } = await supabaseClient.rpc('cek_sinkron_modal_fifo');
      if (error) throw error;

      const totalMaster = Number(data.total_master || 0);
      const totalFifo = Number(data.total_fifo || 0);
      const selisihDB = totalMaster - totalFifo;
      const selisihUI = totalBrowser - totalMaster;
      const klopSemua = selisihDB === 0 && selisihUI === 0;
      const items = Array.isArray(data.detail_selisih) ? data.detail_selisih : [];

      const badge = klopSemua
        ? `<div style="background:#dcfce7;color:#166534;padding:10px 12px;border-radius:8px;font-weight:700;font-size:13px;margin:10px 0;">${T.ok}</div>`
        : `<div style="background:#fee2e2;color:#991b1b;padding:10px 12px;border-radius:8px;font-weight:700;font-size:13px;margin:10px 0;">${T.warn}</div>`;

      const cacheWarn = selisihUI !== 0
        ? `<div style="background:#fef3c7;color:#92400e;padding:8px 10px;border-radius:8px;font-size:12px;margin-bottom:10px;">${T.cacheWarn(rp(selisihUI))}</div>`
        : '';

      const listHtml = items.length ? `
        <div style="margin-top:10px;border-top:1px solid #e2e8f0;padding-top:8px;">
          <div style="font-size:12px;font-weight:700;color:#475569;margin-bottom:6px;">${T.listTitle(items.length)}</div>
          <div style="max-height:180px;overflow-y:auto;font-size:12px;">
            ${items.map(it => `
              <div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px dashed #e2e8f0;">
                <div><b>${esc(it.nama)}</b><div style="font-size:11px;color:#64748b;">${T.stokDb}: ${it.stok_master} | FIFO: ${it.stok_fifo}</div></div>
                <div style="font-weight:700;color:#b91c1c;">${rp(it.selisih_nilai)}</div>
              </div>
            `).join('')}
          </div>
        </div>` : '';

      ov.innerHTML = `
        <div style="background:#fff;color:#0f172a;border-radius:12px;max-width:460px;width:100%;padding:18px;box-shadow:0 10px 30px rgba(0,0,0,.25);font-family:sans-serif;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:15px;">${T.title}</strong>
            <button onclick="document.getElementById('ovCrossCheckModal').style.display='none'" style="border:none;background:#f1f5f9;border-radius:6px;padding:4px 10px;cursor:pointer;font-weight:700;">✕</button>
          </div>
          ${badge}
          ${cacheWarn}
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:10px;font-size:13px;line-height:1.8;">
            <div style="display:flex;justify-content:space-between;"><span>${T.lblBrowser}</span><b>${rp(totalBrowser)}</b></div>
            <div style="display:flex;justify-content:space-between;"><span>${T.lblMaster}</span><b>${rp(totalMaster)}</b></div>
            <div style="display:flex;justify-content:space-between;"><span>${T.lblFifo}</span><b>${rp(totalFifo)}</b></div>
            <div style="display:flex;justify-content:space-between;border-top:1px solid #cbd5e1;margin-top:4px;padding-top:4px;">
              <span>${T.lblDiff}</span>
              <b style="color:${selisihDB === 0 ? '#15803d' : '#b91c1c'};">${rp(selisihDB)}</b>
            </div>
          </div>
          ${listHtml}
          <div style="display:flex;gap:8px;margin-top:14px;justify-content:flex-end;">
            <button onclick="if(typeof tarikSemuaData==='function'){tarikSemuaData();setTimeout(bukaCrossCheckModal,1200);}" style="padding:8px 12px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;font-size:12px;font-weight:600;">${T.btnRefresh}</button>
            <button onclick="document.getElementById('ovCrossCheckModal').style.display='none'" style="padding:8px 14px;border-radius:8px;border:none;background:#0f172a;color:#fff;cursor:pointer;font-size:12px;font-weight:600;">${T.btnClose}</button>
          </div>
        </div>`;
    } catch (e) {
      ov.innerHTML = `<div style="background:#fff;color:#991b1b;border-radius:12px;max-width:420px;width:100%;padding:18px;">
        <b>${T.err}</b> ${esc(e.message)}
        <div style="margin-top:10px;text-align:right;"><button onclick="document.getElementById('ovCrossCheckModal').style.display='none'">${T.btnClose}</button></div>
      </div>`;
    }
  };

  setInterval(() => {
    const isOwn = typeof isPemilik === 'function' && isPemilik();
    let btn = document.getElementById('btnCrossCheckModal');
    if (!isOwn) { if (btn) btn.style.display = 'none'; return; }
    const T = DICT_CC[getLangCC()] || DICT_CC.id;
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'btnCrossCheckModal';
      btn.onclick = window.bukaCrossCheckModal;
      btn.style.cssText = 'position:fixed;left:14px;bottom:14px;z-index:890;padding:8px 12px;border-radius:999px;background:#0f172a;color:#fff;border:1px solid #334155;font-weight:700;font-size:12px;box-shadow:0 4px 10px rgba(0,0,0,.2);cursor:pointer;';
      document.body.appendChild(btn);
    }
    if (btn.textContent !== T.btn) btn.textContent = T.btn;
    btn.style.display = 'inline-block';
  }, 2000);
})();

