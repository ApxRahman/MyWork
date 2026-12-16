'use strict';
/* Komponen UI bersama: toast, sheet, dialog, menu, keluaran file */

const UI = {
  _toastTimer: null,
  _sheet: null,
  _dlg: null,

  toast(msg) {
    const t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
  },

  /* ---------- sheet (panel dari bawah) ---------- */
  openSheet(opts) {
    this.closeSheet(true);
    const root = $('#overlay-root');
    const bd = document.createElement('div');
    bd.className = 'backdrop';
    const sh = document.createElement('div');
    sh.className = 'sheet';
    sh.setAttribute('role', 'dialog');
    sh.setAttribute('aria-modal', 'true');
    sh.setAttribute('aria-label', opts.title || 'Panel');
    sh.innerHTML =
      '<div class="sheet-grab"></div>' +
      '<div class="sheet-h"><h2>' + esc(opts.title || '') + '</h2>' +
      '<button type="button" class="icon-btn" data-sheet-close aria-label="Tutup">' + icon('x', 20) + '</button></div>' +
      '<div class="sheet-b">' + (opts.html || '') + '</div>';
    root.appendChild(bd);
    root.appendChild(sh);
    bd.addEventListener('click', () => this.closeSheet());
    sh.querySelector('[data-sheet-close]').addEventListener('click', () => this.closeSheet());
    this._sheet = { bd, sh, onClose: opts.onClose || null };
    requestAnimationFrame(() => { bd.classList.add('show'); sh.classList.add('show'); });
    if (opts.onMount) opts.onMount(sh.querySelector('.sheet-b'), sh);
    return sh.querySelector('.sheet-b');
  },

  closeSheet(instant) {
    const s = this._sheet;
    if (!s) return false;
    this._sheet = null;
    s.bd.classList.remove('show');
    s.sh.classList.remove('show');
    const rm = () => { s.bd.remove(); s.sh.remove(); };
    if (instant) rm(); else setTimeout(rm, 230);
    if (s.onClose) s.onClose();
    return true;
  },

  isSheetOpen() { return !!this._sheet; },

  /* ---------- dialog konfirmasi ---------- */
  confirm(o) {
    return new Promise((resolve) => {
      this.closeDialog(false);
      const root = $('#overlay-root');
      const bd = document.createElement('div');
      bd.className = 'backdrop';
      bd.style.zIndex = '59';
      const d = document.createElement('div');
      d.className = 'dlg';
      d.setAttribute('role', 'alertdialog');
      d.setAttribute('aria-modal', 'true');
      d.innerHTML =
        '<h3>' + esc(o.title || 'Konfirmasi') + '</h3>' +
        (o.message ? '<p>' + esc(o.message) + '</p>' : '') +
        '<div class="acts"><button type="button" class="btn" data-no>' + esc(o.cancelText || 'Batal') + '</button>' +
        '<button type="button" class="btn ' + (o.danger ? 'danger' : 'primary') + '" data-yes>' + esc(o.okText || 'Ya') + '</button></div>';
      root.appendChild(bd);
      root.appendChild(d);
      requestAnimationFrame(() => { bd.classList.add('show'); d.classList.add('show'); });
      const done = (v) => {
        if (this._dlg !== handle) return;
        this._dlg = null;
        bd.remove();
        d.remove();
        resolve(v);
      };
      const handle = { done };
      this._dlg = handle;
      d.querySelector('[data-yes]').addEventListener('click', () => done(true));
      d.querySelector('[data-no]').addEventListener('click', () => done(false));
      bd.addEventListener('click', () => done(false));
    });
  },
  closeDialog(val) { if (this._dlg) { this._dlg.done(!!val); return true; } return false; },
  isDialogOpen() { return !!this._dlg; },

  /* Tutup lapisan teratas (dipakai tombol back Android). Kembali true bila ada yang ditutup. */
  closeTop() {
    if (this.closeDialog(false)) return true;
    if (this.closeSheet()) return true;
    return false;
  },

  /* ---------- menu aksi ---------- */
  menu(title, items) {
    const html = items.filter(Boolean).map((it, i) =>
      '<button type="button" class="menu-item' + (it.danger ? ' danger' : '') + '" data-mi="' + i + '">' +
      (it.icon ? icon(it.icon, 20) : '') + '<span>' + esc(it.label) + '</span></button>').join('');
    const list = items.filter(Boolean);
    this.openSheet({
      title, html,
      onMount: (b) => {
        $$('[data-mi]', b).forEach((btn) => btn.addEventListener('click', () => {
          const it = list[Number(btn.dataset.mi)];
          this.closeSheet(true);
          if (it && it.action) it.action();
        }));
      }
    });
  },

  /* Ambil nilai form sebagai objek sederhana */
  formData(form) {
    const o = {};
    new FormData(form).forEach((v, k) => { o[k] = typeof v === 'string' ? v : ''; });
    $$('input[type=checkbox]', form).forEach((c) => { if (c.name) o[c.name] = c.checked; });
    return o;
  }
};

/* ---------- Keluaran file (PDF / backup) ---------- */
const FileOut = {
  isNative() {
    return !!(window.Capacitor && typeof Capacitor.isNativePlatform === 'function' && Capacitor.isNativePlatform());
  },
  plugin(name) { return window.Capacitor && Capacitor.Plugins ? Capacitor.Plugins[name] : null; },

  blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => { const s = String(r.result); resolve(s.slice(s.indexOf(',') + 1)); };
      r.onerror = () => reject(r.error || new Error('Gagal membaca file'));
      r.readAsDataURL(blob);
    });
  },

  /* Native: tulis ke cache lalu buka share sheet (WhatsApp, Drive, dll). Browser: unduh biasa. */
  async deliver(filename, blob, title) {
    const safe = filename.replace(/[^A-Za-z0-9._-]+/g, '_');
    const FS = this.plugin('Filesystem');
    const Sh = this.plugin('Share');
    if (this.isNative() && FS && Sh) {
      const data = await this.blobToBase64(blob);
      const res = await FS.writeFile({ path: safe, data, directory: 'CACHE', recursive: true });
      await Sh.share({ title: title || safe, dialogTitle: title || 'Bagikan', url: res.uri });
      return 'shared';
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safe;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return 'downloaded';
  }
};
