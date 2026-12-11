const admin = require('firebase-admin');
const XLSX = require('xlsx');
admin.initializeApp({
  databaseURL: 'https://harder-contracting-default-rtdb.firebaseio.com',
});

// Set these as environment variables when you create the function —
// never paste real secrets directly into this code.
const RESEND_API_KEY = process.env.RESEND_API_KEY;
const TRIGGER_SECRET = process.env.TRIGGER_SECRET;
const APP_SECRET = process.env.APP_SECRET; // separate secret, used only by the app's live translation calls
const TRANSLATE_API_KEY = process.env.TRANSLATE_API_KEY;
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY; // separate key, used only for reading receipt/invoice photos
const FROM_EMAIL = 'reports@hardercontracting.ca';
   const SAMSARA_API_TOKEN = process.env.SAMSARA_API_TOKEN;
// Same slug used for a mechanic's synthetic login email and their Firebase
// key elsewhere — must exactly match emailForMechanic() in the app, or
// lookups here will silently fail to find the right account.
function slugify(name) {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

// A person can have an address from the iPhone app (native) and one from the
// web app (token). Send to the iPhone app first, so one phone doesn't buzz
// twice, and fall back to the web one if that fails.
function canPush(info) {
  return !!(info && (info.native || info.token) && info.enabled !== false);
}

async function sendPush(info, notification, failure) {
  for (const token of [info.native, info.token].filter(Boolean)) {
    try {
      await admin.messaging().send({ token, notification, apns: { payload: { aps: { sound: 'default' } } } });
      return;
    } catch (err) {
      console.error(failure, err);
    }
  }
}

// Sends a photo of a vendor receipt/invoice to Claude and asks for the
// handful of fields worth pulling into a work order draft. Returns null
// fields for anything that wasn't legible rather than guessing.
async function extractReceiptInfo(base64Image, mediaType) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 500,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: mediaType, data: base64Image } },
            {
              type: 'text',
              text: 'This is a photo of a vendor receipt, invoice, or work order for equipment repair/maintenance. Extract what you can read. Respond with ONLY valid JSON, no markdown formatting, no explanation, exactly this shape: {"vendor": string or null, "date": "YYYY-MM-DD" or null, "description": string describing the work/parts done, "amount": string like "$123.45" or null, "unit": string if a unit/equipment number is visible or null}. If the photo is unclear or something is not legible, use null for that field rather than guessing.',
            },
          ],
        },
      ],
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Claude API error: ${res.status} ${body}`);
  }
  const data = await res.json();
  const text = (data.content || []).map((c) => c.text || '').join('');
  const cleaned = text.replace(/```json|```/g, '').trim();
  return JSON.parse(cleaned);
}

async function translateText(text, targetLang) {
  const res = await fetch(`https://translation.googleapis.com/language/translate/v2?key=${TRANSLATE_API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ q: text, target: targetLang, format: 'text' }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Translate API error: ${res.status} ${body}`);
  }
  const data = await res.json();
  return data.data.translations[0].translatedText;
}

// Saves a backup file and returns a link that only works with its random token.
async function saveBackup(data, dateStr) {
  const bucket = admin.storage().bucket('harder-contracting.firebasestorage.app');
  const path = `backups/backup-${dateStr}.json`;
  const token = require('crypto').randomUUID();
  await bucket.file(path).save(JSON.stringify(data), {
    resumable: false,
    contentType: 'application/json',
    metadata: {
      contentDisposition: `attachment; filename="backup-${dateStr}.json"`,
      metadata: { firebaseStorageDownloadTokens: token },
    },
  });
  return `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(path)}?alt=media&token=${token}`;
}

async function sendEmail({ to, subject, text, attachments }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from: FROM_EMAIL, to, subject, text, attachments }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Resend API error: ${res.status} ${body}`);
  }
  return res.json();
}

// Production shift hours, rounded per shift to the nearest half hour — the same
// rule mechanic clock-in/out entries use. Extra tasks and downtime are NOT
// rounded; those stay exactly as the employee entered them.
function shiftPaidHours(s) {
  if (!s || !s.start || !s.end) return 0;
  const raw = Math.max(0, (new Date(s.end) - new Date(s.start)) / 1000 / 60 / 60);
  // Banked hours moved onto this sheet (WT1 15-hour cap) count as paid hours too.
  const banked = ((s.bankedIn) || []).reduce((a, b) => a + (parseFloat(b && b.hours) || 0), 0);
  return Math.round(raw * 2) / 2 + banked;
}

// Cooks are paid a day rate: their timesheet entry has dayType (half /
// threeQuarter / full) and notes, with clock-in = clock-out (0 hours).
const COOK_DAYS = { half: { label: 'Half day', days: 0.5 }, threeQuarter: { label: '3/4 day', days: 0.75 }, full: { label: 'Full day', days: 1 } };
function cookDayInfo(e) { return (e && e.dayType && COOK_DAYS[e.dayType]) || null; }
function cookDayText(e) { const i = cookDayInfo(e); return i ? i.label + (e.notes ? ': ' + e.notes : '') : ''; }

function computeHours(e) {
  if (!e.clockIn || !e.clockOut) return 0;
  let ms = new Date(e.clockOut) - new Date(e.clockIn);
  if (e.lunchStart && e.lunchEnd) ms -= new Date(e.lunchEnd) - new Date(e.lunchStart);
  const rawHours = Math.max(0, ms / 1000 / 60 / 60);
  return Math.round(rawHours * 2) / 2;
}


// ---- Alberta-time helpers (Cloud Run itself runs in UTC) -----------------
const TZ = 'America/Edmonton';
function edmontonYMD(date) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const get = (t) => Number(parts.find((p) => p.type === t).value);
  return { y: get('year'), m: get('month'), d: get('day') };
}
function ymdStr(y, m, d) {
  return new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10); // pure calendar math, no timezone drift
}
// Time of day in Alberta time, e.g. "7:05 a.m." — replaces toLocaleTimeString(), which used the server's UTC clock.
function fmtT(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d)) return '';
  return d.toLocaleTimeString('en-CA', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });
}
// The Alberta calendar date a shift ended on (a night shift ending 11pm Alberta is already "tomorrow" in UTC).
function shiftEndDate(s) {
  if (!s || !s.end) return '';
  const d = new Date(s.end);
  if (isNaN(d)) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
// ---- Ticket numbers -------------------------------------------------------
// One number per person per day, kept in its own place (tickets/) so saved
// timesheets are never rewritten. The web and iPhone apps use the same keys.
let TICKETS = {};
function ticketKey(name, date) {
  return `${String(name || '').replace(/[.#$/\[\]]/g, '_')}|${date}`;
}
function ticketFor(name, date) {
  const n = TICKETS[ticketKey(name, date)];
  return n ? 'HC-' + String(n).padStart(5, '0') : '';
}
// Finished days that need a number, oldest first.
function ticketDays(timesheets, shifts) {
  const days = {};
  const add = (name, date) => { if (name && date) days[ticketKey(name, date)] = date; };
  Object.values(timesheets || {}).forEach((e) => { if (e && (e.clockOut || e.dayType)) add(e.mechanic, e.date); });
  Object.values(shifts || {}).forEach((s) => { if (s && s.end) add(s.employee, shiftEndDate(s)); });
  return Object.keys(days).sort((a, b) => days[a].localeCompare(days[b]) || a.localeCompare(b));
}
// Numbers any day that doesn't have one yet. Never changes a number already given.
async function ensureTickets(timesheets, shifts) {
  try {
    const ref = admin.database().ref('tickets');
    TICKETS = ((await ref.child('ids').once('value')).val()) || {};
    const need = ticketDays(timesheets, shifts).filter((k) => !TICKETS[k]);
    if (need.length === 0) return;
    const res = await ref.transaction((t) => {
      const next = t || {};
      next.ids = next.ids || {};
      next.last = next.last || 0;
      need.forEach((k) => { if (!next.ids[k]) next.ids[k] = ++next.last; });
      return next;
    });
    TICKETS = (res.snapshot.val() || {}).ids || {};
  } catch (err) {
    console.error('Ticket numbers failed:', err); // reports still go out
  }
}
// The first numbering of everything already saved. Runs once.
async function backfillTickets() {
  const db = admin.database();
  if ((await db.ref('tickets/last').once('value')).exists()) return;
  const [ts, ps] = await Promise.all([db.ref('timesheetEntries').once('value'), db.ref('productionShiftRecords').once('value')]);
  await ensureTickets(ts.val(), ps.val());
}
// CSV bytes with a UTF-8 BOM so Excel reads dashes/accents correctly instead of showing "â€”".
function csvBuffer(csv) {
  return Buffer.from('﻿' + csv, 'utf8');
}

function toCsvRows(rows) {
  return rows.map((r) => r.map((c) => `"${String(c || '').replace(/"/g, '""')}"`).join(',')).join('\n');
}

// Pay week runs Sunday-Saturday, same convention the app itself uses.
// Given "now" (whenever this actually fires), finds the most recently
// COMPLETED week — e.g. if this runs on a Monday, that's last Sunday
// through last Saturday, not whatever partial week is currently in
// progress.
function getMostRecentCompletedWeek(now) {
  const { y, m, d } = edmontonYMD(now);
  const todayUTC = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = todayUTC.getUTCDay(); // 0 = Sunday .. 6 = Saturday, in Alberta
  const daysSinceSaturday = (dayOfWeek + 1) % 7;
  const sat = new Date(todayUTC); sat.setUTCDate(sat.getUTCDate() - daysSinceSaturday);
  const start = new Date(sat); start.setUTCDate(start.getUTCDate() - 6);
  return { startStr: start.toISOString().slice(0, 10), endStr: sat.toISOString().slice(0, 10) };
}


// Weekly production summary workbook — one row per production employee for the
// period, with hours, downtime, productive hours (hours minus downtime) and
// production per productive hour. Sent as a second attachment on the Monday
// email. Rates are live formulas, so they stay right if a number is edited.
const DOWNTIME_FLAG_PERCENT = 10; // flag a row when downtime is at least this % of hours
function shiftDowntimeHours(s) {
  return ((s && s.downtimeLog) || []).reduce((sum, d) => {
    if (!d || !d.start) return sum;
    const end = d.end || s.end;
    if (!end) return sum;
    const ms = new Date(end) - new Date(d.start);
    return sum + (ms > 0 ? ms / 3600000 : 0);
  }, 0);
}
function productionSummaryXlsx(startStr, endStr, productionShifts, unitTypesMap) {
  const shifts = Object.values(productionShifts || {}).filter((x) => x && x.end && x.employee && shiftEndDate(x) >= startStr && shiftEndDate(x) <= endStr);
  const people = {};
  shifts.forEach((x) => {
    const p = people[x.employee] || (people[x.employee] = { machines: [], days: {}, hours: 0, down: 0, trees: 0, spruce: 0, aspen: 0, loads: 0, piles: 0, types: {} });
    if (x.machine && !p.machines.includes(x.machine)) p.machines.push(x.machine);
    p.days[shiftEndDate(x)] = true;
    p.hours += shiftPaidHours(x);
    p.down += shiftDowntimeHours(x);
    const type = machineType(x.machine, unitTypesMap);
    p.types[type] = true;
    if (type === 'buncher') p.trees += parseFloat(x.trees) || 0;
    if (type === 'skidder' || type === 'processor') { p.spruce += parseFloat(x.spruce) || 0; p.aspen += parseFloat(x.aspen) || 0; }
    if (type === 'loader') { p.loads += parseFloat(x.loadCount) || 0; p.piles += parseFloat(x.topPileCount) || 0; }
  });
  const names = Object.keys(people).sort((a, b) => a.localeCompare(b));
  const header = ['Employee', 'Machine(s)', 'Days', 'Hours', 'Downtime hrs', 'Downtime %', 'Productive hrs', 'Trees', 'Spruce', 'Aspen', 'Loads', 'Top piles', 'Stems / hr', 'Spruce / hr', 'Aspen / hr', 'Loads / hr', 'Flag'];
  const rows = [
    ['Harder Contracting — Production Summary'],
    [`Week: ${startStr} to ${endStr}`],
    [],
    header,
  ];
  const first = rows.length; // 0-based index of the first data row
  names.forEach((n) => {
    const p = people[n];
    rows.push([
      n, p.machines.join(', '), Object.keys(p.days).length, p.hours, p.down, '', '',
      p.types.buncher ? p.trees : '', (p.types.skidder || p.types.processor) ? p.spruce : '', (p.types.skidder || p.types.processor) ? p.aspen : '',
      p.types.loader ? p.loads : '', p.types.loader ? p.piles : '',
      '', '', '', '', '',
    ]);
  });
  const last = rows.length - 1;
  const totalIdx = rows.length;
  rows.push(['Total', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '']);
  rows.push([]);
  rows.push([`Productive hours = hours minus downtime. Stems / hr = trees (or spruce + aspen) per productive hour; spruce and aspen per hour split that total. ⚠ = downtime is ${DOWNTIME_FLAG_PERCENT}% or more of hours.`]);

  const ws = XLSX.utils.aoa_to_sheet(rows);
  const num = (r, c, f, v, z) => { ws[XLSX.utils.encode_cell({ r, c })] = { t: 'n', f, v, z }; };
  const str = (r, c, f, v) => { ws[XLSX.utils.encode_cell({ r, c })] = { t: 's', f, v }; };
  const col = (c) => XLSX.utils.encode_col(c);
  names.forEach((n, i) => {
    const r = first + i;
    const x = r + 1; // Excel row number
    const p = people[n];
    const prod = Math.max(0, p.hours - p.down);
    // plain numbers (not text) for the hand-entered columns
    ws[XLSX.utils.encode_cell({ r, c: 3 })] = { t: 'n', v: p.hours, z: '0.00' };
    ws[XLSX.utils.encode_cell({ r, c: 4 })] = { t: 'n', v: Math.round(p.down * 100) / 100, z: '0.00' };
    const pct = p.hours > 0 ? (p.down / p.hours) * 100 : 0;
    if (p.hours > 0) num(r, 5, `E${x}/D${x}`, p.down / p.hours, '0.0%');
    num(r, 6, `MAX(0,D${x}-E${x})`, prod, '0.00');
    if (prod > 0) {
      const stems = p.trees + p.spruce + p.aspen;
      if (stems > 0) num(r, 12, `(N(H${x})+N(I${x})+N(J${x}))/G${x}`, stems / prod, '0.0');
      if (p.types.skidder || p.types.processor) {
        num(r, 13, `N(I${x})/G${x}`, p.spruce / prod, '0.0');
        num(r, 14, `N(J${x})/G${x}`, p.aspen / prod, '0.0');
      }
      if (p.types.loader) num(r, 15, `N(K${x})/G${x}`, p.loads / prod, '0.0');
    }
    str(r, 16, `IF(F${x}>=${DOWNTIME_FLAG_PERCENT / 100},"⚠ downtime","")`, pct >= DOWNTIME_FLAG_PERCENT ? '⚠ downtime' : '');
    [7, 8, 9, 10, 11].forEach((c) => { const cell = ws[XLSX.utils.encode_cell({ r, c })]; if (cell && cell.t === 'n') cell.z = '#,##0'; });
  });
  if (names.length > 0) {
    const sumTo = (c) => `SUM(${col(c)}${first + 1}:${col(c)}${last + 1})`;
    const totalHours = names.reduce((a, n) => a + people[n].hours, 0);
    const totalDown = names.reduce((a, n) => a + people[n].down, 0);
    num(totalIdx, 3, sumTo(3), totalHours, '0.00');
    num(totalIdx, 4, sumTo(4), Math.round(totalDown * 100) / 100, '0.00');
    if (totalHours > 0) num(totalIdx, 5, `E${totalIdx + 1}/D${totalIdx + 1}`, totalDown / totalHours, '0.0%');
    num(totalIdx, 6, sumTo(6), Math.max(0, totalHours - totalDown), '0.00');
  }
  ws['!cols'] = [18, 14, 6, 9, 12, 11, 13, 9, 9, 9, 8, 10, 11, 11, 11, 10, 13].map((w) => ({ wch: w }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Production summary');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

// Only the one most recently completed week now, not the whole history —
// this used to include every entry ever recorded, which is exactly what
// was making the weekly email grow every single week.
//
// One row per person per day — mechanics and machine operators alike.
// Timesheet hours/jobs and that same day's production shifts (block,
// machine, and whatever production numbers apply for that machine
// type — reuses the app's own productionSummary()) sit side by side in
// the same row, so a pure operator with no timesheet entries still
// gets a row instead of being left out entirely.
function timesheetsToCsv(timesheets, startStr, endStr, productionShifts, unitTypesMap) {
  const rows = [
    ['Person', 'Date', 'Ticket #', 'Clock In', 'Clock Out', 'Break Start', 'Break End', 'Worked Through Break', 'Paid Hours', 'Day', 'Jobs / Notes', 'Block(s)', 'Machine(s)', 'Production Hours', 'Production'],
  ];
  const filteredEntries = Object.values(timesheets || {}).filter((e) => e.date && e.date >= startStr && e.date <= endStr);
  const filteredShifts = Object.values(productionShifts || {}).filter((s) => s.end && shiftEndDate(s) >= startStr && shiftEndDate(s) <= endStr);

  const byPersonDate = {};
  filteredEntries.forEach((e) => {
    const key = (e.mechanic || '') + '|' + e.date;
    if (!byPersonDate[key]) byPersonDate[key] = { name: e.mechanic || '', date: e.date, entries: [], shifts: [] };
    byPersonDate[key].entries.push(e);
  });
  filteredShifts.forEach((s) => {
    const d = shiftEndDate(s);
    const key = (s.employee || '') + '|' + d;
    if (!byPersonDate[key]) byPersonDate[key] = { name: s.employee || '', date: d, entries: [], shifts: [] };
    byPersonDate[key].shifts.push(s);
  });
  Object.values(byPersonDate).forEach((day) => {
    day.entries.sort((a, b) => new Date(a.clockIn || 0) - new Date(b.clockIn || 0));
    day.shifts.sort((a, b) => new Date(a.start || 0) - new Date(b.start || 0));
  });

  const cookTotals = {};
  Object.keys(byPersonDate).sort().forEach((key) => {
    const day = byPersonDate[key];
    const hrs = day.entries.reduce((sum, e) => sum + computeHours(e), 0);
    const dayStr = day.entries.map((e) => cookDayInfo(e) ? cookDayInfo(e).label : '').filter(Boolean).join(' | ');
    const jobsStr = day.entries.flatMap((e) => cookDayInfo(e) ? (e.notes ? [e.notes] : []) : Object.values(e.jobs || {}).map((j) => `${j.unit}: ${j.hours}h${j.desc ? ' - ' + j.desc : ''}`)).join(' | ');
    cookTotals[day.name] = (cookTotals[day.name] || 0) + day.entries.reduce((sum, e) => sum + (cookDayInfo(e) ? cookDayInfo(e).days : 0), 0);
    const workedThroughBreak = day.entries.some((e) => e.skippedLunch) ? 'Yes' : 'No';

    const shiftHrs = day.shifts.reduce((sum, s) => sum + shiftPaidHours(s), 0);
    const blocks = [...new Set(day.shifts.map((s) => s.block).filter(Boolean))].join(' | ');
    const machines = [...new Set(day.shifts.map((s) => s.machine).filter(Boolean))].join(' | ');
    const productionStr = day.shifts.map((s) => productionSummary(s, unitTypesMap)).filter((p) => p && p !== '—').join(' | ');

    rows.push([
      day.name,
      day.date,
      ticketFor(day.name, day.date),
      day.entries.map((e) => cookDayInfo(e) ? '' : fmtT(e.clockIn)).filter(Boolean).join(' / '),
      day.entries.map((e) => cookDayInfo(e) ? '' : fmtT(e.clockOut)).filter(Boolean).join(' / '),
      day.entries.map((e) => fmtT(e.lunchStart)).filter(Boolean).join(' / '),
      day.entries.map((e) => fmtT(e.lunchEnd)).filter(Boolean).join(' / '),
      workedThroughBreak,
      hrs.toFixed(2),
      dayStr,
      jobsStr,
      blocks,
      machines,
      shiftHrs.toFixed(2),
      productionStr,
    ]);
  });
  Object.keys(cookTotals).sort().filter((n) => cookTotals[n] > 0).forEach((n) => {
    rows.push([n, 'Cook days (day rate) total:', '', '', '', '', '', '', '', String(cookTotals[n]), '', '', '', '', '']);
  });
  // One production total per person for the whole period, by tree type.
  const prodTotals = {};
  filteredShifts.forEach((s) => {
    const type = machineType(s.machine, unitTypesMap);
    if (type !== 'buncher' && type !== 'skidder' && type !== 'processor' && type !== 'loader') return;
    const name = s.employee || '';
    if (!prodTotals[name]) prodTotals[name] = { hours: 0, trees: 0, spruce: 0, aspen: 0, loads: 0, piles: 0, types: {} };
    const t = prodTotals[name];
    t.types[type] = true;
    t.hours += shiftPaidHours(s);
    t.trees += parseFloat(s.trees) || 0;
    t.spruce += parseFloat(s.spruce) || 0;
    t.aspen += parseFloat(s.aspen) || 0;
    t.loads += parseFloat(s.loadCount) || 0;
    t.piles += parseFloat(s.topPileCount) || 0;
  });
  Object.keys(prodTotals).sort().forEach((n) => {
    const t = prodTotals[n];
    const parts = [];
    if (t.types.buncher) parts.push(`${t.trees} trees`);
    if (t.types.skidder || t.types.processor) parts.push(`${t.spruce} spruce`, `${t.aspen} aspen`);
    if (t.types.loader) parts.push(`${t.loads} loads`, `${t.piles} top piles`);
    rows.push([n, 'Production total:', '', '', '', '', '', '', '', '', '', '', '', t.hours.toFixed(2), parts.join(', ')]);
  });
  return toCsvRows(rows);
}

// Semi-monthly billing period ("biweekly" in the app's own wording, but
// implemented as calendar halves — 1st-15th and 16th-end-of-month — same
// self-checking pattern as the monthly hours summary below, so this needs
// no stored "last sent" state and can't drift out of sync with itself.
// Given "now" (whenever the job actually fires), returns the period that
// JUST completed: if today is the 1st, that's the 16th through the end of
// last month; if today is the 16th, that's the 1st through the 15th of
// THIS month. Any other day, billingPeriodOrNull below returns null and
// the caller skips the run — the job is meant to be scheduled to fire
// daily and self-check, exactly like the monthly summary already does.
function getBillingPeriod(now) {
  const { y, m, d } = edmontonYMD(now);
  if (d === 1) {
    return { startStr: ymdStr(y, m - 1, 16), endStr: ymdStr(y, m, 0) };
  }
  if (d === 16) {
    return { startStr: ymdStr(y, m, 1), endStr: ymdStr(y, m, 15) };
  }
  return null;
}

// Extra/billable tasks logged on production shifts (shift.extraTasks —
// each just a free-text description + hours, no block number, by design:
// Joe wanted this kept simple rather than adding a block field), grouped
// by employee per the same choice. Only shifts whose END date falls in
// the period count, same convention as the weekly/monthly reports above.
// A subtotal row closes out each employee's block, and a grand total row
// closes out the sheet — so the email is readable at a glance even before
// anyone opens the actual line items.
function extraTaskBillingCsv(productionShifts, startStr, endStr, unitTypesMap) {
  const rows = [['Employee', 'Date', 'Ticket #', 'Unit', 'Description', 'Hours']];
  const filteredShifts = Object.values(productionShifts || {}).filter(
    (s) => s.end && shiftEndDate(s) >= startStr && shiftEndDate(s) <= endStr && (s.extraTasks || []).length > 0
  );

  const byEmployee = {};
  filteredShifts.forEach((s) => {
    const name = s.employee || 'Unknown';
    if (!byEmployee[name]) byEmployee[name] = [];
    (s.extraTasks || []).forEach((t) => {
      const hrs = parseFloat(t.hours) || 0;
      if (hrs > 0) byEmployee[name].push({ date: shiftEndDate(s), unit: unitWithType(s.machine, unitTypesMap), desc: t.desc || '', hours: hrs });
    });
  });

  let grandTotal = 0;
  Object.keys(byEmployee).sort((a, b) => a.localeCompare(b)).forEach((name) => {
    const tasks = byEmployee[name].sort((a, b) => a.date.localeCompare(b.date));
    if (tasks.length === 0) return;
    let subtotal = 0;
    tasks.forEach((t) => {
      rows.push([name, t.date, ticketFor(name, t.date), t.unit, t.desc, t.hours.toFixed(2)]);
      subtotal += t.hours;
    });
    rows.push(['', '', '', '', `${name} subtotal:`, subtotal.toFixed(2)]);
    grandTotal += subtotal;
  });

  if (rows.length === 1) {
    rows.push(['No extra/billable tasks logged this period.', '', '', '', '', '']);
  } else {
    rows.push(['', '', '', '', 'Total:', grandTotal.toFixed(2)]);
  }

  return toCsvRows(rows);
}

// ---- Printable timesheets for the billing email ---------------------------
// One PDF per employee who had extra billable hours: ONLY the days that had
// extra hours, one timesheet per person per day (all that day's stretches
// together), laid out like the app's print view, two per page (half-page
// each, dashed cut line between). A day with too many stretches to fit in
// half a page takes a full page instead.
function fmtHrsMin(h) {
  const m = Math.round(h * 60);
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}
function fmtLongDate(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString('en-CA', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}
function billingDayCards(productionShifts, startStr, endStr) {
  const byPerson = {};
  Object.values(productionShifts || {}).forEach((s) => {
    if (!s || !s.end || !s.employee) return;
    const d = shiftEndDate(s);
    if (d < startStr || d > endStr) return;
    const key = s.employee + '|' + d;
    if (!byPerson[key]) byPerson[key] = { name: s.employee, date: d, shifts: [] };
    byPerson[key].shifts.push(s);
  });
  const out = {};
  Object.values(byPerson).forEach((day) => {
    const hasExtra = day.shifts.some((s) => (s.extraTasks || []).some((t) => (parseFloat(t.hours) || 0) > 0));
    if (!hasExtra) return;
    day.shifts.sort((a, b) => new Date(a.start || 0) - new Date(b.start || 0));
    (out[day.name] = out[day.name] || []).push(day);
  });
  Object.values(out).forEach((list) => list.sort((a, b) => a.date.localeCompare(b.date)));
  return out;
}

function renderTimesheetPdf(PDFDocument, name, days, unitTypesMap) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'LETTER', margin: 0, autoFirstPage: true });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    const PW = 612, PH = 792, X = 50, RIGHT = PW - 50, W = RIGHT - X, HALF = PH / 2;
    const GREY = '#555555', INK = '#1B1F19';

    // Draws one day card with its top at `top`. dry=true only measures (returns height used).
    const card = (day, top, dry) => {
      let y = top + 22;
      const txt = (t, x, opts) => {
        const o = Object.assign({ width: W - (x - X) }, opts || {});
        const h = doc.heightOfString(String(t), o);
        if (!dry) doc.text(String(t), x, y, o);
        return h;
      };
      const stretches = day.shifts;
      const units = [...new Set(stretches.map((s) => s.machine).filter(Boolean))].map((u) => unitWithType(u, unitTypesMap)).join(' / ');
      const totalH = stretches.reduce((a, s) => a + shiftPaidHours(s), 0);
      const first = stretches[0], last = stretches[stretches.length - 1];
      if (!dry) {
        doc.font('Helvetica-Bold').fontSize(14).fillColor(INK).text(name, X, y, { width: 300, lineBreak: false });
        doc.font('Helvetica').fontSize(9).fillColor(GREY).text(`${fmtLongDate(day.date)} · `, X, y + 17, { continued: true, lineBreak: false });
        doc.font('Helvetica-Bold').fillColor(INK).text(`Unit ${units || '—'}${ticketFor(day.name, day.date) ? `   Ticket ${ticketFor(day.name, day.date)}` : ''}`, { lineBreak: false });
        doc.font('Helvetica').fontSize(9).fillColor(GREY).text(`${fmtT(first.start)} – ${fmtT(last.end)}`, X, y, { width: W, align: 'right', lineBreak: false });
        doc.font('Helvetica-Bold').fontSize(11).fillColor(INK).text(fmtHrsMin(totalH), X, y + 14, { width: W, align: 'right', lineBreak: false });
      }
      y += 40;
      const row = (label, value, bold) => {
        if (!dry) doc.font('Helvetica').fontSize(9.5).fillColor(GREY).text(label, X, y, { width: 95, lineBreak: false });
        if (!dry) doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9.5).fillColor(INK);
        const h = txt(value, X + 100, { fontSize: 9.5 });
        y += Math.max(h, 12) + 2;
      };
      stretches.forEach((s, i) => {
        if (stretches.length > 1) {
          if (!dry) doc.font('Helvetica-Bold').fontSize(9).fillColor(GREY).text(`${unitWithType(s.machine, unitTypesMap)}  ${fmtT(s.start)} – ${fmtT(s.end)}`, X, y, { width: W, lineBreak: false });
          y += 13;
        }
        if (s.block) row('Block', s.block);
        if (s.startHours || s.endHours) row('Machine hours', `${s.startHours || '—'} to ${s.endHours || '—'}`);
        const prod = productionSummary(s, unitTypesMap);
        if (prod && prod !== '—') row('Production', prod);
        const fuel = s.fuelLog ? Object.entries(s.fuelLog).filter(([, v]) => v && v[0]).map(([u, v]) => `${u}: ${v[0]} L`) : [];
        if (fuel.length) row('Fuel delivered', fuel.join(', '));
        (s.downtimeLog || []).forEach((d) => row('Downtime', `${fmtT(d.start || d.time)} – ${d.end ? fmtT(d.end) : 'ongoing'} — ${d.reason || d.note || ''}`));
        if (s.notes) row('Notes', s.notes);
      });
      // Extra billable tasks for the day
      stretches.forEach((s) => (s.extraTasks || []).forEach((t) => {
        const hrs = parseFloat(t.hours) || 0;
        if (hrs <= 0) return;
        if (!dry) {
          doc.font('Helvetica-Bold').fontSize(9.5).fillColor(INK).text('Extra billable', X, y, { width: 95, lineBreak: false });
          doc.font('Helvetica').text(t.desc || '', X + 100, y, { width: W - 160, lineBreak: false });
          doc.text(`${hrs.toFixed(2)} h`, X, y, { width: W, align: 'right', lineBreak: false });
        }
        y += 14;
      }));
      // Signature (last stretch that has one)
      y += 6;
      const sigShift = [...stretches].reverse().find((s) => s.signature);
      if (!dry) {
        doc.font('Helvetica').fontSize(9).fillColor(GREY).text('Signature:', X, y, { width: 60, lineBreak: false });
        if (sigShift) {
          try {
            const m = /^data:image\/(png|jpeg|jpg);base64,(.+)$/.exec(sigShift.signature);
            if (m) doc.image(Buffer.from(m[2], 'base64'), X + 60, y - 4, { fit: [160, 36] });
          } catch (e) { /* unreadable signature image: leave blank */ }
        } else {
          doc.fillColor(GREY).text('Not signed', X + 60, y, { lineBreak: false });
        }
      }
      y += 36;
      return y - top;
    };

    let used = 0; // on the current page: 0 = empty, 1 = top half used, 2 = full
    days.forEach((day) => {
      const full = card(day, 0, true) > HALF - 14;
      if (full) {
        if (used > 0) doc.addPage();
        card(day, 0, false);
        used = 2;
        return;
      }
      if (used === 2) { doc.addPage(); used = 0; }
      if (used === 0) {
        card(day, 0, false);
        used = 1;
      } else {
        doc.save().dash(3, { space: 3 }).moveTo(40, HALF).lineTo(PW - 40, HALF).strokeColor('#999999').stroke().undash().restore();
        card(day, HALF, false);
        used = 2;
      }
    });
    doc.end();
  });
}

// CSV summary + one printable PDF per employee that had extra billable hours.
async function buildBillingAttachments(productionShifts, unitTypesMap, startStr, endStr) {
  const csv = extraTaskBillingCsv(productionShifts, startStr, endStr, unitTypesMap);
  const attachments = [{ filename: `extra-task-billing-${startStr}.csv`, content: csvBuffer(csv).toString('base64') }];
  const cards = billingDayCards(productionShifts, startStr, endStr);
  const names = Object.keys(cards).sort((a, b) => a.localeCompare(b));
  if (names.length) {
    const PDFDocument = require('pdfkit');
    for (const n of names) {
      const buf = await renderTimesheetPdf(PDFDocument, n, cards[n], unitTypesMap);
      attachments.push({ filename: `timesheets-${n.replace(/[^A-Za-z0-9]+/g, '-')}-${startStr}.pdf`, content: buf.toString('base64') });
    }
  }
  return { attachments, people: names.length };
}

// Same slug rule the app uses for unit names in unitTypes (Firebase-illegal
// characters only — NOT the same slugify() used for mechanic emails above,
// which lowercases and strips spaces). Needed to look up a machine's type
// the same way the app does client-side.
function slugForUnit(name) {
  if (typeof name !== 'string') return '';
  return name.trim().replace(/[.#$\[\]/]/g, '-');
}
function machineType(name, unitTypesMap) {
  return (unitTypesMap || {})[slugForUnit(name || '')];
}
// Unit number with the kind of machine, e.g. "B4 (Buncher)".
const UNIT_TYPE_NAMES = {
  buncher: 'Buncher', processor: 'Processor', skidder: 'Skidder', loader: 'Log Loader',
  crawler: 'Crawler', grader: 'Grader', winch: 'Winch Truck', fuel: 'Fuel Truck', excavator: 'Excavator',
  truck: 'Service Truck', pickup: 'Pickup', trailer: 'Trailer', lightTower: 'Light Tower', genset: 'Genset',
};
function unitWithType(unit, unitTypesMap) {
  const type = UNIT_TYPE_NAMES[machineType(unit, unitTypesMap)];
  return unit && type ? `${unit} (${type})` : (unit || '');
}
// Mirrors the app's own productionSummary() — same field names per machine
// type, so a block's production numbers here read exactly like they do in
// the app itself.
function productionSummary(s, unitTypesMap) {
  const type = machineType(s.machine, unitTypesMap);
  // A 0 (never blank) when a number wasn't entered, so a missing count is
  // visible as a zero instead of looking like the figure was dropped.
  if (type === 'buncher') return `${s.trees || 0} trees`;
  if (type === 'skidder' || type === 'processor') return `${s.spruce || 0} spruce, ${s.aspen || 0} aspen`;
  if (type === 'loader') return `${s.loadCount || 0} loads, ${s.topPileCount || 0} top piles`;
  if (type === 'fuel') {
    const total = Object.values(s.fuelLog || {}).flat().reduce((sum, v) => sum + (parseFloat(v) || 0), 0);
    return total > 0 ? `${total} L delivered` : '—';
  }
  return '—';
}

// Totals per mechanic for the month that JUST ended — this fires on the
// 1st of the month specifically so the month being reported on is always
// fully complete by the time it runs, rather than trying to catch the
// last day of the month itself and risking missing anyone still clocked
// in late that evening. Builds one tab per mechanic, every day of the
// month listed (blank if nothing happened) so nothing looks like it
// might be missing.
//
// One combined table, not separate timesheet/production sections — a day
// can take more than one row when there's more to show (a second clock-in
// after leaving and coming back, or a block breakdown), but only the
// FIRST row for that date carries the date stamp. Any extra rows
// underneath it are still that same day — the next actual date stamp is
// what marks the start of the next day, so there's no need to repeat it.
// This is what gives block numbers room of their own without a wide,
// cluttered single-day row trying to hold everything at once.
// opts (all optional) lets the app's Export button ask for this SAME file for
// any date range: { startStr, endStr, includeMechanics, includeProduction,
// name (just one person), totalLabel }. With no opts it is the automatic
// monthly email: the previous full calendar month, everyone.
function monthlySummaryXlsx(timesheets, productionShifts, unitTypesMap, receiptsMap, opts) {
  opts = opts || {};
  let startStr, endStr;
  if (opts.startStr && opts.endStr) {
    startStr = opts.startStr;
    endStr = opts.endStr;
  } else {
    const { y: ny, m: nm } = edmontonYMD(new Date());
    startStr = ymdStr(ny, nm - 1, 1);
    endStr = ymdStr(ny, nm, 0);
  }
  // Every calendar date in the range, so each tab has every day (blank days included).
  const dateList = [];
  for (let t = Date.parse(startStr + 'T00:00:00Z'); t <= Date.parse(endStr + 'T00:00:00Z'); t += 86400000) {
    dateList.push(new Date(t).toISOString().slice(0, 10));
  }
  const totalLabel = opts.totalLabel || 'Month total:';
  const onlyName = opts.name || '';

  const entries = opts.includeMechanics === false ? [] : Object.values(timesheets || {}).filter((e) => e.date && e.date >= startStr && e.date <= endStr && (!onlyName || e.mechanic === onlyName));
  const shifts = opts.includeProduction === false ? [] : Object.values(productionShifts || {}).filter((s) => s.end && shiftEndDate(s) >= startStr && shiftEndDate(s) <= endStr && (!onlyName || s.employee === onlyName));

  // Reimbursement receipts dated this month, each with the file name its
  // photo gets as an email attachment (listed on that employee's own tab).
  const receiptList = Object.values(receiptsMap || {})
    .filter((r) => r && r.date && r.date >= startStr && r.date <= endStr && (!onlyName || r.employee === onlyName))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || 0) - (b.createdAt || 0))
    .map((r, i) => ({ ...r, fname: `receipt-${r.date}-${String(r.employee || 'unknown').replace(/[^a-zA-Z0-9]+/g, '-')}-${i + 1}.jpg` }));
  const receiptsByMechanic = {};
  receiptList.forEach((r) => {
    const name = r.employee || 'Unknown';
    if (!receiptsByMechanic[name]) receiptsByMechanic[name] = [];
    receiptsByMechanic[name].push(r);
  });

  const byMechanic = {};
  entries.forEach((e) => {
    const name = e.mechanic || 'Unknown';
    if (!byMechanic[name]) byMechanic[name] = [];
    byMechanic[name].push(e);
  });
  const shiftsByMechanic = {};
  shifts.forEach((s) => {
    const name = s.employee || 'Unknown';
    if (!byMechanic[name]) byMechanic[name] = []; // ensures a pure machine operator still gets their own tab
    if (!shiftsByMechanic[name]) shiftsByMechanic[name] = [];
    shiftsByMechanic[name].push(s);
  });

  Object.keys(receiptsByMechanic).forEach((name) => { if (!byMechanic[name]) byMechanic[name] = []; }); // someone with only a receipt still gets a tab

  const wb = XLSX.utils.book_new();
  const usedSheetNames = new Set();

  Object.keys(byMechanic).sort().forEach((name) => {
    const entriesByDate = {};
    (byMechanic[name] || []).forEach((e) => {
      if (!entriesByDate[e.date]) entriesByDate[e.date] = [];
      entriesByDate[e.date].push(e);
    });
    Object.values(entriesByDate).forEach((list) => list.sort((a, b) => new Date(a.clockIn || 0) - new Date(b.clockIn || 0)));

    const shiftsByDate = {};
    (shiftsByMechanic[name] || []).forEach((s) => {
      const d = shiftEndDate(s);
      if (!shiftsByDate[d]) shiftsByDate[d] = [];
      shiftsByDate[d].push(s);
    });
    Object.values(shiftsByDate).forEach((list) => list.sort((a, b) => new Date(a.start || 0) - new Date(b.start || 0)));

    const rows = [['Date', 'Block', 'Machine', 'Clock In', 'Clock Out', 'Break Start', 'Break End', 'Worked Through Break', 'Paid Hours', 'Jobs', 'Trees', 'Spruce', 'Aspen', 'Loads', 'Top Piles', 'Fuel Delivered (L)']];
    // Production people get a 0 in their production boxes on days they did not work too,
    // never a blank. Which boxes depends on the machine type(s) they ran this period.
    const myTypes = new Set((shiftsByMechanic[name] || []).map((s) => machineType(s.machine, unitTypesMap)));
    const zT = myTypes.has('buncher') ? 0 : '';
    const zSA = (myTypes.has('skidder') || myTypes.has('processor')) ? 0 : '';
    const zL = myTypes.has('loader') ? 0 : '';
    let total = 0;
    let cookDayTotal = 0;
    let otTotal = 0;
    const prod = { trees: 0, spruce: 0, aspen: 0, loads: 0, piles: 0, buncher: false, sp: false, loader: false };

    for (const dateStr of dateList) {
      const dayEntries = entriesByDate[dateStr] || [];
      const dayShifts = shiftsByDate[dateStr] || [];

      if (dayEntries.length === 0 && dayShifts.length === 0) {
        rows.push([dateStr, '', '', '', '', '', '', '', '', '', zT, zSA, zSA, zL, zL, '']);
        continue;
      }

      let dateShown = false;
      // Overtime = hours past 10 in a day. Banked hours (WT1 15-hour cap) are ALWAYS overtime, so
      // they count as overtime in full even when they land on a day that is otherwise under 10 hours.
      const dayFirstRowIdx = rows.length;
      const dayBanked = dayShifts.reduce((sum, s) => sum + ((s.bankedIn || []).reduce((a, b) => a + (parseFloat(b && b.hours) || 0), 0)), 0);
      const dayHours = dayEntries.filter((e) => !cookDayInfo(e)).reduce((sum, e) => sum + computeHours(e), 0)
        + dayShifts.reduce((sum, s) => sum + shiftPaidHours(s), 0);
      let dayOvertime = Math.min(dayHours, Math.max(dayBanked, dayHours - 10));
      dayOvertime = dayOvertime > 0.004 ? Math.round(dayOvertime * 100) / 100 : 0;
      otTotal += dayOvertime;

      // Regular clock-in/out — a second stretch that day (left and came
      // back) is its own row right under the first, date left blank.
      dayEntries.forEach((e) => {
        const hrs = computeHours(e);
        total += hrs;
        const isCook = !!cookDayInfo(e);
        if (isCook) cookDayTotal += cookDayInfo(e).days;
        const jobsStr = isCook ? (e.notes || '') : Object.values(e.jobs || {}).map((j) => `${j.unit}: ${j.hours}h${j.desc ? ' - ' + j.desc : ''}`).join(', ');
        const cookRow = [
          dateShown ? '' : dateStr,
          '', '',
          isCook ? '' : fmtT(e.clockIn),
          isCook ? '' : fmtT(e.clockOut),
          isCook ? '' : fmtT(e.lunchStart),
          isCook ? '' : fmtT(e.lunchEnd),
          isCook ? '' : (e.skippedLunch ? 'Yes' : 'No'),
          isCook ? '' : Math.round(hrs * 100) / 100,
          jobsStr,
          '', '', '', '', '', '',
        ];
        cookRow.dayText = isCook ? cookDayInfo(e).label : '';
        rows.push(cookRow);
        dateShown = true;
      });

      // Production — one row per block/shift, same "date only on the
      // first row of the day" rule, so a second block that day gets its
      // own row underneath rather than being squeezed into the first.
      dayShifts.forEach((s) => {
        const hrs = shiftPaidHours(s);
        total += hrs;
        const type = machineType(s.machine, unitTypesMap);
        const fuelTotal = type === 'fuel' ? Object.values(s.fuelLog || {}).flat().reduce((sum, v) => sum + (parseFloat(v) || 0), 0) : 0;
        rows.push([
          dateShown ? '' : dateStr,
          s.block || '',
          s.machine || '',
          fmtT(s.start),
          fmtT(s.end),
          '', '', '',
          Math.round(hrs * 100) / 100,
          '',
          type === 'buncher' ? (parseFloat(s.trees) || 0) : '',
          (type === 'skidder' || type === 'processor') ? (parseFloat(s.spruce) || 0) : '',
          (type === 'skidder' || type === 'processor') ? (parseFloat(s.aspen) || 0) : '',
          type === 'loader' ? (parseFloat(s.loadCount) || 0) : '',
          type === 'loader' ? (parseFloat(s.topPileCount) || 0) : '',
          fuelTotal > 0 ? fuelTotal : '',
        ]);
        if (type === 'buncher') { prod.buncher = true; prod.trees += parseFloat(s.trees) || 0; }
        if (type === 'skidder' || type === 'processor') { prod.sp = true; prod.spruce += parseFloat(s.spruce) || 0; prod.aspen += parseFloat(s.aspen) || 0; }
        if (type === 'loader') { prod.loader = true; prod.loads += parseFloat(s.loadCount) || 0; prod.piles += parseFloat(s.topPileCount) || 0; }
        dateShown = true;
      });
      if (dayOvertime > 0 && rows.length > dayFirstRowIdx) rows[dayFirstRowIdx].ot = dayOvertime;
    }
    // Hours are written as real numbers (not text) so Excel can add them up; the totals under the
    // columns are live SUM formulas, filled in after the sheet is built (see below).
    const monthTotalIdx = rows.length;
    rows.push(['', '', '', '', '', '', '', totalLabel, Math.round(total * 100) / 100, '', '', '', '', '', '', '']);
    if (prod.buncher || prod.sp || prod.loader) {
      // This person's own production totals for the whole month, under each column.
      rows.push(['', '', '', '', '', '', '', 'Production totals:', '', '',
        prod.buncher ? prod.trees : '', prod.sp ? prod.spruce : '', prod.sp ? prod.aspen : '',
        prod.loader ? prod.loads : '', prod.loader ? prod.piles : '', '']);
    }
    const cookTotalRow = cookDayTotal > 0 ? ['', '', '', '', '', '', '', 'Cook days (day rate):', '', '', '', '', '', '', '', ''] : null;
    if (cookTotalRow) cookTotalRow.dayText = String(cookDayTotal);
    if (cookTotalRow) rows.push(cookTotalRow);
    // New "Day" column right after Paid Hours (cooks are paid a day rate).
    rows.forEach((r, i) => r.splice(9, 0, i === 0 ? 'Day' : (r.dayText || '')));
    rows[0][10] = 'Jobs / Notes';
    // New last column: overtime hours (hours past 10 in a day; banked hours always count), on the day's first row.
    rows[monthTotalIdx].ot = Math.round(otTotal * 100) / 100;
    rows.forEach((r, i) => { while (r.length < 17) r.push(''); r.push(i === 0 ? 'Overtime hrs' : (r.ot != null ? r.ot : '')); });

    // Ticket number beside the date (blank on rows without one). Done before the
    // receipts are added so their columns don't move.
    rows.forEach((r, i) => r.splice(1, 0, i === 0 ? 'Ticket #' : ticketFor(name, r[0])));

    // Receipts this person photographed for reimbursement, right under
    // their month total.
    const myReceipts = receiptsByMechanic[name] || [];
    let totalOwedIdx = -1, recFirstIdx = -1, recLastIdx = -1, owedValue = 0;
    if (myReceipts.length > 0) {
      const sumR = myReceipts.reduce((sum, r) => sum + (parseFloat(r.amount) || 0), 0);
      rows.push(['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '']);
      rows.push([`REIMBURSE ${name.toUpperCase()} — RECEIPTS FOR COMPANY PURCHASES`, '', '', '', '', '', '', '', '', '', '', '', '', '', '', '']);
      rows.push(['Date', 'Amount ($)', '', 'What it was for', '', '', '', '', 'Receipt photo (click to open; also attached to email)', '', '', '', '', '', '', '']);
      recFirstIdx = rows.length;
      myReceipts.forEach((r) => {
        rows.push([r.date, r.amount === '' || r.amount == null ? '' : (parseFloat(r.amount) || r.amount), '', r.note || '', '', '', '', '', r.fname, '', '', '', '', '', '', '']);
      });
      recLastIdx = rows.length - 1;
      totalOwedIdx = rows.length;
      owedValue = Math.round(sumR * 100) / 100;
      rows.push([`TOTAL OWED TO ${name.toUpperCase()}:`, owedValue, '', '', '', '', '', '', '', '', '', '', '', '', '', '']);
    }

    const ws = XLSX.utils.aoa_to_sheet(rows);
    // Real numbers shown to two decimals, and live SUM formulas for the totals (so if the
    // bookkeeper edits a day, the totals follow). Row 1 is the header; day rows are 2..monthTotalIdx.
    for (let r = 1; r < monthTotalIdx; r++) {
      const cell = ws[XLSX.utils.encode_cell({ r, c: 9 })];
      if (cell && cell.t === 'n') cell.z = '0.00';
    }
    const setSum = (r, c, col, value, fmt) => {
      ws[XLSX.utils.encode_cell({ r, c })] = { t: 'n', f: `SUM(${col}2:${col}${monthTotalIdx})`, v: value, z: fmt };
    };
    setSum(monthTotalIdx, 9, 'J', Math.round(total * 100) / 100, '0.00');
    setSum(monthTotalIdx, 18, 'S', Math.round(otTotal * 100) / 100, '0.00');
    for (let r = 1; r < monthTotalIdx; r++) {
      const c = ws[XLSX.utils.encode_cell({ r, c: 18 })];
      if (c && c.t === 'n') c.z = '0.00';
    }
    if (prod.buncher || prod.sp || prod.loader) {
      const pr = monthTotalIdx + 1;
      if (prod.buncher) setSum(pr, 12, 'M', prod.trees, '0');
      if (prod.sp) { setSum(pr, 13, 'N', prod.spruce, '0'); setSum(pr, 14, 'O', prod.aspen, '0'); }
      if (prod.loader) { setSum(pr, 15, 'P', prod.loads, '0'); setSum(pr, 16, 'Q', prod.piles, '0'); }
    }
    if (totalOwedIdx >= 0) {
      for (let r = recFirstIdx; r <= recLastIdx; r++) {
        const cell = ws[XLSX.utils.encode_cell({ r, c: 1 })];
        if (cell && cell.t === 'n') cell.z = '0.00';
      }
      ws[XLSX.utils.encode_cell({ r: totalOwedIdx, c: 1 })] = { t: 'n', f: `SUM(B${recFirstIdx + 1}:B${recLastIdx + 1})`, v: owedValue, z: '0.00' };
    }
    // Make each receipt's file name a clickable link to the photo.
    myReceipts.forEach((r, i) => {
      const rowIdx = rows.length - 1 - myReceipts.length + i; // 0-based row of this receipt
      const ref = XLSX.utils.encode_cell({ r: rowIdx, c: 8 });
      if (ws[ref] && r.photoUrl) ws[ref].l = { Target: r.photoUrl, Tooltip: 'Open receipt photo' };
    });
    ws['!cols'] = [
      { wch: 12 }, { wch: 11 }, { wch: 8 }, { wch: 10 }, { wch: 11 }, { wch: 11 },
      { wch: 11 }, { wch: 11 }, { wch: 10 }, { wch: 11 }, { wch: 10 }, { wch: 28 },
      { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 10 }, { wch: 12 }, { wch: 12 },
    ];
    // Excel tab names: max 31 characters, and can't contain : \ / ? * [ ]
    const baseName = name.replace(/[:\\/?*[\]]/g, '').slice(0, 31) || 'Sheet';
    let uniqueName = baseName;
    let counter = 2;
    while (usedSheetNames.has(uniqueName)) {
      uniqueName = `${baseName.slice(0, 28)} ${counter}`;
      counter++;
    }
    usedSheetNames.add(uniqueName);
    XLSX.utils.book_append_sheet(wb, ws, uniqueName);
  });

  if (Object.keys(byMechanic).length === 0) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['No shifts logged this month.']]), 'Summary');
  }

  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  return { buffer, startStr, endStr, receiptList };
}







// The business runs on Alberta time — shift schedules like "07:50" are
// meant in that local time, so "now" has to be computed the same way
// rather than in whatever timezone this server happens to run in.
function edmontonHHMM(date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Edmonton', hour: '2-digit', minute: '2-digit', hour12: false }).format(date);
}
function edmontonDateStr(date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Edmonton', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}
function minusMinutes(hhmm, mins) {
  const [h, m] = hhmm.split(':').map(Number);
  let total = h * 60 + m - mins;
  if (total < 0) total += 24 * 60;
  const hh = Math.floor(total / 60).toString().padStart(2, '0');
  const mm = (total % 60).toString().padStart(2, '0');
  return `${hh}:${mm}`;
}

// Called every few minutes by its own Cloud Scheduler job (separate from
// the weekly/monthly ones). Checks whether anyone's shift is starting or
// ending in 5 minutes, and sends a push if so — tracking who's already
// been notified today so a job that runs more than once in that window
// never double-sends.
async function checkShiftReminders() {
  const db = admin.database();
  const [metaSnap, schedulesSnap, tokensSnap, remindedSnap, messagesSnap] = await Promise.all([
    db.ref('meta').once('value'),
    db.ref('mechanicSchedules').once('value'),
    db.ref('pushTokens').once('value'),
    db.ref('shiftRemindersSent').once('value'),
    db.ref('pushMessages').once('value'),
  ]);
  const mechanics = (metaSnap.val() || {}).mechanics || [];
  const schedules = schedulesSnap.val() || {};
  const tokens = tokensSnap.val() || {};
  const reminded = remindedSnap.val() || {};
  const messages = messagesSnap.val() || {};
  const startTitle = messages.startTitle || 'Shift starting soon';
  const startBody = messages.startBody || "Your shift starts at {time} — see you soon!";
  const endTitle = messages.endTitle || 'Shift ending soon';
  const endBody = messages.endBody || "Your shift ends at {time} — don't forget to clock out.";

  const now = new Date();
  const nowHHMM = edmontonHHMM(now);
  const todayStr = edmontonDateStr(now);

  const updates = {};
  const sends = [];

  mechanics.forEach((name) => {
    const slug = slugify(name);
    const sched = schedules[slug] || { start: '07:50', end: '17:50' };
    const tokenInfo = tokens[slug];
    if (!canPush(tokenInfo)) return;

    const startReminder = minusMinutes(sched.start, 5);
    const endReminder = minusMinutes(sched.end, 5);
    const alreadyStart = reminded[slug] && reminded[slug].start === todayStr;
    const alreadyEnd = reminded[slug] && reminded[slug].end === todayStr;

    if (nowHHMM === startReminder && !alreadyStart) {
      sends.push({ to: tokenInfo, title: startTitle, body: startBody.replace(/\{time\}/g, sched.start) });
      updates[`shiftRemindersSent/${slug}/start`] = todayStr;
    }
    if (nowHHMM === endReminder && !alreadyEnd) {
      sends.push({ to: tokenInfo, title: endTitle, body: endBody.replace(/\{time\}/g, sched.end) });
      updates[`shiftRemindersSent/${slug}/end`] = todayStr;
    }
  });

  if (Object.keys(updates).length > 0) {
    await db.ref().update(updates);
  }

  await Promise.all(sends.map((s) => sendPush(s.to, { title: s.title, body: s.body }, 'push send failed')));

  return sends.length;
}

// Called once a day by its own Cloud Scheduler job. Same 25-day-since-last-
// inspection window the in-app Fuel Tank Ledger banner uses (a 5-day
// heads-up on the roughly-monthly cycle), so this and the in-app badge
// always agree on what counts as "due soon." Only actual vehicles (trucks
// and pickups) count, same as the ledger itself — plus any ledger-only
// extra units. Respects the in-app pause toggle (seasonal shutdown) and
// only sends once per day even if this job runs more than once in that
// window. Goes to whoever currently holds the Safety Coordinator role —
// there can be more than one.
async function checkFuelTankReminders() {
  const db = admin.database();
  const [metaSnap, unitTypesSnap, extraUnitsSnap, recordsSnap, rolesSnap, tokensSnap, settingsSnap, sentSnap, subsSnap] = await Promise.all([
    db.ref('meta/units').once('value'),
    db.ref('unitTypes').once('value'),
    db.ref('fuelTankExtraUnits').once('value'),
    db.ref('safetyInspectionRecords').once('value'),
    db.ref('roles').once('value'),
    db.ref('pushTokens').once('value'),
    db.ref('fuelTankReminderSettings').once('value'),
    db.ref('fuelTankReminderSent').once('value'),
    db.ref('fuelTankSubcontractors').once('value'),
  ]);

  const settings = settingsSnap.val() || {};
  if (settings.paused) return { skipped: 'paused', sent: 0 };

  const todayStr = edmontonDateStr(new Date());
  if ((sentSnap.val() || {})[todayStr]) return { skipped: 'already sent today', sent: 0 };

  const units = metaSnap.val() || [];
  const unitTypesMap = unitTypesSnap.val() || {};
  const extraUnits = (extraUnitsSnap.val() || []).filter((u) => typeof u === 'string' && u.trim() && !u.startsWith('!'));
  const records = Object.values(recordsSnap.val() || {});
  const roles = rolesSnap.val() || {};
  const tokens = tokensSnap.val() || {};

  const vehicleUnits = units.filter((u) => {
    const t = unitTypesMap[slugify(u)];
    return t === 'truck' || t === 'pickup';
  });
  // Subcontractors' pickups/equipment ("ABC Logging: P1") count the same way.
  const subRaw = subsSnap.val() || [];
  const subUnits = (Array.isArray(subRaw) ? subRaw : Object.values(subRaw))
    .filter((co) => co && typeof co.name === 'string')
    .flatMap((co) => (Array.isArray(co.units) ? co.units : Object.values(co.units || {})).filter((u) => typeof u === 'string' && u.trim()).map((u) => `${co.name}: ${u}`));
  const allUnits = [...vehicleUnits, ...extraUnits, ...subUnits];

  const dueSoon = allUnits.filter((u) => {
    const unitRecords = records.filter((r) => r.type === 'fuelTank' && r.unit === u);
    if (unitRecords.length === 0) return true;
    const latest = unitRecords.reduce((a, b) => ((a.dateOfInspection || '') > (b.dateOfInspection || '') ? a : b));
    const days = (Date.now() - new Date(latest.dateOfInspection).getTime()) / 86400000;
    return days >= 25;
  });

  if (dueSoon.length === 0) return { skipped: 'nothing due', sent: 0 };

  const safetyCoordinatorSlugs = Object.keys(roles).filter((slug) => roles[slug] === 'safety');
  const sends = safetyCoordinatorSlugs
    .map((slug) => tokens[slug])
    .filter(canPush)
    .map((t) => ({
      to: t,
      title: 'Fuel Tank Ledger — inspections due',
      body: `${dueSoon.length} unit${dueSoon.length === 1 ? '' : 's'} due or overdue: ${dueSoon.join(', ')}`,
    }));

  await Promise.all(sends.map((s) => sendPush(s.to, { title: s.title, body: s.body }, 'fuel tank reminder push send failed')));

  // Marked as sent for today regardless of whether anyone actually had a
  // token to receive it — the check for "was anything due" already ran,
  // and re-running it hourly wouldn't change that answer.
  await db.ref('fuelTankReminderSent/' + todayStr).set(true);

  return { sent: sends.length, dueSoon };
}

// Called on its own schedule (recommend every 15 minutes) by its own Cloud
// Scheduler job — mode=samsaraDiagnostics. Independent of anyone having
// the app open: writes straight to samsaraDiagnostics/{slug} in Firebase,
// which the app already listens to for the map popup, the low-voltage
// banner, and the oil-change-due auto-work-order check.
//
// Voltage is pulled from BOTH Samsara systems (same split the existing
// samsaraLocations/samsaraStats code above already deals with) — Vehicles
// (12V trucks/pickups) and Assets (24V heavy equipment). Engine hours for
// oil-change tracking is only pulled from the Assets endpoint, same as
// the existing samsaraStats engineHours call above — "the machine" being
// due for an oil change is about equipment hours, not vehicle odometers.
// Uses slugForUnit (not slugify) since this writes to a unit-keyed path,
// same convention as unitTypes above — NOT the mechanic-name slugify()
// used for logins/push tokens elsewhere in this file.
//
// A unit's slug only gets touched (and updatedAt only bumped) when this
// poll actually returned a number for it — a unit Samsara didn't report
// on this round keeps its last known reading rather than getting
// clobbered with nothing.
//
// CONFIDENCE NOTE: vehicle batteryMilliVolts is a documented Samsara stat
// type and should just work. Whether the ASSETS endpoint reports
// batteryMilliVolts and engineHours under those same field names depends
// on your Asset Gateway hardware/plan — same caveat as the existing
// samsaraStats engineHours call above. If equipment voltage/hours don't
// show up after deploying, check the logged raw response below (same
// place the samsaraStats confidence note says to look) and adjust the
// field names here to match.

// ---- Low-battery flag via a Samsara TAG --------------------------------
// A Samsara automation (battery voltage under 21 V for 30 s) adds a tag
// named "Battery Low" to the machine. Here we read which machines carry that
// tag and mirror it into samsaraDiagnostics/{unit}/lowBattery so the app can
// show its red banner. When the tag is removed, the flag clears itself.
// Needs only read access to tags + equipment. Change the name with the
// LOW_BATTERY_TAG environment variable if the tag is called something else.
const LOW_BATTERY_TAG = (process.env.LOW_BATTERY_TAG || 'Battery Low').trim();
async function readLowBatteryTag() {
  const headers = { 'Authorization': `Bearer ${SAMSARA_API_TOKEN}`, 'Accept': 'application/json' };
  const norm = (x) => String(x || '').trim().toLowerCase();
  const want = norm(LOW_BATTERY_TAG);
  const tags = [];
  let after = '';
  for (let page = 0; page < 10; page++) {
    const r = await fetch(`https://api.samsara.com/tags?limit=512${after}`, { headers });
    if (!r.ok) throw new Error(`Samsara tags HTTP ${r.status}: ${(await r.text()).slice(0, 300)}`);
    const j = await r.json();
    (j.data || []).forEach((t) => tags.push(t));
    if (j.pagination && j.pagination.hasNextPage && j.pagination.endCursor) after = `&after=${encodeURIComponent(j.pagination.endCursor)}`; else break;
  }
  // A tag can list its members under several keys depending on what it is
  // attached to; gather every {id, name} we find.
  const membersOf = (t) => {
    const out = [];
    ['assets', 'equipment', 'vehicles', 'machines'].forEach((k) => {
      (Array.isArray(t[k]) ? t[k] : []).forEach((m) => { if (m && (m.id || m.name)) out.push({ id: m.id ? String(m.id) : '', name: m.name || '' }); });
    });
    return out;
  };
  const allTags = tags.map((t) => ({ name: t.name || '(unnamed)', count: membersOf(t).length }));
  const tag = tags.find((t) => norm(t.name) === want);
  const ids = await samsaraUnitIds(); // name -> { id, kind }
  const nameById = {};
  Object.keys(ids).forEach((n) => { nameById[String(ids[n].id)] = n; });
  const flaggedNames = [];
  const unmatchedIds = [];
  if (tag) {
    membersOf(tag).forEach((m) => {
      const n = (m.id && nameById[m.id]) || m.name;
      if (n) { if (!flaggedNames.includes(n)) flaggedNames.push(n); } else unmatchedIds.push(m.id);
    });
  }
  return { tagFound: !!tag, allTags, flaggedNames, unmatchedIds, allUnitNames: Object.keys(ids) };
}

async function pollLowBatteryFlags(updates) {
  let info;
  try { info = await readLowBatteryTag(); }
  catch (e) { console.error('Low-battery tag check failed (flags left as they were):', e.message); return; }
  if (!info.tagFound) { console.error(`Low-battery tag "${LOW_BATTERY_TAG}" not found in Samsara — flags left as they were.`); return; }
  const flagged = new Set(info.flaggedNames);
  info.allUnitNames.forEach((n) => {
    updates[`samsaraDiagnostics/${slugForUnit(n)}/lowBattery`] = flagged.has(n);
  });
  flagged.forEach((n) => { updates[`samsaraDiagnostics/${slugForUnit(n)}/lowBattery`] = true; });
}

async function pollSamsaraDiagnostics() {
  const db = admin.database();
  const [vehiclesRes, assetsRes] = await Promise.all([
    fetch('https://api.samsara.com/fleet/vehicles/stats?types=batteryMilliVolts,obdOdometerMeters,gpsOdometerMeters', {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${SAMSARA_API_TOKEN}`, 'Accept': 'application/json' },
    }),
    // Heavy equipment (bunchers, skidders, etc.) lives under Samsara's
    // "equipment" API, not "assets" — /fleet/assets/stats 404s. Equipment
    // stats also don't include a battery-voltage type at all (only real
    // vehicles with a Vehicle Gateway report batteryMilliVolts) — so this
    // call only asks for engine-runtime types. Samsara doesn't expose a
    // direct "engineHours" number for equipment; it's approximated from
    // cumulative powered-on seconds, hence three field names to try.
    fetch('https://api.samsara.com/fleet/equipment/stats?types=obdEngineSeconds,gatewayEngineSeconds,gatewayJ1939EngineSeconds', {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${SAMSARA_API_TOKEN}`, 'Accept': 'application/json' },
    }),
  ]);

  const updates = {};
  let matched = 0;

  if (vehiclesRes.ok) {
    const vehiclesData = await vehiclesRes.json();
    const rawList = vehiclesData.data || vehiclesData.vehicles || [];
    rawList.forEach((v) => {
      const mv = (v.batteryMilliVolts && v.batteryMilliVolts.value) ?? v.batteryMilliVolts;
      const name = v.name || v.vehicleName || '';
      if (typeof mv === 'number' && name) {
        const slug = slugForUnit(name);
        updates[`samsaraDiagnostics/${slug}/voltage`] = Math.round(mv / 100) / 10; // millivolts -> volts, 1 decimal
        updates[`samsaraDiagnostics/${slug}/updatedAt`] = Date.now();
        matched++;
      }
      // Live odometer (km) for the driver log's start/end-of-day reading —
      // the truck's own OBD odometer when it reports one, else the GPS one.
      const meters = (v.obdOdometerMeters && v.obdOdometerMeters.value) ?? (v.gpsOdometerMeters && v.gpsOdometerMeters.value);
      if (name && typeof meters === 'number') {
        updates[`samsaraDiagnostics/${slugForUnit(name)}/odometerKm`] = Math.round(meters / 1000);
      }
    });
  } else {
    console.error('Samsara vehicle diagnostics error:', vehiclesRes.status, await vehiclesRes.text());
  }

  if (assetsRes.ok) {
    const equipData = await assetsRes.json();
    // CONFIDENCE NOTE: leaving this raw-response log in on purpose — once
    // this has run for real against your Samsara account, check Cloud
    // Run's Logs tab for "Samsara equipment diagnostics raw response" and
    // confirm the actual field names (name vs equipmentName, seconds
    // field used, etc.) match what's assumed below. Adjust if not.
    console.log('Samsara equipment diagnostics raw response:', JSON.stringify(equipData));
    const rawList = equipData.data || equipData.equipment || [];
    rawList.forEach((a) => {
      const name = a.name || a.equipmentName || a.assetName || '';
      if (!name) return;
      const slug = slugForUnit(name);
      // PREFERENCE ORDER matters: OBD (the machine's own meter) first, then the
      // J1939 counter (only present when someone set a manual engine-runtime offset
      // in Samsara to match the real meter — it's what the Samsara dashboard shows),
      // and the plain gateway-powered-on counter LAST (the weakest signal; on LL3 it
      // ran ~3,200 h ahead of the real hours and made it look badly overdue).
      const hoursKeys = ['obdEngineSeconds', 'gatewayJ1939EngineSeconds', 'gatewayEngineSeconds'];
      const srcKey = hoursKeys.find((k) => typeof ((a[k] && a[k].value) ?? a[k]) === 'number');
      const secs = srcKey ? ((a[srcKey] && a[srcKey].value) ?? a[srcKey]) : undefined;
      if (typeof secs === 'number') {
        updates[`samsaraDiagnostics/${slug}/hoursSource`] = srcKey; // for troubleshooting: which Samsara counter this unit's hours come from
        updates[`samsaraDiagnostics/${slug}/hours`] = Math.round(secs / 360) / 10; // hours, 1 decimal (shift start/stop need better than whole hours)
        updates[`samsaraDiagnostics/${slug}/updatedAt`] = Date.now();
        matched++;
      }
      // No voltage here — Samsara's equipment API has no battery-voltage
      // stat type; only vehicles/trucks (handled above) report that.
    });
  } else {
    console.error('Samsara equipment diagnostics error:', assetsRes.status, await assetsRes.text());
  }

  await pollLowBatteryFlags(updates);

  if (Object.keys(updates).length > 0) {
    await db.ref().update(updates);
  }

  return matched;
}

// HTTP-triggered function, called by six separate Cloud Scheduler jobs:
//   - weekly job:  ...?key=SECRET            (defaults to mode=weekly)
//   - monthly job: ...?key=SECRET&mode=monthly   (schedule this to run daily near month-start; it self-checks and only actually sends on the 1st)
//   - billing job: ...?key=SECRET&mode=billing   (schedule this to run daily too; it self-checks and only actually sends on the 1st and the 16th)
//   - shift reminders job: ...?key=SECRET&mode=shiftReminders  (schedule every few minutes)
//   - fuel tank reminders job: ...?key=SECRET&mode=fuelTankReminders  (schedule once daily)
//   - track recorder job: ...?key=SECRET&mode=recordTracks  (schedule every 1 minute)
//   - Low-battery tag check: ...?key=SECRET&mode=samsaraTags  (open in a browser; reads only)
//   - Samsara diagnostics job: ...?key=SECRET&mode=samsaraDiagnostics  (schedule every 15 minutes)

// ============================================================================
// Server-side track recorder — mode=recordTracks. Runs from Cloud Scheduler
// (every minute) so machine tracks keep recording whether or not anyone has
// the app open. Reads every Samsara position once, then appends a point to
// each OPEN track (machineTrackRecords/{id}, no endedAt) whose machine
// matches. Uses a Firebase transaction on the points list so it never
// overwrites a point the app wrote at the same moment.
// ============================================================================
function distMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad, dLng = (lng2 - lng1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
async function fetchSamsaraPositions() {
  const headers = { 'Authorization': `Bearer ${SAMSARA_API_TOKEN}`, 'Accept': 'application/json' };
  const [vehiclesRes, assetsRes] = await Promise.all([
    fetch('https://api.samsara.com/fleet/vehicles/locations', { method: 'GET', headers }),
    fetch('https://api.samsara.com/v1/fleet/assets/locations', { method: 'GET', headers }),
  ]);
  const positions = [];
  if (vehiclesRes.ok) {
    const data = await vehiclesRes.json();
    (data.data || data.vehicles || []).forEach((v) => {
      const loc = v.location || v.gps || v;
      const lat = loc.latitude ?? loc.lat;
      const lng = loc.longitude ?? loc.lng ?? loc.lon;
      if (typeof lat === 'number' && typeof lng === 'number') positions.push({ name: v.name || v.vehicleName || '', lat, lng });
    });
  } else {
    console.error('recordTracks: Samsara vehicles error', vehiclesRes.status);
  }
  if (assetsRes.ok) {
    const data = await assetsRes.json();
    (data.assets || data.data || []).forEach((a) => {
      const loc = (Array.isArray(a.location) ? a.location[0] : a.location) || a.gps || {};
      const lat = loc.latitude ?? loc.lat;
      const lng = loc.longitude ?? loc.lng ?? loc.lon;
      if (typeof lat === 'number' && typeof lng === 'number' && !(lat === 0 && lng === 0)) positions.push({ name: a.name || a.assetName || '', lat, lng });
    });
  } else {
    console.error('recordTracks: Samsara assets error', assetsRes.status);
  }
  return positions;
}

// ---- Full GPS history from Samsara (every ping, not just "now") ----------
// Samsara stores every GPS ping a unit sends. Pulling that history for a
// track's time window gives the real path the machine took, even when
// nobody had the app open and even if a scheduler run was missed.
let _samsaraIdCache = null;
async function samsaraUnitIds() {
  if (_samsaraIdCache && Date.now() - _samsaraIdCache.at < 6 * 3600 * 1000) return _samsaraIdCache.map;
  const headers = { 'Authorization': `Bearer ${SAMSARA_API_TOKEN}`, 'Accept': 'application/json' };
  const map = {};
  for (const kind of ['vehicles', 'equipment']) {
    try {
      let after = '';
      for (let page = 0; page < 10; page++) {
        const r = await fetch(`https://api.samsara.com/fleet/${kind}?limit=512${after}`, { headers });
        if (!r.ok) break;
        const j = await r.json();
        (j.data || []).forEach((u) => { if (u.name && u.id && !map[u.name]) map[u.name] = { id: u.id, kind }; });
        if (j.pagination && j.pagination.hasNextPage && j.pagination.endCursor) after = `&after=${encodeURIComponent(j.pagination.endCursor)}`; else break;
      }
    } catch (e) { console.error('samsaraUnitIds', kind, e.message); }
  }
  _samsaraIdCache = { at: Date.now(), map };
  return map;
}
async function fetchSamsaraGpsHistory(machineName, startISO, endISO) {
  const unit = (await samsaraUnitIds())[machineName];
  if (!unit) return [];
  const headers = { 'Authorization': `Bearer ${SAMSARA_API_TOKEN}`, 'Accept': 'application/json' };
  const idParam = unit.kind === 'vehicles' ? 'vehicleIds' : 'equipmentIds';
  const out = [];
  let after = '';
  for (let page = 0; page < 40; page++) {
    const url = `https://api.samsara.com/fleet/${unit.kind}/stats/history?types=gps&${idParam}=${unit.id}`
      + `&startTime=${encodeURIComponent(startISO)}&endTime=${encodeURIComponent(endISO)}${after}`;
    const r = await fetch(url, { headers });
    if (!r.ok) { console.error('gps history error', r.status, await r.text().catch(() => '')); break; }
    const j = await r.json();
    (j.data || []).forEach((u) => (u.gps || []).forEach((g) => {
      if (typeof g.latitude === 'number' && typeof g.longitude === 'number' && g.time) out.push({ lat: g.latitude, lng: g.longitude, time: g.time });
    }));
    if (j.pagination && j.pagination.hasNextPage && j.pagination.endCursor) after = `&after=${encodeURIComponent(j.pagination.endCursor)}`; else break;
  }
  out.sort((a, b) => a.time.localeCompare(b.time));
  return out;
}
// Merge new pings into an existing points list: keep order by time, drop
// exact duplicates, and skip pings under 5 m from the previous point
// (parked/idling) so the list doesn't balloon.
function mergeTrackPoints(existing, incoming) {
  const all = [...existing, ...incoming].filter((p) => p && typeof p.lat === 'number' && p.time);
  all.sort((a, b) => a.time.localeCompare(b.time));
  const out = [];
  for (const p of all) {
    const last = out[out.length - 1];
    if (last && last.time === p.time) continue;
    if (last && distMeters(last.lat, last.lng, p.lat, p.lng) < 5) continue;
    out.push({ lat: p.lat, lng: p.lng, time: p.time });
  }
  return out;
}
// Rebuild / fill one track from Samsara history for its whole time window.
async function fillTrackFromHistory(db, track) {
  const start = new Date(new Date(track.startedAt).getTime() - 60 * 1000).toISOString();
  const end = track.endedAt ? new Date(new Date(track.endedAt).getTime() + 60 * 1000).toISOString() : new Date().toISOString();
  const hist = await fetchSamsaraGpsHistory(track.machine, start, end);
  if (hist.length === 0) return 0;
  const res = await db.ref(`machineTrackRecords/${track.id}/points`).transaction((current) => {
    const pts = Array.isArray(current) ? current : Object.values(current || {});
    return mergeTrackPoints(pts, hist);
  });
  return res.committed ? (res.snapshot.val() || []).length : 0;
}

async function recordOpenTracks() {
  const db = admin.database();
  // Only download what we need (cost!): tracks with no endedAt (open), and
  // tracks that ended in the last 15 minutes. Needs ".indexOn": ["endedAt"]
  // under machineTrackRecords in the database rules. Never read the whole
  // collection here — this runs every minute.
  const openSnap = await db.ref('machineTrackRecords').orderByChild('endedAt').equalTo(null).once('value');
  const recentSnap = await db.ref('machineTrackRecords').orderByChild('endedAt')
    .startAt(new Date(Date.now() - 15 * 60 * 1000).toISOString()).once('value');
  const open = Object.values(openSnap.val() || {}).filter((t) => t && t.id && !t.endedAt && t.machine);
  // Tracks that just ended: give them a final fill for ~15 minutes so the last
  // stretch before clock-out is complete and any earlier gaps get repaired.
  const justEnded = Object.values(recentSnap.val() || {}).filter((t) => t && t.id && t.endedAt && t.machine && t.startedAt
    && Date.now() - new Date(t.endedAt).getTime() < 15 * 60 * 1000);
  for (const t of justEnded) {
    try { await fillTrackFromHistory(db, t); } catch (e) { console.error('final fill failed', t.id, e.message); }
  }
  if (open.length === 0) return { open: 0, added: 0 };
  const positions = await fetchSamsaraPositions();
  let added = 0;
  for (const track of open) {
    // Preferred: pull every ping Samsara has stored since this track's last
    // saved point, so the path is the real one no matter how often we run.
    try {
      const pts0 = Array.isArray(track.points) ? track.points : Object.values(track.points || {});
      const lastT = pts0.length ? pts0[pts0.length - 1].time : track.startedAt;
      const since = new Date(new Date(lastT).getTime() - 60 * 1000).toISOString();
      const hist = await fetchSamsaraGpsHistory(track.machine, since, new Date().toISOString());
      if (hist.length > 0) {
        const r2 = await db.ref(`machineTrackRecords/${track.id}/points`).transaction((current) => {
          const pts = Array.isArray(current) ? current : Object.values(current || {});
          return mergeTrackPoints(pts, hist);
        });
        if (r2.committed) { added++; continue; }
      }
    } catch (e) { console.error('history merge failed, falling back to latest ping', e.message); }
    const pos = positions.find((p) => p.name === track.machine);
    if (!pos) continue;
    const result = await db.ref(`machineTrackRecords/${track.id}/points`).transaction((current) => {
      const pts = Array.isArray(current) ? current.slice() : Object.values(current || {});
      const last = pts[pts.length - 1];
      if (last && distMeters(last.lat, last.lng, pos.lat, pos.lng) < 4) return; // hasn't moved — abort, leave as is
      pts.push({ lat: pos.lat, lng: pos.lng, time: new Date().toISOString() });
      return pts;
    });
    if (result.committed) added++;
  }
  return { open: open.length, added };
}

exports.weeklyBackupAndEmail = async (req, res) => {
  // Browsers send a CORS "preflight" OPTIONS request before a cross-origin
  // POST like this one — it must get a clean response with these headers,
  // or the browser blocks the real POST from ever being sent at all.
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.status(204).send('');
    return;
  }

  // Live translation requests come from the app itself as a POST with a
  // JSON body — handled separately from the scheduled weekly/monthly runs,
  // which stay GET requests secured by TRIGGER_SECRET.
  if (req.method === 'POST') {
    const body = req.body || {};
    if (body.key !== APP_SECRET) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    // Admin's "Send now" button in Extra-Task Billing: emails the same billing CSV the 1st/16th job
    // sends, for any date range picked in the app, to the billing email saved in the app.
    if (body.mode === 'sendBilling') {
      try {
        const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
        if (!isDate(body.startStr) || !isDate(body.endStr) || body.startStr > body.endStr) {
          res.status(400).json({ error: 'Bad date range' });
          return;
        }
        const dbRef = admin.database();
        const [psSnap, setSnap, utSnap] = await Promise.all([
          dbRef.ref('productionShiftRecords').once('value'),
          dbRef.ref('productionTimesheetSettings').once('value'),
          dbRef.ref('unitTypes').once('value'),
        ]);
        const billingEmail = (setSnap.val() || {}).billingEmail;
        if (!billingEmail) {
          res.status(400).json({ error: 'No billing email saved yet' });
          return;
        }
        await ensureTickets((await dbRef.ref('timesheetEntries').once('value')).val(), psSnap.val());
        const built = await buildBillingAttachments(psSnap.val(), utSnap.val(), body.startStr, body.endStr);
        await sendEmail({
          to: [billingEmail],
          subject: `Harder Contracting — Extra-Task Billing (${body.startStr} to ${body.endStr})`,
          text: `Attached: extra/billable tasks logged for ${body.startStr} to ${body.endStr}, grouped by employee with a subtotal for each, plus a printable timesheet PDF for each of the ${built.people} employee(s) with extra billable hours (those days only).`,
          attachments: built.attachments,
        });
        res.status(200).json({ ok: true, to: billingEmail });
      } catch (err) {
        console.error('sendBilling failed:', err);
        res.status(500).json({ error: err.message });
      }
      return;
    }

    // The app's Export & Share buttons: builds the exact same Excel file the
    // automatic monthly email sends (one tab per person), for whatever date
    // range the app asks for, and hands it back to the phone to share.
    if (body.mode === 'exportTimesheets') {
      try {
        const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
        if (!isDate(body.startStr) || !isDate(body.endStr) || body.startStr > body.endStr) {
          res.status(400).json({ error: 'Bad date range' });
          return;
        }
        const spanDays = (Date.parse(body.endStr) - Date.parse(body.startStr)) / 86400000 + 1;
        if (spanDays > 93) {
          res.status(400).json({ error: 'Date range too long (3 months max)' });
          return;
        }
        const dbRef = admin.database();
        const [tsSnap, psSnap, utSnap, rcSnap] = await Promise.all([
          dbRef.ref('timesheetEntries').once('value'),
          dbRef.ref('productionShiftRecords').once('value'),
          dbRef.ref('unitTypes').once('value'),
          dbRef.ref('receipts').once('value'),
        ]);
        await ensureTickets(tsSnap.val(), psSnap.val());
        const { buffer } = monthlySummaryXlsx(tsSnap.val(), psSnap.val(), utSnap.val(), rcSnap.val(), {
          startStr: body.startStr,
          endStr: body.endStr,
          includeMechanics: body.includeMechanics !== false,
          includeProduction: body.includeProduction !== false,
          name: typeof body.name === 'string' ? body.name : '',
          totalLabel: typeof body.totalLabel === 'string' ? body.totalLabel : undefined,
        });
        res.status(200).json({ ok: true, filename: `timesheets-${body.startStr}-to-${body.endStr}.xlsx`, base64: buffer.toString('base64') });
      } catch (err) {
        console.error('exportTimesheets failed:', err);
        res.status(500).json({ error: err.message });
      }
      return;
    }

    // Fresh engine-hours reading for every piece of equipment, 1 decimal —
    // called by the app at clock-in / clock-out so a shift's machine hours
    // start/stop come from Samsara right at that moment instead of whatever
    // the 15-minute poll last saved. Also saves the readings into
    // samsaraDiagnostics so everyone else sees the fresh value too.
    if (body.mode === 'engineHoursNow') {
      try {
        const eqRes = await fetch('https://api.samsara.com/fleet/equipment/stats?types=obdEngineSeconds,gatewayEngineSeconds,gatewayJ1939EngineSeconds', {
          method: 'GET',
          headers: { 'Authorization': `Bearer ${SAMSARA_API_TOKEN}`, 'Accept': 'application/json' },
        });
        if (!eqRes.ok) {
          console.error('engineHoursNow Samsara error:', eqRes.status, await eqRes.text());
          res.status(502).json({ error: 'Samsara error', hours: {} });
          return;
        }
        const eqData = await eqRes.json();
        const hours = {};
        const updates = {};
        (eqData.data || eqData.equipment || []).forEach((a) => {
          const name = a.name || a.equipmentName || a.assetName || '';
          if (!name) return;
          const secs = [a.obdEngineSeconds, a.gatewayJ1939EngineSeconds, a.gatewayEngineSeconds]
            .map((x) => (x && x.value) ?? x)
            .find((x) => typeof x === 'number');
          if (typeof secs !== 'number') return;
          const slug = slugForUnit(name);
          const h = Math.round(secs / 360) / 10;
          hours[slug] = h;
          updates[`samsaraDiagnostics/${slug}/hours`] = h;
          updates[`samsaraDiagnostics/${slug}/updatedAt`] = Date.now();
        });
        if (Object.keys(updates).length > 0) await admin.database().ref().update(updates);
        res.status(200).json({ hours });
      } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message, hours: {} });
      }
      return;
    }

    // Push a short notification to specific people (by name) — used by the
    // app's "Report deficiency" button to tell the mechanics a machine has
    // something that needs looking at. Only people who have turned on
    // notifications on their phone (they have a saved push token) receive
    // it; everyone else just sees the new work order on the board.
    if (body.mode === 'notifyUsers') {
      try {
        const names = Array.isArray(body.names) ? body.names.filter((n) => typeof n === 'string').slice(0, 50) : [];
        const title = String(body.title || 'Harder Contracting').slice(0, 100);
        const text = String(body.body || '').slice(0, 300);
        if (names.length === 0 || !text) {
          res.status(400).json({ error: 'names and body required' });
          return;
        }
        const tokensSnap = await admin.database().ref('pushTokens').once('value');
        const tokens = tokensSnap.val() || {};
        const targets = names
          .map((n) => tokens[slugify(n)])
          .filter(canPush);
        await Promise.all(targets.map((t) => sendPush(t, { title, body: text }, 'notifyUsers push send failed')));
        res.status(200).json({ sent: targets.length, requested: names.length });
      } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
      }
      return;
    }

    // Receipt-scanning requests come with an image instead of text.
    if (body.mode === 'scanReceipt') {
      if (!body.image || !body.mediaType) {
        res.status(400).json({ error: 'No image provided' });
        return;
      }
      try {
        const extracted = await extractReceiptInfo(body.image, body.mediaType);
        res.status(200).json({ extracted });
      } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
      }
      return;
    }
// ============================================================================
// UPDATE to the samsaraLocations block you already added — replace it with
// this version. The SAMSARA_API_TOKEN const near line 15 stays as-is.
//
// WHY THIS CHANGED: Samsara splits tracked equipment into two separate
// systems — "Vehicles" (things with a Vehicle Gateway: trucks, pickups,
// road-legal equipment) and "Assets" (heavy equipment tracked via a
// separate Asset Gateway tag: bunchers, skidders, loaders, etc). The
// /fleet/vehicles/locations endpoint only covers the first group — that's
// why the machine wasn't showing up. This adds a second call to the
// Assets endpoint and merges both lists into one response.
// ============================================================================

if (body.mode === 'samsaraLocations') {
  try {
    const [vehiclesRes, assetsRes] = await Promise.all([
     
      fetch('https://api.samsara.com/fleet/vehicles/locations', {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${SAMSARA_API_TOKEN}`, 'Accept': 'application/json' },
      }),
      fetch('https://api.samsara.com/v1/fleet/assets/locations', {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${SAMSARA_API_TOKEN}`, 'Accept': 'application/json' },
      }),
    ]);

    const positions = [];

    if (vehiclesRes.ok) {
      const vehiclesData = await vehiclesRes.json();
      const rawList = vehiclesData.data || vehiclesData.vehicles || [];
      rawList.forEach((v) => {
        const loc = v.location || v.gps || v;
        const lat = loc.latitude ?? loc.lat;
        const lng = loc.longitude ?? loc.lng ?? loc.lon;
        if (typeof lat === 'number' && typeof lng === 'number') {
          positions.push({
            name: v.name || v.vehicleName || '',
            lat, lng,
            time: loc.time || loc.timestamp || new Date().toISOString(),
          });
        }
      });
    } else {
      console.error('Samsara vehicles error:', vehiclesRes.status, await vehiclesRes.text());
    }

    if (assetsRes.ok) {
      const assetsData = await assetsRes.json();
      console.log('Samsara assets raw response:', JSON.stringify(assetsData));
      const rawList = assetsData.assets || assetsData.data || [];
      rawList.forEach((a) => {
        const loc = (Array.isArray(a.location) ? a.location[0] : a.location) || a.gps || {};
        const lat = loc.latitude ?? loc.lat;
        const lng = loc.longitude ?? loc.lng ?? loc.lon;
        if (typeof lat === 'number' && typeof lng === 'number' && !(lat === 0 && lng === 0)) {
          positions.push({
            name: a.name || a.assetName || '',
            lat, lng,
            time: loc.time || loc.timestamp || new Date().toISOString(),
          });
        }
      });
    } else {
      console.error('Samsara assets error:', assetsRes.status, await assetsRes.text());
    }

    res.status(200).json({ positions });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message, positions: [] });
  }
  return;
}

// Live odometer (vehicles) and engine hours (equipment/assets) for
// prefilling the Km / Hour Meter field when someone starts a Vehicle or
// Equipment Inspection. Matched to a specific unit by name, same way the
// map feature above already does.
//
// CONFIDENCE NOTE: the vehicles/stats odometer call mirrors the same
// vehicles/locations pattern already proven working above, so that part
// should just work. The equipment/stats engine-hours call uses the same
// fix as pollSamsaraDiagnostics above — Samsara's endpoint is
// /fleet/equipment/stats (not /fleet/assets/stats, which 404s), it has no
// direct "engineHours" stat type, and hours are approximated from
// cumulative powered-on seconds. Field names for identifying the unit
// (name vs equipmentName) are still unconfirmed against a live response —
// check the "Samsara equipment stats raw response" log line after this
// runs for real, same as pollSamsaraDiagnostics.
if (body.mode === 'samsaraStats') {
  try {
    const [vehiclesRes, assetsRes] = await Promise.all([
      fetch('https://api.samsara.com/fleet/vehicles/stats?types=gpsOdometerMeters,obdOdometerMeters', {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${SAMSARA_API_TOKEN}`, 'Accept': 'application/json' },
      }),
      fetch('https://api.samsara.com/fleet/equipment/stats?types=obdEngineSeconds,gatewayEngineSeconds,gatewayJ1939EngineSeconds', {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${SAMSARA_API_TOKEN}`, 'Accept': 'application/json' },
      }),
    ]);

    const stats = [];

    if (vehiclesRes.ok) {
      const vehiclesData = await vehiclesRes.json();
      const rawList = vehiclesData.data || vehiclesData.vehicles || [];
      rawList.forEach((v) => {
        const meters = (v.obdOdometerMeters && v.obdOdometerMeters.value) ?? (v.gpsOdometerMeters && v.gpsOdometerMeters.value);
        if (typeof meters === 'number') {
          stats.push({ name: v.name || v.vehicleName || '', odometerKm: Math.round(meters / 1000) });
        }
      });
    } else {
      console.error('Samsara vehicle stats error:', vehiclesRes.status, await vehiclesRes.text());
    }

    if (assetsRes.ok) {
      const equipData = await assetsRes.json();
      console.log('Samsara equipment stats raw response:', JSON.stringify(equipData));
      const rawList = equipData.data || equipData.equipment || [];
      rawList.forEach((a) => {
        const name = a.name || a.equipmentName || a.assetName || '';
        const secs = [a.obdEngineSeconds, a.gatewayJ1939EngineSeconds, a.gatewayEngineSeconds]
          .map((s) => (s && s.value) ?? s)
          .find((s) => typeof s === 'number');
        if (name && typeof secs === 'number') {
          stats.push({ name, engineHours: Math.round(secs / 3600) });
        }
      });
    } else {
      console.error('Samsara equipment stats error:', assetsRes.status, await assetsRes.text());
    }

    res.status(200).json({ stats });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message, stats: [] });
  }
  return;
}
    // Incident report signing links — a way for someone with no login
    // (a contractor, a witness, anyone outside the app) to sign one
    // specific report. The link itself is the credential; there's no
    // account behind it, so both steps here run entirely through Admin
    // SDK rather than trusting anything the client could fake.
    //
    // Step 1: the visitor's browser loads the link and asks for a summary
    // of what they're being asked to sign, plus whether the link is even
    // still good.
    if (body.mode === 'getSignRequest') {
      try {
        const token = body.token;
        const db = admin.database();
        const reqSnap = await db.ref('incidentSignRequests/' + token).once('value');
        const reqData = reqSnap.val();
        if (!reqData || reqData.used || Date.now() > reqData.expiresAt) {
          res.status(200).json({ valid: false });
          return;
        }
        const reportSnap = await db.ref('incidentReportRecords/' + reqData.reportId).once('value');
        const report = reportSnap.val();
        if (!report) {
          res.status(200).json({ valid: false });
          return;
        }
        res.status(200).json({
          valid: true,
          signerName: reqData.signerName,
          signerRole: reqData.signerRole,
          report: {
            incidentTypes: report.incidentTypes,
            dateOfOccurrence: report.dateOfOccurrence,
            exactLocation: report.exactLocation,
            sequenceDescription: report.sequenceDescription,
          },
        });
      } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
      }
      return;
    }

    // Step 2: they've drawn their signature — record it on the actual
    // report, tagged with the IP it came from (available here server-side,
    // never from the client itself) for a bit of an audit trail, then burn
    // the token so the same link can't be reused.
    if (body.mode === 'submitSignature') {
      try {
        const token = body.token;
        const dataUrl = body.dataUrl;
        if (!token || !dataUrl) {
          res.status(400).json({ error: 'Missing token or signature' });
          return;
        }
        const db = admin.database();
        const reqRef = db.ref('incidentSignRequests/' + token);
        const reqSnap = await reqRef.once('value');
        const reqData = reqSnap.val();
        if (!reqData || reqData.used || Date.now() > reqData.expiresAt) {
          res.status(400).json({ error: 'This signing link is no longer valid.' });
          return;
        }
        const reportRef = db.ref('incidentReportRecords/' + reqData.reportId);
        const reportSnap = await reportRef.once('value');
        const report = reportSnap.val();
        if (!report) {
          res.status(400).json({ error: 'The report this link was for no longer exists.' });
          return;
        }
        const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
        const signature = {
          name: reqData.signerName,
          role: reqData.signerRole,
          dataUrl,
          signedAt: Date.now(),
          signedVia: 'link',
          ip,
        };
        const nextSignatures = [...(report.signatures || []), signature];
        await reportRef.child('signatures').set(nextSignatures);
        await reqRef.update({ used: true, usedAt: Date.now() });
        res.status(200).json({ ok: true });
      } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
      }
      return;
    }

    // Self-service login recovery — someone lost access and wants a fresh
    // link emailed to them. They only provide their email now; we look up
    // who owns it ourselves rather than trusting a typed/selected name,
    // since that's what let a mismatched name silently break this before.
    // Always responds the same way whether or not the email actually
    // matched anyone, so this can't be used to check which emails exist.
    if (body.mode === 'requestLoginLink') {
      try {
        const email = (body.email || '').trim().toLowerCase();
        if (email) {
          const db = admin.database();
          const [emailsSnap, metaSnap] = await Promise.all([
            db.ref('mechanicEmails').once('value'),
            db.ref('meta/mechanics').once('value'),
          ]);
          const emails = emailsSnap.val() || {};
          const mechanics = metaSnap.val() || [];
          // Find which slug has this exact email on file, then map that
          // slug back to the real, correctly-cased name from the roster —
          // the slug alone can't be un-lowercased reliably.
          const matchedSlug = Object.keys(emails).find(
            (slug) => (emails[slug] || '').trim().toLowerCase() === email
          );
          const name = matchedSlug ? mechanics.find((m) => slugify(m) === matchedSlug) : null;
          if (name) {
            const token = require('crypto').randomBytes(24).toString('hex');
            await db.ref('loginTokens/' + token).set({
              mechanic: name,
              createdAt: Date.now(),
              expiresAt: Date.now() + 60 * 60 * 1000, // 1 hour
            });
            const link = `https://certifiedjoes-art.github.io/merge-test/?loginToken=${token}`; // TEMP: pointed at merge-test during testing — switch back to Work-orders once promoted to production
            await sendEmail({
              to: [email],
              subject: 'Harder Contracting — Your login link',
              text: `Hi ${name},\n\nHere's your link to set a new login PIN for the Work Order Board app:\n\n${link}\n\nThis link works once and expires in 1 hour. If you didn't request this, you can ignore this email.`,
            });
          }
        }
      } catch (err) {
        console.error(err);
        // still respond normally below — never reveal failure details
      }
      res.status(200).json({ ok: true });
      return;
    }

    // Using a link from that email to actually set a new PIN. The token
    // proves identity here, since knowing it required receiving the email.
    if (body.mode === 'resetPinWithToken') {
      const token = body.token;
      const newPin = body.newPin;
      if (!token || !newPin || newPin.length < 6) {
        res.status(400).json({ error: 'Invalid request' });
        return;
      }
      try {
        const db = admin.database();
        const tokenSnap = await db.ref('loginTokens/' + token).once('value');
        const tokenData = tokenSnap.val();
        if (!tokenData || Date.now() > tokenData.expiresAt) {
          res.status(400).json({ error: 'This link has expired. Request a new one.' });
          return;
        }
        const mechanic = tokenData.mechanic;
        const email = `${slugify(mechanic)}@harder-contracting.app`;
        const user = await admin.auth().getUserByEmail(email);
        await admin.auth().updateUser(user.uid, { password: newPin });
        await db.ref('loginTokens/' + token).remove();
        res.status(200).json({ ok: true, mechanic });
      } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Could not reset PIN. Try requesting a new link.' });
      }
      return;
    }

    if (!body.text || !body.text.trim()) {
      res.status(400).json({ error: 'No text provided' });
      return;
    }
    try {
      const targetLang = body.targetLang || 'en';
      const translated = await translateText(body.text, targetLang);
      res.status(200).json({ translated });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
    return;
  }

  if (req.query.key !== TRIGGER_SECRET) {
    res.status(403).send('Forbidden');
    return;
  }

  const mode = req.query.mode || 'weekly';

  if (mode === 'shiftReminders') {
    try {
      const count = await checkShiftReminders();
      res.status(200).send(`Checked shift reminders — sent ${count}.`);
    } catch (err) {
      console.error(err);
      res.status(500).send('Error: ' + err.message);
    }
    return;
  }

  if (mode === 'fuelTankReminders') {
    try {
      const result = await checkFuelTankReminders();
      if (result.skipped) {
        res.status(200).send(`Fuel tank reminder check — skipped (${result.skipped}).`);
      } else {
        res.status(200).send(`Fuel tank reminder check — sent to ${result.sent} recipient(s) for: ${result.dueSoon.join(', ')}.`);
      }
    } catch (err) {
      console.error(err);
      res.status(500).send('Error: ' + err.message);
    }
    return;
  }

  if (mode === 'recordTracks') {
    try {
      await backfillTickets().catch((e) => console.error('Ticket backfill failed:', e));
      const r = await recordOpenTracks();
      res.status(200).send(`Track recorder — ${r.open} open track(s), added a point to ${r.added}.`);
    } catch (err) {
      console.error(err);
      res.status(500).send('Error: ' + err.message);
    }
    return;
  }

  // Rebuild tracks from Samsara's full GPS history.
  //   ...?key=SECRET&mode=fillTracks&days=30   (all tracks started in the last N days)
  //   ...?key=SECRET&mode=fillTracks&trackId=ID (one track)
  if (mode === 'fillTracks') {
    try {
      const db = admin.database();
      const snap = await db.ref('machineTrackRecords').once('value');
      const all = Object.values(snap.val() || {}).filter((t) => t && t.id && t.machine && t.startedAt);
      const days = Math.min(120, Math.max(1, parseInt(req.query.days, 10) || 14));
      const cutoff = Date.now() - days * 86400000;
      const targets = req.query.trackId ? all.filter((t) => t.id === req.query.trackId) : all.filter((t) => new Date(t.startedAt).getTime() >= cutoff);
      let done = 0; const lines = [];
      for (const t of targets) {
        const before = (Array.isArray(t.points) ? t.points : Object.values(t.points || {})).length;
        const after = await fillTrackFromHistory(db, t);
        if (after) { done++; lines.push(`${t.machine} ${t.startedAt}: ${before} -> ${after} points`); }
      }
      res.status(200).send(`Filled ${done} of ${targets.length} track(s).\n` + lines.join('\n'));
    } catch (err) {
      console.error(err);
      res.status(500).send('Error: ' + err.message);
    }
    return;
  }

  // Read-only check of the low-battery tag: shows every Samsara tag, how many
  // machines each one is on, and which machines the app would flag.
  //   ...?key=SECRET&mode=samsaraTags
  if (mode === 'samsaraTags') {
    try {
      const info = await readLowBatteryTag();
      const lines = [`Looking for tag: "${LOW_BATTERY_TAG}"`, `Tags found (${info.allTags.length}):`];
      info.allTags.forEach((t) => lines.push(`  - ${t.name}  (${t.count} item${t.count === 1 ? '' : 's'})`));
      lines.push('', info.tagFound ? `Machines with the tag (${info.flaggedNames.length}): ${info.flaggedNames.join(', ') || 'none right now'}` : 'That tag was NOT found — check the name (or set LOW_BATTERY_TAG).');
      if (info.unmatchedIds.length) lines.push('', `Tagged items I could not match to a machine name: ${info.unmatchedIds.join(', ')}`);
      res.status(200).type('text/plain').send(lines.join('\n'));
    } catch (err) {
      console.error(err);
      res.status(500).type('text/plain').send('Error: ' + err.message);
    }
    return;
  }

  if (mode === 'samsaraDiagnostics') {
    try {
      const matched = await pollSamsaraDiagnostics();
      res.status(200).send(`Samsara diagnostics poll — updated ${matched} unit(s).`);
    } catch (err) {
      console.error(err);
      res.status(500).send('Error: ' + err.message);
    }
    return;
  }

  try {
    const db = admin.database();
    const fullSnapshot = await db.ref('/').once('value');
    const fullData = fullSnapshot.val() || {};
    await ensureTickets(fullData.timesheetEntries, fullData.productionShiftRecords);
    const settings = fullData.timesheetSettings || {};
    const dateStr = edmontonDateStr(new Date());

    if (mode === 'monthly') {
      // Fires on the 1st specifically — by then the previous month is
      // fully complete, so there's no risk of missing someone who was
      // still clocked in late on the actual last day of the month.
      const todayAB = edmontonYMD(new Date());
      const forceRun = req.query.force === '1'; // add &force=1 to the URL to test-send right now
      if (todayAB.d !== 1 && !forceRun) {
        console.log(`Monthly summary: skipped — today in Alberta is day ${todayAB.d}, not the 1st.`);
        res.status(200).send(`Not the 1st of the month yet (Alberta date is day ${todayAB.d}) — skipped this run.`);
        return;
      }

      const monthlyEmail = settings.monthlyEmail;
      if (!monthlyEmail) {
        console.log('Monthly summary: skipped — no monthlyEmail in timesheetSettings.');
        res.status(200).send('No monthly report email configured in the app yet — skipped this run.');
        return;
      }
      const { buffer, startStr, endStr, receiptList } = monthlySummaryXlsx(fullData.timesheetEntries, fullData.productionShiftRecords, fullData.unitTypes, fullData.receipts);
      const xlsxBase64 = buffer.toString('base64');
      const attachments = [{ filename: `monthly-summary-${startStr}.xlsx`, content: xlsxBase64 }];

      // Every receipt photo goes along as its own attachment (named as listed
      // on the employee's tab), so the bookkeeper is sure to see them.
      let receiptText = '';
      if (receiptList.length > 0) {
        const missing = [];
        let budget = 30 * 1024 * 1024; // keep the email comfortably under the provider's attachment limit
        for (const r of receiptList) {
          let attached = false;
          try {
            if (r.photoUrl) {
              const imgRes = await fetch(r.photoUrl);
              if (imgRes.ok) {
                const buf = Buffer.from(await imgRes.arrayBuffer());
                if (buf.length <= budget) {
                  budget -= buf.length;
                  attachments.push({ filename: r.fname, content: buf.toString('base64') });
                  attached = true;
                }
              }
            }
          } catch (e) {
            console.error('Receipt photo fetch failed', r.id, e.message);
          }
          if (!attached) missing.push(`${r.date} ${r.employee}: ${r.photoUrl || 'no photo link'}`);
        }
        const owed = {};
        receiptList.forEach((r) => { owed[r.employee || 'Unknown'] = (owed[r.employee || 'Unknown'] || 0) + (parseFloat(r.amount) || 0); });
        const owedLines = Object.keys(owed).sort().map((n) => `  ${n}: $${owed[n].toFixed(2)}`).join('\n');
        receiptText = `\n\nREIMBURSEMENTS OWED TO EMPLOYEES (receipts for company purchases):\n${owedLines}\n\nEach receipt is listed on that employee's own tab, under their month total, with a link to the photo. The photos are also attached to this email.`;
        if (missing.length > 0) receiptText += `\n\nThese photos could not be attached — open the links:\n${missing.join('\n')}`;
      }

      await sendEmail({
        to: [monthlyEmail],
        subject: `Harder Contracting — Monthly Hours Summary (${startStr} to ${endStr})`,
        text: `Attached: each person's daily hours and production numbers for ${startStr} to ${endStr}, one tab per person, with that person's month total at the bottom of their tab.${receiptText}`,
        attachments,
      });
      console.log(`Monthly summary sent to ${monthlyEmail} for ${startStr} to ${endStr}.`);
      res.status(200).send(`Monthly summary sent to ${monthlyEmail} (${startStr} to ${endStr}).`);
      return;
    }

    if (mode === 'billing') {
      // Self-checks against today's date, same pattern as monthly above —
      // meant to be scheduled to fire daily, and only actually sends on
      // the 1st and the 16th. Any other day, getBillingPeriod returns
      // null and this is a no-op.
      const period = getBillingPeriod(new Date());
      if (!period) {
        res.status(200).send('Not a billing period boundary (1st or 16th) — skipped this run.');
        return;
      }

      const billingEmail = (fullData.productionTimesheetSettings || fullData.productionSettings || {}).billingEmail;
      if (!billingEmail) {
        res.status(200).send('No billing email configured in the app yet — skipped this run.');
        return;
      }
      const built = await buildBillingAttachments(fullData.productionShiftRecords, fullData.unitTypes, period.startStr, period.endStr);
      await sendEmail({
        to: [billingEmail],
        subject: `Harder Contracting — Extra-Task Billing (${period.startStr} to ${period.endStr})`,
        text: `Attached: extra/billable tasks logged for ${period.startStr} to ${period.endStr}, grouped by employee with a subtotal for each, plus a printable timesheet PDF for each of the ${built.people} employee(s) with extra billable hours (those days only).`,
        attachments: built.attachments,
      });
      res.status(200).send('Extra-task billing summary sent successfully.');
      return;
    }

    // weekly mode
    if (settings.autoEmail === false) {
      res.status(200).send('Weekly emails are turned off in the app — skipped this run.');
      return;
    }

    const weeklyEmails = (settings.weeklyEmails || []).filter(Boolean);
    const backupEmails = (settings.backupEmails || []).filter(Boolean);

    if (weeklyEmails.length === 0 && backupEmails.length === 0) {
      res.status(200).send('No report emails configured in the app yet — skipped this run.');
      return;
    }

    const results = [];

    if (weeklyEmails.length > 0) {
      const { startStr, endStr } = getMostRecentCompletedWeek(new Date());
      const csvBase64 = csvBuffer(timesheetsToCsv(fullData.timesheetEntries, startStr, endStr, fullData.productionShiftRecords, fullData.unitTypes)).toString('base64');
      const attachments = [{ filename: `timesheets-${startStr}-to-${endStr}.csv`, content: csvBase64 }];
      // Production summary (one row per employee). If it ever fails, the timesheet email still goes out.
      try {
        const psBuf = productionSummaryXlsx(startStr, endStr, fullData.productionShiftRecords, fullData.unitTypes);
        attachments.push({ filename: `production-summary-${startStr}-to-${endStr}.xlsx`, content: Buffer.from(psBuf).toString('base64') });
      } catch (e) { console.error('Production summary failed:', e); }
      await sendEmail({
        to: weeklyEmails,
        subject: `Harder Contracting — Weekly Timesheets (${startStr} to ${endStr})`,
        text: `Attached: timesheets and production for ${startStr} to ${endStr}.`,
        attachments,
      });
      // Heads-up to the admins' phones: the in-app Production chart for last week is ready.
      try {
        const people = {};
        Object.values(fullData.productionShiftRecords || {}).forEach((x) => {
          if (!x || !x.end || !x.employee || shiftEndDate(x) < startStr || shiftEndDate(x) > endStr) return;
          const p = people[x.employee] || (people[x.employee] = { hours: 0, down: 0 });
          p.hours += shiftPaidHours(x);
          p.down += shiftDowntimeHours(x);
        });
        const names = Object.keys(people);
        const flagged = names.filter((n) => people[n].hours > 0 && (people[n].down / people[n].hours) * 100 >= DOWNTIME_FLAG_PERCENT).length;
        if (names.length > 0) {
          const adminSnap = await admin.database().ref('admins').once('value');
          const tokensSnap = await admin.database().ref('pushTokens').once('value');
          const adminNames = (adminSnap.val() || []).filter((n) => typeof n === 'string');
          const tokens = tokensSnap.val() || {};
          const body = `${names.length} ${names.length === 1 ? 'person' : 'people'}${flagged ? `, ${flagged} flagged for downtime` : ''}. Open Menu → Production chart.`;
          await Promise.all(adminNames
            .map((n) => tokens[slugify(n)])
            .filter(canPush)
            .map((t) => sendPush(t, { title: 'Weekly production is ready', body }, 'production push failed')));
        }
      } catch (e) { console.error('Production push failed:', e); }
      results.push(`timesheet CSV sent to ${weeklyEmails.length} recipient(s)`);
    }

    if (backupEmails.length > 0) {
      // The whole database is too big to attach (email limit is 40 MB), so it's
      // saved to Firebase Storage and the email carries a private download link.
      const link = await saveBackup(fullData, dateStr);
      await sendEmail({
        to: backupEmails,
        subject: `Harder Contracting — Weekly Backup (${dateStr})`,
        text: `A full backup of your work order app is ready to download:\n\n${link}\n\nAnyone with this link can open the backup, so don't forward this email.`,
      });
      results.push(`backup sent to ${backupEmails.length} recipient(s)`);
    }

    res.status(200).send(results.join(' and ') + '.');
  } catch (err) {
    console.error(err);
    res.status(500).send('Error: ' + err.message);
  }
};
