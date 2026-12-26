function NewTemplateForm({ onSubmit, onCancel, initialName, initialItemsText, isEdit, t }) {
  const tr = t || ((k) => translations.en[k] || k);
  const [name, setName] = useState(initialName || '');
  const [itemsText, setItemsText] = useState(initialItemsText || '');
  return (
    <div className="rounded-lg p-6 mb-6" style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}` }}>
      <h3 className="font-display text-lg font-bold mb-4">{isEdit ? tr('editChecklist') : tr('createNewChecklist')}</h3>
      <TextField label={tr('whatsThisFor')} value={name} onChange={setName} placeholder={tr('checklistNamePlaceholder')} helper={tr('giveClearName')} />
      <label className="block mb-4">
        <span className="font-display text-sm font-semibold block mb-2" style={{ color: COLORS.ink }}>{tr('stepsToComplete')}</span>
        <span className="text-xs block mb-2" style={{ color: COLORS.inkDim }}>{tr('typeOnePerLine')}</span>
        <textarea
          value={itemsText}
          onChange={(e) => setItemsText(e.target.value)}
          rows={10}
          placeholder={'Change engine oil\nReplace air filter\nCheck coolant level\nInspect for leaks\nTest engine'}
          className="w-full rounded-lg px-4 py-3 text-base font-body focus:outline-none focus:ring-2 resize-none"
          style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
        />
      </label>
      <div className="flex gap-2">
        <Btn onClick={() => name.trim() && itemsText.trim() && onSubmit(name, itemsText)}>{isEdit ? tr('saveChanges') : tr('saveChecklist')}</Btn>
        <Btn variant="ghost" onClick={onCancel}>{tr('cancel')}</Btn>
      </div>
    </div>
  );
}

function WeekReviewTable({ entries, productionEntries, printMode }) {
  // Mechanic timesheet entries and production shifts have different
  // shapes (clockIn/clockOut vs. start/end, jobs vs. machine+block), so
  // both get normalized into one common row shape here before sorting —
  // otherwise this table only ever showed mechanics, never production
  // employees' actual day-by-day shifts (just their weekly total showed
  // up elsewhere).
  // Same person can legitimately show up twice on the same calendar day —
  // e.g. a mechanic timesheet entry AND a separate production shift, if
  // someone split their day between roles, or two distinct production
  // shifts (a double shift). That's not a duplicate, but two rows with the
  // same date sitting right next to each other look like one at a glance,
  // so each row is tagged with where it came from to make that obvious.
  const mechanicRows = (entries || []).map((e) => ({
    id: e.id,
    person: e.mechanic,
    date: e.date,
    clockIn: cookDayInfo(e) ? null : e.clockIn,
    clockOut: cookDayInfo(e) ? null : e.clockOut,
    breakLabel: !e.skippedLunch && e.lunchStart && e.lunchEnd ? `${fmtTime(e.lunchStart)}–${fmtTime(e.lunchEnd)}` : '—',
    workedThruBreak: e.skippedLunch ? 'Yes' : 'No',
    paidHours: entryHours(e),
    signed: !!e.signature,
    detail: cookDayInfo(e) ? '🍳 ' + cookDayInfo(e).label + (e.notes ? ' — ' + e.notes : '') : '🔧 ' + ((e.jobs || []).map((j) => `${j.unit}: ${j.hours}h${j.desc ? ' - ' + j.desc : ''}`).join(' | ') || 'Mechanic'),
  }));
  const productionRows = (productionEntries || []).map((s) => ({
    id: s.id,
    person: s.employee,
    date: localDateFromIso(s.start || s.end),
    clockIn: s.start,
    clockOut: s.end,
    breakLabel: '—',
    workedThruBreak: '—',
    paidHours: s.end ? shiftTotalHours(s) : 0,
    signed: !!s.signature,
    detail: '🌲 ' + (s.machine + (s.block ? ` — Block ${s.block}` : '')) + (() => {
      const downtimeHours = (s.downtimeLog || []).reduce((sum, d) => sum + (d.start && d.end ? (new Date(d.end) - new Date(d.start)) / 1000 / 60 / 60 : 0), 0);
      if (downtimeHours > 0) return ` (⚠ ${fmtHours(downtimeHours)} down)`;
      if ((s.downtimeLog || []).some((d) => !d.end)) return ' (⚠ currently down)';
      return '';
    })(),
  }));
  const sorted = [...mechanicRows, ...productionRows].sort((a, b) => (a.person || '').localeCompare(b.person || '') || (a.date || '').localeCompare(b.date || ''));
  const groups = [];
  sorted.forEach((e) => {
    const last = groups[groups.length - 1];
    if (last && last.person === e.person) {
      last.entries.push(e);
    } else {
      groups.push({ person: e.person, entries: [e] });
    }
  });

  // On screen this uses the app's dark palette (COLORS.*) same as always.
  // In printMode it swaps to plain dark-on-white — the dark theme's near-
  // white text on a dark background would print as barely-visible pale
  // gray on paper (or waste ink filling the whole background), so paper
  // output gets its own light palette instead of reusing COLORS.
  const pal = printMode
    ? { bg: '#fff', line: '#ccc', ink: '#1B1F19', inkDim: '#555', accent: '#1B1F19', done: '#1B1F19', surface: '#f2f2f2' }
    : { bg: COLORS.surfaceRaised, line: COLORS.line, ink: COLORS.ink, inkDim: COLORS.inkDim, accent: COLORS.accent, done: COLORS.done, surface: COLORS.surface };

  const th = { padding: '8px 12px', textAlign: 'left', fontWeight: 600, whiteSpace: 'nowrap', borderBottom: `2px solid ${pal.line}` };
  const td = { padding: '8px 12px', whiteSpace: 'nowrap', borderBottom: `1px solid ${pal.line}` };

  return (
    <div className="mt-4 rounded-lg overflow-x-auto" style={{ background: pal.bg, border: `1px solid ${pal.line}` }}>
      <table className="text-xs font-mono w-full" style={{ borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ color: pal.inkDim }}>
            <th style={th}>Date</th>
            <th style={th}>In</th>
            <th style={th}>Out</th>
            <th style={th}>Break</th>
            <th style={th}>Worked thru break</th>
            <th style={th}>Paid hrs</th>
            <th style={th}>Signed</th>
            <th style={th}>Jobs / Machine</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((g) => (
            <React.Fragment key={g.person}>
              <tr>
                <td colSpan={8} style={{ padding: '8px 12px', fontWeight: 700, color: pal.accent, background: pal.surface, borderBottom: `1px solid ${pal.line}` }}>
                  {g.person}
                </td>
              </tr>
              {g.entries.map((e) => (
                <tr key={e.id} style={{ color: pal.ink }}>
                  <td style={td}>{fmtDate(e.date)}</td>
                  <td style={td}>{fmtTime(e.clockIn)}</td>
                  <td style={td}>{e.clockOut ? fmtTime(e.clockOut) : '—'}</td>
                  <td style={td}>{e.breakLabel}</td>
                  <td style={td}>{e.workedThruBreak}</td>
                  <td style={{ ...td, color: pal.accent, fontWeight: 700 }}>{fmtHoursDecimal(e.paidHours)}</td>
                  <td style={{ ...td, color: e.signed ? pal.done : pal.line }}>{e.signed ? '✓' : '—'}</td>
                  <td style={td}>{e.detail}</td>
                </tr>
              ))}
            </React.Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TimesheetJobsEditor({ entry, onAdd, onRemove }) {
  const [unit, setUnit] = useState('');
  const [hours, setHours] = useState('');
  const [desc, setDesc] = useState('');

  return (
    <div className="rounded-lg p-5" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      {(entry.jobs || []).length > 0 && (
        <div className="space-y-2 mb-4">
          {entry.jobs.map((j) => (
            <div key={j.id} className="flex items-center justify-between rounded-lg px-4 py-2.5" style={{ background: COLORS.surfaceRaised }}>
              <div className="min-w-0 mr-3">
                <span className="font-mono text-sm">{j.unit} — {j.hours}h</span>
                {j.desc && <p className="text-sm whitespace-pre-wrap" style={{ color: COLORS.inkDim }}>{j.desc}</p>}
              </div>
              <button onClick={() => onRemove(entry.id, j.id)} className="text-sm" style={{ color: '#E07A5F' }}>✕</button>
            </div>
          ))}
        </div>
      )}
      <input
        value={unit}
        onChange={(e) => setUnit(e.target.value)}
        placeholder="Unit # or job (e.g. Labour, Shop cleanup)"
        className="w-full rounded-lg px-4 py-2.5 text-base mb-2 focus:outline-none focus:ring-2"
        style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
      />
      <textarea
        value={desc}
        onChange={(e) => setDesc(e.target.value)}
        placeholder="What did you do on it?"
        rows={2}
        className="w-full rounded-lg px-4 py-2.5 text-base mb-2 focus:outline-none focus:ring-2"
        style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
      />
      <div className="flex gap-2">
        <input
          value={hours}
          onChange={(e) => setHours(e.target.value)}
          placeholder="Hrs"
          type="number"
          step="0.25"
          className="w-20 rounded-lg px-3 py-2.5 text-base font-mono focus:outline-none focus:ring-2"
          style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
        />
        <Btn
          onClick={() => {
            if (unit.trim() && parseFloat(hours) > 0) {
              onAdd(entry.id, unit, hours, desc);
              setUnit('');
              setHours('');
              setDesc('');
            }
          }}
        >
          Add
        </Btn>
      </div>
    </div>
  );
}

// Paper-friendly rendering of a single day's timesheet entry — clock
// in/out, break, jobs breakdown, paid hours, and signature.
function PrintableTimesheetEntry({ entry }) {
  const hours = entryHours(entry);
  return (
    <div style={{ background: '#fff', color: '#1B1F19', padding: 16 }}>
      <div className="flex items-start justify-between mb-3">
        <div>
          <p style={{ fontWeight: 700, fontSize: 16 }}>{entry.mechanic}</p>
          <p style={{ fontSize: 12, color: '#555' }}>{fmtDate(entry.date)}{entryTicket(entry) ? ` · Ticket ${entryTicket(entry)}` : ''}</p>
        </div>
        {entry.clockOut && (
          <div style={{ fontSize: 12, textAlign: 'right', color: '#555' }}>
            <p>{fmtTime(entry.clockIn)} – {fmtTime(entry.clockOut)}</p>
            <p style={{ fontWeight: 700, color: '#1B1F19' }}>{fmtHours(hours)}</p>
          </div>
        )}
      </div>

      <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse', marginBottom: 12 }}>
        <tbody>
          <tr>
            <td style={{ padding: '3px 6px', color: '#555' }}>Break</td>
            <td style={{ padding: '3px 6px' }}>
              {entry.skippedLunch ? 'Worked through break' : (entry.lunchStart && entry.lunchEnd ? `${fmtTime(entry.lunchStart)} – ${fmtTime(entry.lunchEnd)}` : '—')}
            </td>
          </tr>
        </tbody>
      </table>

      {(entry.jobs || []).length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <p style={{ fontSize: 11, fontWeight: 600, color: '#555', marginBottom: 4 }}>Jobs</p>
          {entry.jobs.map((j, i) => (
            <p key={i} style={{ fontSize: 12 }}>{j.unit}: {j.hours}h{j.desc ? ' - ' + j.desc : ''}</p>
          ))}
        </div>
      )}

      <div style={{ marginTop: 16 }}>
        {entry.signature ? (
          <div>
            <p style={{ fontSize: 11, color: '#555', marginBottom: 4 }}>Signature:</p>
            <img src={entry.signature} alt="Signature" style={{ height: 50, background: '#fff' }} />
          </div>
        ) : (
          <p style={{ fontSize: 11, color: '#555' }}>Not yet signed.</p>
        )}
      </div>
    </div>
  );
}

// Read-only display for one production shift, styled and behaving the
// same way TimesheetEntryCard does — same header/date format, same
// In/Out + Total-for-the-day line, same Print/Edit buttons, the same
// Show-raw-data toggle and Signed (view) expandable signature. The only
// things layered on top are what's actually specific to a production
// machine: which unit/block, fuel delivered, and any downtime logged.
// One timesheet per person per day: all of a day's stretches (block changes, machine changes,
// a second clock-in) sit together in one card with the day's total.
function ProductionDayBlockInner({ shifts, unitTypes, units, isAdmin, editingShiftId, setEditingShiftId, updateProductionShift, deleteProductionShift }) {
  const ordered = [...shifts].sort((a, b) => new Date(a.start || 0) - new Date(b.start || 0));
  const renderStretch = (sh, embedded) => (
    editingShiftId === sh.id ? (
      <ProductionShiftEditCard
        key={sh.id}
        shift={sh}
        unitTypes={unitTypes}
        units={units}
        onCancel={() => setEditingShiftId(null)}
        onSave={(patch) => updateProductionShift(sh.id, patch)}
        onDelete={() => deleteProductionShift(sh.id)}
        isAdmin={isAdmin}
      />
    ) : (
      <ProductionShiftCard
        key={sh.id}
        shift={sh}
        unitTypes={unitTypes}
        isAdmin={isAdmin}
        embedded={embedded}
        onEdit={() => setEditingShiftId(sh.id)}
        onConfirmHours={(val) => updateProductionShift(sh.id, { hoursConfirmedGood: val })}
      />
    )
  );
  if (ordered.length === 1) return renderStretch(ordered[0], false);
  const total = ordered.reduce((sum, x) => sum + (x.start && x.end ? shiftTotalHours(x) : 0), 0);
  const last = ordered[ordered.length - 1];
  const allEnded = ordered.every((x) => x.end);
  return (
    <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <div className="flex items-center justify-between mb-1">
        <span className="font-display font-semibold">{fmtDate(ordered[0].start || ordered[0].end)}</span>
        {isAdmin && <button onClick={() => window.print()} className="text-xs underline" style={{ color: COLORS.inkDim }}>🖨️ Print</button>}
      </div>
      <div className="flex flex-wrap gap-4 text-xs font-mono mb-1" style={{ color: COLORS.inkDim }}>
        <span>In {fmtTime(ordered[0].start)}</span>
        <span>Out {allEnded ? fmtTime(last.end) : '—'}</span>
      </div>
      <p className="text-xs font-mono mb-3" style={{ color: COLORS.accent }}>
        Total for the day: <span className="font-bold">{fmtHours(total)}</span> · {ordered.length} parts
      </p>
      <div className="space-y-2">
        {ordered.map((sh) => renderStretch(sh, true))}
      </div>
    </div>
  );
}
function ProductionDayBlock(props) {
  const first = props.shifts[0] || {};
  return (
    <div>
      <ProductionDayBlockInner {...props} />
      <DayReceipts name={first.employee} date={localDateFromIso(first.start || first.end)} />
    </div>
  );
}
function ProductionShiftCard({ shift, unitTypes, isAdmin, onEdit, onConfirmHours, embedded }) {
  const [showSignature, setShowSignature] = useState(false);
  const [showRawData, setShowRawData] = useState(false);
  const hours = shift.start && shift.end ? shiftTotalHours(shift) : null;
  // Falls back to the start date so a still-open shift (no end yet) gets a
  // real date header instead of a blank one.
  const dateLabel = fmtDate(shift.start || shift.end);
  const fuelLiters = shift.fuelLog ? Object.values(shift.fuelLog).flat().reduce((sum, v) => sum + (parseFloat(v) || 0), 0) : 0;

  return (
    <div className={embedded ? 'rounded-lg p-3' : 'rounded-lg p-4'} style={embedded ? { background: COLORS.surfaceRaised } : { background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <div className="flex items-center justify-between mb-2">
        <span className="font-display font-semibold">{embedded ? `${shift.machine || ''}${shift.block ? ' · Block ' + shift.block : ''}` : dateLabel}</span>
        <div className="flex items-center gap-3">
          {isAdmin && !embedded && (
            <button onClick={() => window.print()} className="text-xs underline" style={{ color: COLORS.inkDim }}>🖨️ Print</button>
          )}
          <button onClick={onEdit} className="text-xs underline" style={{ color: COLORS.accent }}>Edit</button>
        </div>
      </div>
      {shiftTicket(shift) && <p className="text-xs font-mono mb-2" style={{ color: COLORS.inkDim }}>Ticket {shiftTicket(shift)}</p>}
      <div className="flex flex-wrap gap-4 text-xs font-mono mb-1" style={{ color: COLORS.inkDim }}>
        <span>In {fmtTime(shift.start)}</span>
        <span>Out {shift.end ? fmtTime(shift.end) : '—'}</span>
        {shift.lunchStart && <span>Break {fmtTime(shift.lunchStart)}–{shift.lunchEnd ? fmtTime(shift.lunchEnd) : (shift.end ? 'never ended (not taken off)' : 'now')}</span>}
      </div>
      {!shift.end && (
        <p className="text-xs font-mono mb-2" style={{ color: COLORS.accent }}>🟢 Still clocked in</p>
      )}
      {!embedded && shift.groupId && (shift.switchedFrom || shift.switchedTo) && (
        <p className="text-xs font-mono mb-2" style={{ color: COLORS.accent }}>🔄 {shift.machine}: part of a day on more than one machine{shift.switchedFrom ? ` · from ${shift.switchedFrom}` : ''}{shift.switchedTo ? ` · then ${shift.switchedTo}` : ''}</p>
      )}
      {!embedded && blockSwitchText(shift) && (
        <p className="text-xs font-mono mb-2" style={{ color: COLORS.accent }}>{shift.machine}: part of a day on more than one block{blockSwitchText(shift)}</p>
      )}
      {hours != null && hours < 0 && <p className="text-xs font-mono mb-2" style={{ color: '#E07A5F' }}>⚠️ Clock-out is before clock-in — open Edit and fix the dates.</p>}
      {hours != null && (
        <p className="text-xs font-mono mb-2 flex flex-wrap items-center gap-2" style={{ color: hours > 24 && !shift.hoursConfirmedGood ? '#E07A5F' : hours > 16 && !shift.hoursConfirmedGood ? COLORS.progress : COLORS.accent }}>
          <span>
            {embedded ? 'This part' : 'Total for the day'}: <span className="font-bold">{fmtHours(hours)}</span>
            {shift.hoursConfirmedGood
              ? (hours > 16 && ' — confirmed correct')
              : (
                <>
                  {hours > 24 && ' ⚠️ looks wrong — likely a corrupted date on one of the saved times'}
                  {hours > 16 && hours <= 24 && ' — long shift'}
                </>
              )}
          </span>
          {isAdmin && hours > 16 && !shift.hoursConfirmedGood && onConfirmHours && (
            <button
              onClick={() => onConfirmHours(true)}
              className="text-xs underline font-sans normal-case"
              style={{ color: COLORS.accent }}
            >
              ✓ Mark correct
            </button>
          )}
          {isAdmin && shift.hoursConfirmedGood && onConfirmHours && (
            <button
              onClick={() => onConfirmHours(false)}
              className="text-xs underline font-sans normal-case"
              style={{ color: COLORS.inkDim }}
            >
              Undo
            </button>
          )}
        </p>
      )}
      {!embedded && (
        <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>
          {shift.machine}{shift.block ? ` · Block ${shift.block}` : ''}
        </p>
      )}
      {machineType(shift.machine, unitTypes) === 'fuel' && shift.fuelLog && Object.keys(shift.fuelLog).length > 0 && (
        <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>
          ⛽ {fuelLiters} L across {Object.keys(shift.fuelLog).length} unit{Object.keys(shift.fuelLog).length > 1 ? 's' : ''}
        </p>
      )}
      {shift.extraTasks && shift.extraTasks.length > 0 && (
        <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>
          💵 Extra (billable): {shift.extraTasks.map((t) => `${t.desc} — ${t.hours}h`).join(', ')}
        </p>
      )}
      {shift.downtimeLog && shift.downtimeLog.length > 0 && (() => {
        const downtimeHours = shift.downtimeLog.reduce((sum, d) => sum + (d.start && d.end ? (new Date(d.end) - new Date(d.start)) / 1000 / 60 / 60 : 0), 0);
        return (
          <p className="text-xs mb-2" style={{ color: '#E07A5F' }}>
            ⚠ {shift.downtimeLog.length} downtime report{shift.downtimeLog.length > 1 ? 's' : ''}
            {downtimeHours > 0 && ` — ${fmtHours(downtimeHours)} down`}
            {shift.downtimeLog.some((d) => !d.end) && ' — currently down'}
          </p>
        );
      })()}
      {isAdmin && (
        <div className="mb-2">
          <button onClick={() => setShowRawData((s) => !s)} className="text-xs underline" style={{ color: COLORS.line }}>
            {showRawData ? 'Hide raw data' : '🔍 Show raw data'}
          </button>
          {showRawData && (
            <div className="mt-2 rounded-lg p-3 font-mono text-xs" style={{ background: COLORS.surfaceRaised, color: COLORS.inkDim }}>
              <p className="mb-2">employee: {shift.employee}</p>
              <p className="mb-2">machine: {shift.machine}</p>
              {shift.block && <p className="mb-2">block: {shift.block}</p>}
              <p className="mb-2">start: {shift.start}</p>
              <p className="mb-2">end: {shift.end || '—'}</p>
            </div>
          )}
        </div>
      )}
      {shift.signature && (
        <div className="mt-2">
          <button
            onClick={() => setShowSignature((s) => !s)}
            className="text-xs underline"
            style={{ color: COLORS.done }}
          >
            ✓ Signed {showSignature ? '(hide)' : '(view)'}
          </button>
          {showSignature && (
            <div className="mt-2 rounded-lg p-2 inline-block" style={{ background: '#fff' }}>
              <img src={shift.signature} alt="Signature" style={{ height: 60, display: 'block' }} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
function TimesheetEntryCard(props) {
  const Card = cookDayInfo(props.entry) ? CookDayCard : TimesheetEntryCardInner;
  return (
    <div>
      <Card {...props} />
      <DayReceipts name={props.entry.mechanic} date={props.entry.date} />
    </div>
  );
}

// A cook's day-rate entry: half / 3/4 / full day plus a note on the work done.
function CookDayCard({ entry, locked, canEdit, isEditing, onEdit, onCancelEdit, onSave, onDelete, isAdmin }) {
  const [dayType, setDayType] = useState(entry.dayType);
  const [notes, setNotes] = useState(entry.notes || '');
  const [date, setDate] = useState(entry.date);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const info = cookDayInfo(entry);
  if (isEditing) {
    return (
      <div className="rounded-lg p-5" style={{ background: COLORS.surface, border: `2px solid ${COLORS.accent}` }}>
        <p className="font-display font-semibold mb-3">{fmtDate(entry.date)} · 🍳 Cook day{entryTicket(entry) ? ` · ${entryTicket(entry)}` : ''}</p>
        {isAdmin && (
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full rounded-lg px-3 py-2 text-sm font-mono mb-3" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
        )}
        <div className="grid grid-cols-3 gap-2 mb-3">
          {COOK_DAY_TYPES.map((d) => (
            <button key={d.key} type="button" onClick={() => setDayType(d.key)} className="rounded-lg py-3 text-sm font-semibold" style={{ background: dayType === d.key ? COLORS.accent : COLORS.surfaceRaised, color: dayType === d.key ? '#1B1F19' : COLORS.ink, border: `1px solid ${COLORS.line}` }}>{d.label}</button>
          ))}
        </div>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="What work did you do?" className="w-full rounded-lg px-3 py-2 text-sm mb-3 focus:outline-none focus:ring-2" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
        {confirmDelete ? (
          <div className="rounded-lg p-3" style={{ background: COLORS.surfaceRaised }}>
            <p className="text-sm mb-2" style={{ color: COLORS.inkDim }}>Delete this day? This can't be undone.</p>
            <div className="flex gap-2">
              <Btn variant="danger" onClick={onDelete}>Yes, delete it</Btn>
              <Btn variant="ghost" onClick={() => setConfirmDelete(false)}>Cancel</Btn>
            </div>
          </div>
        ) : (
          <div className="flex gap-2">
            <Btn onClick={() => onSave({ date: date || entry.date, dayType, notes: notes.trim(), clockIn: cookNoonIso(date || entry.date), clockOut: cookNoonIso(date || entry.date) })}>Save changes</Btn>
            <Btn variant="ghost" onClick={onCancelEdit}>Cancel</Btn>
            <button onClick={() => setConfirmDelete(true)} className="text-xs underline ml-auto" style={{ color: '#E07A5F' }}>Delete day</button>
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <div className="flex items-center justify-between mb-2">
        <span className="font-display font-semibold">{entryTicket(entry) ? `${entryTicket(entry)} · ` : ''}{fmtDate(entry.date)}</span>
        {!canEdit ? (
          <span className="text-xs" style={{ color: COLORS.line }}>Ask admin to fix a mistake</span>
        ) : locked ? (
          <span className="text-xs font-semibold" style={{ color: COLORS.done }}>🔒 Locked</span>
        ) : (
          <button onClick={onEdit} className="text-xs underline" style={{ color: COLORS.accent }}>Edit</button>
        )}
      </div>
      <p className="text-sm font-semibold" style={{ color: COLORS.accent }}>🍳 {info.label}</p>
      {entry.notes ? <p className="text-sm mt-1" style={{ color: COLORS.inkDim }}>{entry.notes}</p> : <p className="text-xs mt-1" style={{ color: COLORS.inkDim }}>No notes</p>}
    </div>
  );
}

function TimesheetEntryCardInner({ entry, locked, canEdit, isEditing, onEdit, onCancelEdit, onSave, onDelete, onAddJob, onRemoveJob, isAdmin, onConfirmHours }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [showSignature, setShowSignature] = useState(false);
  const [showRawData, setShowRawData] = useState(false);
  const [fixDraft, setFixDraft] = useState({});
  // Clock in/out — like breaks, these are time-only inputs now. Each keeps
  // its OWN original calendar day locked in place behind the scenes (so a
  // shift that genuinely crosses midnight still works correctly), removing
  // the same "picked the wrong date by accident" risk that caused a real
  // mis-entry with break times earlier.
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
  // Date is now editable too (not just time) — a shift whose date itself
  // got corrupted (e.g. a clock-out that silently landed a day or two
  // later — see the "looks wrong" flag below) couldn't be fixed here
  // otherwise. Saving also corrects entry.date to match, since that's
  // the field everything else (grouping, filtering, sorting) keys off.
  const [clockInDate, setClockInDate] = useState(getLocalDatePart(entry.clockIn) || entry.date);
  const [clockOutDate, setClockOutDate] = useState(getLocalDatePart(entry.clockOut) || getLocalDatePart(entry.clockIn) || entry.date);
  const [clockInTime, setClockInTime] = useState(toLocalTime(entry.clockIn));
  const [clockOutTime, setClockOutTime] = useState(toLocalTime(entry.clockOut));
  const [lunchStartTime, setLunchStartTime] = useState(toLocalTime(entry.lunchStart));
  const [lunchEndTime, setLunchEndTime] = useState(toLocalTime(entry.lunchEnd));

  if (isEditing) {
    return (
      <div className="rounded-lg p-5" style={{ background: COLORS.surface, border: `2px solid ${COLORS.accent}` }}>
        <p className="font-display font-semibold mb-4">{fmtDate(entry.date)}{entryTicket(entry) ? ` · ${entryTicket(entry)}` : ''}</p>
        {/* Stacked full-width for admins (who also get a date picker on
            each row) instead of squeezed into a 2-column grid — a date
            input needs real room to show "Sep 26, 2026" without
            truncating, and halving it again to fit next to the time input
            made it unreadably cramped. Non-admins (no date field, just a
            time) keep the compact side-by-side layout. */}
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
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Break start</span>
              <input type="time" value={lunchStartTime} onChange={(e) => setLunchStartTime(e.target.value)} className="w-full rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
            </label>
            <label className="block">
              <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Break end</span>
              <input type="time" value={lunchEndTime} onChange={(e) => setLunchEndTime(e.target.value)} className="w-full rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
            </label>
          </div>
        </div>
        <TimesheetJobsEditor entry={entry} onAdd={onAddJob} onRemove={onRemoveJob} />
        {confirmDelete ? (
          <div className="mt-4 rounded-lg p-3" style={{ background: COLORS.surfaceRaised }}>
            <p className="text-sm mb-3" style={{ color: COLORS.inkDim }}>Delete this whole shift? This can't be undone.</p>
            <div className="flex gap-2">
              <Btn variant="danger" onClick={onDelete}>Yes, delete it</Btn>
              <Btn variant="ghost" onClick={() => setConfirmDelete(false)}>Cancel</Btn>
            </div>
          </div>
        ) : (
          <div className="flex gap-2 mt-4">
            {saveError && <p className="text-sm w-full" style={{ color: '#E07A5F' }}>{saveError}</p>}
            <Btn
              onClick={() => {
                if (!isAdmin) {
                  const todayIso = (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })();
                  const oldest = (() => { const d = new Date(); d.setDate(d.getDate() - 7); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })();
                  if (clockInDate > todayIso) { setSaveError("That start date hasn't happened yet."); return; }
                  if (clockInDate < oldest) { setSaveError('That date is more than 7 days ago. Ask admin to change it.'); return; }
                }
                const inIso = combineDateTime(clockInDate, clockInTime);
                const r = resolveShiftEnd(inIso, combineDateTime(clockOutDate, clockOutTime));
                if (r.error) { setSaveError(r.error); return; }
                setSaveError('');
                onSave({
                  date: clockInDate,
                  clockIn: inIso,
                  clockOut: r.out,
                  lunchStart: combineDateTime(clockInDate, lunchStartTime),
                  lunchEnd: combineDateTime(clockInDate, lunchEndTime),
                });
              }}
            >
              Save changes
            </Btn>
            <Btn variant="ghost" onClick={onCancelEdit}>Cancel</Btn>
            <button onClick={() => setConfirmDelete(true)} className="text-xs underline ml-auto" style={{ color: '#E07A5F' }}>
              Delete shift
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <div className="flex items-center justify-between mb-2">
        <span className="font-display font-semibold">{fmtDate(entry.date)}{entryTicket(entry) ? ` · ${entryTicket(entry)}` : ''}</span>
        <div className="flex items-center gap-3">
          {isAdmin && (
            <button onClick={() => window.print()} className="text-xs underline" style={{ color: COLORS.inkDim }}>🖨️ Print</button>
          )}
          {!canEdit ? (
            <span className="text-xs" style={{ color: COLORS.line }}>Ask admin to fix a mistake</span>
          ) : locked ? (
            <span className="text-xs font-semibold" style={{ color: COLORS.done }}>🔒 Locked</span>
          ) : (
            <button onClick={onEdit} className="text-xs underline" style={{ color: COLORS.accent }}>Edit</button>
          )}
        </div>
      </div>
      {isAdmin && (
        <PrintPortal>
          <PrintableTimesheetEntry entry={entry} />
        </PrintPortal>
      )}
      <div className="flex flex-wrap gap-4 text-xs font-mono mb-1" style={{ color: COLORS.inkDim }}>
        <span>In {fmtTime(entry.clockIn)}</span>
        <span>Out {entry.clockOut ? fmtTime(entry.clockOut) : '—'}</span>
        {!entry.skippedLunch && entry.lunchStart && entry.lunchEnd && <span>Break {fmtTime(entry.lunchStart)}–{fmtTime(entry.lunchEnd)}</span>}
        {entry.skippedLunch && <span>No break taken</span>}
      </div>
      {entry.clockOut && entryHours(entry) < 0 && <p className="text-xs font-mono mb-2" style={{ color: '#E07A5F' }}>⚠️ Clock-out is before clock-in — open Edit and fix the dates.</p>}
      {entry.clockOut && (
        <p className="text-xs font-mono mb-2 flex flex-wrap items-center gap-2" style={{ color: entryHours(entry) > 24 && !entry.hoursConfirmedGood ? '#E07A5F' : entryHours(entry) > 16 && !entry.hoursConfirmedGood ? COLORS.progress : COLORS.accent }}>
          <span>
            Total for the day: <span className="font-bold">{fmtHours(entryHours(entry))}</span>
            {entry.hoursConfirmedGood
              ? (entryHours(entry) > 16 && ' — confirmed correct')
              : (
                <>
                  {entryHours(entry) > 24 && ' ⚠️ looks wrong — likely a corrupted date on one of the saved times'}
                  {entryHours(entry) > 16 && entryHours(entry) <= 24 && ' — long shift'}
                </>
              )}
          </span>
          {isAdmin && entryHours(entry) > 16 && !entry.hoursConfirmedGood && onConfirmHours && (
            <button
              onClick={() => onConfirmHours(true)}
              className="text-xs underline font-sans normal-case"
              style={{ color: COLORS.accent }}
            >
              ✓ Mark correct
            </button>
          )}
          {isAdmin && entry.hoursConfirmedGood && onConfirmHours && (
            <button
              onClick={() => onConfirmHours(false)}
              className="text-xs underline font-sans normal-case"
              style={{ color: COLORS.inkDim }}
            >
              Undo
            </button>
          )}
        </p>
      )}
      {isAdmin && typeof entry.logBookMismatchHours === 'number' && entry.logBookMismatchHours > 0 && (
        <p className="text-xs mb-2 rounded-lg px-2 py-1" style={{ background: COLORS.progress, color: '#1B1F19', display: 'inline-block' }}>
          ⚠ Log book shows {entry.logBookMismatchHours}h more on-duty than what's paid this day — worth checking
        </p>
      )}
      {isAdmin && (
        <div className="mb-2">
          <button onClick={() => setShowRawData((s) => !s)} className="text-xs underline" style={{ color: COLORS.line }}>
            {showRawData ? 'Hide raw data' : '🔍 Show raw data'}
          </button>
          {showRawData && (
            <div className="mt-2 rounded-lg p-3 font-mono text-xs" style={{ background: COLORS.surfaceRaised, color: COLORS.inkDim }}>
              <p className="mb-2">mechanic: {entry.mechanic}</p>
              <p className="mb-2">date: {entry.date}</p>
              {['clockIn', 'clockOut', 'lunchStart', 'lunchEnd'].map((field) => {
                const iso = entry[field];
                if (!iso) return <p key={field} className="mb-2">{field}: —</p>;
                const storedDate = getLocalDatePart(iso);
                const time = toLocalTime(iso);
                const mismatched = storedDate !== entry.date;
                const draftDate = fixDraft[field] !== undefined ? fixDraft[field] : storedDate;
                return (
                  <div key={field} className="mb-3">
                    <p style={{ color: mismatched ? '#E07A5F' : COLORS.inkDim }}>
                      {field}: {iso}{mismatched ? ' ⚠️ date differs from shift date' : ''}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <input
                        type="date"
                        value={draftDate}
                        onChange={(e) => setFixDraft((d) => ({ ...d, [field]: e.target.value }))}
                        className="rounded px-2 py-1 text-xs"
                        style={{ background: COLORS.surface, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                      />
                      <button
                        onClick={() => onSave({ [field]: combineDateTime(draftDate, time) })}
                        disabled={draftDate === storedDate}
                        className="text-xs underline"
                        style={{ color: draftDate === storedDate ? COLORS.line : COLORS.accent }}
                      >
                        Fix date (keeps {time} as the time)
                      </button>
                    </div>
                  </div>
                );
              })}
              <p>skippedLunch: {String(!!entry.skippedLunch)}</p>
            </div>
          )}
        </div>
      )}
      {(entry.jobs || []).length > 0 && (
        <p className="text-xs" style={{ color: COLORS.line }}>
          {entry.jobs.map((j) => `${j.unit} (${j.hours}h)${j.desc ? ' ' + j.desc : ''}`).join(' • ')}
        </p>
      )}
      {entry.signature && (
        <div className="mt-2">
          <button
            onClick={() => setShowSignature((s) => !s)}
            className="text-xs underline"
            style={{ color: COLORS.done }}
          >
            ✓ Signed {showSignature ? '(hide)' : '(view)'}
          </button>
          {showSignature && (
            <div className="mt-2 rounded-lg p-2 inline-block" style={{ background: '#fff' }}>
              <img src={entry.signature} alt="Signature" style={{ height: 60, display: 'block' }} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

