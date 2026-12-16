'use strict';
/* Pengaturan: background beku, template layanan, index visa, libur, pengingat, backup */

const SAMPLE_WALL = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4F8FD3"/><stop offset="1" stop-color="#CFE6FA"/></linearGradient></defs>' +
  '<rect width="400" height="220" fill="url(#s)"/><circle cx="320" cy="50" r="22" fill="#fff" opacity=".85"/>' +
  '<polygon points="0,160 60,80 110,130 170,50 240,140 300,95 400,165 400,220 0,220" fill="#2F6DB8"/>' +
  '<polygon points="170,50 150,86 169,78 188,88" fill="#fff"/><polygon points="60,80 48,102 60,96 72,104" fill="#fff"/>' +
  '<polygon points="0,190 90,150 190,186 300,156 400,190 400,220 0,220" fill="#194C98"/></svg>');

const Wallpaper = {
  apply() {
    const w = Store.data.wallpaper;
    const r = document.documentElement.style;
    r.setProperty('--wall-opacity', String(Math.max(0, Math.min(50, Number(w.opacity) || 0)) / 100));
    r.setProperty('--wall-x', (Number(w.x) || 0) + '%');
    r.setProperty('--wall-y', (Number(w.y) || 0) + '%');
    r.setProperty('--wall-zoom', String(Math.max(0.5, Math.min(2.5, (Number(w.zoom) || 100) / 100))));
    r.setProperty('--glass-blur', Math.max(0, Math.min(24, Number(w.blur) || 0)) + 'px');
    const el = $('#wall');
    const url = Store.getWallpaper();
    if (el) {
      if (url) { el.style.backgroundImage = 'url("' + url + '")'; el.hidden = false; } else { el.style.backgroundImage = ''; el.hidden = true; }
    }
  },

  /* Perkecil gambar agar muat di penyimpanan lokal */
  fromFile(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const max = 1280;
        const sc = Math.min(1, max / Math.max(img.width, img.height));
        const cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(img.width * sc));
        cv.height = Math.max(1, Math.round(img.height * sc));
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        resolve(cv.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Gambar tidak bisa dibaca')); };
      img.src = url;
    });
  }
};

const WP_CTRL = [
  { k: 'opacity', label: 'Opasitas (maks. 50%)', min: 0, max: 50, fmt: (v) => v + '%' },
  { k: 'x', label: 'Geser kiri / kanan', min: -50, max: 50, fmt: (v) => (v > 0 ? '+' + v : v) + '%' },
  { k: 'y', label: 'Geser atas / bawah', min: -50, max: 50, fmt: (v) => (v > 0 ? '+' + v : v) + '%' },
  { k: 'zoom', label: 'Zoom out / in', min: 50, max: 250, fmt: (v) => v + '%' },
  { k: 'blur', label: 'Blur es beku', min: 0, max: 24, fmt: (v) => v + ' px' }
];

Views.settings = function () {
  const st = Store.data.settings;
  const w = Store.data.wallpaper;
  const hasImg = !!Store.getWallpaper();
  const days = Store.data.meta.lastBackupAt ? daysSinceISO(Store.data.meta.lastBackupAt) : null;
  let h = '<div class="page"><header class="hdr"><div class="ttl"><span class="kicker">Tampilan &amp; data</span><h1>Pengaturan</h1></div></header>';

  /* --- background --- */
  h += '<section class="stack"><div class="sec-h"><h2>Background</h2></div>' +
    '<div class="glass card stack">' +
    '<div class="wp-prev" style="position:relative;height:140px;border-radius:16px;overflow:hidden;background:#EAF4FD;border:1px solid #fff">' +
    '<div id="wp-img" style="position:absolute;inset:0;background-size:cover;background-position:center;opacity:var(--wall-opacity);transform:translate(var(--wall-x),var(--wall-y)) scale(var(--wall-zoom));background-image:url(\'' + (hasImg ? '' : SAMPLE_WALL) + '\')"></div>' +
    '<span class="chip c-gray" style="position:absolute;left:10px;top:10px;background:rgba(255,255,255,.8)">' + (hasImg ? 'Pratinjau' : 'Contoh (belum ada gambar)') + '</span>' +
    '<div class="glass" style="position:absolute;left:10px;right:10px;bottom:10px;padding:10px 12px;border-radius:14px;box-shadow:0 6px 18px rgba(52,110,180,.18)"><div class="row" style="justify-content:space-between"><span class="bold" style="font-size:13.5px">PT. A · Paket KITAS</span><span class="chip c-amber">Sisa 2 hari</span></div></div></div>' +
    WP_CTRL.map((c) => '<div><div class="row" style="justify-content:space-between;min-height:22px"><label for="wp-' + c.k + '" class="small bold" style="font-weight:700">' + c.label + '</label><span class="small bold" id="wpv-' + c.k + '" style="color:var(--blue-d)">' + c.fmt(Number(w[c.k]) || 0) + '</span></div>' +
      '<input type="range" id="wp-' + c.k + '" data-wp="' + c.k + '" min="' + c.min + '" max="' + c.max + '" step="1" value="' + (Number(w[c.k]) || 0) + '"></div>').join('') +
    '<div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="btn primary grow" data-act="wp-pick">' + icon('image', 18) + ' Pilih gambar</button>' +
    '<button type="button" class="btn" data-act="wp-reset">Reset</button>' + (hasImg ? '<button type="button" class="btn danger" data-act="wp-remove" aria-label="Hapus gambar">' + icon('trash', 18) + '</button>' : '') + '</div>' +
    '<input type="file" id="wp-file" accept="image/*" class="hidden"></div></section>';

  /* --- template --- */
  h += '<section class="stack"><div class="sec-h"><h2>Layanan &amp; checklist</h2><button type="button" class="link-btn" data-act="tpl-new">' + icon('plus', 16, 2.2) + ' Template</button></div>' +
    '<div class="glass card" style="padding:0 12px">' +
    (Store.data.templates.length ? Store.data.templates.map((t) => {
      const n = t.stages.reduce((a, s) => a + s.items.length, 0);
      return '<a class="list-row" href="#/template/' + esc(t.id) + '" style="text-decoration:none"><span class="ic c-blue">' + icon('list', 18) + '</span><span class="grow"><span class="bold" style="display:block;font-size:13.5px">' + esc(t.name) + '</span><span class="small muted">' + t.stages.length + ' tahap · ' + n + ' item · ' + t.workdays + ' hari kerja' + (t.hasVisaIndex ? ' · index visa' : '') + '</span></span>' + icon('chevron', 18) + '</a>';
    }).join('') : '<div class="small muted" style="padding:14px 0">Belum ada template. Buat satu agar bisa membuat kasus.</div>') +
    '</div><div class="small muted">Syarat birokrasi berubah? Edit template di sini untuk kasus baru, atau edit langsung di dalam kasus yang sedang berjalan.</div></section>';

  /* --- index visa --- */
  h += '<section class="stack"><div class="sec-h"><h2>Index visa</h2></div><div class="glass card stack"><div class="chips">' +
    (st.visaIndexes.length ? st.visaIndexes.map((v) => '<span class="chip c-blue" style="padding:4px 4px 4px 10px">' + esc(v) + '<button type="button" data-act="visa-del" data-v="' + esc(v) + '" aria-label="Hapus ' + esc(v) + '" style="min-width:28px;min-height:28px;border:none;background:none;color:inherit;display:inline-flex;align-items:center;justify-content:center;padding:0">' + icon('x', 14, 2.4) + '</button></span>').join('') : '<span class="small muted">Belum ada index.</span>') +
    '</div><form id="f-visa" class="row" style="gap:8px"><input class="inp grow" name="v" aria-label="Index visa baru" placeholder="mis. C13" autocapitalize="characters"><button type="submit" class="btn">Tambah</button></form></div></section>';

  /* --- pengingat --- */
  h += '<section class="stack"><div class="sec-h"><h2>Pengingat &amp; batas</h2></div><form id="f-thr" class="glass card">' +
    '<div class="field"><label for="th-exp">Ingatkan masa berlaku paspor/KITAS (hari sebelum habis)</label><input class="inp" type="number" min="1" max="730" id="th-exp" name="expiryDays" inputmode="numeric" value="' + st.expiryDays + '"></div>' +
    '<div class="two"><div class="field"><label for="th-near">Deadline dekat (hari kerja)</label><input class="inp" type="number" min="0" max="30" id="th-near" name="nearDeadlineDays" inputmode="numeric" value="' + st.nearDeadlineDays + '"></div>' +
    '<div class="field"><label for="th-st">Mandek jika diam (hari)</label><input class="inp" type="number" min="1" max="60" id="th-st" name="stalledDays" inputmode="numeric" value="' + st.stalledDays + '"></div></div>' +
    '<button type="submit" class="btn primary block">Simpan batas</button></form></section>';

  /* --- libur --- */
  h += '<section class="stack"><div class="sec-h"><h2>Hari libur nasional</h2></div><button type="button" class="glass card banner tap" data-act="holidays" style="width:100%;text-align:left"><span class="ic c-blue">' + icon('calendar', 20) + '</span><div class="grow"><div class="bold" style="font-size:14px">' + Store.data.holidays.length + ' tanggal libur tersimpan</div><div class="small muted">Dipakai menghitung hari kerja. Bisa ditambah atau dihapus.</div></div>' + icon('chevron', 18) + '</button></section>';

  /* --- data --- */
  h += '<section class="stack"><div class="sec-h"><h2>Data &amp; backup</h2></div><div class="glass card stack">' +
    '<div class="small muted">Semua data tersimpan hanya di HP ini. ' + (days == null ? 'Belum pernah di-backup.' : 'Backup terakhir ' + (days === 0 ? 'hari ini' : days + ' hari lalu') + '.') + ' Lakukan backup rutin, terutama sebelum ganti HP atau hapus aplikasi.</div>' +
    '<button type="button" class="btn primary block" data-act="backup-export">' + icon('download', 18) + ' Backup data (file JSON)</button>' +
    '<button type="button" class="btn block" data-act="backup-import">' + icon('upload', 18) + ' Pulihkan dari backup</button>' +
    '<input type="file" id="bk-file" accept=".json,application/json" class="hidden"></div>' +
    '<div class="small muted" style="text-align:center">Tracker Permit v1.0 · ' + Store.data.clients.length + ' klien · ' + Store.data.cases.length + ' kasus</div></section>';
  return h + '</div>';
};

/* ---- pasang listener setelah halaman Pengaturan dirender ---- */
Views.afterSettings = function () {
  $$('[data-wp]').forEach((inp) => {
    const c = WP_CTRL.find((x) => x.k === inp.dataset.wp);
    inp.addEventListener('input', () => {
      Store.data.wallpaper[c.k] = Number(inp.value);
      $('#wpv-' + c.k).textContent = c.fmt(Number(inp.value));
      Wallpaper.apply();
    });
    inp.addEventListener('change', () => Store.save());
  });
  const file = $('#wp-file');
  if (file) file.addEventListener('change', async () => {
    const f = file.files && file.files[0];
    file.value = '';
    if (!f) return;
    try {
      const url = await Wallpaper.fromFile(f);
      if (!Store.setWallpaper(url)) { UI.toast('Gambar terlalu besar untuk disimpan. Coba gambar lain.'); return; }
      Wallpaper.apply();
      App.render();
      UI.toast('Background diganti');
    } catch (e) { UI.toast(e.message || 'Gagal memuat gambar'); }
  });
  const bk = $('#bk-file');
  if (bk) bk.addEventListener('change', () => {
    const f = bk.files && bk.files[0];
    bk.value = '';
    if (f) importBackupFile(f);
  });
  const fv = $('#f-visa');
  if (fv) fv.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = String(new FormData(fv).get('v') || '').trim();
    if (!v) return;
    if (Store.data.settings.visaIndexes.some((x) => x.toLowerCase() === v.toLowerCase())) { UI.toast('Index sudah ada'); return; }
    mutate(() => Store.data.settings.visaIndexes.push(v));
  });
  const ft = $('#f-thr');
  if (ft) ft.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = UI.formData(ft);
    const exp = Math.floor(Number(f.expiryDays)), near = Math.floor(Number(f.nearDeadlineDays)), stl = Math.floor(Number(f.stalledDays));
    if (!(exp >= 1) || !(near >= 0) || !(stl >= 1)) { UI.toast('Isi angka yang valid'); return; }
    mutate(() => Object.assign(Store.data.settings, { expiryDays: exp, nearDeadlineDays: near, stalledDays: stl }));
    UI.toast('Batas disimpan');
  });
  /* gambar pratinjau */
  const pv = $('#wp-img');
  const url = Store.getWallpaper();
  if (pv && url) pv.style.backgroundImage = 'url("' + url + '")';
};

Actions['wp-pick'] = () => { const f = $('#wp-file'); if (f) f.click(); };
Actions['wp-reset'] = () => {
  Store.data.wallpaper = defaultWallpaper();
  Store.save();
  Wallpaper.apply();
  App.render();
};
Actions['wp-remove'] = async () => {
  const ok = await UI.confirm({ title: 'Hapus gambar background?', message: 'Gambar akan dihapus dari aplikasi.', okText: 'Hapus', danger: true });
  if (!ok) return;
  Store.setWallpaper(null);
  Wallpaper.apply();
  App.render();
};
Actions['visa-del'] = (d) => mutate(() => { Store.data.settings.visaIndexes = Store.data.settings.visaIndexes.filter((x) => x !== d.v); });

/* ---------- libur ---------- */
Actions['holidays'] = () => renderHolidaySheet();
function renderHolidaySheet() {
  const list = Store.data.holidays.slice().sort((a, b) => (a.date < b.date ? -1 : 1));
  UI.openSheet({
    title: 'Hari libur nasional',
    html: '<form id="f-hol" class="stack" style="margin-bottom:12px"><div class="two"><div class="field" style="margin:0"><label for="hl-date">Tanggal</label><input class="inp" type="date" id="hl-date" name="date" required></div>' +
      '<div class="field" style="margin:0"><label for="hl-name">Nama</label><input class="inp" id="hl-name" name="name" placeholder="Cuti bersama"></div></div><button type="submit" class="btn primary block">Tambah libur</button></form>' +
      '<button type="button" class="btn small block" data-restore style="margin-bottom:10px">Pulihkan daftar bawaan 2026-2027</button>' +
      '<div class="small muted" style="margin-bottom:6px">Data 2026 dari SKB 3 Menteri. 2027 dari ringkasan berita SKB, mohon dicek ulang.</div>' +
      '<div>' + (list.length ? list.map((h, k) => '<div class="list-row" style="min-height:48px"><span class="grow"><span class="bold" style="display:block;font-size:13px">' + esc(fmtDayLong(h.date)) + '</span><span class="small muted">' + esc(h.name || '-') + '</span></span><button type="button" class="icon-btn" style="width:40px;height:40px;box-shadow:none" data-del="' + k + '" aria-label="Hapus libur ' + esc(h.date) + '">' + icon('trash', 18) + '</button></div>').join('') : '<div class="small muted">Belum ada.</div>') + '</div>',
    onMount: (b) => {
      $('#f-hol', b).addEventListener('submit', (e) => {
        e.preventDefault();
        const f = UI.formData(e.target);
        if (!isDateStr(f.date)) { UI.toast('Tanggal tidak valid'); return; }
        if (Store.data.holidays.some((x) => x.date === f.date)) { UI.toast('Tanggal sudah ada'); return; }
        Store.data.holidays.push({ date: f.date, name: String(f.name || '').trim() || 'Libur' });
        Store.invalidate(); Store.save();
        UI.closeSheet(true); renderHolidaySheet(); App.render();
      });
      $$('[data-del]', b).forEach((btn) => btn.addEventListener('click', () => {
        const hh = list[Number(btn.dataset.del)];
        Store.data.holidays = Store.data.holidays.filter((x) => x.date !== hh.date);
        Store.invalidate(); Store.save();
        UI.closeSheet(true); renderHolidaySheet(); App.render();
      }));
      $('[data-restore]', b).addEventListener('click', () => {
        const have = new Set(Store.data.holidays.map((x) => x.date));
        let n = 0;
        SEED_HOLIDAYS.forEach((h) => { if (!have.has(h.date)) { Store.data.holidays.push({ date: h.date, name: h.name }); n++; } });
        Store.invalidate(); Store.save();
        UI.closeSheet(true); renderHolidaySheet(); App.render();
        UI.toast(n ? n + ' tanggal dipulihkan' : 'Semua tanggal bawaan sudah ada');
      });
    }
  });
}

/* ---------- backup ---------- */
Actions['backup-export'] = async () => {
  try {
    const payload = { app: 'tracker-permit', version: 1, exportedAt: nowISO(), data: Store.data, wallpaper: Store.getWallpaper() };
    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    const res = await FileOut.deliver('TrackerPermit_backup_' + todayStr() + '.json', blob, 'Backup Tracker Permit');
    Store.data.meta.lastBackupAt = nowISO();
    Store.save();
    App.render();
    UI.toast(res === 'downloaded' ? 'Backup diunduh' : 'Backup siap disimpan. Pilih tujuan penyimpanan.');
  } catch (e) {
    const msg = String((e && e.message) || e);
    if (/cancel/i.test(msg)) return;
    UI.toast('Backup gagal: ' + msg);
  }
};
Actions['backup-import'] = () => { const f = $('#bk-file'); if (f) f.click(); };

async function importBackupFile(file) {
  let obj;
  try {
    obj = JSON.parse(await file.text());
  } catch (e) { UI.toast('File bukan backup yang valid'); return; }
  const d = obj && obj.data;
  if (!obj || obj.app !== 'tracker-permit' || !d || !Array.isArray(d.cases) || !Array.isArray(d.clients)) { UI.toast('File ini bukan backup Tracker Permit'); return; }
  const ok = await UI.confirm({
    title: 'Pulihkan dari backup?',
    message: 'Backup berisi ' + d.clients.length + ' klien dan ' + d.cases.length + ' kasus (dibuat ' + (obj.exportedAt ? fmtDate(obj.exportedAt.slice(0, 10)) : '-') + ').\n\nSeluruh data di aplikasi sekarang akan diganti. Salinan data sekarang disimpan otomatis satu kali di perangkat.',
    okText: 'Pulihkan', danger: true
  });
  if (!ok) return;
  Store.replaceAll(d, typeof obj.wallpaper === 'string' ? obj.wallpaper : null);
  Wallpaper.apply();
  App.go('#/');
  App.render();
  UI.toast('Data dipulihkan');
}

/* ======================= TEMPLATE ======================= */
Views.template = function (id) {
  const t = Domain.template(id);
  if (!t) return '<div class="page"><header class="hdr sub"><a class="icon-btn" href="#/pengaturan" aria-label="Kembali">' + icon('back', 22, 2) + '</a><div class="ttl grow"><h1>Template tidak ditemukan</h1></div></header></div>';
  let h = '<div class="page"><header class="hdr sub"><a class="icon-btn" href="#/pengaturan" data-back aria-label="Kembali">' + icon('back', 22, 2) + '</a>' +
    '<div class="ttl grow"><h1 style="overflow-wrap:anywhere">' + esc(t.name) + '</h1><span class="small muted" style="font-weight:600">' + t.workdays + ' hari kerja' + (t.hasVisaIndex ? ' · pakai index visa' : '') + '</span></div>' +
    '<div class="acts"><button type="button" class="icon-btn" data-act="tpl-menu" data-t="' + t.id + '" aria-label="Menu template">' + icon('more', 22) + '</button></div></header>' +
    '<div class="glass card small muted">Perubahan template berlaku untuk <b>kasus baru</b>. Kasus yang sudah berjalan tidak ikut berubah (edit lewat halaman kasusnya).</div>' +
    '<div class="sec-h"><h2>Tahap</h2><button type="button" class="link-btn" data-act="tstage-add" data-t="' + t.id + '">' + icon('plus', 16, 2.2) + ' Tahap</button></div>';
  h += t.stages.map((s, idx) =>
    '<section class="glass stage"><div class="stage-h" style="cursor:default"><span class="stage-n">' + (idx + 1) + '</span><span class="grow"><span class="bold" style="display:block;font-size:14px;line-height:19px">' + esc(s.name) + '</span>' +
    '<span class="small muted" style="font-weight:600">' + [s.optional ? 'opsional' : '', s.delivery ? 'tahap pengiriman' : '', s.items.length + ' item'].filter(Boolean).join(' · ') + '</span></span>' +
    '<button type="button" class="icon-btn" style="width:40px;height:40px;box-shadow:none" data-act="tstage-menu" data-t="' + t.id + '" data-s="' + s.id + '" aria-label="Menu tahap ' + esc(s.name) + '">' + icon('more', 20) + '</button></div>' +
    '<div class="stage-b">' + s.items.map((i) => '<button type="button" class="item" data-act="titem-edit" data-t="' + t.id + '" data-s="' + s.id + '" data-i="' + i.id + '" style="width:100%;text-align:left;min-height:44px"><span class="body" style="display:flex"><span class="t">' + esc(i.text) + '</span><span class="small muted">' + (i.kind === 'task' ? 'Pekerjaan' : 'Dokumen') + (i.perPerson ? ' · per TKA' : '') + '</span></span></button>').join('') +
    '<div><button type="button" class="btn small" data-act="titem-add" data-t="' + t.id + '" data-s="' + s.id + '">' + icon('plus', 16, 2.2) + ' Item</button></div></div></section>').join('');
  return h + '</div>';
};

function tplForm(t) {
  const isNew = !t;
  const others = Store.data.templates;
  UI.openSheet({
    title: isNew ? 'Template baru' : 'Info template',
    html: '<form id="f-tpl"><div class="field"><label for="tp-name">Nama layanan *</label><input class="inp" id="tp-name" name="name" required value="' + esc(t ? t.name : '') + '"></div>' +
      '<div class="field"><label for="tp-wd">Estimasi bawaan (hari kerja)</label><input class="inp" type="number" min="1" max="365" id="tp-wd" name="workdays" inputmode="numeric" value="' + (t ? t.workdays : 10) + '"></div>' +
      '<div class="field"><div class="switch"><label for="tp-visa">Kasus perlu memilih index visa</label><input type="checkbox" id="tp-visa" name="hasVisaIndex"' + (t && t.hasVisaIndex ? ' checked' : '') + '></div></div>' +
      (isNew && others.length ? '<div class="field"><label for="tp-copy">Salin tahap dari</label><select class="inp" id="tp-copy" name="copyFrom"><option value="">(template kosong)</option>' + others.map((o) => '<option value="' + esc(o.id) + '">' + esc(o.name) + '</option>').join('') + '</select></div>' : '') +
      '<button type="submit" class="btn primary block">Simpan</button></form>',
    onMount: (b) => $('#f-tpl', b).addEventListener('submit', (e) => {
      e.preventDefault();
      const f = UI.formData(e.target);
      if (!f.name.trim()) { UI.toast('Nama wajib diisi'); return; }
      const wd = Math.floor(Number(f.workdays));
      if (!(wd >= 1)) { UI.toast('Estimasi minimal 1 hari kerja'); return; }
      UI.closeSheet(true);
      let created = null;
      mutate(() => {
        if (isNew) {
          const src = f.copyFrom ? Domain.template(f.copyFrom) : null;
          created = { id: uid(), name: f.name.trim(), workdays: wd, hasVisaIndex: !!f.hasVisaIndex, stages: src ? JSON.parse(JSON.stringify(src.stages)).map(reid) : [] };
          Store.data.templates.push(created);
        } else {
          t.name = f.name.trim(); t.workdays = wd; t.hasVisaIndex = !!f.hasVisaIndex;
        }
      });
      if (created) App.go('#/template/' + created.id);
    })
  });
}
function reid(s) {
  s.id = uid();
  s.items.forEach((i) => { i.id = uid(); });
  return s;
}
Actions['tpl-new'] = () => tplForm(null);
Actions['tpl-menu'] = (d) => {
  const t = Domain.template(d.t);
  if (!t) return;
  UI.menu(t.name, [
    { label: 'Ubah nama / estimasi', icon: 'edit', action: () => tplForm(t) },
    { label: 'Duplikat template', icon: 'copy', action: () => {
      let c;
      mutate(() => { c = { id: uid(), name: t.name + ' (salinan)', workdays: t.workdays, hasVisaIndex: t.hasVisaIndex, stages: JSON.parse(JSON.stringify(t.stages)).map(reid) }; Store.data.templates.push(c); });
      App.go('#/template/' + c.id);
    } },
    { label: 'Hapus template', icon: 'trash', danger: true, action: async () => {
      const used = Store.data.cases.filter((c) => c.templateId === t.id).length;
      const ok = await UI.confirm({ title: 'Hapus template?', message: '"' + t.name + '" akan dihapus.' + (used ? '\n' + used + ' kasus yang memakainya tetap aman (checklist-nya sudah tersimpan di kasus).' : ''), okText: 'Hapus', danger: true });
      if (!ok) return;
      mutate(() => { Store.data.templates = Store.data.templates.filter((x) => x.id !== t.id); });
      App.go('#/pengaturan');
    } }
  ]);
};

function tstageForm(t, s) {
  const isNew = !s;
  UI.openSheet({
    title: isNew ? 'Tahap baru' : 'Ubah tahap',
    html: '<form id="f-ts"><div class="field"><label for="ts-name">Nama tahap *</label><input class="inp" id="ts-name" name="name" required value="' + esc(s ? s.name : '') + '"></div>' +
      '<div class="field"><div class="switch"><label for="ts-opt">Opsional (boleh dilewati)</label><input type="checkbox" id="ts-opt" name="optional"' + (s && s.optional ? ' checked' : '') + '></div></div>' +
      '<div class="field"><div class="switch"><label for="ts-del">Tahap pengiriman ke klien</label><input type="checkbox" id="ts-del" name="delivery"' + (s && s.delivery ? ' checked' : '') + '></div><div class="small muted">Kasus berstatus "Siap kirim" saat semua tahap lain selesai dan hanya tahap pengiriman yang tersisa.</div></div>' +
      '<button type="submit" class="btn primary block">Simpan</button></form>',
    onMount: (b) => $('#f-ts', b).addEventListener('submit', (e) => {
      e.preventDefault();
      const f = UI.formData(e.target);
      if (!f.name.trim()) { UI.toast('Nama tahap wajib diisi'); return; }
      UI.closeSheet(true);
      mutate(() => {
        if (isNew) t.stages.push({ id: uid(), name: f.name.trim(), optional: !!f.optional, delivery: !!f.delivery, items: [] });
        else { s.name = f.name.trim(); s.optional = !!f.optional; s.delivery = !!f.delivery; }
      });
    })
  });
}
Actions['tstage-add'] = (d) => { const t = Domain.template(d.t); if (t) tstageForm(t, null); };
Actions['tstage-menu'] = (d) => {
  const t = Domain.template(d.t);
  const s = t ? t.stages.find((x) => x.id === d.s) : null;
  if (!s) return;
  const idx = t.stages.indexOf(s);
  const swap = (dir) => mutate(() => { const j = idx + dir; const tmp = t.stages[idx]; t.stages[idx] = t.stages[j]; t.stages[j] = tmp; });
  UI.menu(s.name, [
    { label: 'Ubah tahap', icon: 'edit', action: () => tstageForm(t, s) },
    idx > 0 ? { label: 'Geser naik', icon: 'up', action: () => swap(-1) } : null,
    idx < t.stages.length - 1 ? { label: 'Geser turun', icon: 'down', action: () => swap(1) } : null,
    { label: 'Hapus tahap', icon: 'trash', danger: true, action: async () => {
      const ok = await UI.confirm({ title: 'Hapus tahap?', message: '"' + s.name + '" beserta ' + s.items.length + ' item akan dihapus dari template.', okText: 'Hapus', danger: true });
      if (ok) mutate(() => { t.stages = t.stages.filter((x) => x.id !== s.id); });
    } }
  ]);
};

function titemForm(t, s, item) {
  const isNew = !item;
  UI.openSheet({
    title: isNew ? 'Item baru · ' + s.name : 'Ubah item',
    html: '<form id="f-ti"><div class="field"><label for="ti-text">Teks item *</label><input class="inp" id="ti-text" name="text" required value="' + esc(item ? item.text : '') + '"></div>' +
      '<div class="field"><label for="ti-kind">Jenis</label><select class="inp" id="ti-kind" name="kind"><option value="doc"' + (item && item.kind === 'doc' ? ' selected' : '') + '>Dokumen (diminta dari klien/TKA)</option><option value="task"' + (item && item.kind === 'task' ? ' selected' : '') + '>Pekerjaan (dikerjakan oleh saya)</option></select></div>' +
      '<div class="field"><div class="switch"><label for="ti-pp">Untuk setiap TKA</label><input type="checkbox" id="ti-pp" name="perPerson"' + (item && item.perPerson ? ' checked' : '') + '></div></div>' +
      '<button type="submit" class="btn primary block">Simpan</button>' + (isNew ? '' : '<button type="button" class="btn danger block" style="margin-top:10px" data-del>' + icon('trash', 18) + ' Hapus item</button>') + '</form>',
    onMount: (b) => {
      $('#f-ti', b).addEventListener('submit', (e) => {
        e.preventDefault();
        const f = UI.formData(e.target);
        if (!f.text.trim()) { UI.toast('Teks item wajib diisi'); return; }
        UI.closeSheet(true);
        mutate(() => {
          const kind = f.kind === 'task' ? 'task' : 'doc';
          if (isNew) s.items.push({ id: uid(), text: f.text.trim(), kind, perPerson: !!f.perPerson });
          else { item.text = f.text.trim(); item.kind = kind; item.perPerson = !!f.perPerson; }
        });
      });
      const del = $('[data-del]', b);
      if (del) del.addEventListener('click', () => { UI.closeSheet(true); mutate(() => { s.items = s.items.filter((x) => x.id !== item.id); }); });
    }
  });
}
Actions['titem-add'] = (d) => { const t = Domain.template(d.t); const s = t ? t.stages.find((x) => x.id === d.s) : null; if (s) titemForm(t, s, null); };
Actions['titem-edit'] = (d) => {
  const t = Domain.template(d.t);
  const s = t ? t.stages.find((x) => x.id === d.s) : null;
  const i = s ? s.items.find((x) => x.id === d.i) : null;
  if (i) titemForm(t, s, i);
};
