// Paper-friendly rendering of one completed production shift — machine,
// block, hours, whichever production numbers apply, fuel log, downtime,
// notes, and signature. Kept separate from ProductionShiftEditCard, which
// is an editable form (input boxes) and isn't meant to be read on paper.
function PrintableProductionShift({ shift, unitTypes }) {
  const activeType = machineType(shift.machine, unitTypes);
  const hours = shift.start && shift.end ? shiftTotalHours(shift) : null;
  const fuelEntries = shift.fuelLog ? Object.entries(shift.fuelLog).filter(([, v]) => v && v[0]) : [];

  return (
    <div style={{ background: '#fff', color: '#1B1F19', padding: 16 }}>
      <div className="flex items-start justify-between mb-3">
        <div>
          <p style={{ fontWeight: 700, fontSize: 16 }}>{shift.employee}</p>
          <p style={{ fontSize: 12, color: '#555' }}>{fmtDate(shift.start || shift.end)} · {shift.machine}{!shift.end ? ' · Still open' : ''}{shiftTicket(shift) ? ` · Ticket ${shiftTicket(shift)}` : ''}</p>
          {shift.groupId && (shift.switchedFrom || shift.switchedTo) && (
            <p style={{ fontSize: 11, color: '#555' }}>Part of a day on more than one machine{shift.switchedFrom ? ` · switched from ${shift.switchedFrom}` : ''}{shift.switchedTo ? ` · then switched to ${shift.switchedTo}` : ''}</p>
          )}
          {blockSwitchText(shift) && (
            <p style={{ fontSize: 11, color: '#555' }}>Part of a day on more than one block{blockSwitchText(shift)}</p>
          )}
        </div>
        {hours !== null && (
          <div style={{ fontSize: 12, textAlign: 'right', color: '#555' }}>
            <p>{fmtTime(shift.start)} – {fmtTime(shift.end)}</p>
            <p style={{ fontWeight: 700, color: '#1B1F19' }}>{fmtHours(hours)}</p>
          </div>
        )}
      </div>

      <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse', marginBottom: 12 }}>
        <tbody>
          {shift.lunchStart && shift.lunchEnd && (
            <tr><td style={{ padding: '3px 6px', color: '#555' }}>Break</td><td style={{ padding: '3px 6px' }}>{fmtTime(shift.lunchStart)} – {fmtTime(shift.lunchEnd)}</td></tr>
          )}
          {shift.block && (
            <tr><td style={{ padding: '3px 6px', color: '#555' }}>Block</td><td style={{ padding: '3px 6px' }}>{shift.block}</td></tr>
          )}
          {(shift.startHours || shift.endHours) && (
            <tr><td style={{ padding: '3px 6px', color: '#555' }}>Machine hours</td><td style={{ padding: '3px 6px' }}>{shift.startHours || '—'} → {shift.endHours || '—'}</td></tr>
          )}
          {activeType === 'buncher' && shift.trees && (
            <tr><td style={{ padding: '3px 6px', color: '#555' }}>Tree count</td><td style={{ padding: '3px 6px' }}>{shift.trees}</td></tr>
          )}
          {(activeType === 'skidder' || activeType === 'processor') && (shift.spruce || shift.aspen) && (
            <tr><td style={{ padding: '3px 6px', color: '#555' }}>Production</td><td style={{ padding: '3px 6px' }}>{shift.spruce || 0} spruce, {shift.aspen || 0} aspen</td></tr>
          )}
          {activeType === 'loader' && (shift.loadCount || shift.topPileCount) && (
            <tr><td style={{ padding: '3px 6px', color: '#555' }}>Loads</td><td style={{ padding: '3px 6px' }}>{shift.loadCount || 0} loads, {shift.topPileCount || 0} top piles</td></tr>
          )}
        </tbody>
      </table>

      {fuelEntries.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <p style={{ fontSize: 11, fontWeight: 600, color: '#555', marginBottom: 4 }}>Fuel delivered</p>
          {fuelEntries.map(([unit, v]) => (
            <p key={unit} style={{ fontSize: 12 }}>{unit}: {v[0]} L</p>
          ))}
        </div>
      )}

      {shift.downtimeLog && shift.downtimeLog.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <p style={{ fontSize: 11, fontWeight: 600, color: '#555', marginBottom: 4 }}>Downtime</p>
          {shift.downtimeLog.map((d, i) => (
            <p key={i} style={{ fontSize: 12 }}>
              {fmtTime(d.start || d.time)} – {d.end ? fmtTime(d.end) : 'ongoing'} — {d.reason || d.note || ''}
            </p>
          ))}
        </div>
      )}

      {shift.notes && (
        <div style={{ marginBottom: 12 }}>
          <p style={{ fontSize: 11, fontWeight: 600, color: '#555', marginBottom: 4 }}>Notes</p>
          <p style={{ fontSize: 12 }}>{shift.notes}</p>
        </div>
      )}

      <div style={{ marginTop: 16 }}>
        {shift.signature ? (
          <div>
            <p style={{ fontSize: 11, color: '#555', marginBottom: 4 }}>Signature:</p>
            <img src={shift.signature} alt="Signature" style={{ height: 50, background: '#fff' }} />
          </div>
        ) : (
          <p style={{ fontSize: 11, color: '#555' }}>Not yet signed.</p>
        )}
      </div>
    </div>
  );
}

// Paper-friendly, read-only rendering of the work order tag — same content
// as the on-screen manila card (description, assigned mechanics, hours,
// due date, status), plus every checklist's items and check-off state, and
// the full notes/updates thread, minus editable inputs and translation
// controls, which don't belong on a printed page.
function PrintableWorkOrder({ order, activeUnit, t, lang, getAssignedMechanics, getChecklists }) {
  const assigned = getAssignedMechanics(order);
  const checklists = getChecklists(order);
  const notes = order.notes || [];
  return (
    <div style={{ background: COLORS.manila, color: COLORS.ink2, padding: 24 }}>
      <div className="flex items-start justify-between mb-4 gap-3">
        <p className="font-mono text-xs" style={{ color: '#5B5342' }}>
          {activeUnit} · opened {fmtDate(order.dateCreated)} by {order.createdBy}
        </p>
        <StatusStamp status={order.status} t={t} />
      </div>

      <div className="mb-4">
        <span className="font-display text-xs uppercase tracking-wider block mb-1" style={{ color: '#6B6250' }}>{t('issueDescription')}</span>
        <p className="text-sm whitespace-pre-wrap">{getLocalizedText(order.description, lang)}</p>
      </div>

      <div className="mb-4">
        <span className="font-display text-xs uppercase tracking-wider block mb-1" style={{ color: '#6B6250' }}>Worked on by</span>
        <p className="text-sm">{assigned.length > 0 ? assigned.join(', ') : '—'}</p>
      </div>

      {order.hours && (
        <div className="mb-4">
          <span className="font-display text-xs uppercase tracking-wider block mb-1" style={{ color: '#6B6250' }}>{t('machineHours')}</span>
          <p className="text-sm">{order.hours}</p>
        </div>
      )}

      {order.dueDate && (
        <div className="mb-4">
          <span className="font-display text-xs uppercase tracking-wider block mb-1" style={{ color: '#6B6250' }}>{t('dueDate')}</span>
          <p className="text-sm">{fmtDate(order.dueDate)}</p>
        </div>
      )}

      {checklists.length > 0 && (
        <div className="mb-4">
          <span className="font-display text-xs uppercase tracking-wider block mb-2" style={{ color: '#6B6250' }}>{t('checklists')}</span>
          {checklists.map((c) => (
            <div key={c.id} style={{ marginBottom: 12 }}>
              <p className="text-sm font-semibold mb-1">
                {getLocalizedName(c.templateName, c.nameOrigLang, c.nameTranslations, lang)}
                {' '}({c.items.filter((i) => i.checked).length}/{c.items.length})
              </p>
              {c.items.map((it, idx) => (
                <p key={it.id} className="text-sm" style={{ marginBottom: 2 }}>
                  {it.checked ? '☑' : '☐'} <span style={{ textDecoration: it.checked ? 'line-through' : 'none' }}>
                    {getLocalizedChecklistText(it.text, c.nameOrigLang, c.itemTranslations, lang, idx)}
                  </span>
                  {it.checked && it.checkedBy && (
                    <span style={{ color: '#6B6250', fontSize: 11 }}> — ✓ {it.checkedBy} on {new Date(it.checkedAt).toLocaleDateString(undefined, { timeZone: APP_TZ })}</span>
                  )}
                </p>
              ))}
            </div>
          ))}
        </div>
      )}

      {notes.length > 0 && (
        <div>
          <span className="font-display text-xs uppercase tracking-wider block mb-2" style={{ color: '#6B6250' }}>{t('notesUpdates')}</span>
          {notes.slice().reverse().map((n) => (
            <div key={n.id} style={{ marginBottom: 10 }}>
              <p className="text-xs" style={{ color: '#6B6250' }}>
                {n.author} · {new Date(n.ts).toLocaleString(undefined, { timeZone: APP_TZ })}{n.edited ? ' (edited)' : ''}
              </p>
              <p className="text-sm whitespace-pre-wrap">{n.text}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ProductionShiftEditCard({ shift, unitTypes, units, onCancel, onSave, onDelete, isAdmin }) {
  const [block, setBlock] = useState(shift.block || '');
  const [startHours, setStartHours] = useState(shift.startHours || '');
  const [endHours, setEndHours] = useState(shift.endHours || '');
  const [spruce, setSpruce] = useState(shift.spruce || '');
  const [aspen, setAspen] = useState(shift.aspen || '');
  const [trees, setTrees] = useState(shift.trees || '');
  const [loadCount, setLoadCount] = useState(shift.loadCount || '');
  const [topPileCount, setTopPileCount] = useState(shift.topPileCount || '');
  const [fuelLog, setFuelLog] = useState(shift.fuelLog || {});
  const [notes, setNotes] = useState(shift.notes || '');
  // Wrong machine? Swap this stretch's unit, or add another unit worked later in the shift.
  // An added unit becomes its own linked stretch, the same as a quick machine switch, so every report counts it.
  const [machine, setMachine] = useState(shift.machine || '');
  const [adds, setAdds] = useState([]);
  const PROD_UNIT_TYPES = ['buncher', 'processor', 'skidder', 'loader', 'crawler', 'grader', 'excavator', 'winch', 'fuel'];
  const unitChoices = (extra) => {
    const list = (units || []).filter((u) => u && PROD_UNIT_TYPES.includes((unitTypes || {})[slugForUnit(u)]));
    if (extra && !list.includes(extra)) list.unshift(extra);
    return list;
  };
  const setAdd = (i, patch) => setAdds((prev) => prev.map((a, k) => (k === i ? { ...a, ...patch } : a)));
  // Extra/billable tasks — this edit card is admin's only way to see or
  // fix these once a shift is closed out, since the operator's own
  // ExtraTasksEditor only ever shows up on their CURRENTLY open shift.
  // Without this, an extra task logged by mistake (or one that needs a
  // correction) was invisible here and impossible to remove.
  const [extraTasks, setExtraTasks] = useState(shift.extraTasks || []);
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [newTaskHours, setNewTaskHours] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saveError, setSaveError] = useState('');
  // Downtime: same entries the live "Report downtime" button and the add-a-missed-day form make.
  // New ones get a repair job for the mechanics when the shift is saved.
  const hmOf = (iso) => { if (!iso) return ''; const x = new Date(iso); return String(x.getHours()).padStart(2, '0') + ':' + String(x.getMinutes()).padStart(2, '0'); };
  const [downtimes, setDowntimes] = useState((shift.downtimeLog || []).map((d) => ({ id: d.id || uid(), orig: d, from: hmOf(d.start), to: d.end ? hmOf(d.end) : '', reason: d.reason || '', fixed: d.fixed, whatFixed: d.whatFixed || '', fixedBy: d.fixedBy || [] })));
  const setDown = (i, patch) => setDowntimes((prev) => prev.map((d, k) => (k === i ? { ...d, ...patch } : d)));
  const activeType = machineType(machine, unitTypes);
  // Clock in/out — same time-only-input approach as the mechanic
  // timesheet edit card (see TimesheetEntryCard): each keeps its own
  // original calendar day locked in place behind the scenes, so fixing
  // just the time doesn't accidentally shift the date, and a shift that
  // genuinely crosses midnight still works.
  const getLocalDatePart = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };
  const toLocalTime = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };
  const combineDateTime = (datePart, time) => {
    if (!time || !datePart) return null;
    return new Date(`${datePart}T${time}`).toISOString();
  };
  // Date and time are edited separately — most fixes are just a wrong
  // clock time, so keeping the date locked in place behind the scenes
  // used to be safer. But that meant a shift with a genuinely wrong DATE
  // (e.g. a clock-out that silently landed a day or two later — see the
  // "looks wrong" flag on TimesheetEntryCard/ProductionShiftCard) could
  // never actually be corrected here. Both are now editable.
  const [clockInDate, setClockInDate] = useState(getLocalDatePart(shift.start));
  const [clockOutDate, setClockOutDate] = useState(getLocalDatePart(shift.end) || getLocalDatePart(shift.start));
  const [clockInTime, setClockInTime] = useState(toLocalTime(shift.start));
  const [clockOutTime, setClockOutTime] = useState(toLocalTime(shift.end));
  const [breakFrom, setBreakFrom] = useState(toLocalTime(shift.lunchStart));
  const [breakTo, setBreakTo] = useState(toLocalTime(shift.lunchEnd));

  // Wrapped defensively — this exact spot has crashed before for reasons
  // that weren't reproducible through code review alone. Whatever the real
  // cause turns out to be, this guarantees it can only ever show as a
  // small error message here, never take down the whole screen again.
  let fuelUnitOptions = [];
  let fuelUnitOptionsError = null;
  try {
    fuelUnitOptions = (units || []).filter((u) => u && MACHINE_TYPE_LABELS[unitTypes[slugForUnit(u)]] && unitTypes[slugForUnit(u)] !== 'fuel');
  } catch (e) {
    fuelUnitOptionsError = (e && e.message) ? e.message : String(e);
  }

  const handleSave = () => {
            if (!isAdmin) {
              const todayIso = (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })();
              const oldest = (() => { const d = new Date(); d.setDate(d.getDate() - 7); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })();
              if (clockInDate > todayIso) { setSaveError("That start date hasn't happened yet."); return; }
              if (clockInDate < oldest) { setSaveError('That date is more than 7 days ago. Ask admin to change it.'); return; }
            }
            const startIso = combineDateTime(clockInDate, clockInTime);
            const r = resolveShiftEnd(startIso, combineDateTime(clockOutDate, clockOutTime));
            if (r.error) { setSaveError(r.error); return; }
            const downtimeLog = [];
            for (let i = 0; i < downtimes.length; i++) {
              const d = downtimes[i];
              const o = d.orig || {};
              if (!o.end && o.start && !d.to) { downtimeLog.push({ ...o, id: d.id, reason: d.reason.trim() || o.reason || '' }); continue; }
              if (!d.from || !d.to) { setSaveError('Downtime ' + (i + 1) + ': put in when it started and when it ended.'); return; }
              if (!d.reason.trim()) { setSaveError('Downtime ' + (i + 1) + ': say what was wrong (the details).'); return; }
              const fixErr = validateDowntimeFix(d, i);
              if (fixErr) { setSaveError(fixErr); return; }
              const same = o.start && o.end && d.from === hmOf(o.start) && d.to === hmOf(o.end);
              let st = same ? o.start : combineDateTime(clockInDate, d.from);
              let en = same ? o.end : combineDateTime(clockInDate, d.to);
              if (new Date(en) <= new Date(st)) en = new Date(new Date(en).getTime() + 24 * 3600 * 1000).toISOString();
              const rec = { id: d.id, reason: d.reason.trim(), start: st, end: en, ...fixFieldsOf(d) };
              if (o.orderId) rec.orderId = o.orderId;
              downtimeLog.push(rec);
            }
            // Break: keep the saved time if it wasn't touched; a time earlier than the clock-in is after midnight.
            const breakPatch = {};
            if (breakFrom !== toLocalTime(shift.lunchStart) || breakTo !== toLocalTime(shift.lunchEnd)) {
              if (!breakFrom && !breakTo) { breakPatch.lunchStart = ''; breakPatch.lunchEnd = ''; }
              else {
                if (!breakFrom || (!breakTo && r.out)) { setSaveError('Break: put in when it started and when it ended, or clear both.'); return; }
                let from = combineDateTime(clockInDate, breakFrom);
                if (new Date(from) < new Date(startIso)) from = new Date(new Date(from).getTime() + 24 * 3600 * 1000).toISOString();
                let to = breakTo ? combineDateTime(clockInDate, breakTo) : '';
                while (to && new Date(to) <= new Date(from)) to = new Date(new Date(to).getTime() + 24 * 3600 * 1000).toISOString();
                if (r.out && new Date(to) > new Date(r.out)) { setSaveError('Break has to be between clock in and clock out.'); return; }
                breakPatch.lunchStart = from; breakPatch.lunchEnd = to;
              }
            }
            // Other machines worked later in the same shift: each becomes its own linked stretch.
            let endFinal = r.out;
            let addPatch = {};
            let newStretches = [];
            if (adds.length) {
              if (!r.out) { setSaveError('Put in the clock out time first, then add the other machine.'); return; }
              const parsed = [];
              for (let i = 0; i < adds.length; i++) {
                const a = adds[i];
                if (!a.machine) { setSaveError('Other machine ' + (i + 1) + ': pick the unit.'); return; }
                if (!a.from) { setSaveError('Other machine ' + (i + 1) + ': put in the time you started on it.'); return; }
                let f = combineDateTime(clockInDate, a.from);
                if (new Date(f) < new Date(startIso)) f = new Date(new Date(f).getTime() + 24 * 3600 * 1000).toISOString();
                let t = a.to ? combineDateTime(clockInDate, a.to) : '';
                if (t) { while (new Date(t) <= new Date(f)) t = new Date(new Date(t).getTime() + 24 * 3600 * 1000).toISOString(); }
                parsed.push({ a, f, t });
              }
              parsed.sort((x, y) => new Date(x.f) - new Date(y.f));
              for (let i = 0; i < parsed.length; i++) {
                if (new Date(parsed[i].f) <= new Date(startIso) || new Date(parsed[i].f) >= new Date(r.out)) { setSaveError('The time on the other machine has to be between clock in and clock out.'); return; }
                if (i > 0 && new Date(parsed[i].f) <= new Date(parsed[i - 1].f)) { setSaveError('Two of the other machines start at the same time.'); return; }
              }
              const brkEnd = breakPatch.lunchEnd !== undefined ? breakPatch.lunchEnd : (shift.lunchEnd || '');
              if (brkEnd && new Date(brkEnd) > new Date(parsed[0].f)) { setSaveError('The break has to end before you switch to the other machine. Fix the break time or the switch time.'); return; }
              endFinal = parsed[0].f;
              const groupId = shift.groupId || shift.id;
              addPatch = { groupId, switchedTo: parsed[0].a.machine };
              newStretches = parsed.map((x, i) => {
                const nextF = i + 1 < parsed.length ? parsed[i + 1].f : null;
                const en = x.t || nextF || r.out;
                const rec = { ...shift, id: uid(), machine: x.a.machine, block: x.a.block || '', start: x.f, end: en,
                  startHours: x.a.startHours || '', endHours: x.a.endHours || '', spruce: x.a.spruce || '', aspen: x.a.aspen || '', trees: x.a.trees || '',
                  loadCount: x.a.loadCount || '', topPileCount: x.a.topPileCount || '', fuelLog: {}, extraTasks: [], notes: '', downtimeLog: [],
                  lunchStart: '', lunchEnd: '', groupId, switchedFrom: i === 0 ? (machine || shift.machine || '') : parsed[i - 1].a.machine,
                  switchedTo: i + 1 < parsed.length ? parsed[i + 1].a.machine : '' };
                ['bankedIn', 'bankedOut', 'switchedFromBlock', 'switchedToBlock', 'startHoursAuto', 'endHoursAuto'].forEach((k) => { delete rec[k]; });
                return rec;
              });
            }
            setSaveError('');
            onSave({ ...breakPatch, ...addPatch, machine, start: startIso, end: endFinal, downtimeLog, block, startHours, endHours, spruce, aspen, trees, loadCount, topPileCount, fuelLog, notes, extraTasks, ...(newStretches.length ? { _addStretches: newStretches } : {}) });
          };
  return (
    <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `2px solid ${COLORS.accent}` }}>
      <div className="flex items-center justify-between mb-3 no-print">
        <p className="font-display font-semibold">{fmtDate(shift.start)} — {shift.machine}{shiftTicket(shift) ? ` · ${shiftTicket(shift)}` : ''}</p>
        {isAdmin && (
          <button
            onClick={() => window.print()}
            className="font-display text-xs uppercase tracking-wider font-semibold px-3 py-1.5 rounded-lg transition-all hover:scale-105"
            style={{ color: COLORS.accent, background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}
          >
            🖨️ Print
          </button>
        )}
      </div>
      {isAdmin && (
        <PrintPortal>
          <PrintableProductionShift shift={shift} unitTypes={unitTypes} />
        </PrintPortal>
      )}
      {/* For admins, who also get a date picker on each row, this stacks
          Clock in above Clock out full-width instead of squeezing both
          into a 2-column grid — a date input needs real room to show
          "Sep 26, 2026" without truncating, and halving it again to fit
          next to the time input made it unreadably cramped. Non-admins
          (no date field, just a time) keep the original side-by-side
          layout since there's nothing to squeeze there. */}
      <label className="block mb-3">
        <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Machine (wrong one? change it here)</span>
        <select value={machine} onChange={(e) => setMachine(e.target.value)} className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}>
          {unitChoices(machine).map((u) => (<option key={u} value={u}>{u}</option>))}
        </select>
        {machine !== (shift.machine || '') && <span className="text-xs block mt-1" style={{ color: '#C1521A' }}>Changing from {shift.machine}. Hours and production below stay on this shift, so check the counts match {machine}.</span>}
      </label>
      <div className="space-y-3 mb-3">
        <label className="block">
          <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Clock in</span>
          <div className="grid grid-cols-2 gap-2">
                          <input type="date" value={clockInDate} onChange={(e) => setClockInDate(e.target.value)} className="rounded-lg px-2 py-2 text-sm font-mono focus:outline-none focus:ring-2" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
            <input type="time" value={clockInTime} onChange={(e) => setClockInTime(e.target.value)} className='rounded-lg px-2 py-2 text-sm font-mono focus:outline-none focus:ring-2' style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
          </div>
        </label>
        <label className="block">
          <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Clock out</span>
          <div className="grid grid-cols-2 gap-2">
                          <input type="date" value={clockOutDate} onChange={(e) => setClockOutDate(e.target.value)} className="rounded-lg px-2 py-2 text-sm font-mono focus:outline-none focus:ring-2" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
            <input type="time" value={clockOutTime} onChange={(e) => setClockOutTime(e.target.value)} className='rounded-lg px-2 py-2 text-sm font-mono focus:outline-none focus:ring-2' style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
          </div>
        </label>
        <div>
          <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Break (leave empty if none)</span>
          <div className="grid grid-cols-2 gap-2">
            <input type="time" aria-label="Break start" value={breakFrom} onChange={(e) => setBreakFrom(e.target.value)} className="rounded-lg px-2 py-2 text-sm font-mono focus:outline-none focus:ring-2" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
            <input type="time" aria-label="Break end" value={breakTo} onChange={(e) => setBreakTo(e.target.value)} className="rounded-lg px-2 py-2 text-sm font-mono focus:outline-none focus:ring-2" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
          </div>
        </div>
      </div>
      {activeType !== 'fuel' && activeType !== 'winch' && (
        <label className="block mb-3">
          <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Block</span>
          <TextInput value={block} onChange={(e) => setBlock(e.target.value)} />
        </label>
      )}
      {activeType !== 'crawler' && activeType !== 'grader' && activeType !== 'winch' && activeType !== 'fuel' && (
        <div className="grid grid-cols-2 gap-3 mb-3">
          <label className="block">
            <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Machine hours start</span>
            <TextInput type="number" value={startHours} onChange={(e) => setStartHours(e.target.value)} />
          </label>
          <label className="block">
            <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Machine hours stop</span>
            <TextInput type="number" value={endHours} onChange={(e) => setEndHours(e.target.value)} />
          </label>
        </div>
      )}
      {activeType === 'buncher' && (
        <label className="block mb-3">
          <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Tree count</span>
          <TextInput type="number" value={trees} onChange={(e) => setTrees(e.target.value)} />
        </label>
      )}
      {(activeType === 'skidder' || activeType === 'processor') && (
        <div className="grid grid-cols-2 gap-3 mb-3">
          <label className="block">
            <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Spruce</span>
            <TextInput type="number" value={spruce} onChange={(e) => setSpruce(e.target.value)} />
          </label>
          <label className="block">
            <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Aspen</span>
            <TextInput type="number" value={aspen} onChange={(e) => setAspen(e.target.value)} />
          </label>
        </div>
      )}
      {activeType === 'loader' && (
        <div className="grid grid-cols-2 gap-3 mb-3">
          <label className="block">
            <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Loads</span>
            <TextInput type="number" value={loadCount} onChange={(e) => setLoadCount(e.target.value)} />
          </label>
          <label className="block">
            <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Top piles</span>
            <TextInput type="number" value={topPileCount} onChange={(e) => setTopPileCount(e.target.value)} />
          </label>
        </div>
      )}
      {activeType === 'fuel' && (
        <div className="mb-3">
          <p className="text-xs block mb-2" style={{ color: COLORS.inkDim }}>Fuel delivered this shift — for your own tracking only, doesn't affect pay or the time report.</p>
          {fuelUnitOptionsError && (
            <p className="text-xs mb-2" style={{ color: '#E07A5F' }}>DEBUG — couldn't build the unit list: {fuelUnitOptionsError}</p>
          )}
          <div className="space-y-2">
            {fuelUnitOptions.map((u) => (
              <div key={u} className="flex items-center justify-between gap-2">
                <span className="text-sm" style={{ color: COLORS.ink }}>{u}</span>
                <div className="flex items-center gap-2">
                  <input
                    type="number" inputMode="decimal" placeholder="0"
                    value={(fuelLog[u] || [''])[0] || ''}
                    onChange={(e) => setFuelLog({ ...fuelLog, [u]: [e.target.value] })}
                    className="w-20 rounded-lg px-2 py-1.5 text-sm text-right font-mono focus:outline-none focus:ring-2"
                    style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                  />
                  <span className="text-xs" style={{ color: COLORS.inkDim }}>L</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="mb-3 rounded-lg p-3" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>
        <p className="text-xs font-display uppercase tracking-wide mb-1" style={{ color: COLORS.accent }}>Worked another machine?</p>
        <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>Add it here with the time you started on it. Those hours come off {machine || 'this machine'}, so your total hours stay the same.</p>
        {adds.map((a, i) => {
          const aType = machineType(a.machine, unitTypes);
          const num = (key, label) => (
            <label className="block" key={key}>
              <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>{label}</span>
              <TextInput type="number" value={a[key]} onChange={(e) => setAdd(i, { [key]: e.target.value })} />
            </label>
          );
          return (
            <div key={a.id} className="rounded-lg p-3 mb-3" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
              <label className="block mb-2">
                <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Machine</span>
                <select value={a.machine} onChange={(e) => setAdd(i, { machine: e.target.value })} className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}>
                  <option value="">Pick a unit…</option>
                  {unitChoices('').filter((u) => u !== machine).map((u) => (<option key={u} value={u}>{u}</option>))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2 mb-2">
                <label className="block">
                  <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Started on it at</span>
                  <input type="time" value={a.from} onChange={(e) => setAdd(i, { from: e.target.value })} className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
                </label>
                <label className="block">
                  <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Off it at (blank = clock out)</span>
                  <input type="time" value={a.to} onChange={(e) => setAdd(i, { to: e.target.value })} className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
                </label>
              </div>
              {a.machine && aType !== 'fuel' && aType !== 'winch' && (
                <label className="block mb-2">
                  <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Block</span>
                  <TextInput value={a.block} onChange={(e) => setAdd(i, { block: e.target.value })} />
                </label>
              )}
              {a.machine && aType !== 'crawler' && aType !== 'grader' && aType !== 'winch' && aType !== 'fuel' && (
                <div className="grid grid-cols-2 gap-2 mb-2">{num('startHours', 'Machine hours start')}{num('endHours', 'Machine hours stop')}</div>
              )}
              {aType === 'buncher' && <div className="mb-2">{num('trees', 'Tree count')}</div>}
              {(aType === 'skidder' || aType === 'processor') && <div className="grid grid-cols-2 gap-2 mb-2">{num('spruce', 'Spruce')}{num('aspen', 'Aspen')}</div>}
              {aType === 'loader' && <div className="grid grid-cols-2 gap-2 mb-2">{num('loadCount', 'Loads')}{num('topPileCount', 'Top piles')}</div>}
              <button type="button" onClick={() => setAdds((prev) => prev.filter((_, k) => k !== i))} className="text-xs underline" style={{ color: '#E07A5F' }}>Remove this machine</button>
            </div>
          );
        })}
        <button type="button" onClick={() => setAdds((prev) => [...prev, { id: uid(), machine: '', from: '', to: '', block: shift.block || '', startHours: '', endHours: '', trees: '', spruce: '', aspen: '', loadCount: '', topPileCount: '' }])} className="text-sm underline" style={{ color: COLORS.accent }}>
          + {adds.length ? 'Add another machine' : 'Add a machine'}
        </button>
      </div>
      <label className="block mb-3">
        <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Notes</span>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="w-full rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
      </label>
      <div className="mb-3 rounded-lg p-3" style={{ background: COLORS.surfaceRaised, border: '1px solid #C1521A' }}>
        <p className="text-xs font-display uppercase tracking-wide mb-1" style={{ color: '#C1521A' }}>⚠ Downtime &amp; deficiencies</p>
        <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>Was the machine down or broken at any point? Put it here — not in extra tasks. New ones are also sent to the mechanics as a repair job for {shift.machine || 'the machine'}.</p>
        {downtimes.map((d, i) => (
          <div key={d.id} className="rounded-lg p-3 mb-3" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
            {d.orig && !d.orig.end && !d.to && <p className="text-xs mb-2" style={{ color: '#C1521A' }}>Still down — not marked as running yet.</p>}
            <div className="grid grid-cols-2 gap-2 mb-2">
              <label className="block">
                <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Went down at</span>
                <input type="time" value={d.from} onChange={(e) => setDown(i, { from: e.target.value })} className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
              </label>
              <label className="block">
                <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Back running at</span>
                <input type="time" value={d.to} onChange={(e) => setDown(i, { to: e.target.value })} className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
              </label>
            </div>
            <textarea value={d.reason} onChange={(e) => setDown(i, { reason: e.target.value })} placeholder="What was wrong? (hose blew, wouldn't start, waiting on parts...)" rows={2} className="w-full rounded-lg px-3 py-2 text-sm mb-2 focus:outline-none focus:ring-2" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
            {d.to && <DowntimeFixFields d={d} onChange={(patch) => setDown(i, patch)} />}
            <button type="button" onClick={() => setDowntimes((prev) => prev.filter((_, k) => k !== i))} className="text-xs underline" style={{ color: '#E07A5F' }}>Remove this downtime</button>
          </div>
        ))}
        <button type="button" onClick={() => setDowntimes((prev) => [...prev, { id: uid(), orig: null, from: '', to: '', reason: '', fixed: undefined, whatFixed: '', fixedBy: [] }])} className="text-sm underline" style={{ color: COLORS.accent }}>
          + {downtimes.length ? 'Add another downtime' : 'Add downtime'}
        </button>
        <DowntimeTotalLine list={downtimes} />
        {saveError && <p className="text-sm mt-3" style={{ color: '#E07A5F' }}>{saveError}</p>}
        <div className="mt-3"><Btn onClick={handleSave}>Save and close</Btn></div>
      </div>
      <div className="mb-3">
        <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Extra tasks (billable)</span>
        <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Downtime doesn't go here — use the downtime box above.</p>
        {extraTasks.length > 0 && (
          <div className="space-y-2 mb-2">
            {extraTasks.map((t) => (
              <ExtraTaskRow key={t.id} task={t} bg={COLORS.surfaceRaised}
                onSave={(next) => setExtraTasks(extraTasks.map((x) => (x.id === next.id ? next : x)))}
                onRemove={() => setExtraTasks(extraTasks.filter((x) => x.id !== t.id))} />
            ))}
          </div>
        )}
        <div className="rounded-lg p-3" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>
          <ExtraWhat value={newTaskDesc} onChange={setNewTaskDesc} />
          <div className="flex gap-2">
            <TextInput type="number" inputMode="decimal" value={newTaskHours} onChange={(e) => setNewTaskHours(e.target.value)} placeholder="Hours" className="flex-1" />
            <Btn
              onClick={() => {
                if (!extraComplete(newTaskDesc) || !newTaskHours) return;
                setExtraTasks([...extraTasks, { id: uid(), desc: newTaskDesc.trim(), hours: parseFloat(newTaskHours) }]);
                setNewTaskDesc('');
                setNewTaskHours('');
              }}
              disabled={!extraComplete(newTaskDesc) || !newTaskHours}
            >
              Add
            </Btn>
          </div>
        </div>
      </div>
      {confirmDelete ? (
        <div className="rounded-lg p-3 mb-3" style={{ background: COLORS.surfaceRaised }}>
          <p className="text-sm mb-2" style={{ color: COLORS.inkDim }}>Delete this whole shift? This can't be undone.</p>
          <div className="flex gap-2">
            <Btn variant="danger" onClick={onDelete}>Yes, delete it</Btn>
            <Btn variant="ghost" onClick={() => setConfirmDelete(false)}>Cancel</Btn>
          </div>
        </div>
      ) : (
        <div className="flex gap-2 flex-wrap">
          {saveError && <p className="text-sm w-full" style={{ color: '#E07A5F' }}>{saveError}</p>}
          <Btn onClick={handleSave}>Save changes</Btn>
          <Btn variant="ghost" onClick={onCancel}>Cancel</Btn>
          <button onClick={() => setConfirmDelete(true)} className="text-xs underline ml-auto" style={{ color: '#E07A5F' }}>Delete shift</button>
        </div>
      )}
    </div>

  );
}

// Separate from the mechanic report emails above — this is specifically
// where the biweekly extra-tasks billing summary should go once that
// Cloud Function gets built. Ported from the standalone Timesheets app.
// Admin: pick a date range and send the extra-task billing email right now (same file as the 1st/16th job).
function BillingSendNow({ billingEmail }) {
  const today = localDateStr(new Date());
  const ym = today.slice(0, 8);
  const [start, setStart] = useState(Number(today.slice(8)) > 15 ? ym + '01' : prodAddDays(ym + '01', -15).slice(0, 8) + '16');
  const [end, setEnd] = useState(Number(today.slice(8)) > 15 ? ym + '15' : prodAddDays(ym + '01', -1));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const send = async () => {
    if (!billingEmail) { setMsg('Save a billing email above first.'); return; }
    if (start > end) { setMsg('The start date is after the end date.'); return; }
    if (!confirm(`Email the extra-task billing for ${start} to ${end} to ${billingEmail} now?`)) return;
    setBusy(true); setMsg('');
    try {
      const res = await fetch(CLOUD_FUNCTION_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: APP_SECRET, mode: 'sendBilling', startStr: start, endStr: end }) });
      const data = await res.json().catch(() => ({}));
      setMsg(res.ok ? `Sent to ${data.to || billingEmail} ✓` : (data.error || 'Could not send. Try again.'));
    } catch (e) { setMsg('No signal — try again when you have service.'); }
    setBusy(false);
  };
  const inputStyle = { background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` };
  return (
    <div className="mt-4 pt-4" style={{ borderTop: `1px solid ${COLORS.line}` }}>
      <p className="text-sm font-semibold mb-2">Send now</p>
      <div className="flex gap-2 mb-2">
        <div className="flex-1"><label className="block text-xs mb-1" style={{ color: COLORS.inkDim }}>From</label><input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="w-full rounded-lg px-3 py-2 text-sm" style={inputStyle} /></div>
        <div className="flex-1"><label className="block text-xs mb-1" style={{ color: COLORS.inkDim }}>To</label><input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="w-full rounded-lg px-3 py-2 text-sm" style={inputStyle} /></div>
      </div>
      <Btn onClick={send} disabled={busy}>{busy ? 'Sending…' : '📧 Send billing email now'}</Btn>
      {msg && <p className="text-xs mt-2" style={{ color: COLORS.accent }}>{msg}</p>}
    </div>
  );
}
function BillingEmailEditor({ value, onSave }) {
  const [draft, setDraft] = useState(value || '');
  const [saved, setSaved] = useState(false);
  return (
    <div className="flex gap-2">
      <TextInput type="email" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="billing@example.com" className="flex-1" />
      <Btn onClick={() => { onSave(draft); setSaved(true); setTimeout(() => setSaved(false), 2000); }}>{saved ? 'Saved ✓' : 'Save'}</Btn>
    </div>
  );
}

// Lets admin set/correct a unit's "hours at last oil change" baseline
// from Unit Numbers — the number the auto-work-order check compares the
// live Samsara hours against. currentHours is just shown for reference
// (read-only, straight from Samsara) so admin isn't setting the baseline
// blind.
function OilBaselineEditor({ currentBaseline, currentHours, onSave }) {
  const [draft, setDraft] = useState(currentBaseline != null ? String(currentBaseline) : '');
  const [saved, setSaved] = useState(false);
  return (
    <div>
      {currentHours != null && (
        <p className="text-xs mb-1" style={{ color: COLORS.inkDim }}>Current Samsara hours: <span className="font-mono">{currentHours}</span></p>
      )}
      <div className="flex gap-2">
        <input
          type="number"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="hours at last oil change"
          className="flex-1 rounded-lg px-3 py-2 text-sm"
          style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
        />
        <Btn onClick={() => { if (draft !== '') { onSave(draft); setSaved(true); setTimeout(() => setSaved(false), 2000); } }}>{saved ? 'Saved ✓' : 'Save'}</Btn>
      </div>
    </div>
  );
}


// Oil change editor for equipment with no Samsara hours (genset, light tower): date, optional hours
// (record only), and an optional "remind me again in N days" switch that is off unless turned on.
function ManualOilEditor({ currentDate, currentHours, reminder, onSave }) {
  const [date, setDate] = useState(currentDate || '');
  const [hours, setHours] = useState(currentHours != null ? String(currentHours) : '');
  const [remindOn, setRemindOn] = useState(!!(reminder && reminder.on));
  const [days, setDays] = useState(String((reminder && reminder.days) || DEFAULT_OIL_REMINDER_DAYS));
  const [saved, setSaved] = useState(false);
  const save = (d) => {
    if (!d) return;
    onSave({ date: d, hours, remindOn, days });
    setDate(d);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };
  const inputStyle = { background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` };
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="flex-1 rounded-lg px-3 py-2 text-sm" style={inputStyle} />
        <input type="number" inputMode="decimal" value={hours} onChange={(e) => setHours(e.target.value)} placeholder="Hours (optional)" className="w-36 rounded-lg px-3 py-2 text-sm" style={inputStyle} />
      </div>
      <label className="flex items-center gap-2 text-sm cursor-pointer">
        <input type="checkbox" checked={remindOn} onChange={(e) => setRemindOn(e.target.checked)} />
        <span>Remind me again in</span>
        <input
          type="number" inputMode="numeric" min="1" value={days} disabled={!remindOn}
          onChange={(e) => setDays(e.target.value)}
          className="w-16 rounded-lg px-2 py-1 text-sm text-center" style={{ ...inputStyle, opacity: remindOn ? 1 : 0.5 }}
        />
        <span>days</span>
      </label>
      <div className="flex gap-2">
        <Btn onClick={() => save(date)}>{saved ? 'Saved ✓' : 'Save'}</Btn>
        <Btn variant="ghost" onClick={() => { if (window.confirm('Record that the oil was changed today?')) save(localDateStr()); }}>Oil changed today</Btn>
      </div>
    </div>
  );
}

// --- PNG metadata embedding — lets a map's georeferencing data travel
// inside the image file itself (a standard tEXt chunk, invisible to any
// image viewer), instead of needing a separate JSON file alongside it.
// Verified against a real PNG round-trip before relying on it here.
const PNG_CRC_TABLE = (() => {
  const table = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c;
  }
  return table;
})();
function png_crc32(bytes) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) crc = PNG_CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}
function embedJsonInPng(arrayBuffer, jsonString) {
  const bytes = new Uint8Array(arrayBuffer);
  const ihdrEnd = 8 + 4 + 4 + 13 + 4; // signature + IHDR's own length+type+data+crc — IHDR is always first
  const textData = new TextEncoder().encode('georef\0' + jsonString);
  const typeBytes = new TextEncoder().encode('tEXt');
  const chunkBody = new Uint8Array(typeBytes.length + textData.length);
  chunkBody.set(typeBytes, 0);
  chunkBody.set(textData, typeBytes.length);
  const crc = png_crc32(chunkBody);
  const newChunk = new Uint8Array(4 + 4 + textData.length + 4);
  new DataView(newChunk.buffer).setUint32(0, textData.length, false);
  newChunk.set(typeBytes, 4);
  newChunk.set(textData, 8);
  new DataView(newChunk.buffer).setUint32(8 + textData.length, crc, false);
  const result = new Uint8Array(bytes.length + newChunk.length);
  result.set(bytes.slice(0, ihdrEnd), 0);
  result.set(newChunk, ihdrEnd);
  result.set(bytes.slice(ihdrEnd), ihdrEnd + newChunk.length);
  return result;
}

