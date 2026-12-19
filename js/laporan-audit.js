/* ============================================================
   MODUL AUDIT 1-KLIK LAPORAN KEUANGAN + SINKRONISASI DB (v2)
   Keamanan: Owner-Only (Server RPC + UI) + Anti-XSS + Read-Only
   Bahasa: Indonesia (ID), English (EN), Mandarin (ZH)
   ============================================================ */
(function () {
  if (window._horoposLaporanAuditInit) return;
  window._horoposLaporanAuditInit = true;

  function getDb() { return typeof db !== 'undefined' ? db : (window.db || {}); }
  function getSb() { return typeof supabaseClient !== 'undefined' ? supabaseClient : (window.supabaseClient || null); }
  function isOwnerSafe() { return typeof isPemilik === 'function' && isPemilik() === true; }

  function getLang() {
    const raw = (localStorage.getItem('ta_lang') || localStorage.getItem('horopos_lang') || localStorage.getItem('lang') || 'id').toLowerCase();
    if (raw.startsWith('zh')) return 'zh';
    if (raw.startsWith('en')) return 'en';
    return 'id';
  }

  function escHtml(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fmtRp(n) {
    if (typeof rp === 'function') return rp(Number(n || 0));
    const num = Number(n || 0);
    return (num < 0 ? '-' : '') + 'Rp ' + Math.abs(Math.round(num)).toLocaleString('id-ID');
  }

  const DICT = {
    id: {
      btnAudit: '🛡️ Audit 1-Klik',
      title: 'Hasil Audit 1-Klik Database',
      loading: 'Menjalankan pemeriksaan langsung di server Supabase...',
      close: 'Tutup',
      recheck: '🔄 Audit Ulang',
      refreshData: '⚡ Refresh Data',
      stHealthy: '✅ SEMUA LAPORAN SEHAT',
      stWarn: '⚠️ PERLU PERHATIAN',
      stCrit: '🚨 DITEMUKAN ANOMALI KRITIS',
      noIssue: 'Tidak ditemukan mutasi FIFO hantu, selisih stok, maupun anomali data pada periode ini.',
      lblMargin: 'Margin Kotor Penjualan',
      lblStokFifo: 'Nilai Stok FIFO (DB)',
      lblIssues: 'Total Temuan',
      syncTitle: 'Sinkronisasi Stok (Layar vs Database)',
      lblBrowser: 'Layar HoroPOS (Browser)',
      lblMaster: 'Database Master',
      lblFifo: 'Database FIFO (Neraca)',
      lblDiff: 'Selisih Master vs FIFO',
      syncOk: '✅ 100% KLOP',
      cacheWarn: (diff) => `ℹ️ Memori browser beda ${diff} dari DB. Klik Refresh Data untuk menyegarkan tampilan.`,
      diffItemsTitle: (n) => `Rincian Item Selisih Master vs FIFO (${n}):`,
      stokDb: 'Stok DB',
      codes: {
        FIFO_GHOST: 'Mutasi FIFO Hantu (Nota Induk Sudah Terhapus)',
        STOK_DIFF: 'Selisih Nilai Persediaan Master vs Batch FIFO',
        NON_TUNAI_NO_BANK: 'Transaksi Kas Non-Tunai Belum Terikat Rekening Bank',
        MARGIN_NEGATIF: 'HPP Melebihi Omzet Penjualan (Margin Negatif)',
        NOTA_BELUM_LUNAS: 'Nota Penjualan / PO Belum Lunas (Piutang Bulan Ini)'
      }
    },
    en: {
      btnAudit: '🛡️ 1-Click Audit',
      title: '1-Click Database Audit Result',
      loading: 'Running read-only audit on Supabase server...',
      close: 'Close',
      recheck: '🔄 Re-Audit',
      refreshData: '⚡ Refresh Data',
      stHealthy: '✅ ALL REPORTS HEALTHY',
      stWarn: '⚠️ NEEDS ATTENTION',
      stCrit: '🚨 CRITICAL ANOMALY DETECTED',
      noIssue: 'No orphan FIFO mutations, stock mismatches, or data anomalies found in this period.',
      lblMargin: 'Sales Gross Margin',
      lblStokFifo: 'FIFO Inventory Value (DB)',
      lblIssues: 'Total Findings',
      syncTitle: 'Inventory Sync (Screen vs Database)',
      lblBrowser: 'HoroPOS Screen (Browser)',
      lblMaster: 'Master Database',
      lblFifo: 'FIFO Database (Balance Sheet)',
      lblDiff: 'Master vs FIFO Difference',
      syncOk: '✅ 100% MATCHED',
      cacheWarn: (diff) => `ℹ️ Browser memory differs by ${diff} from DB. Click Refresh Data to sync view.`,
      diffItemsTitle: (n) => `Master vs FIFO Mismatch Items (${n}):`,
      stokDb: 'DB Stock',
      codes: {
        FIFO_GHOST: 'Orphan FIFO Mutations (Deleted Source Receipts)',
        STOK_DIFF: 'Master Inventory vs FIFO Batch Value Difference',
        NON_TUNAI_NO_BANK: 'Non-Cash Transactions Without Linked Bank Account',
        MARGIN_NEGATIF: 'COGS Exceeds Sales Revenue (Negative Margin)',
        NOTA_BELUM_LUNAS: 'Unpaid Sales / PO Receipts (Current Period Receivables)'
      }
    },
    zh: {
      btnAudit: '🛡️ 一键审计',
      title: '数据库一键审计结果',
      loading: '正在 Supabase 服务器执行只读审计...',
      close: '关闭',
      recheck: '🔄 重新审计',
      refreshData: '⚡ 刷新数据',
      stHealthy: '✅ 报表数据全部健康',
      stWarn: '⚠️ 需要注意',
      stCrit: '🚨 发现严重异常',
      noIssue: '本期未发现孤立 FIFO 记录、库存差额或其他数据异常。',
      lblMargin: '销售毛利率',
      lblStokFifo: 'FIFO 库存总值 (DB)',
      lblIssues: '发现项数',
      syncTitle: '库存同步核对（界面 vs 数据库）',
      lblBrowser: 'HoroPOS 界面（浏览器）',
      lblMaster: '主数据库 (Master)',
      lblFifo: 'FIFO 数据库（资产负债表）',
      lblDiff: '主库与 FIFO 差额',
      syncOk: '✅ 100% 一致',
      cacheWarn: (diff) => `ℹ️ 浏览器缓存与数据库相差 ${diff}，请点击刷新数据同步显示。`,
      diffItemsTitle: (n) => `主库与 FIFO 差异明细 (${n}):`,
      stokDb: '主库库存',
      codes: {
        FIFO_GHOST: '孤立 FIFO 变动记录（原始单据已删除）',
        STOK_DIFF: '主档库存价值与 FIFO 批次存在差额',
        NON_TUNAI_NO_BANK: '非现金流水未绑定银行账户',
        MARGIN_NEGATIF: '销售成本高于销售收入（负毛利）',
        NOTA_BELUM_LUNAS: '未结清销售单 / 订单（本期应收）'
      }
    }
  };

  function t(key) {
    const lang = getLang();
    return (DICT[lang] && DICT[lang][key]) || DICT.id[key] || key;
  }

  function codeLabel(kode) {
    const lang = getLang();
    return (DICT[lang]?.codes?.[kode]) || DICT.id.codes[kode] || kode;
  }

  function ensureStyle() {
    if (document.getElementById('styleLaporanAudit')) return;
    const st = document.createElement('style');
    st.id = 'styleLaporanAudit';
    st.textContent = `
      #btnAudit1Klik {
        background: #0f172a !important; color: #fff !important;
        border: none !important; border-radius: 8px !important;
        padding: 7px 12px !important; font-size: 12px !important;
        font-weight: 700 !important; cursor: pointer !important;
        display: inline-flex !important; align-items: center !important; gap: 6px;
        width: auto !important; height: auto !important; margin: 0 0 8px 0 !important;
      }
      #btnAudit1Klik:hover { background: #1e293b !important; }
      #laOverlay {
        position: fixed; inset: 0; z-index: 9990;
        background: rgba(15, 23, 42, 0.65);
        display: none; align-items: center; justify-content: center; padding: 12px;
      }
      #laBox {
        background: #fff; color: #0f172a; border-radius: 14px;
        width: 100%; max-width: 700px; max-height: 90vh;
        display: flex; flex-direction: column; overflow: hidden;
        box-shadow: 0 18px 45px rgba(0, 0, 0, 0.35);
        font-family: system-ui, -apple-system, sans-serif;
      }
      .la-head { background: #0f172a; color: #fff; padding: 12px 16px; display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
      .la-head h4 { margin: 0 !important; color: #fff !important; font-size: 14.5px !important; border: none !important; }
      .la-banner { padding: 10px 14px; font-weight: 800; font-size: 13px; border-bottom: 1px solid #e2e8f0; }
      .la-ok { background: #dcfce7; color: #166534; }
      .la-warn { background: #fef3c7; color: #92400e; }
      .la-crit { background: #fee2e2; color: #991b1b; }
      .la-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; padding: 10px 14px; background: #f8fafc; border-bottom: 1px solid #e2e8f0; }
      .la-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 10px; }
      .la-card-lbl { font-size: 11px; color: #64748b; font-weight: 600; }
      .la-card-val { font-size: 13.5px; font-weight: 800; color: #0f172a; margin-top: 2px; }
      .la-body { overflow-y: auto; flex: 1; padding: 12px 14px; }
      .la-item { border: 1px solid #e2e8f0; border-left: 4px solid #64748b; border-radius: 8px; padding: 10px 12px; margin-bottom: 8px; background: #fff; }
      .la-item.kritis { border-left-color: #dc2626; background: #fef2f2; }
      .la-item.peringatan { border-left-color: #d97706; background: #fffbeb; }
      .la-item.info { border-left-color: #2563eb; background: #eff6ff; }
      .la-sync-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; margin-top: 10px; font-size: 12.5px; }
      .la-sync-row { display: flex; justify-content: space-between; padding: 3px 0; gap: 8px; }
      .la-btn { border: none !important; border-radius: 8px !important; padding: 6px 11px !important; font-size: 12px !important; font-weight: 700 !important; cursor: pointer; width: auto !important; margin: 0 !important; }
      @media (max-width: 560px) { .la-grid { grid-template-columns: 1fr; } }
    `;
    document.head.appendChild(st);
  }

  async function runAudit() {
    if (!isOwnerSafe()) return;
    ensureStyle();
    let ov = document.getElementById('laOverlay');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'laOverlay';
      ov.addEventListener('click', e => { if (e.target === ov) ov.style.display = 'none'; });
      ov.innerHTML = '<div id="laBox"></div>';
      document.body.appendChild(ov);
    }
    const box = document.getElementById('laBox');
    const elB = document.getElementById('keuFilterBulan');
    const elT = document.getElementById('keuFilterTahun');
    const now = new Date();
    const bulan = (elB ? Number(elB.value) : now.getMonth()) + 1;
    const tahun = elT ? Number(elT.value) : now.getFullYear();

    ov.style.display = 'flex';
    box.innerHTML = `
      <div class="la-head">
        <h4>🛡️ ${escHtml(t('title'))} (${String(bulan).padStart(2, '0')}/${tahun})</h4>
        <button type="button" class="la-btn" style="background:#334155;color:#fff;" id="laCloseTop">${escHtml(t('close'))}</button>
      </div>
      <div style="padding:28px;text-align:center;color:#475569;font-size:13px;">⏳ ${escHtml(t('loading'))}</div>
    `;
    document.getElementById('laCloseTop').onclick = () => { ov.style.display = 'none'; };

    try {
      const sb = getSb();
      if (!sb) throw new Error('Supabase client tidak tersedia.');

      const [resAudit, resSync] = await Promise.all([
        sb.rpc('audit_laporan_keuangan', { p_bulan: bulan, p_tahun: tahun }),
        sb.rpc('cek_sinkron_modal_fifo').then(r => r, () => ({ data: null, error: true }))
      ]);

      if (resAudit.error) throw resAudit.error;
      const data = resAudit.data;
      const sync = (!resSync.error && resSync.data) ? resSync.data : null;

      // Hitung sinkronisasi layar browser vs DB
      const D = getDb();
      const sumUI = (arr) => (arr || []).reduce((s, x) => s + (Number(x.stok || 0) * Number(x.harga_beli || 0)), 0);
      const totalBrowser = sumUI(D.produk) + sumUI(D.sparePart) + sumUI(D.stokBaterai);
      const totalMaster = sync ? Number(sync.total_master || 0) : Number(data.ringkasan?.stok_master || 0);
      const totalFifo = sync ? Number(sync.total_fifo || 0) : Number(data.ringkasan?.stok_fifo || 0);
      const selisihDB = totalMaster - totalFifo;
      const selisihUI = totalBrowser - totalMaster;
      const diffItems = (sync && Array.isArray(sync.detail_selisih)) ? sync.detail_selisih : [];

      const stClass = data.status === 'kritis' ? 'la-crit' : data.status === 'peringatan' ? 'la-warn' : 'la-ok';
      const stText = data.status === 'kritis' ? t('stCrit') : data.status === 'peringatan' ? t('stWarn') : t('stHealthy');
      const r = data.ringkasan || {};
      const temuan = Array.isArray(data.temuan) ? data.temuan : [];

      const cacheWarnHtml = Math.abs(selisihUI) > 0
        ? `<div style="background:#fef3c7;color:#92400e;border:1px solid #fde68a;border-radius:8px;padding:8px 10px;font-size:12px;font-weight:600;margin-bottom:8px;">
            ${escHtml(t('cacheWarn')(fmtRp(selisihUI)))}
           </div>`
        : '';

      const diffItemsHtml = diffItems.length > 0
        ? `<div style="margin-top:8px;border-top:1px solid #e2e8f0;padding-top:8px;">
            <div style="font-size:11.5px;font-weight:700;color:#475569;margin-bottom:4px;">${escHtml(t('diffItemsTitle')(diffItems.length))}</div>
            <div style="max-height:150px;overflow-y:auto;font-size:12px;">
              ${diffItems.map(it => `
                <div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px dashed #e2e8f0;">
                  <div>
                    <b>${escHtml(it.nama)}</b>
                    <div style="font-size:11px;color:#64748b;">${escHtml(t('stokDb'))}: ${escHtml(it.stok_master)} | FIFO: ${escHtml(it.stok_fifo)}</div>
                  </div>
                  <div style="font-weight:700;color:#b91c1c;">${escHtml(fmtRp(it.selisih_nilai))}</div>
                </div>
              `).join('')}
            </div>
           </div>`
        : '';

      box.innerHTML = `
        <div class="la-head">
          <h4>🛡️ ${escHtml(t('title'))} (${escHtml(data.periode)})</h4>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="la-btn" style="background:#0f766e;color:#fff;" id="laRefreshData">${escHtml(t('refreshData'))}</button>
            <button type="button" class="la-btn" style="background:#2563eb;color:#fff;" id="laRecheck">${escHtml(t('recheck'))}</button>
            <button type="button" class="la-btn" style="background:#334155;color:#fff;" id="laClose">${escHtml(t('close'))}</button>
          </div>
        </div>
        <div class="la-banner ${stClass}">${escHtml(stText)}</div>
        <div class="la-grid">
          <div class="la-card">
            <div class="la-card-lbl">${escHtml(t('lblMargin'))}</div>
            <div class="la-card-val">${escHtml(r.margin_pct ?? 0)}%</div>
          </div>
          <div class="la-card">
            <div class="la-card-lbl">${escHtml(t('lblStokFifo'))}</div>
            <div class="la-card-val">${escHtml(fmtRp(totalFifo))}</div>
          </div>
          <div class="la-card">
            <div class="la-card-lbl">${escHtml(t('lblIssues'))}</div>
            <div class="la-card-val">${temuan.length}</div>
          </div>
        </div>
        <div class="la-body">
          ${temuan.length === 0
            ? `<div style="text-align:center;padding:14px;color:#166534;font-weight:700;font-size:13px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;">✅ ${escHtml(t('noIssue'))}</div>`
            : temuan.map(item => `
                <div class="la-item ${escHtml(item.level)}">
                  <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">
                    <div>
                      <div style="font-size:11px;font-weight:700;color:#475569;">${escHtml(item.laporan)} • ${escHtml(item.jumlah)} item</div>
                      <div style="font-size:13px;font-weight:800;margin-top:2px;">${escHtml(codeLabel(item.kode))}</div>
                    </div>
                    <div style="font-size:13px;font-weight:800;white-space:nowrap;">${escHtml(fmtRp(item.nominal))}</div>
                  </div>
                </div>
              `).join('')
          }

          <div class="la-sync-box">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <strong style="font-size:12.5px;color:#0f172a;">🔍 ${escHtml(t('syncTitle'))}</strong>
              ${selisihDB === 0 && selisihUI === 0 ? `<span style="font-size:11px;font-weight:800;color:#166534;background:#dcfce7;padding:2px 8px;border-radius:999px;">${escHtml(t('syncOk'))}</span>` : ''}
            </div>
            ${cacheWarnHtml}
            <div class="la-sync-row"><span>${escHtml(t('lblBrowser'))}:</span><b>${escHtml(fmtRp(totalBrowser))}</b></div>
            <div class="la-sync-row"><span>${escHtml(t('lblMaster'))}:</span><b>${escHtml(fmtRp(totalMaster))}</b></div>
            <div class="la-sync-row"><span>${escHtml(t('lblFifo'))}:</span><b>${escHtml(fmtRp(totalFifo))}</b></div>
            <div class="la-sync-row" style="border-top:1px solid #cbd5e1;margin-top:4px;padding-top:5px;">
              <span>${escHtml(t('lblDiff'))}:</span>
              <b style="color:${selisihDB === 0 ? '#15803d' : '#b91c1c'};">${escHtml(fmtRp(selisihDB))}</b>
            </div>
            ${diffItemsHtml}
          </div>
        </div>
      `;

      document.getElementById('laClose').onclick = () => { ov.style.display = 'none'; };
      document.getElementById('laRecheck').onclick = () => runAudit();
      document.getElementById('laRefreshData').onclick = async () => {
        if (typeof tarikSemuaData === 'function') {
          await tarikSemuaData();
          setTimeout(runAudit, 900);
        } else if (typeof loadAll === 'function') {
          await loadAll();
          setTimeout(runAudit, 900);
        } else {
          location.reload();
        }
      };
    } catch (err) {
      box.innerHTML = `
        <div class="la-head">
          <h4>⚠️ ${escHtml(t('title'))}</h4>
          <button type="button" class="la-btn" style="background:#334155;color:#fff;" id="laCloseErr">${escHtml(t('close'))}</button>
        </div>
        <div style="padding:20px;color:#b91c1c;font-size:13px;">${escHtml(err.message || err)}</div>
      `;
      document.getElementById('laCloseErr').onclick = () => { ov.style.display = 'none'; };
    }
  }

  function mountButton() {
    if (!isOwnerSafe()) return;
    ensureStyle();
    const infoEl = document.getElementById('keuPeriodeInfo');
    if (!infoEl || !infoEl.parentElement) return;
    let btn = document.getElementById('btnAudit1Klik');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'btnAudit1Klik';
      btn.addEventListener('click', runAudit);
      infoEl.parentElement.insertBefore(btn, infoEl.nextSibling);
    }
    const label = t('btnAudit');
    if (btn.textContent !== label) btn.textContent = label;
  }

  setInterval(mountButton, 800);
})();
