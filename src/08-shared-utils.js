function lowDataPersonRef(base, field, person) {
  // Low data mode: only this person's own newest 30 records (needs .indexOn on `field`).
  // If Firebase ever warns the index is missing, remember it and use a 14-day key window instead.
  try {
    if (!window.__ldWarnHook) {
      window.__ldWarnHook = true;
      const ow = console.warn;
      console.warn = function () {
        try { if (String(arguments[0] || '').indexOf('indexOn') !== -1) localStorage.setItem('lowDataNoIndex', '1'); } catch (e) {}
        return ow.apply(console, arguments);
      };
    }
    if (localStorage.getItem('lowDataNoIndex') !== '1') return base.orderByChild(field).equalTo(person).limitToLast(30);
  } catch (e) {}
  return base.orderByKey().startAt((Date.now() - 14 * 24 * 3600 * 1000).toString(36));
}
// Only this month and last month (plus a week of slack) download by default. Record ids
// start with the time they were made in base 36, so a key range needs no database index.
function recentCutoffDate() {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  d.setDate(d.getDate() - 7);
  return d;
}
function recentKey() { return recentCutoffDate().getTime().toString(36); }
// ---- "What's new" popup ----
// WITH EVERY UPDATE: change `id` and rewrite `items` in plain words for the crew.
// Each person sees it once. `admin: true` lines show only to admin and safety.
const WHATS_NEW = {
  id: 'v528',
  items: [
    { text: 'Maps (office): new Land button on the highway map shows the land grid. Tap a quarter to add or edit the landowner\'s name, phone and notes.', admin: true },
    { text: 'Oil changes now has three tabs: Machines, Vehicles and Generators. Trucks and pickups are tracked by hours and by date, and every unit now saves the date of its last oil change. Closing an oil change work order saves the date and hours for you.' },
    { text: 'Maps: send a pin or line to one person. Open it and tap "Send this pin to an employee". They get a notification, and it shows only on their map for 7 days.' },
    { text: 'Maps: on the big highway map, your blue dot now turns into an arrow while you are moving.' },
    { text: 'Driver log: fixed the graph so it matches the time you clock out.' },
  ],
};
function showWhatsNew(person, isOffice) {
  const seenKey = 'whatsNewSeen_' + person;
  try { if (localStorage.getItem(seenKey) === WHATS_NEW.id) return; } catch (e) { return; }
  const items = WHATS_NEW.items.filter((i) => !i.admin || isOffice);
  if (!items.length || document.getElementById('whats-new')) return;
  const make = (tag, css, text) => { const el = document.createElement(tag); el.style.cssText = css; if (text) el.textContent = text; return el; };
  const back = make('div', 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center;padding:20px');
  back.id = 'whats-new';
  const card = make('div', 'background:#242A22;color:#F0EFE6;border:2px solid #7FA37E;border-radius:14px;padding:20px;width:100%;max-width:420px;max-height:80vh;overflow:auto;font-family:Inter,sans-serif');
  card.appendChild(make('div', 'font-size:20px;font-weight:700;margin-bottom:12px', "What's new"));
  const list = make('ul', 'margin:0 0 16px;padding-left:20px;list-style:disc;line-height:1.45');
  items.forEach((i) => list.appendChild(make('li', 'margin-bottom:8px', i.text)));
  card.appendChild(list);
  const ok = make('button', 'width:100%;padding:12px;border:0;border-radius:10px;background:#7FA37E;color:#1B1F19;font-size:16px;font-weight:700', 'Got it');
  ok.onclick = () => { try { localStorage.setItem(seenKey, WHATS_NEW.id); } catch (e) {} back.remove(); };
  card.appendChild(ok);
  back.appendChild(card);
  document.body.appendChild(back);
}
// A pin or line someone sent you. It lands on your map as your own private copy and
// clears itself after SHARE_DAYS. This pops up when you open the app (tapping the notification does that).
const SHARE_DAYS = 7;
function showShareArrived(item, what, onShow, onLater) {
  if (document.getElementById('share-arrived')) return;
  const make = (tag, css, text) => { const el = document.createElement(tag); el.style.cssText = css; if (text) el.textContent = text; return el; };
  const back = make('div', 'position:fixed;inset:0;z-index:99998;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center;padding:20px');
  back.id = 'share-arrived';
  const card = make('div', 'background:#242A22;color:#F0EFE6;border:2px solid #7FA37E;border-radius:14px;padding:20px;width:100%;max-width:420px;font-family:Inter,sans-serif');
  card.appendChild(make('div', 'font-size:20px;font-weight:700;margin-bottom:8px', (what === 'pin' ? '📍 ' : '〰️ ') + item.sharedBy + ' sent you a ' + what));
  if (item.note) card.appendChild(make('div', 'margin-bottom:8px;line-height:1.4', item.note));
  card.appendChild(make('div', 'font-size:13px;color:#A9B5A6;margin-bottom:16px', 'Only you can see it on your map. It clears after ' + SHARE_DAYS + ' days.'));
  const show = make('button', 'width:100%;padding:12px;border:0;border-radius:10px;background:#7FA37E;color:#1B1F19;font-size:16px;font-weight:700;margin-bottom:8px', 'Show on map');
  show.onclick = () => { back.remove(); onShow(); };
  const later = make('button', 'width:100%;padding:10px;border:0;border-radius:10px;background:transparent;color:#A9B5A6;font-size:15px', 'Later');
  later.onclick = () => { back.remove(); onLater(); };
  card.appendChild(show);
  card.appendChild(later);
  back.appendChild(card);
  document.body.appendChild(back);
}
function isLowData() {
  try { return localStorage.getItem('lowDataMode') === '1'; } catch (e) { return false; }
}
function isCampIpad() {
  try { return localStorage.getItem('campIpadMode') === '1'; } catch (e) { return false; }
}
function getDeviceUsers() {
  try {
    const raw = localStorage.getItem('deviceUsers');
    if (raw) return JSON.parse(raw);
    // One-time backfill: this device may genuinely have history that
    // predates this tracking (deviceMechanic already existed before it).
    // Seed with that one name so it isn't lost the moment tracking starts.
    const lastKnown = localStorage.getItem('deviceMechanic');
    const seeded = lastKnown ? [lastKnown] : [];
    localStorage.setItem('deviceUsers', JSON.stringify(seeded));
    return seeded;
  } catch (e) {
    return [];
  }
}
function addDeviceUser(name) {
  try {
    const existing = getDeviceUsers();
    if (!existing.includes(name)) {
      localStorage.setItem('deviceUsers', JSON.stringify([...existing, name]));
    }
  } catch (e) {
    // storage full or unavailable — worst case, this device just shows everyone
  }
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
// Fisher–Yates — returns a new shuffled array, never mutates the input
// (several callers pass in a shared const like a course's quiz array).
function shuffleArray(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Browser/OS text-to-speech voices vary a lot in how natural they sound —
// this picks the best-available one automatically rather than whatever the
// device defaults to (which is often the flattest-sounding option). No
// network call involved; every candidate here is already installed
// on-device by the OS, so this works fully offline. Preference order:
// named "enhanced/premium/neural/natural" voices (the higher-quality
// on-device options some OSes ship alongside the default), then any
// non-default local English voice, then whatever's left.
function pickBestVoice(voices) {
  if (!voices || voices.length === 0) return null;
  const english = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('en'));
  const pool = english.length > 0 ? english : voices;
  const scored = pool.map((v) => {
    let score = 0;
    const name = (v.name || '').toLowerCase();
    if (/enhanced|premium|neural|natural|wavenet/.test(name)) score += 10;
    if (v.localService) score += 2;
    if (/female|male/.test(name)) score += 1; // named voices tend to be the better on-device ones vs generic "English (United States)"
    if (v.default) score += 1;
    return { v, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored[0].v;
}

// Renders its children directly into #print-root — a plain sibling of
// #root in the static HTML, not nested inside any of the app's screens.
// Used everywhere something needs to be printable (driver logs, production
// shifts, work order tags, admin timesheet tables): the print CSS just
// hides #root and shows #print-root, so the printed content flows and
// paginates normally instead of fighting the app's own layout/backgrounds.
function PrintPortal({ children }) {
  const target = typeof document !== 'undefined' ? document.getElementById('print-root') : null;
  if (!target) return null;
  return ReactDOM.createPortal(children, target);
}

// Every time shown in the app is displayed in the company's own time zone,
// no matter what zone the phone, laptop or desktop app reports. Stored times
// are UTC and were always correct; only the DISPLAY used to follow the device.
const APP_TZ = 'America/Edmonton';

// Logs that started before this are the old ones whose missing ending odometer gets
// filled from the next log's start (newer logs get theirs straight from Samsara).
const END_ODOMETER_FILL_CUTOFF = new Date('2026-11-06T00:00:00');
function fmtDate(d) {
  if (!d) return '';
  // Accepts either a plain YYYY-MM-DD date or a full ISO timestamp — a
  // plain date has no time zone of its own, so it's parsed as local
  // midnight (appending T00:00:00); a full timestamp already carries its
  // own time and zone, so it's parsed as-is. Passing a full timestamp
  // through the T00:00:00 path used to silently produce an invalid date
  // and fall back to returning the raw string unformatted.
  const isTimestamp = d.includes('T');
  const dt = new Date(isTimestamp ? d : d + 'T00:00:00');
  if (isNaN(dt)) return d;
  // Only a full timestamp is shown in Edmonton time. A plain YYYY-MM-DD date has
  // no time zone of its own and is parsed as device-local midnight above, so it
  // must be formatted in that same device-local zone to keep the same day.
  return dt.toLocaleDateString(undefined, isTimestamp
    ? { month: 'short', day: 'numeric', year: 'numeric', timeZone: APP_TZ }
    : { month: 'short', day: 'numeric', year: 'numeric' });
}

function fmtTime(iso) {
  if (!iso) return '';
  // hour12 forced explicitly so this always shows AM/PM regardless of the
  // phone's system time format setting (some Android phones default to 24-hour).
  return new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: APP_TZ });
}

// Cooks are paid a day rate, not hours. A cook day is a timesheet entry with
// dayType set (half / threeQuarter / full), a note about the work done, and
// clock-in = clock-out = noon that day so it counts 0 hours everywhere.
const COOK_DAY_TYPES = [
  { key: 'half', label: 'Half day', days: 0.5 },
  { key: 'threeQuarter', label: '3/4 day', days: 0.75 },
  { key: 'full', label: 'Full day', days: 1 },
];
function cookDayInfo(entry) { return (entry && entry.dayType && COOK_DAY_TYPES.find((d) => d.key === entry.dayType)) || null; }
function cookDaysOf(entry) { const i = cookDayInfo(entry); return i ? i.days : 0; }
function cookNoonIso(dateStr) { return new Date(dateStr + 'T12:00:00').toISOString(); }
function fmtDays(d) { return `${d} day${d === 1 ? '' : 's'}`; }
function fmtHoursDays(h, d) { return d > 0 ? (h > 0 ? `${fmtHours(h)} + ${fmtDays(d)}` : fmtDays(d)) : fmtHours(h); }

// Total paid hours for a shift: clock-in to clock-out, minus any unpaid break.
function entryHours(entry) {
  if (!entry.clockIn || !entry.clockOut) return 0;
  let ms = new Date(entry.clockOut) - new Date(entry.clockIn);
  if (entry.lunchStart && entry.lunchEnd) {
    ms -= new Date(entry.lunchEnd) - new Date(entry.lunchStart);
  }
  const rawHours = Math.max(0, ms / 1000 / 60 / 60);
  return Math.round(rawHours * 2) / 2;
}

function fmtHours(h) {
  const totalMinutes = Math.round((h || 0) * 60);
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

// Decimal hours — used only for the CSV export, since a bookkeeper opening
// it in Excel can sum a column of decimals but not "3h 30m" text.
function fmtHoursDecimal(h) {
  return (h || 0).toFixed(2).replace(/\.00$/, '');
}

// Pay week runs Sunday–Saturday. Given any date string ('YYYY-MM-DD'),
// return that week's Sunday as the week's identifying key.
// .toISOString() always returns UTC, never local time — using it for
// "today's date" silently rolls the date forward by one during evening
// hours in any US timezone, since UTC has already crossed into the next
// calendar day while it's still today locally. This is the correct way to
// get today's actual local date as a string.
function localDateStr(d) {
  const date = d || new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
// Same fix as localDateStr, for turning a saved ISO timestamp (a shift's
// start/end) into the LOCAL calendar day it actually happened on. Doing
// `iso.slice(0, 10)` instead reads the date straight out of the UTC-based
// ISO string, which is one day ahead of local time for the second half of
// every day in this timezone — so a shift that ended at 6pm local, well
// before midnight, would silently get bucketed under tomorrow's date
// everywhere shifts are grouped, filtered, or sorted by day.
function localDateFromIso(iso) {
  if (!iso) return '';
  return localDateStr(new Date(iso));
}
// ISO timestamp -> value for <input type="datetime-local"> in LOCAL time.
function isoToLocalInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
function weekStartOf(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() - d.getDay());
  return d.toISOString().slice(0, 10);
}
function weekEndOf(weekStart) {
  const d = new Date(weekStart + 'T00:00:00');
  d.setDate(d.getDate() + 6);
  return d.toISOString().slice(0, 10);
}

