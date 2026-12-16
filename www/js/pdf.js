'use strict';
/* Pembuat PDF (jsPDF, font bawaan Helvetica -> teks dibersihkan ke Latin-1) */

const Pdf = {
  clean(s) {
    let t = String(s == null ? '' : s)
      .replace(/→/g, '->').replace(/›/g, '>').replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
      .replace(/[–—]/g, '-').replace(/…/g, '...').replace(/•/g, '-').replace(/ /g, ' ');
    let out = '';
    for (const ch of t) {
      const code = ch.codePointAt(0);
      if (code < 256) { out += ch; continue; }
      const base = ch.normalize('NFD').replace(/[̀-ͯ]/g, '');
      out += base.codePointAt(0) < 256 ? base : '?';
    }
    return out;
  },

  STATUS: { aktif: 'Aktif', selesai: 'Selesai', batal: 'Dibatalkan' },
  MARK: { belum: '[ ]', proses: '[~]', selesai: '[v]', kurang: '[!]' },

  newWriter() { return new PdfWriter(); },

  /* ---------- laporan satu kasus ---------- */
  caseReport(c) {
    const w = new PdfWriter();
    const cl = Domain.client(c.clientId);
    const info = Domain.info(c);
    w.title('Laporan Kasus', (cl ? cl.name : '-') + '  |  ' + c.serviceName);

    w.h2('Ringkasan');
    w.kv([
      ['Klien', cl ? cl.name : '-'],
      ['PIC / Kontak', cl ? [cl.pic, cl.phone].filter(Boolean).join(' / ') || '-' : '-'],
      ['Layanan', c.serviceName + (c.visaIndex ? '  (visa ' + c.visaIndex + ')' : '')],
      ['Label', c.label || '-'],
      ['Tanggal mulai', fmtDate(c.startDate)],
      ['Target selesai', fmtDate(c.targetDate) + '  (' + c.workdays + ' hari kerja)'],
      ['Status', (Pdf.STATUS[c.status] || c.status) + (c.status === 'aktif' ? '  -  ' + Domain.deadlineLabel(c).text : '')],
      ['Progres tahap', info.done + ' dari ' + info.total + ' tahap'],
      ['Dokumen dikirim ke klien', c.sentAt ? fmtDate(c.sentAt) + (c.sentNote ? '  (' + c.sentNote + ')' : '') : 'Belum']
    ]);

    w.h2('Tenaga kerja asing (' + c.people.length + ')');
    if (c.people.length) {
      w.table([
        { label: 'Nama', f: 0.26 }, { label: 'Kebangsaan', f: 0.14 }, { label: 'No. paspor', f: 0.17 },
        { label: 'Paspor s/d', f: 0.13 }, { label: 'Jabatan', f: 0.17 }, { label: 'KITAS s/d', f: 0.13 }
      ], c.people.map((p) => [p.name, p.nationality || '-', p.passportNo || '-', p.passportExpiry ? fmtDate(p.passportExpiry) : '-', p.position || '-', p.kitasExpiry ? fmtDate(p.kitasExpiry) : '-']));
    } else {
      w.para('Belum ada data TKA.', { color: [70, 98, 127] });
    }

    w.h2('Checklist per tahap');
    c.stages.forEach((s, idx) => {
      const pr = Domain.stageProgress(s);
      const st = { todo: s === info.current ? 'Berjalan' : 'Belum', done: 'Selesai', skipped: 'Dilewati' }[s.status];
      w.ensure(44);
      w.para((idx + 1) + '. ' + s.name + '   [' + st + (pr.total ? ', ' + pr.done + '/' + pr.total + ' item' : '') + ']', { size: 10.5, bold: true, gap: 2, color: [18, 70, 154] });
      if (!s.items.length) w.para('(tidak ada item)', { size: 9, indent: 12, color: [70, 98, 127] });
      s.items.forEach((i) => {
        const p = i.personId ? Domain.person(c, i.personId) : null;
        const line = Pdf.MARK[i.state] + ' ' + i.text + (p ? ' (' + p.name + ')' : '') + '  -  ' + Domain.itemLabel(i) + (i.note ? '  [' + i.note + ']' : '');
        w.para(line, { size: 9.5, indent: 12, gap: 1 });
      });
      w.y += 6;
    });

    w.h2('Riwayat proses (urut waktu)');
    const logs = c.log.slice().sort((a, b) => (a.ts < b.ts ? -1 : 1));
    if (logs.length) {
      w.table([{ label: 'Waktu', f: 0.2 }, { label: 'Kegiatan', f: 0.8 }], logs.map((l) => [fmtDateTime(l.ts), (l.auto ? '' : 'Catatan: ') + l.text]));
    } else {
      w.para('Belum ada riwayat.', { color: [70, 98, 127] });
    }

    const name = 'Laporan_' + (cl ? cl.name : 'Kasus') + '_' + c.serviceName + '_' + todayStr() + '.pdf';
    return { blob: w.output(), filename: name };
  },

  /* ---------- rekap beberapa kasus (per klien / semua aktif) ---------- */
  rekap(title, subtitle, cases) {
    const w = new PdfWriter();
    w.title(title, subtitle);
    const active = cases.filter((c) => c.status === 'aktif').length;
    const done = cases.filter((c) => c.status === 'selesai').length;
    const late = cases.filter((c) => Domain.info(c).late).length;
    w.kv([
      ['Tanggal cetak', fmtDate(todayStr())],
      ['Jumlah kasus', String(cases.length)],
      ['Aktif / Selesai', active + ' / ' + done],
      ['Terlambat', String(late)]
    ]);
    w.h2('Daftar kasus');
    if (!cases.length) {
      w.para('Tidak ada kasus.', { color: [70, 98, 127] });
    } else {
      const rows = cases.map((c) => {
        const cl = Domain.client(c.clientId);
        const i = Domain.info(c);
        return [
          cl ? cl.name : '-',
          c.serviceName + (c.visaIndex ? ' (' + c.visaIndex + ')' : '') + (c.label ? ' - ' + c.label : '') + '\n' + (c.people.map((p) => p.name).join(', ') || 'Belum ada TKA'),
          fmtDateShort(c.startDate) + ' - ' + fmtDate(c.targetDate),
          i.done + '/' + i.total + (i.current && c.status === 'aktif' ? '\n' + i.current.name : ''),
          (Pdf.STATUS[c.status] || c.status) + (c.status === 'aktif' ? '\n' + Domain.deadlineLabel(c).text : '')
        ];
      });
      w.table([{ label: 'Klien', f: 0.17 }, { label: 'Layanan / TKA', f: 0.33 }, { label: 'Periode', f: 0.19 }, { label: 'Tahap', f: 0.15 }, { label: 'Status', f: 0.16 }], rows);
    }
    return { blob: w.output(), filename: title.replace(/\s+/g, '_') + '_' + todayStr() + '.pdf' };
  }
};

class PdfWriter {
  constructor() {
    const J = window.jspdf && window.jspdf.jsPDF;
    if (!J) throw new Error('Pustaka PDF tidak termuat');
    this.doc = new J({ unit: 'pt', format: 'a4', compress: true });
    this.W = 595.28; this.H = 841.89; this.m = 42;
    this.cw = this.W - this.m * 2;
    this.y = this.m;
    this.doc.setFont('helvetica', 'normal');
  }

  ensure(h) {
    if (this.y + h > this.H - this.m - 10) { this.doc.addPage(); this.y = this.m; return true; }
    return false;
  }

  wrap(text, width, size, bold) {
    this.doc.setFont('helvetica', bold ? 'bold' : 'normal');
    this.doc.setFontSize(size);
    return this.doc.splitTextToSize(Pdf.clean(text), width);
  }

  para(text, o) {
    o = o || {};
    const size = o.size || 10;
    const lh = size * 1.3;
    const lines = this.wrap(text, this.cw - (o.indent || 0), size, o.bold);
    this.doc.setTextColor.apply(this.doc, o.color || [18, 48, 79]);
    lines.forEach((ln) => {
      this.ensure(lh);
      this.doc.setFont('helvetica', o.bold ? 'bold' : 'normal');
      this.doc.setFontSize(size);
      this.doc.setTextColor.apply(this.doc, o.color || [18, 48, 79]);
      this.doc.text(ln, this.m + (o.indent || 0), this.y + size);
      this.y += lh;
    });
    this.y += o.gap == null ? 3 : o.gap;
  }

  title(text, sub) {
    this.doc.setFillColor(31, 106, 208);
    this.doc.rect(0, 0, this.W, 74, 'F');
    this.doc.setTextColor(255, 255, 255);
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(19);
    this.doc.text(Pdf.clean(text), this.m, 36);
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(10);
    const s = this.wrap(sub || '', this.cw, 10, false);
    this.doc.setTextColor(225, 238, 255);
    this.doc.text(s[0] || '', this.m, 56);
    this.y = 92;
  }

  h2(text) {
    this.ensure(40);
    this.y += 8;
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(12);
    this.doc.setTextColor(18, 70, 154);
    this.doc.text(Pdf.clean(text), this.m, this.y + 12);
    this.y += 18;
    this.doc.setDrawColor(190, 214, 240);
    this.doc.setLineWidth(0.8);
    this.doc.line(this.m, this.y, this.W - this.m, this.y);
    this.y += 8;
  }

  kv(pairs) {
    const lw = 150;
    pairs.forEach((p) => {
      const vl = this.wrap(p[1], this.cw - lw, 10, false);
      const h = Math.max(1, vl.length) * 13 + 3;
      this.ensure(h);
      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(9.5);
      this.doc.setTextColor(70, 98, 127);
      this.doc.text(Pdf.clean(p[0]), this.m, this.y + 10);
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(10);
      this.doc.setTextColor(18, 48, 79);
      vl.forEach((ln, i) => this.doc.text(ln, this.m + lw, this.y + 10 + i * 13));
      this.y += h;
    });
    this.y += 4;
  }

  table(cols, rows) {
    const pad = 5;
    const size = 8.8;
    const lh = size * 1.28;
    const widths = cols.map((c) => this.cw * c.f);
    const drawHeader = () => {
      this.ensure(22);
      this.doc.setFillColor(220, 235, 250);
      this.doc.rect(this.m, this.y, this.cw, 18, 'F');
      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(8.8);
      this.doc.setTextColor(18, 70, 154);
      let x = this.m;
      cols.forEach((c, i) => { this.doc.text(Pdf.clean(c.label), x + pad, this.y + 12); x += widths[i]; });
      this.y += 18;
    };
    drawHeader();
    rows.forEach((r) => {
      const cells = r.map((v, i) => this.wrap(v, widths[i] - pad * 2, size, false));
      const rowH = Math.max.apply(null, cells.map((c) => c.length)) * lh + 8;
      if (this.y + rowH > this.H - this.m - 10) { this.doc.addPage(); this.y = this.m; drawHeader(); }
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(size);
      this.doc.setTextColor(18, 48, 79);
      let x = this.m;
      cells.forEach((lines, i) => {
        lines.forEach((ln, k) => this.doc.text(ln, x + pad, this.y + 4 + size + k * lh));
        x += widths[i];
      });
      this.y += rowH;
      this.doc.setDrawColor(215, 227, 240);
      this.doc.setLineWidth(0.5);
      this.doc.line(this.m, this.y, this.W - this.m, this.y);
    });
    this.y += 8;
  }

  output() {
    const n = this.doc.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      this.doc.setPage(i);
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(8);
      this.doc.setTextColor(120, 140, 160);
      this.doc.text('Tracker Permit  |  dicetak ' + fmtDateTime(nowISO()), this.m, this.H - 22);
      this.doc.text('Halaman ' + i + ' / ' + n, this.W - this.m, this.H - 22, { align: 'right' });
    }
    return this.doc.output('blob');
  }
}
