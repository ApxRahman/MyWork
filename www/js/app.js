'use strict';
/* Router, delegasi klik, siklus hidup aplikasi, hook Android (tombol back, status bar) */

const App = {
  route: { name: 'home', id: null },
  lastKey: '',

  parse() {
    const h = (location.hash || '#/').replace(/^#/, '');
    const p = h.split('/').filter(Boolean);
    if (p[0] === 'kasus') return p[1] ? { name: 'case', id: p[1] } : { name: 'cases' };
    if (p[0] === 'klien') return p[1] ? { name: 'client', id: p[1] } : { name: 'clients' };
    if (p[0] === 'pengaturan') return { name: 'settings' };
    if (p[0] === 'template' && p[1]) return { name: 'template', id: p[1] };
    return { name: 'home' };
  },

  navKey(name) {
    return { home: 'home', cases: 'cases', case: 'cases', clients: 'clients', client: 'clients', settings: 'settings', template: 'settings' }[name];
  },

  go(hash) {
    if (location.hash === hash) this.render(); else location.hash = hash;
  },

  render() {
    this.route = this.parse();
    const r = this.route;
    const key = r.name + ':' + (r.id || '');
    const keepScroll = key === this.lastKey ? window.scrollY : 0;
    this.lastKey = key;
    let html = '';
    try {
      if (r.name === 'home') html = Views.dashboard();
      else if (r.name === 'cases') html = Views.cases();
      else if (r.name === 'case') html = Views.caseDetail(r.id);
      else if (r.name === 'clients') html = Views.clients();
      else if (r.name === 'client') html = Views.clientDetail(r.id);
      else if (r.name === 'settings') html = Views.settings();
      else if (r.name === 'template') html = Views.template(r.id);
    } catch (e) {
      console.error(e);
      html = '<div class="page"><div class="glass card"><div class="bold">Terjadi kesalahan menampilkan halaman</div><div class="small muted" style="overflow-wrap:anywhere">' + esc(e.message) + '</div><div style="margin-top:10px"><button type="button" class="btn" data-act="go-home">Ke beranda</button></div></div></div>';
    }
    $('#app').innerHTML = html;
    const nk = this.navKey(r.name);
    $$('#nav a').forEach((a) => {
      const k = a.dataset.nav;
      a.classList.toggle('on', k === nk);
      if (k === nk) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    if (r.name === 'settings') Views.afterSettings();
    if (r.name === 'cases') {
      const q = $('#case-q');
      if (q) q.addEventListener('input', () => { ViewState.casesQuery = q.value; $('#case-list').innerHTML = Views.casesList(); });
    }
    if (r.name === 'clients') {
      const q = $('#client-q');
      if (q) q.addEventListener('input', () => { ViewState.clientsQuery = q.value; $('#client-list').innerHTML = Views.clientsList(); });
    }
    window.scrollTo(0, keepScroll);
  },

  /* tombol back: tutup lapisan -> naik satu level -> keluar */
  handleBack() {
    if (UI.closeTop()) return;
    const r = this.route.name;
    if (r === 'home') {
      const A = FileOut.plugin('App');
      if (A && A.exitApp) A.exitApp();
      return;
    }
    if (r === 'case' || r === 'cases' || r === 'clients' || r === 'settings') { if (r === 'case' && history.length > 1) history.back(); else this.go(r === 'case' ? '#/kasus' : '#/'); return; }
    if (r === 'client') { this.go('#/klien'); return; }
    if (r === 'template') { this.go('#/pengaturan'); return; }
    this.go('#/');
  }
};

Actions['go-home'] = () => App.go('#/');

/* ikon navigasi */
function initNav() {
  const items = { home: ['home', 'Beranda'], cases: ['folder', 'Kasus'], clients: ['building', 'Klien'], settings: ['sliders', 'Pengaturan'] };
  $$('#nav a').forEach((a) => {
    const it = items[a.dataset.nav];
    a.innerHTML = icon(it[0], 22) + '<span>' + it[1] + '</span>';
  });
}

document.addEventListener('click', (e) => {
  const back = e.target.closest('[data-back]');
  if (back && history.length > 1) { e.preventDefault(); history.back(); return; }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = Actions[el.dataset.act];
  if (!fn) return;
  try {
    const r = fn(el.dataset, e);
    if (r && typeof r.catch === 'function') r.catch((err) => { console.error(err); UI.toast('Terjadi kesalahan: ' + err.message); });
  } catch (err) {
    console.error(err);
    UI.toast('Terjadi kesalahan: ' + err.message);
  }
});

window.addEventListener('hashchange', () => { UI.closeTop(); App.render(); });
window.addEventListener('error', (e) => { console.error(e.error || e.message); });

async function initNative() {
  const A = FileOut.plugin('App');
  if (A && A.addListener) A.addListener('backButton', () => App.handleBack());
  const SB = FileOut.plugin('StatusBar');
  if (SB) {
    try {
      await SB.setOverlaysWebView({ overlay: false });
      await SB.setStyle({ style: 'LIGHT' });
      await SB.setBackgroundColor({ color: '#E9F3FC' });
    } catch (e) { /* abaikan: bukan platform native */ }
  }
}

function boot() {
  Store.load();
  initNav();
  Wallpaper.apply();
  App.render();
  initNative();
  if (Store.loadError) UI.toast(Store.loadError);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
