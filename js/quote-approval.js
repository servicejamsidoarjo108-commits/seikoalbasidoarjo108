// ============================================================
// PAKET GABUNGAN: CLOUDINARY STABIL (KOMPRESI + RETRY) + AUTO-QUOTE APPROVAL
// ============================================================
(function initCloudinaryStabilDanAutoQuote() {
  if (window._cloudAutoQuoteInit) return;
  window._cloudAutoQuoteInit = true;

  const CLOUD_NAME = 'sz9gm896';
  const UPLOAD_PRESET = 'horopos_produk';

  function getLangAktif() {
    const raw = (localStorage.getItem('ta_lang') || 'id').toLowerCase();
    if (raw.startsWith('zh')) return 'zh';
    if (raw.startsWith('en')) return 'en';
    return 'id';
  }

  const T_AQ = {
    id: {
      chkLabel: '⚡ Otomatis buat & kirim link Quote Approval ke WA setelah simpan servis',
      uploading: (n, t) => `Mengunggah foto ke Cloudinary... (percobaan ${n}/${t})`,
      fotoSiap: 'Foto terkompresi & siap disimpan',
      autoQuoteOk: n => `✅ ${n} Quote Approval otomatis dibuat!`,
      waSent: '📩 Link Quote otomatis terkirim ke WA pelanggan',
      waFallback: 'Quote dibuat. Membuka WhatsApp untuk kirim link...',
      waMsg: 'Halo Bapak/Ibu {nama},\n\nBerikut rincian estimasi biaya servis untuk arloji *{produk}* (No. {id}):\nTotal Estimasi: *{total}*\n\nSilakan cek foto kondisi & klik *Setujui* atau *Tolak* di link resmi berikut:\n{link}\n\nTerima kasih.'
    },
    en: {
      chkLabel: '⚡ Auto-generate & send Quote Approval link via WA after saving service',
      uploading: (n, t) => `Uploading photo to Cloudinary... (attempt ${n}/${t})`,
      fotoSiap: 'Photo compressed & ready to save',
      autoQuoteOk: n => `✅ ${n} Quote Approval(s) auto-created!`,
      waSent: '📩 Quote link automatically sent to customer WA',
      waFallback: 'Quote created. Opening WhatsApp to send link...',
      waMsg: 'Hello {nama},\n\nHere is the service estimate for your *{produk}* (ID: {id}):\nEstimated Total: *{total}*\n\nPlease review the condition photos and tap *Approve* or *Decline* here:\n{link}\n\nThank you.'
    },
    zh: {
      chkLabel: '⚡ 保存维修单后自动生成报价确认链接并发送至 WhatsApp',
      uploading: (n, t) => `正在上传照片到 Cloudinary...（第 ${n}/${t} 次）`,
      fotoSiap: '照片已压缩并准备保存',
      autoQuoteOk: n => `✅ 已自动生成 ${n} 份报价确认单！`,
      waSent: '📩 报价链接已自动发送至客户 WhatsApp',
      waFallback: '报价已生成，正在打开 WhatsApp 发送链接...',
      waMsg: '您好 {nama}，\n\n您的手表 *{produk}*（单号：{id}）维修报价如下：\n报价总额：*{total}*\n\n请点击下方链接查看收件照片并选择 *同意* 或 *拒绝*：\n{link}\n\n感谢您的信任。'
    }
  };
  const taq = k => (T_AQ[getLangAktif()] || T_AQ.id)[k];

  // ----------------------------------------------------------
  // 1. HELPER KOMPRESI & UPLOAD CLOUDINARY DENGAN AUTO-RETRY
  // ----------------------------------------------------------
  function kompresFotoAman(file, maxDim = 1000, quality = 0.8) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) { height = Math.round((height * maxDim) / width); width = maxDim; }
          else { width = Math.round((width * maxDim) / height); height = maxDim; }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          blob => (blob ? resolve(blob) : reject(new Error('Canvas blob gagal'))),
          'image/jpeg',
          quality
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Format tidak didukung canvas'));
      };
      img.src = url;
    });
  }

  async function uploadCloudinaryStabil(file, { prefix = 'img', maxDim = 1000, quality = 0.8, maxRetry = 2, onProgress } = {}) {
    let payload = file;
    let fileName = file.name || `${prefix}_${Date.now()}.jpg`;

    // Kompresi di browser; jika format HEIC gagal di canvas, fallback file asli (maks 9.5MB)
    try {
      payload = await kompresFotoAman(file, maxDim, quality);
      fileName = `${prefix}_${Date.now()}.jpg`;
    } catch (_) {
      if (file.size > 9.5 * 1024 * 1024) {
        throw new Error('Ukuran foto terlalu besar (>9,5 MB). Perkecil resolusi kamera.');
      }
    }

    let lastErr = null;
    const totalTry = maxRetry + 1;
    for (let attempt = 1; attempt <= totalTry; attempt++) {
      try {
        if (typeof onProgress === 'function') onProgress(attempt, totalTry);
        const fd = new FormData();
        fd.append('file', payload, fileName);
        fd.append('upload_preset', UPLOAD_PRESET);

        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 20000);
        try {
          const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, {
            method: 'POST',
            body: fd,
            signal: ctrl.signal
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error?.message || `HTTP ${res.status}`);
          return data.secure_url;
        } finally {
          clearTimeout(timer);
        }
      } catch (err) {
        lastErr = err.name === 'AbortError' ? new Error('Koneksi timeout (>20 detik)') : err;
        if (attempt < totalTry) {
          await new Promise(r => setTimeout(r, 1500));
        }
      }
    }
    throw lastErr || new Error('Upload Cloudinary gagal');
  }

  // Override uploadFotoKondisiSlot (3 Foto Kondisi Servis) pakai jalur stabil + retry
  window.uploadFotoKondisiSlot = async function (idx, file) {
    if (!file) return;
    const slotEl = document.getElementById(`slotFotoKondisi_${idx}`);
    try {
      const secureUrl = await uploadCloudinaryStabil(file, {
        prefix: `servis_${idx}`,
        maxDim: 1000,
        quality: 0.8,
        maxRetry: 2,
        onProgress: (a, tot) => {
          if (slotEl) slotEl.innerHTML = `<span style="font-size:11px;color:#64748b;">Upload ${a}/${tot}...</span>`;
        }
      });
      if (Array.isArray(window.tempFotoKondisiServis)) {
        window.tempFotoKondisiServis[idx] = secureUrl.replace('/upload/', '/upload/q_auto,f_auto/');
      }
      if (typeof renderSlotFotoKondisi === 'function') renderSlotFotoKondisi();
      if (typeof flash === 'function') flash(`Foto kondisi ${idx + 1} tersimpan`);
    } catch (err) {
      if (typeof renderSlotFotoKondisi === 'function') renderSlotFotoKondisi();
      if (typeof flash === 'function') flash('Gagal upload foto: ' + err.message, 'err');
    }
  };

  // Perbaiki listener #pFoto (Foto Produk Katalog) agar ikut terkompresi + pratinjau muncul
function pasangUploadProdukStabil() {
  const oldEl = document.getElementById('pFoto');
  if (!oldEl) return;
  const freshEl = oldEl.cloneNode(true);
  oldEl.parentNode.replaceChild(freshEl, oldEl);

  let prevEl = document.getElementById('previewFotoProdukBaru');
  if (!prevEl) {
    prevEl = document.createElement('img');
    prevEl.id = 'previewFotoProdukBaru';
    prevEl.style.cssText = 'display:none;width:84px;height:84px;object-fit:cover;border-radius:8px;border:1px solid #cbd5e1;margin-top:8px;';
    freshEl.parentNode.appendChild(prevEl);
  }

  freshEl.addEventListener('change', async e => {
    const f = e.target.files?.[0];
    if (!f) {
      tempFotoBase64 = '';
      window.tempFotoBase64 = '';
      prevEl.style.display = 'none';
      prevEl.removeAttribute('src');
      return;
    }
    try {
      if (typeof flash === 'function') flash(taq('uploading')(1, 1));
      const fileSiap = typeof kompresGambarServis === 'function'
        ? await kompresGambarServis(f, 1000, 0.8)
        : f;

      const fd = new FormData();
      fd.append('file', fileSiap, `produk_${Date.now()}.jpg`);
      fd.append('upload_preset', 'horopos_produk');

      const res = await fetch('https://api.cloudinary.com/v1_1/sz9gm896/image/upload', {
        method: 'POST',
        body: fd
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Upload gagal');

      const urlOpt = data.secure_url.replace('/upload/', '/upload/w_600,c_limit,q_auto,f_auto/');
      tempFotoBase64 = urlOpt;
      window.tempFotoBase64 = urlOpt;
      prevEl.src = urlOpt;
      prevEl.style.display = 'block';

      if (typeof flash === 'function') flash(taq('fotoSiap'));
    } catch (err) {
      tempFotoBase64 = '';
      window.tempFotoBase64 = '';
      prevEl.style.display = 'none';
      if (typeof flash === 'function') flash(taq('errUploadProd') + err.message, 'err');
    }
  });
    // Otomatis hilangkan pratinjau foto setelah Save / Cancel (tanpa perlu refresh)
  const card = freshEl.closest('.card') || freshEl.parentElement?.parentElement;
  if (card) {
    card.querySelectorAll('button').forEach(btn => {
      if (/^(batal|cancel|取消)$/i.test((btn.textContent || '').trim()) && !btn.dataset.resetPrevBound) {
        btn.dataset.resetPrevBound = '1';
        btn.addEventListener('click', () => {
          tempFotoBase64 = '';
          window.tempFotoBase64 = '';
          prevEl.style.display = 'none';
          prevEl.removeAttribute('src');
        });
      }
    });
  }

  if (!window._watchPreviewFotoProduk) {
    window._watchPreviewFotoProduk = setInterval(() => {
      const p = document.getElementById('previewFotoProdukBaru');
      if (!p) return;
      const curFoto = (typeof tempFotoBase64 !== 'undefined' ? tempFotoBase64 : '') || '';
      if (!curFoto && p.style.display !== 'none') {
        p.style.display = 'none';
        p.removeAttribute('src');
        window.tempFotoBase64 = '';
      }
    }, 400);
  }
}


  // ----------------------------------------------------------
  // 2. AUTO-QUOTE APPROVAL + KIRIM WA OTOMATIS (FONNTE / WA.ME)
  // ----------------------------------------------------------
  function pasangCheckboxAutoQuote() {
    const boxFoto = document.getElementById('boxFotoKondisiServis') || document.getElementById('sKondisiLain')?.parentElement;
    if (!boxFoto) return;
    let wrap = document.getElementById('wrapChkAutoQuote');
    if (!wrap) {
      wrap = document.createElement('label');
      wrap.id = 'wrapChkAutoQuote';
      wrap.style.cssText = 'display:flex;align-items:center;gap:8px;margin-top:10px;padding:8px 10px;background:#fffbeb;border:1px solid #fcd34d;border-radius:8px;cursor:pointer;font-size:12.5px;font-weight:600;color:#92400e;';
      wrap.innerHTML = `<input type="checkbox" id="chkAutoQuoteServis" style="width:16px;height:16px;accent-color:#d97706;"> <span id="lblChkAutoQuote"></span>`;
      boxFoto.insertAdjacentElement('afterend', wrap);
    }
    const lbl = document.getElementById('lblChkAutoQuote');
    if (lbl) lbl.textContent = taq('chkLabel');
  }

  async function kirimWaQuoteOtomatis(noHp, pesan) {
    const cleanHp = String(noHp || '').replace(/\D/g, '').replace(/^0/, '62');
    if (!cleanHp || cleanHp.length < 9) return false;

    const apiAktif = localStorage.getItem('ta_wa_api_aktif') === '1';
    const apiUrl = localStorage.getItem('ta_wa_api_url') || 'https://api.fonnte.com/send';
    const apiToken = localStorage.getItem('ta_wa_api_token') || '';

    if (apiAktif && apiToken) {
      try {
        const fd = new FormData();
        fd.append('target', cleanHp);
        fd.append('message', pesan);
        const res = await fetch(apiUrl, {
          method: 'POST',
          headers: { Authorization: apiToken },
          body: fd
        });
        if (res.ok) return 'api';
      } catch (_) {}
    }

    window.open(`https://wa.me/${cleanHp}?text=${encodeURIComponent(pesan)}`, '_blank', 'noopener');
    return 'manual';
  }

  function bangunRincianDariItem(it) {
    const list = [];
    if (Number(it.jasa || 0) > 0) {
      list.push({ nama: it.keluhan ? `Jasa Servis (${it.keluhan})` : 'Jasa Servis', qty: 1, harga: Number(it.jasa) });
    }
    (it.parts || []).forEach(p => list.push({ nama: p.nama, qty: Number(p.qty || 1), harga: Number(p.harga || 0) }));
    (it.baterai || []).forEach(b => list.push({ nama: `Baterai ${b.nama}`, qty: Number(b.qty || 1), harga: Number(b.harga || 0) }));
    if (!list.length) {
      list.push({ nama: it.keluhan || 'Estimasi Servis', qty: 1, harga: Number(it.biayaPelanggan || 0) });
    }
    return list;
  }

  // Hook ke simpanFotoKondisiPascaRpc: simpan foto dulu -> lalu buat & kirim Auto-Quote
  function hookSimpanPascaRpc() {
    if (typeof window.simpanFotoKondisiPascaRpc !== 'function' || window._pascaRpcAutoQuoteHooked) return;
    window._pascaRpcAutoQuoteHooked = true;
    const _origSimpanFoto = window.simpanFotoKondisiPascaRpc;

    window.simpanFotoKondisiPascaRpc = async function (rpcData, cartItems) {
      // 1. Simpan 3 foto kondisi ke Supabase dulu agar langsung tampil di quote.html
      await _origSimpanFoto.apply(this, arguments);

      // 2. Cek apakah Auto-Quote dicentang
      const chk = document.getElementById('chkAutoQuoteServis');
      if (!chk || !chk.checked || !Array.isArray(cartItems) || !cartItems.length) return;

      let ids = [];
      if (Array.isArray(rpcData)) {
        ids = rpcData.map(x => (typeof x === 'object' ? x.id : x)).filter(Boolean);
      } else if (rpcData && typeof rpcData === 'object') {
        const arr = rpcData.ids || rpcData.servis_ids || rpcData.items || [];
        ids = Array.isArray(arr) ? arr.map(x => (typeof x === 'object' ? x.id : x)).filter(Boolean) : (rpcData.id ? [rpcData.id] : []);
      }

      let dibuat = 0;
      let waApiOk = false;
      const lang = getLangAktif();

      for (let i = 0; i < cartItems.length; i++) {
        const srvId = ids[i];
        const it = cartItems[i];
        if (!srvId || !it) continue;

        const rincian = bangunRincianDariItem(it);
        const totalEst = rincian.reduce((s, r) => s + (r.qty * r.harga), 0);
        if (totalEst <= 0) continue; // Lewati auto-quote jika biaya masih Rp 0

        try {
          const { data: qRes, error: qErr } = await supabaseClient.rpc('buat_quote_servis', {
            p_servis_id: srvId,
            p_rincian: rincian,
            p_catatan: it.catatan || null,
            p_berlaku_hari: 7
          });
          if (qErr || !qRes?.token) continue;
          dibuat++;

          if (it.telp) {
            const link = `${location.origin}/quote.html?t=${encodeURIComponent(qRes.token)}&lang=${lang}`;
            const msg = taq('waMsg')
              .replace('{nama}', it.customer || 'Pelanggan')
              .replace('{produk}', it.produk || '-')
              .replace('{id}', srvId)
              .replace('{total}', 'Rp ' + Number(qRes.total || totalEst).toLocaleString('id-ID'))
              .replace('{link}', link);
            const via = await kirimWaQuoteOtomatis(it.telp, msg);
            if (via === 'api') waApiOk = true;
          }
        } catch (e) {
          console.error('Auto-quote gagal untuk', srvId, e);
        }
      }

      if (dibuat > 0 && typeof flash === 'function') {
        flash(waApiOk ? `${taq('autoQuoteOk')(dibuat)} ${taq('waSent')}` : taq('autoQuoteOk')(dibuat));
      }
      if (typeof window.refreshQuotePanel === 'function') {
        setTimeout(() => window.refreshQuotePanel(true), 500);
      }
    };
  }

  // Jalankan pemasangan bertahap & sinkron bahasa
  function initSemua() {
    pasangUploadProdukStabil();
    pasangCheckboxAutoQuote();
    hookSimpanPascaRpc();
  }

  setTimeout(initSemua, 800);
  setTimeout(initSemua, 2000);
  document.addEventListener('click', e => {
    if (e.target && e.target.closest('[id^="btnLang_"]')) {
      setTimeout(pasangCheckboxAutoQuote, 100);
    }
  });
})();

  const T_AQ = {
    id: {
      chkLabel: '⚡ Otomatis buat & kirim link Quote Approval ke WA setelah simpan servis',
      uploading: (n, t) => `Mengunggah foto ke Cloudinary... (percobaan ${n}/${t})`,
      slotUp: (n, t) => `Upload ${n}/${t}...`,
      fotoSiap: 'Foto terkompresi & siap disimpan',
      fotoServisOk: n => `Foto kondisi ${n} tersimpan`,
      errUpload: 'Gagal upload foto: ',
      errUploadProd: 'Gagal upload foto produk: ',
      errSize: 'Ukuran foto terlalu besar (>9,5 MB). Perkecil resolusi kamera.',
      errTimeout: 'Koneksi timeout (>20 detik)',
      autoQuoteOk: n => `✅ ${n} Quote Approval otomatis dibuat!`,
      waSent: '📩 Link Quote otomatis terkirim ke WA pelanggan',
      waMsg: 'Halo Bapak/Ibu {nama},\n\nBerikut rincian estimasi biaya servis untuk arloji *{produk}* (No. {id}):\nTotal Estimasi: *{total}*\n\nSilakan cek foto kondisi & klik *Setujui* atau *Tolak* di link resmi berikut:\n{link}\n\nTerima kasih.',
    },
    en: {
      chkLabel: '⚡ Auto-generate & send Quote Approval link via WA after saving service',
      uploading: (n, t) => `Uploading photo to Cloudinary... (attempt ${n}/${t})`,
      slotUp: (n, t) => `Uploading ${n}/${t}...`,
      fotoSiap: 'Photo compressed & ready to save',
      fotoServisOk: n => `Condition photo ${n} saved`,
      errUpload: 'Failed to upload photo: ',
      errUploadProd: 'Failed to upload product photo: ',
      errSize: 'Photo too large (>9.5 MB). Please lower camera resolution.',
      errTimeout: 'Connection timed out (>20s)',
      autoQuoteOk: n => `✅ ${n} Quote Approval(s) auto-created!`,
      waSent: '📩 Quote link automatically sent to customer WA',
      waMsg: 'Hello {nama},\n\nHere is the service estimate for your *{produk}* (ID: {id}):\nEstimated Total: *{total}*\n\nPlease review the condition photos and tap *Approve* or *Decline* here:\n{link}\n\nThank you.',
    },
    zh: {
      chkLabel: '⚡ 保存维修单后自动生成报价确认链接并发送至 WhatsApp',
      uploading: (n, t) => `正在上传照片到 Cloudinary...（第 ${n}/${t} 次）`,
      slotUp: (n, t) => `上传中 ${n}/${t}...`,
      fotoSiap: '照片已压缩并准备保存',
      fotoServisOk: n => `外观照片 ${n} 已保存`,
      errUpload: '照片上传失败：',
      errUploadProd: '商品照片上传失败：',
      errSize: '照片过大（>9.5 MB），请降低相机分辨率。',
      errTimeout: '连接超时（>20秒）',
      autoQuoteOk: n => `✅ 已自动生成 ${n} 份报价确认单！`,
      waSent: '📩 报价链接已自动发送至客户 WhatsApp',
      waMsg: '您好 {nama}，\n\n您的手表 *{produk}*（单号：{id}）维修报价如下：\n报价总额：*{total}*\n\n请点击下方链接查看收件照片并选择 *同意* 或 *拒绝*：\n{link}\n\n感谢您的信任。',
    }
  };
// ============================================================
// PENGAMAN NEXT STATUS: CEK QUOTE APPROVAL (ID / EN / ZH)
// ============================================================
(function pasangPengamanNextStatus() {
  const _origUbahStatus = window.ubahStatusServis;
  if (typeof _origUbahStatus !== 'function') return;

  window.ubahStatusServis = async function (...args) {
    const id = args[0];
    const s = (typeof db !== 'undefined' && Array.isArray(db.servis))
      ? db.servis.find(x => x.id === id)
      : null;

    // Blokir keras jika quote DITOLAK (tidak bisa lanjut status di tahap mana pun)
if (s && s.quote_status === 'ditolak') {
  const lang = (localStorage.getItem('ta_lang') || 'id').toLowerCase();
  const l = lang.startsWith('zh') ? 'zh' : (lang.startsWith('en') ? 'en' : 'id');
  const blokirMsg = {
    id: `❌ TIDAK BISA LANJUT: Pelanggan (${s.customer}) telah MENOLAK estimasi untuk ${s.produk}.\n\nBuat estimasi baru jika ada negosiasi ulang, atau siapkan unit untuk diambil.`,
    en: `❌ CANNOT PROCEED: Customer (${s.customer}) has DECLINED the quote for ${s.produk}.\n\nCreate a new quote if renegotiated, or prepare the watch for pickup.`,
    zh: `❌ 无法继续：客户 (${s.customer}) 已拒绝 ${s.produk} 的维修报价。\n\n如需重新协商请修改报价，否则请准备退还手表。`
  };
  alert(blokirMsg[l] || blokirMsg.id);
  return;
}

// Peringatan jika quote masih MENUNGGU saat mau masuk 'proses'
if (s && s.status === 'antri' && s.quote_status === 'menunggu') {
  const lang = (localStorage.getItem('ta_lang') || 'id').toLowerCase();
  const l = lang.startsWith('zh') ? 'zh' : (lang.startsWith('en') ? 'en' : 'id');
  const pesan = {
    id: `⚠️ Pelanggan (${s.customer}) BELUM menyetujui estimasi (Quote Approval) untuk ${s.produk}.\n\nTetap lanjutkan ke status "Diproses"?`,
    en: `⚠️ Customer (${s.customer}) has NOT approved the service quote for ${s.produk} yet.\n\nProceed to "In Progress" anyway?`,
    zh: `⚠️ 客户 (${s.customer}) 尚未确认 ${s.produk} 的维修报价！\n\n确定仍要将其状态更改为“维修中”吗？`
  };
  if (!confirm(pesan[l] || pesan.id)) return;
}

    return _origUbahStatus.apply(this, args);
  };
})();
window._horoposQuoteApprovalLoaded = true;

// =========================================================
// NOTIFIKASI QUOTE APPROVAL (REALTIME + AUTO-CEK SAAT BALIK TAB)
// =========================================================
(function initQuoteApprovalRealtime() {
  if (window._quoteRealtimeInit) return;
  window._quoteRealtimeInit = true;

  const LS_KEY = 'horopos_quote_seen_v1';
  const getSeen = () => {
    try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}'); } catch (_) { return {}; }
  };
  const setSeen = (obj) => {
    try { localStorage.setItem(LS_KEY, JSON.stringify(obj)); } catch (_) {}
  };

  function tampilkanPopupQuote(data) {
    const st = String(data.quote_status || '').toLowerCase();
    const isApproved = st === 'disetujui' || st === 'approved';
    const warnaBg = isApproved ? '#16a34a' : '#dc2626';
    const judul = isApproved ? '✅ Quote Disetujui' : '❌ Quote Ditolak';

    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isApproved ? 880 : 440, ctx.currentTime);
      osc.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.18);
    } catch (_) {}

    let container = document.getElementById('horoposQuoteToastWrap');
    if (!container) {
      container = document.createElement('div');
      container.id = 'horoposQuoteToastWrap';
      container.style.cssText = 'position:fixed;top:16px;right:16px;z-index:99999;display:flex;flex-direction:column;gap:10px;max-width:340px;';
      document.body.appendChild(container);
    }

    const catatan = data.quote_respon_catatan
      ? `<div style="font-size:12px;color:#475569;margin-top:4px;font-style:italic;">"${data.quote_respon_catatan}"</div>`
      : '';

    const toast = document.createElement('div');
    toast.style.cssText = `background:#fff;border-left:5px solid ${warnaBg};box-shadow:0 10px 25px rgba(0,0,0,0.18);border-radius:8px;padding:12px 14px;font-size:13px;color:#1e293b;`;
    toast.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
        <strong style="color:${warnaBg};font-size:13.5px;">${judul}</strong>
        <button type="button" onclick="this.closest('div').parentElement.remove()" style="border:none;background:none;font-size:16px;cursor:pointer;color:#64748b;line-height:1;">×</button>
      </div>
      <div><b>${data.customer || 'Pelanggan'}</b> — ${data.produk || '-'}</div>
      <div style="font-size:12px;color:#64748b;margin-top:2px;">ID: ${data.id || '-'}</div>
      ${catatan}
    `;
    container.appendChild(toast);
  }

  async function cekPerubahanQuote() {
    if (typeof supabaseClient === 'undefined' || !supabaseClient) return;
    const { data, error } = await supabaseClient
      .from('servis')
      .select('id, customer, produk, quote_status, quote_respon_catatan, quote_responded_at')
      .in('quote_status', ['disetujui', 'ditolak'])
      .order('quote_responded_at', { ascending: false })
      .limit(10);

    if (error || !Array.isArray(data)) return;

    const seen = getSeen();
    let adaBaru = false;
    const sekarang = Date.now();

    data.forEach((row) => {
      const kunci = `${row.quote_status}_${row.quote_responded_at || ''}`;
      if (seen[row.id] !== kunci) {
        seen[row.id] = kunci;
        // Tampilkan popup hanya jika keputusan terjadi dalam 30 menit terakhir
        const waktuRespon = new Date(row.quote_responded_at || 0).getTime();
        if (!waktuRespon || (sekarang - waktuRespon) < 30 * 60 * 1000) {
          tampilkanPopupQuote(row);
          adaBaru = true;
        }
      }
    });

    setSeen(seen);
        if (adaBaru) {
      if (typeof window.refreshQuotePanel === 'function') window.refreshQuotePanel(true);
      if (typeof window.tarikSemuaData === 'function') window.tarikSemuaData();
    }
  }

  // Jalankan saat balik ke tab HoroPOS + cek berkala tiap 15 detik
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') cekPerubahanQuote();
  });
  setTimeout(cekPerubahanQuote, 2500);
  setInterval(() => {
    if (document.visibilityState === 'visible') cekPerubahanQuote();
  }, 15000);
})();

// =========================================================
// TOMBOL "✅ ACC DI TOKO" LANGSUNG DI KARTU TIKET SERVIS
// =========================================================
(function initTombolAccDiToko() {
  if (window._accDiTokoInit) return;
  window._accDiTokoInit = true;

  const TXT = {
    id: {
      btn: '✅ ACC di Toko',
      confirm: 'Setujui estimasi ini secara langsung di toko?\n\nStatus servis akan masuk "Diproses" dan WA link lacak otomatis dikirim ke pelanggan.',
      ok: 'Estimasi di-ACC di toko! Servis diproses & WA lacak dikirim.'
    },
    en: {
      btn: '✅ Approve In-Store',
      confirm: 'Approve this quote directly in-store?\n\nService will move to "In Progress" and tracking WA will be sent to the customer.',
      ok: 'Quote approved in-store! Service in progress & tracking WA sent.'
    },
    zh: {
      btn: '✅ 到店确认',
      confirm: '确认客户已在店内同意此报价？\n\n工单将进入“维修中”，并自动向客户发送进度查询 WhatsApp。',
      ok: '已到店确认！工单进入维修中，已发送进度通知。'
    }
  };

  function getLang() {
    const raw = (localStorage.getItem('ta_lang') || 'id').toLowerCase();
    return raw.startsWith('zh') ? 'zh' : (raw.startsWith('en') ? 'en' : 'id');
  }

  window.accQuoteDiToko = async function (servisId) {
    const lang = getLang();
    const t = TXT[lang] || TXT.id;
    if (!confirm(t.confirm)) return;

    try {
      const { data, error } = await supabaseClient.rpc('acc_quote_di_toko', {
        p_servis_id: servisId,
        p_catatan: null
      });
      if (error) throw error;

      if (data && data.token) {
        supabaseClient.functions
          .invoke('wa-quote-approved', { body: { token: data.token, lang } })
          .catch(() => {});
      }

      if (typeof flash === 'function') flash(t.ok);
      if (typeof window.tarikSemuaData === 'function') await window.tarikSemuaData();
      setTimeout(pasangTombolDiKartu, 300);
    } catch (e) {
      const msg = 'Gagal ACC di toko: ' + (e.message || e);
      if (typeof flash === 'function') flash(msg, 'err');
      else alert(msg);
    }
  };

  function pasangTombolDiKartu() {
    if (typeof db === 'undefined' || !Array.isArray(db.servis)) return;
    const t = TXT[getLang()] || TXT.id;

    document.querySelectorAll('button[onclick*="ubahStatusServis("]').forEach((btnNext) => {
      const m = (btnNext.getAttribute('onclick') || '').match(/ubahStatusServis\(['"]([^'"]+)['"]\)/);
      if (!m) return;
      const srvId = m[1];
      const s = db.servis.find((x) => x.id === srvId);
      const wrap = btnNext.parentElement;
      if (!wrap) return;

      const existing = wrap.querySelector('.btn-acc-toko');
      const perluTombol = s && s.status !== 'diambil' && (s.quote_status === 'ditolak' || s.quote_status === 'menunggu');

      if (perluTombol) {
        if (existing) {
          existing.textContent = t.btn;
        } else {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'btn-acc-toko';
          btn.textContent = t.btn;
          btn.style.cssText = 'padding:6px 12px;font-size:12.5px;font-weight:700;background:#15803d;color:#fff;border:none;border-radius:6px;cursor:pointer;';
          btn.onclick = () => window.accQuoteDiToko(srvId);
          btnNext.insertAdjacentElement('afterend', btn);
        }
      } else if (existing) {
        existing.remove();
      }
    });
  }

  let debounceTimer = null;
  const observer = new MutationObserver(() => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(pasangTombolDiKartu, 150);
  });
  observer.observe(document.body, { childList: true, subtree: true });

  setTimeout(pasangTombolDiKartu, 1500);
})();










