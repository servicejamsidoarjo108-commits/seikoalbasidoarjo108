(function () {
  const SUPABASE_URL = 'https://khgooqasgscsxgegdqzc.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_2adK53mvsJXzoDerImtgNQ_zpfe-6Hd';

  // GANTI dengan nomor rekening asli tokomu
  const INFO_REKENING = 'BCA 0181842643 a.n. Efendi';

  let sbClient = null;
  let daftarPesanan = [];
  let tabAktif = 'menunggu_konfirmasi';

  // Estimasi ongkir awal dari Sidoarjo berdasarkan kata kunci alamat
  function estimasiOngkir(alamat) {
    const a = String(alamat || '').toLowerCase();
    if (!a) return 0;
    if (/sidoarjo|surabaya|gresik|mojokerto|pasuruan|pandaan|bangil/.test(a)) return 10000;
    if (/malang|batu|kediri|jombang|lamongan|tuban|bojonegoro|madiun|blitar|jember|banyuwangi|probolinggo|lumajang|nganjuk|tulungagung|trenggalek|ponorogo|pacitan|ngawi|magetan|situbondo|bondowoso|madura|bangkalan|sampang|pamekasan|sumenep|jawa timur|jatim/.test(a)) return 14000;
    if (/jakarta|bodetabek|bogor|depok|tangerang|bekasi|bandung|cirebon|tasikmalaya|garut|sukabumi|karawang|cikarang|semarang|solo|surakarta|jogja|yogyakarta|sleman|bantul|magelang|purwokerto|tegal|pekalongan|kudus|pati|cilacap|serang|cilegon|banten|jawa barat|jabar|jawa tengah|jateng|bali|denpasar|badung|gianyar|tabanan/.test(a)) return 22000;
    if (/medan|palembang|padang|pekanbaru|batam|lampung|jambi|bengkulu|aceh|riau|sumatera|sumatra|pontianak|banjarmasin|balikpapan|samarinda|palangkaraya|kalimantan|makassar|manado|palu|kendari|gorontalo|sulawesi|lombok|mataram|ntb/.test(a)) return 35000;
    if (/papua|jayapura|sorong|manokwari|merauke|timika|ambon|maluku|ternate|kupang|ntt|flores/.test(a)) return 55000;
    return 22000;
  }

  // Estimasi asuransi kurir (standar JNE: 0,2% x harga barang + admin Rp 5.000, dibulatkan ke ribuan)
  function estimasiAsuransi(totalBarang) {
    const t = Number(totalBarang || 0);
    if (t <= 0) return 0;
    return Math.ceil((t * 0.002 + 5000) / 1000) * 1000;
  }

  // Kamus 3 Bahasa (Indonesia, English, Mandarin)
  const DICT = {
    id: {
      fab: 'Pesanan Online',
      title: 'Pesanan Online Katalog',
      refresh: 'Refresh',
      close: 'Tutup',
      tabNew: 'Baru / Menunggu',
      tabAll: 'Semua Riwayat',
      empty: 'Belum ada pesanan di tab ini.',
      buyer: 'Pembeli',
      shipping: 'Pengiriman',
      courier: 'Kurir',
      pickup: 'Ambil di Toko',
      payment: 'Pembayaran',
      transfer: 'Transfer Bank',
      payStore: 'Bayar di Toko',
      note: 'Catatan',
      total: 'Total',
      btnProcess: 'Proses Pesanan',
      btnDone: 'Selesai',
      btnWa: 'Chat WA',
      btnCancel: 'Batalkan',
      confirmCancel: 'Batalkan pesanan',
      confirmComplete: (id) => `Selesaikan pesanan ${id}? Stok produk akan otomatis dikurangi dan nominal masuk ke Kas/Neraca.`,
      errUpdate: 'Gagal mengubah status: ',
      shippingFee: 'Ongkir (Rp):',
      insurance: 'Asuransi (0,2% + 5rb):',
      plusShipping: ' (+ Ongkir)',
      courierPh: 'Kurir (JNE/J&T)',
      resiPh: 'Masukkan No. Resi...',
      btnSaveResi: 'Simpan & WA Resi',
      btnNota: 'Nota',
      btnSendNotaWa: 'Kirim Nota WA',
      errEmptyResi: 'Masukkan nomor resi terlebih dahulu.',
      errSaveResi: 'Gagal menyimpan resi: ',
      errInvalidWa: 'Nomor WhatsApp pembeli tidak valid.',
      waResi: (nama, id, kurir, resi) =>
        `Halo Kak *${nama}*, pesanan Anda (*${id}*) di *Toko Seiko Alba Sidoarjo 108* sudah kami kirim! 📦\n\n` +
        (kurir ? `Kurir: *${kurir}*\n` : '') +
        `No. Resi: *${resi}*\n\n` +
        `Mohon ditunggu kedatangan paketnya ya Kak. Terima kasih 🙏`,
      waNota: (nama, id, linkNota) =>
        `Halo Kak *${nama}*, terima kasih sudah berbelanja di *Toko Seiko Alba Sidoarjo 108* 🙏\n\nPembayaran untuk pesanan *${id}* telah kami terima.\nBerikut link *Nota Digital Resmi* Anda:\n${linkNota}\n\nTerima kasih dan sehat selalu!`,
      waOrder: (p, daftarItem, isKurir, ongkir, asuransi, grandTotal, infoRek, rpFn) => {
        let pesan = `Halo Kak *${p.nama_pembeli}*, terima kasih sudah memesan di *Toko Seiko Alba Sidoarjo 108*.\n\n`;
        pesan += `No. Pesanan: *${p.id}*\n`;
        pesan += `Rincian:\n${daftarItem}\n\n`;
        pesan += `Subtotal Barang: ${rpFn(p.total)}\n`;
        if (isKurir) {
          pesan += `Ongkir Kurir: ${rpFn(ongkir)}\n`;
          if (asuransi > 0) pesan += `Asuransi Pengiriman: ${rpFn(asuransi)}\n`;
          pesan += `Alamat: ${p.alamat || '-'}\n`;
        } else {
          pesan += `Pengiriman: Ambil di Toko (Gratis Ongkir)\n`;
        }
        pesan += `*Total Pembayaran: ${rpFn(grandTotal)}*\n\n`;
        if (p.metode_bayar === 'transfer') {
          pesan += `Silakan transfer ke:\n*${infoRek}*\n\n`;
          pesan += `Jika sudah transfer, mohon kirim *bukti transfer* di chat ini ya Kak agar pesanan segera kami proses/kirim. Terima kasih 🙏`;
        } else {
          pesan += `Pembayaran dilakukan saat pengambilan di toko (Tunai / QRIS / EDC). Ditunggu kedatangannya ya Kak 🙏`;
        }
        return pesan;
      },
      tickerNew: (n, list) => `🔔 ADA ${n} PESANAN ONLINE BARU!  ${list}  —  Klik di sini untuk melihat & memproses pesanan`,
      st: {
        menunggu_konfirmasi: 'Menunggu Konfirmasi',
        diproses: 'Diproses',
        selesai: 'Selesai',
        dibatalkan: 'Dibatalkan'
      }
    },
    en: {
      fab: 'Online Orders',
      title: 'Catalog Online Orders',
      refresh: 'Refresh',
      close: 'Close',
      tabNew: 'New / Pending',
      tabAll: 'All History',
      empty: 'No orders in this tab yet.',
      buyer: 'Customer',
      shipping: 'Shipping',
      courier: 'Courier',
      pickup: 'Store Pickup',
      payment: 'Payment',
      transfer: 'Bank Transfer',
      payStore: 'Pay at Store',
      note: 'Note',
      total: 'Total',
      btnProcess: 'Process Order',
      btnDone: 'Complete',
      btnWa: 'Chat WA',
      btnCancel: 'Cancel',
      confirmCancel: 'Cancel order',
      confirmComplete: (id) => `Complete order ${id}? Product stock will be automatically deducted and revenue recorded in Cash/Balance Sheet.`,
      errUpdate: 'Failed to update status: ',
      shippingFee: 'Shipping Fee (Rp):',
      insurance: 'Insurance (0.2% + 5k):',
      plusShipping: ' (+ Shipping)',
      courierPh: 'Courier (JNE/J&T)',
      resiPh: 'Enter tracking number...',
      btnSaveResi: 'Save & WA Tracking',
      btnNota: 'Receipt',
      btnSendNotaWa: 'Send Receipt WA',
      errEmptyResi: 'Please enter a tracking number first.',
      errSaveResi: 'Failed to save tracking number: ',
      errInvalidWa: 'Invalid customer WhatsApp number.',
      waResi: (nama, id, kurir, resi) =>
        `Hello *${nama}*, your order (*${id}*) from *Toko Seiko Alba Sidoarjo 108* has been shipped! 📦\n\n` +
        (kurir ? `Courier: *${kurir}*\n` : '') +
        `Tracking No.: *${resi}*\n\n` +
        `Please wait for your package to arrive. Thank you 🙏`,
      waNota: (nama, id, linkNota) =>
        `Hello *${nama}*, thank you for shopping at *Toko Seiko Alba Sidoarjo 108* 🙏\n\nWe have received your payment for order *${id}*.\nHere is your *Official Digital Receipt*:\n${linkNota}\n\nThank you and stay healthy!`,
      waOrder: (p, daftarItem, isKurir, ongkir, asuransi, grandTotal, infoRek, rpFn) => {
        let pesan = `Hello *${p.nama_pembeli}*, thank you for ordering from *Toko Seiko Alba Sidoarjo 108*.\n\n`;
        pesan += `Order No.: *${p.id}*\n`;
        pesan += `Details:\n${daftarItem}\n\n`;
        pesan += `Items Subtotal: ${rpFn(p.total)}\n`;
        if (isKurir) {
          pesan += `Shipping Fee: ${rpFn(ongkir)}\n`;
          if (asuransi > 0) pesan += `Shipping Insurance: ${rpFn(asuransi)}\n`;
          pesan += `Address: ${p.alamat || '-'}\n`;
        } else {
          pesan += `Shipping: Store Pickup (Free)\n`;
        }
        pesan += `*Total Payment: ${rpFn(grandTotal)}*\n\n`;
        if (p.metode_bayar === 'transfer') {
          pesan += `Please transfer to:\n*${infoRek}*\n\n`;
          pesan += `Once transferred, please send the *payment proof* in this chat so we can process/ship your order right away. Thank you 🙏`;
        } else {
          pesan += `Payment is made upon store pickup (Cash / QRIS / EDC). We look forward to your visit 🙏`;
        }
        return pesan;
      },
      tickerNew: (n, list) => `🔔 ${n} NEW ONLINE ORDER(S)!  ${list}  —  Click here to view & process`,
      st: {
        menunggu_konfirmasi: 'Pending',
        diproses: 'Processing',
        selesai: 'Completed',
        dibatalkan: 'Cancelled'
      }
    },
    zh: {
      fab: '在线订单',
      title: '目录在线订单',
      refresh: '刷新',
      close: '关闭',
      tabNew: '新订单 / 待处理',
      tabAll: '全部记录',
      empty: '此标签页暂无订单。',
      buyer: '客户',
      shipping: '配送方式',
      courier: '快递配送',
      pickup: '到店自取',
      payment: '支付方式',
      transfer: '银行转账',
      payStore: '到店付款',
      note: '备注',
      total: '总计',
      btnProcess: '处理订单',
      btnDone: '完成',
      btnWa: '联系 WA',
      btnCancel: '取消',
      confirmCancel: '确定取消订单',
      confirmComplete: (id) => `确认完成订单 ${id}？商品库存将自动扣减，金额将计入现金/资产负债表。`,
      errUpdate: '更新状态失败：',
      shippingFee: '运费 (Rp)：',
      insurance: '保价费 (0.2% + 5千)：',
      plusShipping: ' (+ 运费)',
      courierPh: '快递公司 (JNE/J&T)',
      resiPh: '输入快递单号...',
      btnSaveResi: '保存并发送单号',
      btnNota: '单据',
      btnSendNotaWa: 'WA 发送单据',
      errEmptyResi: '请先输入快递单号。',
      errSaveResi: '保存快递单号失败：',
      errInvalidWa: '客户 WhatsApp 号码无效。',
      waResi: (nama, id, kurir, resi) =>
        `您好 *${nama}*，您在 *Toko Seiko Alba Sidoarjo 108* 的订单（*${id}*）已发货！📦\n\n` +
        (kurir ? `快递公司：*${kurir}*\n` : '') +
        `快递单号：*${resi}*\n\n` +
        `请耐心等待包裹送达，谢谢惠顾 🙏`,
      waNota: (nama, id, linkNota) =>
        `您好 *${nama}*，感谢您在 *Toko Seiko Alba Sidoarjo 108* 购物 🙏\n\n我们已收到订单 *${id}* 的款项。\n以下是您的*官方电子收据*链接：\n${linkNota}\n\n感谢支持，祝您生活愉快！`,
      waOrder: (p, daftarItem, isKurir, ongkir, asuransi, grandTotal, infoRek, rpFn) => {
        let pesan = `您好 *${p.nama_pembeli}*，感谢您在 *Toko Seiko Alba Sidoarjo 108* 下单。\n\n`;
        pesan += `订单号：*${p.id}*\n`;
        pesan += `商品明细：\n${daftarItem}\n\n`;
        pesan += `商品小计：${rpFn(p.total)}\n`;
        if (isKurir) {
          pesan += `快递运费：${rpFn(ongkir)}\n`;
          if (asuransi > 0) pesan += `运输保价：${rpFn(asuransi)}\n`;
          pesan += `收货地址：${p.alamat || '-'}\n`;
        } else {
          pesan += `配送方式：到店自取（免运费）\n`;
        }
        pesan += `*应付总额：${rpFn(grandTotal)}*\n\n`;
        if (p.metode_bayar === 'transfer') {
          pesan += `请转账至：\n*${infoRek}*\n\n`;
          pesan += `转账后请在此发送*转账凭证*，我们将尽快为您处理/发货。谢谢 🙏`;
        } else {
          pesan += `请于到店自取时付款（现金 / QRIS / 刷卡）。期待您的光临 🙏`;
        }
        return pesan;
      },
      tickerNew: (n, list) => `🔔 有 ${n} 笔新的在线订单！ ${list}  —  点击此处查看并处理`,
      st: {
        menunggu_konfirmasi: '待确认',
        diproses: '处理中',
        selesai: '已完成',
        dibatalkan: '已取消'
      }
    }
  };

  function getLang() {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || '';
      if (/lang|bahasa|i18n/i.test(k)) {
        const v = (localStorage.getItem(k) || '').toLowerCase();
        if (v.startsWith('zh') || v.startsWith('cn')) return 'zh';
        if (v.startsWith('en')) return 'en';
        if (v.startsWith('id')) return 'id';
      }
    }
    const txt = document.body ? document.body.innerText : '';
    if (/POS \/ Cashier|Watch Service|User Manual|Logged in as|Point of Sale/i.test(txt)) return 'en';
    if (/收银|维修|退出|欢迎|客户/.test(txt)) return 'zh';
    return 'id';
  }

  const L = () => DICT[getLang()] || DICT.id;
  const rp = n => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
  const esc = s => String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const normWa = t => { let d = String(t || '').replace(/\D/g, ''); return d.startsWith('0') ? '62' + d.slice(1) : d; };

  function getSb() {
    if (sbClient) return sbClient;
    if (typeof supabaseClient !== 'undefined' && supabaseClient && typeof supabaseClient.from === 'function') {
      sbClient = supabaseClient;
    } else if (window.supabase && typeof window.supabase.createClient === 'function') {
      sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    }
    return sbClient;
  }

  function terapkanBahasaUI() {
    const t = L();
    const fabLabel = document.getElementById('po-fab-label');
    if (fabLabel) fabLabel.textContent = t.fab;
    const title = document.getElementById('po-modal-title');
    if (title) title.textContent = '🛒 ' + t.title;
    const btnRef = document.getElementById('po-btn-refresh');
    if (btnRef) btnRef.textContent = '🔄 ' + t.refresh;
    const btnClose = document.getElementById('po-btn-tutup');
    if (btnClose) btnClose.textContent = t.close;
    const tabNew = document.querySelector('#po-modal-bg .po-tab[data-tab="menunggu_konfirmasi"]');
    if (tabNew) tabNew.textContent = '🔔 ' + t.tabNew;
    const tabAll = document.querySelector('#po-modal-bg .po-tab[data-tab="semua"]');
    if (tabAll) tabAll.textContent = '📋 ' + t.tabAll;
  }

  function pasangUI() {
    if (document.getElementById('po-style')) return;
    const style = document.createElement('style');
    style.id = 'po-style';
    style.textContent = `
      #po-ticker {
        display: none; position: fixed; top: 0; left: 0; right: 0; height: 34px;
        background: linear-gradient(90deg, #b91c1c, #dc2626, #b91c1c);
        color: #fff; z-index: 99998; overflow: hidden; cursor: pointer;
        box-shadow: 0 2px 10px rgba(185, 28, 28, 0.45); align-items: center;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      #po-ticker.aktif { display: flex; }
      .po-ticker-track {
        display: inline-block; white-space: nowrap; padding-left: 100%;
        font-size: 13px; font-weight: 700; animation: poMarquee 18s linear infinite;
      }
      #po-ticker:hover .po-ticker-track { animation-play-state: paused; }
      @keyframes poMarquee { 0% { transform: translateX(0); } 100% { transform: translateX(-100%); } }

      #po-fab {
        display: none; position: fixed; bottom: 72px; right: 16px; z-index: 99997;
        min-width: 145px; justify-content: center;
        background: #0f172a; color: #fff; border: 2px solid #d97706; border-radius: 999px;
        padding: 10px 16px; font-size: 13.5px; font-weight: 800; cursor: pointer;
        box-shadow: 0 6px 20px rgba(15, 23, 42, 0.35); align-items: center; gap: 8px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      #po-fab.aktif { display: inline-flex; }
      #po-fab:hover { background: #1e293b; }
      #po-badge {
        display: none; background: #ef4444; color: #fff; font-size: 11.5px; font-weight: 800;
        min-width: 22px; height: 22px; padding: 0 6px; border-radius: 999px;
        align-items: center; justify-content: center; animation: poPulse 1.6s infinite;
      }
      #po-badge.ada { display: inline-flex; }
      @keyframes poPulse {
        0%, 100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.7); }
        50% { transform: scale(1.1); box-shadow: 0 0 0 6px rgba(239, 68, 68, 0); }
      }

      #po-modal-bg {
        display: none; position: fixed; inset: 0; background: rgba(15, 23, 42, 0.65);
        z-index: 99999; align-items: center; justify-content: center; padding: 14px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      #po-modal-bg.open { display: flex; }
      .po-modal {
        background: #fff; width: 100%; max-width: 680px; max-height: 88vh;
        border-radius: 14px; overflow: hidden; display: flex; flex-direction: column;
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.3);
      }
      .po-head {
        background: #0f172a; color: #fff; padding: 14px 18px;
        display: flex; justify-content: space-between; align-items: center;
      }
      #po-modal-title {
        margin: 0 !important; padding: 0 !important; border: none !important;
        font-size: 16px !important; font-weight: 800 !important;
        color: #ffffff !important; text-transform: none !important;
      }
      .po-tabs { display: flex; gap: 8px; padding: 10px 16px; background: #f8fafc; border-bottom: 1px solid #e2e8f0; }
      .po-tab {
        padding: 6px 12px; border-radius: 8px; border: 1px solid #cbd5e1;
        background: #fff; color: #0f172a; font-size: 12.5px; font-weight: 700; cursor: pointer;
      }
      .po-tab.active { background: #0f172a; color: #fff; border-color: #0f172a; }
      .po-body { padding: 14px 16px; overflow-y: auto; flex: 1; background: #f8fafc; }
      .po-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; margin-bottom: 12px; }
      .po-card-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; margin-bottom: 8px; }
      .po-ord-id { font-weight: 800; font-size: 14px; color: #0f172a; }
      .po-status { font-size: 11px; font-weight: 800; padding: 3px 8px; border-radius: 999px; text-transform: uppercase; }
      .po-st-menunggu_konfirmasi { background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; }
      .po-st-diproses { background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; }
      .po-st-selesai { background: #f0fdf4; color: #15803d; border: 1px solid #bbf7d0; }
      .po-st-dibatalkan { background: #f1f5f9; color: #64748b; border: 1px solid #cbd5e1; }
      .po-meta { font-size: 12.5px; color: #334155; line-height: 1.5; margin-bottom: 8px; }
      .po-items { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 10px; font-size: 12.5px; margin-bottom: 10px; }
      .po-actions { display: flex; flex-wrap: wrap; gap: 6px; }
      .po-btn {
        border: none; border-radius: 7px; padding: 7px 11px; font-size: 12px; font-weight: 700;
        cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 4px;
      }
      .po-btn-ok { background: #16a34a; color: #fff; }
      .po-btn-blue { background: #2563eb; color: #fff; }
      .po-btn-wa { background: #15803d; color: #fff; }
      .po-btn-red { background: #fee2e2; color: #b91c1c; }
      .po-btn-close { background: rgba(255,255,255,0.16); color: #fff; }
    `;
    document.head.appendChild(style);

    const ticker = document.createElement('div');
    ticker.id = 'po-ticker';
    ticker.innerHTML = `<div id="po-ticker-text" class="po-ticker-track"></div>`;
    ticker.onclick = bukaModal;
    document.body.appendChild(ticker);

    const fab = document.createElement('button');
    fab.id = 'po-fab';
    fab.type = 'button';
    fab.innerHTML = `🛒 <span id="po-fab-label">Pesanan Online</span> <span id="po-badge">0</span>`;
    fab.onclick = bukaModal;
    document.body.appendChild(fab);

    const modalBg = document.createElement('div');
    modalBg.id = 'po-modal-bg';
    modalBg.innerHTML = `
      <div class="po-modal">
        <div class="po-head">
          <div id="po-modal-title">🛒 Pesanan Online Katalog</div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="po-btn po-btn-close" id="po-btn-refresh">🔄 Refresh</button>
            <button type="button" class="po-btn po-btn-close" id="po-btn-tutup">Tutup</button>
          </div>
        </div>
        <div class="po-tabs">
          <button type="button" class="po-tab active" data-tab="menunggu_konfirmasi">🔔 Baru / Menunggu</button>
          <button type="button" class="po-tab" data-tab="semua">📋 Semua Riwayat</button>
        </div>
        <div id="po-body" class="po-body"></div>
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

    terapkanBahasaUI();
  }

  function bukaModal() {
    terapkanBahasaUI();
    document.getElementById('po-modal-bg').classList.add('open');
    muatPesanan(true);
  }

  async function ubahStatus(id, statusBaru) {
    const sb = getSb();
    if (!sb) return;
    if (statusBaru === 'selesai') {
      if (!confirm(L().confirmComplete(id))) return;
      const { error } = await sb.rpc('selesaikan_pesanan_online', { p_order_id: id });
      if (error) return alert(L().errUpdate + error.message);
    } else {
      const { error } = await sb.from('pesanan_online').update({ status: statusBaru }).eq('id', id);
      if (error) return alert(L().errUpdate + error.message);
    }
    await muatPesanan(true);
  }

  function renderModal() {
    terapkanBahasaUI();
    const t = L();
    const locale = getLang() === 'en' ? 'en-US' : (getLang() === 'zh' ? 'zh-CN' : 'id-ID');
    const body = document.getElementById('po-body');
    const list = tabAktif === 'menunggu_konfirmasi'
      ? daftarPesanan.filter(p => p.status === 'menunggu_konfirmasi')
      : daftarPesanan;

    if (!list.length) {
      body.innerHTML = `<div style="text-align:center;padding:36px;color:#64748b;font-size:13.5px;">${esc(t.empty)}</div>`;
      return;
    }

    body.innerHTML = list.map((p, idx) => {
      const waktu = p.waktu ? new Date(p.waktu).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' }) : '-';
      const itemsHtml = (Array.isArray(p.items) ? p.items : []).map(it =>
        `<div>• <b>${esc(it.nama)}</b> × ${it.qty} — ${rp(it.subtotal)}</div>`
      ).join('');
      const stLabel = (t.st && t.st[p.status]) ? t.st[p.status] : (p.status || '').replace('_', ' ');
      const isKurir = p.metode_kirim === 'kurir';
      const subtotal = Number(p.total || 0);
      const ongkirAwal = isKurir ? estimasiOngkir(p.alamat) : 0;
      const pakaiAsuransiAwal = isKurir && subtotal >= 1000000;
      const asuransiAwal = isKurir ? estimasiAsuransi(subtotal) : 0;
      const totalAkhir = subtotal + ongkirAwal + (pakaiAsuransiAwal ? asuransiAwal : 0);

      return `
        <div class="po-card" data-idx="${idx}">
          <div class="po-card-top">
            <div>
              <div class="po-ord-id">${esc(p.id)}</div>
              <div style="font-size:11.5px;color:#64748b;">${esc(waktu)}</div>
            </div>
            <span class="po-status po-st-${esc(p.status)}">${esc(stLabel)}</span>
          </div>
          <div class="po-meta">
            <b>${esc(t.buyer)}:</b> ${esc(p.nama_pembeli)} (${esc(p.telp)})<br>
            <b>${esc(t.shipping)}:</b> ${isKurir ? esc(t.courier) + ' — ' + esc(p.alamat || '-') : esc(t.pickup)}<br>
            <b>${esc(t.payment)}:</b> ${p.metode_bayar === 'transfer' ? esc(t.transfer) : esc(t.payStore)}
            ${p.catatan ? `<br><b>${esc(t.note)}:</b> ${esc(p.catatan)}` : ''}
          </div>
          <div class="po-items">
            ${itemsHtml}
            ${isKurir ? `
              <div style="margin-top:8px;padding-top:8px;border-top:1px dashed #cbd5e1;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                <label style="font-size:12px;font-weight:700;color:#475569;">🚚 ${esc(t.shippingFee)}</label>
                <input type="number" class="po-ongkir-inp" data-idx="${idx}" value="${ongkirAwal}" min="0" step="1000"
                  style="width:120px;padding:4px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:12.5px;font-weight:700;text-align:right;">
              </div>
              <div style="margin-top:6px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                <label style="font-size:12px;font-weight:700;color:#475569;display:inline-flex;align-items:center;gap:6px;cursor:pointer;">
                  <input type="checkbox" class="po-asuransi-chk" data-idx="${idx}" ${pakaiAsuransiAwal ? 'checked' : ''}>
                  🛡️ ${esc(t.insurance)}
                </label>
                <input type="number" class="po-asuransi-inp" data-idx="${idx}" value="${asuransiAwal}" min="0" step="1000"
                  ${pakaiAsuransiAwal ? '' : 'disabled'}
                  style="width:120px;padding:4px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:12.5px;font-weight:700;text-align:right;${pakaiAsuransiAwal ? '' : 'opacity:0.5;'}">
              </div>
            ` : ''}
            <div style="margin-top:6px;padding-top:6px;border-top:1px dashed #cbd5e1;font-weight:800;color:#0f172a;display:flex;justify-content:space-between;">
              <span>${esc(t.total)}${isKurir ? esc(t.plusShipping) : ''}:</span>
              <span class="po-total-akhir" data-idx="${idx}">${rp(totalAkhir)}</span>
            </div>
          </div>
          ${isKurir && (p.status === 'diproses' || p.status === 'selesai') ? `
            <div style="margin:8px 0 10px;padding:10px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:8px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
              <input type="text" class="po-kurir-inp" data-idx="${idx}" value="${esc(p.kurir || '')}" placeholder="${esc(t.courierPh)}"
                style="width:110px;padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;">
              <input type="text" class="po-resi-inp" data-idx="${idx}" value="${esc(p.no_resi || '')}" placeholder="${esc(t.resiPh)}"
                style="flex:1;min-width:140px;padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;font-weight:700;">
              <button type="button" class="po-btn po-btn-blue" data-resi-idx="${idx}">📦 ${esc(t.btnSaveResi)}</button>
            </div>
          ` : ''}
          <div class="po-actions">
            ${p.status === 'menunggu_konfirmasi' ? `<button type="button" class="po-btn po-btn-blue" data-act="diproses" data-id="${esc(p.id)}">⚙️ ${esc(t.btnProcess)}</button>` : ''}
            ${p.status !== 'selesai' && p.status !== 'dibatalkan' ? `<button type="button" class="po-btn po-btn-ok" data-act="selesai" data-id="${esc(p.id)}">✅ ${esc(t.btnDone)}</button>` : ''}
            <button type="button" class="po-btn po-btn-wa" data-wa-idx="${idx}">💬 ${esc(t.btnWa)}</button>
            ${p.status === 'selesai' && p.trx_id ? `<a class="po-btn po-btn-blue" href="/nota/?id=${encodeURIComponent(p.trx_id)}" target="_blank" rel="noopener">🧾 ${esc(t.btnNota)}</a>` : ''}
            ${p.status === 'selesai' && p.trx_id ? `<button type="button" class="po-btn po-btn-ok" data-nota-wa-idx="${idx}">📲 ${esc(t.btnSendNotaWa)}</button>` : ''}
            ${p.status === 'menunggu_konfirmasi' ? `<button type="button" class="po-btn po-btn-red" data-act="dibatalkan" data-id="${esc(p.id)}">❌ ${esc(t.btnCancel)}</button>` : ''}
          </div>
        </div>
      `;
    }).join('');

    function hitungUlang(idx) {
      const p = list[idx];
      const inpOngkir = body.querySelector(`.po-ongkir-inp[data-idx="${idx}"]`);
      const chkAsuransi = body.querySelector(`.po-asuransi-chk[data-idx="${idx}"]`);
      const inpAsuransi = body.querySelector(`.po-asuransi-inp[data-idx="${idx}"]`);
      const ongkir = Math.max(0, Number(inpOngkir ? inpOngkir.value : 0));
      const pakaiAsuransi = !!(chkAsuransi && chkAsuransi.checked);
      if (inpAsuransi) {
        inpAsuransi.disabled = !pakaiAsuransi;
        inpAsuransi.style.opacity = pakaiAsuransi ? '1' : '0.5';
      }
      const asuransi = pakaiAsuransi ? Math.max(0, Number(inpAsuransi ? inpAsuransi.value : 0)) : 0;
      const elTotal = body.querySelector(`.po-total-akhir[data-idx="${idx}"]`);
      if (elTotal) elTotal.textContent = rp(Number(p.total || 0) + ongkir + asuransi);
    }

    body.querySelectorAll('.po-ongkir-inp, .po-asuransi-inp').forEach(inp => {
      inp.oninput = () => hitungUlang(Number(inp.dataset.idx));
    });
    body.querySelectorAll('.po-asuransi-chk').forEach(chk => {
      chk.onchange = () => hitungUlang(Number(chk.dataset.idx));
    });
    
    body.querySelectorAll('button[data-resi-idx]').forEach(btn => {
      btn.onclick = async () => {
        const idx = Number(btn.dataset.resiIdx);
        const p = list[idx];
        const kurir = (body.querySelector(`.po-kurir-inp[data-idx="${idx}"]`)?.value || '').trim();
        const resi = (body.querySelector(`.po-resi-inp[data-idx="${idx}"]`)?.value || '').trim();
        if (!resi) return alert(L().errEmptyResi);

        const sb = getSb();
        if (sb) {
          const { error } = await sb.from('pesanan_online').update({ kurir: kurir || null, no_resi: resi }).eq('id', p.id);
          if (error) return alert(L().errSaveResi + error.message);
        }

        const waNo = normWa(p.telp);
        if (waNo) {
          const pesan = L().waResi(p.nama_pembeli, p.id, kurir, resi);
          window.open(`https://wa.me/${waNo}?text=${encodeURIComponent(pesan)}`, '_blank', 'noopener');
        }
        await muatPesanan(true);
      };
    });

     body.querySelectorAll('button[data-nota-wa-idx]').forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.notaWaIdx);
        const p = list[idx];
        const waNo = normWa(p.telp);
        if (!waNo) return alert(L().errInvalidWa);
        const linkNota = `${window.location.origin}/nota/?id=${encodeURIComponent(p.trx_id)}`;
        const pesan = L().waNota(p.nama_pembeli, p.id, linkNota);
        window.open(`https://wa.me/${waNo}?text=${encodeURIComponent(pesan)}`, '_blank', 'noopener');
      };
    });
    
    body.querySelectorAll('button[data-wa-idx]').forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.waIdx);
        const p = list[idx];
        const waNo = normWa(p.telp);
        if (!waNo) return alert(L().errInvalidWa);

        const isKurir = p.metode_kirim === 'kurir';
        const inpOngkir = body.querySelector(`.po-ongkir-inp[data-idx="${idx}"]`);
        const chkAsuransi = body.querySelector(`.po-asuransi-chk[data-idx="${idx}"]`);
        const inpAsuransi = body.querySelector(`.po-asuransi-inp[data-idx="${idx}"]`);
        const ongkir = isKurir ? Math.max(0, Number(inpOngkir ? inpOngkir.value : 0)) : 0;
        const asuransi = (isKurir && chkAsuransi && chkAsuransi.checked) ? Math.max(0, Number(inpAsuransi ? inpAsuransi.value : 0)) : 0;
        const grandTotal = Number(p.total || 0) + ongkir + asuransi;
        const daftarItem = (Array.isArray(p.items) ? p.items : [])
          .map(it => `• ${it.nama} × ${it.qty} (${rp(it.subtotal)})`).join('\n');

        const pesan = L().waOrder(p, daftarItem, isKurir, ongkir, asuransi, grandTotal, INFO_REKENING, rp);
        window.open(`https://wa.me/${waNo}?text=${encodeURIComponent(pesan)}`, '_blank', 'noopener');
      };
    });

    body.querySelectorAll('button[data-act]').forEach(btn => {
      btn.onclick = () => {
        const act = btn.dataset.act;
        const id = btn.dataset.id;
        if (act === 'dibatalkan' && !confirm(`${t.confirmCancel} ${id}?`)) return;
        ubahStatus(id, act);
      };
    });
  }

  async function muatPesanan(renderSekarang) {
    terapkanBahasaUI();
    const sb = getSb();
    if (!sb) return;
    try {
      const { data: sess } = await sb.auth.getSession();
      const fab = document.getElementById('po-fab');
      const ticker = document.getElementById('po-ticker');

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

      if (error) {
        console.warn('[PesananOnline]', error.message);
        return;
      }
      daftarPesanan = data || [];

      const baru = daftarPesanan.filter(p => p.status === 'menunggu_konfirmasi');
      const badge = document.getElementById('po-badge');
      const tickerText = document.getElementById('po-ticker-text');

      if (baru.length > 0) {
        badge.textContent = baru.length;
        badge.classList.add('ada');
        const ringkas = baru.slice(0, 3).map(p => `${p.id} (${p.nama_pembeli} - ${rp(p.total)})`).join('  •  ');
        tickerText.textContent = L().tickerNew(baru.length, ringkas);
        ticker.classList.add('aktif');
      } else {
        badge.classList.remove('ada');
        ticker.classList.remove('aktif');
      }

      if (renderSekarang || document.getElementById('po-modal-bg').classList.contains('open')) {
        renderModal();
      }
    } catch (e) {
      console.warn('[PesananOnline]', e);
    }
  }

  function mulai() {
    pasangUI();
    setTimeout(() => muatPesanan(false), 3000);
    setInterval(() => muatPesanan(false), 20000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mulai);
  } else {
    mulai();
  }
})();
