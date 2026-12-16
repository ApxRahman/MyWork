'use strict';
/* Layar utama: Dashboard, Kasus, Detail Kasus, Klien, Detail Klien + semua form terkait */

const ViewState = {
  casesFilter: 'aktif',
  casesQuery: '',
  clientsQuery: '',
  open: {},          // { caseId: { stageId: true/false } }
  logAll: {}         // { caseId: true }
};
const Actions = {};

function mutate(fn) {
  fn();
  Store.save();
  App.render();
}

function clientOptions(selectedId, withNew) {
  const o = Store.data.clients.slice().sort((a, b) => a.name.localeCompare(b.name)).map((c) =>
    '<option value="' + esc(c.id) + '"' + (c.id === selectedId ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('');
  return (selectedId ? '' : '<option value="" disabled selected>Pilih klien</option>') + o + (withNew ? '<option value="__new">+ Klien baru...</option>' : '');
}

function phoneDigits(p) {
  let d = String(p || '').replace(/[^\d+]/g, '');
  if (d.startsWith('+')) return d.slice(1);
  if (d.startsWith('0')) return '62' + d.slice(1);
  return d;
}

function emptyState(iconName, title, text, btnHtml) {
  return '<div class="glass empty"><div class="big">' + icon(iconName, 26) + '</div><div class="bold">' + esc(title) + '</div>' +
    '<div class="small muted">' + esc(text) + '</div>' + (btnHtml || '') + '</div>';
}

function caseCard(c) {
  const cl = Domain.client(c.clientId);
  const i = Domain.info(c);
  const dl = Domain.deadlineLabel(c);
  const pct = i.total ? Math.round((i.done / i.total) * 100) : 0;
  const green = c.status === 'selesai' || i.ready;
  return '<a class="glass card tap" href="#/kasus/' + esc(c.id) + '">' +
    '<div class="row" style="justify-content:space-between;gap:8px"><span class="title grow">' + esc(cl ? cl.name : '(klien dihapus)') + '</span><span class="chip ' + dl.cls + '">' + esc(dl.text) + '</span></div>' +
    '<div class="sub" style="margin-top:2px">' + esc(c.serviceName) + (c.visaIndex ? ' · visa ' + esc(c.visaIndex) : '') + ' · ' + c.people.length + ' TKA' + (c.label ? ' · ' + esc(c.label) : '') + '</div>' +
    '<div class="bar' + (green ? ' green' : '') + '" style="margin-top:8px" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + pct + '%"></i></div>' +
    '<div class="row small" style="margin-top:6px;justify-content:space-between"><span class="bold" style="font-weight:600">' + esc(c.status === 'aktif' && i.current ? i.current.name : (c.status === 'aktif' ? 'Semua tahap selesai' : (Pdf.STATUS[c.status] || ''))) + '</span><span class="muted" style="font-weight:600">' + i.done + '/' + i.total + ' tahap</span></div>' +
    '</a>';
}

const Views = {
  /* ======================= DASHBOARD ======================= */
  dashboard() {
    const d = Domain.dashboard();
    const reminders = Domain.expiryReminders();
    const days = daysSinceISO(Store.data.meta.lastBackupAt || Store.data.meta.createdAt);
    const hasData = Store.data.cases.length > 0 || Store.data.clients.length > 0;
    const needBackup = hasData && days >= 7;
    let h = '<div class="page">';
    h += '<header class="hdr"><div class="ttl"><span class="kicker">' + esc(fmtDayLong(todayStr())) + '</span><h1>Dashboard</h1></div>' +
      '<div class="acts"><button type="button" class="icon-btn primary" data-act="case-new" aria-label="Kasus baru">' + icon('plus', 22, 2.2) + '</button></div></header>';

    if (needBackup) {
      h += '<div class="glass banner"><span class="ic c-amber">' + icon('shield', 20) + '</span><div class="grow"><div class="bold" style="font-size:14px">Backup disarankan</div>' +
        '<div class="small muted">' + (Store.data.meta.lastBackupAt ? 'Terakhir backup ' + days + ' hari lalu.' : 'Data belum pernah di-backup.') + '</div></div>' +
        '<button type="button" class="btn small primary" data-act="backup-export">Backup</button></div>';
    }

    const stat = (f, lbl, num, ic, cls) =>
      '<button type="button" class="glass stat" data-act="goto-filter" data-f="' + f + '"><span class="top"><span class="lbl">' + lbl + '</span><span class="ic ' + cls + '">' + icon(ic, 16, 2) + '</span></span><span class="num">' + num + '</span></button>';
    h += '<div class="stats">' +
      stat('aktif', 'Kasus aktif', d.active, 'folder', 'c-blue') +
      stat('near', 'Deadline dekat', d.near, 'clock', 'c-amber') +
      stat('stalled', 'Mandek', d.stalled, 'hourglass', 'c-red') +
      stat('ready', 'Siap kirim', d.ready, 'send', 'c-green') + '</div>';

    if (!Store.data.cases.length) {
      h += emptyState('folder', 'Belum ada kasus', 'Buat kasus pertama: pilih klien, jenis layanan, dan tambahkan nama TKA.',
        '<button type="button" class="btn primary" data-act="case-new">' + icon('plus', 18, 2.2) + ' Kasus baru</button>');
    } else {
      h += '<section class="stack"><div class="sec-h"><h2>Perlu perhatian</h2><button type="button" class="link-btn" data-act="goto-filter" data-f="aktif">Lihat semua</button></div>';
      if (d.attention.length) h += d.attention.slice(0, 6).map((x) => caseCard(x.c)).join('');
      else h += '<div class="glass card small muted" style="text-align:center">Semua kasus aktif aman. Tidak ada yang telat atau mandek.</div>';
      h += '</section>';
    }

    if (reminders.length) {
      const exp = reminders.filter((r) => r.left < 0).length;
      h += '<button type="button" class="glass card banner tap" data-act="reminders" style="width:100%;text-align:left"><span class="ic c-amber">' + icon('alert', 20) + '</span>' +
        '<div class="grow"><div class="bold" style="font-size:14px">Masa berlaku segera habis</div><div class="small muted">' + reminders.length + ' dokumen dalam ' + Domain.settings().expiryDays + ' hari' + (exp ? ' (' + exp + ' sudah lewat)' : '') + '. Peluang perpanjangan.</div></div>' + icon('chevron', 18) + '</button>';
    }
    return h + '</div>';
  },

  /* ======================= DAFTAR KASUS ======================= */
  filteredCases() {
    const f = ViewState.casesFilter;
    const q = ViewState.casesQuery.trim().toLowerCase();
    let list = Store.data.cases.map((c) => ({ c, i: Domain.info(c) }));
    list = list.filter((x) => {
      if (f === 'aktif') return x.c.status === 'aktif';
      if (f === 'near') return x.i.late || x.i.near;
      if (f === 'stalled') return x.i.stalled;
      if (f === 'ready') return x.i.ready;
      if (f === 'selesai') return x.c.status !== 'aktif';
      return true;
    });
    if (q) {
      list = list.filter((x) => {
        const cl = Domain.client(x.c.clientId);
        const hay = [cl ? cl.name : '', x.c.label, x.c.serviceName, x.c.visaIndex].concat(x.c.people.map((p) => p.name + ' ' + p.passportNo)).join(' ').toLowerCase();
        return hay.includes(q);
      });
    }
    list.sort((a, b) => {
      if (a.c.status !== b.c.status) return a.c.status === 'aktif' ? -1 : 1;
      if (a.c.status === 'aktif') return a.i.rank - b.i.rank || (a.c.targetDate < b.c.targetDate ? -1 : 1);
      return (b.c.completedAt || b.c.createdAt) < (a.c.completedAt || a.c.createdAt) ? -1 : 1;
    });
    return list.map((x) => x.c);
  },

  casesList() {
    const list = this.filteredCases();
    if (!list.length) {
      return emptyState('folder', Store.data.cases.length ? 'Tidak ada kasus di filter ini' : 'Belum ada kasus', Store.data.cases.length ? 'Ganti filter atau kata pencarian.' : 'Tekan tombol + untuk membuat kasus baru.');
    }
    return '<div class="stack">' + list.map(caseCard).join('') + '</div>';
  },

  cases() {
    const pills = [['aktif', 'Aktif'], ['near', 'Deadline'], ['stalled', 'Mandek'], ['ready', 'Siap kirim'], ['selesai', 'Selesai'], ['semua', 'Semua']];
    return '<div class="page">' +
      '<header class="hdr"><div class="ttl"><span class="kicker">' + Store.data.cases.length + ' kasus</span><h1>Kasus</h1></div>' +
      '<div class="acts"><button type="button" class="icon-btn" data-act="cases-menu" aria-label="Menu kasus">' + icon('more', 22) + '</button>' +
      '<button type="button" class="icon-btn primary" data-act="case-new" aria-label="Kasus baru">' + icon('plus', 22, 2.2) + '</button></div></header>' +
      '<div class="glass search">' + icon('search', 18) + '<input type="search" id="case-q" aria-label="Cari kasus" placeholder="Cari klien, TKA, paspor, label" value="' + esc(ViewState.casesQuery) + '"></div>' +
      '<div class="pills" role="group" aria-label="Filter kasus">' + pills.map((p) => '<button type="button" class="pill' + (ViewState.casesFilter === p[0] ? ' on' : '') + '" data-act="set-filter" data-f="' + p[0] + '">' + p[1] + '</button>').join('') + '</div>' +
      '<div id="case-list">' + this.casesList() + '</div></div>';
  },

  /* ======================= DETAIL KASUS ======================= */
  isStageOpen(c, s, info) {
    const m = ViewState.open[c.id];
    if (m && typeof m[s.id] === 'boolean') return m[s.id];
    return info.current === s;
  },

  itemHTML(c, s, i) {
    const p = i.personId ? Domain.person(c, i.personId) : null;
    const ic = { selesai: icon('check', 14, 3), proses: icon('clock', 14, 2.4), kurang: icon('alert', 14, 2.4), belum: '' }[i.state];
    return '<div class="item' + (i.state === 'selesai' ? ' done' : '') + '">' +
      '<button type="button" class="ck s-' + i.state + '" data-act="item-toggle" data-c="' + c.id + '" data-s="' + s.id + '" data-i="' + i.id + '" aria-label="' + (i.state === 'selesai' ? 'Tandai belum: ' : 'Tandai selesai: ') + esc(i.text) + '"><i>' + ic + '</i></button>' +
      '<button type="button" class="body" data-act="item-open" data-c="' + c.id + '" data-s="' + s.id + '" data-i="' + i.id + '">' +
      '<span class="t">' + esc(i.text) + '</span>' +
      '<span class="meta">' + (p ? '<span class="who">' + esc(p.name) + '</span>' : '') +
      '<span class="chip ' + ({ belum: 'c-gray', proses: 'c-blue', selesai: 'c-green', kurang: 'c-red' }[i.state]) + '" style="font-size:11px;padding:1px 8px">' + esc(Domain.itemLabel(i)) + '</span></span>' +
      (i.note ? '<span class="note">' + esc(i.note) + '</span>' : '') +
      '</button></div>';
  },

  stageHTML(c, s, idx, info) {
    const open = this.isStageOpen(c, s, info);
    const pr = Domain.stageProgress(s);
    const isCur = info.current === s;
    const cls = s.status === 'done' ? 'done' : s.status === 'skipped' ? 'skip' : isCur ? 'cur' : '';
    const nIcon = s.status === 'done' ? icon('check', 15, 3) : s.status === 'skipped' ? icon('skip', 13, 2.4) : (idx + 1);
    const stTxt = s.status === 'done' ? 'Selesai' : s.status === 'skipped' ? 'Dilewati' : isCur ? 'Sedang berjalan' : 'Belum';
    let h = '<section class="glass stage"><button type="button" class="stage-h" data-act="stage-toggle" data-c="' + c.id + '" data-s="' + s.id + '" aria-expanded="' + open + '">' +
      '<span class="stage-n ' + cls + '">' + nIcon + '</span>' +
      '<span class="grow"><span class="bold" style="display:block;font-size:14px;line-height:19px">' + esc(s.name) + (s.optional ? ' <span class="small muted" style="font-weight:600">(opsional)</span>' : '') + '</span>' +
      '<span class="small muted" style="font-weight:600">' + stTxt + ' · ' + pr.done + '/' + pr.total + ' item</span></span>' +
      '<span style="color:var(--muted);transform:rotate(' + (open ? 180 : 0) + 'deg)">' + icon('down', 18) + '</span></button>';
    if (open) {
      h += '<div class="stage-b">';
      if (!s.items.length) h += '<div class="small muted" style="padding:4px 6px">Belum ada item. Tambahkan dengan tombol di bawah.</div>';
      h += s.items.map((i) => this.itemHTML(c, s, i)).join('');
      h += '<div class="row" style="flex-wrap:wrap;gap:8px;margin-top:4px">';
      if (c.status === 'aktif') {
        if (s.status === 'todo') {
          h += '<button type="button" class="btn small primary" data-act="stage-done" data-c="' + c.id + '" data-s="' + s.id + '">' + icon('check', 16, 2.6) + ' Tandai selesai</button>';
          if (s.optional) h += '<button type="button" class="btn small" data-act="stage-skip" data-c="' + c.id + '" data-s="' + s.id + '">Lewati</button>';
        } else {
          h += '<button type="button" class="btn small" data-act="stage-reopen" data-c="' + c.id + '" data-s="' + s.id + '">' + icon('undo', 16, 2.2) + ' Buka kembali</button>';
        }
      }
      h += '<button type="button" class="btn small" data-act="item-add" data-c="' + c.id + '" data-s="' + s.id + '">' + icon('plus', 16, 2.2) + ' Item</button>' +
        '<button type="button" class="btn small" data-act="stage-menu" data-c="' + c.id + '" data-s="' + s.id + '" aria-label="Menu tahap">' + icon('more', 18) + '</button></div></div>';
    }
    return h + '</section>';
  },

  caseDetail(id) {
    const c = Domain.caseById(id);
    if (!c) return '<div class="page"><header class="hdr sub"><a class="icon-btn" href="#/kasus" aria-label="Kembali">' + icon('back', 22, 2) + '</a><div class="ttl grow"><h1>Kasus tidak ditemukan</h1></div></header></div>';
    const cl = Domain.client(c.clientId);
    const i = Domain.info(c);
    const dl = Domain.deadlineLabel(c);
    let h = '<div class="page">';
    h += '<header class="hdr sub"><a class="icon-btn" href="#/kasus" data-back aria-label="Kembali">' + icon('back', 22, 2) + '</a>' +
      '<div class="ttl grow"><h1 style="overflow-wrap:anywhere">' + esc(cl ? cl.name : '(klien dihapus)') + '</h1><span class="small muted" style="font-weight:600">' + esc(c.serviceName) + (c.visaIndex ? ' · visa ' + esc(c.visaIndex) : '') + (c.label ? ' · ' + esc(c.label) : '') + '</span></div>' +
      '<div class="acts"><button type="button" class="icon-btn" data-act="case-menu" data-c="' + c.id + '" aria-label="Menu kasus">' + icon('more', 22) + '</button></div></header>';

    h += '<div class="glass card stack" style="gap:8px">' +
      '<div class="row" style="justify-content:space-between;align-items:flex-start"><div><div class="small muted" style="font-weight:600">Mulai</div><div class="bold">' + esc(fmtDate(c.startDate)) + '</div></div>' +
      '<div style="text-align:right"><div class="small muted" style="font-weight:600">Target · ' + c.workdays + ' hari kerja</div><div class="bold">' + esc(fmtDate(c.targetDate)) + '</div></div></div>' +
      '<div class="segs" aria-hidden="true">' + c.stages.map((s) => '<i class="' + (s.status === 'done' ? 'on' : s.status === 'skipped' ? 'skip' : s === i.current ? 'cur' : '') + '"></i>').join('') + '</div>' +
      '<div class="row" style="justify-content:space-between;gap:8px"><span class="small bold">' + (i.current && c.status === 'aktif' ? 'Tahap ' + (c.stages.indexOf(i.current) + 1) + ' dari ' + i.total + ' · ' + esc(i.current.name) : i.done + ' dari ' + i.total + ' tahap selesai') + '</span><span class="chip ' + dl.cls + '">' + esc(dl.text) + '</span></div>' +
      (c.sentAt ? '<div class="small muted" style="font-weight:600">Dokumen dikirim ke klien: ' + esc(fmtDate(c.sentAt)) + (c.sentNote ? ' · ' + esc(c.sentNote) : '') + '</div>' : '') +
      '</div>';

    if (i.ready) {
      h += '<div class="glass banner"><span class="ic c-green">' + icon('send', 20) + '</span><div class="grow"><div class="bold" style="font-size:14px">Siap dikirim ke klien</div><div class="small muted">Semua tahap sebelum pengiriman sudah selesai.</div></div>' +
        '<button type="button" class="btn small primary" data-act="case-send" data-c="' + c.id + '">Kirim</button></div>';
    }
    if (c.status !== 'aktif') {
      h += '<div class="glass banner"><span class="ic c-gray">' + icon('flag', 20) + '</span><div class="grow"><div class="bold" style="font-size:14px">Kasus ' + (c.status === 'selesai' ? 'selesai' : 'dibatalkan') + '</div></div>' +
        '<button type="button" class="btn small" data-act="case-reopen" data-c="' + c.id + '">Buka kembali</button></div>';
    }

    h += '<section class="stack"><div class="sec-h"><h2>Tahap &amp; checklist</h2><button type="button" class="link-btn" data-act="stage-add" data-c="' + c.id + '">' + icon('plus', 16, 2.2) + ' Tahap</button></div>' +
      c.stages.map((s, idx) => this.stageHTML(c, s, idx, i)).join('') + '</section>';

    h += '<section class="stack"><div class="sec-h"><h2>Tenaga kerja asing</h2><button type="button" class="link-btn" data-act="person-add" data-c="' + c.id + '">' + icon('plus', 16, 2.2) + ' TKA</button></div>';
    if (!c.people.length) h += '<div class="glass card small muted" style="text-align:center">Belum ada TKA. Tambahkan agar checklist per orang terbentuk.</div>';
    else h += '<div class="stack">' + c.people.map((p) => this.personCard(c, p)).join('') + '</div>';
    h += '</section>';

    const logs = c.log.slice().sort((a, b) => (a.ts < b.ts ? 1 : -1));
    const all = !!ViewState.logAll[c.id];
    const shown = all ? logs : logs.slice(0, 8);
    h += '<section class="stack"><div class="sec-h"><h2>Catatan proses</h2><button type="button" class="link-btn" data-act="note-add" data-c="' + c.id + '">' + icon('plus', 16, 2.2) + ' Catatan</button></div>' +
      '<div class="glass card tl">' + shown.map((l) => '<div class="tl-i' + (l.auto ? '' : ' man') + '"><span class="dot"></span><div><div class="tm">' + esc(fmtDateTimeShort(l.ts)) + (l.auto ? '' : ' · catatan') + '</div><div class="tx">' + esc(l.text) + '</div></div></div>').join('') + '</div>' +
      (logs.length > 8 ? '<button type="button" class="btn small" data-act="log-toggle" data-c="' + c.id + '">' + (all ? 'Ringkas' : 'Tampilkan semua (' + logs.length + ')') + '</button>' : '') + '</section>';

    h += '<button type="button" class="btn primary block" style="min-height:50px" data-act="pdf-case" data-c="' + c.id + '">' + icon('doc', 20) + ' Buat ringkasan PDF</button>';
    return h + '</div>';
  },

  personCard(c, p) {
    const days = Domain.settings().expiryDays;
    const today = todayStr();
    const pl = isDateStr(p.passportExpiry) ? diffDays(today, p.passportExpiry) : null;
    const kl = isDateStr(p.kitasExpiry) ? diffDays(today, p.kitasExpiry) : null;
    const warn = (pl != null && pl <= days) || (kl != null && kl <= days);
    const chip = (label, date, left) => date
      ? '<span class="chip ' + (left < 0 ? 'c-red' : left <= days ? 'c-amber' : 'c-gray') + '">' + label + ' s/d ' + esc(fmtMonthYear(date)) + '</span>' : '';
    return '<button type="button" class="glass card tap" data-act="person-edit" data-c="' + c.id + '" data-p="' + p.id + '" style="width:100%;text-align:left">' +
      '<div class="row"><span class="avatar' + (warn ? ' warn' : '') + '">' + esc(initials(p.name)) + '</span><div class="grow"><div class="bold" style="font-size:14px;overflow-wrap:anywhere">' + esc(p.name) + '</div>' +
      '<div class="small muted">' + esc([p.nationality, p.position].filter(Boolean).join(' · ') || 'Data belum dilengkapi') + (p.passportNo ? ' · ' + esc(p.passportNo) : '') + '</div></div>' + icon('chevron', 18) + '</div>' +
      ((p.passportExpiry || p.kitasExpiry) ? '<div class="chips" style="margin-top:8px">' + chip('Paspor', p.passportExpiry, pl) + chip('KITAS', p.kitasExpiry, kl) + '</div>' : '') + '</button>';
  },

  /* ======================= KLIEN ======================= */
  clientsList() {
    const q = ViewState.clientsQuery.trim().toLowerCase();
    let list = Store.data.clients.slice().sort((a, b) => a.name.localeCompare(b.name));
    if (q) list = list.filter((c) => (c.name + ' ' + c.pic + ' ' + c.phone).toLowerCase().includes(q));
    if (!list.length) return emptyState('building', Store.data.clients.length ? 'Klien tidak ditemukan' : 'Belum ada klien', Store.data.clients.length ? 'Coba kata lain.' : 'Tambahkan perusahaan klien dengan tombol +.');
    return '<div class="stack">' + list.map((cl) => {
      const cs = Domain.casesOfClient(cl.id);
      const act = cs.filter((c) => c.status === 'aktif');
      const late = act.filter((c) => Domain.info(c).late).length;
      const tka = act.reduce((n, c) => n + c.people.length, 0);
      return '<a class="glass card tap" href="#/klien/' + esc(cl.id) + '"><div class="row"><div class="grow"><div class="title">' + esc(cl.name) + '</div><div class="sub">' + (cl.pic ? 'PIC: ' + esc(cl.pic) : 'PIC belum diisi') + '</div></div>' + icon('chevron', 18) + '</div>' +
        '<div class="chips" style="margin-top:8px"><span class="chip ' + (act.length ? 'c-blue' : 'c-gray') + '">' + (act.length ? act.length + ' kasus aktif' : 'Tidak ada kasus aktif') + '</span>' +
        (tka ? '<span class="chip c-gray">' + tka + ' TKA</span>' : '') + (late ? '<span class="chip c-red">' + late + ' telat</span>' : '') +
        (cs.length - act.length > 0 ? '<span class="chip c-gray">' + (cs.length - act.length) + ' selesai</span>' : '') + '</div></a>';
    }).join('') + '</div>';
  },

  clients() {
    return '<div class="page">' +
      '<header class="hdr"><div class="ttl"><span class="kicker">' + Store.data.clients.length + ' perusahaan</span><h1>Klien</h1></div>' +
      '<div class="acts"><button type="button" class="icon-btn primary" data-act="client-new" aria-label="Tambah klien">' + icon('plus', 22, 2.2) + '</button></div></header>' +
      '<div class="glass search">' + icon('search', 18) + '<input type="search" id="client-q" aria-label="Cari klien" placeholder="Cari klien atau PIC" value="' + esc(ViewState.clientsQuery) + '"></div>' +
      '<div id="client-list">' + this.clientsList() + '</div></div>';
  },

  clientDetail(id) {
    const cl = Domain.client(id);
    if (!cl) return '<div class="page"><header class="hdr sub"><a class="icon-btn" href="#/klien" aria-label="Kembali">' + icon('back', 22, 2) + '</a><div class="ttl grow"><h1>Klien tidak ditemukan</h1></div></header></div>';
    const cs = Domain.casesOfClient(id).map((c) => ({ c, i: Domain.info(c) }));
    cs.sort((a, b) => (a.c.status === b.c.status ? a.i.rank - b.i.rank : a.c.status === 'aktif' ? -1 : 1));
    const wa = phoneDigits(cl.phone);
    return '<div class="page">' +
      '<header class="hdr sub"><a class="icon-btn" href="#/klien" data-back aria-label="Kembali">' + icon('back', 22, 2) + '</a><div class="ttl grow"><h1 style="overflow-wrap:anywhere">' + esc(cl.name) + '</h1></div>' +
      '<div class="acts"><button type="button" class="icon-btn" data-act="client-menu" data-id="' + cl.id + '" aria-label="Menu klien">' + icon('more', 22) + '</button></div></header>' +
      '<div class="glass card stack" style="gap:8px">' +
      '<div class="row"><span class="ic c-blue avatar">' + icon('user', 16) + '</span><div class="grow"><div class="small muted" style="font-weight:600">PIC</div><div class="bold">' + esc(cl.pic || '-') + '</div></div></div>' +
      (cl.phone ? '<div class="row"><span class="avatar">' + icon('phone', 16) + '</span><div class="grow"><div class="small muted" style="font-weight:600">Telepon / WhatsApp</div><div class="bold">' + esc(cl.phone) + '</div></div></div>' +
        '<div class="row" style="gap:8px"><a class="btn small grow" href="tel:' + esc(cl.phone.replace(/[^\d+]/g, '')) + '">' + icon('phone', 16) + ' Telepon</a><a class="btn small grow" href="https://wa.me/' + esc(wa) + '" target="_blank" rel="noopener">' + icon('chat', 16) + ' WhatsApp</a></div>' : '') +
      (cl.notes ? '<div class="small" style="overflow-wrap:anywhere;white-space:pre-line"><span class="muted" style="font-weight:600">Catatan: </span>' + esc(cl.notes) + '</div>' : '') + '</div>' +
      '<section class="stack"><div class="sec-h"><h2>Kasus (' + cs.length + ')</h2><button type="button" class="link-btn" data-act="case-new" data-client="' + cl.id + '">' + icon('plus', 16, 2.2) + ' Kasus baru</button></div>' +
      (cs.length ? cs.map((x) => caseCard(x.c)).join('') : '<div class="glass card small muted" style="text-align:center">Belum ada kasus untuk klien ini.</div>') + '</section>' +
      (cs.length ? '<button type="button" class="btn primary block" style="min-height:50px" data-act="pdf-client" data-id="' + cl.id + '">' + icon('doc', 20) + ' Rekap PDF klien</button>' : '') + '</div>';
  }
};

/* ======================= FORM: KLIEN ======================= */
function clientFormHTML(cl) {
  cl = cl || {};
  return '<form id="f-client" autocomplete="off">' +
    '<div class="field"><label for="cl-name">Nama perusahaan *</label><input class="inp" id="cl-name" name="name" required value="' + esc(cl.name || '') + '" placeholder="PT. Contoh Sejahtera"></div>' +
    '<div class="field"><label for="cl-pic">Nama PIC</label><input class="inp" id="cl-pic" name="pic" value="' + esc(cl.pic || '') + '"></div>' +
    '<div class="field"><label for="cl-phone">Telepon / WhatsApp</label><input class="inp" id="cl-phone" name="phone" inputmode="tel" value="' + esc(cl.phone || '') + '" placeholder="0812..."></div>' +
    '<div class="field"><label for="cl-notes">Catatan</label><textarea class="inp" id="cl-notes" name="notes">' + esc(cl.notes || '') + '</textarea></div>' +
    '<button type="submit" class="btn primary block">Simpan</button></form>';
}

Actions['client-new'] = () => {
  UI.openSheet({
    title: 'Klien baru', html: clientFormHTML(),
    onMount: (b) => {
      $('#f-client', b).addEventListener('submit', (e) => {
        e.preventDefault();
        const f = UI.formData(e.target);
        if (!f.name.trim()) { UI.toast('Nama perusahaan wajib diisi'); return; }
        UI.closeSheet(true);
        mutate(() => { Domain.addClient(f); });
        UI.toast('Klien ditambahkan');
      });
    }
  });
};

Actions['client-menu'] = (d) => {
  const cl = Domain.client(d.id);
  if (!cl) return;
  UI.menu(cl.name, [
    { label: 'Edit klien', icon: 'edit', action: () => editClient(cl) },
    { label: 'Rekap PDF klien', icon: 'doc', action: () => Actions['pdf-client']({ id: cl.id }) },
    { label: 'Hapus klien', icon: 'trash', danger: true, action: () => deleteClient(cl) }
  ]);
};

function editClient(cl) {
  UI.openSheet({
    title: 'Edit klien', html: clientFormHTML(cl),
    onMount: (b) => {
      $('#f-client', b).addEventListener('submit', (e) => {
        e.preventDefault();
        const f = UI.formData(e.target);
        if (!f.name.trim()) { UI.toast('Nama perusahaan wajib diisi'); return; }
        UI.closeSheet(true);
        mutate(() => { cl.name = f.name.trim(); cl.pic = f.pic.trim(); cl.phone = f.phone.trim(); cl.notes = f.notes.trim(); });
        UI.toast('Klien diperbarui');
      });
    }
  });
}

async function deleteClient(cl) {
  const n = Domain.casesOfClient(cl.id).length;
  if (n > 0) { UI.toast('Klien masih punya ' + n + ' kasus. Hapus atau pindahkan kasusnya dulu.'); return; }
  const ok = await UI.confirm({ title: 'Hapus klien?', message: cl.name + ' akan dihapus permanen.', okText: 'Hapus', danger: true });
  if (!ok) return;
  mutate(() => { Store.data.clients = Store.data.clients.filter((x) => x.id !== cl.id); });
  App.go('#/klien');
  UI.toast('Klien dihapus');
}

/* ======================= FORM: KASUS ======================= */
function caseFormHTML(c, preClient) {
  const isNew = !c;
  const tpls = Store.data.templates;
  const visa = Store.data.settings.visaIndexes;
  const selTpl = c ? Domain.template(c.templateId) : tpls[0];
  const needVisa = c ? !!(selTpl && selTpl.hasVisaIndex) || !!c.visaIndex : !!(selTpl && selTpl.hasVisaIndex);
  const start = c ? c.startDate : todayStr();
  const wd = c ? c.workdays : (selTpl ? selTpl.workdays : 10);
  const visaOpts = (c && c.visaIndex && !visa.includes(c.visaIndex) ? [c.visaIndex] : []).concat(visa);
  return '<form id="f-case" autocomplete="off">' +
    '<div class="field"><label for="cs-client">Klien *</label><select class="inp" id="cs-client" name="clientId">' + clientOptions(c ? c.clientId : preClient, isNew) + '</select></div>' +
    '<div id="newclient" class="hidden"><div class="field"><label for="nc-name">Nama klien baru *</label><input class="inp" id="nc-name" name="ncName" placeholder="PT. Contoh Sejahtera"></div>' +
    '<div class="two"><div class="field"><label for="nc-pic">PIC</label><input class="inp" id="nc-pic" name="ncPic"></div><div class="field"><label for="nc-phone">Telepon</label><input class="inp" id="nc-phone" name="ncPhone" inputmode="tel"></div></div></div>' +
    (isNew ? '<div class="field"><label for="cs-tpl">Jenis layanan *</label><select class="inp" id="cs-tpl" name="templateId">' + tpls.map((t) => '<option value="' + esc(t.id) + '"' + (selTpl && t.id === selTpl.id ? ' selected' : '') + '>' + esc(t.name) + '</option>').join('') + '</select></div>'
      : '<div class="field"><div class="lab">Jenis layanan</div><div class="bold">' + esc(c.serviceName) + '</div></div>') +
    '<div class="field' + (needVisa ? '' : ' hidden') + '" id="visa-wrap"><label for="cs-visa">Index visa</label><select class="inp" id="cs-visa" name="visaIndex"><option value="">(belum dipilih)</option>' + visaOpts.map((v) => '<option' + (c && c.visaIndex === v ? ' selected' : '') + '>' + esc(v) + '</option>').join('') + '</select></div>' +
    '<div class="field"><label for="cs-label">Label / catatan singkat</label><input class="inp" id="cs-label" name="label" value="' + esc(c ? c.label : '') + '" placeholder="mis. Batch Desember"></div>' +
    '<div class="two"><div class="field"><label for="cs-start">Tanggal mulai</label><input class="inp" type="date" id="cs-start" name="startDate" value="' + esc(start) + '"></div>' +
    '<div class="field"><label for="cs-wd">Estimasi (hari kerja)</label><input class="inp" type="number" min="1" max="365" id="cs-wd" name="workdays" inputmode="numeric" value="' + wd + '"></div></div>' +
    '<div class="small muted" id="cs-target" style="margin:-4px 0 12px;font-weight:600"></div>' +
    (isNew ? '<div class="field"><label for="cs-people">Nama TKA (satu nama per baris)</label><textarea class="inp" id="cs-people" name="people" placeholder="John Smith&#10;Li Wei"></textarea></div>' : '') +
    '<button type="submit" class="btn primary block">' + (isNew ? 'Buat kasus' : 'Simpan perubahan') + '</button></form>';
}

function wireCaseForm(b, c, onSubmit) {
  const form = $('#f-case', b);
  const cs = $('#cs-client', form);
  const tpl = $('#cs-tpl', form);
  const wd = $('#cs-wd', form);
  const start = $('#cs-start', form);
  const prev = () => {
    const n = Number(wd.value);
    const out = $('#cs-target', form);
    if (isDateStr(start.value) && n >= 1) out.textContent = 'Target selesai: ' + fmtDayLong(Domain.addWorkdays(start.value, n)) + ' (tanpa Sabtu, Minggu, libur nasional)';
    else out.textContent = '';
  };
  cs.addEventListener('change', () => $('#newclient', form).classList.toggle('hidden', cs.value !== '__new'));
  if (tpl) tpl.addEventListener('change', () => {
    const t = Domain.template(tpl.value);
    if (!t) return;
    wd.value = t.workdays;
    $('#visa-wrap', form).classList.toggle('hidden', !t.hasVisaIndex);
    prev();
  });
  [wd, start].forEach((el) => el.addEventListener('input', prev));
  prev();
  form.addEventListener('submit', (e) => { e.preventDefault(); onSubmit(UI.formData(form)); });
}

Actions['case-new'] = (d) => {
  if (!Store.data.templates.length) { UI.toast('Buat template layanan dulu di Pengaturan'); return; }
  UI.openSheet({
    title: 'Kasus baru', html: caseFormHTML(null, d && d.client),
    onMount: (b) => {
      if (!Store.data.clients.length) { const s = $('#cs-client', b); s.value = '__new'; $('#newclient', b).classList.remove('hidden'); }
      wireCaseForm(b, null, (f) => {
        let clientId = f.clientId;
        if (!clientId) { UI.toast('Pilih klien'); return; }
        if (clientId === '__new' && !String(f.ncName || '').trim()) { UI.toast('Isi nama klien baru'); return; }
        if (!Domain.template(f.templateId)) { UI.toast('Pilih jenis layanan'); return; }
        if (!isDateStr(f.startDate)) { UI.toast('Tanggal mulai tidak valid'); return; }
        if (!(Number(f.workdays) >= 1)) { UI.toast('Estimasi hari kerja minimal 1'); return; }
        UI.closeSheet(true);
        let created;
        mutate(() => {
          if (clientId === '__new') clientId = Domain.addClient({ name: f.ncName, pic: f.ncPic, phone: f.ncPhone }).id;
          created = Domain.createCase({
            clientId, templateId: f.templateId, label: f.label, visaIndex: f.visaIndex, startDate: f.startDate, workdays: f.workdays,
            personNames: String(f.people || '').split('\n').map((x) => x.trim()).filter(Boolean)
          });
        });
        UI.toast('Kasus dibuat');
        if (created) App.go('#/kasus/' + created.id);
      });
    }
  });
};

function editCaseInfo(c) {
  UI.openSheet({
    title: 'Edit info kasus', html: caseFormHTML(c),
    onMount: (b) => wireCaseForm(b, c, (f) => {
      if (!f.clientId || !Domain.client(f.clientId)) { UI.toast('Pilih klien'); return; }
      if (!isDateStr(f.startDate)) { UI.toast('Tanggal mulai tidak valid'); return; }
      if (!(Number(f.workdays) >= 1)) { UI.toast('Estimasi hari kerja minimal 1'); return; }
      UI.closeSheet(true);
      mutate(() => Domain.updateCaseInfo(c, f));
      UI.toast('Info kasus diperbarui');
    })
  });
}

Actions['case-menu'] = (d) => {
  const c = Domain.caseById(d.c);
  if (!c) return;
  const i = Domain.info(c);
  UI.menu('Menu kasus', [
    { label: 'Edit info kasus', icon: 'edit', action: () => editCaseInfo(c) },
    c.status === 'aktif' ? { label: 'Tandai dokumen terkirim ke klien', icon: 'send', action: () => Actions['case-send']({ c: c.id }) } : null,
    { label: 'Buat ringkasan PDF', icon: 'doc', action: () => Actions['pdf-case']({ c: c.id }) },
    c.status === 'aktif' ? { label: 'Tandai selesai (tanpa kirim)', icon: 'check', action: () => confirmStatus(c, 'selesai', 'Tandai kasus selesai?', i.done < i.total ? 'Masih ada tahap yang belum selesai.' : '') } : null,
    c.status === 'aktif' ? { label: 'Batalkan kasus', icon: 'x', danger: true, action: () => confirmStatus(c, 'batal', 'Batalkan kasus?', 'Kasus tetap tersimpan dan bisa dibuka kembali.') } : null,
    { label: 'Hapus kasus', icon: 'trash', danger: true, action: () => deleteCase(c) }
  ]);
};

async function confirmStatus(c, status, title, message) {
  const ok = await UI.confirm({ title, message, okText: 'Ya', danger: status === 'batal' });
  if (ok) mutate(() => Domain.setStatus(c, status));
}

async function deleteCase(c) {
  const cl = Domain.client(c.clientId);
  const ok = await UI.confirm({ title: 'Hapus kasus permanen?', message: 'Kasus ' + (cl ? cl.name : '') + ' (' + c.serviceName + ') beserta seluruh riwayatnya akan dihapus dan tidak bisa dikembalikan.\n\nLebih aman gunakan "Batalkan kasus" bila hanya ingin menyembunyikan.', okText: 'Hapus', danger: true });
  if (!ok) return;
  Store.data.cases = Store.data.cases.filter((x) => x.id !== c.id);
  Store.save();
  App.go('#/kasus');
  UI.toast('Kasus dihapus');
}

Actions['case-reopen'] = (d) => { const c = Domain.caseById(d.c); if (c) mutate(() => Domain.setStatus(c, 'aktif')); };

Actions['case-send'] = (d) => {
  const c = Domain.caseById(d.c);
  if (!c) return;
  UI.openSheet({
    title: 'Dokumen terkirim ke klien',
    html: '<form id="f-send"><div class="field"><label for="sd-date">Tanggal kirim</label><input class="inp" type="date" id="sd-date" name="date" value="' + todayStr() + '"></div>' +
      '<div class="field"><label for="sd-note">Catatan (mis. via WhatsApp / kurir)</label><input class="inp" id="sd-note" name="note"></div>' +
      '<div class="field"><div class="switch"><label for="sd-done">Tandai kasus selesai</label><input type="checkbox" id="sd-done" name="complete" checked></div></div>' +
      '<button type="submit" class="btn primary block">Simpan</button></form>',
    onMount: (b) => $('#f-send', b).addEventListener('submit', (e) => {
      e.preventDefault();
      const f = UI.formData(e.target);
      if (!isDateStr(f.date)) { UI.toast('Tanggal tidak valid'); return; }
      UI.closeSheet(true);
      mutate(() => Domain.sendToClient(c, { date: f.date, note: f.note, complete: f.complete }));
      UI.toast('Tercatat terkirim');
    })
  });
};

Actions['note-add'] = (d) => {
  const c = Domain.caseById(d.c);
  if (!c) return;
  UI.openSheet({
    title: 'Catatan proses',
    html: '<form id="f-note"><div class="field"><label for="nt-text">Catatan</label><textarea class="inp" id="nt-text" name="text" required placeholder="mis. Submit ke imigrasi, menunggu approval"></textarea></div><button type="submit" class="btn primary block">Simpan catatan</button></form>',
    onMount: (b) => $('#f-note', b).addEventListener('submit', (e) => {
      e.preventDefault();
      const f = UI.formData(e.target);
      if (!f.text.trim()) { UI.toast('Catatan kosong'); return; }
      UI.closeSheet(true);
      mutate(() => Domain.addNote(c, f.text));
    })
  });
};

Actions['log-toggle'] = (d) => { ViewState.logAll[d.c] = !ViewState.logAll[d.c]; App.render(); };

/* ======================= TAHAP & ITEM ======================= */
function findCS(d) {
  const c = Domain.caseById(d.c);
  const s = c ? c.stages.find((x) => x.id === d.s) : null;
  const i = s && d.i ? s.items.find((x) => x.id === d.i) : null;
  return { c, s, i };
}

Actions['stage-toggle'] = (d) => {
  const { c, s } = findCS(d);
  if (!c || !s) return;
  const info = Domain.info(c);
  const cur = Views.isStageOpen(c, s, info);
  (ViewState.open[c.id] = ViewState.open[c.id] || {})[s.id] = !cur;
  App.render();
};

Actions['item-toggle'] = (d) => {
  const { c, s, i } = findCS(d);
  if (!c || !i) return;
  mutate(() => Domain.setItemState(c, s, i, i.state === 'selesai' ? 'belum' : 'selesai'));
};

Actions['item-open'] = (d) => {
  const { c, s, i } = findCS(d);
  if (!c || !i) return;
  const p = i.personId ? Domain.person(c, i.personId) : null;
  let chosen = i.state;
  UI.openSheet({
    title: i.text + (p ? ' · ' + p.name : ''),
    html: '<div class="field"><div class="lab">Status</div><div class="seg" style="flex-wrap:wrap" role="group" aria-label="Status item">' +
      STATE_ORDER.map((k) => '<button type="button" style="flex:1 0 calc(50% - 6px)" data-st="' + k + '" class="' + (k === i.state ? 'on' : '') + '">' + esc(Domain.stateLabel(i.kind, k)) + '</button>').join('') + '</div></div>' +
      '<div class="field"><label for="it-note">Catatan</label><textarea class="inp" id="it-note" placeholder="mis. kurang halaman visa, janji kirim Jumat">' + esc(i.note || '') + '</textarea></div>' +
      '<button type="button" class="btn primary block" data-save>Simpan</button>' +
      '<div class="row" style="margin-top:10px;gap:8px"><button type="button" class="btn small grow" data-rename>' + icon('edit', 16) + ' Ubah teks</button><button type="button" class="btn small danger grow" data-del>' + icon('trash', 16) + ' Hapus</button></div>',
    onMount: (b) => {
      $$('[data-st]', b).forEach((btn) => btn.addEventListener('click', () => {
        chosen = btn.dataset.st;
        $$('[data-st]', b).forEach((x) => x.classList.toggle('on', x === btn));
      }));
      $('[data-save]', b).addEventListener('click', () => {
        const note = $('#it-note', b).value;
        UI.closeSheet(true);
        mutate(() => Domain.setItemState(c, s, i, chosen, note));
      });
      $('[data-rename]', b).addEventListener('click', () => { UI.closeSheet(true); itemForm(c, s, i); });
      $('[data-del]', b).addEventListener('click', async () => {
        UI.closeSheet(true);
        let all = false;
        if (i.protoId) {
          all = await UI.confirm({ title: 'Hapus item ini untuk siapa?', message: '"' + i.text + '" ada untuk setiap TKA.\n\nPilih "Semua TKA" untuk menghapusnya dari semua orang, atau "Hanya ini".', okText: 'Semua TKA', cancelText: 'Hanya ini', danger: true });
        } else {
          const ok = await UI.confirm({ title: 'Hapus item?', message: '"' + i.text + '" akan dihapus dari checklist kasus ini.', okText: 'Hapus', danger: true });
          if (!ok) return;
        }
        mutate(() => Domain.removeItem(c, s, i, all));
      });
    }
  });
};

function itemForm(c, s, item) {
  const isNew = !item;
  UI.openSheet({
    title: isNew ? 'Item baru · ' + s.name : 'Ubah item',
    html: '<form id="f-item"><div class="field"><label for="im-text">Teks item *</label><input class="inp" id="im-text" name="text" required value="' + esc(item ? item.text : '') + '"></div>' +
      '<div class="field"><label for="im-kind">Jenis</label><select class="inp" id="im-kind" name="kind"><option value="doc"' + (item && item.kind === 'doc' ? ' selected' : '') + '>Dokumen (diminta dari klien/TKA)</option><option value="task"' + (item && item.kind === 'task' ? ' selected' : '') + '>Pekerjaan (dikerjakan oleh saya)</option></select></div>' +
      (isNew ? '<div class="field"><div class="switch"><label for="im-pp">Untuk setiap TKA</label><input type="checkbox" id="im-pp" name="perPerson"></div></div>' : '') +
      '<button type="submit" class="btn primary block">Simpan</button></form>',
    onMount: (b) => $('#f-item', b).addEventListener('submit', (e) => {
      e.preventDefault();
      const f = UI.formData(e.target);
      if (!f.text.trim()) { UI.toast('Teks item wajib diisi'); return; }
      UI.closeSheet(true);
      mutate(() => { if (isNew) Domain.addItem(c, s, f); else Domain.renameItem(c, s, item, f.text, f.kind); });
    })
  });
}
Actions['item-add'] = (d) => { const { c, s } = findCS(d); if (c && s) itemForm(c, s, null); };

Actions['stage-done'] = async (d) => {
  const { c, s } = findCS(d);
  if (!c || !s) return;
  const pending = s.items.filter((i) => i.state !== 'selesai').length;
  if (pending > 0) {
    const ok = await UI.confirm({ title: 'Tandai tahap selesai?', message: pending + ' item belum selesai di tahap "' + s.name + '".', okText: 'Tetap selesai' });
    if (!ok) return;
  }
  mutate(() => Domain.setStageStatus(c, s, 'done'));
  (ViewState.open[c.id] = ViewState.open[c.id] || {})[s.id] = false;
  App.render();
};
Actions['stage-skip'] = (d) => { const { c, s } = findCS(d); if (c && s) mutate(() => Domain.setStageStatus(c, s, 'skipped')); };
Actions['stage-reopen'] = (d) => { const { c, s } = findCS(d); if (c && s) mutate(() => Domain.setStageStatus(c, s, 'todo')); };

function stageForm(c, s) {
  const isNew = !s;
  UI.openSheet({
    title: isNew ? 'Tahap baru' : 'Ubah tahap',
    html: '<form id="f-stage"><div class="field"><label for="sg-name">Nama tahap *</label><input class="inp" id="sg-name" name="name" required value="' + esc(s ? s.name : '') + '"></div>' +
      '<div class="field"><div class="switch"><label for="sg-opt">Tahap opsional (boleh dilewati)</label><input type="checkbox" id="sg-opt" name="optional"' + (s && s.optional ? ' checked' : '') + '></div></div>' +
      '<button type="submit" class="btn primary block">Simpan</button></form>',
    onMount: (b) => $('#f-stage', b).addEventListener('submit', (e) => {
      e.preventDefault();
      const f = UI.formData(e.target);
      if (!f.name.trim()) { UI.toast('Nama tahap wajib diisi'); return; }
      UI.closeSheet(true);
      mutate(() => { if (isNew) Domain.addStage(c, { name: f.name, optional: f.optional }); else Domain.renameStage(c, s, f.name, f.optional); });
    })
  });
}
Actions['stage-add'] = (d) => { const c = Domain.caseById(d.c); if (c) stageForm(c, null); };
Actions['stage-menu'] = (d) => {
  const { c, s } = findCS(d);
  if (!c || !s) return;
  const idx = c.stages.indexOf(s);
  UI.menu(s.name, [
    { label: 'Ubah nama / opsional', icon: 'edit', action: () => stageForm(c, s) },
    idx > 0 ? { label: 'Geser naik', icon: 'up', action: () => mutate(() => Domain.moveStage(c, s, -1)) } : null,
    idx < c.stages.length - 1 ? { label: 'Geser turun', icon: 'down', action: () => mutate(() => Domain.moveStage(c, s, 1)) } : null,
    { label: 'Hapus tahap', icon: 'trash', danger: true, action: async () => {
      const ok = await UI.confirm({ title: 'Hapus tahap?', message: '"' + s.name + '" beserta ' + s.items.length + ' item-nya akan dihapus dari kasus ini.', okText: 'Hapus', danger: true });
      if (ok) mutate(() => Domain.removeStage(c, s));
    } }
  ]);
};

/* ======================= TKA ======================= */
function personForm(c, p) {
  const isNew = !p;
  p = p || {};
  UI.openSheet({
    title: isNew ? 'TKA baru' : 'Data TKA',
    html: '<form id="f-person" autocomplete="off"><div class="field"><label for="pp-name">Nama (sesuai paspor) *</label><input class="inp" id="pp-name" name="name" required value="' + esc(p.name || '') + '"></div>' +
      '<div class="two"><div class="field"><label for="pp-nat">Kebangsaan</label><input class="inp" id="pp-nat" name="nationality" value="' + esc(p.nationality || '') + '"></div>' +
      '<div class="field"><label for="pp-pos">Jabatan</label><input class="inp" id="pp-pos" name="position" value="' + esc(p.position || '') + '"></div></div>' +
      '<div class="two"><div class="field"><label for="pp-no">No. paspor</label><input class="inp" id="pp-no" name="passportNo" autocapitalize="characters" value="' + esc(p.passportNo || '') + '"></div>' +
      '<div class="field"><label for="pp-exp">Paspor berlaku s/d</label><input class="inp" type="date" id="pp-exp" name="passportExpiry" value="' + esc(p.passportExpiry || '') + '"></div></div>' +
      '<div class="field"><label for="pp-kitas">KITAS berlaku s/d (isi setelah terbit)</label><input class="inp" type="date" id="pp-kitas" name="kitasExpiry" value="' + esc(p.kitasExpiry || '') + '"></div>' +
      '<div class="field"><label for="pp-notes">Catatan</label><textarea class="inp" id="pp-notes" name="notes">' + esc(p.notes || '') + '</textarea></div>' +
      '<button type="submit" class="btn primary block">Simpan</button>' + (isNew ? '' : '<button type="button" class="btn danger block" style="margin-top:10px" data-del>' + icon('trash', 18) + ' Hapus TKA</button>') + '</form>',
    onMount: (b) => {
      $('#f-person', b).addEventListener('submit', (e) => {
        e.preventDefault();
        const f = UI.formData(e.target);
        if (!f.name.trim()) { UI.toast('Nama wajib diisi'); return; }
        UI.closeSheet(true);
        mutate(() => { if (isNew) Domain.addPerson(c, f); else Domain.updatePerson(c, p, f); });
      });
      const del = $('[data-del]', b);
      if (del) del.addEventListener('click', async () => {
        UI.closeSheet(true);
        const ok = await UI.confirm({ title: 'Hapus TKA?', message: p.name + ' beserta semua item checklist atas namanya akan dihapus dari kasus ini.', okText: 'Hapus', danger: true });
        if (ok) mutate(() => Domain.removePerson(c, p));
      });
    }
  });
}
Actions['person-add'] = (d) => { const c = Domain.caseById(d.c); if (c) personForm(c, null); };
Actions['person-edit'] = (d) => { const c = Domain.caseById(d.c); const p = c ? Domain.person(c, d.p) : null; if (c && p) personForm(c, p); };

/* ======================= PDF ======================= */
async function runPdf(make, title) {
  try {
    UI.toast('Membuat PDF...');
    const r = make();
    const res = await FileOut.deliver(r.filename, r.blob, title);
    if (res === 'downloaded') UI.toast('PDF diunduh');
  } catch (e) {
    const msg = String((e && e.message) || e);
    if (/cancel/i.test(msg)) return;
    UI.toast('Gagal membuat PDF: ' + msg);
  }
}
Actions['pdf-case'] = (d) => { const c = Domain.caseById(d.c); if (c) runPdf(() => Pdf.caseReport(c), 'Laporan kasus'); };
Actions['pdf-client'] = (d) => {
  const cl = Domain.client(d.id);
  if (!cl) return;
  runPdf(() => Pdf.rekap('Rekap Klien ' + cl.name, cl.name + (cl.pic ? '  |  PIC: ' + cl.pic : ''), Domain.casesOfClient(cl.id)), 'Rekap klien');
};

/* ======================= DAFTAR: AKSI ======================= */
Actions['set-filter'] = (d) => { ViewState.casesFilter = d.f; App.render(); };
Actions['goto-filter'] = (d) => { ViewState.casesFilter = d.f; ViewState.casesQuery = ''; App.go('#/kasus'); };
Actions['cases-menu'] = () => {
  UI.menu('Menu kasus', [
    { label: 'Rekap semua kasus aktif (PDF)', icon: 'doc', action: () => runPdf(() => Pdf.rekap('Rekap Kasus Aktif', 'Semua klien', Store.data.cases.filter((c) => c.status === 'aktif')), 'Rekap kasus aktif') },
    { label: 'Rekap semua kasus (PDF)', icon: 'doc', action: () => runPdf(() => Pdf.rekap('Rekap Semua Kasus', 'Semua klien', Store.data.cases.slice()), 'Rekap semua kasus') }
  ]);
};

Actions['reminders'] = () => {
  const rs = Domain.expiryReminders();
  UI.openSheet({
    title: 'Masa berlaku segera habis',
    html: rs.length ? '<div>' + rs.map((r, k) => '<button type="button" class="list-row" data-k="' + k + '"><span class="avatar warn">' + esc(initials(r.personName)) + '</span><span class="grow"><span class="bold" style="display:block;font-size:13.5px">' + esc(r.personName) + ' · ' + esc(r.what) + '</span><span class="small muted">' + esc(r.client) + ' · ' + esc(fmtDate(r.date)) + '</span></span>' +
      '<span class="chip ' + (r.left < 0 ? 'c-red' : 'c-amber') + '">' + (r.left < 0 ? 'Lewat ' + Math.abs(r.left) + ' hari' : r.left + ' hari') + '</span></button>').join('') + '</div>' : '<div class="small muted">Tidak ada.</div>',
    onMount: (b) => $$('[data-k]', b).forEach((btn) => btn.addEventListener('click', () => { const r = rs[Number(btn.dataset.k)]; UI.closeSheet(true); App.go('#/kasus/' + r.caseId); }))
  });
};
