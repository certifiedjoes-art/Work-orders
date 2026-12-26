// ---- Daily approvals ----
// Approvals are stored per calendar day under the key 'day_YYYY-MM-DD' (with daily:true).
// Older weekly approvals (keyed by the week's start date, no `daily` flag) are still honoured:
// they keep that whole week locked for workers.
// Workers can edit their own entries for 7 days; after that the day locks. Approving a day does
// not lock it. If a worker edits an already-approved day the approval is marked needsReapproval
// and the safety coordinator sees a "changed" flag. Admin edits never raise the flag.
const WORKER_EDIT_WINDOW_DAYS = 7;
function dayApprovalKey(dateStr) { return 'day_' + dateStr; }
function getDayApproval(approvals, dateStr) {
  const a = (approvals || {})[dayApprovalKey(dateStr)];
  return a && a.daily ? a : null;
}
function isLegacyWeekApproved(approvals, dateStr) {
  const a = (approvals || {})[weekStartOf(dateStr)];
  return !!a && !a.daily;
}
function isDayLockedForWorker(approvals, dateStr) {
  if (!dateStr) return false;
  dateStr = String(dateStr).slice(0, 10);
  if (isLegacyWeekApproved(approvals, dateStr)) return true;
  const d = new Date(dateStr + 'T00:00:00');
  const t = new Date(localDateStr() + 'T00:00:00');
  return Math.round((t - d) / 86400000) > WORKER_EDIT_WINDOW_DAYS;
}
// Night shifts: a clock-out that comes before the clock-in must be the next morning, so it moves
// forward a day. If it is still not after the clock-in, it can't be saved.
function resolveShiftEnd(startIso, endIso) {
  if (!startIso || !endIso) return { out: endIso, error: null };
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (end < start) {
    const rolled = new Date(end.getTime() + 24 * 3600 * 1000);
    if (rolled > start && rolled - start <= 24 * 3600 * 1000) return { out: rolled.toISOString(), error: null };
    return { out: endIso, error: 'Clock out has to be after clock in. Check the dates.' };
  }
  return { out: endIso, error: null };
}
// End-of-shift production numbers each machine type records. Clock-out is never held up
// for these: a shift with blanks gives the employee a "needs finishing" banner and the
// safety coordinator a follow-up flag. (A typed 0 counts as filled in.) Only shifts that
// started on or after the date this began are checked, so older records don't light up.
const PRODUCTION_NUMBERS_REQUIRED_FROM = '2026-12-03';
const PRODUCTION_NUMBER_FIELDS = {
  buncher: [{ key: 'trees', label: 'Tree count' }],
  skidder: [{ key: 'spruce', label: 'Spruce' }, { key: 'aspen', label: 'Aspen' }],
  processor: [{ key: 'spruce', label: 'Spruce' }, { key: 'aspen', label: 'Aspen' }],
  loader: [{ key: 'loadCount', label: 'Loads' }, { key: 'topPileCount', label: 'Top piles' }],
};
// Which of this machine's production numbers are still blank (a typed 0 is filled in).
function blankProductionFields(shift, unitTypes) {
  if (!shift) return [];
  const fields = PRODUCTION_NUMBER_FIELDS[machineType(shift.machine, unitTypes)] || [];
  return fields.filter((f) => {
    const v = shift[f.key];
    return v === '' || v == null || (typeof v === 'string' && v.trim() === '');
  });
}
// Same, but for the reminder banners: only ended shifts that started on/after the start date.
// (Clock-out itself is blocked until the numbers are in; this catches anything that still
// ends up blank some other way, such as an admin edit or an old shift.)
function missingProductionFields(shift, unitTypes) {
  if (!shift || !shift.end || !shift.start) return [];
  if (localDateFromIso(shift.start) < PRODUCTION_NUMBERS_REQUIRED_FROM) return [];
  return blankProductionFields(shift, unitTypes);
}
const productionNumbersMessage = (blank) => 'Fill in your ' + blank.map((f) => f.label.toLowerCase()).join(' and ') + ' before clocking out. Type 0 if there were none.';
function approvalItemWarning(it) {
  if (it.kind === 'ts') { const e = it.raw; return e.clockIn && e.clockOut && new Date(e.clockOut) < new Date(e.clockIn) ? '⚠ Clock-out is before clock-in — hours are negative' : ''; }
  if (it.kind === 'prod') {
    const neg = (it.raws || [it.raw]).some((sh) => sh.start && sh.end && new Date(sh.end) < new Date(sh.start)) ? '⚠ Clock-out is before clock-in — hours are negative' : '';
    const miss = it.missing && it.missing.length ? '⚠ Production numbers not entered (' + it.missing.join(', ') + ') — follow up with ' + it.person : '';
    return [neg, miss].filter(Boolean).join('  ');
  }
  return '';
}
let MECHANIC_CREW = [];
let MATRIX_HEADERS_LIVE = null; // current training-matrix header list (set by the app each render)
function nextDateStr(dateStr) {
  const d = new Date(dateStr + 'T12:00:00');
  d.setDate(d.getDate() + 1);
  return localDateStr(d);
}
// Typed-in shifts have one date (the day the shift STARTED) plus clock times. A clock-out at or before the
// clock-in is the next morning (night shift), and so are lunch times that fall before the clock-in.
// Blocks a day was split across (Switch Block button / missed-day "another block"):
// returns "Block A → Block B" style text for a stretch, or ''.
function blockSwitchText(shift) {
  if (!shift || !shift.groupId || !(shift.switchedFromBlock || shift.switchedToBlock)) return '';
  return (shift.switchedFromBlock ? ` · from block ${shift.switchedFromBlock}` : '') + (shift.switchedToBlock ? ` · then block ${shift.switchedToBlock}` : '');
}
// Clock times (HH:MM) in order across a shift → local date-times; a time earlier than the one before it
// means it passed midnight, so it is the next day.
function orderedStretchTimes(dateStr, times) {
  let day = dateStr;
  let prev = null;
  return times.map((t) => {
    if (prev !== null && t < prev) day = nextDateStr(day);
    prev = t;
    return `${day}T${t}`;
  });
}

// ---- Ticket numbers: one per person per day --------------------------------
// Kept in tickets/ so saved timesheets are never rewritten. The server and the
// iPhone app build the same keys.
let TICKETS = {};
function ticketKey(name, date) {
  return `${String(name || '').replace(/[.#$/\[\]]/g, '_')}|${date}`;
}
function ticketLabel(name, date) {
  const n = TICKETS[ticketKey(name, date)];
  return n ? 'HC-' + String(n).padStart(5, '0') : '';
}
function shiftTicket(s) { return s && s.end ? ticketLabel(s.employee, localDateFromIso(s.end)) : ''; }
function entryTicket(e) { return e ? ticketLabel(e.mechanic, e.date) : ''; }

// Admin: type a ticket number (1022 or HC-01022) and jump the timesheet list to that person and day.
function findTicketDay(query, names) {
  const digits = String(query || '').replace(/\D/g, '');
  if (!digits) return null;
  const num = parseInt(digits, 10);
  const hits = Object.keys(TICKETS).filter((k) => parseInt(TICKETS[k], 10) === num);
  if (!hits.length) return null;
  const key = hits[0];
  const cut = key.lastIndexOf('|');
  const date = key.slice(cut + 1);
  const raw = key.slice(0, cut);
  const name = (names || []).find((n) => ticketKey(n, date) === key) || raw;
  return { name, date };
}
function TicketFinder({ names, onFound }) {
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');
  const go = () => {
    const r = findTicketDay(q, names);
    if (!r) { setMsg(q.trim() ? 'No timesheet has that ticket number.' : ''); return; }
    setMsg(`Ticket ${ticketLabel(r.name, r.date)} is ${r.name}, ${r.date}.`);
    onFound(r);
  };
  return (
    <div className="mb-3">
      <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Find by ticket number</span>
      <div className="flex gap-2">
        <input
          type="text" inputMode="numeric" value={q} placeholder="HC-01022 or 1022"
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') go(); }}
          className="flex-1 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2"
          style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
        />
        <Btn onClick={go} disabled={!q.trim()}>Find</Btn>
      </div>
      {msg && <p className="text-xs mt-1" style={{ color: COLORS.inkDim }}>{msg}</p>}
    </div>
  );
}
// Finished days with no number yet, oldest first.
function daysNeedingTickets(timesheets, shifts) {
  const days = {};
  const add = (name, date) => { if (name && date && !TICKETS[ticketKey(name, date)]) days[ticketKey(name, date)] = date; };
  (timesheets || []).forEach((e) => { if (e && (e.clockOut || e.dayType)) add(e.mechanic, e.date); });
  (shifts || []).forEach((x) => { if (x && x.end) add(x.employee, localDateFromIso(x.end)); });
  return Object.keys(days).sort((a, b) => days[a].localeCompare(days[b]) || a.localeCompare(b));
}
// ---- Extra-job choices: admin keeps the list, operators pick one --------
// Saved as one line, "Choice #crossing", so every report reads it as before.
// With no choices set up it stays a free-text box.
let EXTRA_TYPES = [];
function extraParts(desc) {
  const i = desc.lastIndexOf(' #');
  return i < 0 ? { kind: '', num: '' } : { kind: desc.slice(0, i), num: desc.slice(i + 2) };
}
function extraComplete(desc) {
  if (!EXTRA_TYPES.length) return !!desc.trim();
  const p = extraParts(desc);
  return !!(p.kind && p.num.trim());
}
function ExtraWhat({ value, onChange, style }) {
  const look = style || { background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` };
  if (!EXTRA_TYPES.length) {
    return <input type="text" value={value} onChange={(e) => onChange(e.target.value)} placeholder="Job/crossing # or description" className="w-full rounded-lg px-3 py-2 text-sm mb-2" style={look} />;
  }
  const { kind, num } = extraParts(value);
  const put = (k, n) => onChange(k || n ? `${k} #${n}` : '');
  return (
    <div>
      <select value={kind} onChange={(e) => put(e.target.value, num)} className="w-full rounded-lg px-3 py-2 text-sm mb-2" style={look}>
        <option value="">What was the job?</option>
        {EXTRA_TYPES.map((x) => <option key={x} value={x}>{x}</option>)}
      </select>
      <input type="text" value={num} onChange={(e) => put(kind, e.target.value)} placeholder="Crossing #" className="w-full rounded-lg px-3 py-2 text-sm mb-2" style={look} />
    </div>
  );
}
// One saved extra task, with Edit for a wrong crossing number or hours.
function ExtraTaskRow({ task, onSave, onRemove, bg }) {
  const [editing, setEditing] = useState(false);
  const [desc, setDesc] = useState('');
  const [hours, setHours] = useState('');
  const listed = EXTRA_TYPES.includes(extraParts(String(task.desc || '')).kind);
  const ready = (listed ? extraComplete(desc) : !!desc.trim()) && parseFloat(hours) > 0;
  const look = { background: COLORS.surface, color: COLORS.ink, border: `1px solid ${COLORS.line}` };
  const box = { background: bg || COLORS.surface, border: `1px solid ${COLORS.line}` };
  if (editing) {
    return (
      <div className="rounded-lg p-3" style={box}>
        {listed
          ? <ExtraWhat value={desc} onChange={setDesc} />
          : <input type="text" value={desc} onChange={(e) => setDesc(e.target.value)} className="w-full rounded-lg px-3 py-2 text-sm mb-2" style={look} />}
        <input type="number" inputMode="decimal" value={hours} onChange={(e) => setHours(e.target.value)} placeholder="Hours" className="w-full rounded-lg px-3 py-2 text-sm mb-2" style={look} />
        <div className="flex gap-4 text-sm">
          <button type="button" disabled={!ready} className="underline" style={{ color: COLORS.accent, opacity: ready ? 1 : 0.5 }}
            onClick={() => { onSave({ ...task, desc: desc.trim(), hours: parseFloat(hours) }); setEditing(false); }}>Save</button>
          <button type="button" className="underline" style={{ color: COLORS.inkDim }} onClick={() => setEditing(false)}>Cancel</button>
        </div>
      </div>
    );
  }
  return (
    <div className="rounded-lg p-3 flex items-center justify-between gap-2" style={box}>
      <span className="text-sm">{task.desc}</span>
      <div className="flex items-center gap-3 shrink-0">
        <span className="font-mono text-sm" style={{ color: COLORS.inkDim }}>{task.hours}h</span>
        <button type="button" className="text-xs underline" style={{ color: COLORS.accent }}
          onClick={() => { setDesc(String(task.desc || '')); setHours(String(task.hours || '')); setEditing(true); }}>Edit</button>
        <button type="button" onClick={onRemove} style={{ color: '#E07A5F' }}>✕</button>
      </div>
    </div>
  );
}

// Admin: the choices in that dropdown.
function ExtraTypesEditor({ types, onSave }) {
  const [draft, setDraft] = useState('');
  const name = draft.trim();
  return (
    <div className="mb-4">
      <p className="text-sm font-semibold mb-1">Extra-job choices</p>
      <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Operators pick one of these, then enter the crossing number and hours.</p>
      {types.map((x) => (
        <div key={x} className="rounded-lg px-3 py-2 mb-2 flex items-center justify-between text-sm" style={{ background: COLORS.surfaceRaised }}>
          <span>{x}</span>
          <button type="button" onClick={() => { if (confirm(`Remove "${x}" from the list?`)) onSave(types.filter((y) => y !== x)); }} style={{ color: '#E07A5F' }}>✕</button>
        </div>
      ))}
      <div className="flex gap-2">
        <TextInput value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="e.g. Build crossing" className="flex-1" />
        <Btn disabled={!name || types.includes(name)} onClick={() => { onSave([...types, name]); setDraft(''); }}>Add</Btn>
      </div>
    </div>
  );
}

// ---- Extra billable hours: buncher, skidder and cat operators must answer ---
const EXTRA_ASK_TYPES = ['buncher', 'skidder', 'crawler'];
const NO_EXTRA = { answer: '', added: [], desc: '', hours: '' };

// ---- Grader: every hour is billed by block, except grading the camp yard ----
// The grader lists the blocks worked, each with its hours. The rows live on the shift as graderBlocks;
// the billable ones are also written into extraTasks (so billing, reports and printouts pick them up)
// and the camp yard row stays out of billing. Rows have to add up to the shift's hours at clock-out.
const GRADER_CAMP = 'Camp yard (not billable)';
function graderPatch(shift, rows) {
  const keep = (shift.extraTasks || []).filter((t) => !t.grader);
  const billed = rows
    .filter((r) => r.block && r.block !== GRADER_CAMP && parseFloat(r.hours) > 0)
    .map((r) => ({ id: 'gb_' + r.id, desc: 'Block ' + r.block, hours: parseFloat(r.hours), grader: true }));
  const firstBlock = (rows.find((r) => r.block && r.block !== GRADER_CAMP) || {}).block || '';
  return { graderBlocks: rows, extraTasks: [...keep, ...billed], block: firstBlock };
}
function graderRowsTotal(rows) { return rows.reduce((sum, r) => sum + (parseFloat(r.hours) || 0), 0); }
// Returns a message if the rows don't match the hours worked, otherwise ''.
function graderMismatch(rows, workedHours) {
  if (!rows.length) return 'Add the blocks you graded, with the hours for each, before clocking out.';
  if (rows.some((r) => !r.block || !(parseFloat(r.hours) > 0))) return 'Every block needs its hours. Fill in or remove the empty lines.';
  const total = graderRowsTotal(rows);
  const rounded = Math.round(workedHours * 2) / 2;
  if (Math.abs(total - workedHours) <= 0.25 || Math.abs(total - rounded) < 0.01) return '';
  return `Your blocks add up to ${total.toFixed(2).replace(/\.?0+$/, '')} h but your shift is ${workedHours.toFixed(2).replace(/\.?0+$/, '')} h. Change the hours so they match (within 15 minutes).`;
}
function extraAnswered(v, existing) {
  if (v.desc.trim() || v.hours) return false; // half-typed job
  if (existing.length) return true;
  return v.answer === 'no' || (v.answer === 'yes' && v.added.length > 0);
}
// What to save on the shift once answered.
function extraPatch(shift, v, existing) {
  if (v.added.length) return { extraTasks: [...(shift.extraTasks || []), ...v.added], extraAnswer: 'yes' };
  return { extraAnswer: existing.length ? 'yes' : 'no' };
}
function ExtraBillableAsk({ value, onChange, existing }) {
  const set = (patch) => onChange({ ...value, ...patch });
  const yes = existing.length > 0 || value.answer === 'yes';
  const box = { background: COLORS.surface, color: COLORS.ink, border: `1px solid ${COLORS.line}` };
  const pick = (on) => ({ background: on ? COLORS.accent : COLORS.surface, color: on ? '#1B1F19' : COLORS.ink, border: `1px solid ${COLORS.line}` });
  const canAdd = extraComplete(value.desc) && parseFloat(value.hours) > 0;
  return (
    <div className="rounded-lg p-3 mb-4 text-left" style={{ background: COLORS.surfaceRaised, border: `2px solid ${COLORS.accent}` }}>
      <p className="text-sm font-semibold mb-2">Any extra billable hours today?</p>
      {existing.length === 0 && (
        <div className="grid grid-cols-2 gap-2 mb-2">
          <button type="button" onClick={() => set({ answer: 'no', added: [], desc: '', hours: '' })} className="rounded-lg py-3 text-sm font-semibold" style={pick(value.answer === 'no')}>No extra hours</button>
          <button type="button" onClick={() => set({ answer: 'yes' })} className="rounded-lg py-3 text-sm font-semibold" style={pick(value.answer === 'yes')}>Yes</button>
        </div>
      )}
      {existing.map((x) => (
        <p key={x.id} className="text-sm mb-1">✓ {x.desc} — {x.hours}h</p>
      ))}
      {value.added.map((x) => (
        <div key={x.id} className="flex justify-between text-sm mb-1">
          <span>✓ {x.desc} — {x.hours}h</span>
          <button type="button" onClick={() => set({ added: value.added.filter((y) => y.id !== x.id) })} style={{ color: '#E07A5F' }}>✕</button>
        </div>
      ))}
      {yes && (
        <div className="mt-2">
          <ExtraWhat value={value.desc} onChange={(desc) => set({ desc })} style={box} />
          <div className="flex gap-2">
            <input type="number" inputMode="decimal" value={value.hours} onChange={(e) => set({ hours: e.target.value })} placeholder="Hours" className="flex-1 rounded-lg px-3 py-2 text-sm" style={box} />
            <button type="button" disabled={!canAdd} onClick={() => set({ added: [...value.added, { id: uid(), desc: value.desc.trim(), hours: parseFloat(value.hours) }], desc: '', hours: '' })} className="rounded-lg px-4 py-2 text-sm font-semibold" style={{ ...pick(canAdd), opacity: canAdd ? 1 : 0.5 }}>Add</button>
          </div>
          <p className="text-xs mt-1" style={{ color: COLORS.inkDim }}>Tap Add for each job. You can add more than one.</p>
        </div>
      )}
    </div>
  );
}

function resolveMissedDayTimes(date, startTime, endTime, lunchStartTime, lunchEndTime) {
  const at = (time, nextDay) => (time ? (nextDay ? nextDateStr(date) : date) + 'T' + time : null);
  const crosses = !!(startTime && endTime && endTime <= startTime);
  const lsNext = !!(crosses && lunchStartTime && lunchStartTime < startTime);
  const leNext = !!(lunchEndTime && (lsNext || (lunchStartTime && lunchEndTime < lunchStartTime) || (crosses && lunchEndTime < startTime)));
  return { start: at(startTime, false), end: at(endTime, crosses), lunchStart: at(lunchStartTime, lsNext), lunchEnd: at(lunchEndTime, leNext), crosses };
}
function downtimeTotalMinutes(list) {
  return (list || []).reduce((sum, d) => {
    if (!d.from || !d.to) return sum;
    const [fh, fm] = d.from.split(':').map(Number);
    const [th, tm] = d.to.split(':').map(Number);
    let m = (th * 60 + tm) - (fh * 60 + fm);
    if (m <= 0) m += 24 * 60;
    return sum + m;
  }, 0);
}
function DowntimeTotalLine({ list }) {
  const mins = downtimeTotalMinutes(list);
  if (!mins) return null;
  return <p className="text-sm font-semibold mt-3" style={{ color: '#C1521A' }}>Total downtime: {fmtHours(mins / 60)}</p>;
}
function validateDowntimeFix(d, i) {
  if (d.fixed === undefined && !d.orig) return 'Downtime ' + (i + 1) + ': say whether it was fixed.';
  if (d.fixed === true) {
    if (!(d.whatFixed || '').trim()) return 'Downtime ' + (i + 1) + ': say what was fixed.';
    if (!(d.fixedBy || []).length) return 'Downtime ' + (i + 1) + ': pick who fixed it.';
  }
  return '';
}
function fixFieldsOf(d) {
  if (d.fixed === undefined) return {};
  return d.fixed === true ? { fixed: true, whatFixed: d.whatFixed.trim(), fixedBy: d.fixedBy } : { fixed: false };
}
function DowntimeFixFields({ d, onChange }) {
  const [other, setOther] = useState('');
  const by = d.fixedBy || [];
  const addBy = (n) => { const name = (n || '').trim(); if (name && !by.includes(name)) onChange({ fixedBy: [...by, name] }); };
  const choice = (val, label) => (
    <button type="button" onClick={() => onChange({ fixed: val })} className="text-xs font-semibold px-3 py-1.5 rounded-full" style={{ border: `2px solid ${d.fixed === val ? COLORS.accent : COLORS.line}`, background: 'transparent', color: COLORS.ink }}>
      {d.fixed === val ? '✓ ' : ''}{label}
    </button>
  );
  const fieldStyleX = { background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` };
  return (
    <div className="mb-2">
      <p className="text-xs mb-1" style={{ color: COLORS.inkDim }}>Was it fixed?</p>
      <div className="flex flex-wrap gap-2 mb-2">
        {choice(true, 'Yes, fixed')}
        {choice(false, 'No, a mechanic needs to look')}
      </div>
      {d.fixed === true && (
        <div>
          <textarea value={d.whatFixed || ''} onChange={(e) => onChange({ whatFixed: e.target.value })} placeholder="What was fixed? (e.g. replaced hydraulic hose on the boom)" rows={2} className="w-full rounded-lg px-3 py-2 text-sm mb-2 focus:outline-none focus:ring-2" style={fieldStyleX} />
          <p className="text-xs mb-1" style={{ color: COLORS.inkDim }}>Fixed by</p>
          {by.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-2">
              {by.map((n) => (
                <span key={n} className="text-xs font-semibold px-3 py-1.5 rounded-full" style={{ border: `2px solid ${COLORS.accent}`, color: COLORS.ink }}>
                  {n} <button type="button" onClick={() => onChange({ fixedBy: by.filter((x) => x !== n) })} aria-label={'Remove ' + n} style={{ color: '#E07A5F' }}>✕</button>
                </span>
              ))}
            </div>
          )}
          <select value="" onChange={(e) => addBy(e.target.value)} className="w-full rounded-lg px-3 py-2 text-sm mb-2 focus:outline-none focus:ring-2" style={fieldStyleX}>
            <option value="">+ Add a mechanic…</option>
            {MECHANIC_CREW.filter((n) => !by.includes(n)).map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
          <div className="flex gap-2">
            <input type="text" value={other} onChange={(e) => setOther(e.target.value)} placeholder="Someone else (type name)" className="flex-1 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" style={fieldStyleX} />
            <button type="button" onClick={() => { addBy(other); setOther(''); }} className="text-sm underline" style={{ color: COLORS.accent }}>Add</button>
          </div>
        </div>
      )}
    </div>
  );
}
// ---- One-by-one approvals ----
// Every timesheet (regular shift), production shift and driver log is approved on its own.
// Records live in `itemApprovals/<itemId>`: {kind, approvedBy, approvedAt} when approved, or
// {kind, needsReapproval:true, changedBy, changedAt, reason} when something changed after approval.
// Days approved under the short-lived daily system (and old weekly approvals) still count as approved,
// but only for items that existed when the day was approved.
function idCreatedMs(id) {
  const m = parseInt(String(id || '').slice(0, 8), 36);
  return m > 1.4e12 && m < 3e12 ? m : NaN;
}
function itemApprovalState(item, itemApprovals, tsApprovals, logApprovals) {
  const rec = (itemApprovals || {})[item.id];
  if (rec) {
    if (rec.needsReapproval) return { status: 'changed', rec };
    return { status: 'approved', by: rec.approvedBy, rec };
  }
  const approvals = item.kind === 'log' ? logApprovals : tsApprovals;
  const wk = (approvals || {})[weekStartOf(item.date)];
  if (wk && !wk.daily) return { status: 'approved', by: wk.approvedBy, legacy: true };
  const day = getDayApproval(approvals, item.date);
  if (day && !day.needsReapproval) {
    const created = idCreatedMs(item.id);
    const at = Date.parse(day.approvedAt);
    if (!isFinite(created) || !isFinite(at) || created <= at) return { status: 'approved', by: day.approvedBy, legacy: true };
  }
  return { status: 'pending' };
}
// Nothing dated before this is shown on the approvals page (or counted as waiting).
const APPROVALS_START_DATE = '2026-10-01';
function buildApprovalItems(timesheets, productionShifts, driverLogs, itemApprovals, tsApprovals, logApprovals, unitTypes, showMissingNumbers) {
  const today = localDateStr();
  const out = [];
  (timesheets || []).forEach((e) => { if (e.mechanic && e.clockOut && e.date && e.date >= APPROVALS_START_DATE) out.push({ id: e.id, kind: 'ts', person: e.mechanic, date: e.date, raw: e }); });
  (productionShifts || []).forEach((sh) => { if (sh.employee && sh.end && sh.start && localDateFromIso(sh.start) >= APPROVALS_START_DATE) out.push({ id: sh.id, kind: 'prod', person: sh.employee, date: localDateFromIso(sh.start), raw: sh }); });
  (driverLogs || []).forEach((l) => {
    if (!l.start) return;
    const date = l.start.slice(0, 10);
    if (date >= APPROVALS_START_DATE && (l.end || date < today)) out.push({ id: l.id, kind: 'log', person: l.driver, date, raw: l });
  });
  // One approval per person per day: a day's production stretches (blocks / machines) merge into one item.
  out.sort((a, b) => (a.kind === 'prod' && b.kind === 'prod') ? new Date(a.raw.start || 0) - new Date(b.raw.start || 0) : 0);
  const prodByKey = {};
  const merged = [];
  out.forEach((it) => {
    if (it.kind !== 'prod') { merged.push(it); return; }
    const k = it.person + '|' + it.date;
    if (prodByKey[k]) { prodByKey[k].ids.push(it.id); prodByKey[k].raws.push(it.raw); return; }
    it.ids = [it.id]; it.raws = [it.raw];
    prodByKey[k] = it;
    merged.push(it);
  });
  out.length = 0; merged.forEach((it) => out.push(it));
  out.forEach((it) => {
    if (it.kind === 'prod' && it.ids.length > 1) {
      const states = it.ids.map((id) => itemApprovalState({ id, kind: 'prod', date: it.date }, itemApprovals, tsApprovals, logApprovals));
      const changed = states.find((x) => x.status === 'changed');
      it.state = changed || (states.every((x) => x.status === 'approved') ? states[0] : { status: 'pending' });
    } else {
      it.state = itemApprovalState(it, itemApprovals, tsApprovals, logApprovals);
    }
    // Missing production numbers are a follow-up item for the safety coordinator only.
    if (it.kind === 'prod' && showMissingNumbers) {
      it.missing = [...new Set(it.raws.flatMap((r) => missingProductionFields(r, unitTypes).map((f) => f.label)))];
    }
  });
  const kindOrder = { ts: 0, prod: 1, log: 2 };
  out.sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.person || '').localeCompare(b.person || '') || kindOrder[a.kind] - kindOrder[b.kind]);
  return out;
}
const APPROVAL_KIND_LABEL = { ts: 'Timesheet', prod: 'Production shift', log: 'Driver log' };
const APPROVAL_KIND_ICON = { ts: '🔧', prod: '🌲', log: '🚛' };
function approvalDayLabel(dateStr) {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-CA', { weekday: 'long', month: 'short', day: 'numeric' });
}
function approvalItemSummary(it) {
  if (it.kind === 'ts') {
    const e = it.raw;
    if (cookDayInfo(e)) return cookDayInfo(e).label + (e.notes ? ' · ' + e.notes : '');
    return `${fmtTime(e.clockIn)}–${fmtTime(e.clockOut)} · ${fmtHours(entryHours(e))}` + ((e.jobs || []).length ? ` · ${e.jobs.map((j) => j.unit).join(', ')}` : '');
  }
  if (it.kind === 'prod') {
    const all = it.raws || [it.raw];
    if (all.length > 1) {
      const total = all.reduce((sum, sh) => sum + (sh.start && sh.end ? shiftTotalHours(sh) : 0), 0);
      return `${fmtTime(all[0].start)}–${fmtTime(all[all.length - 1].end)} · ${fmtHours(total)} · ` + all.map((sh) => `${sh.machine || ''}${sh.block ? ' ' + sh.block : ''}`).join(' → ');
    }
    const sh = it.raw;
    return `${sh.machine || ''}${sh.block ? ' · Block ' + sh.block : ''} · ${fmtTime(sh.start)}–${fmtTime(sh.end)}` + (sh.start && sh.end ? ` · ${fmtHours(shiftTotalHours(sh))}` : '');
  }
  const l = it.raw;
  return `${fmtTime(l.start)}–${l.end ? fmtTime(l.end) : 'open'}${l.unit ? ' · ' + l.unit : ''}`;
}
// Hours on one approval item. null for driver logs, cook days and shifts still open.
function approvalItemHours(it) {
  if (it.kind === 'ts') return cookDayInfo(it.raw) || !it.raw.clockOut ? null : entryHours(it.raw);
  if (it.kind !== 'prod') return null;
  const done = (it.raws || [it.raw]).filter((sh) => sh.start && sh.end);
  return done.length ? done.reduce((sum, sh) => sum + shiftTotalHours(sh), 0) : null;
}
function ApprovalStatusChip({ state }) {
  if (state.status === 'approved') return <span className="text-xs font-semibold" style={{ color: COLORS.done }}>✓ Approved{state.by ? ' by ' + state.by : ''}</span>;
  if (state.status === 'changed') return <span className="text-xs font-semibold" style={{ color: COLORS.accent }}>⚠ {(state.rec && state.rec.reason) || 'Changed'}{state.rec && state.rec.changedBy ? ' (' + state.rec.changedBy + ')' : ''} — needs approval</span>;
  return <span className="text-xs font-semibold" style={{ color: COLORS.inkDim }}>Needs approval</span>;
}
function ApprovalsPage({ items, selectedId, onSelect, showApproved, onToggleShowApproved, onApprove, onUnapprove, onBack, renderEditor }) {
  const pending = items.filter((it) => it.state.status !== 'approved');
  const shown = showApproved ? items : pending;
  const selected = selectedId ? items.find((it) => it.id === selectedId) : null;
  const wrap = (children) => (
    <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
      {FONT_STYLE}
      <div className="max-w-3xl mx-auto">{children}</div>
    </div>
  );
  if (selected) {
    const counterparts = items.filter((it) => it.id !== selected.id && it.date === selected.date && it.person === selected.person && (selected.kind === 'log' ? it.kind !== 'log' : it.kind === 'log'));
    const isApproved = selected.state.status === 'approved';
    const idx = pending.findIndex((it) => it.id === selected.id);
    const next = pending.slice(idx + 1)[0] || pending.slice(0, Math.max(idx, 0)).filter((it) => it.id !== selected.id)[0] || null;
    return wrap(
      <React.Fragment>
        <button onClick={() => onSelect(null)} className="text-sm mb-4" style={{ color: COLORS.inkDim }}>← Back to the list</button>
        <p className="font-display text-xs uppercase tracking-wider mb-1" style={{ color: COLORS.inkDim }}>{APPROVAL_KIND_ICON[selected.kind]} {APPROVAL_KIND_LABEL[selected.kind]} · {approvalDayLabel(selected.date)}</p>
        <p className="font-display text-2xl font-bold mb-1">{selected.person}</p>
        <div className="mb-4"><ApprovalStatusChip state={selected.state} /></div>
        {approvalItemWarning(selected) && <p className="text-sm font-semibold mb-3" style={{ color: '#E07A5F' }}>{approvalItemWarning(selected)}</p>}
        {approvalItemHours(selected) != null && (() => {
          const sameDay = items.filter((it) => it.kind === selected.kind && it.person === selected.person && it.date === selected.date && approvalItemHours(it) != null);
          return (
            <div className="rounded-lg p-3 mb-3" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
              <p className="font-semibold">Total hours: {fmtHours(approvalItemHours(selected))}</p>
              {sameDay.length > 1 && <p className="text-sm" style={{ color: COLORS.inkDim }}>Total for the day: {fmtHours(sameDay.reduce((sum, it) => sum + approvalItemHours(it), 0))}</p>}
            </div>
          );
        })()}
        <div className="mb-4" key={selected.id}>{renderEditor ? renderEditor(selected) : null}</div>
        {counterparts.length > 0 && (
          <div className="flex gap-2 flex-wrap mb-4">
            {counterparts.map((c) => (
              <Btn key={c.id} variant="ghost" onClick={() => onSelect(c.id)}>{APPROVAL_KIND_ICON[c.kind]} Compare with {APPROVAL_KIND_LABEL[c.kind].toLowerCase()}</Btn>
            ))}
          </div>
        )}
        {isApproved ? (
          <Btn variant="ghost" onClick={() => onUnapprove(selected)}>Un-approve</Btn>
        ) : (
          <Btn onClick={() => { onApprove(selected); onSelect(next ? next.id : null); }}>✓ Approve{next ? ' and next' : ''}</Btn>
        )}
        <p className="text-xs mt-3" style={{ color: COLORS.line }}>You can fix a mistake right here and save it, then approve.</p>
      </React.Fragment>
    );
  }
  const groups = [];
  shown.forEach((it) => {
    const last = groups[groups.length - 1];
    if (last && last.date === it.date) last.items.push(it); else groups.push({ date: it.date, items: [it] });
  });
  return wrap(
    <React.Fragment>
      <button onClick={onBack} className="text-sm mb-4" style={{ color: COLORS.inkDim }}>← Back</button>
      <p className="font-display text-2xl font-bold mb-1">Approvals</p>
      <p className="text-sm mb-4" style={{ color: COLORS.inkDim }}>{pending.length === 0 ? 'Nothing waiting for approval.' : `${pending.length} waiting for approval, oldest first.`}</p>
      <div className="flex gap-2 flex-wrap mb-4">
        {pending.length > 0 && <Btn onClick={() => onSelect(pending[0].id)}>Start with the oldest</Btn>}
        <Btn variant="ghost" onClick={onToggleShowApproved}>{showApproved ? 'Hide approved' : 'Show approved'}</Btn>
      </div>
      {groups.map((g) => (
        <div key={g.date} className="mb-4">
          <p className="font-display text-xs font-bold uppercase tracking-wide mb-2" style={{ color: COLORS.inkDim }}>{approvalDayLabel(g.date)}</p>
          <div className="space-y-2">
            {g.items.map((it) => (
              <button key={it.id} onClick={() => onSelect(it.id)} className="w-full text-left rounded-lg p-3" style={{ background: COLORS.surface, border: it.state.status === 'changed' ? `2px solid ${COLORS.accent}` : `1px solid ${COLORS.line}` }}>
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-sm">{APPROVAL_KIND_ICON[it.kind]} {it.person}</span>
                  <span className="text-xs" style={{ color: COLORS.inkDim }}>{APPROVAL_KIND_LABEL[it.kind]}</span>
                </div>
                <p className="text-xs mt-1" style={{ color: COLORS.inkDim }}>{approvalItemSummary(it)}</p>
                {approvalItemWarning(it) && <p className="text-xs mt-1 font-semibold" style={{ color: '#E07A5F' }}>{approvalItemWarning(it)}</p>}
                <div className="mt-1"><ApprovalStatusChip state={it.state} /></div>
              </button>
            ))}
          </div>
        </div>
      ))}
    </React.Fragment>
  );
}
// Safety coordinator / admin: production shifts that ended 12+ hours ago and still have blank numbers.
function UnfinishedNumbersAdminBanner({ items, onOpen }) {
  const old = (items || []).filter((it) => it.kind === 'prod' && it.missing && it.missing.length && it.raw.end && (Date.now() - new Date(it.raw.end).getTime()) > 12 * 3600 * 1000);
  if (!old.length) return null;
  const byPerson = {};
  old.forEach((it) => { byPerson[it.person] = (byPerson[it.person] || 0) + 1; });
  const names = Object.entries(byPerson).map(([n, c]) => (c > 1 ? `${n} (${c})` : n)).join(', ');
  return (
    <div className="max-w-3xl mx-auto rounded-lg p-3 mb-4 flex items-center justify-between gap-3" style={{ background: COLORS.surfaceRaised, border: `2px solid ${COLORS.accent}` }}>
      <p className="text-sm font-semibold" style={{ color: COLORS.accent }}>⚠ Production numbers still not entered — follow up with: {names}</p>
      <Btn onClick={onOpen}>Review</Btn>
    </div>
  );
}
// Employee: shows after clocking out with blank production numbers, until they're entered.
function UnfinishedNumbersBanner({ shifts, unitTypes, onSave }) {
  const [openId, setOpenId] = useState(null);
  const [vals, setVals] = useState({});
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  if (!shifts || shifts.length === 0) return null;
  const openShift = openId ? shifts.find((s) => s.id === openId) : null;
  const fields = openShift ? missingProductionFields(openShift, unitTypes) : [];
  const save = async () => {
    const patch = {};
    for (const f of fields) {
      const v = String(vals[f.key] == null ? '' : vals[f.key]).trim();
      if (v === '' || isNaN(Number(v))) { setErr('Fill in every box. Type 0 if there were none.'); return; }
      patch[f.key] = v;
    }
    setSaving(true);
    try { await onSave(openShift.id, patch); setOpenId(null); setVals({}); setErr(''); } catch (e) { setErr("Couldn't save — check your signal and try again."); }
    setSaving(false);
  };
  return (
    <div className="rounded-lg p-4 mb-4" style={{ background: COLORS.surfaceRaised, border: `2px solid ${COLORS.accent}` }}>
      <p className="font-display font-bold" style={{ color: COLORS.accent }}>⚠ Timesheet needs finishing</p>
      <p className="text-xs mt-1 mb-3" style={{ color: COLORS.inkDim }}>Your production numbers weren't entered. Tap below to add them.</p>
      {shifts.map((sh) => (
        <div key={sh.id} className="mb-2">
          <button
            type="button"
            onClick={() => { setOpenId(openId === sh.id ? null : sh.id); setVals({}); setErr(''); }}
            className="w-full text-left rounded-lg px-3 py-3 text-sm font-semibold"
            style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}`, color: COLORS.ink }}
          >
            {fmtDate(sh.start)} · {sh.machine} — enter numbers
          </button>
          {openId === sh.id && (
            <div className="mt-2">
              <div className="grid grid-cols-2 gap-3 mb-2">
                {fields.map((f) => (
                  <div key={f.key}>
                    <p className="text-xs mb-1" style={{ color: COLORS.inkDim }}>{f.label}</p>
                    <TextInput type="number" inputMode="numeric" placeholder="0" value={vals[f.key] == null ? '' : vals[f.key]} onChange={(e) => setVals((prev) => ({ ...prev, [f.key]: e.target.value }))} />
                  </div>
                ))}
              </div>
              {err && <p className="text-xs mb-2 font-semibold" style={{ color: '#E07A5F' }}>{err}</p>}
              <Btn onClick={save} disabled={saving}>{saving ? '…' : 'Save'}</Btn>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
function ChangedItemsBanner({ count, onOpen }) {
  if (!count) return null;
  return (
    <div className="max-w-3xl mx-auto rounded-lg p-3 mb-4 flex items-center justify-between gap-3" style={{ background: COLORS.surfaceRaised, border: `2px solid ${COLORS.accent}` }}>
      <p className="text-sm font-semibold" style={{ color: COLORS.accent }}>⚠ {count} approved item{count === 1 ? '' : 's'} changed — needs approval again</p>
      <Btn onClick={onOpen}>Review</Btn>
    </div>
  );
}
function fmtWeekRange(weekStart) {
  const end = weekEndOf(weekStart);
  return `${fmtDate(weekStart)} – ${fmtDate(end)}`;
}

// Resize + compress a photo before storing it, so the shared database stays fast
// to sync over a mechanic's cell signal out in the field.
function compressImage(file, maxDim = 1280, quality = 0.7) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        let { width, height } = img;
        if (width > height && width > maxDim) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else if (height > maxDim) {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

