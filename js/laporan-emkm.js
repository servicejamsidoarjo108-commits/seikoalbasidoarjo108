// === MODUL LAPORAN KEUANGAN SAK EMKM (KHUSUS PEMILIK) ===
(function () {
  if (typeof window.hitungLaporanKeuangan !== 'function' || window._emkmHooked) return;
  window._emkmHooked = true;

  const _prevHitungKeu = window.hitungLaporanKeuangan;

  function langEMKM() {
    if (typeof getLangAktif === 'function') return getLangAktif();
    const raw = (localStorage.getItem('ta_lang') || localStorage.getItem('horopos_lang') || 'id').toLowerCase();
    if (raw.startsWith('zh')) return 'zh';
    if (raw.startsWith('en')) return 'en';
    return 'id';
  }

  function tEMKM(k) {
    const L = langEMKM();
    const D = {
      id: {
        btnAset: '🏢 Aset Tetap', btnEkuitas: '💼 Modal & Prive', pphLbl: 'PPh Final UMKM (0,5%)',
        bebanKomisi: 'Beban Komisi Karyawan', bebanSusut: 'Beban Penyusutan Aset Tetap',
        bebanPph: 'Beban PPh Final (0,5%)', asetTetap: 'Aset Tetap (Nilai Buku)',
        dpServis: 'Pendapatan Diterima di Muka (DP Servis)', utangKomisi: 'Utang Komisi Karyawan',
        rincianEkuitas: 'Modal Disetor: {m} | Prive: -{p} | Saldo Laba: {l}',
        calkJudul: 'Catatan atas Laporan Keuangan (CaLK — SAK EMKM)',
        calkEntitas: 'Entitas:',
        calkIsi: 'Laporan disusun berdasarkan standar <b>SAK EMKM</b>. Persediaan dinilai dengan metode <b>FIFO</b>, dan Aset Tetap disusutkan menggunakan metode <b>Garis Lurus</b>.',
        calkFooter: 'Aset Tetap Aktif: <b>{n} unit</b> • Metode Persediaan: <b>FIFO</b> • Status Akrual: <b>DP Servis & Utang Komisi Aktif</b>',
        loadAset: '⏳ Memuat aset tetap...', phAsetNama: 'Nama (mis. Timegrapher)', phAsetHarga: 'Harga Beli (Rp)', phAsetUmur: 'Umur (bln)',
        btnSimpanAset: '+ Simpan Aset Tetap', kosongAset: 'Belum ada aset tetap.', bln: 'bln', perolehan: 'Perolehan:', susutBln: 'Susut/bln:',
        loadEk: '⏳ Memuat data ekuitas...', optModalAwal: 'Modal Awal', optSetorModal: 'Setor Modal', optPrive: 'Prive (Tarik Pemilik)',
        phNominal: 'Nominal (Rp)', phKet: 'Keterangan', btnSimpanEk: '+ Simpan Transaksi Ekuitas', kosongEk: 'Belum ada catatan modal/prive.',
        bebanAudit: 'Beban / (Laba) Selisih Audit Stok',
        bebanRusak: 'Beban Barang Rusak & Pemakaian Internal',
        errAsetInput: 'Isi nama aset dan harga beli.',
        okAsetSaved: 'Aset tetap disimpan.',
        confirmDelAset: 'Hapus aset tetap ini?',
        errEkNominal: 'Isi nominal lebih dari 0.',
        okEkSaved: 'Transaksi ekuitas disimpan.',
        confirmDelEk: 'Hapus catatan ekuitas ini?',
        rincianPiutang: 'Servis Selesai: {s} | Nota PO: {po}',
        rincianPiutangBat: ' | Baterai: {b}',
        infoModalBelum: 'ℹ️ Modal Awal belum dicatat di tombol Modal & Prive — seluruh Ekuitas sementara masuk ke Saldo Laba.',
        infoModalSudah: '✅ Modal Disetor sudah tercatat terpisah dari Saldo Laba.',
        fifoAktifTag: ' • HPP: FIFO Aktif',
      },
      en: {
        btnAset: '🏢 Fixed Assets', btnEkuitas: '💼 Capital & Drawings', pphLbl: 'SME Final Tax (0.5%)',
        bebanKomisi: 'Employee Commission Expense', bebanSusut: 'Fixed Asset Depreciation',
        bebanPph: 'Final Income Tax (0.5%)', asetTetap: 'Fixed Assets (Book Value)',
        dpServis: 'Unearned Revenue (Service DP)', utangKomisi: 'Commission Payable',
        rincianEkuitas: 'Paid-in Capital: {m} | Drawings: -{p} | Retained Earnings: {l}',
        calkJudul: 'Notes to Financial Statements (SAK EMKM)',
        calkEntitas: 'Entity:',
        calkIsi: 'Prepared in accordance with <b>SAK EMKM</b>. Inventory is valued using <b>FIFO</b>, and Fixed Assets are depreciated using the <b>Straight-Line</b> method.',
        calkFooter: 'Active Fixed Assets: <b>{n} unit(s)</b> • Inventory Method: <b>FIFO</b> • Accrual Status: <b>Service DP & Commission Payable Active</b>',
        loadAset: '⏳ Loading fixed assets...', phAsetNama: 'Name (e.g. Timegrapher)', phAsetHarga: 'Purchase Price (Rp)', phAsetUmur: 'Useful Life (mos)',
        btnSimpanAset: '+ Save Fixed Asset', kosongAset: 'No fixed assets yet.', bln: 'mos', perolehan: 'Cost:', susutBln: 'Depr./mo:',
        loadEk: '⏳ Loading equity data...', optModalAwal: 'Initial Capital', optSetorModal: 'Additional Capital', optPrive: 'Drawings (Owner Withdrawal)',
        phNominal: 'Amount (Rp)', phKet: 'Description', btnSimpanEk: '+ Save Equity Transaction', kosongEk: 'No capital/drawings records yet.',
        bebanAudit: 'Stock Audit Variance Expense / (Gain)',
        bebanRusak: 'Damaged Goods & Internal Use Expense',
        errAsetInput: 'Please enter the asset name and purchase price.',
        okAsetSaved: 'Fixed asset saved.',
        confirmDelAset: 'Delete this fixed asset?',
        errEkNominal: 'Please enter an amount greater than 0.',
        okEkSaved: 'Equity transaction saved.',
        confirmDelEk: 'Delete this equity record?',
        rincianPiutang: 'Completed Service: {s} | PO Invoice: {po}',
        rincianPiutangBat: ' | Battery: {b}',
        infoModalBelum: 'ℹ️ Initial Capital has not been recorded via Capital & Drawings — all Equity is temporarily grouped in Retained Earnings.',
        infoModalSudah: '✅ Paid-in Capital is recorded separately from Retained Earnings.',
        fifoAktifTag: ' • COGS: FIFO Active',
      },
      zh: {
        btnAset: '🏢 固定资产', btnEkuitas: '💼 资本与提款', pphLbl: '小微最终税 (0.5%)',
        bebanKomisi: '员工提成费用', bebanSusut: '固定资产折旧费',
        bebanPph: '最终所得税 (0.5%)', asetTetap: '固定资产（账面净值）',
        dpServis: '预收服务定金', utangKomisi: '应付员工提成',
        rincianEkuitas: '实收资本: {m} | 业主提款: -{p} | 留存收益: {l}',
        calkJudul: '财务报表附注 (SAK EMKM)',
        calkEntitas: '主体：',
        calkIsi: '本报表依据 <b>SAK EMKM</b> 编制。存货采用 <b>FIFO（先进先出法）</b> 计价，固定资产采用 <b>直线法</b> 计提折旧。',
        calkFooter: '有效固定资产：<b>{n} 台</b> • 存货计价法：<b>FIFO</b> • 权责发生制：<b>预收定金与应付提成已启用</b>',
        loadAset: '⏳ 正在加载固定资产...', phAsetNama: '名称（如校表仪）', phAsetHarga: '购置价格 (Rp)', phAsetUmur: '使用年限（月）',
        btnSimpanAset: '+ 保存固定资产', kosongAset: '暂无固定资产。', bln: '个月', perolehan: '原值：', susutBln: '月折旧：',
        loadEk: '⏳ 正在加载权益数据...', optModalAwal: '初始资本', optSetorModal: '追加投资', optPrive: '业主提款',
        phNominal: '金额 (Rp)', phKet: '备注', btnSimpanEk: '+ 保存权益记录', kosongEk: '暂无资本/提款记录。',
        bebanAudit: '库存盘点盈亏差异',
        bebanRusak: '商品损耗与内部领用费用',
        errAsetInput: '请填写资产名称和购置价格。',
        okAsetSaved: '固定资产已保存。',
        confirmDelAset: '确定删除该固定资产吗？',
        errEkNominal: '请输入大于 0 的金额。',
        okEkSaved: '权益记录已保存。',
        confirmDelEk: '确定删除该权益记录吗？',
        rincianPiutang: '已完工维修: {s} | PO账单: {po}',
        rincianPiutangBat: ' | 电池: {b}',
        infoModalBelum: 'ℹ️ 尚未在“资本与提款”记录初始资本——当前全部权益暂计入留存收益。',
        infoModalSudah: '✅ 实收资本已与留存收益分开记录。',
        fifoAktifTag: ' • 成本核算：FIFO 已启用',
      }
    };
    return (D[L] && D[L][k]) || D.id[k] || k;
  }


  // Helper sisip baris baru tepat di bawah elemen acuan (kompatibel <tr> maupun <div>)
  function sisipBaris(afterValId, newValId, labelText, color = '') {
    let valEl = $(newValId);
    if (valEl) {
      const lblEl = $(newValId + '_lbl');
      if (lblEl) {
        lblEl.removeAttribute('data-i18n-orig');
        lblEl.dataset.i18nSkip = '1';
        lblEl.textContent = labelText;
      }
      return valEl;
    }
    const refVal = $(afterValId);
    if (!refVal) return null;
    const refRow = refVal.closest('tr') || refVal.parentElement;
    if (!refRow || !refRow.parentElement) return null;

    const clone = refRow.cloneNode(true);
    clone.id = 'row_' + newValId;
    const cells = clone.children;
    if (cells.length >= 2) {
      cells[0].removeAttribute('data-i18n-orig');
      cells[0].dataset.i18nSkip = '1';
      cells[0].id = newValId + '_lbl';
      cells[0].textContent = labelText;
      cells[cells.length - 1].removeAttribute('data-i18n-orig');
      cells[cells.length - 1].removeAttribute('data-lt-id');
      cells[cells.length - 1].classList.remove('lt-clickable');
      cells[cells.length - 1].id = newValId;
      cells[cells.length - 1].textContent = rp(0);
      if (color) cells[cells.length - 1].style.color = color;
    }
    refRow.parentElement.insertBefore(clone, refRow.nextSibling);
    return $(newValId);
  }

  function pasangToolbarEMKM() {
    if (!isPemilik()) return;
    const info = $('keuPeriodeInfo');
    if (!info) return;
    if ($('barEMKM')) {
      const bA = $('btnAsetEMKM'); if (bA) bA.textContent = tEMKM('btnAset');
      const bE = $('btnEkuitasEMKM'); if (bE) bE.textContent = tEMKM('btnEkuitas');
      const lP = $('lblPphEMKM'); if (lP) lP.textContent = tEMKM('pphLbl');
      return;
    }

    const pphOn = localStorage.getItem('horopos_pph_emkm') === '1';
    const wrap = document.createElement('div');
    wrap.id = 'barEMKM';
    wrap.style.cssText = 'margin:8px 0 12px 0;display:flex;flex-wrap:wrap;gap:8px;align-items:center;';
    wrap.innerHTML = `
      <button type="button" id="btnAsetEMKM" class="btn-sm" style="background:#0f1f3d;color:#fbbf24;" onclick="togglePanelAsetEMKM()">${tEMKM('btnAset')}</button>
      <button type="button" id="btnEkuitasEMKM" class="btn-sm" style="background:#1e3a8a;color:#fff;" onclick="togglePanelEkuitasEMKM()">${tEMKM('btnEkuitas')}</button>
      <label style="display:inline-flex;align-items:center;gap:5px;font-size:12px;background:#f8fafc;border:1px solid #cbd5e1;padding:5px 10px;border-radius:8px;cursor:pointer;margin:0;">
        <input type="checkbox" id="chkPphEMKM" ${pphOn ? 'checked' : ''} onchange="localStorage.setItem('horopos_pph_emkm', this.checked?'1':'0'); hitungLaporanKeuangan();">
        <span id="lblPphEMKM">${tEMKM('pphLbl')}</span>
      </label>
      <div id="panelEMKM" style="display:none;width:100%;background:#fff;border:1.5px solid #cbd5e1;border-radius:10px;padding:12px;margin-top:4px;"></div>
    `;
    info.parentElement.insertBefore(wrap, info.nextSibling);
  }

  // Hitung penyusutan garis lurus
  function hitungPenyusutanAset(asetList, refDate) {
    let susutBulanIni = 0;
    let totalNilaiBuku = 0;
    const yRef = refDate.getFullYear(), mRef = refDate.getMonth();

    asetList.filter(a => a.aktif !== false).forEach(a => {
      const harga = Number(a.harga_perolehan || 0);
      const sisa = Number(a.nilai_sisa || 0);
      const umur = Math.max(1, Number(a.umur_bulan || 48));
      const perBulan = Math.max(0, (harga - sisa) / umur);
      const tgl = new Date(a.tgl_beli || new Date());
      const bulanBerjalan = (yRef - tgl.getFullYear()) * 12 + (mRef - tgl.getMonth()) + 1;

      if (bulanBerjalan >= 1 && bulanBerjalan <= umur) {
        susutBulanIni += perBulan;
      }
      const akmBulan = Math.min(umur, Math.max(0, bulanBerjalan));
      const nilaiBuku = Math.max(sisa, harga - (akmBulan * perBulan));
      totalNilaiBuku += nilaiBuku;
    });

    return {
      susutBulanIni: Math.round(susutBulanIni),
      totalNilaiBuku: Math.round(totalNilaiBuku)
    };
  }

  // Panel CRUD Aset Tetap
    window.togglePanelAsetEMKM = async function () {
    const box = $('panelEMKM');
    if (!box) return;
    if (box.style.display === 'block' && box.dataset.mode === 'aset') {
      box.style.display = 'none'; return;
    }
    box.dataset.mode = 'aset';
    box.style.display = 'block';
    box.innerHTML = `<div style="font-size:12px;color:#64748b;">${tEMKM('loadAset')}</div>`;

    const { data, error } = await supabaseClient.from('aset_tetap').select('*').order('tgl_beli', { ascending: false });
    if (error) { box.innerHTML = `<div style="color:#b91c1c;font-size:12px;">${esc(error.message)}</div>`; return; }

    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <strong style="font-size:13px;">${tEMKM('btnAset')} (SAK EMKM)</strong>
        <button type="button" class="btn-sm ghost" onclick="$('panelEMKM').style.display='none'">✕</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:6px;margin-bottom:8px;">
        <input id="asetNama" placeholder="${tEMKM('phAsetNama')}" style="padding:7px;font-size:12px;">
        <input id="asetTgl" type="date" value="${new Date().toISOString().slice(0,10)}" style="padding:7px;font-size:12px;">
        <input id="asetHarga" type="number" placeholder="${tEMKM('phAsetHarga')}" style="padding:7px;font-size:12px;">
        <input id="asetUmur" type="number" value="48" placeholder="${tEMKM('phAsetUmur')}" style="padding:7px;font-size:12px;">
      </div>
      <button type="button" class="btn-sm ok" style="width:100%;margin-bottom:10px;" onclick="simpanAsetEMKM()">${tEMKM('btnSimpanAset')}</button>
      <div style="max-height:220px;overflow-y:auto;">
        ${(data || []).length ? data.map(a => `
          <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e2e8f0;padding:6px 0;font-size:12px;">
            <div>
              <strong>${esc(a.nama)}</strong> <span style="color:#64748b;">(${esc(a.tgl_beli)}, ${Number(a.umur_bulan || 0)} ${tEMKM('bln')})</span><br>
              <span>${tEMKM('perolehan')} <b>${rp(a.harga_perolehan)}</b> • ${tEMKM('susutBln')} <b>${rp(Math.round((a.harga_perolehan - (a.nilai_sisa||0)) / Math.max(1,a.umur_bulan)))}</b></span>
            </div>
            <button type="button" class="btn-sm danger" style="padding:4px 8px;min-height:auto;" data-id="${esc(a.id)}" onclick="hapusAsetEMKM(this.dataset.id)">✕</button>
          </div>
        `).join('') : `<div style="font-size:12px;color:#64748b;text-align:center;padding:10px;">${tEMKM('kosongAset')}</div>`}
      </div>
    `;
  };

  window.simpanAsetEMKM = async function () {
    const nama = ($('asetNama')?.value || '').trim();
    const tgl_beli = $('asetTgl')?.value || new Date().toISOString().slice(0,10);
    const harga_perolehan = Number($('asetHarga')?.value || 0);
    const umur_bulan = Math.max(1, Number($('asetUmur')?.value || 48));
    if (!nama || harga_perolehan <= 0) return flash(tEMKM('errAsetInput'), 'err');

    const { error } = await supabaseClient.from('aset_tetap').insert({ nama, tgl_beli, harga_perolehan, umur_bulan });
    if (error) return flash(error.message, 'err');
    flash(tEMKM('okAsetSaved'), 'ok');
    $('panelEMKM').dataset.mode = '';
    await togglePanelAsetEMKM();
    hitungLaporanKeuangan();
  };

  window.hapusAsetEMKM = async function (id) {
    if (!confirm(tEMKM('confirmDelAset'))) return;
    await supabaseClient.from('aset_tetap').delete().eq('id', id);
    $('panelEMKM').dataset.mode = '';
    await togglePanelAsetEMKM();
    hitungLaporanKeuangan();
  };

  // Panel CRUD Modal & Prive
    window.togglePanelEkuitasEMKM = async function () {
    const box = $('panelEMKM');
    if (!box) return;
    if (box.style.display === 'block' && box.dataset.mode === 'ekuitas') {
      box.style.display = 'none'; return;
    }
    box.dataset.mode = 'ekuitas';
    box.style.display = 'block';
    box.innerHTML = `<div style="font-size:12px;color:#64748b;">${tEMKM('loadEk')}</div>`;

    const { data, error } = await supabaseClient.from('ekuitas_transaksi').select('*').order('tanggal', { ascending: false });
    if (error) { box.innerHTML = `<div style="color:#b91c1c;font-size:12px;">${esc(error.message)}</div>`; return; }

    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <strong style="font-size:13px;">${tEMKM('btnEkuitas')} (SAK EMKM)</strong>
        <button type="button" class="btn-sm ghost" onclick="$('panelEMKM').style.display='none'">✕</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:6px;margin-bottom:8px;">
        <select id="ekJenis" style="padding:7px;font-size:12px;">
          <option value="modal_awal">${tEMKM('optModalAwal')}</option>
          <option value="setor_modal">${tEMKM('optSetorModal')}</option>
          <option value="prive">${tEMKM('optPrive')}</option>
        </select>
        <input id="ekTgl" type="date" value="${new Date().toISOString().slice(0,10)}" style="padding:7px;font-size:12px;">
        <input id="ekNominal" type="number" placeholder="${tEMKM('phNominal')}" style="padding:7px;font-size:12px;">
        <input id="ekKet" placeholder="${tEMKM('phKet')}" style="padding:7px;font-size:12px;">
      </div>
      <button type="button" class="btn-sm ok" style="width:100%;margin-bottom:10px;" onclick="simpanEkuitasEMKM()">${tEMKM('btnSimpanEk')}</button>
      <div style="max-height:220px;overflow-y:auto;">
        ${(data || []).length ? data.map(e => `
          <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e2e8f0;padding:6px 0;font-size:12px;">
            <div>
              <strong>${e.jenis === 'modal_awal' ? tEMKM('optModalAwal') : (e.jenis === 'setor_modal' ? tEMKM('optSetorModal') : tEMKM('optPrive'))}</strong> <span style="color:#64748b;">(${esc(e.tanggal)})</span> — <b>${rp(e.nominal)}</b><br>
              <span style="color:#64748b;">${esc(e.keterangan || '-')}</span>
            </div>
            <button type="button" class="btn-sm danger" style="padding:4px 8px;min-height:auto;" data-id="${esc(e.id)}" onclick="hapusEkuitasEMKM(this.dataset.id)">✕</button>
          </div>
        `).join('') : `<div style="font-size:12px;color:#64748b;text-align:center;padding:10px;">${tEMKM('kosongEk')}</div>`}
      </div>
    `;
  };

  window.simpanEkuitasEMKM = async function () {
    const jenis = $('ekJenis')?.value || 'modal_awal';
    const tanggal = $('ekTgl')?.value || new Date().toISOString().slice(0,10);
    const nominal = Number($('ekNominal')?.value || 0);
    const keterangan = ($('ekKet')?.value || '').trim();
    if (nominal <= 0) return flash(tEMKM('errEkNominal'), 'err');

    const { error } = await supabaseClient.from('ekuitas_transaksi').insert({ jenis, tanggal, nominal, keterangan });
    if (error) return flash(error.message, 'err');
    flash(tEMKM('okEkSaved'), 'ok');
    $('panelEMKM').dataset.mode = '';
    await togglePanelEkuitasEMKM();
    hitungLaporanKeuangan();
  };

  window.hapusEkuitasEMKM = async function (id) {
    if (!confirm(tEMKM('confirmDelEk'))) return;
    await supabaseClient.from('ekuitas_transaksi').delete().eq('id', id);
    $('panelEMKM').dataset.mode = '';
    await togglePanelEkuitasEMKM();
    hitungLaporanKeuangan();
  };

    function renderCaLK(asetList) {
    const nrPasiva = $('nr_total_pasiva');
    if (!nrPasiva) return;
    const cardRef = nrPasiva.closest('.card') || nrPasiva.parentElement;
    if (!cardRef || !cardRef.parentElement) return;

    let calk = $('cardCaLK_EMKM');
    if (!calk) {
      calk = document.createElement('div');
      calk.id = 'cardCaLK_EMKM';
      calk.className = 'card';
      calk.style.cssText = 'margin-top:12px;background:#f8fafc;border:1px solid #cbd5e1;';
      cardRef.parentElement.insertBefore(calk, cardRef.nextSibling);
    }

    const tokoNama = (db.settings && db.settings.nama_toko) || 'HoroPOS Store';
    const jmlAset = (asetList || []).filter(a => a.aktif !== false).length;
    calk.innerHTML = `
      <div style="font-weight:700;font-size:13px;color:#0f1f3d;margin-bottom:6px;">📑 ${tEMKM('calkJudul')}</div>
      <div style="font-size:12px;color:#334155;line-height:1.5;">
        <div><b>${tEMKM('calkEntitas')}</b> ${esc(tokoNama)}</div>
        <div>${tEMKM('calkIsi')}</div>
        <div style="margin-top:4px;color:#475569;">${tEMKM('calkFooter').replace('{n}', jmlAset)}</div>
      </div>
    `;
  }

  // Hook utama ke hitungLaporanKeuangan
  window.hitungLaporanKeuangan = function () {
    _prevHitungKeu();
    if (!isPemilik() || !supabaseClient) return;
    pasangToolbarEMKM();

    const bln = $('keuFilterBulan') ? Number($('keuFilterBulan').value) : new Date().getMonth();
    const thn = $('keuFilterTahun') ? Number($('keuFilterTahun').value) : new Date().getFullYear();
    const awalBln = new Date(thn, bln, 1).toISOString();
    const akhirBln = new Date(thn, bln + 1, 1).toISOString();
    const set = (id, val) => { const el = $(id); if (el) el.textContent = rp(val); };

    const isKatBatPrive = (kat) => (
      typeof window.isKategoriBateraiPrive === 'function'
        ? window.isKategoriBateraiPrive(kat)
        : ['PRIVE', 'SAUDARA', 'PRIBADI', 'KELUARGA'].includes(String(kat || '').trim().toUpperCase())
    );

    const cache = typeof window.__ambilCacheKeu === 'function' ? window.__ambilCacheKeu : (n, b, t, fn) => fn();
    // komisi_karyawan & pemakaian_baterai_gratis (Prive) sengaja TANPA filter tanggal untuk Neraca / Ekuitas kumulatif lintas bulan.
    return Promise.all([
      cache('aset_tetap', 'all', 'all', () => supabaseClient.from('aset_tetap').select('*').eq('aktif', true)),
      cache('ekuitas', 'all', 'all', () => supabaseClient.from('ekuitas_transaksi').select('*')),
      cache('komisi', 'all', 'all', () => supabaseClient.from('komisi_karyawan').select('nominal_komisi, waktu, sudah_dibayar')),
      cache('stok_batch_sisa', 'all', 'all', () => supabaseClient.from('stok_batch').select('qty_sisa, harga_beli').gt('qty_sisa', 0)),
      cache('mutasi_emkm', bln, thn, () => supabaseClient.from('stok_batch_mutasi').select('tipe, qty, harga_beli').neq('ref_tipe', 'audit').gte('created_at', awalBln).lt('created_at', akhirBln)),
      cache('audit_barang', bln, thn, () => supabaseClient.from('audit_barang').select('nilai_selisih, catatan').gte('waktu', awalBln).lt('waktu', akhirBln)),
      cache('bat_gratis_all', 'all', 'all', () => supabaseClient.from('pemakaian_baterai_gratis').select('kategori, total_hpp, qty, hpp_satuan, created_at'))
    ]).then(([rAset, rEk, rKom, rBatch, rMut, rAud, rBatG]) => {
      const asetList = (!rAset.error && rAset.data) ? rAset.data : [];
      const ekList = (!rEk.error && rEk.data) ? rEk.data : [];
      const komList = (!rKom.error && rKom.data) ? rKom.data : [];
      const batGratisAll = (!rBatG?.error && Array.isArray(rBatG?.data)) ? rBatG.data : (db.bateraiGratis || []);

      // 1. LABA RUGI SAK EMKM (PRIVE dikeluarkan dari bebanBateraiGratis di hitungLaporan)
      const L = hitungLaporan(bln, thn);
      let hppProduk = L.hppJual;
      let hppPart = L.hppServis;
      let hppBat = L.hppBat;
      let totalHpp = L.totalHpp;
      const adaMutasiFifo = !rMut.error && Array.isArray(rMut.data) && rMut.data.length > 0;
      if (adaMutasiFifo) {
        hppProduk = 0;
        hppPart = 0;
        hppBat = 0;
        rMut.data.forEach(m => {
          const nil = Number(m.qty || 0) * Number(m.harga_beli || 0);
          if (m.tipe === 'produk') hppProduk += nil;
          else if (m.tipe === 'sparepart') hppPart += nil;
          else if (m.tipe === 'stok_baterai') hppBat += nil;
        });
        totalHpp = hppProduk + hppPart + hppBat;
        const info = $('keuPeriodeInfo');
        if (info && !info.textContent.includes('FIFO')) {
          info.textContent += tEMKM('fifoAktifTag');
        }
      }
      const labaKotor = L.totalPendapatan - totalHpp;
      set('lr_pen_jual', L.penJual);
      set('lr_pen_servis', L.penServis);
      set('lr_pen_baterai', L.penBat);
      set('lr_pen_lain', L.penLain);
      set('lr_total_pendapatan', L.totalPendapatan);
      set('lr_hpp_produk', hppProduk);
      set('lr_hpp_part', hppPart);
      set('lr_hpp_baterai', hppBat);
      set('lr_total_hpp', totalHpp);
      set('lr_laba_kotor', labaKotor);
      set('lr_beban_mdr', L.bebanMdr);
      set('lr_beban_baterai_gratis', L.bebanBateraiGratis);
      set('lr_beban_kas_kecil', L.bebanKasKecil);
      set('lr_beban_lain', L.bebanLain);
      set('lr_beban_bulanan', L.bebanBulanan);


      const bebanKomisi = komList
        .filter(k => k.waktu >= awalBln && k.waktu < akhirBln)
        .reduce((s, k) => s + Number(k.nominal_komisi || 0), 0);

      const susutPeriode = hitungPenyusutanAset(asetList, new Date(thn, bln, 15)).susutBulanIni;
      const pphAktif = localStorage.getItem('horopos_pph_emkm') === '1';
      const BATAS_BEBAS_PPH = 500000000;
      let omzetYtdSebelumnya = 0;
      for (let m = 0; m < bln; m++) {
        omzetYtdSebelumnya += Number(hitungLaporan(m, thn).totalPendapatan || 0);
      }
      const omzetKenaPajak = Math.max(0, (omzetYtdSebelumnya + L.totalPendapatan) - BATAS_BEBAS_PPH) - Math.max(0, omzetYtdSebelumnya - BATAS_BEBAS_PPH);
      const bebanPph = pphAktif ? Math.round(omzetKenaPajak * 0.005) : 0;

      const auditList = (!rAud.error && rAud.data) ? rAud.data : [];
      const rgxRusak = /^\s*\[(RUSAK|EXPIRED|INTERNAL)\]/i;
      const rusakList = auditList.filter(a => rgxRusak.test(String(a.catatan || '')));
      const opnameList = auditList.filter(a => !rgxRusak.test(String(a.catatan || '')));
      // nilai_selisih minus (kurang) = beban positif; nilai_selisih plus (lebih) = pengurang beban (laba)
      const bebanRusak = -rusakList.reduce((s, a) => s + Number(a.nilai_selisih || 0), 0);
      const bebanAudit = -opnameList.reduce((s, a) => s + Number(a.nilai_selisih || 0), 0);

      sisipBaris('lr_beban_lain', 'lr_beban_komisi', tEMKM('bebanKomisi'));
      sisipBaris('lr_beban_komisi', 'lr_beban_penyusutan', tEMKM('bebanSusut'));
      sisipBaris('lr_beban_penyusutan', 'lr_beban_rusak', tEMKM('bebanRusak'));
      sisipBaris('lr_beban_rusak', 'lr_beban_audit', tEMKM('bebanAudit'));
      sisipBaris('lr_beban_audit', 'lr_beban_pph', tEMKM('bebanPph'));

      set('lr_beban_komisi', bebanKomisi);
      set('lr_beban_penyusutan', susutPeriode);
      set('lr_beban_rusak', bebanRusak);
      set('lr_beban_audit', bebanAudit);
      set('lr_beban_pph', bebanPph);
      if ($('row_lr_beban_pph')) $('row_lr_beban_pph').style.display = pphAktif ? '' : 'none';

      const totalBebanEMKM = L.totalBeban + bebanKomisi + susutPeriode + bebanRusak + bebanAudit + bebanPph;
      const labaBersihEMKM = labaKotor - totalBebanEMKM;
      set('lr_total_beban', totalBebanEMKM);
      set('lr_laba_bersih', labaBersihEMKM);

      // 2. NERACA SAK EMKM (Posisi Saat Ini)
      const net = f => db.kas.filter(f).reduce((s, k) => s + (k.jenis === 'masuk' ? k.nominal : -k.nominal), 0);
      const kasTunai = net(k => k.metode === 'tunai');
      const saldoBank = db.bank.reduce((s, b) => s + saldoBankSistem(b), 0) + net(k => k.metode !== 'tunai' && !k.bank_id);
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
      set('nr_piutang', piutang);

      let notePiutang = $('nr_piutang_detail');
      if (!notePiutang && $('nr_piutang')) {
        notePiutang = document.createElement('div');
        notePiutang.id = 'nr_piutang_detail';
        notePiutang.style.cssText = 'font-size:11px;color:#475569;margin-top:2px;padding:4px 8px;background:#f1f5f9;border-radius:6px;text-align:left;';
        const rowPiutang = $('nr_piutang').closest('tr') || $('nr_piutang').parentElement;
        if (rowPiutang && rowPiutang.parentElement) {
          if (rowPiutang.tagName === 'TR') {
            const wrapRow = document.createElement('tr');
            const td = document.createElement('td');
            td.colSpan = 2;
            td.style.cssText = 'padding:2px 0;text-align:left;';
            td.appendChild(notePiutang);
            wrapRow.appendChild(td);
            rowPiutang.parentElement.insertBefore(wrapRow, rowPiutang.nextSibling);
          } else {
            rowPiutang.parentElement.insertBefore(notePiutang, rowPiutang.nextSibling);
          }
        }
      }
      if (notePiutang) {
        let txtPiutang = tEMKM('rincianPiutang')
          .replace('{s}', rp(piutangServis))
          .replace('{po}', rp(piutangPo));
        if (piutangBat > 0) {
          txtPiutang += tEMKM('rincianPiutangBat').replace('{b}', rp(piutangBat));
        }
        notePiutang.textContent = txtPiutang;
      }

      let persediaan = 0;
      if (!rBatch.error && Array.isArray(rBatch.data) && rBatch.data.length > 0) {
        persediaan = rBatch.data.reduce((s, b) => s + (Number(b.qty_sisa || 0) * Number(b.harga_beli || 0)), 0);
      } else {
        db.produk.forEach(p => persediaan += p.stok * (p.harga_beli || 0));
        db.sparePart.forEach(sp => persediaan += sp.stok * (sp.harga_beli || 0));
        db.stokBaterai.forEach(sb => persediaan += sb.stok * (sb.harga_beli || 0));
      }

      const nilaiBukuAset = hitungPenyusutanAset(asetList, new Date()).totalNilaiBuku;
      sisipBaris('nr_persediaan', 'nr_aset_tetap', tEMKM('asetTetap'));
      set('nr_aset_tetap', nilaiBukuAset);

      const totalAset = kasTunai + saldoBank + piutang + persediaan + nilaiBukuAset;

      // Kewajiban: Hutang Supplier + DP Servis Belum Selesai + Utang Komisi Belum Dibayar
      const hutangSup = db.pembelian.filter(p => p.status === 'hutang').reduce((s, p) => s + p.total, 0);
      const dpServisAktif = (db.servis || [])
        .filter(s => !['selesai', 'diambil'].includes(String(s.status || '').trim().toLowerCase()) && Number(s.dp || 0) > 0)
        .reduce((s, t) => s + Number(t.dp || 0), 0);
      const utangKomisi = komList
        .filter(k => !k.sudah_dibayar)
        .reduce((s, k) => s + Number(k.nominal_komisi || 0), 0);

      sisipBaris('nr_hutang', 'nr_dp_servis', tEMKM('dpServis'));
      sisipBaris('nr_dp_servis', 'nr_utang_komisi', tEMKM('utangKomisi'));
      set('nr_dp_servis', dpServisAktif);
      set('nr_utang_komisi', utangKomisi);

      const totalKewajiban = hutangSup + dpServisAktif + utangKomisi;
      const totalEkuitas = totalAset - totalKewajiban;

      set('nr_persediaan', persediaan);
      set('nr_total_aset', totalAset);
      set('nr_total_kewajiban', totalKewajiban);
      set('nr_ekuitas', totalEkuitas);
      set('nr_total_pasiva', totalKewajiban + totalEkuitas);

      // Rincian Ekuitas (Modal Disetor, Prive termasuk Baterai Prive, Saldo Laba)
      const modalDisetor = ekList.filter(e => e.jenis !== 'prive').reduce((s, e) => s + Number(e.nominal || 0), 0);
      const priveBaterai = batGratisAll
        .filter(x => isKatBatPrive(x.kategori))
        .reduce((s, x) => s + Number(x.total_hpp ?? (Number(x.qty || 1) * Number(x.hpp_satuan || 0))), 0);
      const totalPrive = ekList.filter(e => e.jenis === 'prive').reduce((s, e) => s + Number(e.nominal || 0), 0) + priveBaterai;
      const saldoLaba = totalEkuitas - modalDisetor + totalPrive;

      let noteEk = $('nr_ekuitas_detail');
      if (!noteEk && $('nr_ekuitas')) {
        noteEk = document.createElement('div');
        noteEk.id = 'nr_ekuitas_detail';
        noteEk.style.cssText = 'font-size:11px;color:#475569;margin-top:4px;padding:4px 8px;background:#f1f5f9;border-radius:6px;text-align:left;';
        const rowEk = $('nr_ekuitas').closest('tr') || $('nr_ekuitas').parentElement;
        if (rowEk && rowEk.parentElement) {
          if (rowEk.tagName === 'TR') {
            const wrapRow = document.createElement('tr');
            const td = document.createElement('td');
            td.colSpan = 2;
            td.style.cssText = 'padding:2px 0;text-align:left;';
            td.appendChild(noteEk);
            wrapRow.appendChild(td);
            rowEk.parentElement.insertBefore(wrapRow, rowEk.nextSibling);
          } else {
            rowEk.parentElement.insertBefore(noteEk, rowEk.nextSibling);
          }
        }
      }
      if (noteEk) {
        noteEk.style.textAlign = 'left';
        noteEk.textContent = tEMKM('rincianEkuitas')
          .replace('{m}', rp(modalDisetor))
          .replace('{p}', rp(totalPrive))
          .replace('{l}', rp(saldoLaba));
      }

      let statusEk = $('nr_ekuitas_status');
      if (!statusEk && noteEk && noteEk.parentElement) {
        statusEk = document.createElement('div');
        statusEk.id = 'nr_ekuitas_status';
        noteEk.parentElement.insertBefore(statusEk, noteEk.nextSibling);
      }
      if (statusEk) {
        if (modalDisetor === 0) {
          statusEk.style.cssText = 'font-size:11px;color:#92400e;background:#fffbeb;border:1px solid #fde68a;margin-top:4px;padding:4px 8px;border-radius:6px;text-align:left;line-height:1.4;';
          statusEk.textContent = tEMKM('infoModalBelum');
        } else {
          statusEk.style.cssText = 'font-size:11px;color:#166534;background:#f0fdf4;border:1px solid #bbf7d0;margin-top:4px;padding:4px 8px;border-radius:6px;text-align:left;line-height:1.4;';
          statusEk.textContent = tEMKM('infoModalSudah');
        }
      }

      renderCaLK(asetList);
    }).catch(err => console.warn('SAK EMKM fallback:', err.message));
  };
})();

// === RAPIKAN TAMPILAN LAPORAN KEUANGAN (SAK EMKM) ===
(function () {
  if (window._keuUiRapih) return;
  window._keuUiRapih = true;

  const style = document.createElement('style');
  style.id = 'styleKeuanganRapi';
  style.textContent = `
    #keuangan .card {
      border: 1px solid #e2e8f0;
      box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
      border-radius: 12px;
      overflow-x: auto;
    }
    #keuangan table {
      width: 100% !important;
      border-collapse: collapse;
      font-size: 12.5px;
    }
    #keuangan table td, #keuangan table th {
      padding: 7px 6px;
      border-bottom: 1px solid #f1f5f9;
      vertical-align: middle;
    }
    #keuangan table td:first-child,
    #keuangan table th:first-child {
      text-align: left !important;
      white-space: normal !important;
      word-break: break-word;
    }
    #keuangan table td:last-child,
    #keuangan table th:last-child {
      text-align: right !important;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      width: 1%;
    }
    #keuangan tr.keu-subtotal td {
      background: #f8fafc;
      font-weight: 700;
      border-top: 1px solid #cbd5e1;
      border-bottom: 1px solid #cbd5e1;
      color: #0f172a;
    }
    #keuangan tr.keu-grandtotal td {
      background: #eff6ff;
      font-weight: 800;
      font-size: 13.5px;
      border-top: 2px solid #1e3a8a;
      border-bottom: 2px solid #1e3a8a;
      color: #0f172a;
    }
    #keuangan .keu-minus { color: #b91c1c !important; font-weight: 700; }
    #keuangan .keu-plus  { color: #15803d !important; font-weight: 800; }
    #keuPeriodeInfo {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 8px 12px;
      font-size: 12px;
      color: #334155;
      margin: 8px 0 12px;
    }
    #boxToolbarEMKM {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      margin: 10px 0 14px;
      padding: 10px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
    }
  `;
  document.head.appendChild(style);

  function polesTabelKeuangan() {
    const sec = $('keuangan');
    if (!sec) return;

    // Paksa kolom pertama selalu rata kiri & kolom terakhir rata kanan
    sec.querySelectorAll('table tr').forEach(tr => {
      if (tr.cells && tr.cells.length >= 2) {
        tr.cells[0].style.setProperty('text-align', 'left', 'important');
        tr.cells[tr.cells.length - 1].style.setProperty('text-align', 'right', 'important');
      }
    });

    const subIds = ['lr_total_pendapatan', 'lr_total_hpp', 'lr_laba_kotor', 'lr_total_beban', 'nr_total_kewajiban'];
    const grandIds = ['lr_laba_bersih', 'nr_total_aset', 'nr_total_pasiva'];

    subIds.forEach(id => {
      const tr = $(id)?.closest('tr');
      if (tr) tr.classList.add('keu-subtotal');
    });
    grandIds.forEach(id => {
      const tr = $(id)?.closest('tr');
      if (tr) tr.classList.add('keu-grandtotal');
    });

    sec.querySelectorAll('[id^="lr_"], [id^="nr_"]').forEach(el => {
      if (el.id.endsWith('_detail') || el.id.endsWith('_status')) return;
      const txt = (el.textContent || '').trim();
      el.classList.remove('keu-minus', 'keu-plus');
      if (txt.startsWith('-') || txt.startsWith('Rp -') || txt.includes('(-')) {
        el.classList.add('keu-minus');
      } else if (el.id === 'lr_laba_bersih' && txt !== 'Rp 0' && txt !== '0') {
        el.classList.add('keu-plus');
      }
    });
  }

  if (typeof window.hitungLaporanKeuangan === 'function' && !window._polesKeuHooked) {
    window._polesKeuHooked = true;
    const _orig = window.hitungLaporanKeuangan;
    window.hitungLaporanKeuangan = function () {
      const res = _orig.apply(this, arguments);
      // Poles sekali setelah data async EMKM selesai (sebelumnya 2x setTimeout 250/900 ms)
      Promise.resolve(res).catch(() => {}).then(() => polesTabelKeuangan());
      return res;
    };
  }

  // === DEBOUNCE 300ms + IN-FLIGHT GUARD + TRAILING RUN (wrapper terluar) ===
  if (typeof window.hitungLaporanKeuangan === 'function' && !window._debounceKeuHooked) {
    window._debounceKeuHooked = true;
    const _inti = window.hitungLaporanKeuangan;
    let _timer = null, _sedangJalan = false, _antre = false;
    const jalankan = () => {
      if (_sedangJalan) { _antre = true; return; }
      _sedangJalan = true;
      let p;
      try { p = _inti(); } catch (e) { console.warn('hitungLaporanKeuangan:', e); }
      Promise.resolve(p).catch(() => {}).then(() => {
        _sedangJalan = false;
        if (_antre) { _antre = false; jalankan(); }
      });
    };
    window.hitungLaporanKeuangan = function () {
      clearTimeout(_timer);
      _timer = setTimeout(jalankan, 300);
    };
  }
})();

// === AUTO-REFRESH LAPORAN KEUANGAN SAAT DIBUKA ===
(function () {
  let _lastKeuVisible = false;
  let _lastKeuLang = '';

  setInterval(() => {
    // Pakai kontainer menu Laporan Keuangan, agar ganti sub-tab (Arus Kas/Neraca/L-R) tidak memicu hitung ulang
    const el = document.getElementById('keuangan') || document.getElementById('nr_persediaan') || document.getElementById('lr_total_pendapatan');
    const visible = !!(el && el.offsetParent !== null);
    const curLang = typeof getLangAktif === 'function'
      ? getLangAktif()
      : (localStorage.getItem('ta_lang') || localStorage.getItem('horopos_lang') || 'id').toLowerCase().slice(0, 2);

    if (visible && !_lastKeuVisible) {
      const blnEl = document.getElementById('keuFilterBulan');
      const thnEl = document.getElementById('keuFilterTahun');
      const now = new Date();
      if (blnEl && !blnEl.dataset.manualPilih) blnEl.value = String(now.getMonth());
      if (thnEl && !thnEl.dataset.manualPilih) thnEl.value = String(now.getFullYear());
      _lastKeuLang = curLang;
      if (typeof window.hitungLaporanKeuangan === 'function') window.hitungLaporanKeuangan();
    } else if (visible && _lastKeuLang && curLang !== _lastKeuLang) {
      _lastKeuLang = curLang;
      if (typeof window.hitungLaporanKeuangan === 'function') window.hitungLaporanKeuangan();
    }
    _lastKeuVisible = visible;
  }, 400);

  document.addEventListener('change', (e) => {
    if (e.target && (e.target.id === 'keuFilterBulan' || e.target.id === 'keuFilterTahun')) {
      e.target.dataset.manualPilih = '1';
    }
  });
})();

window._horoposLaporanEmkmLoaded = true;

