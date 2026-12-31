/* Modul Generate Nota by Input PO - Aman & 3 Bahasa (ID / EN / ZH) */
(function () {
  const NAMA_TOKO = 'Toko Seiko Alba Sidoarjo 108';

  const DICT = {
    id: {
      fabBtn: 'Nota PO',
      title: '📄 Nota PO Perusahaan / Klien',
      close: 'Tutup',
      refresh: 'Refresh',
      tabNew: '➕ Buat Nota PO',
      tabList: '📋 Riwayat Nota PO',
      lblNoPo: 'Nomor PO *',
      phNoPo: 'Contoh: SPBU/26/12/0226',
      lblTglPo: 'Tanggal PO *',
      lblCust: 'Nama Perusahaan / Klien *',
      phCust: 'Contoh: PT. Mega Marine Pride',
      lblHp: 'No. WhatsApp / Telp (Opsional)',
      phHp: 'Contoh: 081331939397',
      lblItems: 'Daftar Barang PO',
      btnAddItem: '+ Tambah Barang',
      optManual: '-- Ketik Manual (Non-Stok / Inden) --',
      phItemName: 'Nama Barang & Tipe (misal: Stopwatch Q&Q MF01J002Y)',
      lblQty: 'Qty',
      lblPrice: 'Harga Satuan (Rp)',
      lblSubtotal: 'Subtotal',
      lblTotal: 'Grand Total',
      lblPayStatus: 'Status Pembayaran',
      optUnpaid: '⏳ Menunggu Transfer Bank (Buka Nota Dulu)',
      optPaid: '✅ Sudah Lunas (Transfer Bank Masuk)',
      btnGenerate: '🧾 Generate Nota PO',
      btnProcessing: 'Memproses...',
      errNoPo: 'Nomor PO wajib diisi.',
      errCust: 'Nama Perusahaan / Klien wajib diisi.',
      errItems: 'Minimal isi 1 barang dengan nama dan harga yang valid.',
      errNoDb: 'Koneksi database belum siap.',
      okGenerated: 'Nota PO berhasil dibuat!',
      lblNotaNo: 'No. Nota',
      lblStock: 'Stok',
      lblPoDate: 'Tgl PO',
      confirmLunas: 'Konfirmasi bahwa transfer bank untuk Nota PO ini sudah diterima? Uang akan otomatis dicatat ke Kas.',
      okLunas: 'Pelunasan berhasil dicatat ke Kas!',
      emptyList: 'Belum ada Nota PO yang tercatat.',
      badgeUnpaid: 'MENUNGGU TRANSFER',
      badgePaid: 'LUNAS',
      btnOpenNota: '🧾 Buka / Cetak Nota',
      btnWa: '💬 Kirim WA',
      btnLunas: '✅ Konfirmasi Lunas',
      noWaErr: 'Nomor WhatsApp klien belum diisi.',
      waMsgUnpaid: (cust, noPo, trxId, total, link) =>
        `Halo *${cust}*,\n\nBerikut *Nota Resmi* untuk *PO No. ${noPo}* (${trxId}) dari *${NAMA_TOKO}*.\n\nTotal Tagihan: *${total}*\nLink Nota Digital:\n${link}\n\nMohon konfirmasi setelah transfer bank dilakukan. Terima kasih 🙏`,
      waMsgPaid: (cust, noPo, trxId, total, link) =>
        `Halo *${cust}*,\n\nTerima kasih, pembayaran untuk *PO No. ${noPo}* (${trxId}) sebesar *${total}* telah kami terima (*LUNAS*).\n\nLink Nota Digital Resmi:\n${link}\n\nTerima kasih atas kerja samanya 🙏`,
      btnDel: '🗑️ Hapus',
      confirmDel: 'Yakin ingin menghapus Nota PO ini? Stok dan Kas (jika sudah lunas) akan otomatis dikembalikan.',
      okDel: 'Nota PO berhasil dihapus.',
      errPrefix: 'Gagal: ',
      lblTotalShort: 'Total'
    },
    en: {
      fabBtn: 'PO Invoice',
      title: '📄 Corporate / Client PO Invoice',
      close: 'Close',
      refresh: 'Refresh',
      tabNew: '➕ Create PO Invoice',
      tabList: '📋 PO Invoice History',
      lblNoPo: 'PO Number *',
      phNoPo: 'e.g. SPBU/26/12/0226',
      lblTglPo: 'PO Date *',
      lblCust: 'Company / Client Name *',
      phCust: 'e.g. PT. Mega Marine Pride',
      lblHp: 'WhatsApp / Phone (Optional)',
      phHp: 'e.g. 081331939397',
      lblItems: 'PO Item List',
      btnAddItem: '+ Add Item',
      optManual: '-- Manual Entry (Non-Stock / Special Order) --',
      phItemName: 'Item Name & Model (e.g. Stopwatch Q&Q MF01J002Y)',
      lblQty: 'Qty',
      lblPrice: 'Unit Price (Rp)',
      lblSubtotal: 'Subtotal',
      lblTotal: 'Grand Total',
      lblPayStatus: 'Payment Status',
      optUnpaid: '⏳ Awaiting Bank Transfer (Issue Invoice First)',
      optPaid: '✅ Paid (Bank Transfer Received)',
      btnGenerate: '🧾 Generate PO Invoice',
      btnProcessing: 'Processing...',
      errNoPo: 'PO Number is required.',
      errCust: 'Company / Client Name is required.',
      errItems: 'Please enter at least 1 valid item with name and price.',
      errNoDb: 'Database connection is not ready.',
      okGenerated: 'PO Invoice successfully generated!',
      lblNotaNo: 'Invoice No.',
      lblStock: 'Stock',
      lblPoDate: 'PO Date',
      confirmLunas: 'Confirm bank transfer has been received for this PO Invoice? Amount will be recorded into Cash Book.',
      okLunas: 'Payment confirmed and recorded to Cash Book!',
      emptyList: 'No PO Invoices recorded yet.',
      badgeUnpaid: 'AWAITING TRANSFER',
      badgePaid: 'PAID',
      btnOpenNota: '🧾 Open / Print Invoice',
      btnWa: '💬 Send WA',
      btnLunas: '✅ Confirm Paid',
      noWaErr: 'Client WhatsApp number is empty.',
      waMsgUnpaid: (cust, noPo, trxId, total, link) =>
        `Hello *${cust}*,\n\nHere is the official *Invoice* for your *PO No. ${noPo}* (${trxId}) from *${NAMA_TOKO}*.\n\nTotal Amount: *${total}*\nDigital Invoice Link:\n${link}\n\nPlease confirm once the bank transfer is completed. Thank you 🙏`,
      waMsgPaid: (cust, noPo, trxId, total, link) =>
        `Hello *${cust}*,\n\nThank you! Payment for *PO No. ${noPo}* (${trxId}) of *${total}* has been received (*PAID*).\n\nOfficial Digital Invoice Link:\n${link}\n\nThank you for your business 🙏`,
      btnDel: '🗑️ Delete',
      confirmDel: 'Are you sure you want to delete this PO Invoice? Stock and Cash (if paid) will be reversed.',
      okDel: 'PO Invoice deleted.',
      errPrefix: 'Error: ',
      lblTotalShort: 'Total'
    },
    zh: {
      fabBtn: 'PO 订单发票',
      title: '📄 企业 / 客户 PO 订单发票',
      close: '关闭',
      refresh: '刷新',
      tabNew: '➕ 新建 PO 发票',
      tabList: '📋 PO 发票记录',
      lblNoPo: 'PO 编号 *',
      phNoPo: '例如: SPBU/26/12/0226',
      lblTglPo: 'PO 日期 *',
      lblCust: '公司 / 客户名称 *',
      phCust: '例如: PT. Mega Marine Pride',
      lblHp: 'WhatsApp / 电话 (选填)',
      phHp: '例如: 081331939397',
      lblItems: 'PO 商品明细',
      btnAddItem: '+ 添加商品',
      optManual: '-- 手动输入 (非库存 / 订购商品) --',
      phItemName: '商品名称与型号 (例: Stopwatch Q&Q MF01J002Y)',
      lblQty: '数量',
      lblPrice: '单价 (Rp)',
      lblSubtotal: '小计',
      lblTotal: '总计金额',
      lblPayStatus: '付款状态',
      optUnpaid: '⏳ 等待银行转账 (先开发票)',
      optPaid: '✅ 已付款 (已收到银行转账)',
      btnGenerate: '🧾 生成 PO 发票',
      btnProcessing: '处理中...',
      errNoPo: '请填写 PO 编号。',
      errCust: '请填写公司或客户名称。',
      errItems: '请至少填写 1 项有效的商品名称和单价。',
      errNoDb: '数据库连接尚未就绪。',
      okGenerated: 'PO 发票已成功生成！',
      lblNotaNo: '单据编号',
      lblStock: '库存',
      lblPoDate: 'PO 日期',
      confirmLunas: '确认已收到此 PO 发票的银行转账？金额将自动记入现金账簿。',
      okLunas: '收款已确认并记入账簿！',
      emptyList: '暂无 PO 发票记录。',
      badgeUnpaid: '待转账',
      badgePaid: '已付款',
      btnOpenNota: '🧾 查看 / 打印发票',
      btnWa: '💬 发送 WA',
      btnLunas: '✅ 确认已收款',
      noWaErr: '尚未填写客户 WhatsApp 号码。',
      waMsgUnpaid: (cust, noPo, trxId, total, link) =>
        `您好 *${cust}*，\n\n这是 *${NAMA_TOKO}* 为您的 *PO 编号 ${noPo}* (${trxId}) 开具的正式发票。\n\n应付总额: *${total}*\n电子发票链接:\n${link}\n\n完成银行转账后请告知我们，谢谢合作 🙏`,
      waMsgPaid: (cust, noPo, trxId, total, link) =>
        `您好 *${cust}*，\n\n我们已收到您 *PO 编号 ${noPo}* (${trxId}) 的款项 *${total}* (*已付款*)。\n\n正式电子发票链接:\n${link}\n\n感谢您的信任与支持 🙏`,
      btnDel: '🗑️ 删除',
      confirmDel: '确定要删除此 PO 发票吗？库存和账簿收款记录（如已付款）将自动恢复。',
      okDel: 'PO 发票已删除。',
      errPrefix: '错误：',
      lblTotalShort: '总计'
    }
  };

  function getLang() {
    if (typeof getLangAktif === 'function') return getLangAktif();
    const raw = String(
      localStorage.getItem('ta_lang') ||
      (typeof db !== 'undefined' && db.settings?.bahasa_default) ||
      window.currentLang ||
      localStorage.getItem('horopos_lang') ||
      localStorage.getItem('app_lang') ||
      localStorage.getItem('lang') ||
      document.documentElement.lang ||
      'id'
    ).toLowerCase();
    if (raw.startsWith('zh') || raw.includes('cn')) return 'zh';
    if (raw.startsWith('en')) return 'en';
    return 'id';
  }

  function T() {
    return DICT[getLang()] || DICT.id;
  }

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function rp(n) {
    return 'Rp ' + Math.round(Number(n || 0)).toLocaleString('id-ID');
  }

  function normWa(hp) {
    let d = String(hp || '').replace(/\D/g, '');
    if (!d) return '';
    if (d.startsWith('0')) d = '62' + d.slice(1);
    else if (d.startsWith('8')) d = '62' + d;
    return d;
  }

  function getSb() {
    if (typeof sb !== 'undefined' && sb && sb.from) return sb;
    if (typeof supabaseClient !== 'undefined' && supabaseClient && supabaseClient.from) return supabaseClient;
    if (typeof _sb !== 'undefined' && _sb && _sb.from) return _sb;
    return window.sb || window.supabaseClient || window._sb || window.db || null;
  }

  function todayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  let activeTab = 'new';
  let stokList = [];
  let poHistory = [];
  let formItems = [{ produk_id: '', nama: '', qty: 1, harga: 0 }];

  function injectStyle() {
    if (document.getElementById('nota-po-style')) return;
    const st = document.createElement('style');
    st.id = 'nota-po-style';
    st.textContent = `
      #npo-fab {
        position: fixed; right: 16px; bottom: 126px; z-index: 9990;
        min-width: 145px; justify-content: center;
        background: #1e3a8a; color: #fff; border: none; border-radius: 999px;
        padding: 10px 16px; font-weight: 700; font-size: 13px; cursor: pointer;
        box-shadow: 0 6px 18px rgba(15,23,42,.25); display: flex; align-items: center; gap: 6px;
      }
      #npo-fab:hover { background: #1d4ed8; }
      #npo-backdrop {
        position: fixed; inset: 0; background: rgba(15,23,42,.6); z-index: 10050;
        display: none; align-items: center; justify-content: center; padding: 12px;
      }
      #npo-backdrop.open { display: flex; }
      #npo-modal {
        background: #fff; color: #0f172a; width: 100%; max-width: 720px; max-height: 92vh;
        border-radius: 14px; overflow: hidden; display: flex; flex-direction: column;
        box-shadow: 0 20px 50px rgba(0,0,0,.35); font-family: system-ui, -apple-system, sans-serif;
      }
      .npo-head {
        background: #0f172a; color: #fff; padding: 12px 14px;
        display: flex; justify-content: space-between; align-items: center; gap: 8px;
      }
      .npo-head h3 {
        margin: 0 !important; padding: 0 !important; border: none !important;
        font-size: 14.5px !important; line-height: 1.25 !important;
        color: #ffffff !important; flex: 1; min-width: 0;
      }
      .npo-head > div { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
      .npo-tabs {
        display: flex; gap: 8px; padding: 10px 14px;
        background: #f8fafc; border-bottom: 1px solid #e2e8f0; align-items: stretch;
      }
      .npo-tab {
        flex: 1; margin: 0 !important; width: auto !important;
        height: auto !important; min-height: 36px !important;
        padding: 8px 10px !important; border-radius: 9px !important;
        border: 1px solid #cbd5e1 !important; background: #fff !important;
        font-weight: 700 !important; font-size: 12.5px !important; line-height: 1.2 !important;
        cursor: pointer; color: #334155 !important;
        display: inline-flex !important; align-items: center !important; justify-content: center !important; gap: 5px;
        white-space: nowrap; box-sizing: border-box !important;
      }
      .npo-tab.active { background: #0f172a !important; color: #fff !important; border-color: #0f172a !important; }
      .npo-body { padding: 14px; overflow-y: auto; flex: 1; }
      .npo-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 10px; margin-bottom: 12px; }
      .npo-field label { display: block; font-size: 12px; font-weight: 700; color: #475569; margin-bottom: 4px; }
      .npo-field input, .npo-field select {
        width: 100%; padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 8px;
        font-size: 13px; box-sizing: border-box; background: #fff; color: #0f172a;
      }
      .npo-item-row {
        background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px;
        margin-bottom: 8px; display: grid; gap: 8px;
      }
      .npo-item-top { display: grid; grid-template-columns: 1fr auto; gap: 6px; }
      .npo-item-bot { display: grid; grid-template-columns: 80px 1fr 120px; gap: 8px; align-items: center; }
      .npo-btn {
        width: auto !important; height: auto !important; min-height: 0 !important; margin: 0 !important;
        border: none !important; border-radius: 8px !important;
        padding: 7px 10px !important; font-weight: 700 !important;
        font-size: 12px !important; line-height: 1.2 !important;
        cursor: pointer; text-decoration: none;
        display: inline-flex !important; align-items: center !important; justify-content: center !important; gap: 4px;
        white-space: nowrap; box-sizing: border-box !important;
      }
      .npo-btn-dark { background: #0f172a !important; color: #fff !important; }
      .npo-btn-blue { background: #2563eb !important; color: #fff !important; }
      .npo-btn-green { background: #16a34a !important; color: #fff !important; }
      .npo-btn-wa { background: #15803d !important; color: #fff !important; }
      .npo-btn-red { background: #dc2626 !important; color: #fff !important; }
      .npo-btn-ghost { background: #334155 !important; color: #fff !important; }
      .npo-card {
        border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; margin-bottom: 10px; background: #fff;
      }
      .npo-badge { font-size: 11px; font-weight: 800; padding: 3px 9px; border-radius: 999px; white-space: nowrap; }
      .npo-badge-paid { background: #dcfce7; color: #166534; }
      .npo-badge-unpaid { background: #fef3c7; color: #92400e; }
    `;
    document.head.appendChild(st);
  }

  async function loadStok() {
    try {
      const sb = getSb();
      if (sb) {
        const { data, error } = await sb
          .from('produk')
          .select('*')
          .gt('stok', 0)
          .order('nama', { ascending: true });
        if (!error && Array.isArray(data)) {
          stokList = data;
          return;
        }
      }
      const mem = Array.isArray(window.produk)
        ? window.produk
        : (window.DATA && Array.isArray(window.DATA.produk) ? window.DATA.produk : []);
      stokList = mem.filter(p => Number(p.stok || 0) > 0);
    } catch (e) {
      console.error('Nota PO loadStok error:', e);
      stokList = [];
    }
  }

  async function loadHistory() {
    const sb = getSb();
    if (!sb) return;
    const { data } = await sb
      .from('jual')
      .select('id, waktu, total, metode, cust_nama, cust_hp, no_po, tgl_po, status_bayar')
      .not('no_po', 'is', null)
      .order('waktu', { ascending: false })
      .limit(50);
    poHistory = data || [];
  }

  function syncFabLang() {
    const fab = document.getElementById('npo-fab');
    if (fab) {
      const txt = `📄 ${T().fabBtn}`;
      if (fab.textContent.trim() !== txt) fab.innerHTML = `📄 ${esc(T().fabBtn)}`;
    }
  }

  function renderModal() {
    const t = T();
    const modal = document.getElementById('npo-modal');
    if (!modal) return;

    syncFabLang();

    modal.innerHTML = `
      <div class="npo-head">
        <h3>${esc(t.title)}</h3>
        <div style="display:flex;gap:6px;">
          <button type="button" class="npo-btn npo-btn-ghost" id="npo-refresh">🔄 ${esc(t.refresh)}</button>
          <button type="button" class="npo-btn npo-btn-ghost" id="npo-close">${esc(t.close)}</button>
        </div>
      </div>
      <div class="npo-tabs">
        <button type="button" class="npo-tab ${activeTab === 'new' ? 'active' : ''}" data-tab="new">${esc(t.tabNew)}</button>
        <button type="button" class="npo-tab ${activeTab === 'list' ? 'active' : ''}" data-tab="list">${esc(t.tabList)} (${poHistory.length})</button>
      </div>
      <div class="npo-body" id="npo-body"></div>
    `;

    modal.querySelector('#npo-close').onclick = () => document.getElementById('npo-backdrop').classList.remove('open');
    modal.querySelector('#npo-refresh').onclick = async () => {
      await Promise.all([loadStok(), loadHistory()]);
      renderModal();
    };
    modal.querySelectorAll('.npo-tab').forEach(btn => {
      btn.onclick = () => {
        activeTab = btn.dataset.tab;
        renderModal();
      };
    });

    if (activeTab === 'new') renderForm(t);
    else renderHistory(t);
  }

  function renderForm(t) {
    const body = document.getElementById('npo-body');
    const grandTotal = formItems.reduce((acc, it) => acc + (Number(it.qty || 0) * Number(it.harga || 0)), 0);

    const stokOpts = stokList.map(p => {
      const hrg = Number(p.harga_jual ?? p.harga ?? 0);
      return `<option value="${esc(p.id)}">${esc(p.nama)} (${esc(t.lblStock)}: ${p.stok} | ${rp(hrg)})</option>`;
    }).join('');

    body.innerHTML = `
      <div class="npo-grid">
        <div class="npo-field">
          <label>${esc(t.lblNoPo)}</label>
          <input type="text" id="npo-no" placeholder="${esc(t.phNoPo)}">
        </div>
        <div class="npo-field">
          <label>${esc(t.lblTglPo)}</label>
          <input type="date" id="npo-tgl" value="${todayStr()}">
        </div>
        <div class="npo-field">
          <label>${esc(t.lblCust)}</label>
          <input type="text" id="npo-cust" placeholder="${esc(t.phCust)}">
        </div>
        <div class="npo-field">
          <label>${esc(t.lblHp)}</label>
          <input type="text" id="npo-hp" placeholder="${esc(t.phHp)}">
        </div>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;margin:10px 0 8px;">
        <strong style="font-size:13px;">${esc(t.lblItems)}</strong>
        <button type="button" class="npo-btn npo-btn-dark" id="npo-add-row">${esc(t.btnAddItem)}</button>
      </div>

      <div id="npo-items-wrap">
        ${formItems.map((it, idx) => `
          <div class="npo-item-row" data-idx="${idx}">
            <div class="npo-item-top">
              <select class="npo-sel-prod" data-idx="${idx}" style="padding:7px 8px;border:1px solid #cbd5e1;border-radius:8px;font-size:12px;">
                <option value="">${esc(t.optManual)}</option>
                ${stokOpts}
              </select>
              ${formItems.length > 1 ? `<button type="button" class="npo-btn npo-btn-red npo-del-row" data-idx="${idx}">✕</button>` : ''}
            </div>
            <input type="text" class="npo-inp-nama" data-idx="${idx}" value="${esc(it.nama)}" placeholder="${esc(t.phItemName)}"
              style="padding:7px 9px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;">
            <div class="npo-item-bot">
              <div>
                <div style="font-size:11px;color:#64748b;">${esc(t.lblQty)}</div>
                <input type="number" min="1" class="npo-inp-qty" data-idx="${idx}" value="${it.qty}"
                  style="width:100%;padding:7px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;">
              </div>
              <div>
                <div style="font-size:11px;color:#64748b;">${esc(t.lblPrice)}</div>
                <input type="number" min="0" class="npo-inp-harga" data-idx="${idx}" value="${it.harga}"
                  style="width:100%;padding:7px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;">
              </div>
              <div style="text-align:right;">
                <div style="font-size:11px;color:#64748b;">${esc(t.lblSubtotal)}</div>
                <div class="npo-sub" data-idx="${idx}" style="font-weight:800;font-size:13px;">${rp(it.qty * it.harga)}</div>
              </div>
            </div>
          </div>
        `).join('')}
      </div>

      <div class="npo-grid" style="margin-top:12px;align-items:end;">
        <div class="npo-field">
          <label>${esc(t.lblPayStatus)}</label>
          <select id="npo-status">
            <option value="belum_lunas">${esc(t.optUnpaid)}</option>
            <option value="lunas">${esc(t.optPaid)}</option>
          </select>
        </div>
        <div style="text-align:right;padding:8px 12px;background:#f1f5f9;border-radius:10px;">
          <div style="font-size:12px;color:#475569;font-weight:700;">${esc(t.lblTotal)}</div>
          <div id="npo-grand" style="font-size:20px;font-weight:800;color:#0f172a;">${rp(grandTotal)}</div>
        </div>
      </div>

      <div style="margin-top:14px;text-align:right;">
        <button type="button" class="npo-btn npo-btn-blue" id="npo-submit" style="padding:11px 20px;font-size:14px;">
          ${esc(t.btnGenerate)}
        </button>
      </div>
    `;

    formItems.forEach((it, idx) => {
      const sel = body.querySelector(`.npo-sel-prod[data-idx="${idx}"]`);
      if (sel && it.produk_id) sel.value = it.produk_id;
    });

    const updateTotals = () => {
      let sum = 0;
      formItems.forEach((it, i) => {
        const sub = Math.max(0, Number(it.qty || 0)) * Math.max(0, Number(it.harga || 0));
        sum += sub;
        const el = body.querySelector(`.npo-sub[data-idx="${i}"]`);
        if (el) el.textContent = rp(sub);
      });
      const gr = body.querySelector('#npo-grand');
      if (gr) gr.textContent = rp(sum);
    };

    body.querySelector('#npo-add-row').onclick = () => {
      formItems.push({ produk_id: '', nama: '', qty: 1, harga: 0 });
      renderForm(t);
    };

    body.querySelectorAll('.npo-del-row').forEach(btn => {
      btn.onclick = () => {
        formItems.splice(Number(btn.dataset.idx), 1);
        renderForm(t);
      };
    });

    body.querySelectorAll('.npo-sel-prod').forEach(sel => {
      sel.onchange = () => {
        const i = Number(sel.dataset.idx);
        const found = stokList.find(p => p.id === sel.value);
        formItems[i].produk_id = sel.value || '';
        if (found) {
          formItems[i].nama = found.nama;
          formItems[i].harga = Number(found.harga_jual ?? found.harga ?? 0);
          body.querySelector(`.npo-inp-nama[data-idx="${i}"]`).value = found.nama;
          body.querySelector(`.npo-inp-harga[data-idx="${i}"]`).value = formItems[i].harga;
        }
        updateTotals();
      };
    });

    body.querySelectorAll('.npo-inp-nama').forEach(inp => {
      inp.oninput = () => { formItems[Number(inp.dataset.idx)].nama = inp.value; };
    });
    body.querySelectorAll('.npo-inp-qty').forEach(inp => {
      inp.oninput = () => { formItems[Number(inp.dataset.idx)].qty = Math.max(1, Number(inp.value || 1)); updateTotals(); };
    });
    body.querySelectorAll('.npo-inp-harga').forEach(inp => {
      inp.oninput = () => { formItems[Number(inp.dataset.idx)].harga = Math.max(0, Number(inp.value || 0)); updateTotals(); };
    });

    body.querySelector('#npo-submit').onclick = async (e) => {
      const btn = e.currentTarget;
      const noPo = (body.querySelector('#npo-no').value || '').trim();
      const tglPo = body.querySelector('#npo-tgl').value || todayStr();
      const cust = (body.querySelector('#npo-cust').value || '').trim();
      const hp = (body.querySelector('#npo-hp').value || '').trim();
      const statusBayar = body.querySelector('#npo-status').value;

      if (!noPo) return alert(t.errNoPo);
      if (!cust) return alert(t.errCust);

      const cleanItems = formItems
        .map(it => ({
          produk_id: it.produk_id || null,
          nama: (it.nama || '').trim(),
          qty: Math.max(1, Number(it.qty || 1)),
          harga: Math.max(0, Number(it.harga || 0))
        }))
        .filter(it => it.nama && it.harga > 0);

      if (!cleanItems.length) return alert(t.errItems);

      const sb = getSb();
      if (!sb) return alert(t.errNoDb);

      btn.disabled = true;
      btn.textContent = t.btnProcessing;
      try {
        const { data, error } = await sb.rpc('buat_nota_po', {
          p_no_po: noPo,
          p_tgl_po: tglPo,
          p_cust_nama: cust,
          p_cust_hp: hp || null,
          p_items: cleanItems,
          p_status_bayar: statusBayar,
          p_metode: 'transfer'
        });
        if (error) throw error;

        alert(`${t.okGenerated}\n${t.lblNotaNo}: ${data.id}`);
        if (typeof tarikSemuaData === 'function') await tarikSemuaData();
        else if (typeof loadAll === 'function') await loadAll();
        else if (typeof loadData === 'function') await loadData();
        formItems = [{ produk_id: '', nama: '', qty: 1, harga: 0 }];
        await Promise.all([loadStok(), loadHistory()]);
        activeTab = 'list';
        renderModal();
        window.open(`/nota/?id=${encodeURIComponent(data.id)}`, '_blank', 'noopener');
      } catch (err) {
        alert(t.errPrefix + (err.message || err));
        btn.disabled = false;
        btn.textContent = t.btnGenerate;
      }
    };
  }

  function renderHistory(t) {
    const body = document.getElementById('npo-body');
    if (!poHistory.length) {
      body.innerHTML = `<div style="text-align:center;padding:30px;color:#64748b;">${esc(t.emptyList)}</div>`;
      return;
    }

    body.innerHTML = poHistory.map((p, idx) => {
      const isPaid = (p.status_bayar || 'lunas') === 'lunas';
      return `
        <div class="npo-card">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:6px;">
            <div>
              <div style="font-weight:800;font-size:14px;">PO: ${esc(p.no_po)}</div>
              <div style="font-size:12px;color:#64748b;">${esc(p.id)} • ${esc(t.lblPoDate)}: ${esc(p.tgl_po || '-')}</div>
            </div>
            <span class="npo-badge ${isPaid ? 'npo-badge-paid' : 'npo-badge-unpaid'}">
              ${esc(isPaid ? t.badgePaid : t.badgeUnpaid)}
            </span>
          </div>
          <div style="font-size:13px;margin-bottom:8px;">
            <strong>${esc(p.cust_nama || '-')}</strong> ${p.cust_hp ? `(${esc(p.cust_hp)})` : ''}<br>
            ${esc(t.lblTotalShort)}: <strong style="color:#0f172a;">${rp(p.total)}</strong>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            <a class="npo-btn npo-btn-blue" href="/nota/?id=${encodeURIComponent(p.id)}" target="_blank" rel="noopener">${esc(t.btnOpenNota)}</a>
            <button type="button" class="npo-btn npo-btn-wa" data-wa="${idx}">${esc(t.btnWa)}</button>
            ${!isPaid ? `<button type="button" class="npo-btn npo-btn-green" data-lunas="${esc(p.id)}">${esc(t.btnLunas)}</button>` : ''}
            ${(typeof isModeHapusAktif === 'function' && isModeHapusAktif()) ? `<button type="button" class="npo-btn npo-btn-red" data-del="${esc(p.id)}">${esc(t.btnDel)}</button>` : ''}
          </div>
        </div>
      `;
    }).join('');

    body.querySelectorAll('button[data-wa]').forEach(btn => {
      btn.onclick = () => {
        const p = poHistory[Number(btn.dataset.wa)];
        const waNo = normWa(p.cust_hp);
        if (!waNo) return alert(t.noWaErr);
        const link = `${window.location.origin}/nota/?id=${encodeURIComponent(p.id)}`;
        const isPaid = (p.status_bayar || 'lunas') === 'lunas';
        const msg = isPaid
          ? t.waMsgPaid(p.cust_nama, p.no_po, p.id, rp(p.total), link)
          : t.waMsgUnpaid(p.cust_nama, p.no_po, p.id, rp(p.total), link);
        window.open(`https://wa.me/${waNo}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
      };
    });

    body.querySelectorAll('button[data-lunas]').forEach(btn => {
      btn.onclick = async () => {
        if (!confirm(t.confirmLunas)) return;
        const sb = getSb();
        if (!sb) return;
        btn.disabled = true;
        try {
          const { error } = await sb.rpc('lunasi_nota_po', { p_trx_id: btn.dataset.lunas, p_metode: 'transfer' });
          if (error) throw error;
          alert(t.okLunas);
          if (typeof tarikSemuaData === 'function') await tarikSemuaData();
          else if (typeof loadAll === 'function') await loadAll();
          else if (typeof loadData === 'function') await loadData();
          await loadHistory();
          renderModal();
        } catch (err) {
          alert(t.errPrefix + (err.message || err));
          btn.disabled = false;
        }
      };
    });

    body.querySelectorAll('button[data-del]').forEach(btn => {
      btn.onclick = async () => {
        if (typeof isModeHapusAktif === 'function' && !isModeHapusAktif()) {
          return alert(typeof t3 === 'function' ? t3('Mode Hapus terkunci. Buka lewat tombol 🔒 Mode Hapus (OTP Telegram).', 'Delete Mode is locked. Unlock via 🔒 Delete Mode (Telegram OTP).', '删除模式已锁定。请通过 🔒 删除模式（Telegram 验证码）解锁。') : 'Mode Hapus terkunci / Delete Mode locked');
        }
        if (!confirm(t.confirmDel)) return;
        const sb = getSb();
        if (!sb) return;
        btn.disabled = true;
        try {
          const { error } = await sb.rpc('hapus_nota_po', { p_trx_id: btn.dataset.del });
          if (error) throw error;
          alert(t.okDel);
          if (typeof tarikSemuaData === 'function') await tarikSemuaData();
          else if (typeof loadAll === 'function') await loadAll();
          else if (typeof loadData === 'function') await loadData();
          await Promise.all([loadStok(), loadHistory()]);
          renderModal();
        } catch (err) {
          alert(t.errPrefix + (err.message || err));
          btn.disabled = false;
        }
      };
    });
  }

  function init() {
    if (document.getElementById('npo-fab')) return;
    injectStyle();

    const fab = document.createElement('button');
    fab.id = 'npo-fab';
    fab.type = 'button';
    fab.innerHTML = `📄 ${esc(T().fabBtn)}`;
    document.body.appendChild(fab);

    const bd = document.createElement('div');
    bd.id = 'npo-backdrop';
    bd.innerHTML = `<div id="npo-modal"></div>`;
    bd.onclick = (e) => { if (e.target === bd) bd.classList.remove('open'); };
    document.body.appendChild(bd);

    fab.onclick = async () => {
      bd.classList.add('open');
      renderModal();
      try {
        await Promise.all([loadStok(), loadHistory()]);
      } catch (e) {
        console.error('Nota PO load error:', e);
      }
      renderModal();
    };

    syncFabLang();
    setTimeout(syncFabLang, 800);
    document.addEventListener('click', () => setTimeout(syncFabLang, 150));
    document.addEventListener('change', () => setTimeout(syncFabLang, 150));
    window.addEventListener('storage', syncFabLang);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
