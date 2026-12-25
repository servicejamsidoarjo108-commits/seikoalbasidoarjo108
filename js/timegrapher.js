// ============================================================
// MODUL TIMEGRAPHER LOG (BEFORE & AFTER SERVIS) — ID / EN / ZH
// ============================================================
(function initHoroposTimegrapher() {
  if (window._horoposTimegrapherLoaded) return;

  function getLang() {
    if (typeof getLangAktif === 'function') return getLangAktif();
    const raw = (localStorage.getItem('ta_lang') || localStorage.getItem('horopos_lang') || 'id').toLowerCase();
    if (raw.startsWith('zh')) return 'zh';
    if (raw.startsWith('en')) return 'en';
    return 'id';
  }

  const DICT = {
    id: {
      btn: '📈 Timegrapher',
      judul: '📈 Log Timegrapher (Uji Akurasi)',
      kaliber: 'Kaliber Mesin',
      lift: 'Lift Angle (°)',
      bph: 'Beat Rate (BPH)',
      before: 'SEBELUM SERVIS (Before)',
      after: 'SESUDAH SERVIS (After)',
      badgeBefore: 'Sebelum',
      badgeAfter: 'Sesudah',
      rate: 'Rate (s/d)',
      amp: 'Amplitude (°)',
      be: 'Beat Error (ms)',
      pos: 'Posisi Uji',
      catatan: 'Catatan Regulasi / Teknisi',
      catatanPh: 'Contoh: Regulasi ulang, pelumasan pallet fork, demagnetize...',
      simpan: '💾 Simpan Log Timegrapher',
      kirimWa: '📲 Kirim Hasil ke WA',
      tutup: 'Tutup',
      tersimpan: 'Log Timegrapher berhasil disimpan!',
      gagal: 'Gagal menyimpan Log Timegrapher: ',
      noHpKosong: 'Nomor HP/WA pelanggan tidak tersedia.',
      stOptimal: '🟢 Optimal',
      stRegulasi: '🟡 Perlu Regulasi',
      stOverhaul: '🔴 Perlu Overhaul',
      waHeader: '*LAPORAN UJI AKURASI (TIMEGRAPHER)*',
      waSebelum: 'Sebelum Servis',
      waSesudah: 'Sesudah Servis',
      waKaliber: 'Kaliber',
      waCatatan: 'Catatan'
    },
    en: {
      btn: '📈 Timegrapher',
      judul: '📈 Timegrapher Log (Accuracy Test)',
      kaliber: 'Movement Caliber',
      lift: 'Lift Angle (°)',
      bph: 'Beat Rate (BPH)',
      before: 'BEFORE SERVICE',
      after: 'AFTER SERVICE',
      badgeBefore: 'Before',
      badgeAfter: 'After',
      rate: 'Rate (s/d)',
      amp: 'Amplitude (°)',
      be: 'Beat Error (ms)',
      pos: 'Test Position',
      catatan: 'Regulation / Watchmaker Notes',
      catatanPh: 'e.g. Regulated, lubricated pallet fork, demagnetized...',
      simpan: '💾 Save Timegrapher Log',
      kirimWa: '📲 Send Result via WA',
      tutup: 'Close',
      tersimpan: 'Timegrapher log saved!',
      gagal: 'Failed to save Timegrapher log: ',
      noHpKosong: 'Customer phone/WhatsApp number is missing.',
      stOptimal: '🟢 Optimal',
      stRegulasi: '🟡 Needs Regulation',
      stOverhaul: '🔴 Needs Overhaul',
      waHeader: '*TIMEGRAPHER ACCURACY REPORT*',
      waSebelum: 'Before Service',
      waSesudah: 'After Service',
      waKaliber: 'Caliber',
      waCatatan: 'Notes'
    },
    zh: {
      btn: '📈 校表仪记录',
      judul: '📈 校表仪检测记录 (Timegrapher)',
      kaliber: '机芯型号',
      lift: '升角 (°)',
      bph: '振频 (BPH)',
      before: '维修前 (Before)',
      after: '维修后 (After)',
      badgeBefore: '维修前',
      badgeAfter: '维修后',
      rate: '日差 (s/d)',
      amp: '摆幅 (°)',
      be: '偏振 (ms)',
      pos: '测试方位',
      catatan: '调校 / 技师备注',
      catatanPh: '例如：重新调校、擒纵叉加油、消磁...',
      simpan: '💾 保存校表记录',
      kirimWa: '📲 发送结果至 WA',
      tutup: '关闭',
      tersimpan: '校表仪记录已保存！',
      gagal: '保存失败：',
      noHpKosong: '缺少客户 WhatsApp 号码。',
      stOptimal: '🟢 状态良好',
      stRegulasi: '🟡 需调校',
      stOverhaul: '🔴 建议保养',
      waHeader: '*手表校表仪检测报告*',
      waSebelum: '维修前',
      waSesudah: '维修后',
      waKaliber: '机芯',
      waCatatan: '备注'
    }
  };

  function T(key) {
    const d = DICT[getLang()] || DICT.id;
    return d[key] || DICT.id[key] || key;
  }

  function evaluasiStatus(data) {
    if (!data) return '';
    const r = parseFloat(data.rate);
    const a = parseFloat(data.amp);
    const b = parseFloat(data.be);
    if (isNaN(r) && isNaN(a) && isNaN(b)) return '';
    const okRate = isNaN(r) || Math.abs(r) <= 10;
    const okAmp = isNaN(a) || a >= 250;
    const okBe = isNaN(b) || b <= 0.5;
    if (okRate && okAmp && okBe) return T('stOptimal');

    const warnRate = isNaN(r) || Math.abs(r) <= 25;
    const warnAmp = isNaN(a) || a >= 220;
    const warnBe = isNaN(b) || b <= 1.0;
    if (warnRate && warnAmp && warnBe) return T('stRegulasi');
    return T('stOverhaul');
  }

  function formatRingkas(d) {
    if (!d) return '';
    const parts = [];
    if (d.rate !== '' && d.rate != null) parts.push(`${d.rate} s/d`);
    if (d.amp !== '' && d.amp != null) parts.push(`${d.amp}°`);
    if (d.be !== '' && d.be != null) parts.push(`${d.be}ms`);
    return parts.join(' · ');
  }

  function ensureModal() {
    if (document.getElementById('modalTimegrapher')) return;
    const div = document.createElement('div');
    div.id = 'modalTimegrapher';
    div.className = 'modal-overlay';
    div.style.cssText = 'display:none;align-items:center;justify-content:center;z-index:9950;';
    div.innerHTML = `
      <div class="modal-content" style="max-width:540px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;border-bottom:1.5px solid #e2e8f0;padding-bottom:8px;">
          <h3 id="tgModalJudul" style="margin:0;border:none;padding:0;">📈 Timegrapher</h3>
          <button type="button" class="btn-sm ghost" onclick="tutupModalTimegrapher()" id="tgBtnTutup">Tutup</button>
        </div>
        <div id="tgInfoUnit" style="font-size:13px;font-weight:700;color:#0f1f3d;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;margin-bottom:10px;"></div>
        <input type="hidden" id="tgServisId">

        <div class="row">
          <div>
            <label id="tgLblKaliber">Kaliber Mesin</label>
            <input id="tgKaliber" placeholder="7S26 / NH35 / ETA 2824">
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
            <div>
              <label id="tgLblLift">Lift (°)</label>
              <input type="number" id="tgLift" value="53" min="30" max="65">
            </div>
            <div>
              <label id="tgLblBph">BPH</label>
              <select id="tgBph">
                <option value="21600">21,600</option>
                <option value="28800">28,800</option>
                <option value="18000">18,000</option>
                <option value="36000">36,000</option>
              </select>
            </div>
          </div>
        </div>

        <div class="tap-group" style="margin-top:0;">
          <button type="button" class="tap-btn" onclick="isiPresetKaliber('Seiko 7S26',53,21600)">7S26 (53°)</button>
          <button type="button" class="tap-btn" onclick="isiPresetKaliber('Seiko NH35/4R36',53,21600)">NH35/4R36 (53°)</button>
          <button type="button" class="tap-btn" onclick="isiPresetKaliber('Seiko 6R15/6R35',53,21600)">6R15/35 (53°)</button>
          <button type="button" class="tap-btn" onclick="isiPresetKaliber('Miyota 8215',49,21600)">Miyota 8215 (49°)</button>
          <button type="button" class="tap-btn" onclick="isiPresetKaliber('ETA 2824-2',50,28800)">ETA 2824 (50°)</button>
        </div>

        <div style="background:#fefce8;border:1.5px solid #fde047;border-radius:10px;padding:10px;margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <strong id="tgLblBefore" style="font-size:13px;color:#854d0e;">SEBELUM SERVIS</strong>
            <span id="tgStatusBefore" style="font-size:12px;font-weight:700;"></span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;">
            <div><label class="tg-lbl-rate" style="font-size:11px;">Rate (s/d)</label><input id="tgBeforeRate" placeholder="-18" oninput="updatePreviewStatusTg()"></div>
            <div><label class="tg-lbl-amp" style="font-size:11px;">Amp (°)</label><input type="number" id="tgBeforeAmp" placeholder="215" oninput="updatePreviewStatusTg()"></div>
            <div><label class="tg-lbl-be" style="font-size:11px;">BE (ms)</label><input type="number" step="0.1" id="tgBeforeBe" placeholder="1.2" oninput="updatePreviewStatusTg()"></div>
            <div>
              <label class="tg-lbl-pos" style="font-size:11px;">Pos</label>
              <select id="tgBeforePos">
                <option value="DU">DU</option><option value="DD">DD</option>
                <option value="CU">CU</option><option value="CD">CD</option>
                <option value="5-Pos">5-Pos</option>
              </select>
            </div>
          </div>
        </div>

        <div style="background:#f0fdf4;border:1.5px solid #86efac;border-radius:10px;padding:10px;margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <strong id="tgLblAfter" style="font-size:13px;color:#166534;">SESUDAH SERVIS</strong>
            <span id="tgStatusAfter" style="font-size:12px;font-weight:700;"></span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;">
            <div><label class="tg-lbl-rate" style="font-size:11px;">Rate (s/d)</label><input id="tgAfterRate" placeholder="+2" oninput="updatePreviewStatusTg()"></div>
            <div><label class="tg-lbl-amp" style="font-size:11px;">Amp (°)</label><input type="number" id="tgAfterAmp" placeholder="285" oninput="updatePreviewStatusTg()"></div>
            <div><label class="tg-lbl-be" style="font-size:11px;">BE (ms)</label><input type="number" step="0.1" id="tgAfterBe" placeholder="0.1" oninput="updatePreviewStatusTg()"></div>
            <div>
              <label class="tg-lbl-pos" style="font-size:11px;">Pos</label>
              <select id="tgAfterPos">
                <option value="DU">DU</option><option value="DD">DD</option>
                <option value="CU">CU</option><option value="CD">CD</option>
                <option value="5-Pos">5-Pos</option>
              </select>
            </div>
          </div>
        </div>

        <label id="tgLblCatatan">Catatan Regulasi / Teknisi</label>
        <textarea id="tgCatatan" rows="2" style="margin-bottom:12px;"></textarea>

        <div class="row" style="margin-bottom:0;">
          <button type="button" class="btn ok" id="tgBtnSimpan" onclick="simpanTimegrapherLog()">💾 Simpan</button>
          <button type="button" class="btn blue" id="tgBtnWa" onclick="kirimWaTimegrapher()">📲 Kirim WA</button>
        </div>
      </div>
    `;
    document.body.appendChild(div);
  }

  window.isiPresetKaliber = function (nama, lift, bph) {
    const k = document.getElementById('tgKaliber');
    const l = document.getElementById('tgLift');
    const b = document.getElementById('tgBph');
    if (k) k.value = nama;
    if (l) l.value = lift;
    if (b) b.value = String(bph);
  };

  window.updatePreviewStatusTg = function () {
    const bEl = document.getElementById('tgStatusBefore');
    const aEl = document.getElementById('tgStatusAfter');
    if (bEl) {
      bEl.textContent = evaluasiStatus({
        rate: document.getElementById('tgBeforeRate')?.value,
        amp: document.getElementById('tgBeforeAmp')?.value,
        be: document.getElementById('tgBeforeBe')?.value
      });
    }
    if (aEl) {
      aEl.textContent = evaluasiStatus({
        rate: document.getElementById('tgAfterRate')?.value,
        amp: document.getElementById('tgAfterAmp')?.value,
        be: document.getElementById('tgAfterBe')?.value
      });
    }
  };

  window.bukaModalTimegrapher = function (servisId) {
    ensureModal();
    const s = (typeof db !== 'undefined' && Array.isArray(db.servis))
      ? db.servis.find(x => String(x.id) === String(servisId))
      : null;
    if (!s) return;

    document.getElementById('tgModalJudul').textContent = T('judul');
    document.getElementById('tgBtnTutup').textContent = T('tutup');
    document.getElementById('tgLblKaliber').textContent = T('kaliber');
    document.getElementById('tgLblLift').textContent = T('lift');
    document.getElementById('tgLblBph').textContent = T('bph');
    document.getElementById('tgLblBefore').textContent = T('before');
    document.getElementById('tgLblAfter').textContent = T('after');
    document.querySelectorAll('#modalTimegrapher .tg-lbl-rate').forEach(el => { el.textContent = T('rate'); });
    document.querySelectorAll('#modalTimegrapher .tg-lbl-amp').forEach(el => { el.textContent = T('amp'); });
    document.querySelectorAll('#modalTimegrapher .tg-lbl-be').forEach(el => { el.textContent = T('be'); });
    document.querySelectorAll('#modalTimegrapher .tg-lbl-pos').forEach(el => { el.textContent = T('pos'); });
    document.getElementById('tgLblCatatan').textContent = T('catatan');
    document.getElementById('tgCatatan').placeholder = T('catatanPh');
    document.getElementById('tgBtnSimpan').textContent = T('simpan');
    document.getElementById('tgBtnWa').textContent = T('kirimWa');

    document.getElementById('tgServisId').value = s.id;
    document.getElementById('tgInfoUnit').textContent =
      `#${s.no_servis || s.id} · ${s.customer || '-'} — ${s.produk || '-'}`;

    const log = s.timegrapher_log || {};
    const bf = log.before || {};
    const af = log.after || {};

    document.getElementById('tgKaliber').value = log.kaliber || '';
    document.getElementById('tgLift').value = log.lift_angle || 53;
    document.getElementById('tgBph').value = String(log.bph || 21600);

    document.getElementById('tgBeforeRate').value = bf.rate ?? '';
    document.getElementById('tgBeforeAmp').value = bf.amp ?? '';
    document.getElementById('tgBeforeBe').value = bf.be ?? '';
    document.getElementById('tgBeforePos').value = bf.pos || 'DU';

    document.getElementById('tgAfterRate').value = af.rate ?? '';
    document.getElementById('tgAfterAmp').value = af.amp ?? '';
    document.getElementById('tgAfterBe').value = af.be ?? '';
    document.getElementById('tgAfterPos').value = af.pos || 'DU';

    document.getElementById('tgCatatan').value = log.catatan || '';

    updatePreviewStatusTg();
    document.getElementById('modalTimegrapher').style.display = 'flex';
  };

  window.tutupModalTimegrapher = function () {
    const m = document.getElementById('modalTimegrapher');
    if (m) m.style.display = 'none';
  };

  function ambilDataFormTg() {
    return {
      kaliber: (document.getElementById('tgKaliber')?.value || '').trim(),
      lift_angle: Number(document.getElementById('tgLift')?.value || 53),
      bph: Number(document.getElementById('tgBph')?.value || 21600),
      before: {
        rate: (document.getElementById('tgBeforeRate')?.value || '').trim(),
        amp: (document.getElementById('tgBeforeAmp')?.value || '').trim(),
        be: (document.getElementById('tgBeforeBe')?.value || '').trim(),
        pos: document.getElementById('tgBeforePos')?.value || 'DU'
      },
      after: {
        rate: (document.getElementById('tgAfterRate')?.value || '').trim(),
        amp: (document.getElementById('tgAfterAmp')?.value || '').trim(),
        be: (document.getElementById('tgAfterBe')?.value || '').trim(),
        pos: document.getElementById('tgAfterPos')?.value || 'DU'
      },
      catatan: (document.getElementById('tgCatatan')?.value || '').trim(),
      updated_at: new Date().toISOString()
    };
  }

  window.simpanTimegrapherLog = async function () {
    const id = document.getElementById('tgServisId')?.value;
    if (!id || typeof supabaseClient === 'undefined' || !supabaseClient) return;
    const payload = ambilDataFormTg();
    const btn = document.getElementById('tgBtnSimpan');
    if (btn) btn.disabled = true;

    try {
      const { error } = await supabaseClient
        .from('servis')
        .update({ timegrapher_log: payload })
        .eq('id', id);
      if (error) throw error;

      if (typeof db !== 'undefined' && Array.isArray(db.servis)) {
        const item = db.servis.find(x => String(x.id) === String(id));
        if (item) item.timegrapher_log = payload;
      }
      if (typeof flash === 'function') flash(T('tersimpan'));
      else alert(T('tersimpan'));

      tutupModalTimegrapher();
      pasangTombolTimegrapherKeDaftar();
    } catch (err) {
      const msg = T('gagal') + (err?.message || err);
      if (typeof flash === 'function') flash(msg, 'err');
      else alert(msg);
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  window.kirimWaTimegrapher = function () {
    const id = document.getElementById('tgServisId')?.value;
    const s = (typeof db !== 'undefined' && Array.isArray(db.servis))
      ? db.servis.find(x => String(x.id) === String(id))
      : null;
    if (!s || !s.telp) {
      if (typeof flash === 'function') flash(T('noHpKosong'), 'err');
      else alert(T('noHpKosong'));
      return;
    }
    const d = ambilDataFormTg();
    const namaToko = (typeof db !== 'undefined' && db.settings?.nama_toko) ? db.settings.nama_toko : 'HoroPOS';
    let hp = String(s.telp).replace(/[^0-9]/g, '');
    if (hp.startsWith('0')) hp = '62' + hp.slice(1);

    const bfTxt = formatRingkas(d.before) || '-';
    const afTxt = formatRingkas(d.after) || '-';
    const afSt = evaluasiStatus(d.after);

    const pesan = [
      `${T('waHeader')}`,
      `${namaToko}`,
      `-------------------------`,
      `No: #${s.no_servis || s.id}`,
      `Unit: ${s.produk || '-'}`,
      d.kaliber ? `${T('waKaliber')}: ${d.kaliber} (${d.bph} BPH / ${d.lift_angle}°)` : '',
      ``,
      `⏱ *${T('waSebelum')} (${d.before.pos}):* ${bfTxt}`,
      `✅ *${T('waSesudah')} (${d.after.pos}):* ${afTxt} ${afSt}`,
      d.catatan ? `\n📝 ${T('waCatatan')}: ${d.catatan}` : ''
    ].filter(Boolean).join('\n');

    window.open(`https://wa.me/${hp}?text=${encodeURIComponent(pesan)}`, '_blank');
  };

  function cariServisIdDariKartu(card) {
    const btns = card.querySelectorAll('button[onclick]');
    for (const b of btns) {
      const oc = b.getAttribute('onclick') || '';
      const m = oc.match(/(?:ubahStatusServis|cetakNotaServis|cetakKartuGaransiServis|hapusServis|bukaModalAmbilServis|bayarSisaServis|waServisSelesai)\(\s*['"]([^'"]+)['"]/);
      if (m && m[1]) return m[1];
    }
    const pill = card.querySelector('.ticket-id-pill');
    if (pill && typeof db !== 'undefined' && Array.isArray(db.servis)) {
      const txt = pill.textContent.replace(/^#/, '').trim();
      const found = db.servis.find(x => String(x.id) === txt || String(x.no_servis) === txt);
      if (found) return found.id;
    }
    return null;
  }

  function pasangTombolTimegrapherKeDaftar() {
    const list = document.getElementById('listServis');
    if (!list) return;
    const cards = list.querySelectorAll('.servis-item, .item-card');

    cards.forEach(card => {
      const id = cariServisIdDariKartu(card);
      if (!id) return;

      const s = (typeof db !== 'undefined' && Array.isArray(db.servis))
        ? db.servis.find(x => String(x.id) === String(id))
        : null;

      // 1. Tampilkan badge ringkasan jika sudah ada data timegrapher
      let badgeBox = card.querySelector('.tg-summary-box');
      if (s && s.timegrapher_log && (formatRingkas(s.timegrapher_log.before) || formatRingkas(s.timegrapher_log.after))) {
        const log = s.timegrapher_log;
        const bf = formatRingkas(log.before);
        const af = formatRingkas(log.after);
        const st = evaluasiStatus(log.after) || evaluasiStatus(log.before);
        if (!badgeBox) {
          badgeBox = document.createElement('div');
          badgeBox.className = 'tg-summary-box';
          badgeBox.style.cssText = 'margin:6px 0;padding:6px 9px;border-radius:8px;background:#f0fdf4;border:1px solid #86efac;font-size:12px;color:#14532d;';
          const firstBtnWrap = card.querySelector('button')?.parentElement;
          if (firstBtnWrap && firstBtnWrap !== card) card.insertBefore(badgeBox, firstBtnWrap);
          else card.appendChild(badgeBox);
        }
        const safeEsc = (v) => (typeof esc === 'function' ? esc(v) : String(v ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));
        badgeBox.innerHTML =
          `<b>📈 ${safeEsc(log.kaliber || 'Timegrapher')}</b> ${st ? `<span style="margin-left:4px;">${safeEsc(st)}</span>` : ''}<br>` +
          (bf ? `${safeEsc(T('badgeBefore'))}: <b>${safeEsc(bf)}</b>` : '') +
          (bf && af ? ' → ' : '') +
          (af ? `${safeEsc(T('badgeAfter'))}: <b>${safeEsc(af)}</b>` : '');
      } else if (badgeBox) {
        badgeBox.remove();
      }

      // 2. Pasang tombol Timegrapher
      let btn = card.querySelector('.btn-tg-open');
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-sm btn-tg-open';
        btn.style.cssText = 'background:#0f1f3d;color:#fbbf24;border:1px solid #f59e0b;margin-top:4px;';
        btn.onclick = () => window.bukaModalTimegrapher(id);

        const targetWrap = card.querySelector('button')?.parentElement;
        if (targetWrap && targetWrap !== card) targetWrap.appendChild(btn);
        else card.appendChild(btn);
      }
      btn.textContent = T('btn');
    });
  }

  // Pantau perubahan daftar tiket servis
  const target = document.getElementById('listServis');
  if (target) {
    const obs = new MutationObserver(() => pasangTombolTimegrapherKeDaftar());
    obs.observe(target, { childList: true, subtree: false });
  }
  setInterval(pasangTombolTimegrapherKeDaftar, 2000);

  window._horoposTimegrapherLoaded = true;
})();

