// js/kanibal.js — Fitur 1-Klik Pecah / Kanibal Barang HoroPOS (ID / EN / ZH)
(function () {
  const fmtRp = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

  const I18N = {
    id: {
      title: '🔧 Pecah / Kanibal Barang',
      close: 'Tutup',
      step1: '1. Pilih Jam Utuh (Stok ≥ 1)',
      infoEmpty: 'Pilih jam utuh untuk melihat stok dan modal (HPP).',
      step2: '2. Komponen Pecahan (Masuk ke Sparepart)',
      addBtn: '+ Tambah Komponen',
      colName: 'Nama Sparepart',
      colCost: 'Modal (HPP)',
      colSell: 'Harga Jual',
      selectOpt: '-- Pilih Jam Tangan --',
      stock: 'Stok',
      cost: 'Modal',
      curStock: 'Stok saat ini',
      unitCost: 'Modal (HPP) 1 Unit',
      defBracelet: (n) => `Rantai ${n}`,
      defHead: (n) => `Kanibal: Kepala/Mesin ${n}`,
      phName: 'Nama komponen',
      phCost: 'HPP',
      phSell: 'Harga Jual',
      phNote: 'Catatan (opsional, misal: Rantai dijual terpisah)',
      statusOk: (t) => `✅ Modal Cocok 100% (${t}). Siap diproses.`,
      statusDiff: (t, s) => `⚠️ Total Pecahan: ${t} | Selisih terhadap Modal Asal: ${s}`,
      submit: 'Proses Pecah / Kanibal',
      processing: 'Memproses...',
      errEmptyName: 'Semua nama komponen wajib diisi.',
      errNoStore: 'ID Toko tidak ditemukan. Silakan muat ulang halaman.',
      okMsg: (n, c) => `Berhasil! 1 unit "${n}" dipecah menjadi ${c} sparepart kanibal.`,
      errFail: 'Gagal memproses kanibal: ',
    },
    en: {
      title: '🔧 Split / Cannibalize Item',
      close: 'Close',
      step1: '1. Select Complete Watch (Stock ≥ 1)',
      infoEmpty: 'Select a complete watch to view stock and cost (COGS).',
      step2: '2. Split Components (Added to Spare Parts)',
      addBtn: '+ Add Component',
      colName: 'Spare Part Name',
      colCost: 'Cost (COGS)',
      colSell: 'Selling Price',
      selectOpt: '-- Select Watch --',
      stock: 'Stock',
      cost: 'Cost',
      curStock: 'Current stock',
      unitCost: 'Unit Cost (COGS)',
      defBracelet: (n) => `Bracelet ${n}`,
      defHead: (n) => `Cannibal: Head/Movement ${n}`,
      phName: 'Component name',
      phCost: 'Cost',
      phSell: 'Sell Price',
      phNote: 'Notes (optional, e.g. Bracelet sold separately)',
      statusOk: (t) => `✅ Cost Matches 100% (${t}). Ready to process.`,
      statusDiff: (t, s) => `⚠️ Split Total: ${t} | Difference from Original Cost: ${s}`,
      submit: 'Process Split / Cannibalize',
      processing: 'Processing...',
      errEmptyName: 'All component names are required.',
      errNoStore: 'Store ID not found. Please reload the page.',
      okMsg: (n, c) => `Success! 1 unit of "${n}" has been split into ${c} cannibalized spare parts.`,
      errFail: 'Failed to process split: ',
    },
    zh: {
      title: '🔧 拆分 / 拆件商品',
      close: '关闭',
      step1: '1. 选择完整手表（库存 ≥ 1）',
      infoEmpty: '选择完整手表以查看库存和成本（进价）。',
      step2: '2. 拆分配件（将入库至配件）',
      addBtn: '+ 添加配件',
      colName: '配件名称',
      colCost: '成本（进价）',
      colSell: '售价',
      selectOpt: '-- 请选择手表 --',
      stock: '库存',
      cost: '成本',
      curStock: '当前库存',
      unitCost: '单件成本（进价）',
      defBracelet: (n) => `表带 ${n}`,
      defHead: (n) => `拆件：表头/机芯 ${n}`,
      phName: '配件名称',
      phCost: '成本',
      phSell: '售价',
      phNote: '备注（选填，例如：表带单独出售）',
      statusOk: (t) => `✅ 成本 100% 匹配（${t}）。可以处理。`,
      statusDiff: (t, s) => `⚠️ 拆分总计：${t} | 与原成本差额：${s}`,
      submit: '执行拆分 / 拆件',
      processing: '处理中...',
      errEmptyName: '请填写所有配件名称。',
      errNoStore: '未找到店铺 ID，请刷新页面。',
      okMsg: (n, c) => `成功！1 件“${n}”已拆分为 ${c} 个拆件配件。`,
      errFail: '拆分处理失败：',
    },
  };

  function getLang() {
    const raw = String(
      localStorage.getItem('ta_lang') ||
      (typeof db !== 'undefined' && db.settings?.bahasa_default) ||
      'id'
    ).toLowerCase();
    if (raw.startsWith('en')) return 'en';
    if (raw.startsWith('zh') || raw.startsWith('cn')) return 'zh';
    return 'id';
  }

  function t() {
    return I18N[getLang()] || I18N.id;
  }

  function buatModalKanibal() {
    const existing = document.getElementById('modalKanibal');
    if (existing) existing.remove();
    const L = t();

    const html = `
      <div id="modalKanibal" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:9999;align-items:center;justify-content:center;padding:16px;">
        <div style="background:#fff;color:#1e293b;border-radius:12px;max-width:640px;width:100%;max-height:90vh;overflow:auto;padding:20px;box-shadow:0 20px 40px rgba(0,0,0,.25);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
            <h3 style="margin:0;font-size:18px;">${L.title}</h3>
            <button type="button" onclick="tutupModalKanibal()" style="border:none;background:#e2e8f0;padding:6px 12px;border-radius:6px;cursor:pointer;">${L.close}</button>
          </div>

          <label style="font-size:13px;font-weight:600;">${L.step1}</label>
          <select id="kanibalProdukAsal" onchange="onPilihProdukKanibal()" style="width:100%;padding:9px;margin:6px 0 12px;border:1px solid #cbd5e1;border-radius:8px;"></select>

          <div id="kanibalInfoAsal" style="background:#f8fafc;border:1px solid #e2e8f0;padding:10px 12px;border-radius:8px;margin-bottom:14px;font-size:13px;">
            ${L.infoEmpty}
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <label style="font-size:13px;font-weight:600;">${L.step2}</label>
            <button type="button" onclick="tambahBarisKanibal()" style="background:#0ea5e9;color:#fff;border:none;padding:5px 10px;border-radius:6px;font-size:12px;cursor:pointer;">${L.addBtn}</button>
          </div>

          <div style="display:grid;grid-template-columns:2fr 1fr 1fr auto;gap:6px;font-size:11px;color:#64748b;margin-bottom:4px;padding:0 2px;">
            <span>${L.colName}</span><span>${L.colCost}</span><span>${L.colSell}</span><span></span>
          </div>
          <div id="kanibalListPecahan" style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px;"></div>

          <div id="kanibalStatusHpp" style="padding:10px 12px;border-radius:8px;font-size:13px;font-weight:600;margin-bottom:12px;background:#fef2f2;color:#b91c1c;"></div>

          <input id="kanibalCatatan" type="text" placeholder="${L.phNote}" style="width:100%;box-sizing:border-box;padding:9px;border:1px solid #cbd5e1;border-radius:8px;margin-bottom:14px;" />

          <button id="btnProsesKanibal" type="button" onclick="prosesKanibalBarang()" disabled
            style="width:100%;padding:11px;border:none;border-radius:8px;background:#16a34a;color:#fff;font-weight:700;cursor:pointer;opacity:.5;">
            ${L.submit}
          </button>
        </div>
      </div>`;
    document.body.insertAdjacentHTML('beforeend', html);
  }

  const safeEsc = (v) => (typeof esc === 'function' ? esc(v) : String(v ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));

  let hppAsalAktif = 0;

  window.bukaModalKanibal = function () {
    buatModalKanibal();
    const L = t();
    const sel = document.getElementById('kanibalProdukAsal');
    const daftarProduk = (typeof db !== 'undefined' && Array.isArray(db.produk) ? db.produk : [])
      .filter((p) => Number(p.stok || 0) >= 1);

    sel.innerHTML = `<option value="">${L.selectOpt}</option>` +
      daftarProduk.map((p) => {
        const hpp = Number(p.harga_beli || 0);
        return `<option value="${safeEsc(p.id)}" data-hpp="${hpp}" data-stok="${safeEsc(p.stok)}" data-nama="${safeEsc(p.nama)}">
          ${safeEsc(p.nama)} (${L.stock}: ${safeEsc(p.stok)} | ${L.cost}: ${fmtRp(hpp)})
        </option>`;
      }).join('');

    document.getElementById('kanibalListPecahan').innerHTML = '';
    document.getElementById('kanibalCatatan').value = '';
    hppAsalAktif = 0;
    hitungSisaHppKanibal();
    document.getElementById('modalKanibal').style.display = 'flex';
  };

  window.tutupModalKanibal = function () {
    const m = document.getElementById('modalKanibal');
    if (m) m.style.display = 'none';
  };

  window.onPilihProdukKanibal = function () {
    const L = t();
    const sel = document.getElementById('kanibalProdukAsal');
    const opt = sel.options[sel.selectedIndex];
    if (!opt || !opt.value) {
      hppAsalAktif = 0;
      document.getElementById('kanibalInfoAsal').textContent = L.infoEmpty;
      document.getElementById('kanibalListPecahan').innerHTML = '';
      hitungSisaHppKanibal();
      return;
    }

    const nama = opt.dataset.nama;
    hppAsalAktif = Number(opt.dataset.hpp || 0);
    document.getElementById('kanibalInfoAsal').innerHTML =
      `<strong>${safeEsc(nama)}</strong><br>${L.curStock}: <strong>${safeEsc(opt.dataset.stok)}</strong> | ${L.unitCost}: <strong>${fmtRp(hppAsalAktif)}</strong>`;

    const estRantai = Math.round((hppAsalAktif * 0.25) / 1000) * 1000;
    const estKepala = hppAsalAktif - estRantai;

    document.getElementById('kanibalListPecahan').innerHTML = '';
    tambahBarisKanibal(L.defBracelet(nama), estRantai, 0);
    tambahBarisKanibal(L.defHead(nama), estKepala, 0);
    hitungSisaHppKanibal();
  };

  window.tambahBarisKanibal = function (nama = '', hpp = 0, hargaJual = 0) {
    const L = t();
    const wrap = document.getElementById('kanibalListPecahan');
    const row = document.createElement('div');
    row.className = 'baris-kanibal';
    row.style.cssText = 'display:grid;grid-template-columns:2fr 1fr 1fr auto;gap:6px;align-items:center;';
    row.innerHTML = `
      <input type="text" class="k-nama" value="${safeEsc(nama)}" placeholder="${L.phName}" style="padding:7px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;" />
      <input type="number" class="k-hpp" value="${Number(hpp || 0)}" placeholder="${L.phCost}" oninput="hitungSisaHppKanibal()" style="padding:7px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;" />
      <input type="number" class="k-jual" value="${Number(hargaJual || 0)}" placeholder="${L.phSell}" style="padding:7px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;" />
      <button type="button" onclick="this.parentElement.remove();hitungSisaHppKanibal();" style="border:none;background:#fee2e2;color:#b91c1c;padding:7px 9px;border-radius:6px;cursor:pointer;">✕</button>
    `;
    wrap.appendChild(row);
    hitungSisaHppKanibal();
  };

  window.hitungSisaHppKanibal = function () {
    const L = t();
    const inputs = document.querySelectorAll('#kanibalListPecahan .k-hpp');
    let total = 0;
    inputs.forEach((el) => (total += Number(el.value || 0)));

    const sisa = hppAsalAktif - total;
    const box = document.getElementById('kanibalStatusHpp');
    const btn = document.getElementById('btnProsesKanibal');
    const cocok = hppAsalAktif > 0 && sisa === 0 && inputs.length > 0;

    if (cocok) {
      box.style.background = '#dcfce7';
      box.style.color = '#166534';
      box.textContent = L.statusOk(fmtRp(total));
      btn.disabled = false;
      btn.style.opacity = '1';
    } else {
      box.style.background = '#fef2f2';
      box.style.color = '#b91c1c';
      box.textContent = L.statusDiff(fmtRp(total), fmtRp(sisa));
      btn.disabled = true;
      btn.style.opacity = '.5';
    }
  };

  window.prosesKanibalBarang = async function () {
    const L = t();
    const produkId = document.getElementById('kanibalProdukAsal').value;
    const catatan = document.getElementById('kanibalCatatan').value.trim();
    const rows = document.querySelectorAll('#kanibalListPecahan .baris-kanibal');

    const pecahan = [];
    for (const r of rows) {
      const nama = r.querySelector('.k-nama').value.trim();
      const harga_beli = Number(r.querySelector('.k-hpp').value || 0);
      const harga_jual = Number(r.querySelector('.k-jual').value || 0);
      if (!nama) return alert(L.errEmptyName);
      pecahan.push({ nama, harga_beli, harga_jual, harga_servis: harga_jual });
    }

    const btn = document.getElementById('btnProsesKanibal');
    btn.disabled = true;
    btn.textContent = L.processing;

    try {
      const tokoId = currentTenant?.toko?.id;
      const userName = currentTenant?.profil?.nama || currentTenant?.profil?.username || 'Admin';
      const userRole = currentTenant?.profil?.role || 'owner';

      if (!tokoId) throw new Error(L.errNoStore);

      const { data, error } = await supabaseClient.rpc('pecah_kanibal_barang', {
        p_toko_id: tokoId,
        p_produk_id: produkId,
        p_pecahan: pecahan,
        p_catatan: catatan || null,
        p_user_name: userName,
        p_role: userRole,
      });

      if (error) throw error;

      alert(L.okMsg(data.produk_asal, pecahan.length));
      tutupModalKanibal();
      location.reload();
    } catch (err) {
      alert(L.errFail + (err.message || err));
    } finally {
      btn.disabled = false;
      btn.textContent = L.submit;
    }
  };
  
    // Sinkronisasi label tombol Kanibal otomatis (ID / EN / ZH)
  const BTN_LABEL = { id: 'Kanibal', en: 'Split', zh: '拆件' };

  function syncTombolKanibal() {
    const label = BTN_LABEL[getLang()] || BTN_LABEL.id;
    document.querySelectorAll('button[onclick*="bukaModalKanibal"]').forEach((btn) => {
      if (btn.textContent.trim() !== label) btn.textContent = label;
    });
  }

  syncTombolKanibal();
  document.addEventListener('DOMContentLoaded', syncTombolKanibal);
  setTimeout(syncTombolKanibal, 800); // antisipasi setelah db.settings selesai dimuat
  document.addEventListener('click', () => setTimeout(syncTombolKanibal, 150));
  document.addEventListener('change', () => setTimeout(syncTombolKanibal, 150));
  window.addEventListener('storage', syncTombolKanibal);

})();
