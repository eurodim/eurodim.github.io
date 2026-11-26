// Data layer. Public catalog lives in data/catalog.json (published via the admin panel to GitHub).
// Admin edits are kept as a local draft until published. Bookings, PINs and leads are local (test mode)
// until a secure backend (Supabase, see /supabase/schema.sql) is connected.
const K = { draft: 'ed_draft', bookings: 'ed_bookings', favs: 'ed_favs', prefs: 'ed_prefs', pins: 'ed_pins', leads: 'ed_leads', gh: 'ed_github', myTrips: 'ed_trips' };
const read = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { console.warn('storage', e); return false; } };

export const state = { published: null, catalog: null, isDraft: false };

export async function loadCatalog() {
  const res = await fetch('data/catalog.json?v=' + Date.now(), { cache: 'no-store' });
  state.published = await res.json();
  const draft = read(K.draft, null);
  state.isDraft = !!draft;
  state.catalog = draft || structuredClone(state.published);
  return state.catalog;
}
export const cat = () => state.catalog;
export function saveDraft() { state.isDraft = true; return write(K.draft, state.catalog); }
export function discardDraft() { localStorage.removeItem(K.draft); state.isDraft = false; state.catalog = structuredClone(state.published); }
export function markPublished() { localStorage.removeItem(K.draft); state.isDraft = false; state.published = structuredClone(state.catalog); }

// prefs
export const prefs = Object.assign({ lang: null, cur: 'UAH' }, read(K.prefs, {}));
if (prefs.v !== 2) { prefs.cur = 'UAH'; if (prefs.lang === 'ru') prefs.lang = 'uk'; prefs.v = 2; }
if (prefs.lang === 'ru') prefs.lang = 'uk';
export const savePrefs = () => write(K.prefs, prefs);

// favorites
let favs = new Set(read(K.favs, []));
export const isFav = id => favs.has(id);
export const favList = () => [...favs];
export function toggleFav(id) { favs.has(id) ? favs.delete(id) : favs.add(id); write(K.favs, [...favs]); return favs.has(id); }

// lookups
export const listings = (all = false) => cat().listings.filter(l => all || l.status === 'published');
export const listing = id => cat().listings.find(l => l.id === id);
export const countries = (all = false) => cat().countries.filter(c => all || c.active !== false);
export const country = code => cat().countries.find(c => c.code === code);
export function city(id) { for (const c of cat().countries) { const x = c.cities.find(y => y.id === id); if (x) return { ...x, country: c.code }; } return null; }

// money
export function money(eur, cur = prefs.cur, opts = {}) {
  const rate = cat().settings.rates[cur] || 1; const v = eur * rate;
  const big = cur === 'UAH' || cur === 'CZK';
  return new Intl.NumberFormat(opts.locale || 'uk-UA', { style: 'currency', currency: cur, currencyDisplay: 'narrowSymbol', maximumFractionDigits: opts.exact && !big ? 2 : 0 }).format(v);
}

// dates
export const iso = d => { const z = new Date(d); z.setMinutes(z.getMinutes() - z.getTimezoneOffset()); return z.toISOString().slice(0, 10); };
export const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
export const nightsBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
export const today = () => iso(new Date());
export function nightsList(a, b) { const out = []; for (let d = a; d < b; d = addDays(d, 1)) out.push(d); return out; }

// bookings (test mode, local)
export const bookings = () => read(K.bookings, []);
export const saveBookings = arr => write(K.bookings, arr);
export function busyDates(l) {
  const set = new Set(l.blocked || []);
  for (const b of bookings()) if (b.listingId === l.id && b.status !== 'cancelled') nightsList(b.checkIn, b.checkOut).forEach(d => set.add(d));
  return set;
}
export function isAvailable(l, a, b) {
  if (!a || !b || b <= a) return false;
  const busy = busyDates(l); return nightsList(a, b).every(d => !busy.has(d));
}

// pricing
export function quote(l, a, b, extrasSel = [], guests = 1) {
  const s = cat().settings; const n = a && b ? nightsBetween(a, b) : 0;
  const q = { nights: n, lines: [], total: 0, ok: false, error: null };
  if (!a || !b) { q.error = 'p.select'; return q; }
  if (n <= 0) { q.error = 'p.nonights'; return q; }
  if (n < (l.minNights || 1)) { q.error = 'p.min'; q.min = l.minNights; }
  if (!isAvailable(l, a, b)) q.error = 'p.taken';
  let base, monthly = false;
  if (n >= 28 && l.priceMonth) { base = l.priceMonth / 30 * n; monthly = true; } else base = l.priceNight * n;
  q.base = base; q.monthly = monthly;
  let disc = 0; let discLabel = null;
  if (l.promoPct) { disc += base * l.promoPct / 100; discLabel = 'p.promo'; }
  if (!monthly && n >= 7 && l.discountWeek) { disc += (base - disc) * l.discountWeek / 100; discLabel = discLabel || 'p.disc'; }
  const clean = l.cleaningFee || 0;
  let extras = 0; for (const id of extrasSel) { const e = s.extras.find(x => x.id === id); if (e) extras += e.per === 'night' ? e.price * n : e.price; }
  const sub = base - disc + clean + extras;
  const fee = sub * (s.serviceFeePct || 0) / 100;
  q.discount = disc; q.discLabel = discLabel; q.cleaning = clean; q.extras = extras; q.fee = fee; q.total = Math.round((sub + fee) * 100) / 100;
  q.ok = !q.error; return q;
}

export function createBooking(data) {
  // double-booking protection: re-check availability at the moment of confirmation
  const l = listing(data.listingId);
  if (!isAvailable(l, data.checkIn, data.checkOut)) return { error: 'b.conflict' };
  const all = bookings();
  const code = 'ED-' + Math.random().toString(36).slice(2, 6).toUpperCase() + '-' + String(Date.now()).slice(-4);
  const b = { ...data, code, createdAt: new Date().toISOString(), status: data.method === 'bank' ? 'pending' : 'confirmed', paid: data.method !== 'bank', test: true };
  all.push(b); saveBookings(all);
  const trips = read(K.myTrips, []); trips.push(code); write(K.myTrips, trips);
  const pins = read(K.pins, {}); pins[code] = String(Math.floor(1000 + Math.random() * 9000)); write(K.pins, pins);
  return { booking: b };
}
export const booking = code => bookings().find(b => b.code === code);
export const myTrips = () => read(K.myTrips, []).map(booking).filter(Boolean).reverse();
export const pins = () => read(K.pins, {});
export const savePins = p => write(K.pins, p);
export const leads = () => read(K.leads, []);
export function addLead(l) { const a = leads(); a.push({ ...l, at: new Date().toISOString() }); write(K.leads, a); }
export const saveLeads = a => write(K.leads, a);
export const gh = () => read(K.gh, { owner: 'eurodim', repo: 'eurodim.github.io', branch: 'main', token: '' });
export const saveGh = v => write(K.gh, v);

export function slugify(s) {
  const map = { а:'a',б:'b',в:'v',г:'h',ґ:'g',д:'d',е:'e',є:'ie',ж:'zh',з:'z',и:'y',і:'i',ї:'i',й:'i',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'kh',ц:'ts',ч:'ch',ш:'sh',щ:'shch',ь:'',ю:'iu',я:'ia',ы:'y',э:'e',ё:'e',ъ:'' };
  return String(s).toLowerCase().split('').map(c => map[c] ?? c).join('').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'x';
}
