'use strict';
/* Data, seed bawaan, dan logika domain (tanpa UI) */

const DB_KEY = 'trackerpermit.v1';
const WALL_KEY = 'trackerpermit.wallpaper.v1';
const PREV_KEY = 'trackerpermit.prev.v1';

/* Label status item. 'doc' = dokumen, 'task' = pekerjaan */
const ITEM_LABELS = {
  doc: { belum: 'Belum diminta', proses: 'Sudah diminta', selesai: 'Diterima', kurang: 'Kurang' },
  task: { belum: 'Belum', proses: 'Dikerjakan', selesai: 'Selesai', kurang: 'Terkendala' }
};
const STATE_ORDER = ['belum', 'proses', 'selesai', 'kurang'];

/* Hari libur nasional + cuti bersama.
   2026: SKB 3 Menteri (setneg.go.id). 2027: ringkasan berita SKB (katadata.co.id), mohon dicek ulang. */
const SEED_HOLIDAYS = [
  ['2026-01-01', 'Tahun Baru 2026 Masehi'], ['2026-01-16', 'Isra Mikraj Nabi Muhammad saw.'],
  ['2026-02-16', 'Cuti bersama Tahun Baru Imlek'], ['2026-02-17', 'Tahun Baru Imlek 2577'],
  ['2026-03-18', 'Cuti bersama Nyepi'], ['2026-03-19', 'Hari Suci Nyepi'],
  ['2026-03-20', 'Cuti bersama Idulfitri'], ['2026-03-21', 'Idulfitri 1447 H'], ['2026-03-22', 'Idulfitri 1447 H'],
  ['2026-03-23', 'Cuti bersama Idulfitri'], ['2026-03-24', 'Cuti bersama Idulfitri'],
  ['2026-04-03', 'Wafat Yesus Kristus'], ['2026-04-05', 'Kebangkitan Yesus Kristus (Paskah)'],
  ['2026-05-01', 'Hari Buruh Internasional'], ['2026-05-14', 'Kenaikan Yesus Kristus'], ['2026-05-15', 'Cuti bersama Kenaikan Yesus Kristus'],
  ['2026-05-27', 'Iduladha 1447 H'], ['2026-05-28', 'Cuti bersama Iduladha'], ['2026-05-31', 'Hari Raya Waisak 2570'],
  ['2026-06-01', 'Hari Lahir Pancasila'], ['2026-06-16', 'Tahun Baru Islam 1448 H'],
  ['2026-08-17', 'Proklamasi Kemerdekaan'], ['2026-08-25', 'Maulid Nabi Muhammad saw.'],
  ['2026-12-24', 'Cuti bersama Natal'], ['2026-12-25', 'Kelahiran Yesus Kristus'],
  ['2027-01-01', 'Tahun Baru 2027 Masehi'], ['2027-01-05', 'Isra Mikraj Nabi Muhammad saw.'],
  ['2027-02-05', 'Cuti bersama Tahun Baru Imlek'], ['2027-02-06', 'Tahun Baru Imlek 2578'],
  ['2027-03-08', 'Hari Suci Nyepi'], ['2027-03-09', 'Cuti bersama Idulfitri'],
  ['2027-03-10', 'Idulfitri 1448 H'], ['2027-03-11', 'Idulfitri 1448 H'],
  ['2027-03-12', 'Cuti bersama Idulfitri'], ['2027-03-15', 'Cuti bersama Idulfitri'],
  ['2027-03-25', 'Cuti bersama Wafat Yesus Kristus'], ['2027-03-26', 'Wafat Yesus Kristus'], ['2027-03-28', 'Kebangkitan Yesus Kristus (Paskah)'],
  ['2027-05-01', 'Hari Buruh Internasional'], ['2027-05-06', 'Kenaikan Yesus Kristus'],
  ['2027-05-17', 'Iduladha 1448 H'], ['2027-05-18', 'Cuti bersama Iduladha'], ['2027-05-19', 'Cuti bersama Waisak'], ['2027-05-20', 'Hari Raya Waisak 2571'],
  ['2027-06-01', 'Hari Lahir Pancasila'], ['2027-06-06', 'Tahun Baru Islam 1449 H'],
  ['2027-08-15', 'Maulid Nabi Muhammad saw.'], ['2027-08-17', 'Proklamasi Kemerdekaan'],
  ['2027-12-24', 'Cuti bersama Natal'], ['2027-12-25', 'Kelahiran Yesus Kristus'], ['2027-12-26', 'Isra Mikraj Nabi Muhammad saw.']
].map((h) => ({ date: h[0], name: h[1] }));

function defaultSettings() {
  return { expiryDays: 90, nearDeadlineDays: 3, stalledDays: 5, visaIndexes: ['B1', 'C13'] };
}
function defaultWallpaper() {
  return { opacity: 40, x: 0, y: 0, zoom: 100, blur: 12 };
}

/* ---------- Template bawaan (contoh, bisa diubah sepenuhnya) ---------- */
function seedTemplates() {
  const I = (text, kind, perPerson) => ({ id: uid(), text, kind: kind || 'doc', perPerson: !!perPerson });
  const S = (name, items, o) => ({ id: uid(), name, optional: !!(o && o.optional), delivery: !!(o && o.delivery), items });
  return [
    {
      id: uid(), name: 'Paket KITAS (TKA)', workdays: 10, hasVisaIndex: false,
      stages: [
        S('Akun TKA online', [I('Paspor TKA (halaman data)', 'doc', true), I('Pas foto TKA', 'doc', true), I('Email aktif TKA', 'doc', true), I('Buat akun TKA online', 'task', true)], { optional: true }),
        S('BPJS Ketenagakerjaan', [I('Data TKA untuk pendaftaran', 'doc', true), I('Pendaftaran BPJSTK', 'task', true), I('Bukti kepesertaan BPJSTK', 'doc', true)], { optional: true }),
        S('WLKP', [I('Akta pendirian dan SK pengesahan', 'doc'), I('NIB perusahaan', 'doc'), I('NPWP perusahaan', 'doc'), I('Pengajuan WLKP', 'task'), I('Bukti WLKP terbit', 'doc')]),
        S('RPTKA (Kemnaker)', [I('Surat permohonan RPTKA', 'doc'), I('Jabatan dan uraian tugas TKA', 'doc'), I('Ijazah dan CV TKA', 'doc', true), I('Pengajuan RPTKA ke Kemnaker', 'task'), I('Pengesahan RPTKA terbit', 'doc')]),
        S('IMTA (Kemnaker)', [I('Pembayaran DKP-TKA', 'task', true), I('Surat penunjukan TKA pendamping', 'doc'), I('Pengajuan IMTA', 'task'), I('IMTA terbit', 'doc', true)]),
        S('Visa (Evisa)', [I('Paspor valid (cek masa berlaku)', 'doc', true), I('Sponsor letter / penjamin', 'doc'), I('Pengajuan visa di Evisa', 'task', true), I('Visa terbit', 'doc', true)]),
        S('TKA masuk Indonesia', [I('Konfirmasi tanggal kedatangan', 'task'), I('Bukti kedatangan (cap imigrasi)', 'doc', true), I('KITAS terbit otomatis', 'doc', true)]),
        S('Kirim dokumen ke klien', [I('Kumpulkan dokumen resmi', 'task'), I('Kirim ke klien', 'task')], { delivery: true })
      ]
    },
    {
      id: uid(), name: 'Visa saja (Evisa Molina)', workdays: 5, hasVisaIndex: true,
      stages: [
        S('Kumpulkan dokumen', [I('Paspor TKA', 'doc', true), I('Pas foto TKA', 'doc', true), I('Sponsor letter / penjamin', 'doc')]),
        S('Pengajuan Evisa', [I('Pengajuan visa di Evisa Molina', 'task', true), I('Pembayaran biaya visa', 'task', true)]),
        S('Visa terbit', [I('Visa terbit', 'doc', true)]),
        S('Kirim dokumen ke klien', [I('Kirim visa ke klien', 'task')], { delivery: true })
      ]
    }
  ];
}

function seedData() {
  return {
    v: 1,
    meta: { createdAt: nowISO(), lastBackupAt: null },
    settings: defaultSettings(),
    wallpaper: defaultWallpaper(),
    holidays: SEED_HOLIDAYS.map((h) => ({ date: h.date, name: h.name })),
    templates: seedTemplates(),
    clients: [],
    cases: []
  };
}

/* Lengkapi field yang hilang (data lama / impor parsial) tanpa merusak isinya */
function normalizeData(d) {
  const base = seedData();
  const out = Object.assign({}, d);
  out.v = 1;
  out.meta = Object.assign({ createdAt: nowISO(), lastBackupAt: null }, d.meta || {});
  out.settings = Object.assign(defaultSettings(), d.settings || {});
  if (!Array.isArray(out.settings.visaIndexes)) out.settings.visaIndexes = ['B1', 'C13'];
  out.wallpaper = Object.assign(defaultWallpaper(), d.wallpaper || {});
  out.holidays = Array.isArray(d.holidays) ? d.holidays.filter((h) => h && isDateStr(h.date)) : base.holidays;
  out.templates = Array.isArray(d.templates) ? d.templates : base.templates;
  out.clients = Array.isArray(d.clients) ? d.clients : [];
  out.cases = Array.isArray(d.cases) ? d.cases : [];
  out.cases.forEach((c) => {
    c.people = Array.isArray(c.people) ? c.people : [];
    c.stages = Array.isArray(c.stages) ? c.stages : [];
    c.log = Array.isArray(c.log) ? c.log : [];
    c.status = c.status || 'aktif';
    c.stages.forEach((s) => {
      s.items = Array.isArray(s.items) ? s.items : [];
      s.protos = Array.isArray(s.protos) ? s.protos : [];
      s.status = s.status || 'todo';
    });
  });
  return out;
}

const Store = {
  data: null,
  _holi: null,
  loadError: null,

  load() {
    let raw = null;
    try { raw = localStorage.getItem(DB_KEY); } catch (e) { raw = null; }
    if (raw) {
      try {
        this.data = normalizeData(JSON.parse(raw));
      } catch (e) {
        this.loadError = 'Data tersimpan rusak dan diamankan. Aplikasi dimulai dari data kosong.';
        try { localStorage.setItem(DB_KEY + '.corrupt.' + Date.now(), raw); } catch (e2) { /* abaikan */ }
        this.data = seedData();
      }
    } else {
      this.data = seedData();
      this.save();
    }
    this.invalidate();
  },

  save() {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(this.data));
      return true;
    } catch (e) {
      if (typeof UI !== 'undefined') UI.toast('Gagal menyimpan data (penyimpanan penuh?). Lakukan backup segera.');
      return false;
    }
  },

  invalidate() { this._holi = null; },
  holidaySet() {
    if (!this._holi) this._holi = new Set(this.data.holidays.map((h) => h.date));
    return this._holi;
  },

  getWallpaper() { try { return localStorage.getItem(WALL_KEY) || null; } catch (e) { return null; } },
  setWallpaper(url) {
    try {
      if (url) localStorage.setItem(WALL_KEY, url); else localStorage.removeItem(WALL_KEY);
      return true;
    } catch (e) { return false; }
  },

  /* Ganti seluruh data (impor backup). Data lama disimpan di PREV_KEY. */
  replaceAll(newData, wallpaperUrl) {
    try {
      const old = localStorage.getItem(DB_KEY);
      if (old) localStorage.setItem(PREV_KEY, old);
    } catch (e) { /* abaikan */ }
    this.data = normalizeData(newData);
    this.invalidate();
    this.setWallpaper(wallpaperUrl || null);
    return this.save();
  }
};

/* ---------- Logika domain ---------- */
const Domain = {
  settings() { return Store.data.settings; },
  client(id) { return Store.data.clients.find((c) => c.id === id) || null; },
  template(id) { return Store.data.templates.find((t) => t.id === id) || null; },
  caseById(id) { return Store.data.cases.find((c) => c.id === id) || null; },
  person(c, pid) { return c.people.find((p) => p.id === pid) || null; },

  /* --- hari kerja --- */
  isWorkday(s) {
    const g = parseDate(s).getDay();
    return g !== 0 && g !== 6 && !Store.holidaySet().has(s);
  },
  addWorkdays(start, n) {
    let cur = start;
    let left = Math.max(0, Math.floor(n));
    let guard = 0;
    while (left > 0 && guard < 4000) {
      cur = addDays(cur, 1);
      guard++;
      if (this.isWorkday(cur)) left--;
    }
    return cur;
  },
  /* jumlah hari kerja pada (from, to]; negatif bila to < from */
  workdaysBetween(from, to) {
    if (from === to) return 0;
    if (to < from) return -this.workdaysBetween(to, from);
    let c = 0;
    let cur = from;
    let guard = 0;
    while (cur < to && guard < 4000) {
      cur = addDays(cur, 1);
      guard++;
      if (this.isWorkday(cur)) c++;
    }
    return c;
  },

  itemLabel(item) {
    const set = ITEM_LABELS[item.kind] || ITEM_LABELS.doc;
    return set[item.state] || item.state;
  },
  stateLabel(kind, state) { return (ITEM_LABELS[kind] || ITEM_LABELS.doc)[state] || state; },

  newItem(text, kind, personId, protoId) {
    return { id: uid(), text, kind: kind === 'task' ? 'task' : 'doc', personId: personId || null, protoId: protoId || null, state: 'belum', note: '', at: null };
  },

  log(c, text, auto) {
    c.log.unshift({ id: uid(), ts: nowISO(), text, auto: auto !== false });
  },

  lastActivity(c) {
    let best = c.createdAt || '';
    c.log.forEach((l) => { if (l.ts > best) best = l.ts; });
    return best;
  },

  /* --- status & penanda kasus --- */
  info(c) {
    const st = this.settings();
    const today = todayStr();
    const stages = c.stages;
    const done = stages.filter((s) => s.status !== 'todo').length;
    const current = stages.find((s) => s.status === 'todo') || null;
    const active = c.status === 'aktif';
    const remaining = this.workdaysBetween(today, c.targetDate);
    const late = active && today > c.targetDate;
    const lateDays = late ? this.workdaysBetween(c.targetDate, today) : 0;
    const near = active && !late && remaining <= st.nearDeadlineDays;
    const ready = active && !c.sentAt && stages.length > 0 && stages.every((s) => s.delivery || s.status !== 'todo');
    const idleDays = daysSinceISO(this.lastActivity(c));
    const stalled = active && !ready && idleDays >= st.stalledDays;
    let rank = 9;
    if (late) rank = 0; else if (near) rank = 1; else if (ready) rank = 2; else if (stalled) rank = 3;
    return { total: stages.length, done, current, active, remaining, late, lateDays, near, ready, stalled, idleDays, rank };
  },

  deadlineLabel(c) {
    const i = this.info(c);
    if (c.status === 'selesai') return { text: c.sentAt ? 'Terkirim ' + fmtDateShort(c.sentAt) : 'Selesai', cls: 'c-green' };
    if (c.status === 'batal') return { text: 'Dibatalkan', cls: 'c-gray' };
    if (i.late) return { text: i.lateDays > 0 ? 'Telat ' + i.lateDays + ' hari kerja' : 'Lewat deadline', cls: 'c-red' };
    if (i.ready) return { text: 'Siap kirim', cls: 'c-green' };
    if (i.remaining === 0) return { text: 'Deadline hari ini', cls: 'c-amber' };
    return { text: 'Sisa ' + i.remaining + ' hari kerja', cls: i.near ? 'c-amber' : 'c-blue' };
  },

  stageProgress(s) {
    const total = s.items.length;
    const done = s.items.filter((i) => i.state === 'selesai').length;
    return { total, done };
  },

  /* --- membuat kasus --- */
  buildStages(tpl, people) {
    return tpl.stages.map((st) => {
      const protos = st.items.filter((i) => i.perPerson).map((i) => ({ id: i.id, text: i.text, kind: i.kind }));
      const items = [];
      st.items.forEach((i) => {
        if (i.perPerson) people.forEach((p) => items.push(this.newItem(i.text, i.kind, p.id, i.id)));
        else items.push(this.newItem(i.text, i.kind, null, null));
      });
      return { id: uid(), name: st.name, optional: !!st.optional, delivery: !!st.delivery, status: 'todo', doneAt: null, protos, items };
    });
  },

  newPerson(f) {
    return {
      id: uid(), name: String(f.name || '').trim(), nationality: String(f.nationality || '').trim(),
      passportNo: String(f.passportNo || '').trim(), passportExpiry: isDateStr(f.passportExpiry) ? f.passportExpiry : '',
      position: String(f.position || '').trim(), kitasExpiry: isDateStr(f.kitasExpiry) ? f.kitasExpiry : '', notes: String(f.notes || '').trim()
    };
  },

  createCase(f) {
    const tpl = this.template(f.templateId);
    if (!tpl) throw new Error('Template layanan tidak ditemukan');
    const people = (f.personNames || []).map((n) => this.newPerson({ name: n })).filter((p) => p.name);
    const workdays = Math.max(1, Math.floor(Number(f.workdays) || tpl.workdays || 10));
    const startDate = isDateStr(f.startDate) ? f.startDate : todayStr();
    const c = {
      id: uid(), clientId: f.clientId, templateId: tpl.id, serviceName: tpl.name,
      visaIndex: tpl.hasVisaIndex ? String(f.visaIndex || '') : '', label: String(f.label || '').trim(),
      startDate, workdays, targetDate: this.addWorkdays(startDate, workdays),
      status: 'aktif', createdAt: nowISO(), sentAt: null, sentNote: '', completedAt: null,
      people, stages: this.buildStages(tpl, people), log: []
    };
    const cl = this.client(c.clientId);
    this.log(c, 'Kasus dibuat untuk ' + (cl ? cl.name : '-') + ' (' + tpl.name + (c.visaIndex ? ', visa ' + c.visaIndex : '') + '), ' + people.length + ' TKA, target ' + fmtDate(c.targetDate) + ' (' + workdays + ' hari kerja).', true);
    people.forEach((p) => this.log(c, 'TKA ditambahkan: ' + p.name, true));
    Store.data.cases.push(c);
    return c;
  },

  updateCaseInfo(c, f) {
    const before = { start: c.startDate, wd: c.workdays, target: c.targetDate, label: c.label, visa: c.visaIndex, client: c.clientId };
    if (f.clientId && this.client(f.clientId)) c.clientId = f.clientId;
    c.label = String(f.label || '').trim();
    if (f.visaIndex != null) c.visaIndex = String(f.visaIndex || '');
    if (isDateStr(f.startDate)) c.startDate = f.startDate;
    if (Number(f.workdays) >= 1) c.workdays = Math.floor(Number(f.workdays));
    c.targetDate = this.addWorkdays(c.startDate, c.workdays);
    const ch = [];
    if (before.target !== c.targetDate) ch.push('target ' + fmtDate(before.target) + ' → ' + fmtDate(c.targetDate));
    if (before.start !== c.startDate) ch.push('tanggal mulai ' + fmtDate(c.startDate));
    if (before.client !== c.clientId) ch.push('klien diganti');
    if (before.visa !== c.visaIndex) ch.push('index visa ' + (c.visaIndex || '-'));
    if (before.label !== c.label) ch.push('label diubah');
    this.log(c, 'Info kasus diubah' + (ch.length ? ': ' + ch.join('; ') : '') + '.', true);
  },

  /* --- orang (TKA) --- */
  addPerson(c, f) {
    const p = this.newPerson(f);
    if (!p.name) return null;
    c.people.push(p);
    c.stages.forEach((s) => s.protos.forEach((pr) => s.items.push(this.newItem(pr.text, pr.kind, p.id, pr.id))));
    this.log(c, 'TKA ditambahkan: ' + p.name, true);
    return p;
  },
  updatePerson(c, p, f) {
    const oldName = p.name;
    const np = this.newPerson(Object.assign({}, p, f));
    Object.assign(p, np, { id: p.id });
    this.log(c, 'Data TKA diubah: ' + (oldName === p.name ? p.name : oldName + ' → ' + p.name), true);
  },
  removePerson(c, p) {
    c.people = c.people.filter((x) => x.id !== p.id);
    c.stages.forEach((s) => { s.items = s.items.filter((i) => i.personId !== p.id); });
    this.log(c, 'TKA dihapus: ' + p.name + ' (beserta item checklist-nya)', true);
  },

  /* --- checklist --- */
  itemDesc(c, s, i) {
    const p = i.personId ? this.person(c, i.personId) : null;
    return s.name + ' › ' + i.text + (p ? ' (' + p.name + ')' : '');
  },
  setItemState(c, s, i, state, note) {
    const old = i.state;
    const oldNote = i.note || '';
    i.state = state;
    if (note != null) i.note = String(note).trim();
    i.at = nowISO();
    const bits = [];
    if (old !== state) bits.push(this.stateLabel(i.kind, old) + ' → ' + this.stateLabel(i.kind, state));
    if (note != null && oldNote !== i.note) bits.push(i.note ? 'catatan: ' + i.note : 'catatan dihapus');
    if (bits.length) this.log(c, this.itemDesc(c, s, i) + ': ' + bits.join('; '), true);
  },
  addItem(c, s, f) {
    const text = String(f.text || '').trim();
    if (!text) return;
    const kind = f.kind === 'task' ? 'task' : 'doc';
    if (f.perPerson) {
      const proto = { id: uid(), text, kind };
      s.protos.push(proto);
      c.people.forEach((p) => s.items.push(this.newItem(text, kind, p.id, proto.id)));
    } else {
      s.items.push(this.newItem(text, kind, null, null));
    }
    this.log(c, 'Item checklist ditambah di ' + s.name + ': ' + text + (f.perPerson ? ' (untuk setiap TKA)' : ''), true);
  },
  renameItem(c, s, i, text, kind) {
    const t = String(text || '').trim();
    if (!t) return;
    const old = i.text;
    const targets = i.protoId ? s.items.filter((x) => x.protoId === i.protoId) : [i];
    targets.forEach((x) => { x.text = t; x.kind = kind === 'task' ? 'task' : 'doc'; });
    s.protos.forEach((pr) => { if (pr.id === i.protoId) { pr.text = t; pr.kind = kind === 'task' ? 'task' : 'doc'; } });
    if (old !== t) this.log(c, 'Item checklist diubah di ' + s.name + ': ' + old + ' → ' + t, true);
  },
  removeItem(c, s, i, all) {
    if (all && i.protoId) {
      s.items = s.items.filter((x) => x.protoId !== i.protoId);
      s.protos = s.protos.filter((p) => p.id !== i.protoId);
      this.log(c, 'Item checklist dihapus dari ' + s.name + ': ' + i.text + ' (semua TKA)', true);
    } else {
      s.items = s.items.filter((x) => x.id !== i.id);
      this.log(c, 'Item checklist dihapus dari ' + s.name + ': ' + this.itemDesc(c, s, i).replace(s.name + ' › ', ''), true);
    }
  },

  /* --- tahap --- */
  setStageStatus(c, s, status) {
    const old = s.status;
    s.status = status;
    s.doneAt = status === 'done' ? nowISO() : null;
    if (old === status) return;
    const t = { done: 'Tahap selesai: ', skipped: 'Tahap dilewati: ', todo: 'Tahap dibuka kembali: ' }[status];
    this.log(c, t + s.name, true);
  },
  addStage(c, f) {
    const name = String(f.name || '').trim();
    if (!name) return null;
    const s = { id: uid(), name, optional: !!f.optional, delivery: false, status: 'todo', doneAt: null, protos: [], items: [] };
    const idx = typeof f.index === 'number' ? f.index : c.stages.length;
    c.stages.splice(idx, 0, s);
    this.log(c, 'Tahap ditambah: ' + name, true);
    return s;
  },
  renameStage(c, s, name, optional) {
    const n = String(name || '').trim();
    if (!n) return;
    const old = s.name;
    s.name = n;
    s.optional = !!optional;
    if (old !== n) this.log(c, 'Tahap diubah namanya: ' + old + ' → ' + n, true);
  },
  removeStage(c, s) {
    c.stages = c.stages.filter((x) => x.id !== s.id);
    this.log(c, 'Tahap dihapus: ' + s.name, true);
  },
  moveStage(c, s, dir) {
    const i = c.stages.findIndex((x) => x.id === s.id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= c.stages.length) return;
    const t = c.stages[i];
    c.stages[i] = c.stages[j];
    c.stages[j] = t;
    this.log(c, 'Urutan tahap diubah: ' + s.name, true);
  },

  /* --- status kasus --- */
  sendToClient(c, f) {
    c.sentAt = isDateStr(f.date) ? f.date : todayStr();
    c.sentNote = String(f.note || '').trim();
    c.stages.forEach((s) => { if (s.delivery && s.status === 'todo') { s.status = 'done'; s.doneAt = nowISO(); } });
    this.log(c, 'Dokumen resmi dikirim ke klien (' + fmtDate(c.sentAt) + ')' + (c.sentNote ? ': ' + c.sentNote : '') + '.', true);
    if (f.complete !== false) { c.status = 'selesai'; c.completedAt = nowISO(); this.log(c, 'Kasus ditandai selesai.', true); }
  },
  setStatus(c, status) {
    const old = c.status;
    c.status = status;
    if (status === 'selesai') c.completedAt = nowISO();
    if (status === 'aktif') c.completedAt = null;
    if (old !== status) this.log(c, { selesai: 'Kasus ditandai selesai.', batal: 'Kasus dibatalkan.', aktif: 'Kasus dibuka kembali.' }[status], true);
  },
  addNote(c, text) {
    const t = String(text || '').trim();
    if (t) this.log(c, t, false);
  },

  /* --- klien --- */
  addClient(f) {
    const cl = { id: uid(), name: String(f.name || '').trim(), pic: String(f.pic || '').trim(), phone: String(f.phone || '').trim(), notes: String(f.notes || '').trim() };
    if (!cl.name) return null;
    Store.data.clients.push(cl);
    return cl;
  },
  casesOfClient(id) { return Store.data.cases.filter((c) => c.clientId === id); },

  /* --- pengingat masa berlaku --- */
  expiryReminders() {
    const days = this.settings().expiryDays;
    const today = todayStr();
    const out = [];
    Store.data.cases.forEach((c) => {
      if (c.status === 'batal') return;
      const cl = this.client(c.clientId);
      c.people.forEach((p) => {
        [['Paspor', p.passportExpiry], ['KITAS', p.kitasExpiry]].forEach((pair) => {
          if (!isDateStr(pair[1])) return;
          const left = diffDays(today, pair[1]);
          if (left <= days) out.push({ caseId: c.id, personName: p.name, client: cl ? cl.name : '-', what: pair[0], date: pair[1], left });
        });
      });
    });
    out.sort((a, b) => a.left - b.left);
    return out;
  },

  /* --- ringkasan dashboard --- */
  dashboard() {
    const cases = Store.data.cases.filter((c) => c.status === 'aktif');
    const infos = cases.map((c) => ({ c, i: this.info(c) }));
    return {
      active: cases.length,
      near: infos.filter((x) => x.i.late || x.i.near).length,
      stalled: infos.filter((x) => x.i.stalled).length,
      ready: infos.filter((x) => x.i.ready).length,
      attention: infos.filter((x) => x.i.rank < 9).sort((a, b) => a.i.rank - b.i.rank || (a.c.targetDate < b.c.targetDate ? -1 : 1)),
      infos
    };
  }
};
