import { t, L, LANGS, LOCALE, setLang, getLang } from './i18n.js';
import * as S from './store.js';
import { icon, esc, $, $$, toast, img, srcset, leaflet, tiles, reveal } from './ui.js';

const app = $('#app');
const fmt = (eur, exact) => S.money(eur, S.prefs.cur, { locale: LOCALE[getLang()], exact });
// main currency (hryvnia by default) with euro next to it
const fmt2 = eur => S.prefs.cur === 'EUR' ? fmt(eur) : `${fmt(eur)} <span class="eur">${S.money(eur, 'EUR', { locale: LOCALE[getLang()] })}</span>`;
const cityName = id => { const c = S.city(id); return c ? L(c.name) : id; };
const countryName = code => { const c = S.country(code); return c ? L(c.name) : code; };
const dateFmt = (s, o = { day: 'numeric', month: 'short' }) => new Date(s + 'T12:00:00').toLocaleDateString(LOCALE[getLang()], o);
const cover = l => (l.photos[0] || {}).url || '';

/* ---------- Router ---------- */
function parse() {
  const h = location.hash.slice(1) || '/';
  const [path, qs] = h.split('?');
  return { parts: path.split('/').filter(Boolean), q: Object.fromEntries(new URLSearchParams(qs || '')) };
}
export const go = (hash) => { if (location.hash === hash) route(); else location.hash = hash; };
let cleanup = [];
async function route() {
  cleanup.forEach(f => f()); cleanup = [];
  document.body.classList.remove('has-mbook');
  const { parts, q } = parse();
  const [p0, p1, p2] = parts;
  const render = async () => {
    if (!p0) return home();
    if (p0 === 'search') return search(q);
    if (p0 === 'l' && p1) return listingPage(p1, q);
    if (p0 === 'book' && p1) return bookPage(p1, q);
    if (p0 === 'booking' && p1) return confirmation(p1);
    if (p0 === 'favorites') return favorites();
    if (p0 === 'trips') return trips();
    if (p0 === 'owners') return owners();
    if (p0 === 'support') return support();
    if (p0 === 'admin') { const m = await import('./admin.js'); return m.admin(app, p1, p2, q, { go, refreshChrome: chrome }); }
    return notFound();
  };
  const run = async () => { await render(); chrome(); reveal(app); };
  if (booted && document.startViewTransition && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches) { const vt = document.startViewTransition(run); vt.ready.catch(() => { }); vt.finished.catch(() => { }); await vt.updateCallbackDone.catch(() => { }); } else await run();
  booted = true;
  window.scrollTo({ top: 0, behavior: 'instant' });
}
let booted = false;
function setMeta(title, desc) {
  document.title = title ? `${title} | EuroDim` : 'EuroDim, оренда житла в Європі та Україні';
  if (desc) $('meta[name="description"]').setAttribute('content', desc);
}

/* ---------- Chrome: header, tabbar, footer ---------- */
function chrome() {
  const { parts } = parse(); const p0 = parts[0] || '';
  const on = k => (p0 === k ? 'on' : '');
  $('#hdr').innerHTML = `
  ${S.state.isDraft ? `<div class="draft-bar"><div class="wrap"><span>${icon('info', 'sm')} ${t('misc.draft')}</span><a class="btn btn-sm btn-ghost" href="#/admin/publish">${t('misc.publish')}</a></div></div>` : ''}
  <div class="wrap hdr-in">
    <a class="logo" href="#/" aria-label="EuroDim"><img src="brand/logo-mark.svg" alt="" width="34" height="34"><span>Euro<b>Dim</b></span></a>
    <nav class="nav" aria-label="main">
      <a href="#/search" class="${on('search')}">${t('nav.search')}</a>
      <a href="#/search?view=map" class="">${t('nav.map')}</a>
      <a href="#/owners" class="${on('owners')}">${t('nav.owners')}</a>
      <a href="#/support" class="${on('support')}">${t('nav.support')}</a>
    </nav>
    <div class="hdr-tools">
      <select class="pill-select" id="langSel" aria-label="${t('misc.lang')}">${LANGS.map(l => `<option value="${l.code}" ${l.code === getLang() ? 'selected' : ''}>${l.short}</option>`).join('')}</select>
      <select class="pill-select" id="curSel" aria-label="${t('misc.cur')}">${Object.keys(S.cat().settings.rates).map(c => `<option ${c === S.prefs.cur ? 'selected' : ''}>${c}</option>`).join('')}</select>
      <a class="icon-btn hide-m" href="#/trips" title="${t('nav.trips')}">${icon('user')}</a>
      <a class="icon-btn" href="#/favorites" title="${t('nav.favorites')}">${icon('heart')}${S.favList().length ? `<span class="badge-dot">${S.favList().length}</span>` : ''}</a>
    </div>
  </div>`;
  $('#langSel').onchange = e => { S.prefs.lang = e.target.value; S.savePrefs(); setLang(S.prefs.lang); route(); };
  $('#curSel').onchange = e => { S.prefs.cur = e.target.value; S.savePrefs(); route(); };
  $('#tabbar').innerHTML = `
    <a href="#/" class="${on('')}">${icon('home')}<span>${t('nav.home')}</span></a>
    <a href="#/search" class="${on('search')}">${icon('search')}<span>${t('nav.search')}</span></a>
    <a href="#/favorites" class="${on('favorites')}">${icon('heart')}<span>${t('nav.favorites')}</span></a>
    <a href="#/trips" class="${on('trips')}">${icon('key')}<span>${t('nav.trips')}</span></a>
    <a href="#/support" class="${on('support')}">${icon('chat')}<span>${t('nav.support')}</span></a>`;
  const year = new Date().getFullYear();
  $('#ftr').innerHTML = p0 === 'admin' ? '' : `<div class="wrap">
    <div class="ftr-grid">
      <div><a class="logo" href="#/"><img src="brand/logo-mark.svg" alt="" width="30" height="30"><span>Euro<b>Dim</b></span></a><p style="margin-top:12px;max-width:34ch">${t('ftr.about')}</p></div>
      <div><h4>${t('ftr.guests')}</h4><a href="#/search">${t('nav.search')}</a><a href="#/favorites">${t('nav.favorites')}</a><a href="#/trips">${t('nav.trips')}</a><a href="#/support">${t('nav.support')}</a></div>
      <div><h4>${t('ftr.hosts')}</h4><a href="#/owners">${t('nav.owners')}</a><a href="#/admin">${t('nav.admin')}</a><a href="brand/">${t('ftr.brand')}</a></div>
      <div><h4>${t('nav.support')}</h4>${contactLinks()}<h4 style="margin-top:14px">${t('misc.lang')}</h4>${LANGS.map(l => `<a href="#" data-lang="${l.code}">${l.label}</a>`).join('')}</div>
    </div>
    <p class="xs muted" style="margin-top:28px">© ${year} EuroDim. ${t('ftr.rights')} ${t('ftr.photos')}. <span id="installBox"></span></p>
  </div>`;
  $$('#ftr [data-lang]').forEach(a => a.onclick = e => { e.preventDefault(); S.prefs.lang = a.dataset.lang; S.savePrefs(); setLang(a.dataset.lang); route(); });
  tgFab();
  if (deferredInstall && $('#installBox')) { $('#installBox').innerHTML = `<button class="btn btn-sm btn-ghost">${t('misc.install')}</button>`; $('#installBox button').onclick = () => deferredInstall.prompt(); }
}
let deferredInstall = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; chrome(); });
addEventListener('scroll', () => $('#hdr').classList.toggle('scrolled', scrollY > 8), { passive: true });

function contactLinks() {
  const c = S.cat().settings.contacts || {};
  return [c.telegram && `<a target="_blank" rel="noopener" href="https://t.me/${esc(c.telegram.replace('@', ''))}">Telegram: @${esc(c.telegram.replace('@', ''))}${c.manager ? ` (${esc(c.manager)})` : ''}</a>`,
    c.email && `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`,
    c.whatsapp && `<a target="_blank" rel="noopener" href="https://wa.me/${esc(c.whatsapp.replace(/\D/g, ''))}">WhatsApp</a>`,
    c.phone && `<a href="tel:${esc(c.phone)}">${esc(c.phone)}</a>`].filter(Boolean).join('');
}
function tgFab() {
  const c = S.cat().settings.contacts || {}; let el = $('#tgFab');
  const show = c.telegram && parse().parts[0] !== 'admin';
  if (!show) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('a'); el.id = 'tgFab'; el.className = 'tg-fab'; el.target = '_blank'; el.rel = 'noopener'; document.body.appendChild(el); }
  el.href = `https://t.me/${c.telegram.replace('@', '')}`;
  el.setAttribute('aria-label', t('contact.manager', { n: c.manager || '' }));
  el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.9 4.3 18.7 19.4c-.2 1-.9 1.3-1.7.8l-4.8-3.5-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.9 8.9-8c.4-.3-.1-.5-.6-.2l-11 6.9-4.7-1.5c-1-.3-1-1 .2-1.5L20.6 3c.9-.3 1.6.2 1.3 1.3Z"/></svg><span>${t('contact.manager', { n: esc(c.manager || '') })}</span>`;
}

/* ---------- Components ---------- */
function card(l) {
  const ph = l.photos.slice(0, 5);
  const fav = S.isFav(l.id);
  const price = `<b>${fmt(l.priceNight)}</b> <span class="eur">${S.money(l.priceNight, 'EUR', { locale: LOCALE[getLang()] })}</span> <span class="muted">${t('card.night')}</span>`;
  return `<a class="card reveal" href="#/l/${l.id}" data-id="${l.id}" data-i="0">
    <div class="ph">
      <img src="${img(ph[0]?.url, 640, 540)}" srcset="${srcset(ph[0]?.url, [400, 640, 900])}" sizes="(max-width:600px) 80vw, 320px" alt="${esc(L(l.title))}" loading="lazy" decoding="async">
      ${l.longTerm ? `<span class="tag">${t('f.long')}</span>` : ''}
      <button class="fav ${fav ? 'on' : ''}" data-fav="${l.id}" aria-label="${t('l.save')}">${icon('heart')}</button>
      ${ph.length > 1 ? `<button class="nav-ph l" data-step="-1" aria-label="prev">${icon('chevL', 'sm')}</button><button class="nav-ph r" data-step="1" aria-label="next">${icon('chevR', 'sm')}</button>
      <div class="dots">${ph.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>` : ''}
    </div>
    <div class="meta">
      <div class="row1"><span>${esc(cityName(l.city))}, ${esc(countryName(l.country))}</span>${l.rating ? `<span class="rating">${icon('star', 'sm')} ${l.rating.toFixed(2)}</span>` : `<span class="rating muted">${t('card.new')}</span>`}</div>
      <div class="t">${esc(L(l.title))}</div>
      <div class="facts">${t('type.' + l.type)} · ${l.area} м² · ${t('card.guests', { n: l.guests })}</div>
      <div class="price">${price}${l.longTerm && l.priceMonth ? `<div class="muted xs">${fmt(l.priceMonth)} ${t('card.month')}</div>` : ''}</div>
    </div>
  </a>`;
}
function bindCards(root) {
  $$('[data-fav]', root).forEach(b => b.onclick = e => { e.preventDefault(); e.stopPropagation(); const on = S.toggleFav(b.dataset.fav); b.classList.toggle('on', on); chrome(); toast(on ? t('l.saved') : '✓'); });
  $$('.card [data-step]', root).forEach(b => b.onclick = e => {
    e.preventDefault(); e.stopPropagation();
    const c = b.closest('.card'); const l = S.listing(c.dataset.id); const ph = l.photos.slice(0, 5);
    let i = (+c.dataset.i + +b.dataset.step + ph.length) % ph.length; c.dataset.i = i;
    const im = $('img', c); im.removeAttribute('srcset'); im.src = img(ph[i].url, 640, 540);
    $$('.dots i', c).forEach((d, k) => d.classList.toggle('on', k === i));
  });
}
function rail(title, sub, items, more) {
  if (!items.length) return '';
  return `<section class="section"><div class="wrap">
    <div class="sec-head reveal"><div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${more ? `<a class="btn btn-text" href="${more}">${t('sec.seeAll')} ${icon('chevR', 'sm')}</a>` : ''}</div>
    <div class="rail">${items.map(card).join('')}</div></div></section>`;
}
function searchBar(q = {}) {
  const cs = S.countries();
  const opts = cs.map(c => `<optgroup label="${c.flag} ${esc(L(c.name))}"><option value="c:${c.code}" ${q.country === c.code && !q.city ? 'selected' : ''}>${esc(L(c.name))}, ${t('s.anyCity').toLowerCase()}</option>${c.cities.filter(x => x.active !== false).map(x => `<option value="${x.id}" ${q.city === x.id ? 'selected' : ''}>${esc(L(x.name))}</option>`).join('')}</optgroup>`).join('');
  return `<form class="search" id="searchForm" role="search">
    <div class="seg where"><label for="sWhere">${t('s.where')}</label><select id="sWhere"><option value="">${t('s.anyCountry')}</option>${opts}</select></div>
    <div class="seg"><label for="sIn">${t('s.checkin')}</label><input id="sIn" type="date" min="${S.today()}" value="${q.in || ''}"></div>
    <div class="seg"><label for="sOut">${t('s.checkout')}</label><input id="sOut" type="date" min="${S.addDays(S.today(), 1)}" value="${q.out || ''}"></div>
    <div class="seg"><label for="sG">${t('s.guests')}</label><select id="sG">${[1, 2, 3, 4, 5, 6, 7, 8, 10].map(n => `<option ${+q.g === n ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <button class="btn btn-primary go" type="submit">${icon('search')} <span>${t('s.search')}</span></button>
  </form>`;
}
function bindSearch(extra = {}) {
  const f = $('#searchForm'); if (!f) return;
  $('#sIn').onchange = () => { const v = $('#sIn').value; if (v) { $('#sOut').min = S.addDays(v, 1); if (!$('#sOut').value || $('#sOut').value <= v) $('#sOut').value = S.addDays(v, 3); } };
  f.onsubmit = e => {
    e.preventDefault(); const w = $('#sWhere').value; const p = new URLSearchParams();
    if (w.startsWith('c:')) p.set('country', w.slice(2)); else if (w) { p.set('city', w); p.set('country', S.city(w).country); }
    if ($('#sIn').value) p.set('in', $('#sIn').value); if ($('#sOut').value) p.set('out', $('#sOut').value);
    if (+$('#sG').value > 1) p.set('g', $('#sG').value);
    for (const k in extra) if (extra[k]) p.set(k, extra[k]);
    go('#/search?' + p.toString());
  };
}
async function mapWith(el, items, { zoom, center } = {}) {
  const Lf = await leaflet(); if (!document.body.contains(el)) return;
  const m = Lf.map(el, { scrollWheelZoom: false, zoomControl: true }); tiles(Lf, m);
  const pts = [];
  items.forEach(l => {
    const ic = Lf.divIcon({ className: '', html: `<span class="mk">${fmt(l.priceNight)}</span>`, iconSize: [0, 0] });
    const mk = Lf.marker([l.lat, l.lng], { icon: ic }).addTo(m);
    mk.bindPopup(`<a class="pop" href="#/l/${l.id}"><img src="${img(cover(l), 480, 280)}" alt=""><div><b>${esc(L(l.title))}</b><br>${esc(cityName(l.city))} · ${fmt2(l.priceNight)} ${t('card.night')}</div></a>`);
    pts.push([l.lat, l.lng]);
  });
  if (center) m.setView(center, zoom || 13); else if (pts.length) m.fitBounds(pts, { padding: [40, 40], maxZoom: 13 }); else m.setView([50, 15], 4);
  cleanup.push(() => m.remove());
  return m;
}

/* ---------- Home ---------- */
function home() {
  setMeta(null, t('hero.sub'));
  const all = S.listings();
  const seenC = new Set(); const rec = all.filter(l => !seenC.has(l.country) && seenC.add(l.country)).slice(0, 10);
  const long = all.filter(l => l.longTerm).slice(0, 14);
  app.innerHTML = `
  <section class="hero"><div class="wrap">
    <div class="hero-row">
      <div><h1 class="reveal">${t('hero.title')}</h1><p class="lead reveal">${t('hero.sub')}</p></div>
      <div class="trust reveal"><span>${icon('shield', 'sm')} ${t('trust.1')}</span><span>${icon('chat', 'sm')} ${t('trust.2')}</span><span>${icon('key', 'sm')} ${t('trust.3')}</span></div>
    </div>
    ${searchBar()}
    <div class="chips" style="margin-top:18px">${S.countries().map(c => `<a class="chip" href="#/search?country=${c.code}">${c.flag} ${esc(L(c.name))}</a>`).join('')}</div>
  </div></section>
  ${rail(t('sec.recommended'), t('sec.recommendedSub'), rec, '#/search')}
  ${rail(t('sec.long'), t('sec.longSub'), long, '#/search?long=1')}
  <section class="section"><div class="wrap">
    <div class="sec-head reveal"><div><h2>${t('sec.all')}</h2><p>${t('sec.objects', { n: all.length })}</p></div><a class="btn btn-text" href="#/search">${t('sec.seeAll')} ${icon('chevR', 'sm')}</a></div>
    <div class="grid">${all.slice(0, 12).map(card).join('')}</div>
    <p style="text-align:center;margin-top:22px"><a class="btn btn-ghost btn-lg" href="#/search">${t('sec.seeAll')} (${all.length})</a></p>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="sec-head reveal"><div><h2>${t('sec.map')}</h2><p>${t('sec.mapSub')}</p></div><a class="btn btn-text" href="#/search?view=map">${t('r.map')} ${icon('chevR', 'sm')}</a></div>
    <div class="map reveal" id="homeMap"></div>
  </div></section>
  <section class="section"><div class="wrap split">
    <div class="panel owner-cta reveal">
      <svg class="ill" viewBox="0 0 64 64"><path d="M14 31.5 32 16l18 15.5M19.5 29v18.5h25V29" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>
      <h2>${t('owners.title')}</h2><p style="margin-top:10px;max-width:46ch">${t('owners.text')}</p>
      <ul class="list-check">${['o.b1', 'o.b3', 'o.b4'].map(k => `<li>${icon('check', 'sm')} ${t(k)}</li>`).join('')}</ul>
      <a class="btn btn-accent" href="#/owners">${t('owners.cta')}</a>
    </div>
    <div class="panel support-cta reveal">
      <div class="avatar" style="background:#fff;margin-bottom:14px">${icon('chat')}</div>
      <h2>${t('support.title')}</h2><p style="margin-top:10px">${t('support.text')}</p>
      <div class="send-row" style="margin-top:8px">${S.cat().settings.contacts?.telegram ? `<a class="btn btn-primary" target="_blank" rel="noopener" href="https://t.me/${esc(S.cat().settings.contacts.telegram.replace('@', ''))}">${icon('send', 'sm')} ${t('contact.manager', { n: esc(S.cat().settings.contacts.manager || '') })}</a>` : ''}${S.cat().settings.contacts?.email ? `<a class="btn btn-ghost" href="mailto:${esc(S.cat().settings.contacts.email)}">${icon('mail', 'sm')} ${esc(S.cat().settings.contacts.email)}</a>` : ''}</div>
    </div>
  </div></section>`;
  bindSearch(); bindCards(app);
  mapWith($('#homeMap'), all);
}

/* ---------- Search ---------- */
function search(q) {
  const view = q.view || 'list';
  let items = S.listings();
  if (q.country) items = items.filter(l => l.country === q.country);
  if (q.city) items = items.filter(l => l.city === q.city);
  if (q.type) items = items.filter(l => l.type === q.type);
  if (q.long) items = items.filter(l => l.longTerm);
  if (q.max) items = items.filter(l => l.priceNight <= +q.max);
  if (q.g) items = items.filter(l => l.guests >= +q.g);
  if (q.in && q.out) items = items.filter(l => S.isAvailable(l, q.in, q.out));
  const sort = q.sort || 'rec';
  const sorters = { rec: (a, b) => a.id.localeCompare(b.id), priceAsc: (a, b) => a.priceNight - b.priceNight, priceDesc: (a, b) => b.priceNight - a.priceNight, rating: (a, b) => (b.rating || 0) - (a.rating || 0) };
  items.sort(sorters[sort] || sorters.rec);
  const where = q.city ? cityName(q.city) : q.country ? countryName(q.country) : t('s.anyCountry');
  setMeta(`${t('r.title')}: ${where}`, `${t('r.title')} ${where}. ${t('hero.sub')}`);
  const link = patch => { const p = { ...q, ...patch }; Object.keys(p).forEach(k => (p[k] === '' || p[k] == null) && delete p[k]); return '#/search?' + new URLSearchParams(p).toString(); };
  app.innerHTML = `<div class="wrap" style="padding-top:18px">
    ${searchBar(q)}
    <div class="toolbar">
      <div class="chips">${['', 'apartment', 'studio', 'house'].map(ty => `<a class="chip ${(q.type || '') === ty ? 'on' : ''}" href="${link({ type: ty })}">${t(ty ? 'type.' + ty : 'type.all')}</a>`).join('')}
        <a class="chip ${q.long ? 'on' : ''}" href="${link({ long: q.long ? '' : '1' })}">${icon('calendar', 'sm')} ${t('f.long')}</a></div>
      <span class="grow"></span>
      <select class="pill-select" id="maxSel" aria-label="${t('f.price')}"><option value="">${t('f.price')}</option>${[40, 55, 80, 100, 150].map(v => `<option value="${v}" ${+q.max === v ? 'selected' : ''}>≤ ${fmt(v)}</option>`).join('')}</select>
      <select class="pill-select" id="sortSel" aria-label="${t('f.sort')}">${['rec', 'priceAsc', 'priceDesc'].map(s => `<option value="${s}" ${sort === s ? 'selected' : ''}>${t('sort.' + s)}</option>`).join('')}</select>
      <a class="btn btn-sm btn-ghost" href="${link({ view: view === 'map' ? 'list' : 'map' })}">${icon(view === 'map' ? 'list' : 'map', 'sm')} ${t(view === 'map' ? 'r.list' : 'r.map')}</a>
    </div>
    <h1 style="font-size:24px;margin-bottom:16px">${esc(where)} <span class="muted" style="font-weight:500">· ${t('r.count', { n: items.length })}</span></h1>
    <div class="results ${view === 'map' ? '' : 'nomap'}">
      ${view === 'map' ? '<div class="map tall" id="resMap"></div>' : ''}
      <div>${items.length ? `<div class="grid">${items.map(card).join('')}</div>` : `<div class="empty">${icon('search')}<p>${t('r.none')}</p><a class="btn btn-ghost" href="#/search">${t('f.reset')}</a></div>`}</div>
    </div></div>`;
  bindSearch({ type: q.type, long: q.long, sort: q.sort, max: q.max, view: q.view });
  bindCards(app);
  $('#sortSel').onchange = e => go(link({ sort: e.target.value }));
  $('#maxSel').onchange = e => go(link({ max: e.target.value }));
  if (view === 'map') mapWith($('#resMap'), items);
}

/* ---------- Listing ---------- */
const DOW = () => { const base = new Date('2026-11-30T12:00:00'); return [...Array(7)].map((_, i) => { const d = new Date(base); d.setDate(d.getDate() + i); return d.toLocaleDateString(LOCALE[getLang()], { weekday: 'short' }); }); };
export function monthGrid(year, month, cls) {
  const first = new Date(year, month, 1, 12); const days = new Date(year, month + 1, 0).getDate();
  const offset = (first.getDay() + 6) % 7; let html = DOW().map(d => `<div class="dow">${d}</div>`).join('');
  html += '<div></div>'.repeat(offset);
  for (let d = 1; d <= days; d++) { const s = S.iso(new Date(year, month, d, 12)); html += `<button type="button" class="d ${cls(s)}" data-d="${s}">${d}</button>`; }
  return `<div><h4>${first.toLocaleDateString(LOCALE[getLang()], { month: 'long', year: 'numeric' })}</h4><div class="cal-grid">${html}</div></div>`;
}
function listingPage(id, q) {
  const l = S.listing(id);
  if (!l || (l.status !== 'published' && !S.state.isDraft)) return notFound();
  const title = L(l.title); setMeta(title, L(l.description).slice(0, 155));
  const st = { in: q.in || '', out: q.out || '', g: +q.g || 2, extras: [] };
  const ph = l.photos; const city = S.city(l.city);
  const cats = [...new Set(ph.map(p => p.cat))];
  const fav = S.isFav(l.id);
  const ldjson = { '@context': 'https://schema.org', '@type': 'Accommodation', name: title, description: L(l.description), image: ph.map(p => img(p.url, 1200)), address: { '@type': 'PostalAddress', addressLocality: L(city?.name), addressCountry: l.country }, geo: { '@type': 'GeoCoordinates', latitude: l.lat, longitude: l.lng }, numberOfRooms: l.rooms, floorSize: { '@type': 'QuantitativeValue', value: l.area, unitCode: 'MTK' } };
  app.innerHTML = `<div class="wrap">
    <div class="l-head">
      <div><h1>${esc(title)}</h1>
        <div class="l-sub">${l.rating ? `<span>${icon('star', 'sm')} ${l.rating.toFixed(2)} · ${l.reviews?.length || 0} ${t('l.reviews').toLowerCase()}</span>` : `<span>${icon('spark', 'sm')} ${t('card.new')}</span>`}<span>${icon('pin', 'sm')} ${esc(L(city?.name))}, ${esc(countryName(l.country))}</span><span>${t('l.center', { d: l.distanceCenter })}</span></div></div>
      <div class="row"><button class="btn btn-ghost btn-sm" id="shareBtn">${icon('share', 'sm')} ${t('l.share')}</button><button class="btn btn-ghost btn-sm fav ${fav ? 'on' : ''}" id="favBtn">${icon('heart', 'sm')} <span>${t(fav ? 'l.saved' : 'l.save')}</span></button></div>
    </div>
    <div class="gallery">${ph.slice(0, 5).map((p, i) => `<button class="g${i}" data-open="${i}" aria-label="${t('cat.' + p.cat)}"><img src="${img(p.url, i ? 600 : 1200, i ? 440 : 900)}" ${i ? 'loading="lazy"' : 'fetchpriority="high"'} alt="${esc(t('cat.' + p.cat))}"></button>`).join('')}
      <button class="btn btn-sm btn-ghost all" data-open="0">${icon('grid', 'sm')} ${t('l.all')} (${ph.length})</button></div>
    <div class="l-body">
      <div>
        <div class="l-block"><div class="facts-row">
          <div class="fact"><b>${l.area} м²</b><span>${t('l.area')}</span></div>
          <div class="fact"><b>${l.rooms}</b><span>${t('l.rooms')}</span></div>
          <div class="fact"><b>${l.bedrooms}</b><span>${t('l.bedrooms')}</span></div>
          <div class="fact"><b>${l.guests}</b><span>${t('l.guests')}</span></div></div></div>
        <div class="l-block"><h2>${t('l.about')}</h2><p style="color:var(--ink-2);font-size:16.5px;max-width:68ch">${esc(L(l.description))}</p>
          <p class="small muted" style="display:flex;gap:8px;align-items:center">${icon('key', 'sm')} ${t('l.selfCheckin')}</p></div>
        <div class="l-block"><h2>${t('l.all')}</h2>
          <div class="cat-row">${cats.map(c => `<button class="chip" data-cat="${c}">${t('cat.' + c)} · ${ph.filter(p => p.cat === c).length}</button>`).join('')}</div>
          <div class="ph-grid" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">${ph.map((p, i) => `<button class="ph-item" data-open="${i}" style="padding:0"><img src="${img(p.url, 360, 270)}" loading="lazy" alt="${esc(t('cat.' + p.cat))}"><div class="xs" style="padding:6px 8px;text-align:left">${esc(L(p.caption) || t('cat.' + p.cat))}</div></button>`).join('')}</div></div>
        <div class="l-block"><h2>${t('l.video')}</h2>${videoBlock(l.video)}</div>
        <div class="l-block"><h2>${t('l.amen')}</h2><div class="amen">${l.amenities.map(a => `<div>${icon(a)} ${t('am.' + a)}</div>`).join('')}</div></div>
        <div class="l-block"><h2>${t('l.cal')}</h2><div class="cal" id="cal"></div>
          <div class="legend"><span>${t('l.free')}: 12</span><span style="text-decoration:line-through">${t('l.busy')}: 12</span></div></div>
        <div class="l-block"><h2>${t('l.loc')}</h2><p class="muted small">${t('l.addressAfter')} ${t('l.center', { d: l.distanceCenter })}.</p>
          <div class="map" id="lMap" style="height:340px"></div>
          <a class="btn btn-ghost btn-sm" style="margin-top:12px" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lng}">${icon('map', 'sm')} ${t('l.maps')}</a></div>
        <div class="l-block"><h2>${t('l.rules')}</h2>
          <dl class="kv"><dt>${t('l.in')}</dt><dd>${esc(l.checkIn)}</dd><dt>${t('l.out')}</dt><dd>${esc(l.checkOut)}</dd><dt>${t('l.minN', { n: l.minNights || 1 })}</dt><dd>${esc(L(l.rules))}</dd><dt>${t('l.cancel')}</dt><dd>${t('cancel.' + (l.cancellation || 'flexible'))}</dd></dl></div>
        <div class="l-block" style="border:0"><h2>${l.rating ? `${icon('star')} ${l.rating.toFixed(2)} · ` : ''}${t('l.reviews')}</h2>
          ${(l.reviews || []).length ? '' : `<p class="muted">${t('l.noReviews')}</p>`}<div class="reviews">${(l.reviews || []).map(r => `<div class="review"><div class="who"><div class="avatar">${esc(r.name[0])}</div><div><b>${esc(r.name)}</b><div class="xs muted">${dateFmt(r.date, { month: 'long', year: 'numeric' })}</div></div></div><p style="margin:0">${esc(r.text)}</p></div>`).join('')}</div></div>
      </div>
      <aside><div class="bookbox" id="bookbox"></div></aside>
    </div></div>
    <div class="mobile-book" id="mbook"></div>
    <script type="application/ld+json">${JSON.stringify(ldjson).replace(/</g, '\\u003c')}</script>`;
  document.body.classList.add('has-mbook');
  const busy = S.busyDates(l); const td = S.today();
  const now = new Date();
  const calCls = s => { let c = s < td ? 'past' : busy.has(s) ? 'busy' : 'free'; if (s === td) c += ' today'; if (s === st.in || s === st.out) c += ' sel'; else if (st.in && st.out && s > st.in && s < st.out) c += ' range'; return c; };
  const drawCal = () => { $('#cal').innerHTML = monthGrid(now.getFullYear(), now.getMonth(), calCls) + monthGrid(now.getFullYear(), now.getMonth() + 1, calCls); };
  drawCal();
  $('#cal').onclick = e => { const b = e.target.closest('.d.free'); if (!b) return; const d = b.dataset.d;
    if (!st.in || st.out || d <= st.in) { st.in = d; st.out = ''; } else st.out = d; drawCal(); drawBox(); };
  const drawBox = () => {
    const qt = S.quote(l, st.in, st.out, st.extras, st.g);
    const extrasHtml = S.cat().settings.extras.map(x => `<label class="check"><input type="checkbox" value="${x.id}" ${st.extras.includes(x.id) ? 'checked' : ''}> ${esc(L(x.name))} <span class="muted" style="margin-left:auto">${fmt2(x.price)}${x.per === 'night' ? ' / ' + t('card.night') : ''}</span></label>`).join('');
    $('#bookbox').innerHTML = `
      <div class="row"><span class="pr">${fmt2(l.priceNight)}</span><span class="muted">${t('card.night')}</span></div>${l.priceMonth ? `<div class="small muted">${fmt2(l.priceMonth)} / ${t('card.month')}</div>` : ''}
      <div class="dates">
        <div class="field"><label for="bIn">${t('s.checkin')}</label><input id="bIn" type="date" min="${td}" value="${st.in}"></div>
        <div class="field"><label for="bOut">${t('s.checkout')}</label><input id="bOut" type="date" min="${st.in ? S.addDays(st.in, 1) : td}" value="${st.out}"></div>
        <div class="field full"><label for="bG">${t('s.guests')}</label><select id="bG">${[...Array(l.guests)].map((_, i) => `<option ${st.g === i + 1 ? 'selected' : ''}>${i + 1}</option>`).join('')}</select></div>
      </div>
      <details ${st.extras.length ? 'open' : ''}><summary class="small" style="cursor:pointer;margin:6px 0">${t('p.extras')}</summary><div style="display:grid;gap:8px;margin-top:8px" id="bEx">${extrasHtml}</div></details>
      ${qt.nights > 0 && !qt.error ? `<div class="breakdown">
        <div><span>${qt.monthly ? t('p.month') + ` (${qt.nights})` : t('p.nights', { p: fmt(l.priceNight), n: qt.nights })}</span><span>${fmt(qt.base)}</span></div>
        ${qt.discount ? `<div class="disc"><span>${t(qt.discLabel)}</span><span>−${fmt(qt.discount)}</span></div>` : ''}
        ${qt.cleaning ? `<div><span>${t('p.clean')}</span><span>${fmt(qt.cleaning)}</span></div>` : ''}
        ${qt.extras ? `<div><span>${t('p.extras')}</span><span>${fmt(qt.extras)}</span></div>` : ''}
        <div><span>${t('p.service')}</span><span>${fmt(qt.fee)}</span></div>
        <div class="tot"><span>${t('p.total')}</span><span>${fmt2(qt.total)}</span></div></div>` : `<p class="small ${qt.error && qt.error !== 'p.select' ? 'warn' : 'muted'}" style="margin:12px 0 0">${t(qt.error || 'p.select', { n: qt.min })}</p>`}
      <button class="btn btn-primary btn-block btn-lg" id="bGo" style="margin-top:16px" ${qt.ok ? '' : 'disabled'}>${t('l.book')}</button>
      <p class="xs muted" style="text-align:center;margin:10px 0 0">${t('cancel.' + (l.cancellation || 'flexible'))}</p>`;
    $('#mbook').innerHTML = `<div><b>${qt.ok ? fmt2(qt.total) : fmt2(l.priceNight)}</b> <span class="muted small">${qt.ok ? t('p.total').toLowerCase() : t('card.night')}</span>${qt.ok ? `<div class="xs muted">${dateFmt(st.in)} · ${dateFmt(st.out)}</div>` : ''}</div>
      <button class="btn btn-primary" id="mGo">${qt.ok ? t('l.book') : t('s.addDates')}</button>`;
    $('#bIn').onchange = e => { st.in = e.target.value; if (st.out && st.out <= st.in) st.out = ''; drawBox(); drawCal(); };
    $('#bOut').onchange = e => { st.out = e.target.value; drawBox(); drawCal(); };
    $('#bG').onchange = e => { st.g = +e.target.value; };
    $$('#bEx input').forEach(i => i.onchange = () => { st.extras = $$('#bEx input:checked').map(x => x.value); drawBox(); });
    const goBook = () => go(`#/book/${l.id}?in=${st.in}&out=${st.out}&g=${st.g}&x=${st.extras.join(',')}`);
    $('#bGo').onclick = goBook;
    $('#mGo').onclick = () => qt.ok ? goBook() : $('#bookbox').scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  drawBox();
  $$('[data-open]').forEach(b => b.onclick = () => lightbox(ph, +b.dataset.open));
  $$('[data-cat]').forEach(b => b.onclick = () => { const i = ph.findIndex(p => p.cat === b.dataset.cat); lightbox(ph, i, b.dataset.cat); });
  $('#favBtn').onclick = () => { const on = S.toggleFav(l.id); $('#favBtn').classList.toggle('on', on); $('#favBtn span').textContent = t(on ? 'l.saved' : 'l.save'); chrome(); };
  $('#shareBtn').onclick = async () => { const url = location.href; try { if (navigator.share) await navigator.share({ title, url }); else { await navigator.clipboard.writeText(url); toast(t('l.copied')); } } catch { } };
  mapWith($('#lMap'), [l], { center: [l.lat, l.lng], zoom: 14 });
}
function videoBlock(v) {
  if (!v) return `<div class="note">${icon('play', 'sm')} ${t('l.noVideo')}</div>`;
  const yt = v.match(/(?:youtu\.be\/|v=|shorts\/)([\w-]{11})/);
  if (yt) return `<div style="aspect-ratio:16/9;border-radius:var(--r-lg);overflow:hidden"><iframe src="https://www.youtube-nocookie.com/embed/${yt[1]}" style="width:100%;height:100%;border:0" allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowfullscreen loading="lazy" title="video"></iframe></div>`;
  return `<video src="${esc(v)}" controls playsinline preload="metadata" style="width:100%;border-radius:var(--r-lg);background:#000"></video>`;
}
function lightbox(all, start = 0, catSel = 'all') {
  let list = catSel === 'all' ? all : all.filter(p => p.cat === catSel); let i = Math.max(0, catSel === 'all' ? start : list.indexOf(all[start]));
  const cats = ['all', ...new Set(all.map(p => p.cat))];
  const el = document.createElement('div'); el.className = 'lb'; el.setAttribute('role', 'dialog');
  const draw = () => {
    const p = list[i];
    el.innerHTML = `<div class="lb-top"><div class="lb-tabs">${cats.map(c => `<button data-c="${c}" class="${c === catSel ? 'on' : ''}">${t('cat.' + c)}</button>`).join('')}</div><span class="small" style="opacity:.7;flex:none">${i + 1} ${t('misc.of')} ${list.length}</span><button class="x" aria-label="${t('misc.close')}">${icon('x')}</button></div>
      <div class="lb-stage"><img src="${img(p.url, 1800)}" alt="${esc(t('cat.' + p.cat))}">${list.length > 1 ? `<button class="lb-nav l" aria-label="prev">${icon('chevL')}</button><button class="lb-nav r" aria-label="next">${icon('chevR')}</button>` : ''}</div>
      <div class="lb-cap">${esc(L(p.caption) || t('cat.' + p.cat))}</div>`;
    $('.x', el).onclick = close;
    $$('.lb-tabs button', el).forEach(b => b.onclick = () => { catSel = b.dataset.c; list = catSel === 'all' ? all : all.filter(p => p.cat === catSel); i = 0; draw(); });
    const l = $('.lb-nav.l', el), r = $('.lb-nav.r', el);
    if (l) { l.onclick = () => { i = (i - 1 + list.length) % list.length; draw(); }; r.onclick = () => { i = (i + 1) % list.length; draw(); }; }
  };
  const key = e => { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') { i = (i + 1) % list.length; draw(); } if (e.key === 'ArrowLeft') { i = (i - 1 + list.length) % list.length; draw(); } };
  let x0 = null; el.addEventListener('touchstart', e => x0 = e.touches[0].clientX, { passive: true });
  el.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) { i = (i + (dx < 0 ? 1 : -1) + list.length) % list.length; draw(); } x0 = null; });
  function close() { el.remove(); removeEventListener('keydown', key); document.body.style.overflow = ''; }
  addEventListener('keydown', key); document.body.style.overflow = 'hidden';
  document.body.appendChild(el); draw();
  cleanup.push(close);
}

/* ---------- Booking flow ---------- */
function bookPage(id, q) {
  const l = S.listing(id); if (!l) return notFound();
  const extras = (q.x || '').split(',').filter(Boolean);
  const qt = S.quote(l, q.in, q.out, extras, +q.g);
  setMeta(t('b.title'));
  if (!qt.ok) { go(`#/l/${id}`); return; }
  const st = { step: 1, data: { name: '', email: '', phone: '', msgr: 'telegram', comment: '' }, method: 'card' };
  const draw = () => {
    app.innerHTML = `<div class="wrap" style="max-width:1100px">
      <a class="btn btn-text" href="#/l/${l.id}" style="margin-top:14px;padding-left:0">${icon('chevL', 'sm')} ${t('misc.back')}</a>
      <h1 style="font-size:32px">${t('b.title')}</h1>
      <div class="steps">${['b.s1', 'b.s2', 'b.s3'].map((k, i) => `<div class="step ${st.step === i + 1 ? 'on' : st.step > i + 1 ? 'done' : ''}"><i>${st.step > i + 1 ? '✓' : i + 1}</i>${t(k)}</div>`).join('')}</div>
      <div class="bk"><div class="panel" id="bkMain"></div>
      <aside class="panel" style="padding:22px">
        <div class="mini"><img src="${img(cover(l), 240, 200)}" alt=""><div><b>${esc(L(l.title))}</b><div class="small muted">${esc(cityName(l.city))}, ${esc(countryName(l.country))}</div></div></div>
        <dl class="kv" style="grid-template-columns:110px 1fr;margin:16px 0"><dt>${t('b.dates')}</dt><dd>${dateFmt(q.in)} · ${dateFmt(q.out, { day: 'numeric', month: 'short', year: 'numeric' })}</dd><dt>${t('b.guests')}</dt><dd>${q.g || 1}</dd></dl>
        <div class="breakdown">
          <div><span>${qt.monthly ? t('p.month') + ` (${qt.nights})` : t('p.nights', { p: fmt(l.priceNight), n: qt.nights })}</span><span>${fmt(qt.base)}</span></div>
          ${qt.discount ? `<div class="disc"><span>${t(qt.discLabel)}</span><span>−${fmt(qt.discount)}</span></div>` : ''}
          ${qt.cleaning ? `<div><span>${t('p.clean')}</span><span>${fmt(qt.cleaning)}</span></div>` : ''}
          ${qt.extras ? `<div><span>${t('p.extras')}</span><span>${fmt(qt.extras)}</span></div>` : ''}
          <div><span>${t('p.service')}</span><span>${fmt(qt.fee)}</span></div>
          <div class="tot"><span>${t('p.total')}</span><span>${fmt2(qt.total)}</span></div></div>
        <p class="xs muted" style="margin-top:14px">${t('cancel.' + (l.cancellation || 'flexible'))}</p>
      </aside></div></div>`;
    const m = $('#bkMain');
    if (st.step === 1) {
      const d = st.data;
      m.innerHTML = `<h2 style="margin-bottom:16px">${t('b.s1')}</h2><form id="f1" class="form-grid" novalidate>
        <div class="field full"><label>${t('b.name')} *</label><input class="input" name="name" required autocomplete="name" value="${esc(d.name)}"></div>
        <div class="field"><label>${t('b.email')} *</label><input class="input" name="email" type="email" required autocomplete="email" value="${esc(d.email)}"></div>
        <div class="field"><label>${t('b.phone')} *</label><input class="input" name="phone" type="tel" required autocomplete="tel" value="${esc(d.phone)}"></div>
        <div class="field full"><label>${t('b.msgr')}</label><select class="select" name="msgr">${['telegram', 'whatsapp', 'email'].map(x => `<option value="${x}" ${d.msgr === x ? 'selected' : ''}>${x === 'email' ? 'Email' : x[0].toUpperCase() + x.slice(1)}</option>`).join('')}</select></div>
        <div class="field full"><label>${t('b.comment')}</label><textarea class="textarea" name="comment">${esc(d.comment)}</textarea></div>
        <label class="check full"><input type="checkbox" name="agree" required> ${t('b.agree')}</label>
        <p class="warn full hidden" id="f1err">${t('b.req')}</p>
        <div class="full"><button class="btn btn-primary btn-lg">${t('b.next')}</button></div></form>`;
      $('#f1').onsubmit = e => { e.preventDefault(); const f = e.target; const v = Object.fromEntries(new FormData(f));
        if (!v.name?.trim() || !/^\S+@\S+\.\S+$/.test(v.email || '') || (v.phone || '').replace(/\D/g, '').length < 7 || !v.agree) { $('#f1err').classList.remove('hidden'); return; }
        st.data = v; st.step = 2; draw(); };
    } else if (st.step === 2) {
      const methods = [['apple', 'apple', 'pm.apple'], ['google', 'wallet', 'pm.google'], ['card', 'card', 'pm.card'], ['bank', 'bank', 'pm.bank']];
      m.innerHTML = `<h2 style="margin-bottom:6px">${t('b.method')}</h2><div class="demo-note" style="margin:12px 0 16px">${icon('lock', 'sm')} ${t('b.test')}</div>
        <div class="pay-methods">${methods.map(([v, ic, k]) => `<label class="pm"><input type="radio" name="pm" value="${v}" ${st.method === v ? 'checked' : ''}> ${icon(ic)} <span>${t(k)}</span>${v === 'card' ? '<span class="logos"><span class="lg">VISA</span><span class="lg">MC</span></span>' : ''}</label>`).join('')}</div>
        <div id="pmExtra" style="margin-top:14px"></div>
        <p class="warn hidden" id="payErr"></p>
        <div class="row" style="margin-top:18px"><button class="btn btn-ghost" id="back">${t('b.back')}</button><button class="btn btn-primary btn-lg" id="pay">${t('b.pay', { s: fmt(qt.total) })}</button></div>`;
      const extra = () => { $('#pmExtra').innerHTML = st.method === 'card' ? `<div class="form-grid"><div class="field full"><label>${t('b.card')}</label><input class="input" value="4242 4242 4242 4242" readonly></div><div class="field"><label>${t('b.exp')}</label><input class="input" value="12 / 30" readonly></div><div class="field"><label>${t('b.cvc')}</label><input class="input" value="123" readonly></div></div>` : st.method === 'bank' ? `<p class="note">${t('b.bankNote')}</p>` : ''; };
      extra();
      $$('input[name=pm]').forEach(r => r.onchange = () => { st.method = r.value; extra(); });
      $('#back').onclick = () => { st.step = 1; draw(); };
      $('#pay').onclick = () => {
        $('#pay').disabled = true; $('#pay').textContent = '…';
        setTimeout(() => {
          const r = S.createBooking({ listingId: l.id, checkIn: q.in, checkOut: q.out, guests: +q.g || 1, extras, guest: st.data, method: st.method, amount: qt.total, nights: qt.nights, fee: qt.fee, cleaning: qt.cleaning, currency: 'EUR', lang: getLang() });
          if (r.error) { $('#payErr').textContent = t(r.error); $('#payErr').classList.remove('hidden'); $('#pay').disabled = false; $('#pay').textContent = t('b.pay', { s: fmt(qt.total) }); return; }
          go('#/booking/' + r.booking.code);
        }, 900);
      };
    }
  };
  draw();
}
function confirmation(code) {
  const b = S.booking(code); if (!b) return notFound();
  const l = S.listing(b.listingId); const city = S.city(l.city);
  setMeta(t('b.ok'));
  const maps = `https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lng}`;
  const address = l.address || `${L(city?.name)}, ${countryName(l.country)} (${l.lat}, ${l.lng})`;
  const instr = L(l.instructions);
  const hoursTo = (new Date(b.checkIn + 'T' + (l.checkIn || '15:00')) - new Date()) / 36e5;
  const pinVisible = hoursTo <= 24 && b.paid;
  const pin = S.pins()[code];
  const msg = `EuroDim ${t('b.code')}: ${code}\n${L(l.title)}\n${t('b.dates')}: ${b.checkIn} · ${b.checkOut}\n${t('b.addr')}: ${address}\n${maps}\n${t('b.instr')}: ${instr}`;
  app.innerHTML = `<div class="wrap" style="max-width:860px">
    <div class="confirm-hero"><div class="ok">${icon('check', 'lg')}</div><h1 style="font-size:32px">${t(b.paid ? 'b.ok' : 'b.pending')}</h1><p class="muted">${t('b.okSub', { e: esc(b.guest.email) })}</p>${b.test ? `<span class="status wait">${t('b.test')}</span>` : ''}</div>
    <div class="panel" style="margin-top:22px">
      <div class="mini"><img src="${img(cover(l), 240, 200)}" alt=""><div><b>${esc(L(l.title))}</b><div class="small muted">${esc(L(city?.name))}, ${esc(countryName(l.country))}</div></div><span class="spacer"></span><span class="status ${b.paid ? 'ok' : 'wait'}">${t(b.paid ? 'b.paid' : 'b.pending')}</span></div>
      <dl class="kv" style="margin-top:18px">
        <dt>${t('b.code')}</dt><dd><b>${code}</b></dd>
        <dt>${t('b.dates')}</dt><dd>${dateFmt(b.checkIn, { day: 'numeric', month: 'long' })}, ${l.checkIn} · ${dateFmt(b.checkOut, { day: 'numeric', month: 'long', year: 'numeric' })}, ${l.checkOut}</dd>
        <dt>${t('b.guests')}</dt><dd>${b.guests}</dd>
        <dt>${t('p.total')}</dt><dd>${fmt2(b.amount)}</dd>
        <dt>${t('b.addr')}</dt><dd>${esc(address)}<br><a class="btn btn-text" style="padding-left:0" href="${maps}" target="_blank" rel="noopener">${icon('map', 'sm')} ${t('l.maps')}</a></dd>
        <dt>${t('b.instr')}</dt><dd>${esc(instr)}</dd>
        <dt>${t('b.pin')}</dt><dd id="pinBox">${pinVisible ? `<span class="pin">${pin}</span>` : `<p class="small muted" style="margin:0 0 8px">${t('b.pinLater')}</p>${b.test ? `<button class="btn btn-sm btn-ghost" id="pinTest">${icon('lock', 'sm')} ${t('b.pinTest')}</button>` : ''}`}</dd>
      </dl>
    </div>
    <div class="panel" style="margin-top:16px"><h3 style="margin-bottom:12px">${t('b.steps')}</h3>
      <ul class="list-check" style="margin:0 0 18px">${['b.st1', 'b.st2', 'b.st3'].map(k => `<li>${icon('check', 'sm')} ${t(k)}</li>`).join('')}</ul>
      <h3 style="margin-bottom:12px">${t('b.send')}</h3>
      <div class="send-row">
        <a class="btn btn-ghost" href="mailto:${esc(b.guest.email)}?subject=${encodeURIComponent('EuroDim ' + code)}&body=${encodeURIComponent(msg)}">${icon('mail', 'sm')} Email</a>
        <a class="btn btn-ghost" target="_blank" rel="noopener" href="https://t.me/share/url?url=${encodeURIComponent(maps)}&text=${encodeURIComponent(msg)}">${icon('send', 'sm')} Telegram</a>
        <a class="btn btn-ghost" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}">${icon('chat', 'sm')} WhatsApp</a>
      </div></div>
    <p style="text-align:center;margin-top:20px"><a class="btn btn-text" href="#/trips">${t('b.trips')} ${icon('chevR', 'sm')}</a></p></div>`;
  const pt = $('#pinTest'); if (pt) pt.onclick = () => { $('#pinBox').innerHTML = `<span class="pin">${pin}</span>`; };
}

/* ---------- Simple pages ---------- */
function favorites() {
  setMeta(t('fav.title'));
  const items = S.favList().map(S.listing).filter(Boolean);
  app.innerHTML = `<div class="wrap" style="padding-top:24px"><h1 style="font-size:32px;margin-bottom:20px">${t('fav.title')}</h1>
    ${items.length ? `<div class="grid">${items.map(card).join('')}</div>` : `<div class="empty">${icon('heart')}<p>${t('fav.empty')}</p><a class="btn btn-primary" href="#/search">${t('nav.search')}</a></div>`}</div>`;
  bindCards(app);
}
function trips() {
  setMeta(t('nav.trips'));
  const list = S.myTrips();
  app.innerHTML = `<div class="wrap" style="padding-top:24px;max-width:900px"><h1 style="font-size:32px;margin-bottom:20px">${t('nav.trips')}</h1>
    ${list.length ? list.map(b => { const l = S.listing(b.listingId); return `<a class="panel mini reveal" style="margin-bottom:12px;padding:16px" href="#/booking/${b.code}"><img src="${img(cover(l), 240, 200)}" alt=""><div><b>${esc(L(l.title))}</b><div class="small muted">${dateFmt(b.checkIn)} · ${dateFmt(b.checkOut)} · ${b.code}</div></div><span class="spacer"></span><span class="status ${b.paid ? 'ok' : 'wait'}">${t(b.paid ? 'b.paid' : 'b.pending')}</span></a>`; }).join('')
    : `<div class="empty">${icon('key')}<p>${t('trips.empty')}</p><a class="btn btn-primary" href="#/search">${t('nav.search')}</a></div>`}</div>`;
}
function owners() {
  setMeta(t('o.title'), t('o.lead'));
  const cs = S.countries();
  app.innerHTML = `<div class="wrap" style="padding-top:24px">
    <div class="split">
      <div class="reveal"><h1 style="max-width:16ch">${t('o.title')}</h1><p class="lead" style="font-size:18px;color:var(--ink-2);margin-top:14px;max-width:48ch">${t('o.lead')}</p>
        <ul class="list-check" style="font-size:16px">${['o.b1', 'o.b2', 'o.b3', 'o.b4'].map(k => `<li>${icon('check', 'sm')} ${t(k)}</li>`).join('')}</ul>
        <h3 style="margin:26px 0 12px">${t('o.how')}</h3>
        <div class="stats" style="grid-template-columns:repeat(3,1fr)">${['o.h1', 'o.h2', 'o.h3'].map((k, i) => `<div class="stat"><b>0${i + 1}</b><span>${t(k)}</span></div>`).join('')}</div>
      </div>
      <form class="panel reveal" id="ownerForm"><h2 style="margin-bottom:16px">${t('o.form')}</h2><div class="form-grid">
        <div class="field full"><label>${t('b.name')} *</label><input class="input" name="name" required></div>
        <div class="field"><label>${t('b.email')} *</label><input class="input" type="email" name="email" required></div>
        <div class="field"><label>${t('b.phone')}</label><input class="input" type="tel" name="phone"></div>
        <div class="field"><label>${t('o.city')}</label><select class="select" name="city">${cs.flatMap(c => c.cities.map(x => `<option>${esc(L(x.name))}, ${esc(L(c.name))}</option>`)).join('')}</select></div>
        <div class="field"><label>${t('o.count')}</label><select class="select" name="count"><option>1</option><option>2-5</option><option>6-20</option><option>20+</option></select></div>
        <div class="field full"><label>${t('b.comment')}</label><textarea class="textarea" name="comment"></textarea></div>
        <div class="full"><button class="btn btn-primary btn-lg">${t('o.send')}</button></div></div></form>
    </div></div>`;
  $('#ownerForm').onsubmit = e => { e.preventDefault(); const v = Object.fromEntries(new FormData(e.target)); if (!v.name || !/^\S+@\S+\.\S+$/.test(v.email)) return toast(t('b.req')); S.addLead({ type: 'owner', ...v }); e.target.innerHTML = `<div class="confirm-hero"><div class="ok">${icon('check', 'lg')}</div><h2>${t('o.thanks')}</h2></div>`; };
}
function support() {
  setMeta(t('sup.title'), t('sup.lead'));
  const c = S.cat().settings.contacts;
  const ch = [c.telegram && `<a class="btn btn-primary" target="_blank" rel="noopener" href="https://t.me/${esc(c.telegram.replace('@', ''))}">${icon('send', 'sm')} ${t('contact.manager', { n: esc(c.manager || '') })}</a>`,
    c.whatsapp && `<a class="btn btn-ghost" target="_blank" rel="noopener" href="https://wa.me/${esc(c.whatsapp.replace(/\D/g, ''))}">${icon('chat', 'sm')} WhatsApp</a>`,
    c.email && `<a class="btn btn-ghost" href="mailto:${esc(c.email)}">${icon('mail', 'sm')} ${esc(c.email)}</a>`,
    c.phone && `<a class="btn btn-ghost" href="tel:${esc(c.phone)}">${icon('phone', 'sm')} ${esc(c.phone)}</a>`].filter(Boolean);
  app.innerHTML = `<div class="wrap" style="padding-top:24px"><div class="split">
    <div class="reveal"><h1>${t('sup.title')}</h1><p style="font-size:18px;color:var(--ink-2);margin-top:12px">${t('sup.lead')}</p>
      <div class="send-row" style="margin:16px 0 30px">${ch.length ? ch.join('') : `<span class="note">${t('sup.soon')}</span>`}</div>
      <h2 style="margin-bottom:14px">${t('sup.faq')}</h2>
      <div class="faq">${[1, 2, 3, 4].map(i => `<details><summary>${t('faq.q' + i)}</summary><p>${t('faq.a' + i)}</p></details>`).join('')}</div></div>
    <form class="panel reveal" id="supForm" style="align-self:start"><h2 style="margin-bottom:16px">${t('sup.write')}</h2><div class="form-grid">
      <div class="field full"><label>${t('b.name')}</label><input class="input" name="name"></div>
      <div class="field full"><label>${t('b.email')} *</label><input class="input" type="email" name="email" required></div>
      <div class="field full"><label>${t('sup.msg')} *</label><textarea class="textarea" name="message" required></textarea></div>
      <div class="full"><button class="btn btn-primary">${t('sup.sendBtn')}</button></div></div></form>
  </div></div>`;
  $('#supForm').onsubmit = e => { e.preventDefault(); const v = Object.fromEntries(new FormData(e.target)); if (!/^\S+@\S+\.\S+$/.test(v.email) || !v.message) return toast(t('b.req')); S.addLead({ type: 'support', ...v }); e.target.reset(); toast(t('sup.sent')); };
}
function notFound() {
  setMeta(t('misc.notFound'));
  app.innerHTML = `<div class="wrap empty" style="padding:100px 20px"><h1 style="font-size:64px;color:var(--brand)">404</h1><p>${t('misc.notFound')}</p><a class="btn btn-primary" href="#/">${t('misc.home')}</a></div>`;
}

/* ---------- Boot ---------- */
(async function boot() {
  setLang(S.prefs.lang || 'uk');
  try { await S.loadCatalog(); } catch (e) { app.innerHTML = '<div class="wrap empty">Не вдалося завантажити дані. Оновіть сторінку.</div>'; console.error(e); return; }
  addEventListener('hashchange', route);
  route();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
})();
export { route, chrome };
