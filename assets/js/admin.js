// EuroDim admin panel (Russian UI for the owner). Works on desktop and phone.
import * as S from './store.js';
import { L } from './i18n.js';
import { icon, esc, $, $$, toast, img, leaflet, tiles, resizeImage } from './ui.js';
import { monthGrid } from './app.js';

const eur = v => S.money(v, 'EUR', { locale: 'ru-RU' });
const CATS = { living: 'Гостиная', bedroom: 'Спальня', kitchen: 'Кухня', bathroom: 'Ванная', dining: 'Обеденная зона', work: 'Рабочее место', balcony: 'Балкон', exterior: 'Дом снаружи', other: 'Другое' };
const TYPES = { apartment: 'Квартира', studio: 'Студия', house: 'Дом' };
const TIERS = { budget: 'Недорого', mid: 'Средний', comfort: 'Премиум комфорт' };
const AMEN = { wifi: 'Wi‑Fi', kitchen: 'Кухня', heating: 'Отопление', selfcheckin: 'Самозаселение', tv: 'ТВ', washer: 'Стиральная машина', workspace: 'Рабочее место', balcony: 'Балкон', elevator: 'Лифт', dishwasher: 'Посудомойка', crib: 'Детская кроватка', parking: 'Парковка', petfriendly: 'Можно с животными', ac: 'Кондиционер', coffee: 'Кофемашина', pool: 'Бассейн' };
const LANGS = { uk: 'Украинский', en: 'English', cs: 'Čeština', pl: 'Polski', de: 'Deutsch' };
const preview = {}; // url -> dataURL for freshly uploaded media not yet deployed
const show = u => preview[u] || img(u, 400, 300);

let ctx;
export async function admin(app, section = 'dash', id, q, c) {
  ctx = c; document.title = 'Админка | EuroDim';
  const nav = [['dash', 'chart', 'Обзор'], ['listings', 'building', 'Объекты'], ['bookings', 'calendar', 'Бронирования'], ['clients', 'users', 'Клиенты'], ['pins', 'key', 'Инструкции и PIN'], ['geo', 'globe', 'Страны и города'], ['owners', 'user', 'Собственники'], ['leads', 'mail', 'Заявки'], ['social', 'spark', 'Соцсети'], ['settings', 'cog', 'Настройки'], ['publish', 'upload', 'Опубликовать']];
  app.innerHTML = `<div class="wrap adm"><nav class="adm-nav">${nav.map(([k, ic, n]) => `<a href="#/admin/${k}" class="${section === k || (k === 'listings' && section === 'edit') ? 'on' : ''}">${icon(ic, 'sm')} ${n}${k === 'publish' && S.state.isDraft ? ' <span class="badge-dot" style="position:static;margin-left:auto">!</span>' : ''}</a>`).join('')}</nav><div id="adm"></div></div>`;
  const el = $('#adm');
  const views = { dash, listings, edit, bookings, clients, pins, geo, owners, leads, social, settings, publish };
  (views[section] || dash)(el, id, q);
}
const changed = (msg = 'Сохранено в черновик. Нажмите «Опубликовать», чтобы изменения увидели все.') => { S.saveDraft(); ctx.refreshChrome(); toast(msg, 3200); };
const head = (title, actions = '') => `<div class="adm-head"><h1>${title}</h1><div class="row">${actions}</div></div>`;

/* ---------- Dashboard ---------- */
function dash(el) {
  const bs = S.bookings(); const ls = S.listings(true);
  const paid = bs.filter(b => b.status !== 'cancelled');
  const revenue = paid.reduce((s, b) => s + (b.amount || 0), 0);
  const fees = paid.reduce((s, b) => s + (b.fee || 0), 0);
  const commission = paid.reduce((s, b) => { const l = S.listing(b.listingId); const o = S.cat().owners.find(x => x.id === l?.owner); const pct = o?.commissionPct ?? S.cat().settings.ownerCommissionPct; return s + (b.amount - (b.fee || 0)) * pct / 100; }, 0);
  const nightsBooked = paid.reduce((s, b) => s + (b.nights || 0), 0);
  const byCountry = {}; ls.forEach(l => byCountry[l.country] = (byCountry[l.country] || 0) + 1);
  const max = Math.max(1, ...Object.values(byCountry));
  el.innerHTML = head('Обзор', `<a class="btn btn-primary" href="#/admin/edit/new">${icon('plus', 'sm')} Добавить объект</a>`) + `
    <div class="stats">
      <div class="stat"><b>${ls.length}</b><span>объектов, опубликовано ${ls.filter(l => l.status === 'published').length}</span></div>
      <div class="stat"><b>${paid.length}</b><span>бронирований, ${nightsBooked} ночей</span></div>
      <div class="stat"><b>${eur(revenue)}</b><span>оборот (тест)</span></div>
      <div class="stat"><b>${eur(fees + commission)}</b><span>доход EuroDim: сборы и комиссия</span></div>
    </div>
    <div class="split">
      <div class="fieldset"><h3>Объекты по странам</h3>${Object.entries(byCountry).sort((a, b) => b[1] - a[1]).map(([c, n]) => `<div style="margin-bottom:10px"><div class="row small"><span>${S.country(c)?.flag || ''} ${esc(L(S.country(c)?.name))}</span><span class="spacer"></span><b>${n}</b></div><div class="bar"><i style="width:${n / max * 100}%"></i></div></div>`).join('')}</div>
      <div class="fieldset"><h3>Последние бронирования</h3>${bs.length ? bs.slice(-6).reverse().map(b => `<a href="#/admin/bookings" class="row small" style="padding:8px 0;border-bottom:1px solid var(--line)"><b>${b.code}</b><span class="muted">${esc(b.guest?.name)}</span><span class="spacer"></span>${eur(b.amount)}</a>`).join('') : '<p class="muted small">Пока нет. Попробуйте забронировать любую квартиру на сайте, бронь появится здесь.</p>'}</div>
    </div>
    <div class="note">${icon('info', 'sm')} Сейчас сайт работает бесплатно на GitHub Pages. Объекты, цены и фото после кнопки «Опубликовать» видят все посетители. Бронирования, клиенты и PIN-коды пока сохраняются только в этом браузере (тестовый режим). Чтобы они приходили с любого устройства, позже подключим бесплатную базу Supabase.</div>`;
}

/* ---------- Listings ---------- */
function listings(el) {
  const ls = S.listings(true);
  el.innerHTML = head(`Объекты <span class="muted" style="font-weight:500">${ls.length}</span>`, `<a class="btn btn-primary" href="#/admin/edit/new">${icon('plus', 'sm')} Добавить</a>`) + `
    <input class="input" id="flt" placeholder="Поиск по названию или городу" style="margin-bottom:12px">
    <div class="tbl-wrap"><table class="tbl stack"><thead><tr><th></th><th>Объект</th><th>Город</th><th>Цена</th><th>Статус</th><th></th></tr></thead><tbody>
    ${ls.map(l => `<tr data-q="${esc((L(l.title) + ' ' + L(S.city(l.city)?.name)).toLowerCase())}"><td><img src="${show(l.photos[0]?.url)}" alt=""></td><td><b>${esc(L(l.title))}</b><div class="xs muted">${TYPES[l.type]} · ${l.area} м² · ${l.photos.length} фото${l.demo ? ' · демо' : ''}</div></td><td>${esc(L(S.city(l.city)?.name))}</td><td>${eur(l.priceNight)}${l.promoPct ? ` <span class="status wait">−${l.promoPct}%</span>` : ''}</td>
      <td><button class="status ${l.status === 'published' ? 'ok' : 'off'}" data-toggle="${l.id}" style="border:0">${l.status === 'published' ? 'Опубликован' : 'Скрыт'}</button></td>
      <td><div class="row"><a class="btn btn-sm btn-ghost" href="#/admin/edit/${l.id}">${icon('edit', 'sm')}</a><a class="btn btn-sm btn-ghost" href="#/l/${l.id}" target="_blank">${icon('eye', 'sm')}</a></div></td></tr>`).join('')}
    </tbody></table></div>`;
  $('#flt').oninput = e => { const v = e.target.value.toLowerCase(); $$('tr[data-q]').forEach(r => r.classList.toggle('hidden', !r.dataset.q.includes(v))); };
  $$('[data-toggle]').forEach(b => b.onclick = () => { const l = S.listing(b.dataset.toggle); l.status = l.status === 'published' ? 'hidden' : 'published'; changed(); listings(el); });
}

function blankListing() {
  const c = S.countries(true)[0]; const city = c.cities[0];
  return { id: 'ed-' + Date.now().toString(36), status: 'hidden', demo: false, bookable: true, type: 'apartment', tier: 'mid', longTerm: false, country: c.code, city: city.id,
    title: { uk: '' }, description: { uk: '' }, rooms: 2, bedrooms: 1, bathrooms: 1, guests: 3, area: 50, priceNight: 50, priceMonth: 0, cleaningFee: 25,
    discountWeek: 5, discountMonth: 15, promoPct: 0, minNights: 2, photos: [], video: '', lat: city.lat, lng: city.lng, address: '', distanceCenter: 1,
    amenities: ['wifi', 'kitchen', 'heating', 'selfcheckin'], checkIn: '15:00', checkOut: '11:00', rules: { uk: 'Без вечірок. Не палити в приміщенні. Тиша після 22:00.' },
    cancellation: 'flexible', instructions: { uk: 'Шафка з ключами біля вхідних дверей. Введіть PIN-код, візьміть ключ і закрийте шафку.' }, blocked: [], owner: S.cat().owners[0]?.id || '', rating: 5, reviews: [], createdAt: S.today() };
}

/* ---------- Edit listing ---------- */
function edit(el, id) {
  const isNew = id === 'new';
  const orig = isNew ? null : S.listing(id);
  if (!isNew && !orig) { el.innerHTML = '<p>Объект не найден.</p>'; return; }
  const l = structuredClone(orig || blankListing());
  let lang = 'uk';
  const cs = S.countries(true);
  const cityOpts = () => cs.find(c => c.code === l.country)?.cities.map(x => `<option value="${x.id}" ${x.id === l.city ? 'selected' : ''}>${esc(L(x.name))}</option>`).join('') || '';
  el.innerHTML = head(isNew ? 'Новый объект' : esc(L(l.title)), `<a class="btn btn-ghost btn-sm" href="#/admin/listings">${icon('chevL', 'sm')} К списку</a>${isNew ? '' : `<a class="btn btn-ghost btn-sm" href="#/l/${l.id}" target="_blank">${icon('eye', 'sm')} На сайте</a>`}`) + `
  <form id="ef" autocomplete="off">
    <div class="fieldset"><h3>Основное</h3><div class="form-grid">
      <div class="field"><label>Тип</label><select class="select" name="type">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}" ${l.type === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <div class="field"><label>Категория на главной</label><select class="select" name="tier">${Object.entries(TIERS).map(([k, v]) => `<option value="${k}" ${l.tier === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <div class="field"><label>Страна</label><select class="select" name="country">${cs.map(c => `<option value="${c.code}" ${c.code === l.country ? 'selected' : ''}>${c.flag} ${esc(L(c.name))}</option>`).join('')}</select></div>
      <div class="field"><label>Город <a class="xs" href="#/admin/geo">+ добавить город</a></label><select class="select" name="city" id="citySel">${cityOpts()}</select></div>
      <div class="field"><label>Собственник</label><select class="select" name="owner">${S.cat().owners.map(o => `<option value="${o.id}" ${o.id === l.owner ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select></div>
      <div class="field"><label>Статус</label><select class="select" name="status"><option value="published" ${l.status === 'published' ? 'selected' : ''}>Опубликован</option><option value="hidden" ${l.status !== 'published' ? 'selected' : ''}>Скрыт</option></select></div>
      <label class="check"><input type="checkbox" name="longTerm" ${l.longTerm ? 'checked' : ''}> Подходит для долгого проживания</label>
      <label class="check"><input type="checkbox" name="demo" ${l.demo ? 'checked' : ''}> Демо-объект (бронирование только в тестовом режиме)</label>
    </div></div>

    <div class="fieldset"><h3>Название и описание</h3>
      <div class="chips" id="langTabs" style="margin-bottom:12px">${Object.entries(LANGS).map(([k, v]) => `<button type="button" class="chip ${k === lang ? 'on' : ''}" data-lang="${k}">${v}${l.title[k] ? ' ✓' : ''}</button>`).join('')}</div>
      <p class="xs muted" style="margin-top:-4px">Главный язык украинский. Если другой язык не заполнен, сайт покажет украинский или английский текст.</p>
      <div class="form-grid">
        <div class="field full"><label>Название</label><input class="input" id="tTitle" maxlength="90"></div>
        <div class="field full"><label>Описание</label><textarea class="textarea" id="tDesc" style="min-height:140px"></textarea></div>
        <div class="field full"><label>Правила проживания</label><input class="input" id="tRules"></div>
        <div class="field full"><label>Инструкция по заселению (видит только гость после брони)</label><textarea class="textarea" id="tInstr"></textarea></div>
      </div></div>

    <div class="fieldset"><h3>Фото ${l.photos.length ? `<span class="muted xs">${l.photos.length}</span>` : ''}</h3>
      <p class="xs muted">Первое фото станет обложкой. Для каждого фото выберите комнату, так гости смогут смотреть отдельно спальни, кухню, ванную.</p>
      <div class="ph-grid" id="phs"></div>
      <label class="drop" id="drop" style="margin-top:12px">${icon('upload')}<br><b>Загрузить фото</b><br><span class="xs">можно сразу несколько, с компьютера или телефона</span><input type="file" accept="image/*" multiple hidden id="phIn"></label>
      <div class="row" style="margin-top:10px"><input class="input" id="phUrl" placeholder="или вставьте ссылку на фото" style="flex:1"><button type="button" class="btn btn-ghost btn-sm" id="phAdd">Добавить</button></div>
    </div>

    <div class="fieldset"><h3>Видеообзор</h3><div class="form-grid">
      <div class="field full"><label>Ссылка на YouTube (или на видеофайл)</label><input class="input" name="video" value="${esc(l.video)}" placeholder="https://youtube.com/..."></div>
      <label class="drop full" style="padding:14px">${icon('upload', 'sm')} Загрузить видеофайл (до 50 МБ, нужно подключение GitHub в настройках)<input type="file" accept="video/*" hidden id="vIn"></label>
    </div></div>

    <div class="fieldset"><h3>Параметры</h3><div class="form-grid">
      ${num('area', 'Площадь, м²', l.area)}${num('rooms', 'Комнат', l.rooms)}${num('bedrooms', 'Спален', l.bedrooms)}${num('bathrooms', 'Ванных', l.bathrooms)}${num('guests', 'Максимум гостей', l.guests)}${num('distanceCenter', 'До центра, км', l.distanceCenter, 0.1)}
      <div class="field"><label>Заселение с</label><input class="input" type="time" name="checkIn" value="${esc(l.checkIn)}"></div>
      <div class="field"><label>Выселение до</label><input class="input" type="time" name="checkOut" value="${esc(l.checkOut)}"></div>
      <div class="field full"><label>Удобства</label><div class="chips" style="flex-wrap:wrap">${Object.entries(AMEN).map(([k, v]) => `<label class="chip ${l.amenities.includes(k) ? 'on' : ''}"><input type="checkbox" name="am" value="${k}" ${l.amenities.includes(k) ? 'checked' : ''} hidden> ${icon(k, 'sm')} ${v}</label>`).join('')}</div></div>
    </div></div>

    <div class="fieldset"><h3>Цены и скидки (в евро)</h3><div class="form-grid">
      ${num('priceNight', 'Цена за ночь, €', l.priceNight)}${num('priceMonth', 'Цена за месяц, € (0, если нет)', l.priceMonth)}<p class="xs muted full" style="margin:-4px 0 0" id="uahHint"></p>
      ${num('cleaningFee', 'Уборка за бронь', l.cleaningFee)}${num('minNights', 'Минимум ночей', l.minNights)}
      ${num('discountWeek', 'Скидка от 7 ночей, %', l.discountWeek)}${num('promoPct', 'Акция на всё, %', l.promoPct || 0)}
      <div class="field"><label>Условия отмены</label><select class="select" name="cancellation">${[['flexible', 'Гибкие: бесплатно за 24 ч'], ['moderate', 'Средние: бесплатно за 5 дней'], ['strict', 'Строгие: 50% за 14 дней']].map(([k, v]) => `<option value="${k}" ${l.cancellation === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
    </div></div>

    <div class="fieldset"><h3>Адрес и карта</h3><div class="form-grid">
      <div class="field full"><label>Точный адрес (гость видит только после подтверждённой брони)</label><input class="input" name="address" value="${esc(l.address)}" placeholder="Улица, дом, квартира"></div>
      ${num('lat', 'Широта', l.lat, 0.00001)}${num('lng', 'Долгота', l.lng, 0.00001)}
      <div class="full"><p class="xs muted" style="margin:0 0 6px">Нажмите на карту, чтобы поставить точку. Или вставьте координаты из Google Maps (правый клик по месту, первые цифры).</p><div class="pickmap" id="pick"></div></div>
    </div></div>

    <div class="fieldset"><h3>Доступность</h3><p class="xs muted">Нажмите на день, чтобы закрыть или открыть его для брони. Синие дни заняты бронированиями.</p>
      <div class="row" style="margin-bottom:10px"><button type="button" class="btn btn-sm btn-ghost" id="calPrev">${icon('chevL', 'sm')}</button><button type="button" class="btn btn-sm btn-ghost" id="calNext">${icon('chevR', 'sm')}</button></div>
      <div class="cal adm-cal" id="acal"></div></div>

    <div class="save-bar">${isNew ? '' : `<button type="button" class="btn btn-ghost" id="del" style="color:var(--danger)">${icon('trash', 'sm')} Удалить</button><span class="spacer"></span>`}
      <button type="submit" class="btn btn-primary btn-lg">${icon('check', 'sm')} Сохранить</button></div>
  </form>`;

  // multilingual fields
  const loadLang = () => { $('#tTitle').value = l.title[lang] || ''; $('#tDesc').value = l.description[lang] || ''; $('#tRules').value = (l.rules || {})[lang] || ''; $('#tInstr').value = (l.instructions || {})[lang] || ''; };
  const keepLang = () => { const put = (o, k, v) => { if (v.trim()) o[k] = v.trim(); else delete o[k]; }; l.rules = l.rules || {}; l.instructions = l.instructions || {};
    put(l.title, lang, $('#tTitle').value); put(l.description, lang, $('#tDesc').value); put(l.rules, lang, $('#tRules').value); put(l.instructions, lang, $('#tInstr').value); };
  loadLang();
  const uahHint = () => { const r = S.cat().settings.rates.UAH || 1; const n = +$('[name=priceNight]').value || 0, m = +$('[name=priceMonth]').value || 0;
    $('#uahHint').textContent = `На сайте покажется: ${S.money(n, 'UAH')} за ночь${m ? `, ${S.money(m, 'UAH')} за месяц` : ''} (курс ${r} грн за 1 €, меняется в «Настройках»)`; };
  uahHint(); $('[name=priceNight]').oninput = uahHint; $('[name=priceMonth]').oninput = uahHint;
  $$('#langTabs [data-lang]').forEach(b => b.onclick = () => { keepLang(); lang = b.dataset.lang; $$('#langTabs .chip').forEach(x => x.classList.toggle('on', x === b)); loadLang(); });
  $$('label.chip input[name=am]').forEach(i => i.onchange = () => i.parentElement.classList.toggle('on', i.checked));
  $('[name=country]').onchange = e => { l.country = e.target.value; const c = cs.find(x => x.code === l.country); l.city = c.cities[0]?.id; $('#citySel').innerHTML = cityOpts(); const ct = c.cities[0]; if (ct) setPoint(ct.lat, ct.lng, 12); };
  $('#citySel').onchange = e => { l.city = e.target.value; const ct = S.city(l.city); if (ct) setPoint(ct.lat, ct.lng, 12); };

  // photos
  const drawPh = () => {
    $('#phs').innerHTML = l.photos.map((p, i) => `<div class="ph-item" data-i="${i}"><img src="${show(p.url)}" alt="">${i ? `<button type="button" class="mv" data-mv="${i}" title="Сделать обложкой">★</button>` : '<span class="tag" style="top:6px;left:6px;font-size:11px">Обложка</span>'}<button type="button" class="rm" data-rm="${i}" title="Удалить">×</button>
      <select data-cat="${i}">${Object.entries(CATS).map(([k, v]) => `<option value="${k}" ${p.cat === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>`).join('');
    $$('[data-rm]').forEach(b => b.onclick = () => { l.photos.splice(+b.dataset.rm, 1); drawPh(); });
    $$('[data-mv]').forEach(b => b.onclick = () => { const [p] = l.photos.splice(+b.dataset.mv, 1); l.photos.unshift(p); drawPh(); });
    $$('[data-cat]').forEach(s => s.onchange = () => { l.photos[+s.dataset.cat].cat = s.value; });
  };
  drawPh();
  const addFiles = async files => {
    for (const f of files) {
      if (!f.type.startsWith('image/')) continue;
      toast('Обрабатываю фото…', 1200);
      const data = await resizeImage(f, 1600, 0.82);
      const gh = S.gh();
      if (gh.token) {
        try { const path = `media/${l.id}-${Date.now().toString(36)}.jpg`; await ghPut(path, data.split(',')[1], `Фото для ${l.id}`); preview[path] = data; l.photos.push({ url: path, cat: 'living' }); }
        catch (e) { toast('Не удалось загрузить в GitHub: ' + e.message, 5000); }
      } else l.photos.push({ url: data, cat: 'living' });
      drawPh();
    }
  };
  $('#phIn').onchange = e => addFiles([...e.target.files]);
  const drop = $('#drop');
  drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); }; drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); addFiles([...e.dataTransfer.files]); };
  $('#phAdd').onclick = () => { const u = $('#phUrl').value.trim(); if (/^https?:\/\//.test(u)) { l.photos.push({ url: u, cat: 'living' }); $('#phUrl').value = ''; drawPh(); } };
  $('#vIn').onchange = async e => {
    const f = e.target.files[0]; if (!f) return; const gh = S.gh();
    if (!gh.token) return toast('Сначала подключите GitHub в «Настройках», или вставьте ссылку на YouTube.', 5000);
    if (f.size > 50e6) return toast('Файл больше 50 МБ. Загрузите видео на YouTube и вставьте ссылку.', 5000);
    toast('Загружаю видео, подождите…', 4000);
    const b64 = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result.split(',')[1]); fr.readAsDataURL(f); });
    try { const ext = (f.name.split('.').pop() || 'mp4').toLowerCase(); const path = `media/${l.id}-video.${ext}`; await ghPut(path, b64, `Видео для ${l.id}`); $('[name=video]').value = path; toast('Видео загружено'); }
    catch (err) { toast('Ошибка загрузки: ' + err.message, 5000); }
  };

  // map picker
  let pm, mk;
  const setPoint = (lat, lng, z) => { $('[name=lat]').value = (+lat).toFixed(5); $('[name=lng]').value = (+lng).toFixed(5); if (pm) { mk.setLatLng([lat, lng]); pm.setView([lat, lng], z || pm.getZoom()); } };
  leaflet().then(Lf => { if (!$('#pick')) return; pm = Lf.map('pick').setView([l.lat, l.lng], 13); tiles(Lf, pm); mk = Lf.marker([l.lat, l.lng], { draggable: true }).addTo(pm);
    pm.on('click', e => setPoint(e.latlng.lat, e.latlng.lng)); mk.on('dragend', () => { const p = mk.getLatLng(); setPoint(p.lat, p.lng); }); });
  ['lat', 'lng'].forEach(n => $(`[name=${n}]`).onchange = () => setPoint($('[name=lat]').value, $('[name=lng]').value));

  // availability
  let mOff = 0; const blocked = new Set(l.blocked || []);
  const booked = new Set(); S.bookings().filter(b => b.listingId === l.id && b.status !== 'cancelled').forEach(b => S.nightsList(b.checkIn, b.checkOut).forEach(d => booked.add(d)));
  const drawCal = () => { const n = new Date(); const td = S.today(); const cls = s => s < td ? 'past' : booked.has(s) ? 'booked' : blocked.has(s) ? 'busy' : 'free';
    $('#acal').innerHTML = monthGrid(n.getFullYear(), n.getMonth() + mOff, cls) + monthGrid(n.getFullYear(), n.getMonth() + mOff + 1, cls); };
  drawCal();
  $('#acal').onclick = e => { const b = e.target.closest('.d.free, .d.busy'); if (!b) return; const d = b.dataset.d; blocked.has(d) ? blocked.delete(d) : blocked.add(d); drawCal(); };
  $('#calPrev').onclick = () => { if (mOff > 0) { mOff--; drawCal(); } }; $('#calNext').onclick = () => { mOff++; drawCal(); };

  // save
  $('#ef').onsubmit = e => {
    e.preventDefault(); keepLang();
    const f = new FormData(e.target);
    if (!l.title.uk && !Object.keys(l.title).length) return toast('Заполните название (хотя бы на одном языке)');
    if (!l.photos.length) return toast('Добавьте хотя бы одно фото');
    for (const k of ['type', 'tier', 'country', 'city', 'owner', 'status', 'checkIn', 'checkOut', 'cancellation', 'address', 'video']) l[k] = f.get(k) ?? l[k];
    for (const k of ['area', 'rooms', 'bedrooms', 'bathrooms', 'guests', 'distanceCenter', 'priceNight', 'priceMonth', 'cleaningFee', 'minNights', 'discountWeek', 'promoPct', 'lat', 'lng']) l[k] = +f.get(k) || 0;
    l.longTerm = f.get('longTerm') === 'on'; l.demo = f.get('demo') === 'on'; l.bookable = !l.demo;
    l.amenities = f.getAll('am'); l.blocked = [...blocked].sort();
    l.photos = l.photos.map(p => ({ url: p.url, cat: p.cat }));
    const arr = S.cat().listings; const i = arr.findIndex(x => x.id === l.id);
    if (i >= 0) arr[i] = l; else arr.unshift(l);
    if (l.photos.some(p => p.url.startsWith('data:'))) toast('Фото сохранены в браузере. Подключите GitHub в настройках, чтобы опубликовать их.', 4000);
    if (!S.saveDraft()) return toast('Браузеру не хватает памяти для фото. Подключите GitHub в «Настройках», тогда фото будут загружаться сразу на сайт.', 7000);
    changed(); ctx.go('#/admin/listings');
  };
  const del = $('#del'); if (del) del.onclick = () => { if (!confirm('Удалить объект навсегда?')) return; S.cat().listings = S.cat().listings.filter(x => x.id !== l.id); changed('Объект удалён из черновика'); ctx.go('#/admin/listings'); };
}
const num = (name, label, v, step = 1) => `<div class="field"><label>${label}</label><input class="input" type="number" inputmode="decimal" step="${step}" name="${name}" value="${v ?? ''}"></div>`;

/* ---------- Bookings ---------- */
function bookings(el) {
  const bs = S.bookings().slice().reverse();
  const st = { confirmed: ['ok', 'Подтверждена'], pending: ['wait', 'Ждёт оплату'], cancelled: ['off', 'Отменена'], done: ['ok', 'Завершена'] };
  el.innerHTML = head('Бронирования') + (bs.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Номер</th><th>Объект</th><th>Гость</th><th>Даты</th><th>Сумма</th><th>Статус</th></tr></thead><tbody>
    ${bs.map(b => { const l = S.listing(b.listingId); return `<tr><td><b>${b.code}</b>${b.test ? '<div class="xs muted">тест</div>' : ''}</td><td>${esc(L(l?.title))}</td><td>${esc(b.guest?.name)}<div class="xs muted">${esc(b.guest?.phone)}</div></td><td class="small">${b.checkIn}<br>${b.checkOut}</td><td>${eur(b.amount)}<div class="xs muted">${b.method}</div></td>
      <td><select class="select" data-st="${b.code}" style="padding:6px 8px;font-size:13px">${Object.entries(st).map(([k, [, n]]) => `<option value="${k}" ${b.status === k ? 'selected' : ''}>${n}</option>`).join('')}</select></td></tr>`; }).join('')}
    </tbody></table></div>` : '<div class="empty">Бронирований пока нет.</div>') + `<p class="note" style="margin-top:14px">${icon('shield', 'sm')} Защита от двойных броней: перед оплатой сайт заново проверяет, свободны ли даты. Отменённая бронь освобождает даты в календаре.</p>`;
  $$('[data-st]').forEach(s => s.onchange = () => { const all = S.bookings(); const b = all.find(x => x.code === s.dataset.st); b.status = s.value; b.paid = s.value !== 'pending' && s.value !== 'cancelled'; S.saveBookings(all); toast('Статус обновлён'); });
}

/* ---------- Clients ---------- */
function clients(el) {
  const map = {}; S.bookings().forEach(b => { const k = (b.guest?.email || '').toLowerCase(); if (!k) return; map[k] = map[k] || { ...b.guest, n: 0, sum: 0, last: '' }; map[k].n++; map[k].sum += b.amount || 0; if (b.checkIn > map[k].last) map[k].last = b.checkIn; });
  const cl = Object.values(map);
  el.innerHTML = head('Клиенты') + (cl.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Имя</th><th>Контакты</th><th>Брони</th><th>Сумма</th><th>Последний заезд</th></tr></thead><tbody>
    ${cl.map(c => `<tr><td><b>${esc(c.name)}</b></td><td class="small"><a href="mailto:${esc(c.email)}">${esc(c.email)}</a><br><a href="tel:${esc(c.phone)}">${esc(c.phone)}</a><div class="xs muted">мессенджер: ${esc(c.msgr)}</div></td><td>${c.n}</td><td>${eur(c.sum)}</td><td>${c.last}</td></tr>`).join('')}
    </tbody></table></div>` : '<div class="empty">Клиенты появятся после первых бронирований.</div>');
}

/* ---------- Instructions and PINs ---------- */
function pins(el) {
  const bs = S.bookings().filter(b => b.status !== 'cancelled').reverse(); const P = S.pins();
  el.innerHTML = head('Инструкции и PIN-коды') + `<p class="note" style="margin-bottom:14px">${icon('lock', 'sm')} PIN-коды хранятся только в этом браузере и никогда не публикуются на GitHub. Гость видит PIN только в своей подтверждённой брони за 24 часа до заезда. Автоматическую отправку по email и в мессенджеры включим вместе с защищённым сервером (Supabase). Сейчас можно отправлять вручную кнопками ниже.</p>
  ${bs.length ? bs.map(b => { const l = S.listing(b.listingId); const msg = `Добрий день, ${b.guest?.name}! Ваше бронювання ${b.code} у EuroDim.\n${L(l?.title)}\nАдреса: ${l?.address || '(вкажіть адресу в об\'єкті)'}\nGoogle Maps: https://www.google.com/maps/search/?api=1&query=${l?.lat},${l?.lng}\nЗаселення з ${l?.checkIn}.\n${L(l?.instructions)}\nPIN-код від шафки: ${P[b.code] || '----'}`;
    const phone = (b.guest?.phone || '').replace(/\D/g, '');
    return `<div class="fieldset"><div class="row"><b>${b.code}</b><span class="muted small">${esc(b.guest?.name)} · ${b.checkIn}</span><span class="spacer"></span><span class="small muted">${esc(L(l?.title))}</span></div>
      <div class="row" style="margin-top:12px"><label class="small">PIN</label><input class="input" style="width:120px;font-size:20px;letter-spacing:.2em" maxlength="8" data-pin="${b.code}" value="${esc(P[b.code] || '')}">
      <span class="spacer"></span>
      <a class="btn btn-sm btn-ghost" href="mailto:${esc(b.guest?.email)}?subject=${encodeURIComponent('EuroDim ' + b.code)}&body=${encodeURIComponent(msg)}">${icon('mail', 'sm')} Email</a>
      <a class="btn btn-sm btn-ghost" target="_blank" rel="noopener" href="https://t.me/share/url?url=${encodeURIComponent('https://www.google.com/maps/search/?api=1&query=' + l?.lat + ',' + l?.lng)}&text=${encodeURIComponent(msg)}">${icon('send', 'sm')} Telegram</a>
      <a class="btn btn-sm btn-ghost" target="_blank" rel="noopener" href="https://wa.me/${phone}?text=${encodeURIComponent(msg)}">${icon('chat', 'sm')} WhatsApp</a></div></div>`; }).join('') : '<div class="empty">Здесь появятся брони с PIN-кодами.</div>'}`;
  $$('[data-pin]').forEach(i => i.onchange = () => { const p = S.pins(); p[i.dataset.pin] = i.value.trim(); S.savePins(p); toast('PIN сохранён'); });
}

/* ---------- Countries and cities ---------- */
function geo(el) {
  const cs = S.countries(true);
  el.innerHTML = head('Страны и города', `<button class="btn btn-primary" id="addC">${icon('plus', 'sm')} Добавить страну</button>`) + `<p class="xs muted" style="margin-top:-8px">Названия: украинский обязательно, английский и русский по желанию. Координаты города нужны для карты.</p>
  ${cs.map(c => `<div class="fieldset"><div class="row"><span style="font-size:22px">${c.flag}</span><b>${esc(L(c.name))}</b><span class="muted small">${c.code} · ${c.cities.length} городов · ${S.listings(true).filter(l => l.country === c.code).length} объектов</span><span class="spacer"></span>
      <label class="check small"><input type="checkbox" data-cact="${c.code}" ${c.active !== false ? 'checked' : ''}> показывать</label></div>
      <div class="chips" style="flex-wrap:wrap;margin-top:12px">${c.cities.map(x => `<span class="chip">${esc(L(x.name))} <button class="btn-text" style="border:0;background:none;padding:0 0 0 4px" data-rmcity="${c.code}:${x.id}" title="Удалить">×</button></span>`).join('')}
      <button class="chip" data-addcity="${c.code}">${icon('plus', 'sm')} город</button></div></div>`).join('')}
  <dialog id="dlg" style="border:0;border-radius:24px;padding:0;max-width:520px;width:92vw"><form method="dialog" class="panel" id="dlgF" style="border:0"></form></dialog>`;
  const dlg = $('#dlg');
  $$('[data-cact]').forEach(i => i.onchange = () => { S.country(i.dataset.cact).active = i.checked; changed(); });
  $$('[data-rmcity]').forEach(b => b.onclick = () => { const [cc, id] = b.dataset.rmcity.split(':'); if (S.listings(true).some(l => l.city === id)) return toast('В этом городе есть объекты. Сначала перенесите или удалите их.', 4000); const c = S.country(cc); c.cities = c.cities.filter(x => x.id !== id); changed(); geo(el); });
  $('#addC').onclick = () => { $('#dlgF').innerHTML = `<h3 style="margin-bottom:14px">Новая страна</h3><div class="form-grid">
      <div class="field"><label>Код (2 буквы)</label><input class="input" name="code" maxlength="2" required placeholder="HU"></div><div class="field"><label>Флаг (эмодзи)</label><input class="input" name="flag" placeholder="🇭🇺"></div>
      <div class="field"><label>Название укр.</label><input class="input" name="uk" required></div><div class="field"><label>English</label><input class="input" name="en"></div><div class="field"><label>Русский</label><input class="input" name="ru"></div></div>
      <div class="row" style="margin-top:16px"><span class="spacer"></span><button class="btn btn-ghost" value="cancel" formnovalidate>Отмена</button><button class="btn btn-primary" value="ok">Добавить</button></div>`; dlg.showModal(); dlg.onclose = () => {
      if (dlg.returnValue !== 'ok') return; const v = Object.fromEntries(new FormData($('#dlgF'))); const code = v.code.toUpperCase();
      if (!/^[A-Z]{2}$/.test(code) || S.country(code)) return toast('Неверный или уже существующий код');
      S.cat().countries.push({ code, flag: v.flag || '', name: { uk: v.uk, en: v.en || v.uk, ru: v.ru || v.uk }, cities: [], active: true }); changed(); geo(el); }; };
  $$('[data-addcity]').forEach(b => b.onclick = () => { $('#dlgF').innerHTML = `<h3 style="margin-bottom:14px">Новый город</h3><div class="form-grid">
      <div class="field"><label>Название укр.</label><input class="input" name="uk" required></div><div class="field"><label>English</label><input class="input" name="en"></div><div class="field"><label>Русский</label><input class="input" name="ru"></div>
      <div class="field"><label>Широта</label><input class="input" name="lat" required inputmode="decimal" placeholder="47.4979"></div><div class="field"><label>Долгота</label><input class="input" name="lng" required inputmode="decimal" placeholder="19.0402"></div>
      <div class="field full"><label>Фото города (ссылка, по желанию)</label><input class="input" name="photo"></div></div>
      <div class="row" style="margin-top:16px"><span class="spacer"></span><button class="btn btn-ghost" value="cancel" formnovalidate>Отмена</button><button class="btn btn-primary" value="ok">Добавить</button></div>`; dlg.showModal(); dlg.onclose = () => {
      if (dlg.returnValue !== 'ok') return; const v = Object.fromEntries(new FormData($('#dlgF'))); const c = S.country(b.dataset.addcity);
      const id = S.slugify(v.en || v.uk); if (c.cities.some(x => x.id === id)) return toast('Такой город уже есть');
      c.cities.push({ id, name: { uk: v.uk, en: v.en || v.uk, ru: v.ru || v.uk }, lat: +String(v.lat).replace(',', '.'), lng: +String(v.lng).replace(',', '.'), photo: v.photo || '', active: true }); changed(); geo(el); }; });
}

/* ---------- Owners ---------- */
function owners(el) {
  const os = S.cat().owners;
  el.innerHTML = head('Собственники', `<button class="btn btn-primary" id="addO">${icon('plus', 'sm')} Добавить</button>`) + `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Имя</th><th>Контакты</th><th>Комиссия, %</th><th>Объектов</th><th></th></tr></thead><tbody>
    ${os.map(o => `<tr><td><input class="input" data-o="${o.id}" data-k="name" value="${esc(o.name)}"></td><td><input class="input" data-o="${o.id}" data-k="email" value="${esc(o.email)}" placeholder="email"><input class="input" data-o="${o.id}" data-k="phone" value="${esc(o.phone)}" placeholder="телефон" style="margin-top:6px"></td>
      <td><input class="input" type="number" style="width:90px" data-o="${o.id}" data-k="commissionPct" value="${o.commissionPct}"></td><td>${S.listings(true).filter(l => l.owner === o.id).length}</td>
      <td><button class="btn btn-sm btn-ghost" data-rmo="${o.id}">${icon('trash', 'sm')}</button></td></tr>`).join('')}</tbody></table></div>
    <p class="note" style="margin-top:14px">Комиссия собственника считается от стоимости проживания (без сервисного сбора гостя). Её видно в «Обзоре» как доход EuroDim.</p>`;
  $$('[data-o]').forEach(i => i.onchange = () => { const o = os.find(x => x.id === i.dataset.o); o[i.dataset.k] = i.dataset.k === 'commissionPct' ? +i.value : i.value; changed(); });
  $$('[data-rmo]').forEach(b => b.onclick = () => { if (S.listings(true).some(l => l.owner === b.dataset.rmo)) return toast('У собственника есть объекты'); S.cat().owners = os.filter(o => o.id !== b.dataset.rmo); changed(); owners(el); });
  $('#addO').onclick = () => { os.push({ id: 'own-' + Date.now().toString(36), name: 'Новый собственник', email: '', phone: '', commissionPct: S.cat().settings.ownerCommissionPct, note: '' }); changed(); owners(el); };
}

/* ---------- Leads ---------- */
function leads(el) {
  const ls = S.leads().slice().reverse();
  el.innerHTML = head('Заявки и сообщения') + (ls.length ? ls.map(x => `<div class="fieldset"><div class="row"><span class="status ${x.type === 'owner' ? 'ok' : 'wait'}">${x.type === 'owner' ? 'Собственник' : 'Поддержка'}</span><b>${esc(x.name || '')}</b><a class="small" href="mailto:${esc(x.email)}">${esc(x.email)}</a><span class="spacer"></span><span class="xs muted">${new Date(x.at).toLocaleString('ru-RU')}</span></div>
    <p class="small" style="margin:10px 0 0">${esc([x.city, x.count && 'объектов: ' + x.count, x.phone, x.comment, x.message].filter(Boolean).join(' · '))}</p></div>`).join('') : '<div class="empty">Заявок пока нет.</div>') + `<p class="note">Заявки с сайта пока видны только в этом браузере. После подключения Supabase они будут приходить со всех устройств.</p>`;
}

/* ---------- Social ---------- */
function social(el) {
  el.innerHTML = head('Соцсети', `<a class="btn btn-primary" href="brand/" target="_blank">${icon('spark', 'sm')} Открыть фирменный стиль</a>`) + `
  <div class="fieldset"><p>На странице фирменного стиля есть аватарки, обложки для Instagram, Facebook, Telegram и TikTok, описания профилей и генератор постов. Генератор берёт фото, цену и описание реальных квартир из базы сайта и делает картинки для поста, Stories/Reels и рекламы. Картинки скачиваются одной кнопкой.</p>
  <a class="btn btn-ghost" href="brand/#generator" target="_blank">${icon('download', 'sm')} Сделать пост из квартиры</a></div>`;
}

/* ---------- Settings ---------- */
function settings(el) {
  const s = S.cat().settings; const gh = S.gh();
  el.innerHTML = head('Настройки') + `
  <form id="sf">
  <div class="fieldset"><h3>Комиссии и сборы</h3><div class="form-grid">
    ${num('serviceFeePct', 'Сервисный сбор с гостя, %', s.serviceFeePct)}${num('ownerCommissionPct', 'Комиссия с собственника по умолчанию, %', s.ownerCommissionPct)}</div></div>
  <div class="fieldset"><h3>Курсы валют (за 1 €)</h3><div class="form-grid">${Object.entries(s.rates).filter(([k]) => k !== 'EUR').map(([k, v]) => num('rate_' + k, k, v, 0.01)).join('')}</div></div>
  <div class="fieldset"><h3>Дополнительные услуги</h3><div id="ex">${s.extras.map((x, i) => `<div class="form-grid" style="grid-template-columns:2fr 1fr 1fr auto;margin-bottom:8px;align-items:end"><div class="field"><label>Название</label><input class="input" name="ex_name_${i}" value="${esc(L(x.name))}"></div>${num('ex_price_' + i, 'Цена, €', x.price)}<div class="field"><label>За</label><select class="select" name="ex_per_${i}"><option value="stay" ${x.per === 'stay' ? 'selected' : ''}>бронь</option><option value="night" ${x.per === 'night' ? 'selected' : ''}>ночь</option></select></div><button type="button" class="btn btn-ghost btn-sm" data-rmex="${i}">${icon('trash', 'sm')}</button></div>`).join('')}</div>
    <button type="button" class="btn btn-ghost btn-sm" id="addEx">${icon('plus', 'sm')} Услуга</button></div>
  <div class="fieldset"><h3>Контакты поддержки (видны на сайте)</h3><div class="form-grid">
    <div class="field"><label>Email</label><input class="input" name="c_email" value="${esc(s.contacts.email)}"></div><div class="field"><label>Telegram (@ник)</label><input class="input" name="c_telegram" value="${esc(s.contacts.telegram)}"></div>
    <div class="field"><label>WhatsApp (номер)</label><input class="input" name="c_whatsapp" value="${esc(s.contacts.whatsapp)}"></div><div class="field"><label>Телефон</label><input class="input" name="c_phone" value="${esc(s.contacts.phone)}"></div><div class="field"><label>Имя менеджера (на кнопке Telegram)</label><input class="input" name="c_manager" value="${esc(s.contacts.manager || '')}"></div></div></div>
  <div class="fieldset"><h3>Оплата</h3><p class="small">Сейчас включён <b>тестовый режим</b>: деньги не списываются. Для реальных платежей (Apple Pay, Google Pay, Visa, Mastercard) позже подключим Stripe или WayForPay. Это делается только с вашего разрешения, у них есть комиссия с платежа, но без абонплаты.</p></div>
  <div class="save-bar"><button class="btn btn-primary btn-lg">${icon('check', 'sm')} Сохранить</button></div></form>

  <div class="fieldset" style="margin-top:20px"><h3>Подключение к GitHub (для кнопки «Опубликовать»)</h3>
    <p class="small">Нужно один раз. Создайте токен на GitHub: <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">github.com/settings/personal-access-tokens/new</a>. Repository access: только <b>eurodim</b>. Permissions: <b>Contents: Read and write</b>. Скопируйте токен и вставьте ниже. Токен хранится только в этом браузере.</p>
    <div class="form-grid"><div class="field"><label>Аккаунт</label><input class="input" id="ghO" value="${esc(gh.owner)}"></div><div class="field"><label>Репозиторий</label><input class="input" id="ghR" value="${esc(gh.repo)}"></div>
    <div class="field full"><label>Токен</label><input class="input" id="ghT" type="password" value="${esc(gh.token)}" placeholder="github_pat_..."></div></div>
    <div class="row" style="margin-top:12px"><button class="btn btn-ghost" id="ghSave">Сохранить и проверить</button><span id="ghSt" class="small"></span></div></div>

  <div class="fieldset"><h3>Резервная копия</h3><div class="row"><button class="btn btn-ghost" id="exp">${icon('download', 'sm')} Скачать всё (JSON)</button><label class="btn btn-ghost">${icon('upload', 'sm')} Загрузить из файла<input type="file" accept=".json" hidden id="imp"></label>
    ${S.state.isDraft ? `<button class="btn btn-ghost" id="discard" style="color:var(--danger)">Отменить неопубликованные изменения</button>` : ''}</div></div>`;
  $('#sf').onsubmit = e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    s.serviceFeePct = +f.serviceFeePct; s.ownerCommissionPct = +f.ownerCommissionPct;
    for (const k in s.rates) if (k !== 'EUR') s.rates[k] = +f['rate_' + k] || s.rates[k];
    s.extras = s.extras.map((x, i) => ({ ...x, name: { ...x.name, uk: f['ex_name_' + i] || L(x.name) }, price: +f['ex_price_' + i] || 0, per: f['ex_per_' + i] }));
    s.contacts = { email: f.c_email.trim(), telegram: f.c_telegram.trim().replace('@', ''), whatsapp: f.c_whatsapp.trim(), phone: f.c_phone.trim(), manager: f.c_manager.trim() };
    changed();
  };
  $$('[data-rmex]').forEach(b => b.onclick = () => { s.extras.splice(+b.dataset.rmex, 1); changed(); settings(el); });
  $('#addEx').onclick = () => { s.extras.push({ id: 'x' + Date.now().toString(36), name: { uk: 'Нова послуга' }, price: 10, per: 'stay' }); changed(); settings(el); };
  $('#ghSave').onclick = async () => {
    S.saveGh({ owner: $('#ghO').value.trim(), repo: $('#ghR').value.trim(), branch: 'main', token: $('#ghT').value.trim() });
    $('#ghSt').textContent = 'Проверяю…';
    try { const r = await gfetch(''); $('#ghSt').innerHTML = r.permissions?.push ? '<span class="status ok">Подключено, можно публиковать</span>' : '<span class="status off">Нет прав на запись</span>'; }
    catch (e) { $('#ghSt').innerHTML = `<span class="status off">Ошибка: ${esc(e.message)}</span>`; }
  };
  $('#exp').onclick = () => { const data = { catalog: S.cat(), bookings: S.bookings(), leads: S.leads() }; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' })); a.download = `eurodim-backup-${S.today()}.json`; a.click(); };
  $('#imp').onchange = async e => { try { const d = JSON.parse(await e.target.files[0].text()); const c = d.catalog || d; if (!c.listings || !c.countries) throw new Error('не тот файл'); S.state.catalog = c; if (d.bookings) S.saveBookings(d.bookings); changed('Данные загружены в черновик'); settings(el); } catch (err) { toast('Не удалось прочитать файл: ' + err.message); } };
  const dc = $('#discard'); if (dc) dc.onclick = () => { if (confirm('Вернуть сайт к опубликованной версии?')) { S.discardDraft(); ctx.refreshChrome(); settings(el); toast('Черновик удалён'); } };
}

/* ---------- Publish via GitHub API ---------- */
const b64utf8 = str => { const bytes = new TextEncoder().encode(str); let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(bin); };
async function gfetch(path, opts = {}) {
  const g = S.gh(); if (!g.token) throw new Error('нет токена');
  const r = await fetch(`https://api.github.com/repos/${g.owner}/${g.repo}${path ? '/contents/' + path : ''}`, { ...opts, headers: { Authorization: `Bearer ${g.token}`, Accept: 'application/vnd.github+json', ...(opts.headers || {}) } });
  if (r.status === 404 && opts.allow404) return null;
  if (!r.ok) throw new Error(`${r.status} ${(await r.json().catch(() => ({}))).message || ''}`);
  return r.json();
}
async function ghPut(path, contentB64, message) {
  const cur = await gfetch(path + '?ref=' + S.gh().branch, { allow404: true });
  return gfetch(path, { method: 'PUT', body: JSON.stringify({ message, content: contentB64, branch: S.gh().branch, sha: cur?.sha }) });
}
function publish(el) {
  const g = S.gh();
  el.innerHTML = head('Опубликовать на сайте') + `<div class="fieldset">
    ${S.state.isDraft ? '<p>Есть неопубликованные изменения. После публикации их увидят все посетители примерно через 1 минуту.</p>' : '<p>Неопубликованных изменений нет. Сайт показывает актуальную версию.</p>'}
    ${g.token ? '' : `<p class="note">${icon('info', 'sm')} Сначала подключите GitHub в <a href="#/admin/settings">«Настройках»</a> (один раз).</p>`}
    <div class="row" style="margin-top:12px"><button class="btn btn-primary btn-lg" id="pub" ${S.state.isDraft && g.token ? '' : 'disabled'}>${icon('upload', 'sm')} Опубликовать</button><a class="btn btn-ghost" href="#/" target="_blank">${icon('eye', 'sm')} Посмотреть черновик</a></div>
    <div id="log" class="small" style="margin-top:14px;display:grid;gap:4px"></div></div>
    <p class="note">${icon('lock', 'sm')} Публикуются только объекты, страны, цены и фото. Бронирования, клиенты и PIN-коды не публикуются никогда.</p>`;
  const log = m => { $('#log').insertAdjacentHTML('beforeend', `<div>${m}</div>`); };
  const btn = $('#pub'); if (!btn) return;
  btn.onclick = async () => {
    btn.disabled = true;
    try {
      const c = structuredClone(S.cat());
      // upload photos stored in the browser
      for (const l of c.listings) for (const p of l.photos) if (p.url.startsWith('data:')) {
        const path = `media/${l.id}-${Math.random().toString(36).slice(2, 8)}.jpg`; log('Загружаю фото ' + path);
        await ghPut(path, p.url.split(',')[1], `Фото ${l.id}`); preview[path] = p.url; p.url = path;
      }
      c.updatedAt = new Date().toISOString();
      log('Сохраняю каталог…');
      await ghPut('data/catalog.json', b64utf8(JSON.stringify(c, null, 1)), 'Обновление каталога из админки');
      S.state.catalog = c; S.markPublished(); ctx.refreshChrome();
      log('<span class="status ok">Готово! Через минуту изменения появятся на сайте.</span>');
    } catch (e) { log(`<span class="status off">Ошибка: ${esc(e.message)}</span>`); btn.disabled = false; }
  };
}
