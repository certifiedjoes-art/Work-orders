// Extracted from App — renders the myTimesheets screen.
// App still owns every piece of state; values arrive through the ctx prop.
function MyTimesheetsScreen({ ctx }) {
  const { todayStr, timesheets, currentMechanic, productionShifts, openEntry, openProductionShift, isOnline, pendingWriteCount, setScreen, landingScreenFor, t, fixOutEntryVal, setFixOutEntryVal, patchOneTimesheetEntry, fixOutShiftVal, setFixOutShiftVal, patchOneProductionShift, unitTypes, endMachineTrack, showAddMissedDay, selfMissedDayProps, setShowAddMissedDay, isDayLocked, addManualEntry, isAdmin, editingEntryId, setEditingEntryId, updateTimesheetEntry, deleteTimesheetEntry, addTimesheetJob, removeTimesheetJob, editingShiftId, setEditingShiftId, updateProductionShift, deleteProductionShift, units } = ctx;
const today = todayStr();
    const myClockEntries = timesheets
      .filter((t) => t.mechanic === currentMechanic)
      .slice()
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.clockIn || '').localeCompare(a.clockIn || ''));
    const myShifts = productionShifts
      .filter((s) => s.employee === currentMechanic && s.end)
      .sort((a, b) => b.end.localeCompare(a.end))
      .slice(0, 60);
    const toLocalInput = (iso) => {
      const d = new Date(iso); const pad = (n) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };
    const staleEntry = openEntry && localDateFromIso(openEntry.clockIn) !== today ? openEntry : null;
    const staleShift = openProductionShift && localDateFromIso(openProductionShift.start) !== today ? openProductionShift : null;
    const closeStale = async (startIso, val, apply) => {
      if (!val) { alert('Pick the date and time you actually finished.'); return; }
      const endMs = new Date(val).getTime();
      if (isNaN(endMs) || endMs <= new Date(startIso).getTime()) { alert('The finish time has to be after you started.'); return; }
      if (endMs > Date.now() + 60000) { alert("That time hasn't happened yet."); return; }
      await apply(new Date(endMs).toISOString());
    };
    const fixBox = (title, startIso, val, setVal, apply) => (
      <div className="rounded-lg p-4 mb-5" style={{ background: COLORS.surface, border: `2px solid ${COLORS.accent}` }}>
        <p className="text-sm font-semibold mb-1">⚠ {title}</p>
        <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>You started on {fmtDate(startIso)} at {fmtTime(startIso)}. Enter when you actually finished.</p>
        <input
          type="datetime-local"
          value={val}
          min={toLocalInput(startIso)}
          max={toLocalInput(new Date().toISOString())}
          onChange={(e) => setVal(e.target.value)}
          className="w-full rounded-lg px-3 py-2 text-sm font-mono mb-3"
          style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
        />
        <Btn onClick={() => closeStale(startIso, val, apply)}>Save finish time</Btn>
      </div>
    );

    return (
      <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
        {FONT_STYLE}
        <OfflineBanner isOnline={isOnline} pendingCount={pendingWriteCount} />
        <div className="max-w-lg mx-auto">
          <button onClick={() => setScreen(landingScreenFor(currentMechanic))} className="font-display text-xs uppercase tracking-wider mb-6 focus:outline-none hover:opacity-70 transition-opacity" style={{ color: COLORS.inkDim }}>
            {t('backToBoard')}
          </button>
          <h1 className="font-display text-3xl font-bold mb-2">🗒️ My Timesheets</h1>
          <p className="text-xs mb-6" style={{ color: COLORS.inkDim }}>Your past shifts. Tap one to fix it. Shifts older than 7 days are locked.</p>

          {staleEntry && fixBox('You never clocked out on ' + fmtDate(staleEntry.clockIn), staleEntry.clockIn, fixOutEntryVal, setFixOutEntryVal, async (iso) => {
            await patchOneTimesheetEntry(staleEntry.id, { clockOut: iso });
            setFixOutEntryVal('');
          })}
          {staleShift && fixBox('You never ended your shift on ' + fmtDate(staleShift.start), staleShift.start, fixOutShiftVal, setFixOutShiftVal, async (iso) => {
            await patchOneProductionShift(staleShift.id, { end: iso });
            if (TRACK_ELIGIBLE_TYPES.includes(machineType(staleShift.machine, unitTypes))) await endMachineTrack('productionShift', staleShift.id);
            setFixOutShiftVal('');
          })}

          {showAddMissedDay ? (
            <AddMissedDayForm
              t={t}
              defaultMechanic={currentMechanic}
              {...selfMissedDayProps(() => setShowAddMissedDay(false))}
              onSubmit={async (mechanicName, date, ci, co, ls, le, setError) => {
                if (isDayLocked(date)) {
                  setError("That day is locked (more than 7 days ago) — ask admin to add this one for you.");
                  return;
                }
                await addManualEntry(mechanicName, date, ci, co, ls, le);
                setShowAddMissedDay(false);
              }}
              onCancel={() => setShowAddMissedDay(false)}
            />
          ) : (
            <button
              onClick={() => setShowAddMissedDay(true)}
              className="w-full text-center text-sm font-display uppercase tracking-wide mb-8 py-3 rounded-lg"
              style={{ color: COLORS.accent, background: COLORS.surface, border: `2px dashed ${COLORS.accent}` }}
            >
              + Add a missed day
            </button>
          )}

          {myClockEntries.length > 0 && (
            <React.Fragment>
              <h2 className="font-display text-lg font-semibold uppercase tracking-wide mb-3">Time clock</h2>
              <div className="space-y-3 mb-8">
                {myClockEntries.map((entry) => (
                  <TimesheetEntryCard
                    key={entry.id}
                    entry={entry}
                    locked={isDayLocked(entry.date)}
                    canEdit={isAdmin || !isDayLocked(entry.date)}
                    isEditing={editingEntryId === entry.id}
                    onEdit={() => setEditingEntryId(entry.id)}
                    onCancelEdit={() => setEditingEntryId(null)}
                    onSave={async (patch) => { await updateTimesheetEntry(entry.id, patch); setEditingEntryId(null); }}
                    onDelete={() => deleteTimesheetEntry(entry.id)}
                    onAddJob={addTimesheetJob}
                    onRemoveJob={removeTimesheetJob}
                    isAdmin={isAdmin}
                    onConfirmHours={(val) => updateTimesheetEntry(entry.id, { hoursConfirmedGood: val })}
                  />
                ))}
              </div>
            </React.Fragment>
          )}

          <ProductionShiftHistory
            shifts={myShifts}
            editingId={editingShiftId}
            onEdit={(id) => setEditingShiftId(id)}
            onCancelEdit={() => setEditingShiftId(null)}
            onSave={updateProductionShift}
            onDelete={deleteProductionShift}
            unitTypes={unitTypes}
            units={units}
            isAdmin={isAdmin}
            isLocked={(sh) => isDayLocked(localDateFromIso(sh.start || sh.end))}
          />

          {myClockEntries.length === 0 && myShifts.length === 0 && (
            <p className="text-sm" style={{ color: COLORS.line }}>No shifts logged yet.</p>
          )}
        </div>
      </div>
    );
}
