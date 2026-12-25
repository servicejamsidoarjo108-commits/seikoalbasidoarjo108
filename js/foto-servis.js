// === HOROPOS MODUL: 3 FOTO KONDISI SERVIS (KOMPRESI ~150KB + CLOUDINARY) ===
var tempFotoKondisiServis = window.tempFotoKondisiServis || ['', '', ''];
window.tempFotoKondisiServis = tempFotoKondisiServis;

(function () {
  if (window._horoposFotoServisLoaded) return;
  window._horoposFotoServisLoaded = true;

  const TEKS_FOTO_KONDISI = {
    id: {
      judul: 'Foto Kondisi Unit (Opsional, Maks. 3 Foto)',
      slot: ['Foto 1 (Depan)', 'Foto 2 (Belakang)', 'Foto 3 (Detail)'],
      uploading: 'Mengunggah...',
      saved: n => `Foto kondisi ${n} tersimpan`,
      failed: 'Gagal upload foto: '
    },
    en: {
      judul: 'Unit Condition Photos (Optional, Max. 3 Photos)',
      slot: ['Photo 1 (Front)', 'Photo 2 (Back)', 'Photo 3 (Detail)'],
      uploading: 'Uploading...',
      saved: n => `Condition photo ${n} saved`,
      failed: 'Failed to upload photo: '
    },
    zh: {
      judul: '手表外观照片（可选，最多3张）',
      slot: ['照片 1（正面）', '照片 2（背面）', '照片 3（细节）'],
      uploading: '上传中...',
      saved: n => `外观照片 ${n} 已保存`,
      failed: '照片上传失败：'
    }
  };

  let lastKameraLang = '';

  window.getKameraLang = function () {
    const ls = (localStorage.getItem('ta_lang') || document.documentElement.lang || 'id').toLowerCase();
    if (ls.startsWith('zh')) return 'zh';
    if (ls.startsWith('en')) return 'en';
    return 'id';
  };

  window.kompresGambarServis = function (file, maxDim = 1000, quality = 0.8) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          blob => (blob ? resolve(blob) : reject(new Error('Gagal kompres foto'))),
          'image/jpeg',
          quality
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('File gambar tidak valid'));
      };
      img.src = url;
    });
  };

  // Hanya pasang upload default jika belum di-override oleh modul Cloudinary Stabil (retry)
  if (typeof window.uploadFotoKondisiSlot !== 'function') {
    window.uploadFotoKondisiSlot = async function (idx, file) {
      if (!file) return;
      const t = TEKS_FOTO_KONDISI[window.getKameraLang()] || TEKS_FOTO_KONDISI.id;
      const slotEl = document.getElementById(`slotFotoKondisi_${idx}`);
      if (slotEl) slotEl.innerHTML = `<span style="font-size:11px;color:#64748b;">${t.uploading}</span>`;
      try {
        const blob = await window.kompresGambarServis(file, 1000, 0.8);
        const fd = new FormData();
        fd.append('file', blob, `servis_${Date.now()}_${idx}.jpg`);
        fd.append('upload_preset', 'horopos_produk');
        const res = await fetch('https://api.cloudinary.com/v1_1/sz9gm896/image/upload', {
          method: 'POST',
          body: fd
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error?.message || 'Upload gagal');
        tempFotoKondisiServis[idx] = data.secure_url.replace('/upload/', '/upload/q_auto,f_auto/');
        window.renderSlotFotoKondisi();
        if (typeof flash === 'function') flash(t.saved(idx + 1));
      } catch (err) {
        window.renderSlotFotoKondisi();
        if (typeof flash === 'function') flash(t.failed + err.message, 'err');
      }
    };
  }

  window.hapusFotoKondisiSlot = function (idx, ev) {
    if (ev) ev.stopPropagation();
    tempFotoKondisiServis[idx] = '';
    window.renderSlotFotoKondisi();
  };

  window.resetFotoKondisiServis = function () {
    tempFotoKondisiServis.length = 0;
    tempFotoKondisiServis.push('', '', '');
    window.renderSlotFotoKondisi();
  };

  window.renderSlotFotoKondisi = function () {
    const wrap = document.getElementById('wrapFotoKondisiServis');
    if (!wrap) return;
    const t = TEKS_FOTO_KONDISI[window.getKameraLang()] || TEKS_FOTO_KONDISI.id;
    const lbl = document.getElementById('labelFotoKondisiServis');
    if (lbl) lbl.textContent = t.judul;

    const safeEsc = (v) => (typeof esc === 'function' ? esc(v) : String(v ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));
    wrap.innerHTML = [0, 1, 2].map(i => {
      const url = tempFotoKondisiServis[i];
      if (url && /^(https?:\/\/|data:image\/)/i.test(String(url))) {
        return `
          <div id="slotFotoKondisi_${i}" style="position:relative;height:78px;border:1px solid #cbd5e1;border-radius:10px;overflow:hidden;background:#f8fafc;">
            <img src="${safeEsc(url)}" style="width:100%;height:100%;object-fit:cover;cursor:pointer;" onclick="window.open(this.src,'_blank')">
            <button type="button" onclick="hapusFotoKondisiSlot(${i}, event)" style="position:absolute;top:4px;right:4px;width:22px;height:22px;border:none;border-radius:50%;background:rgba(220,38,38,.9);color:#fff;font-weight:bold;cursor:pointer;line-height:1;">×</button>
          </div>`;
      }
      return `
        <label id="slotFotoKondisi_${i}" style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:78px;border:1.5px dashed #cbd5e1;border-radius:10px;background:#f8fafc;cursor:pointer;text-align:center;padding:6px;color:#475569;font-size:12px;">
          <span style="font-size:18px;line-height:1;margin-bottom:3px;">📷</span>
          <span>${t.slot[i]}</span>
          <input type="file" accept="image/*" capture="environment" style="display:none;" onchange="uploadFotoKondisiSlot(${i}, this.files[0]); this.value='';">
        </label>`;
    }).join('');
  };

  window.initUIFotoKondisiServis = function () {
    const inputLain = document.getElementById('sKondisiLain');
    if (!inputLain || document.getElementById('boxFotoKondisiServis')) return;
    const parent = inputLain.parentElement;
    inputLain.style.display = 'none';
    const oldLabel = parent.querySelector('label');
    if (oldLabel) oldLabel.style.display = 'none';

    const box = document.createElement('div');
    box.id = 'boxFotoKondisiServis';
    box.style.marginTop = '8px';
    box.innerHTML = `
      <label id="labelFotoKondisiServis" style="display:block;font-weight:600;margin-bottom:6px;"></label>
      <div id="wrapFotoKondisiServis" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;"></div>
    `;
    parent.appendChild(box);
    window.renderSlotFotoKondisi();
  };

  window.simpanFotoKondisiPascaRpc = async function (rpcData, cartItems) {
    const adaFoto = cartItems.some(it => it.fotoKondisi && it.fotoKondisi.length);
    if (!adaFoto) return;

    let ids = [];
    if (Array.isArray(rpcData)) {
      ids = rpcData.map(x => (typeof x === 'object' ? x.id : x)).filter(Boolean);
    } else if (rpcData && typeof rpcData === 'object') {
      const arr = rpcData.ids || rpcData.servis_ids || rpcData.items || [];
      ids = Array.isArray(arr)
        ? arr.map(x => (typeof x === 'object' ? x.id : x)).filter(Boolean)
        : (rpcData.id ? [rpcData.id] : []);
    }

    if (ids.length !== cartItems.length) {
      const { data: latest } = await supabaseClient
        .from('servis')
        .select('id')
        .eq('customer', cartItems[0].customer)
        .order('created_at', { ascending: false })
        .limit(cartItems.length);
      if (latest && latest.length) ids = latest.reverse().map(r => r.id);
    }

    for (let i = 0; i < cartItems.length; i++) {
      const fotos = cartItems[i].fotoKondisi || [];
      if (ids[i] && fotos.length) {
        await supabaseClient.from('servis').update({ foto_kondisi: fotos }).eq('id', ids[i]);
      }
    }
  };

  // Sinkronkan bahasa 3 kotak foto saat halaman siap atau bahasa diganti
  setInterval(() => {
    if (!document.getElementById('boxFotoKondisiServis')) {
      window.initUIFotoKondisiServis();
    }
    const lang = window.getKameraLang();
    if (lang !== lastKameraLang && document.getElementById('wrapFotoKondisiServis')) {
      lastKameraLang = lang;
      window.renderSlotFotoKondisi();
    }
  }, 600);
})();
