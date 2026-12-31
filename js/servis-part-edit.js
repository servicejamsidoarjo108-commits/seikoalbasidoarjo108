// js/servis-part-edit.js — Edit / Tambah Part Servis (Include Rp 0 atau Tambah Biaya) • ID / EN / ZH
(function () {
  const fmtRp = (n) => 'Rp ' + Math.round(Number(n || 0)).toLocaleString('id-ID');

  const I18N = {
    id: {
      btnOpen: '+ Edit Part Servis',
      title: 'Tambah / Edit Part Nota Servis',
      close: 'Tutup',
      lblServis: '1. Pilih Nota Servis Aktif',
      optServis: '-- Pilih Nota Servis --',
      lblPart: '2. Pilih Sparepart (Stok > 0)',
      optCustom: '-- Non-Stok (Jasa Tambahan / Part Luar) --',
      lblCustomName: 'Nama Jasa / Part Tambahan',
      phCustomName: 'Misal: Ganti Kaca / Poles Casing',
      lblQty: 'Jumlah (Qty)',
      lblMode: '3. Opsi Biaya ke Pelanggan',
      modeInclude: 'Include / Gratis (Rp 0) — Biaya nota tidak berubah',
      modeAdd: 'Tambah Biaya (Disetujui Pelanggan) — Menambah tagihan nota',
      lblPrice: 'Harga Tambahan per Unit (Rp)',
      lblNote: 'Catatan (Opsional)',
      phNote: 'Misal: Pelanggan setuju via WA tanggal 21/12',
      summaryNoAdd: (cur) => `Total Nota Tetap: ${cur} (Stok tetap terpotong rapi)`,
      summaryAdd: (cur, add, next) => `Total Lama: ${cur}  +  Tambahan: ${add}  →  Total Baru: ${next}`,
      submit: 'Simpan Perubahan Nota',
      processing: 'Menyimpan...',
      stock: 'Stok',
      errNoServis: 'Pilih nota servis terlebih dahulu.',
      errNoItem: 'Pilih sparepart atau isi nama komponen/jasa tambahan.',
      errPrice: 'Isi harga tambahan lebih dari 0 untuk mode Tambah Biaya.',
      errNoStore: 'ID Toko tidak ditemukan. Muat ulang halaman.',
      okMsg: (id, item, qty, add) =>
        add > 0
          ? `Berhasil! ${qty}x "${item}" ditambahkan ke nota ${id} (+${fmtRp(add)}).`
          : `Berhasil! ${qty}x "${item}" (Include Rp 0) dicatat ke nota ${id}.`,
      errFail: 'Gagal menyimpan: '
    },
    en: {
      btnOpen: '+ Edit Service Part',
      title: 'Add / Edit Service Ticket Part',
      close: 'Close',
      lblServis: '1. Select Service Ticket',
      optServis: '-- Select Service Ticket --',
      lblPart: '2. Select Spare Part (Stock > 0)',
      optCustom: '-- Non-Stock (Extra Service / External Part) --',
      lblCustomName: 'Extra Service / Part Name',
      phCustomName: 'e.g. Crystal Replacement / Case Polishing',
      lblQty: 'Quantity (Qty)',
      lblMode: '3. Customer Billing Option',
      modeInclude: 'Include / Free (Rp 0) — Invoice total unchanged',
      modeAdd: 'Add Charge (Customer Approved) — Adds to invoice total',
      lblPrice: 'Additional Price per Unit (Rp)',
      lblNote: 'Notes (Optional)',
      phNote: 'e.g. Approved by customer via WhatsApp',
      summaryNoAdd: (cur) => `Invoice Total Unchanged: ${cur} (Stock will still be deducted)`,
      summaryAdd: (cur, add, next) => `Current: ${cur}  +  Add: ${add}  →  New Total: ${next}`,
      submit: 'Save Ticket Update',
      processing: 'Saving...',
      stock: 'Stock',
      errNoServis: 'Please select a service ticket first.',
      errNoItem: 'Please select a spare part or enter an item/service name.',
      errPrice: 'Additional price must be greater than 0.',
      errNoStore: 'Store ID not found. Please reload the page.',
      okMsg: (id, item, qty, add) =>
        add > 0
          ? `Success! Added ${qty}x "${item}" to ticket ${id} (+${fmtRp(add)}).`
          : `Success! Recorded ${qty}x "${item}" (Included Rp 0) on ticket ${id}.`,
      errFail: 'Failed to save: '
    },
    zh: {
      btnOpen: '+ 补录维修配件',
      title: '维修单补录配件 / 增项费用',
      close: '关闭',
      lblServis: '1. 选择维修单',
      optServis: '-- 请选择维修单 --',
      lblPart: '2. 选择配件（库存 > 0）',
      optCustom: '-- 非库存（额外工费 / 外购配件）--',
      lblCustomName: '增项工费 / 配件名称',
      phCustomName: '例如：更换表镜 / 表壳抛光',
      lblQty: '数量',
      lblMode: '3. 客户费用选项',
      modeInclude: '包含在内 / 免费（Rp 0）— 不改变原维修单金额',
      modeAdd: '增加费用（客户已同意）— 累加到维修单总价',
      lblPrice: '单件增项价格 (Rp)',
      lblNote: '备注（选填）',
      phNote: '例如：客户已通过 WA 确认同意加价',
      summaryNoAdd: (cur) => `维修单总价不变：${cur}（库存仍会正常扣减）`,
      summaryAdd: (cur, add, next) => `原总价：${cur}  +  增项：${add}  →  新总价：${next}`,
      submit: '保存维修单修改',
      processing: '保存中...',
      stock: '库存',
      errNoServis: '请先选择维修单。',
      errNoItem: '请选择配件或填写增项名称。',
      errPrice: '增项模式下价格必须大于 0。',
      errNoStore: '未找到店铺 ID，请刷新页面。',
      okMsg: (id, item, qty, add) =>
        add > 0
          ? `成功！已向维修单 ${id} 添加 ${qty}x“${item}”（+${fmtRp(add)}）。`
          : `成功！已向维修单 ${id} 记录 ${qty}x“${item}”（包含 Rp 0）。`,
      errFail: '保存失败：'
    }
  };

  function getLang() {
    const raw = String(
      localStorage.getItem('ta_lang') ||
      (typeof db !== 'undefined' && db.settings?.bahasa_default) ||
      'id'
    ).toLowerCase();
    if (raw.startsWith('zh') || raw.includes('cn')) return 'zh';
    if (raw.startsWith('en')) return 'en';
    return 'id';
  }

  function T() {
    return I18N[getLang()] || I18N.id;
  }

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function getServisTotal(s) {
    return Number(s?.biaya_pelanggan ?? s?.biaya ?? s?.total ?? s?.estimasi ?? 0);
  }

  let listServis = [];
  let listPart = [];

  async function loadDataModal() {
    const tokoId = typeof currentTenant !== 'undefined' ? currentTenant?.toko?.id : null;
    if (typeof supabaseClient !== 'undefined' && supabaseClient && tokoId) {
      const [resS, resP] = await Promise.all([
        supabaseClient.from('servis').select('*').eq('toko_id', tokoId).order('id', { ascending: false }).limit(80),
        supabaseClient.from('sparepart').select('*').eq('toko_id', tokoId).gt('stok', 0).order('nama', { ascending: true })
      ]);
      listServis = Array.isArray(resS.data) ? resS.data : (typeof db !== 'undefined' && Array.isArray(db.servis) ? db.servis : []);
      listPart = Array.isArray(resP.data) ? resP.data : (typeof db !== 'undefined' && Array.isArray(db.sparePart) ? db.sparePart.filter((p) => Number(p.stok || 0) > 0) : []);
    } else {
      listServis = typeof db !== 'undefined' && Array.isArray(db.servis) ? db.servis : [];
      listPart = typeof db !== 'undefined' && Array.isArray(db.sparePart) ? db.sparePart.filter((p) => Number(p.stok || 0) > 0) : [];
    }
  }

  function buildModal() {
    const old = document.getElementById('modalServisPartEdit');
    if (old) old.remove();
    const L = T();

    const html = `
      <div id="modalServisPartEdit" style="display:none;position:fixed;inset:0;background:rgba(15,23,42,.6);z-index:10040;align-items:center;justify-content:center;padding:14px;">
        <div style="background:#fff;color:#0f172a;border-radius:12px;max-width:540px;width:100%;max-height:92vh;overflow:auto;padding:18px;box-shadow:0 20px 45px rgba(0,0,0,.3);font-family:system-ui,-apple-system,sans-serif;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
            <h3 style="margin:0;font-size:17px;color:#0f172a;">${esc(L.title)}</h3>
            <button type="button" onclick="tutupModalServisPart()" style="border:none;background:#e2e8f0;color:#0f172a;padding:6px 12px;border-radius:6px;font-weight:700;cursor:pointer;">${esc(L.close)}</button>
          </div>

          <label style="display:block;font-size:12.5px;font-weight:700;margin-bottom:4px;">${esc(L.lblServis)}</label>
          <select id="speServis" onchange="updatePreviewServisPart()" style="width:100%;padding:9px;border:1px solid #cbd5e1;border-radius:8px;margin-bottom:12px;font-size:13px;"></select>

          <label style="display:block;font-size:12.5px;font-weight:700;margin-bottom:4px;">${esc(L.lblPart)}</label>
          <select id="spePart" onchange="onPilihPartServis()" style="width:100%;padding:9px;border:1px solid #cbd5e1;border-radius:8px;margin-bottom:10px;font-size:13px;"></select>

          <div id="speWrapCustom" style="margin-bottom:10px;">
            <label style="display:block;font-size:12px;font-weight:700;color:#475569;margin-bottom:4px;">${esc(L.lblCustomName)}</label>
            <input id="speCustomName" type="text" placeholder="${esc(L.phCustomName)}" style="width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;" />
          </div>

          <div style="display:grid;grid-template-columns:110px 1fr;gap:10px;margin-bottom:12px;">
            <div>
              <label style="display:block;font-size:12px;font-weight:700;color:#475569;margin-bottom:4px;">${esc(L.lblQty)}</label>
              <input id="speQty" type="number" min="1" value="1" oninput="updatePreviewServisPart()" style="width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;" />
            </div>
            <div>
              <label style="display:block;font-size:12px;font-weight:700;color:#475569;margin-bottom:4px;">${esc(L.lblMode)}</label>
              <select id="speMode" onchange="onChangeModeServisPart()" style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;">
                <option value="include">${esc(L.modeInclude)}</option>
                <option value="add">${esc(L.modeAdd)}</option>
              </select>
            </div>
          </div>

          <div id="speWrapPrice" style="display:none;margin-bottom:12px;">
            <label style="display:block;font-size:12.5px;font-weight:700;color:#b45309;margin-bottom:4px;">${esc(L.lblPrice)}</label>
            <input id="spePrice" type="number" min="0" value="0" oninput="updatePreviewServisPart()" style="width:100%;box-sizing:border-box;padding:9px 10px;border:1px solid #f59e0b;border-radius:8px;font-size:14px;font-weight:700;" />
          </div>

          <div id="speSummary" style="padding:10px 12px;border-radius:8px;font-size:13px;font-weight:700;margin-bottom:12px;background:#f1f5f9;color:#0f172a;"></div>

          <label style="display:block;font-size:12px;font-weight:700;color:#475569;margin-bottom:4px;">${esc(L.lblNote)}</label>
          <input id="speNote" type="text" placeholder="${esc(L.phNote)}" style="width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;margin-bottom:14px;font-size:13px;" />

          <button id="btnSimpanServisPart" type="button" onclick="simpanServisPartEdit()"
            style="width:100%;padding:11px;border:none;border-radius:8px;background:#1e3a5f;color:#fff;font-weight:700;font-size:14px;cursor:pointer;">
            ${esc(L.submit)}
          </button>
        </div>
      </div>`;
    document.body.insertAdjacentHTML('beforeend', html);
  }

  window.bukaModalServisPart = async function (preselectServisId = '') {
    buildModal();
    const L = T();
    document.getElementById('modalServisPartEdit').style.display = 'flex';

    await loadDataModal();

    const selS = document.getElementById('speServis');
    selS.innerHTML = `<option value="">${esc(L.optServis)}</option>` +
      listServis.map((s) => {
        const cust = s.customer || s.nama || '-';
        const prod = s.produk || s.barang || '';
        const tot = getServisTotal(s);
        return `<option value="${esc(s.id)}" data-total="${tot}">${esc(s.id)} — ${esc(cust)}${prod ? ' (' + esc(prod) + ')' : ''} | ${fmtRp(tot)}</option>`;
      }).join('');

    if (preselectServisId) selS.value = preselectServisId;

    const selP = document.getElementById('spePart');
    selP.innerHTML = `<option value="">${esc(L.optCustom)}</option>` +
      listPart.map((p) => {
        const hrg = Number(p.harga_servis ?? p.harga_jual ?? p.harga ?? 0);
        return `<option value="${esc(p.id)}" data-harga="${hrg}">${esc(p.nama)} (${esc(L.stock)}: ${p.stok} | ${fmtRp(hrg)})</option>`;
      }).join('');

    onPilihPartServis();
    onChangeModeServisPart();
  };

  window.tutupModalServisPart = function () {
    const m = document.getElementById('modalServisPartEdit');
    if (m) m.style.display = 'none';
  };

  window.onPilihPartServis = function () {
    const sel = document.getElementById('spePart');
    const opt = sel.options[sel.selectedIndex];
    const hasPart = !!(opt && opt.value);
    document.getElementById('speWrapCustom').style.display = hasPart ? 'none' : 'block';
    if (hasPart) {
      document.getElementById('spePrice').value = Number(opt.dataset.harga || 0);
    }
    updatePreviewServisPart();
  };

  window.onChangeModeServisPart = function () {
    const mode = document.getElementById('speMode').value;
    document.getElementById('speWrapPrice').style.display = mode === 'add' ? 'block' : 'none';
    updatePreviewServisPart();
  };

  window.updatePreviewServisPart = function () {
    const L = T();
    const selS = document.getElementById('speServis');
    const optS = selS.options[selS.selectedIndex];
    const curTotal = optS && optS.value ? Number(optS.dataset.total || 0) : 0;
    const qty = Math.max(1, Number(document.getElementById('speQty').value || 1));
    const mode = document.getElementById('speMode').value;
    const price = Math.max(0, Number(document.getElementById('spePrice').value || 0));
    const addTotal = mode === 'add' ? qty * price : 0;

    const box = document.getElementById('speSummary');
    if (mode === 'add') {
      box.style.background = '#fef3c7';
      box.style.color = '#92400e';
      box.textContent = L.summaryAdd(fmtRp(curTotal), fmtRp(addTotal), fmtRp(curTotal + addTotal));
    } else {
      box.style.background = '#dcfce7';
      box.style.color = '#166534';
      box.textContent = L.summaryNoAdd(fmtRp(curTotal));
    }
  };

  window.simpanServisPartEdit = async function () {
    const L = T();
    const servisId = document.getElementById('speServis').value;
    const partId = document.getElementById('spePart').value || null;
    const customName = document.getElementById('speCustomName').value.trim() || null;
    const qty = Math.max(1, Number(document.getElementById('speQty').value || 1));
    const tambahBiaya = document.getElementById('speMode').value === 'add';
    const hargaSatuan = tambahBiaya ? Math.max(0, Number(document.getElementById('spePrice').value || 0)) : 0;
    const catatan = document.getElementById('speNote').value.trim() || null;

    if (!servisId) return alert(L.errNoServis);
    if (!partId && !customName) return alert(L.errNoItem);
    if (tambahBiaya && hargaSatuan <= 0) return alert(L.errPrice);

    const tokoId = typeof currentTenant !== 'undefined' ? currentTenant?.toko?.id : null;
    if (!tokoId) return alert(L.errNoStore);

    const btn = document.getElementById('btnSimpanServisPart');
    btn.disabled = true;
    btn.textContent = L.processing;

    try {
      const { data, error } = await supabaseClient.rpc('tambah_part_servis_v2', {
        p_toko_id: tokoId,
        p_servis_id: servisId,
        p_part_id: partId,
        p_nama_custom: customName,
        p_qty: qty,
        p_tambah_biaya: tambahBiaya,
        p_harga_satuan: hargaSatuan,
        p_catatan: catatan,
        p_user_name: currentTenant?.profil?.nama || currentTenant?.profil?.username || 'Admin',
        p_role: currentTenant?.profil?.role || 'owner'
      });
      if (error) throw error;

      alert(L.okMsg(data.servis_id, data.item, data.qty, Number(data.tambahan_biaya || 0)));
      tutupModalServisPart();
      if (typeof tarikSemuaData === 'function') await tarikSemuaData();
      else location.reload();
    } catch (err) {
      alert(L.errFail + (err.message || err));
      btn.disabled = false;
      btn.textContent = L.submit;
    }
  };

  function injectButton() {
    const header = document.querySelector('#servis > div:first-child');
    if (!header) return;

    let btn = document.getElementById('btnOpenServisPartEdit');
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'btnOpenServisPartEdit';
      btn.type = 'button';
      btn.className = 'btn';
      btn.style.cssText = 'background:#1e3a5f;color:#fff;white-space:nowrap;width:auto;';
      btn.onclick = () => window.bukaModalServisPart();
      header.appendChild(btn);
    }

    const label = T().btnOpen;
    if (btn.textContent.trim() !== label) btn.textContent = label;
  }

  injectButton();
  document.addEventListener('DOMContentLoaded', injectButton);
  setTimeout(injectButton, 800);
  document.addEventListener('click', () => setTimeout(injectButton, 150));
  document.addEventListener('change', () => setTimeout(injectButton, 150));
  window.addEventListener('storage', injectButton);
})();
