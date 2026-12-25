// Extracted from App — renders the timeclock screen.
// App still owns every piece of state; values arrive through the ctx prop.
function TimeclockScreen({ ctx }) {
  const { timesheets, currentMechanic, openEntry, isOnline, pendingWriteCount, lowVoltageUnits, oilBannerUnits, showSidebar, setShowSidebar, usesShiftScreen, jobTypeFor, admins, hasBoardAccess, todaysJobChoice, altListFor, setScreen, isForeman, isAdmin, isSafety, productionShifts, setExpandedAdmin, setCurrentMechanic, t, landingScreenFor, receipts, savingReceipt, submitReceipt, patchOneTimesheetEntry, checkingShift, hasAltRole, setUnitPicker, clockIn, timeClockActionPending, unitPickerNode, endLunch, startLunch, attemptClockOut, lunchPrompt, setLunchPrompt, setPendingClockOutSkippedLunch, pendingClockOutSkippedLunch, clockOut, addTimesheetJob, removeTimesheetJob, showAddMissedDay, selfMissedDayProps, setShowAddMissedDay, isDayLocked, addManualEntry, mySummaryStart, setMySummaryStart, mySummaryEnd, setMySummaryEnd, editingEntryId, setEditingEntryId, updateTimesheetEntry, deleteTimesheetEntry } = ctx;
const myEntries = timesheets
      .filter((t) => t.mechanic === currentMechanic)
      .slice()
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.clockIn || '').localeCompare(a.clockIn || ''));
    const onLunch = openEntry && openEntry.lunchStart && !openEntry.lunchEnd;

    return (
      <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
        {FONT_STYLE}
        <OfflineBanner isOnline={isOnline} pendingCount={pendingWriteCount} />
        <LowVoltageBanner lowUnits={lowVoltageUnits} />
        <OilOverdueBanner overdueUnits={oilBannerUnits} />
        <SidebarMenu
          show={showSidebar}
          onClose={() => setShowSidebar(false)}
          mechanic={currentMechanic}
          isProduction={usesShiftScreen(jobTypeFor(currentMechanic))}
          onOpenBoard={(!admins.includes(currentMechanic) && hasBoardAccess(currentMechanic) && (todaysJobChoice === '__mechanic__' || altListFor(currentMechanic).includes('__mechanic__'))) ? () => setScreen('dashboard') : null}
          isForeman={isForeman}
          showBanked={bankedMenuVisible(isAdmin, isSafety, productionShifts, currentMechanic)}
          isAdmin={isAdmin}
            isSafety={isSafety}
          onNavigate={(s, adminSection) => { setScreen(s); if (adminSection) setExpandedAdmin(adminSection); }}
          onCheckUpdates={async () => {
            try {
              const regs = await navigator.serviceWorker.getRegistrations();
              await Promise.all(regs.map((r) => r.unregister()));
              const keys = await caches.keys();
              await Promise.all(keys.map((k) => caches.delete(k)));
            } catch (e) {}
            window.location.reload(true);
          }}
          onLogout={async () => {
            const keepSession = !!localStorage.getItem('webauthn_cred_' + currentMechanic);
            if (!keepSession && !navigator.onLine) {
              const proceed = confirm("You're offline right now. Logging out means you won't be able to sign back in until you have signal again. Log out anyway?");
              if (!proceed) return;
            }
            if (!keepSession) { await firebase.auth().signOut().catch(() => {}); }
            setCurrentMechanic(null);
            setScreen('login');
          }}
          t={t}
        />
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center justify-between mb-6">
            <button onClick={() => setScreen(landingScreenFor(currentMechanic))} className="font-display text-xs uppercase tracking-wider focus:outline-none hover:opacity-70 transition-opacity" style={{ color: COLORS.inkDim }}>
              {isAdmin ? '← Admin' : t('backToBoard')}
            </button>
            <button onClick={() => setShowSidebar(true)} className="text-2xl leading-none px-3 py-1.5 rounded-lg" style={{ color: COLORS.accent, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>☰</button>
          </div>
          <h1 className="font-display text-3xl font-bold mb-2">{t('timeClock')}</h1>
          <p className="text-sm mb-8" style={{ color: COLORS.inkDim }}>{currentMechanic}</p>

          <ReceiptCard employee={currentMechanic} receipts={receipts} saving={savingReceipt} onSubmit={submitReceipt} />
          {openEntry && hoursOpenSince(openEntry.clockIn) > STALE_OPEN_HOURS && (
            <StaleShiftBox
              startIso={openEntry.clockIn}
              title={'You never clocked out on ' + fmtDate(openEntry.clockIn)}
              onSave={async (iso) => { await patchOneTimesheetEntry(openEntry.id, { clockOut: iso }); }}
            />
          )}
          {/* Current status card */}
          <div className="rounded-lg p-6 mb-8 text-center" style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}` }}>
            {!openEntry ? (
              <React.Fragment>
                <p className="text-base mb-5" style={{ color: COLORS.inkDim }}>{checkingShift ? 'Checking your shift…' : t('notClockedIn')}</p>
                <Btn onClick={() => (hasAltRole(currentMechanic) ? setUnitPicker(true) : clockIn())} disabled={timeClockActionPending || checkingShift}>{timeClockActionPending ? '…' : t('clockIn')}</Btn>
                {unitPickerNode}
              </React.Fragment>
            ) : (
              <React.Fragment>
                <p className="font-mono text-sm mb-1" style={{ color: COLORS.inkDim }}>{t('clockedInAt')}</p>
                <p className="font-display text-2xl font-bold mb-5">{fmtTime(openEntry.clockIn)}</p>

                {onLunch ? (
                  <React.Fragment>
                    <p className="text-sm mb-4" style={{ color: COLORS.progress }}>{t('onBreakSince')} {fmtTime(openEntry.lunchStart)}</p>
                    <Btn onClick={endLunch} disabled={timeClockActionPending}>{timeClockActionPending ? '…' : t('endBreak')}</Btn>
                  </React.Fragment>
                ) : (
                  <div className="flex flex-col gap-3 items-center">
                    {openEntry.lunchStart && openEntry.lunchEnd && (
                      <p className="text-xs font-mono" style={{ color: COLORS.inkDim }}>
                        {t('breakLabel')}: {fmtTime(openEntry.lunchStart)} – {fmtTime(openEntry.lunchEnd)}
                      </p>
                    )}
                    <div className="flex gap-3">
                      {!openEntry.lunchStart && (
                        <Btn variant="ghost" onClick={startLunch} disabled={timeClockActionPending}>{timeClockActionPending ? '…' : t('startBreak')}</Btn>
                      )}
                      <Btn onClick={attemptClockOut} disabled={timeClockActionPending}>{t('clockOut')}</Btn>
                    </div>
                  </div>
                )}
              </React.Fragment>
            )}
          </div>

          {lunchPrompt && (
            <div className="fixed inset-0 z-50 p-6" style={{ background: 'rgba(0,0,0,0.75)', minHeight: '100vh' }}>
              <div className="w-full max-w-xs mx-auto my-8 rounded-2xl p-6 overflow-y-auto" style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}`, maxHeight: '85vh' }}>
                <p className="font-display text-lg font-bold mb-3 text-center">{t('noBreakLoggedToday')}</p>
                <p className="text-sm mb-5 text-center" style={{ color: COLORS.inkDim }}>
                  {t('goBackBreakReminder')}
                </p>
                <div className="flex flex-col gap-2">
                  <Btn variant="ghost" onClick={() => setLunchPrompt(false)}>{t('goBack')}</Btn>
                  <Btn variant="danger" onClick={() => { setLunchPrompt(false); setPendingClockOutSkippedLunch(true); }}>{t('workedStraightThrough')}</Btn>
                </div>
              </div>
            </div>
          )}

          <ClockOutReviewOverlay
            show={pendingClockOutSkippedLunch !== null}
            openEntry={openEntry}
            skippedLunch={pendingClockOutSkippedLunch}
            mechanic={currentMechanic}
            onConfirm={(signature, clockOutOverride) => clockOut(pendingClockOutSkippedLunch, signature, clockOutOverride)}
            onCancel={() => setPendingClockOutSkippedLunch(null)}
          />

          {/* Jobs worked on today */}
          {openEntry && (
            <div className="mb-8">
              <h2 className="font-display text-lg font-semibold uppercase tracking-wide mb-4">{t('whatDidYouWorkOn')}</h2>
              <TimesheetJobsEditor entry={openEntry} onAdd={addTimesheetJob} onRemove={removeTimesheetJob} />
            </div>
          )}

          {/* Add a missed day */}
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

          {/* Past entries */}
          <div className="rounded-lg p-5 mb-8" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
            <h2 className="font-display text-sm font-bold uppercase tracking-wide mb-1">{t('checkMyHours')}</h2>
            <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>
              {t('checkMyHoursHelp')}
            </p>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <label className="block">
                <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>{t('from')}</span>
                <input
                  type="date"
                  value={mySummaryStart}
                  onChange={(e) => setMySummaryStart(e.target.value)}
                  className="w-full rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2"
                  style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                />
              </label>
              <label className="block">
                <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>{t('to')}</span>
                <input
                  type="date"
                  value={mySummaryEnd}
                  onChange={(e) => setMySummaryEnd(e.target.value)}
                  className="w-full rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2"
                  style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                />
              </label>
            </div>
            {mySummaryStart && mySummaryEnd ? (
              <p className="font-display text-xl font-bold" style={{ color: COLORS.accent }}>
                {fmtHoursDays(
                  myEntries
                    .filter((e) => e.date >= mySummaryStart && e.date <= mySummaryEnd)
                    .reduce((sum, e) => sum + entryHours(e), 0),
                  myEntries
                    .filter((e) => e.date >= mySummaryStart && e.date <= mySummaryEnd)
                    .reduce((sum, e) => sum + cookDaysOf(e), 0)
                )}
              </p>
            ) : (
              <p className="text-sm" style={{ color: COLORS.line }}>{t('pickBothDates')}</p>
            )}
          </div>

          <h2 className="font-display text-lg font-semibold uppercase tracking-wide mb-4">Your recent shifts</h2>
          {myEntries.length === 0 ? (
            <p className="text-sm" style={{ color: COLORS.line }}>No shifts logged yet.</p>
          ) : (
            <div className="space-y-3">
              {myEntries.map((entry) => (
                <TimesheetEntryCard
                  key={entry.id}
                  entry={entry}
                  locked={isDayLocked(entry.date)}
                  canEdit={isAdmin || !isDayLocked(entry.date)}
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
          )}
        </div>
      </div>
    );
}
