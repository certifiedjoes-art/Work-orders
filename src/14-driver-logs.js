function LogVehicleInfo({ unit, plate, homeTerminal, trailers, onSavePlate, onSaveHome }) {
  const [editing, setEditing] = useState(null); // 'plate' | 'home' | null
  const [draft, setDraft] = useState('');
  const row = (label, value, key, onSave, placeholder) => (
    <div className="flex items-center justify-between gap-2 text-sm py-1">
      <span className="text-xs shrink-0" style={{ color: COLORS.inkDim, width: 112 }}>{label}</span>
      {editing === key ? (
        <div className="flex gap-2 flex-1 items-center">
          <TextInput value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={placeholder} className="flex-1" autoCapitalize={key === 'plate' ? 'characters' : 'words'} />
          <Btn onClick={async () => { await onSave(draft); setEditing(null); }}>Save</Btn>
          <Btn variant="ghost" onClick={() => setEditing(null)}>Cancel</Btn>
        </div>
      ) : (
        <React.Fragment>
          <span className="flex-1 font-semibold break-words">{value || <span style={{ color: '#E07A5F' }}>not set</span>}</span>
          <button type="button" onClick={() => { setDraft(value || ''); setEditing(key); }} className="text-xs underline shrink-0" style={{ color: COLORS.accent }}>{value ? 'Change' : 'Set'}</button>
        </React.Fragment>
      )}
    </div>
  );
  return (
    <div className="rounded-lg p-3 mb-4" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>
      <div className="flex items-center justify-between gap-2 text-sm py-1">
        <span className="text-xs shrink-0" style={{ color: COLORS.inkDim, width: 112 }}>Unit</span>
        <span className="flex-1 font-semibold">{unit || <span style={{ color: COLORS.inkDim }}>no unit selected</span>}</span>
      </div>
      {unit ? row('Licence plate', plate, 'plate', onSavePlate, 'e.g. ABC 1234') : null}
      {(trailers || []).length > 0 && (
        <div className="flex items-start justify-between gap-2 text-sm py-1">
          <span className="text-xs shrink-0" style={{ color: COLORS.inkDim, width: 112 }}>Trailer{trailers.length > 1 ? 's' : ''}</span>
          <span className="flex-1 font-semibold break-words">{trailers.map((t) => t.unitName + (t.plate ? ' — ' + t.plate : ' — plate not set')).join(', ')}</span>
        </div>
      )}
      {row('Home terminal location', homeTerminal, 'home', onSaveHome, DEFAULT_HOME_TERMINAL)}
    </div>
  );
}

function DriverLogSection({ liveOdometer, driver, unitName, plate, homeTerminal, trailers, onSavePlate, onSaveHome, openLog, allLogs, onStart, onAddStatus, onEnd, onUpdateStatusChange, hasValidInspection, inspectionHoursRemaining, onOpenPreTrip, onOpenTrailerPreTrip, onOpenInspectionMode, isAdmin, documents, onAddDocument, onDeleteDocument, onRenameDocument, uploadingDocument, renewalStatus }) {
  const [startingLog, setStartingLog] = useState(false);
  const [odometerStartDraft, setOdometerStartDraft] = useState('');
  const [pendingStatus, setPendingStatus] = useState(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [endingLog, setEndingLog] = useState(false);
  const [odometerEndDraft, setOdometerEndDraft] = useState('');
  const [endTimeDraft, setEndTimeDraft] = useState(''); // datetime-local; blank = right now
  const [signature, setSignature] = useState(null);
  // The end-of-day form sits at the bottom of a long screen (grid + every entry
  // above it), so a tap on Off Duty used to look like it did nothing. Bring the
  // form into view whenever it opens.
  const endFormRef = useRef(null);
  useEffect(() => {
    if (!endingLog) return;
    const t = setTimeout(() => { try { endFormRef.current && endFormRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {} }, 60);
    return () => clearTimeout(t);
  }, [endingLog]);

  const todayTotals = openLog ? computeDutyDurations(openLog.statusChanges, null) : null;

  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const relevantLogs = (allLogs || []).filter((l) => l.driver === driver && new Date(l.start).getTime() >= sevenDaysAgo);
  const cycleOnDutyHours = relevantLogs.reduce((sum, l) => {
    const t = computeDutyDurations(l.statusChanges, l.end);
    return sum + t.driving + t.onDuty;
  }, 0);

  const currentStatus = openLog && openLog.statusChanges && openLog.statusChanges.length > 0
    ? openLog.statusChanges[openLog.statusChanges.length - 1].status
    : null;

  const warnColor = (value, limit) => (value >= limit ? '#E07A5F' : value >= limit - 1 ? COLORS.progress : COLORS.ink);

  return (
    <div className="rounded-lg p-5 mb-8" style={{ background: COLORS.surface, border: `2px solid ${COLORS.accent}` }}>
      <div className="flex items-center justify-between mb-1 no-print">
        <p className="font-display text-sm font-bold uppercase tracking-wide" style={{ color: COLORS.accent }}>Driver Log Book</p>
        <div className="flex gap-2">
          {isAdmin && openLog && openLog.statusChanges && openLog.statusChanges.length > 0 && (
            <button
              onClick={() => window.print()}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg"
              style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
            >
              🖨️ Print
            </button>
          )}
          <button
            onClick={onOpenInspectionMode}
            className="text-xs font-semibold px-3 py-1.5 rounded-lg"
            style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
          >
            🚔 Inspection Mode
          </button>
        </div>
      </div>
      <p className="text-xs mb-4 no-print" style={{ color: COLORS.inkDim }}>Separate from your regular clock — this tracks hours of service.</p>
      <div className="no-print">
        <LogVehicleInfo unit={unitName} plate={plate} homeTerminal={homeTerminal} trailers={trailers} onSavePlate={(v) => onSavePlate(unitName, v)} onSaveHome={onSaveHome} />
        <DriverDocumentsPanel
          driver={driver}
          documents={documents}
          canEdit={true}
          onAdd={onAddDocument}
          onDelete={onDeleteDocument}
          onRename={onRenameDocument}
          uploading={uploadingDocument}
          renewalStatus={renewalStatus}
        />
      </div>
      {isAdmin && openLog && openLog.statusChanges && openLog.statusChanges.length > 0 && (
        <PrintPortal>
          <PrintableDriverLog log={openLog} driverName={driver} />
        </PrintPortal>
      )}

      {!openLog ? (
        !hasValidInspection ? (
          <div className="rounded-lg p-4 mb-3" style={{ background: '#E07A5F', color: '#1B1F19' }}>
            <p className="text-sm font-bold mb-2">A pre-trip inspection is required before you can start your log.</p>
            <p className="text-xs mb-3">You don't have one on record from the last 24 hours.</p>
            <Btn onClick={onOpenPreTrip}>Do pre-trip inspection</Btn>
          </div>
        ) : startingLog ? (
          <div>
            <label className="block mb-3">
              <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Odometer — start of day</span>
              {liveOdometer != null
                ? <p className="font-mono text-lg">{liveOdometer} <span className="text-xs" style={{ color: COLORS.inkDim }}>km · from Samsara</span></p>
                : <TextInput type="number" inputMode="numeric" value={odometerStartDraft} onChange={(e) => setOdometerStartDraft(e.target.value)} />}
            </label>
            <div className="flex gap-2">
              <Btn onClick={async () => { await onStart(liveOdometer != null ? String(liveOdometer) : odometerStartDraft); setStartingLog(false); setOdometerStartDraft(''); }}>Start log</Btn>
              <Btn variant="ghost" onClick={() => setStartingLog(false)}>Cancel</Btn>
            </div>
          </div>
        ) : (
          <div>
            {inspectionHoursRemaining !== null && inspectionHoursRemaining < 15 && (
              <div className="rounded-lg p-3 mb-3" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.progress}` }}>
                <p className="text-sm font-semibold" style={{ color: COLORS.progress }}>Heads up — your pre-trip expires in about {Math.max(0, Math.round(inspectionHoursRemaining))}h</p>
                <p className="text-xs mt-1" style={{ color: COLORS.inkDim }}>If today's shift might run long, doing a fresh inspection now means it won't run out partway through your day.</p>
                <button onClick={onOpenPreTrip} className="text-xs underline mt-2" style={{ color: COLORS.accent }}>Do a fresh pre-trip now</button>
              </div>
            )}
            <Btn onClick={() => setStartingLog(true)}>Start driver log</Btn>
            <button onClick={onOpenPreTrip} className="block w-full text-center text-xs underline mt-3" style={{ color: COLORS.inkDim }}>Redo pre-trip inspection</button>
            <Btn variant="ghost" onClick={onOpenTrailerPreTrip} className="w-full mt-3">🔗 Switched trailers? Trailer pre-trip</Btn>
          </div>
        )
      ) : (
        <div>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="rounded-lg p-3" style={{ background: COLORS.surfaceRaised }}>
              <p className="text-xs" style={{ color: COLORS.inkDim }}>Driving today</p>
              <p className="font-display text-lg font-bold" style={{ color: warnColor(todayTotals.driving, HOS_LIMITS.driving) }}>{fmtHours(todayTotals.driving)}</p>
              {todayTotals.driving >= HOS_LIMITS.driving && <p className="text-xs" style={{ color: '#E07A5F' }}>⚠ Over 13hr driving limit</p>}
            </div>
            <div className="rounded-lg p-3" style={{ background: COLORS.surfaceRaised }}>
              <p className="text-xs" style={{ color: COLORS.inkDim }}>On-duty today</p>
              <p className="font-display text-lg font-bold" style={{ color: warnColor(todayTotals.driving + todayTotals.onDuty, HOS_LIMITS.onDuty) }}>{fmtHours(todayTotals.driving + todayTotals.onDuty)}</p>
              {(todayTotals.driving + todayTotals.onDuty) >= HOS_LIMITS.onDuty && <p className="text-xs" style={{ color: '#E07A5F' }}>⚠ Over 15hr on-duty limit</p>}
            </div>
          </div>
          <div className="rounded-lg p-3 mb-4" style={{ background: COLORS.surfaceRaised }}>
            <p className="text-xs" style={{ color: COLORS.inkDim }}>On-duty, last 7 days</p>
            <p className="font-display text-lg font-bold" style={{ color: warnColor(cycleOnDutyHours, HOS_LIMITS.cycle7day) }}>{fmtHours(cycleOnDutyHours)} / 70h</p>
            {cycleOnDutyHours >= HOS_LIMITS.cycle7day && <p className="text-xs" style={{ color: '#E07A5F' }}>⚠ Over 70hr/7-day limit</p>}
          </div>

          {!endingLog && localDateStr(new Date(openLog.start)) !== localDateStr() && (
            <div className="rounded-lg p-3 mb-3" style={{ background: COLORS.surfaceRaised, border: `2px solid ${COLORS.accent}` }}>
              <p className="text-sm font-semibold mb-1">⚠ This log has been open since {fmtDate(openLog.start)}</p>
              <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Forgot to end it? Set the time you actually finished, sign, and it closes there — then you can start a fresh log.</p>
              <Btn onClick={() => setEndingLog(true)}>Fix it — set when I finished</Btn>
            </div>
          )}

          {currentStatus && (
            <p className="text-sm mb-3">Currently: <span className="font-semibold" style={{ color: COLORS.accent }}>{DUTY_STATUS_LABELS[currentStatus]}</span></p>
          )}

          {pendingStatus ? (
            <div className="mb-4">
              <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>What are you doing? (e.g. loading up, fueling, checking load)</p>
              <TextInput value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} placeholder="Note" className="w-full mb-2" />
              <div className="flex gap-2">
                <Btn onClick={async () => { await onAddStatus(pendingStatus, noteDraft); setPendingStatus(null); setNoteDraft(''); }}>Log it</Btn>
                <Btn variant="ghost" onClick={() => { setPendingStatus(null); setNoteDraft(''); }}>Cancel</Btn>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 mb-4">
              {Object.entries(DUTY_STATUS_LABELS).map(([status, label]) => (
                <button
                  key={status}
                  onClick={() => (status === 'onDuty' ? setPendingStatus(status) : status === 'off' ? setEndingLog(true) : onAddStatus(status, ''))}
                  disabled={currentStatus === status && status !== 'off'}
                  className="rounded-lg px-3 py-3 text-sm font-semibold text-center"
                  style={{ background: currentStatus === status && status !== 'off' ? COLORS.accent : COLORS.surfaceRaised, color: currentStatus === status && status !== 'off' ? COLORS.ink2 : COLORS.ink, border: `1px solid ${COLORS.line}`, opacity: currentStatus === status && status !== 'off' ? 0.6 : 1 }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {openLog.statusChanges && openLog.statusChanges.length > 0 && (
            <div className="mb-4">
              <DriverLogGrid log={openLog} onUpdateChangeTime={(changeId, newTime) => onUpdateStatusChange(openLog.id, changeId, { time: newTime })} />
            </div>
          )}

          {openLog.statusChanges && openLog.statusChanges.length > 0 && (
            <div className="mb-4 space-y-1">
              {openLog.statusChanges.slice().reverse().map((c) => (
                <div key={c.id} className="flex justify-between text-xs py-1 gap-2" style={{ borderBottom: `1px solid ${COLORS.line}` }}>
                  <span style={{ color: COLORS.inkDim }}>{fmtTime(c.time)} — {DUTY_STATUS_LABELS[c.status]}</span>
                  {c.note && <span style={{ color: COLORS.ink, textAlign: 'right' }}>{c.note}</span>}
                </div>
              ))}
            </div>
          )}

          {!endingLog && (
            <Btn variant="ghost" onClick={onOpenTrailerPreTrip} className="w-full mb-3">🔗 Switched trailers? Trailer pre-trip</Btn>
          )}

          {endingLog ? (
            <div ref={endFormRef} className="rounded-lg p-3" style={{ border: `2px solid ${COLORS.accent}`, scrollMarginTop: '12px' }}>
              <p className="font-display text-sm font-bold mb-2" style={{ color: COLORS.accent }}>End your driver log</p>
              <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>Going off duty ends your log. Confirm when you finished, enter your odometer and sign.</p>
              {openLog && localDateStr(new Date(openLog.start)) !== localDateStr() && (
                <p className="text-sm font-semibold mb-2" style={{ color: COLORS.accent }}>⚠ This log was started on {fmtDate(openLog.start)} and never closed.</p>
              )}
              <label className="block mb-3">
                <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>When did you actually finish? (leave blank for right now)</span>
                <input
                  type="datetime-local"
                  value={endTimeDraft}
                  min={(() => { const d = new Date(openLog.start); const pad = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; })()}
                  max={(() => { const d = new Date(); const pad = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; })()}
                  onChange={(e) => setEndTimeDraft(e.target.value)}
                  className="w-full rounded-lg px-3 py-2 text-sm font-mono"
                  style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                />
              </label>
              <label className="block mb-3">
                <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Odometer — end of day (required)</span>
                {liveOdometer != null
                  ? <p className="font-mono text-lg">{liveOdometer} <span className="text-xs" style={{ color: COLORS.inkDim }}>km · from Samsara</span></p>
                  : <TextInput type="number" inputMode="numeric" value={odometerEndDraft} onChange={(e) => setOdometerEndDraft(e.target.value)} />}
              </label>
              <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Sign to confirm this log is accurate:</p>
              <SignaturePad onChange={setSignature} savedSignature={localStorage.getItem('savedSignature_' + driver)} />
              <div className="flex gap-2 mt-3">
                <Btn
                  onClick={async () => {
                    if (signature) localStorage.setItem('savedSignature_' + driver, signature);
                    const endOdo = liveOdometer != null ? String(liveOdometer) : odometerEndDraft.trim();
                    const startOdo = parseFloat(openLog && openLog.odometerStart);
                    if (!endOdo) { alert('Enter your ending odometer.'); return; }
                    if (!isNaN(startOdo) && parseFloat(endOdo) < startOdo) { alert("Your ending odometer can't be lower than your starting odometer (" + startOdo + ')'); return; }
                    const ok = await onEnd(endOdo, signature, endTimeDraft ? new Date(endTimeDraft).toISOString() : null);
                    if (ok === false) return; // validation failed — stay open so they can fix the time
                    setEndingLog(false); setOdometerEndDraft(''); setEndTimeDraft(''); setSignature(null);
                  }}
                  disabled={!signature || (liveOdometer == null && !odometerEndDraft.trim())}
                >
                  End log
                </Btn>
                <Btn variant="ghost" onClick={() => setEndingLog(false)}>Cancel</Btn>
              </div>
            </div>
          ) : (
            <Btn variant="ghost" onClick={() => setEndingLog(true)} className="w-full">End driver log for the day</Btn>
          )}
        </div>
      )}
    </div>
  );
}

function ProductionShiftHistory({ shifts, editingId, onEdit, onCancelEdit, onSave, onDelete, unitTypes, units, isAdmin, isLocked }) {
  if (shifts.length === 0) return null;
  // One timesheet per day: a day's stretches (blocks / machines) are shown together.
  const days = [];
  const byDay = {};
  shifts.forEach((s) => {
    const k = localDateFromIso(s.start || s.end) + '|' + (s.employee || '');
    if (byDay[k]) { byDay[k].list.push(s); return; }
    byDay[k] = { key: k, list: [s] };
    days.push(byDay[k]);
  });
  const renderRow = (s, inGroup) => {
    const lockedForWorker = !isAdmin && !!isLocked && isLocked(s);
    return editingId === s.id && !lockedForWorker ? (
      <ProductionShiftEditCard key={s.id} shift={s} unitTypes={unitTypes} units={units} onCancel={onCancelEdit} onSave={(patch) => onSave(s.id, patch)} onDelete={() => onDelete(s.id)} isAdmin={isAdmin} />
    ) : (
      <button
        key={s.id}
        onClick={() => { if (!lockedForWorker) onEdit(s.id); }}
        className="w-full text-left rounded-lg p-3"
        style={inGroup ? { background: COLORS.surfaceRaised } : { background: COLORS.surface, border: `1px solid ${COLORS.line}` }}
      >
        <div className="flex justify-between text-sm">
          <span className="font-semibold">{inGroup ? s.machine : `${fmtDate(s.start)} — ${s.machine}`}</span>
          <span style={{ color: COLORS.inkDim }}>{fmtTime(s.start)}–{fmtTime(s.end)}</span>
        </div>
        <div className="flex justify-between items-center mt-1">
          <span className="text-xs" style={{ color: COLORS.inkDim }}>{[shiftTicket(s), s.block ? `Block ${s.block}` : ''].filter(Boolean).join(' · ')}</span>
          <span className="text-xs font-mono" style={{ color: COLORS.accent }}>{fmtHours(shiftTotalHours(s))}</span>
        </div>
        {machineType(s.machine, unitTypes) === 'fuel' && s.fuelLog && Object.keys(s.fuelLog).length > 0 && (
          <p className="text-xs mt-1" style={{ color: COLORS.inkDim }}>
            ⛽ {Object.values(s.fuelLog).flat().reduce((sum, v) => sum + (parseFloat(v) || 0), 0)} L across {Object.keys(s.fuelLog).length} unit{Object.keys(s.fuelLog).length > 1 ? 's' : ''}
          </p>
        )}
        <div className="flex justify-end">
          {lockedForWorker
            ? <span className="text-xs font-semibold" style={{ color: COLORS.done }}>🔒 Locked — ask admin to fix a mistake</span>
            : <span className="text-xs underline" style={{ color: COLORS.accent }}>Edit</span>}
        </div>
      </button>
    );
  };
  return (
    <div className="mt-8">
      <p className="font-display text-xs uppercase tracking-wider mb-3" style={{ color: COLORS.inkDim }}>Recent shifts</p>
      <div className="space-y-2">
        {days.map((day) => {
          if (day.list.length === 1) return renderRow(day.list[0], false);
          const ordered = [...day.list].sort((a, b) => new Date(a.start || 0) - new Date(b.start || 0));
          const total = ordered.reduce((sum, x) => sum + (x.start && x.end ? shiftTotalHours(x) : 0), 0);
          return (
            <div key={day.key} className="rounded-lg p-3" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
              <div className="flex justify-between text-sm mb-2">
                <span className="font-semibold">{fmtDate(ordered[0].start)}</span>
                <span style={{ color: COLORS.inkDim }}>{fmtTime(ordered[0].start)}–{fmtTime(ordered[ordered.length - 1].end)}</span>
              </div>
              <p className="text-xs font-mono mb-2" style={{ color: COLORS.accent }}>Total for the day: <span className="font-bold">{fmtHours(total)}</span></p>
              <div className="space-y-2">{ordered.map((x) => renderRow(x, true))}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// One-at-a-time accordion for the Admin screen — tapping a section opens it
// and closes whatever was open before, so the screen stays scannable
// instead of one long wall of every setting at once.
// Simple monthly bar chart, plain divs — no charting library needed for
// something this small. Expects { 'YYYY-MM': liters } and shows the last
// six months, oldest to newest.
function MonthlyFuelChart({ monthTotals }) {
  const now = new Date();
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  const max = Math.max(1, ...months.map((m) => monthTotals[m] || 0));
  return (
    <div className="flex items-end gap-2" style={{ height: 80 }}>
      {months.map((m) => {
        const val = monthTotals[m] || 0;
        const label = new Date(m + '-01').toLocaleDateString('en-US', { month: 'short' });
        return (
          <div key={m} className="flex-1 flex flex-col items-center justify-end h-full">
            <span className="text-xs font-mono mb-1" style={{ color: COLORS.inkDim }}>{val > 0 ? val : ''}</span>
            <div
              className="w-full rounded-t"
              style={{ height: `${Math.max(4, (val / max) * 100)}%`, background: val > 0 ? COLORS.accent : COLORS.line, minHeight: 4 }}
            />
            <span className="text-xs mt-1" style={{ color: COLORS.inkDim }}>{label}</span>
          </div>
        );
      })}
    </div>
  );
}

// Lets an admin view, set, or correct any employee's recovery email
// directly — for setting one up for someone who never got the self-service
// prompt, or fixing a mistyped one. Keyed by name from the caller, so this
// remounts fresh (no stale draft text) whenever the selected person changes.
function EmployeeEmailEditor({ name, currentEmail, onSave }) {
  const [draft, setDraft] = useState(currentEmail);
  const [saved, setSaved] = useState(false);
  const dirty = draft.trim().toLowerCase() !== (currentEmail || '').toLowerCase();

  return (
    <label className="block mb-3">
      <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Recovery email {!currentEmail && <span style={{ color: '#E07A5F' }}>— not set yet</span>}</span>
      <div className="flex gap-2">
        <input
          type="email"
          value={draft}
          onChange={(e) => { setDraft(e.target.value); setSaved(false); }}
          placeholder="name@example.com"
          className="flex-1 text-xs rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2"
          style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
        />
        <button
          onClick={async () => { await onSave(draft.trim()); setSaved(true); }}
          disabled={!dirty || !draft.trim()}
          className="text-xs px-3 py-1.5 rounded-lg font-semibold"
          style={{ background: dirty && draft.trim() ? COLORS.accent : COLORS.surfaceRaised, color: dirty && draft.trim() ? COLORS.ink2 : COLORS.inkDim, opacity: dirty && draft.trim() ? 1 : 0.6 }}
        >
          {saved && !dirty ? '✓ Saved' : 'Save'}
        </button>
      </div>
    </label>
  );
}

// Shared checkbox list used both in the invite form ("required before
// app access") and the assign-to-existing-employee panel ("assigned,
// non-blocking") — same three groups either way: quiz courses, watch-
// only job-hazard videos, and self-reported external courses (Woodlands
// Training). Which list it's editing and what selecting does with it is
// entirely up to the caller via `selected`/`onToggle`.
function TrainingChecklist({ selected, onToggle }) {
  return (
    <>
      <p className="text-xs font-semibold uppercase tracking-wide mt-1 mb-1" style={{ color: COLORS.inkDim }}>Safety courses (quiz)</p>
      {['whmis', 'tdg', 'hoursOfService', 'weightsAndDimensions', 'preTripInspection'].map((key) => (
        <label key={key} className="flex items-center gap-2 text-sm py-1 cursor-pointer">
          <input type="checkbox" checked={selected.includes(key)} onChange={() => onToggle(key)} />
          <span>{TRAINING_COURSES[key].label}</span>
        </label>
      ))}
      <p className="text-xs font-semibold uppercase tracking-wide mt-2 mb-1" style={{ color: COLORS.inkDim }}>Job hazard videos (watch-only)</p>
      {Object.keys(JOB_HAZARD_COURSE_KEY).map((jobKey) => {
        const key = JOB_HAZARD_COURSE_KEY[jobKey];
        return (
          <label key={key} className="flex items-center gap-2 text-sm py-1 cursor-pointer">
            <input type="checkbox" checked={selected.includes(key)} onChange={() => onToggle(key)} />
            <span>{JOB_HAZARDS[jobKey].label}</span>
          </label>
        );
      })}
      <p className="text-xs font-semibold uppercase tracking-wide mt-2 mb-1" style={{ color: COLORS.inkDim }}>External training</p>
      {Object.keys(EXTERNAL_TRAINING_COURSES).map((key) => (
        <label key={key} className="flex items-center gap-2 text-sm py-1 cursor-pointer">
          <input type="checkbox" checked={selected.includes(key)} onChange={() => onToggle(key)} />
          <span>{EXTERNAL_TRAINING_COURSES[key].label}</span>
        </label>
      ))}
    </>
  );
}

// One collection's migration control — its own description, its own
// result, its own run button, independent of any others shown alongside
// it. Kept simple and self-contained so adding another collection to the
// overlay later is just one more of these, not a copy-pasted block.
function MigrationSection({ title, description, runMigration }) {
  const [result, setResult] = useState(null);
  const [running, setRunning] = useState(false);

  return (
    <div className="rounded-lg p-4 mb-3" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <p className="text-sm font-semibold mb-1">{title}</p>
      <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>{description}</p>
      {result && (
        <div
          className="rounded-lg p-3 mb-3 text-sm"
          style={{ background: COLORS.surfaceRaised, border: `1px solid ${result.ok ? COLORS.done : '#E07A5F'}`, color: result.ok ? COLORS.done : '#E07A5F' }}
        >
          {result.note}
          {typeof result.migrated === 'number' && result.expectedCount !== undefined && (
            <div className="mt-1" style={{ color: COLORS.inkDim }}>{result.migrated} of {result.expectedCount} entries confirmed in the new format.</div>
          )}
        </div>
      )}
      <Btn
        variant="ghost"
        onClick={async () => {
          setRunning(true);
          setResult(null);
          try {
            setResult(await runMigration());
          } catch (e) {
            setResult({ ok: false, note: "Couldn't run the migration — check your signal and try again. Nothing was changed." });
          }
          setRunning(false);
        }}
        disabled={running}
      >
        {running ? 'Running…' : 'Run migration'}
      </Btn>
    </div>
  );
}

// The full migration panel — one MigrationSection per collection that's
// been moved (or is being moved) to the safer per-record storage format.
// Shared between every screen that links to it, so there's exactly one
// place to add a new collection's section as more get converted.
function DataMigrationOverlay({ onClose }) {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 150, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'flex-end' }}>
      <div className="w-full p-5" style={{ background: COLORS.bg, borderRadius: '16px 16px 0 0', border: `2px solid ${COLORS.line}`, borderBottom: 'none', maxHeight: '85vh', overflowY: 'auto' }}>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-lg font-bold">🔄 Data migration</h2>
          <button onClick={onClose} className="text-2xl" style={{ color: COLORS.inkDim }}>✕</button>
        </div>
        <p className="text-xs mb-4" style={{ color: COLORS.inkDim }}>
          Copies data into a new, safer storage format that can't get two people's saves mixed up if they happen at the same moment. Each of these only <strong>copies</strong> — nothing here deletes or changes the current data. Safe to run more than once.
        </p>
        <MigrationSection
          title="Timesheets — already switched over"
          description="Timesheets are already running on the new format live. This just re-verifies the copy is still intact."
          runMigration={migrateTimesheetsToPerRecord}
        />
        <MigrationSection
          title="Work orders — already switched over"
          description="Work orders are already running on the new format live, with an automatic safety copy built in — this button just re-verifies it's intact."
          runMigration={migrateOrdersToPerRecord}
        />
        <MigrationSection
          title="Production shifts — already switched over"
          description="Production shifts are already running on the new format live, same safety copy as the others — this button just re-verifies it's intact."
          runMigration={migrateProductionShiftsToPerRecord}
        />
        <MigrationSection
          title="Driver logs — already switched over"
          description="Driver logs are already running on the new format live, same safety copy as the others — this button just re-verifies it's intact."
          runMigration={migrateDriverLogsToPerRecord}
        />
        <MigrationSection
          title="Pre-trip inspections — already switched over"
          description="Pre-trip inspections are already running on the new format live, same safety copy as the others — this button just re-verifies it's intact."
          runMigration={migratePreTripInspectionsToPerRecord}
        />
        <MigrationSection
          title="Maps — already switched over"
          description="Already running on the new format live, same safety copy as the others — this button just re-verifies it's intact."
          runMigration={migrateMapsToPerRecord}
        />
        <MigrationSection
          title="Map pins — already switched over"
          description="Already running on the new format live, same safety copy as the others — this button just re-verifies it's intact."
          runMigration={migrateMapPinsToPerRecord}
        />
        <MigrationSection
          title="Map lines — already switched over"
          description="Already running on the new format live, same safety copy as the others — this button just re-verifies it's intact."
          runMigration={migrateMapLinesToPerRecord}
        />
        <MigrationSection
          title="Machine tracks — already switched over"
          description="Already running on the new format live, same safety copy as the others — this button just re-verifies it's intact."
          runMigration={migrateMachineTracksToPerRecord}
        />
        <MigrationSection
          title="Highway locations — already switched over"
          description="Already running on the new format live, same safety copy as the others — this button just re-verifies it's intact."
          runMigration={migrateHighwayLocationsToPerRecord}
        />
      </div>
    </div>
  );
}

// ---- Receipts ----
// Employees snap a photo of a receipt for something they bought for the
// company. It's saved and goes out with the monthly email, listed on that
// employee's own tab for the bookkeeper (photo attached).
// Receipts a person sent in on one day, shown on that day's timesheet. Admin only; only the amount can be changed.
// RECEIPT_ADMIN is filled in by the app, and only for an admin.
let RECEIPT_ADMIN = { list: [], who: '' };
function DayReceipts({ name, date }) {
  const mine = RECEIPT_ADMIN.list.filter((r) => r.employee === name && (r.createdAt ? localDateStr(new Date(r.createdAt)) : r.date) === date);
  if (!mine.length) return null;
  return (
    <div className="rounded-lg px-4 py-3 mt-2" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <p className="text-xs font-display uppercase tracking-wide mb-1" style={{ color: COLORS.accent }}>🧾 Receipts sent this day</p>
      {mine.map((r) => <ReceiptRow key={r.id} r={r} />)}
    </div>
  );
}

function ReceiptRow({ r, who, showDate, canEdit = true }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const save = () => {
    const amount = value.trim();
    if (!amount || isNaN(Number(amount)) || Number(amount) < 0) { alert('Type the amount as a number, like 45.20'); return; }
    if (amount !== String(r.amount || '')) {
      // Not awaited: with no signal the change is queued and sends later. The old amount is kept.
      firebase.database().ref('receipts/' + r.id).update({ amount, previousAmount: r.amount || '', amountEditedBy: who || RECEIPT_ADMIN.who, amountEditedAt: Date.now() })
        .catch(() => alert("Couldn't change the amount. Try again."));
    }
    setEditing(false);
  };
  return (
    <div className="text-xs py-2" style={{ borderTop: `1px solid ${COLORS.line}` }}>
      <div className="flex items-center justify-between gap-2">
        <span>{showDate ? `${fmtDate(r.date)}${r.note ? ` — ${r.note}` : ''}` : (r.note || 'Receipt')}</span>
        <span className="flex items-center gap-3" style={{ color: COLORS.inkDim }}>
          {!showDate && r.photoUrl && <a href={r.photoUrl} target="_blank" rel="noreferrer" style={{ color: COLORS.accent }}>Photo</a>}
          <span>{r.amount ? `$${r.amount}` : 'no amount'}</span>
          {canEdit && !editing && <button type="button" className="underline" style={{ color: COLORS.accent }} onClick={() => { setValue(String(r.amount || '')); setEditing(true); }}>Edit amount</button>}
        </span>
      </div>
      {editing && (
        <div className="flex gap-2 mt-2">
          <input type="number" inputMode="decimal" aria-label="Receipt amount" value={value} onChange={(e) => setValue(e.target.value)} className="flex-1 px-3 py-2 rounded-lg text-sm" style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
          <Btn onClick={save}>Save</Btn>
          <Btn variant="ghost" onClick={() => setEditing(false)}>Cancel</Btn>
        </div>
      )}
    </div>
  );
}

function ReceiptCard({ employee, receipts, saving, onSubmit }) {
  const fileRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [photo, setPhoto] = useState(null); // compressed data URL
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(() => localDateStr());
  const [busy, setBusy] = useState(false);
  const inputStyle = { background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` };
  const mine = receipts.filter((r) => r.employee === employee).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 5);
  const reset = () => { setOpen(false); setPhoto(null); setAmount(''); setNote(''); setDate(localDateStr()); };
  const pick = async (file) => {
    if (!file) return;
    setBusy(true);
    try { setPhoto(await compressImage(file, 1600, 0.7)); } catch (e) { alert("Couldn't read that photo — try again."); }
    setBusy(false);
  };
  return (
    <div className="rounded-lg p-4 mb-6" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { setOpen(true); pick(e.target.files && e.target.files[0]); e.target.value = ''; }} />
      {!open ? (
        <button
          type="button"
          onClick={() => fileRef.current && fileRef.current.click()}
          className="w-full text-sm font-display font-semibold uppercase tracking-wide px-4 py-3 rounded-lg"
          style={{ background: COLORS.surfaceRaised, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
        >
          🧾 Snap a receipt
        </button>
      ) : (
        <div>
          <p className="font-display font-semibold text-sm uppercase tracking-wide mb-1">Receipt for reimbursement</p>
          <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>For things you bought for the company. It goes to the bookkeeper with the monthly report.</p>
          {photo ? (
            <img src={photo} alt="Receipt" className="rounded mb-3" style={{ maxHeight: 220, maxWidth: '100%', border: `1px solid ${COLORS.line}` }} />
          ) : (
            <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>{busy ? 'Reading photo…' : 'No photo yet.'}</p>
          )}
          <button type="button" onClick={() => fileRef.current && fileRef.current.click()} className="text-xs mb-3" style={{ color: COLORS.accent }}>{photo ? '📷 Retake photo' : '📷 Take photo'}</button>
          <div className="grid grid-cols-2 gap-2 mb-2">
            <label className="text-xs" style={{ color: COLORS.inkDim }}>Total ($)
              <input type="number" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full px-3 py-2 rounded-lg text-sm mt-1" style={inputStyle} />
            </label>
            <label className="text-xs" style={{ color: COLORS.inkDim }}>Date
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-3 py-2 rounded-lg text-sm mt-1" style={inputStyle} />
            </label>
          </div>
          <input type="text" placeholder="What was it for? (e.g. hydraulic fittings, NAPA)" value={note} onChange={(e) => setNote(e.target.value)} className="w-full px-3 py-2 rounded-lg text-sm mb-3" style={inputStyle} />
          <div className="flex gap-2">
            <Btn
              disabled={!photo || saving}
              onClick={async () => { const ok = await onSubmit({ photo, amount: amount.trim(), note: note.trim(), date }); if (ok) reset(); }}
            >
              {saving ? 'Sending…' : 'Send receipt'}
            </Btn>
            <Btn variant="ghost" onClick={reset} disabled={saving}>Cancel</Btn>
          </div>
        </div>
      )}
      {mine.length > 0 && !open && (
        <div className="mt-3">
          <p className="text-xs mb-1" style={{ color: COLORS.inkDim }}>Your recent receipts</p>
          {mine.map((r) => (
            <ReceiptRow key={r.id} r={r} who={employee} showDate canEdit={Date.now() - (r.createdAt || 0) < 7 * 86400000} />
          ))}
        </div>
      )}
    </div>
  );
}

