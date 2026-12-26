// Extracted from App — renders the timesheets screen.
// App still owns every piece of state; values arrive through the ctx prop.
function TimesheetsScreen({ ctx }) {
  const { isAdmin, isSafety, setScreen, landingScreenFor, currentMechanic, timesheets, tsFilterMechanic, tsFilterStart, tsFilterEnd, todayStr, tsWeekOffset, productionShifts, isOnline, pendingWriteCount, lowVoltageUnits, oilBannerUnits, t, setShowTimesheetMigration, sinceLabel, setTsWeekOffset, openApprovalsPage, screen, approvalPendingCount, timesheetSettings, showAddMissedDayAdmin, mechanics, addManualEntry, setShowAddMissedDayAdmin, setTsFilterMechanic, setTsFilterStart, setTsFilterEnd, exportTimesheetsFullMonth, olderButton, editingEntryId, setEditingEntryId, updateTimesheetEntry, deleteTimesheetEntry, addTimesheetJob, removeTimesheetJob, showTimesheetMigration } = ctx;
if (!isAdmin && !isSafety) {
      return (
        <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8 flex items-center justify-center">
          {FONT_STYLE}
          <div className="text-center">
            <p className="font-display text-lg font-bold mb-4">Admins only</p>
            <Btn onClick={() => setScreen(landingScreenFor(currentMechanic))}>Back to board</Btn>
          </div>
        </div>
      );
    }

    const filtered = timesheets.filter((t) => {
      if (tsFilterMechanic && t.mechanic !== tsFilterMechanic) return false;
      if (tsFilterStart && t.date < tsFilterStart) return false;
      if (tsFilterEnd && t.date > tsFilterEnd) return false;
      return true;
    });

    const totalsByMechanic = {};
    const daysByMechanic = {};
    filtered.forEach((e) => {
      totalsByMechanic[e.mechanic] = (totalsByMechanic[e.mechanic] || 0) + entryHours(e);
      if (cookDaysOf(e)) daysByMechanic[e.mechanic] = (daysByMechanic[e.mechanic] || 0) + cookDaysOf(e);
    });

    // Group shifts by mechanic (each person's shifts together, newest first)
    // instead of interleaving everyone by date.
    const groupedByMechanic = {};
    filtered.forEach((e) => {
      if (!groupedByMechanic[e.mechanic]) groupedByMechanic[e.mechanic] = [];
      groupedByMechanic[e.mechanic].push(e);
    });
    Object.values(groupedByMechanic).forEach((list) => list.sort((a, b) => (b.date || '').localeCompare(a.date || '')));
    const mechanicGroups = Object.keys(groupedByMechanic).sort((a, b) => a.localeCompare(b));

    const clockedInNow = timesheets.filter((t) => !t.clockOut && t.date === todayStr());
    const baseWeekStart = weekStartOf(todayStr());
    const viewedWeekStart = (() => {
      const d = new Date(baseWeekStart + 'T00:00:00');
      d.setDate(d.getDate() + tsWeekOffset * 7);
      return d.toISOString().slice(0, 10);
    })();
    const viewedWeekEnd = weekEndOf(viewedWeekStart);
    const weekEntries = timesheets.filter((t) => t.date >= viewedWeekStart && t.date <= viewedWeekEnd);
    const weekTotalsByMechanic = {};
    const weekDaysByMechanic = {};
    weekEntries.forEach((e) => {
      weekTotalsByMechanic[e.mechanic] = (weekTotalsByMechanic[e.mechanic] || 0) + entryHours(e);
      if (cookDaysOf(e)) weekDaysByMechanic[e.mechanic] = (weekDaysByMechanic[e.mechanic] || 0) + cookDaysOf(e);
    });
    const weekProductionShifts = productionShifts.filter((s) => s.end && s.start && localDateFromIso(s.start) >= viewedWeekStart && localDateFromIso(s.start) <= viewedWeekEnd);

    return (
      <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
        {FONT_STYLE}
        <OfflineBanner isOnline={isOnline} pendingCount={pendingWriteCount} />
        <LowVoltageBanner lowUnits={lowVoltageUnits} />
        <OilOverdueBanner overdueUnits={oilBannerUnits} />
        <div className="max-w-3xl mx-auto">
          <button onClick={() => setScreen(landingScreenFor(currentMechanic))} className="font-display text-xs uppercase tracking-wider mb-6 focus:outline-none hover:opacity-70 transition-opacity" style={{ color: COLORS.inkDim }}>
            {t('backToBoard')}
          </button>
          <div className="flex items-center justify-between mb-8">
            <h1 className="font-display text-3xl font-bold">Timesheets</h1>
            <button onClick={() => setShowTimesheetMigration(true)} className="text-xs underline" style={{ color: COLORS.inkDim }}>🔄 Data migration</button>
          </div>

          {/* Who's clocked in right now */}
          <div className="rounded-lg p-5 mb-8" style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}` }}>
            <h2 className="font-display text-sm font-bold uppercase tracking-wide mb-3">Clocked in right now</h2>
            {clockedInNow.length === 0 ? (
              <p className="text-sm" style={{ color: COLORS.line }}>Nobody's clocked in at the moment.</p>
            ) : (
              <div className="space-y-2">
                {clockedInNow.map((t) => (
                  <div key={t.id} className="flex items-center justify-between">
                    <span className="font-display font-semibold">🟢 {t.mechanic}</span>
                    <span className="font-mono text-sm" style={{ color: COLORS.inkDim }}>
                      {sinceLabel(t.clockIn)}{t.lunchStart && !t.lunchEnd ? ' (on break)' : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Weekly totals, overtime flag, and approval */}
          <div className="rounded-lg p-5 mb-8" style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}` }}>
            <div className="flex items-center justify-between mb-4">
              <button onClick={() => setTsWeekOffset(tsWeekOffset - 1)} className="text-lg px-2" style={{ color: COLORS.inkDim }}>←</button>
              <div className="text-center">
                <p className="font-display font-bold">{fmtWeekRange(viewedWeekStart)}</p>
              </div>
              <button
                onClick={() => setTsWeekOffset(Math.min(0, tsWeekOffset + 1))}
                disabled={tsWeekOffset >= 0}
                className="text-lg px-2"
                style={{ color: COLORS.inkDim, opacity: tsWeekOffset >= 0 ? 0.3 : 1 }}
              >
                →
              </button>
            </div>

            {Object.keys(weekTotalsByMechanic).length === 0 ? (
              <p className="text-sm text-center mb-4" style={{ color: COLORS.line }}>No shifts this week.</p>
            ) : (
              <div className="space-y-2 mb-4">
                {Object.entries(weekTotalsByMechanic).map(([name, hours]) => (
                  <div key={name} className="flex items-center justify-between py-1">
                    <span className="font-display font-semibold">{name}</span>
                    <span className="font-mono flex items-center gap-2">
                      <span style={{ color: COLORS.ink }}>{fmtHours(hours)}</span>
                    </span>
                  </div>
                ))}
              </div>
            )}

            <Btn onClick={() => openApprovalsPage(screen)}>✅ Review timesheets to approve{approvalPendingCount > 0 ? ` (${approvalPendingCount})` : ''}</Btn>
            <div className="flex gap-2 flex-wrap mt-3">
                <Btn variant="ghost" onClick={() => window.print()} disabled={weekEntries.length === 0 && weekProductionShifts.length === 0}>
                  🖨️ Print
                </Btn>
            </div>
            <PrintPortal>
              <WeekReviewTable
                entries={tsFilterMechanic ? weekEntries.filter((e) => e.mechanic === tsFilterMechanic) : weekEntries}
                productionEntries={tsFilterMechanic ? weekProductionShifts.filter((sh) => sh.employee === tsFilterMechanic) : weekProductionShifts}
                printMode
              />
            </PrintPortal>
            <p className="text-xs mt-3 no-print" style={{ color: COLORS.line }}>
              Approve timesheets one at a time on the review page. Workers can edit their own shifts for 7 days, then they lock. If a worker changes an approved timesheet, it goes back to needing approval.
            </p>
          </div>

          {/* Email settings */}
          <div className="rounded-lg p-5 mb-8" style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}` }}>
            <h2 className="font-display text-sm font-bold uppercase tracking-wide mb-4">Automatic reports</h2>

            <EmailListEditor
              label="Weekly timesheet — sends every Monday"
              helper="Anyone who should get the weekly timesheet CSV (comma-separated for more than one)"
              value={(timesheetSettings.weeklyEmails || []).join(', ')}
              onSave={(list) => saveTimesheetSettings({ ...timesheetSettings, weeklyEmails: list })}
            />

            <EmailListEditor
              label="Weekly backup — sends every Monday"
              helper="Anyone who should get the full app backup file (usually just you)"
              value={(timesheetSettings.backupEmails || []).join(', ')}
              onSave={(list) => saveTimesheetSettings({ ...timesheetSettings, backupEmails: list })}
            />

            <EmailListEditor
              label="Monthly hours summary — sends the 1st of each month"
              helper="One email for whoever handles payroll/books — a simple total-hours-per-person report for last month"
              value={(timesheetSettings.monthlyEmail || '')}
              single
              onSave={(list) => saveTimesheetSettings({ ...timesheetSettings, monthlyEmail: list[0] || '' })}
            />

            <label className="flex items-center justify-between gap-3 cursor-pointer mt-2">
              <div>
                <span className="text-sm font-semibold block" style={{ color: COLORS.ink }}>Weekly emails turned on</span>
                <span className="text-xs" style={{ color: COLORS.line }}>Turn off to pause the weekly timesheet and backup emails without deleting the addresses above. The monthly summary isn't affected by this.</span>
              </div>
              <input
                type="checkbox"
                checked={!!timesheetSettings.autoEmail}
                onChange={(e) => saveTimesheetSettings({ ...timesheetSettings, autoEmail: e.target.checked })}
                className="w-5 h-5 flex-shrink-0"
                style={{ accentColor: COLORS.accent }}
              />
            </label>
          </div>

          {/* Add a missed day (any employee) */}
          {showAddMissedDayAdmin ? (
            <AddMissedDayForm
              t={t}
              mechanics={mechanics}
              onSubmit={async (mechanicName, date, ci, co, ls, le, setError) => {
                await addManualEntry(mechanicName, date, ci, co, ls, le);
                setShowAddMissedDayAdmin(false);
              }}
              onCancel={() => setShowAddMissedDayAdmin(false)}
            />
          ) : (
            <button
              onClick={() => setShowAddMissedDayAdmin(true)}
              className="w-full text-center text-sm font-display uppercase tracking-wide mb-6 py-3 rounded-lg"
              style={{ color: COLORS.accent, background: COLORS.surface, border: `2px dashed ${COLORS.accent}` }}
            >
              + Add a missed day for an employee
            </button>
          )}

          {/* Filters */}
          <div className="rounded-lg p-5 mb-6" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
            <TicketFinder
              names={Array.from(new Set([...mechanics, ...timesheets.map((x) => x.mechanic), ...productionShifts.map((x) => x.employee)])).filter(Boolean)}
              onFound={(r) => { setTsFilterMechanic(r.name); setTsFilterStart(r.date); setTsFilterEnd(r.date); }}
            />
            <select
              value={tsFilterMechanic}
              onChange={(e) => setTsFilterMechanic(e.target.value)}
              className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2"
              style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
            >
              <option value="">Everyone</option>
              {mechanics.map((m) => <option key={m} value={m}>{m}</option>)}
              {/* Former employees (removed from the roster) still have their timesheets on file — keep them filterable. */}
              {Array.from(new Set([...timesheets.map((t) => t.mechanic), ...productionShifts.map((x) => x.employee)]))
                .filter((n) => n && !mechanics.includes(n))
                .sort((a, b) => a.localeCompare(b))
                .map((n) => <option key={n} value={n}>{n} (former)</option>)}
            </select>
            <div className="grid grid-cols-2 gap-3 mt-3">
                <label className="block">
                  <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>From</span>
                  <input
                    type="date"
                    value={tsFilterStart}
                    onChange={(e) => setTsFilterStart(e.target.value)}
                    className="w-full rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2"
                    style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                  />
                </label>
                <label className="block">
                  <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>To</span>
                  <input
                    type="date"
                    value={tsFilterEnd}
                    onChange={(e) => setTsFilterEnd(e.target.value)}
                    className="w-full rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2"
                    style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                  />
                </label>
              </div>
          </div>

          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold uppercase tracking-wide">Totals</h2>
            <Btn variant="ghost" onClick={() => exportTimesheetsFullMonth(false)}>📤 Export & Share (full month)</Btn>
          </div>
          {olderButton}

          {Object.keys(totalsByMechanic).length === 0 ? (
            <p className="text-sm mb-8" style={{ color: COLORS.line }}>No shifts in this range.</p>
          ) : (
            <div className="rounded-lg p-5 mb-8" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
              {Object.entries(totalsByMechanic).map(([name, hours]) => {
                // Same "undefined" data-integrity guard as the combined
                // admin totals below — an entry saved with no mechanic name
                // groups under the literal string "undefined" otherwise.
                const isMissing = !name || name === 'undefined';
                return (
                  <div key={name || '__missing__'} className="flex items-center justify-between py-2" style={{ borderBottom: `1px solid ${COLORS.line}` }}>
                    <span className="font-display font-semibold" style={isMissing ? { color: '#E07A5F' } : undefined}>{isMissing ? '⚠ (missing name — corrupted entry)' : name}</span>
                    <span className="font-mono">{fmtHours(hours)}</span>
                  </div>
                );
              })}
            </div>
          )}

          {tsFilterMechanic && (
          <React.Fragment>
          <h2 className="font-display text-lg font-semibold uppercase tracking-wide mb-4">All shifts</h2>
          <p className="text-xs mb-4" style={{ color: COLORS.line }}>As an admin, you can edit or delete anyone's shift here — including in approved weeks.</p>
          {filtered.length === 0 ? (
            <p className="text-sm" style={{ color: COLORS.line }}>Nothing to show yet.</p>
          ) : (
            <div className="space-y-6">
              {mechanicGroups.map((name) => (
                <div key={name}>
                  <p
                    className="font-display text-xs uppercase tracking-wide mb-2 pb-2 flex items-center justify-between"
                    style={{ color: COLORS.accent, borderBottom: `1px solid ${COLORS.line}` }}
                  >
                    <span>{name}</span>
                    <span>{fmtHoursDays(totalsByMechanic[name] || 0, daysByMechanic[name] || 0)} total</span>
                  </p>
                  <div className="space-y-3">
                    {groupedByMechanic[name].map((entry) => (
                      <TimesheetEntryCard
                        key={entry.id}
                        entry={entry}
                        locked={false}
                        canEdit={true}
                        isEditing={editingEntryId === entry.id}
                        onEdit={() => setEditingEntryId(entry.id)}
                        onCancelEdit={() => setEditingEntryId(null)}
                        onSave={async (patch) => {
                          await updateTimesheetEntry(entry.id, patch);
                          setEditingEntryId(null);
                        }}
                        onDelete={() => deleteTimesheetEntry(entry.id)}
                        onAddJob={addTimesheetJob}
                        onRemoveJob={removeTimesheetJob}
                        isAdmin={isAdmin}
                        onConfirmHours={(val) => updateTimesheetEntry(entry.id, { hoursConfirmedGood: val })}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          </React.Fragment>
          )}
        </div>

        {showTimesheetMigration && (
          <DataMigrationOverlay onClose={() => setShowTimesheetMigration(false)} />
        )}
      </div>
    );
}
