(function () {
  const SUPABASE_URL = 'https://khgooqasgscsxgegdqzc.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_2adK53mvsJXzoDerImtgNQ_zpfe-6Hd';

  let sbClient = null;
  let daftarPesanan = [];
  let tabAktif = 'menunggu_konfirmasi';

  const rp = n => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
  const esc = s => String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const normWa = t => { let d = String(t || '').replace(/\D/g, ''); return d.startsWith('0') ? '62' + d.slice(1) : d; };

  function getSb() {
    if (sbClient) return sbClient;
    if (window.sb && typeof window.sb.from === 'function') {
      sbClient = window.sb;
    } else if (window.supabase && typeof window.supabase.createClient === 'function') {
      sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    }
    return sbClient;
  }

  // 1. Pasang CSS Running Text, Tombol Badge Merah, & Modal
  function pasangUI() {
    if (document.getElementById('po-style')) return;
    const style = document.createElement('style');
    style.id = 'po-style';
    style.textContent = `
      /* Running Text Banner di Atas Layar */
      #po-ticker {
        display: none;
        position: fixed;
        top: 0; left: 0; right: 0;
        height: 34px;
        background: linear-gradient(90deg, #b91c1c, #dc2626, #b91c1c);
        color: #fff;
        z-index: 9998;
        overflow: hidden;
        cursor: pointer;
        box-shadow: 0 2px 10px rgba(185, 28, 28, 0.45);
        align-items: center;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      #po-ticker.aktif { display: flex; }
      .po-ticker-track {
        display: inline-block;
        white-space: nowrap;
        padding-left: 100%;
        font-size: 13px;
        font-weight: 700;
        animation: poMarquee 18s linear infinite;
      }
      #po-ticker:hover .po-ticker-track { animation-play-state: paused; }
      @keyframes poMarquee {
        0% { transform: translateX(0); }
        100% { transform: translateX(-100%); }
      }

      /* Tombol Mengambang + Badge Merah */
      #po-fab {
        display: none;
        position: fixed;
        bottom: 20px;
        right: 20px;
        z-index: 9997;
        background: #0f172a;
        color: #fff;
        border: 2px solid #d97706;
        border-radius: 999px;
        padding: 10px 16px;
        font-size: 13.5px;
        font-weight: 800;
        cursor: pointer;
        box-shadow: 0 6px 20px rgba(15, 23, 42, 0.35);
        align-items: center;
        gap: 8px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      #po-fab.aktif { display: inline-flex; }
      #po-fab:hover { background: #1e293b; }
      #po-badge {
        display: none;
        background: #ef4444;
        color: #fff;
        font-size: 11.5px;
        font-weight: 800;
        min-width: 22px;
        height: 22px;
        padding: 0 6px;
        border-radius: 999px;
        align-items: center;
        justify-content: center;
        animation: poPulse 1.6s infinite;
      }
      #po-badge.ada { display: inline-flex; }
      @keyframes poPulse {
        0%, 100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.7); }
        50% { transform: scale(1.1); box-shadow: 0 0 0 6px rgba(239, 68, 68, 0); }
      }

      /* Modal Daftar Pesanan Online */
      #po-modal-bg {
        display: none;
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.65);
        z-index: 9999;
        align-items: center;
        justify-content: center;
        padding: 14px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      #po-modal-bg.open { display: flex; }
      .po-modal {
        background: #fff;
        width: 100%;
        max-width: 680px;
        max-height: 88vh;
        border-radius: 14px;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.3);
      }
      .po-head {
        background: #0f172a;
        color: #fff;
        padding: 14px 18px;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .po-head h3 { margin: 0; font-size: 16px; }
      .po-tabs {
        display: flex;
        gap: 8px;
        padding: 10px 16px;
        background: #f8fafc;
        border-bottom: 1px solid #e2e8f0;
      }
      .po-tab {
        padding: 6px 12px;
        border-radius: 8px;
        border: 1px solid #cbd5e1;
        background: #fff;
        font-size: 12.5px;
        font-weight: 700;
        cursor: pointer;
      }
      .po-tab.active { background: #0f172a; color: #fff; border-color: #0f172a; }
      .po-body { padding: 14px 16px; overflow-y: auto; flex: 1; background: #f8fafc; }
      .po-card {
        background: #fff;
        border: 1px solid #e2e8f0;
        border-radius: 12px;
        padding: 14px;
        margin-bottom: 12px;
      }
      .po-card-top {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 8px;
        margin-bottom: 8px;
      }
      .po-ord-id { font-weight: 800; font-size: 14px; color: #0f172a; }
      .po-status {
        font-size: 11px; font-weight: 800; padding: 3px 8px; border-radius: 999px; text-transform: uppercase;
      }
      .po-st-menunggu_konfirmasi { background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; }
      .po-st-diproses { background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; }
      .po-st-selesai { background: #f0fdf4; color: #15803d; border: 1px solid #bbf7d0; }
      .po-st-dibatalkan { background: #f1f5f9; color: #64748b; border: 1px solid #cbd5e1; }
      .po-meta { font-size: 12.5px; color: #334155; line-height: 1.5; margin-bottom: 8px; }
      .po-items {
        background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px;
        padding: 8px 10px; font-size: 12.5px; margin-bottom: 10px;
      }
      .po-actions { display: flex; flex-wrap: wrap; gap: 6px; }
      .po-btn {
        border: none; border-radius: 7px; padding: 7px 11px;
        font-size: 12px; font-weight: 700; cursor: pointer; text-decoration: none;
        display: inline-flex; align-items: center; gap: 4px;
      }
      .po-btn-ok { background: #16a34a; color: #fff; }
      .po-btn-blue { background: #2563eb; color: #fff; }
      .po-btn-wa { background: #15803d; color: #fff; }
      .po-btn-red { background: #fee2e2; color: #b91c1c; }
      .po-btn-close { background: rgba(255,255,255,0.16); color: #fff; }
    `;
    document.head.appendChild(style);

    // Banner Running Text
    const ticker = document.createElement('div');
    ticker.id = 'po-ticker';
    ticker.innerHTML = `<div id="po-ticker-text" class="po-ticker-track"></div>`;
    ticker.onclick = bukaModal;
    document.body.appendChild(ticker);

    // Tombol + Badge Merah
    const fab = document.createElement('button');
    fab.id = 'po-fab';
    fab.type = 'button';
    fab.innerHTML = `🛒 Pesanan Online <span id="po-badge">0</span>`;
    fab.onclick = bukaModal;
    document.body.appendChild(fab);

    // Modal
    const modalBg = document.createElement('div');
    modalBg.id = 'po-modal-bg';
    modalBg.innerHTML = `
      <div class="po-modal">
        <div class="po-head">
          <h3>🛒 Pesanan Online Katalog</h3>
          <div style="display:flex;gap:6px;">
            <button type="button" class="po-btn po-btn-close" id="po-btn-refresh">🔄 Refresh</button>
            <button type="button" class="po-btn po-btn-close" id="po-btn-tutup">Tutup</button>
          </div>
        </div>
        <div class="po-tabs">
          <button type="button" class="po-tab active" data-tab="menunggu_konfirmasi">🔔 Baru / Menunggu</button>
          <button type="button" class="po-tab" data-tab="semua">📋 Semua Riwayat</button>
        </div>
        <div id="po-body" class="po-body">Memuat...</div>
      </div>
    `;
    document.body.appendChild(modalBg);

    document.getElementById('po-btn-tutup').onclick = () => modalBg.classList.remove('open');
    document.getElementById('po-btn-refresh').onclick = () => muatPesanan(true);
    modalBg.querySelectorAll('.po-tab').forEach(btn => {
      btn.onclick = () => {
        tabAktif = btn.dataset.tab;
        modalBg.querySelectorAll('.po-tab').forEach(b => b.classList.toggle('active', b === btn));
        renderModal();
      };
    });
  }

  function bukaModal() {
    document.getElementById('po-modal-bg').classList.add('open');
    muatPesanan(true);
  }

  async function ubahStatus(id, statusBaru) {
    const sb = getSb();
    if (!sb) return;
    const { error } = await sb.from('pesanan_online').update({ status: statusBaru }).eq('id', id);
    if (error) {
      alert('Gagal mengubah status: ' + error.message);
      return;
    }
    await muatPesanan(true);
  }

  function renderModal() {
    const body = document.getElementById('po-body');
    const list = tabAktif === 'menunggu_konfirmasi'
      ? daftarPesanan.filter(p => p.status === 'menunggu_konfirmasi')
      : daftarPesanan;

    if (!list.length) {
      body.innerHTML = `<div style="text-align:center;padding:36px;color:#64748b;font-size:13.5px;">Belum ada pesanan di tab ini.</div>`;
      return;
    }

    body.innerHTML = list.map(p => {
      const waktu = p.waktu ? new Date(p.waktu).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '-';
      const itemsHtml = (Array.isArray(p.items) ? p.items : []).map(it =>
        `<div>• <b>${esc(it.nama)}</b> × ${it.qty} — ${rp(it.subtotal)}</div>`
      ).join('');
      const waNo = normWa(p.telp);
      const pesanWa = encodeURIComponent(`Halo Kak ${p.nama_pembeli}, pesanan *${p.id}* (Total ${rp(p.total)}) sudah kami terima dan sedang kami proses ya.`);
      const waLink = waNo ? `https://wa.me/${waNo}?text=${pesanWa}` : '#';

      return `
        <div class="po-card">
          <div class="po-card-top">
            <div>
              <div class="po-ord-id">${esc(p.id)}</div>
              <div style="font-size:11.5px;color:#64748b;">${esc(waktu)}</div>
            </div>
            <span class="po-status po-st-${esc(p.status)}">${esc((p.status || '').replace('_', ' '))}</span>
          </div>
          <div class="po-meta">
            <b>Pembeli:</b> ${esc(p.nama_pembeli)} (${esc(p.telp)})<br>
            <b>Pengiriman:</b> ${p.metode_kirim === 'kurir' ? 'Kurir — ' + esc(p.alamat || '-') : 'Ambil di Toko'}<br>
            <b>Pembayaran:</b> ${p.metode_bayar === 'transfer' ? 'Transfer Bank' : 'Bayar di Toko'}
            ${p.catatan ? `<br><b>Catatan:</b> ${esc(p.catatan)}` : ''}
          </div>
          <div class="po-items">
            ${itemsHtml}
            <div style="margin-top:6px;padding-top:6px;border-top:1px dashed #cbd5e1;font-weight:800;color:#0f172a;">
              Total: ${rp(p.total)}
            </div>
          </div>
          <div class="po-actions">
            ${p.status === 'menunggu_konfirmasi' ? `<button type="button" class="po-btn po-btn-blue" data-act="diproses" data-id="${esc(p.id)}">⚙️ Proses Pesanan</button>` : ''}
            ${p.status !== 'selesai' && p.status !== 'dibatalkan' ? `<button type="button" class="po-btn po-btn-ok" data-act="selesai" data-id="${esc(p.id)}">✅ Selesai</button>` : ''}
            <a class="po-btn po-btn-wa" href="${waLink}" target="_blank" rel="noopener">💬 Chat WA</a>
            ${p.status === 'menunggu_konfirmasi' ? `<button type="button" class="po-btn po-btn-red" data-act="dibatalkan" data-id="${esc(p.id)}">❌ Batalkan</button>` : ''}
          </div>
        </div>
      `;
    }).join('');

    body.querySelectorAll('button[data-act]').forEach(btn => {
      btn.onclick = () => {
        const act = btn.dataset.act;
        const id = btn.dataset.id;
        if (act === 'dibatalkan' && !confirm('Batalkan pesanan ' + id + '?')) return;
        ubahStatus(id, act);
      };
    });
  }

  async function muatPesanan(renderSekarang) {
    const sb = getSb();
    if (!sb) return;
    try {
      const { data: sess } = await sb.auth.getSession();
      const fab = document.getElementById('po-fab');
      const ticker = document.getElementById('po-ticker');

      // Sembunyikan jika belum login (di halaman login)
      if (!sess || !sess.session) {
        if (fab) fab.classList.remove('aktif');
        if (ticker) ticker.classList.remove('aktif');
        return;
      }

      if (fab) fab.classList.add('aktif');

      const { data, error } = await sb
        .from('pesanan_online')
        .select('*')
        .order('waktu', { ascending: false })
        .limit(40);

      if (error) return;
      daftarPesanan = data || [];

      const baru = daftarPesanan.filter(p => p.status === 'menunggu_konfirmasi');
      const badge = document.getElementById('po-badge');
      const tickerText = document.getElementById('po-ticker-text');

      if (baru.length > 0) {
        badge.textContent = baru.length;
        badge.classList.add('ada');
        const ringkas = baru.slice(0, 3).map(p => `${p.id} (${p.nama_pembeli} - ${rp(p.total)})`).join('  •  ');
        tickerText.textContent = `🔔 ADA ${baru.length} PESANAN ONLINE BARU!  ${ringkas}  —  Klik di sini untuk melihat & memproses pesanan`;
        ticker.classList.add('aktif');
      } else {
        badge.classList.remove('ada');
        ticker.classList.remove('aktif');
      }

      if (renderSekarang || document.getElementById('po-modal-bg').classList.contains('open')) {
        renderModal();
      }
    } catch (e) {
      // Abaikan error jaringan sementara saat polling
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    pasangUI();
    setTimeout(() => muatPesanan(false), 1200);
    setInterval(() => muatPesanan(false), 30000); // Cek otomatis tiap 30 detik
  });
})();
