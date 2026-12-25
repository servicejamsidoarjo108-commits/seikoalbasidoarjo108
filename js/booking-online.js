// === HOROPOS MODUL: PANEL BOOKING ONLINE (horopos.com/service/) ===
(function initBookingOnlinePanel() {
  if (window._horoposBookingOnlineLoaded) return;
  window._horoposBookingOnlineLoaded = true;

  const KAMUS_BOOKING = {
    id: {
      title: 'Booking Online (Menunggu Barang)',
      refresh: 'Refresh',
      tutup: 'Tutup',
      buka: 'Buka',
      memuat: 'Memuat data booking...',
      kosong: 'Belum ada antrean booking online baru.',
      gagal: 'Gagal memuat booking',
      noClient: 'Koneksi Supabase belum terdeteksi.',
      keluhan: 'Keluhan',
      terima: 'Terima Unit',
      wa: 'Chat WA',
      batal: 'Batalkan',
      konfTerima: 'Terima unit ini? Data akan otomatis diisikan ke form servis.',
      konfBatal: 'Batalkan pengajuan booking ini?'
    },
    en: {
      title: 'Online Booking (Awaiting Item)',
      refresh: 'Refresh',
      tutup: 'Hide',
      buka: 'Show',
      memuat: 'Loading bookings...',
      kosong: 'No new online bookings.',
      gagal: 'Failed to load bookings',
      noClient: 'Supabase connection not detected.',
      keluhan: 'Issue',
      terima: 'Receive Item',
      wa: 'WhatsApp',
      batal: 'Cancel',
      konfTerima: 'Receive this item? Details will auto-fill the service form.',
      konfBatal: 'Cancel this booking request?'
    },
    zh: {
      title: '在线预约（待收件）',
      refresh: '刷新',
      tutup: '收起',
      buka: '展开',
      memuat: '正在加载预约数据...',
      kosong: '暂无新的在线预约。',
      gagal: '加载预约失败',
      noClient: '未检测到 Supabase 连接。',
      keluhan: '故障描述',
      terima: '接收手表',
      wa: 'WhatsApp',
      batal: '取消',
      konfTerima: '确认接收此手表？信息将自动填入维修单。',
      konfBatal: '确认取消此预约申请？'
    }
  };

  function getBahasaAktif() {
    const raw = (localStorage.getItem('ta_lang') || 'id').toLowerCase();
    if (raw.startsWith('zh')) return 'zh';
    if (raw.startsWith('en')) return 'en';
    return 'id';
  }

  function tBooking(key) {
    const lang = getBahasaAktif();
    return (KAMUS_BOOKING[lang] && KAMUS_BOOKING[lang][key]) || KAMUS_BOOKING.id[key];
  }

  const safeEsc = (v) => (typeof esc === 'function' ? esc(v) : String(v ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));

  function getSupabaseClient() {
    const kandidat = [
      typeof sb !== 'undefined' ? sb : null,
      typeof supabaseClient !== 'undefined' ? supabaseClient : null,
      typeof _supabase !== 'undefined' ? _supabase : null,
      typeof db !== 'undefined' ? db : null,
      typeof supabase !== 'undefined' ? supabase : null,
      window.sb, window.supabaseClient, window._supabase, window.db
    ];
    return kandidat.find(c => c && typeof c.from === 'function') || null;
  }

  function formatWaktuSingkat(iso) {
    if (!iso) return '-';
    const d = new Date(iso);
    const locale = getBahasaAktif() === 'zh' ? 'zh-CN' : (getBahasaAktif() === 'en' ? 'en-US' : 'id-ID');
    return d.toLocaleString(locale, {
      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
    });
  }

  function buatPanelDOM() {
    if (document.getElementById('panelBookingOnline')) return;
    const sNama = document.getElementById('sNama');
    if (!sNama) return;

    const targetContainer = sNama.closest('.card, form, section') || sNama.parentElement;
    const panel = document.createElement('div');
    panel.id = 'panelBookingOnline';
    panel.style.cssText = 'background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:14px 16px;margin-bottom:16px;';

    panel.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:8px;cursor:pointer;" onclick="toggleDaftarBooking()">
          <strong id="judulBookingOnline" style="font-size:14.5px;color:#0f2942;">${tBooking('title')}</strong>
          <span id="badgeBookingCount" style="background:#16a34a;color:#fff;font-size:12px;font-weight:700;padding:2px 8px;border-radius:999px;">0</span>
        </div>
        <div style="display:flex;gap:6px;">
          <button type="button" id="btnRefreshBooking" onclick="muatBookingOnline()" style="padding:5px 10px;font-size:12px;border:1px solid #cbd5e1;background:#fff;border-radius:6px;cursor:pointer;color:#334155;">${tBooking('refresh')}</button>
          <button type="button" id="btnToggleBooking" onclick="toggleDaftarBooking()" style="padding:5px 10px;font-size:12px;border:1px solid #cbd5e1;background:#fff;border-radius:6px;cursor:pointer;color:#334155;">${tBooking('tutup')}</button>
        </div>
      </div>
      <div id="daftarBookingOnline" style="margin-top:12px;display:flex;flex-direction:column;gap:10px;">
        <div style="font-size:13px;color:#64748b;">${tBooking('memuat')}</div>
      </div>
    `;

    targetContainer.insertAdjacentElement('beforebegin', panel);
  }

  function renderDaftarBooking() {
    const listEl = document.getElementById('daftarBookingOnline');
    const badgeEl = document.getElementById('badgeBookingCount');
    if (!listEl) return;

    const data = window._cacheBookingOnline || [];
    if (badgeEl) {
      badgeEl.textContent = data.length;
      badgeEl.style.background = data.length > 0 ? '#16a34a' : '#94a3b8';
    }

    if (data.length === 0) {
      listEl.innerHTML = `<div style="font-size:13px;color:#64748b;">${tBooking('kosong')}</div>`;
      return;
    }

    listEl.innerHTML = data.map((b, idx) => {
      const noWa = String(b.no_hp || '').replace(/\D/g, '').replace(/^0/, '62');
      const metode = String(b.metode || '');
      const warnaMetode = metode.includes('Ekspedisi')
        ? '#0284c7'
        : (metode.includes('Antar-Jemput') ? '#d97706' : '#475569');

      return `
        <div style="background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:12px;font-size:13px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
            <div>
              <span style="font-weight:700;color:#0f2942;">${safeEsc(b.kode_booking)}</span>
              <span style="color:#64748b;font-size:12px;margin-left:6px;">${safeEsc(formatWaktuSingkat(b.created_at))}</span>
            </div>
            <span style="background:${warnaMetode};color:#fff;font-size:11px;font-weight:600;padding:2px 8px;border-radius:999px;">${safeEsc(metode)}</span>
          </div>
          <div style="color:#1e293b;margin-bottom:4px;">
            <strong>${safeEsc(b.nama)}</strong> (${safeEsc(b.no_hp)}) • <span style="color:#475569;">${safeEsc(b.domisili)}</span>
          </div>
          <div style="color:#334155;margin-bottom:8px;">
            <strong>${safeEsc(b.merek)}</strong> — ${safeEsc(b.jenis_service)}<br>
            <span style="color:#64748b;">${tBooking('keluhan')}: ${safeEsc(b.keluhan)}</span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" onclick="terimaUnitBooking(${idx})" style="padding:6px 12px;font-size:12.5px;font-weight:600;background:#16a34a;color:#fff;border:none;border-radius:6px;cursor:pointer;">${tBooking('terima')}</button>
            <a href="https://wa.me/${noWa}" target="_blank" rel="noopener" style="padding:6px 12px;font-size:12.5px;font-weight:600;background:#0f2942;color:#fff;text-decoration:none;border-radius:6px;">${tBooking('wa')}</a>
            <button type="button" onclick="batalkanBooking(${idx})" style="padding:6px 12px;font-size:12.5px;font-weight:600;background:#fee2e2;color:#b91c1c;border:1px solid #fecaca;border-radius:6px;cursor:pointer;">${tBooking('batal')}</button>
          </div>
        </div>
      `;
    }).join('');
  }

  window.refreshBahasaBookingOnline = function () {
    const judul = document.getElementById('judulBookingOnline');
    const btnRef = document.getElementById('btnRefreshBooking');
    const btnTog = document.getElementById('btnToggleBooking');
    const list = document.getElementById('daftarBookingOnline');
    if (judul) judul.textContent = tBooking('title');
    if (btnRef) btnRef.textContent = tBooking('refresh');
    if (btnTog && list) btnTog.textContent = list.style.display === 'none' ? tBooking('buka') : tBooking('tutup');
    if (Array.isArray(window._cacheBookingOnline)) renderDaftarBooking();
  };

  window.toggleDaftarBooking = function () {
    const list = document.getElementById('daftarBookingOnline');
    const btn = document.getElementById('btnToggleBooking');
    if (!list) return;
    const tersembunyi = list.style.display === 'none';
    list.style.display = tersembunyi ? 'flex' : 'none';
    if (btn) btn.textContent = tersembunyi ? tBooking('tutup') : tBooking('buka');
  };

  window.muatBookingOnline = async function () {
    const client = getSupabaseClient();
    const listEl = document.getElementById('daftarBookingOnline');
    if (!listEl) return;

    if (!client) {
      listEl.innerHTML = `<div style="font-size:12.5px;color:#dc2626;">${tBooking('noClient')}</div>`;
      return;
    }

    listEl.innerHTML = `<div style="font-size:13px;color:#64748b;">${tBooking('memuat')}</div>`;

    const { data, error } = await client
      .from('booking_online')
      .select('*')
      .eq('status', 'Menunggu Barang')
      .order('created_at', { ascending: false });

    if (error) {
      listEl.innerHTML = `<div style="font-size:12.5px;color:#dc2626;">${tBooking('gagal')}: ${safeEsc(error.message)}</div>`;
      return;
    }

    window._cacheBookingOnline = data || [];
    renderDaftarBooking();
  };

  window.terimaUnitBooking = async function (idx) {
    const b = (window._cacheBookingOnline || [])[idx];
    if (!b) return;
    if (!confirm(`${b.merek} - ${b.nama} (${b.kode_booking})\n${tBooking('konfTerima')}`)) return;

    const isi = (id, val) => {
      const el = document.getElementById(id);
      if (el) {
        el.value = val;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
    };

    isi('sNama', b.nama);
    isi('sHp', b.no_hp);
    isi('sProduk', b.merek);
    isi('sKeluhan', `[${b.jenis_service}] ${b.keluhan}`);
    isi('sCatatan', `Kode Booking: ${b.kode_booking} | Metode: ${b.metode} | Domisili: ${b.domisili}`);

    const client = getSupabaseClient();
    if (client) {
      await client.from('booking_online').update({ status: 'Diterima' }).eq('id', b.id);
    }

    await window.muatBookingOnline();
    const sNamaEl = document.getElementById('sNama');
    if (sNamaEl) sNamaEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  window.batalkanBooking = async function (idx) {
    const b = (window._cacheBookingOnline || [])[idx];
    if (!b) return;
    if (!confirm(`${b.kode_booking} - ${b.nama}\n${tBooking('konfBatal')}`)) return;

    const client = getSupabaseClient();
    if (client) {
      await client.from('booking_online').update({ status: 'Batal' }).eq('id', b.id);
    }
    await window.muatBookingOnline();
  };

  window.addEventListener('load', () => {
    setTimeout(() => {
      buatPanelDOM();
      window.muatBookingOnline();
    }, 1200);
  });
})();
