// Extracted from App — renders the shift screen.
// App still owns every piece of state; values arrive through the ctx prop.
function ShiftScreen({ ctx }) {
  const { todaysJobChoice, jobTypeForValue, jobTypeFor, currentMechanic, assignedUnitFor, showPreTripForm, units, unitTypes, preTripTrailerOnly, unitPlates, setShowPreTripForm, setPreTripTrailerOnly, submitPreTripInspection, showInspectionMode, driverLogs, preTripInspections, setShowInspectionMode, driverDocuments, permitRenewalStatus, setScreen, todayStr, timesheets, openEntry, cookDate, cookNotes, showSidebar, setShowSidebar, isForeman, isAdmin, isSafety, productionShifts, setExpandedAdmin, setCurrentMechanic, t, cookFixOut, setCookFixOut, cookClockOut, receipts, savingReceipt, submitReceipt, setCookDate, setCookNotes, setCookMsg, timeClockActionPending, saveCookDay, cookMsg, openProductionShift, usesShiftScreen, admins, hasBoardAccess, altListFor, trainingMatrix, setTrainingMatrixExpanded, setEditingTrainingPersonId, isDayLocked, patchOneProductionShift, needsExtraAnswer, dayExtraTasks, checkClockInMatchesLog, endMachineTrack, checkingShift, hasAltRole, setUnitPicker, startProductionShift, unitPickerNode, patchOpenProductionShift, startDowntime, endDowntime, downtimeActionPending, mechanics, reportDeficiency, roleFor, MACHINE_TYPE_LABELS, blocks, newBlockText, setNewBlockText, addBlock, setShowSwitchBlock, addExtraTask, removeExtraTask, editExtraTask, altOptionsFor, setShowSwitchMachine, attemptProductionClockOut, showSwitchBlock, quickSwitchBlock, newSwitchBlockText, setNewSwitchBlockText, showSwitchMachine, quickSwitchMachine, samsaraDiagnostics, openDriverLog, myHomeTerminal, savePlateForUnit, saveMyHomeTerminal, startDriverLog, addDriverStatusChange, endDriverLog, updateDriverStatusChange, hasValidInspection, latestInspectionFor, openPreTripForm, addDriverDocument, deleteDriverDocument, renameDriverDocument, uploadingDriverDoc, driverLogApprovals, updateDriverLog, addMissedStatusChange, removeDriverStatusChange, backfillOffDutyDriverLogs, showProductionClockOutReview, pendingSwitchMachine, confirmMachineSwitch, confirmProductionClockOut, setShowProductionClockOutReview, setPendingSwitchMachine, showAddMissedDay, selfMissedDayProps, setShowAddMissedDay, campStateRef, addManualEntry, editingShiftId, setEditingShiftId, updateProductionShift, deleteProductionShift } = ctx;
const effectiveJobType = todaysJobChoice ? jobTypeForValue(todaysJobChoice) : jobTypeFor(currentMechanic);
    const effectiveUnit = todaysJobChoice ? (todaysJobChoice === '__mechanic__' ? '' : todaysJobChoice) : assignedUnitFor(currentMechanic);

    if (showPreTripForm) {
      return (
        <PreTripInspectionForm
          driver={currentMechanic}
          truckUnitName={effectiveUnit}
          units={units}
          unitTypes={unitTypes}
          trailerOnly={preTripTrailerOnly}
          unitPlates={unitPlates}
          onCancel={() => { setShowPreTripForm(false); setPreTripTrailerOnly(false); }}
          onSubmit={async (unitsData, signature) => {
            await submitPreTripInspection(unitsData, signature);
            setShowPreTripForm(false);
            setPreTripTrailerOnly(false);
          }}
        />
      );
    }

    if (showInspectionMode) {
      return (
        <InspectionModeScreen
          driver={currentMechanic}
          allLogs={driverLogs}
          preTrips={preTripInspections}
          unitPlates={unitPlates}
          onExit={() => setShowInspectionMode(false)}
          documents={driverDocuments}
          renewalStatus={permitRenewalStatus}
        />
      );
    }

    // Mechanics get the exact same screen they've always had — this just
    // hands off to it, using the same redirect pattern already used
    // elsewhere in this file (e.g. Order Detail when an order isn't found).
    if (effectiveJobType === 'mechanic') {
      setScreen('timeclock');
      return null;
    }

    // Cooks: a plain clock in / clock out screen. Several punches a day are
    // fine; pay (day or half day) is worked out in Admin → Cook Pay, so no
    // dollar amounts are shown here.
    if (effectiveJobType === 'cook') {
      const today = todayStr();
      const myCookEntries = timesheets
        .filter((t) => t.mechanic === currentMechanic && t.clockIn)
        .sort((a, b) => new Date(b.clockIn) - new Date(a.clockIn));
      const todays = myCookEntries.filter((t) => localDateFromIso(t.clockIn) === today).slice().reverse();
      const todayMs = todays.reduce((sum, t) => sum + (t.clockOut ? Math.max(0, new Date(t.clockOut) - new Date(t.clockIn)) : 0), 0);
      const staleOpen = openEntry && localDateFromIso(openEntry.clockIn) !== today;
      const recentDays = [];
      myCookEntries.filter((t) => t.clockOut).forEach((t) => {
        const d = t.dayType ? t.date : localDateFromIso(t.clockIn);
        if (!t.dayType && d === today) return;
        let row = recentDays.find((r) => r.date === d);
        if (!row) { row = { date: d, ms: 0, punches: [] }; recentDays.push(row); }
        if (t.dayType) { row.dayInfo = cookDayInfo(t); row.notes = t.notes || ''; }
        else row.ms += Math.max(0, new Date(t.clockOut) - new Date(t.clockIn));
        row.punches.push(t);
      });
      recentDays.sort((x, y) => y.date.localeCompare(x.date));
      const cookExisting = myCookEntries.find((t) => t.dayType && t.date === cookDate) || null;
      const cookNotesShown = cookNotes !== null ? cookNotes : (cookExisting ? (cookExisting.notes || '') : '');
      return (
        <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
          {FONT_STYLE}
          <SidebarMenu
            show={showSidebar}
            onClose={() => setShowSidebar(false)}
            mechanic={currentMechanic}
            isProduction={true}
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
          <div className="max-w-lg mx-auto">
            <div className="flex items-center justify-between mb-8">
              <div>
                <p className="font-display text-xs uppercase mb-1" style={{ color: COLORS.accent, letterSpacing: '0.3em' }}>Harder Contracting</p>
                <h1 className="font-display text-2xl font-bold">🍳 Time Clock</h1>
              </div>
              <button onClick={() => setShowSidebar(true)} className="text-3xl leading-none px-3 py-2 rounded-lg" style={{ color: COLORS.accent, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>☰</button>
            </div>

            {staleOpen && (
              <div className="rounded-lg p-4 mb-5" style={{ background: COLORS.surface, border: `2px solid ${COLORS.accent}` }}>
                <p className="text-sm font-semibold mb-1">⚠ You never clocked out on {fmtDate(openEntry.clockIn)}</p>
                <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>You clocked in at {fmtTime(openEntry.clockIn)}. Enter when you actually finished, then clock in again if you're working now.</p>
                <input
                  type="datetime-local"
                  value={cookFixOut}
                  min={openEntry.clockIn ? localDateStr(new Date(openEntry.clockIn)) + 'T' + String(new Date(openEntry.clockIn).getHours()).padStart(2, '0') + ':' + String(new Date(openEntry.clockIn).getMinutes()).padStart(2, '0') : undefined}
                  onChange={(e) => setCookFixOut(e.target.value)}
                  className="w-full rounded-lg px-3 py-2 text-sm mb-3"
                  style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                />
                <Btn
                  onClick={() => {
                    const d = cookFixOut ? new Date(cookFixOut) : null;
                    if (!d || isNaN(d) || d < new Date(openEntry.clockIn) || d > new Date()) { alert('Pick a clock-out time after you clocked in and not in the future.'); return; }
                    cookClockOut(d.toISOString());
                  }}
                >Save clock-out</Btn>
              </div>
            )}

            <ReceiptCard employee={currentMechanic} receipts={receipts} saving={savingReceipt} onSubmit={submitReceipt} />
            {!openEntry ? (
              <div className="rounded-lg p-5 mb-5" style={{ background: COLORS.surface, border: `2px solid ${COLORS.accent}` }}>
                <label className="block mb-3">
                  <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Day</span>
                  <input type="date" value={cookDate} max={todayStr()} onChange={(e) => { setCookDate(e.target.value); setCookNotes(null); setCookMsg(''); }} className="w-full rounded-lg px-3 py-2 text-sm font-mono" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
                </label>
                {cookExisting && <p className="text-xs mb-2" style={{ color: COLORS.accent }}>Already saved: {cookDayInfo(cookExisting).label}. Tap a button to change it.</p>}
                <label className="block mb-3">
                  <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>What work did you do? (optional)</span>
                  <textarea value={cookNotesShown} onChange={(e) => { setCookNotes(e.target.value); setCookMsg(''); }} rows={3} className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {COOK_DAY_TYPES.map((d) => (
                    <button key={d.key} type="button" disabled={timeClockActionPending} onClick={() => saveCookDay(cookDate, d.key, cookNotesShown)} className="rounded-lg py-4 text-sm font-semibold" style={{ background: cookExisting && cookExisting.dayType === d.key ? COLORS.accent : COLORS.surfaceRaised, color: cookExisting && cookExisting.dayType === d.key ? '#1B1F19' : COLORS.ink, border: `1px solid ${COLORS.line}`, opacity: timeClockActionPending ? 0.5 : 1 }}>{d.label}</button>
                  ))}
                </div>
                {cookMsg && <p className="text-sm mt-3" style={{ color: cookMsg.startsWith('Saved') ? COLORS.done : '#E07A5F' }}>{cookMsg}</p>}
              </div>
            ) : !staleOpen && (
              <div className="rounded-lg p-6 text-center mb-5" style={{ background: COLORS.surface, border: `2px solid ${COLORS.accent}` }}>
                <p className="text-xs uppercase tracking-wide" style={{ color: COLORS.inkDim }}>Old clock-in still open since</p>
                <p className="font-display text-2xl font-bold mb-5">{fmtTime(openEntry.clockIn)}</p>
                <Btn onClick={() => cookClockOut()} disabled={timeClockActionPending}>Clock Out</Btn>
              </div>
            )}

            {recentDays.length > 0 && (
              <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
                <p className="font-display font-semibold text-sm uppercase tracking-wide mb-2">Recent days</p>
                {recentDays.slice(0, 14).map((r) => (
                  <button key={r.date} type="button" onClick={() => { if (r.dayInfo) { setCookDate(r.date); setCookNotes(null); setCookMsg(''); window.scrollTo(0, 0); } }} className="w-full text-left py-1.5 text-sm" style={{ borderTop: `1px solid ${COLORS.line}` }}>
                    <span className="flex items-center justify-between">
                      <span>{new Date(r.date + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                      <span style={{ color: COLORS.inkDim }}>{r.dayInfo ? r.dayInfo.label : fmtHours(r.ms / 3600000)}</span>
                    </span>
                    {r.notes ? <span className="block text-xs" style={{ color: COLORS.inkDim }}>{r.notes}</span> : null}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      );
    }

    const activeType = openProductionShift ? machineType(openProductionShift.machine, unitTypes) : machineType(effectiveUnit, unitTypes);
    const myProductionShifts = productionShifts
      .filter((s) => s.employee === currentMechanic && s.end)
      .sort((a, b) => b.end.localeCompare(a.end))
      .slice(0, 10);

    return (
      <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
        {FONT_STYLE}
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
        <div className="max-w-lg mx-auto">
          <div className="flex items-center justify-between mb-8">
            <div>
              <p className="font-display text-xs uppercase mb-1" style={{ color: COLORS.accent, letterSpacing: '0.3em' }}>Harder Contracting</p>
              <h1 className="font-display text-2xl font-bold">Shift</h1>
            </div>
            <button onClick={() => setShowSidebar(true)} className="text-3xl leading-none px-3 py-2 rounded-lg" style={{ color: COLORS.accent, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>☰</button>
          </div>

          {isSafety && (
            <TrainingMatrixAlertBanner
              trainingMatrix={trainingMatrix}
              onOpen={() => { setScreen('safety'); setTrainingMatrixExpanded(true); setEditingTrainingPersonId(null); }}
            />
          )}

          <ReceiptCard employee={currentMechanic} receipts={receipts} saving={savingReceipt} onSubmit={submitReceipt} />
          <UnfinishedNumbersBanner
            shifts={productionShifts.filter((sh) => sh.employee === currentMechanic && sh.end && sh.start && !isDayLocked(localDateFromIso(sh.start)) && missingProductionFields(sh, unitTypes).length > 0)}
            unitTypes={unitTypes}
            onSave={patchOneProductionShift}
          />
          <BankedHoursCard
            shifts={productionShifts.filter((sh) => sh.employee === currentMechanic)}
            onAdd={(target, hrs) => patchOneProductionShift(target.id, { bankedIn: [...(target.bankedIn || []), { hours: hrs, at: new Date().toISOString() }] })}
          />
          {openProductionShift && hoursOpenSince(openProductionShift.start) > STALE_OPEN_HOURS && (
            <StaleShiftBox
              startIso={openProductionShift.start}
              title={'You never ended your shift on ' + fmtDate(openProductionShift.start)}
              shift={openProductionShift}
              extraAsk={needsExtraAnswer(openProductionShift) ? dayExtraTasks(openProductionShift) : null}
              onSave={async (iso, extraFields) => {
                const blank = blankProductionFields(openProductionShift, unitTypes);
                if (blank.length) { alert(productionNumbersMessage(blank)); return; }
                if (!(await checkClockInMatchesLog(openProductionShift))) return;
                if (shiftIsCapped(openProductionShift.machine) && shiftRawHours({ ...openProductionShift, end: iso }) > SHIFT_MAX_HOURS) {
                  alert(`That's more than ${SHIFT_MAX_HOURS} hours. Timesheets can't go over ${SHIFT_MAX_HOURS} hours, so enter the time you actually finished.`);
                  return;
                }
                await patchOneProductionShift(openProductionShift.id, { end: iso, ...extraFields });
                if (TRACK_ELIGIBLE_TYPES.includes(machineType(openProductionShift.machine, unitTypes))) await endMachineTrack('productionShift', openProductionShift.id);
              }}
            />
          )}
          {!openProductionShift ? (
            <div className="rounded-lg p-8 text-center" style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}` }}>
              <p className="text-base mb-5" style={{ color: COLORS.inkDim }}>{checkingShift ? 'Checking your shift…' : 'Not clocked in'}</p>
              <Btn onClick={() => (hasAltRole(currentMechanic) ? setUnitPicker(true) : startProductionShift(effectiveUnit || undefined))} disabled={checkingShift}>Clock In</Btn>
              {unitPickerNode}
            </div>
          ) : (
            <React.Fragment>
              <div className="rounded-lg p-4 mb-5 flex items-center justify-between" style={{ background: COLORS.surface, border: `2px solid ${COLORS.accent}` }}>
                <div>
                  <p className="text-xs uppercase tracking-wide" style={{ color: COLORS.inkDim }}>On shift since</p>
                  <p className="font-display text-lg font-bold">{fmtTime(openProductionShift.start)}</p>
                  {openProductionShift.lunchStart && openProductionShift.lunchEnd && (
                    <p className="text-xs font-mono" style={{ color: COLORS.inkDim }}>{t('breakLabel')}: {fmtTime(openProductionShift.lunchStart)} – {fmtTime(openProductionShift.lunchEnd)}</p>
                  )}
                </div>
                {!openProductionShift.lunchStart && (
                  <Btn variant="ghost" onClick={() => patchOpenProductionShift({ lunchStart: new Date().toISOString() })}>{t('startBreak')}</Btn>
                )}
              </div>
              {openProductionShift.lunchStart && !openProductionShift.lunchEnd && (
                <div className="rounded-lg p-4 mb-5 text-center" style={{ background: COLORS.surface, border: `2px solid ${COLORS.progress}` }}>
                  <p className="text-sm mb-3" style={{ color: COLORS.progress }}>{t('onBreakSince')} {fmtTime(openProductionShift.lunchStart)}</p>
                  <Btn onClick={() => patchOpenProductionShift({ lunchEnd: new Date().toISOString() })}>{t('endBreak')}</Btn>
                </div>
              )}
              {/* Report downtime lives right under the shift header so it's
                  reachable without scrolling past every field. */}
              <div className="mb-5 -mt-2">
                <DowntimeButton
                  activeDowntime={(openProductionShift.downtimeLog || []).find((d) => !d.end)}
                  onStart={startDowntime}
                  onEnd={endDowntime}
                  actionPending={downtimeActionPending}
                  crewOptions={mechanics.filter((m) => m && jobTypeFor(m) === 'mechanic').sort((a, b) => a.localeCompare(b))}
                  currentName={currentMechanic}
                />
                <DeficiencyButton onSubmit={reportDeficiency} />
              </div>

              <Section label="Machine">
                {roleFor(currentMechanic) === 'employee' ? (
                  <div className="rounded-lg px-4 py-2.5 text-base font-semibold" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}>
                    🚜 {openProductionShift.machine}
                  </div>
                ) : (
                  <Select value={openProductionShift.machine} onChange={(e) => patchOpenProductionShift({ machine: e.target.value })}>
                    {units.filter((u) => u && MACHINE_TYPE_LABELS[unitTypes[slugForUnit(u)]]).map((u) => <option key={u} value={u}>{u}</option>)}
                  </Select>
                )}
              </Section>

              {activeType === 'grader' && (() => {
                const rows = openProductionShift.graderBlocks || [];
                const setRows = (next) => patchOpenProductionShift(graderPatch(openProductionShift, next));
                const workedNow = Math.max(0, (Date.now() - new Date(openProductionShift.start)) / 3600000 - shiftBreakHours(openProductionShift, new Date().toISOString()));
                return (
                  <Section label="Blocks worked (billable)">
                    {rows.map((r) => (
                      <div key={r.id} className="flex gap-2 mb-2 items-center">
                        <Select value={r.block} onChange={(e) => setRows(rows.map((x) => (x.id === r.id ? { ...x, block: e.target.value } : x)))} className="flex-1">
                          <option value="" disabled>Select block…</option>
                          {blocks.map((b) => <option key={b} value={b}>{b}</option>)}
                          <option value={GRADER_CAMP}>{GRADER_CAMP}</option>
                        </Select>
                        <TextInput type="number" inputMode="decimal" placeholder="Hours" value={r.hours} onChange={(e) => setRows(rows.map((x) => (x.id === r.id ? { ...x, hours: e.target.value } : x)))} style={{ width: 84 }} />
                        <button type="button" onClick={() => setRows(rows.filter((x) => x.id !== r.id))} className="text-xl px-1" style={{ color: COLORS.inkDim }} aria-label="Remove block">✕</button>
                      </div>
                    ))}
                    <Btn variant="ghost" onClick={() => setRows([...rows, { id: uid(), block: '', hours: '' }])} className="w-full">+ Add a block</Btn>
                    <div className="flex gap-2 mt-2">
                      <TextInput value={newBlockText} onChange={(e) => setNewBlockText(e.target.value)} placeholder="Add new block, e.g. 40-A" className="flex-1" />
                      <Btn onClick={async () => { const nb = newBlockText.trim(); await addBlock(nb); setRows([...rows, { id: uid(), block: nb, hours: '' }]); setNewBlockText(''); }} disabled={!newBlockText.trim()}>Add</Btn>
                    </div>
                    <p className="text-xs mt-2" style={{ color: COLORS.inkDim }}>Blocks add up to {graderRowsTotal(rows).toFixed(2).replace(/\.?0+$/, '') || '0'} h. Shift so far: {workedNow.toFixed(2).replace(/\.?0+$/, '') || '0'} h. They have to match when you clock out.</p>
                  </Section>
                );
              })()}

              {activeType !== 'fuel' && activeType !== 'winch' && activeType !== 'grader' && (
                <Section label="Block number">
                  <div className="flex gap-2">
                    <Select value={openProductionShift.block} onChange={(e) => patchOpenProductionShift({ block: e.target.value })} className="flex-1">
                      <option value="" disabled>Select block…</option>
                      {blocks.map((b) => <option key={b} value={b}>{b}</option>)}
                    </Select>
                  </div>
                  <div className="flex gap-2 mt-2">
                    <TextInput value={newBlockText} onChange={(e) => setNewBlockText(e.target.value)} placeholder="Add new block, e.g. 40-A" className="flex-1" />
                    <Btn onClick={async () => { await addBlock(newBlockText); patchOpenProductionShift({ block: newBlockText.trim() }); setNewBlockText(''); }} disabled={!newBlockText.trim()}>Add</Btn>
                  </div>
                  <Btn variant="ghost" onClick={() => { if (openProductionShift.lunchStart && !openProductionShift.lunchEnd) { alert('End your break first.'); return; } if (!openProductionShift.block) { alert('Pick this block first, then switch to the next one.'); return; } setShowSwitchBlock(true); }} className="w-full mt-2">Switch Block</Btn>
                </Section>
              )}

              {activeType !== 'crawler' && activeType !== 'grader' && activeType !== 'winch' && activeType !== 'fuel' && (
                <Section label="Machine hours">
                  <div className="grid grid-cols-2 gap-3">
                    <TextInput type="number" inputMode="decimal" placeholder="Machine hours start" value={openProductionShift.startHours} onChange={(e) => patchOpenProductionShift({ startHours: e.target.value, startHoursAuto: false })} />
                    <TextInput type="number" inputMode="decimal" placeholder="Stop — fills in at clock-out" value={openProductionShift.endHours} onChange={(e) => patchOpenProductionShift({ endHours: e.target.value, endHoursAuto: false })} />
                  </div>
                </Section>
              )}

              {activeType === 'buncher' && (
                <Section label="Tree count (end of shift)">
                  <TextInput type="number" inputMode="numeric" placeholder="0" value={openProductionShift.trees} onChange={(e) => patchOpenProductionShift({ trees: e.target.value })} />
                </Section>
              )}
              {(activeType === 'skidder' || activeType === 'processor') && (
                <Section label="Production count (end of shift)">
                  <div className="grid grid-cols-2 gap-3">
                    <TextInput type="number" inputMode="numeric" placeholder="Spruce" value={openProductionShift.spruce} onChange={(e) => patchOpenProductionShift({ spruce: e.target.value })} />
                    <TextInput type="number" inputMode="numeric" placeholder="Aspen" value={openProductionShift.aspen} onChange={(e) => patchOpenProductionShift({ aspen: e.target.value })} />
                  </div>
                </Section>
              )}
              {activeType === 'loader' && (
                <Section label="Load count (end of shift)">
                  <div className="grid grid-cols-2 gap-3">
                    <TextInput type="number" inputMode="numeric" placeholder="Loads" value={openProductionShift.loadCount} onChange={(e) => patchOpenProductionShift({ loadCount: e.target.value })} />
                    <TextInput type="number" inputMode="numeric" placeholder="Top piles" value={openProductionShift.topPileCount} onChange={(e) => patchOpenProductionShift({ topPileCount: e.target.value })} />
                  </div>
                </Section>
              )}
              {activeType === 'fuel' && (
                <Section label="Fuel delivery log">
                  <div className="space-y-2">
                    {units.filter((u) => u && MACHINE_TYPE_LABELS[unitTypes[slugForUnit(u)]] && unitTypes[slugForUnit(u)] !== 'fuel').map((u) => (
                      <div key={u} className="rounded-lg p-3 flex items-center justify-between" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
                        <span className="text-sm">{u}</span>
                        <div className="flex items-center gap-2">
                          <input
                            type="number" inputMode="decimal" placeholder="0"
                            value={((openProductionShift.fuelLog || {})[u] || [''])[0] || ''}
                            onChange={(e) => patchOpenProductionShift({ fuelLog: { ...openProductionShift.fuelLog, [u]: [e.target.value] } })}
                            className="w-20 rounded-lg px-2 py-1.5 text-sm text-right font-mono focus:outline-none focus:ring-2"
                            style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                          />
                          <span className="text-xs" style={{ color: COLORS.inkDim }}>L</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </Section>
              )}

              {activeType !== 'grader' && <ExtraTasksEditor shift={openProductionShift} onAdd={addExtraTask} onRemove={removeExtraTask} onEdit={editExtraTask} />}

              <Section label="Notes">
                <textarea
                  value={openProductionShift.notes}
                  onChange={(e) => patchOpenProductionShift({ notes: e.target.value })}
                  placeholder="Anything else worth logging…"
                  rows={3}
                  className="w-full rounded-lg px-4 py-2.5 text-base focus:outline-none focus:ring-2 resize-none"
                  style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                />
              </Section>

              <div className="mt-6 flex gap-2" style={openProductionShift.lunchStart && !openProductionShift.lunchEnd ? { display: 'none' } : undefined}>
                {altOptionsFor(currentMechanic).length > 1 && (
                  <Btn variant="ghost" onClick={() => setShowSwitchMachine(true)} className="flex-1">🔄 Switch Machine</Btn>
                )}
                <Btn onClick={attemptProductionClockOut} className="flex-1">Clock Out</Btn>
              </div>
              {showSwitchBlock && (
                <div style={{ position: 'fixed', inset: 0, zIndex: 150, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'flex-end' }} onClick={() => setShowSwitchBlock(false)}>
                  <div className="w-full p-5" style={{ background: COLORS.bg, borderRadius: '16px 16px 0 0', border: `2px solid ${COLORS.line}`, borderBottom: 'none', maxHeight: '80vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
                    <h2 className="font-display text-lg font-bold mb-1">Switch block</h2>
                    <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>
                      Moving from block {openProductionShift.block}. Switches right away: this block keeps its own hours, trees, loads and piles, and the new block starts its own. Still one timesheet — you sign once when you clock out.</p>
                    <div className="space-y-2 mb-3">
                      {(blocks || []).filter((b) => b !== openProductionShift.block).map((b) => (
                        <button key={b} onClick={() => quickSwitchBlock(b)} className="w-full text-left rounded-lg p-3 font-display font-semibold" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}>{b}</button>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <TextInput value={newSwitchBlockText} onChange={(e) => setNewSwitchBlockText(e.target.value)} placeholder="Or a new block, e.g. 40-A" className="flex-1" />
                      <Btn onClick={() => quickSwitchBlock(newSwitchBlockText)} disabled={!newSwitchBlockText.trim()}>Switch</Btn>
                    </div>
                    <button onClick={() => setShowSwitchBlock(false)} className="text-xs underline mt-3 block" style={{ color: COLORS.inkDim }}>Cancel</button>
                  </div>
                </div>
              )}
              {showSwitchMachine && (
                <div style={{ position: 'fixed', inset: 0, zIndex: 150, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'flex-end' }} onClick={() => setShowSwitchMachine(false)}>
                  <div className="w-full p-5" style={{ background: COLORS.bg, borderRadius: '16px 16px 0 0', border: `2px solid ${COLORS.line}`, borderBottom: 'none' }} onClick={(e) => e.stopPropagation()}>
                    <h2 className="font-display text-lg font-bold mb-1">Switch machine</h2>
                    <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>
                      Switches right away and keeps everything on today's one timesheet. This machine's numbers and block stay with it, and the new machine starts its own. You sign once when you clock out.</p>
                    <div className="space-y-2">
                      {altOptionsFor(currentMechanic).filter((opt) => opt.value !== '__mechanic__' && opt.value !== openProductionShift.machine).map((opt) => (
                        <button
                          key={opt.value}
                          onClick={() => quickSwitchMachine(opt.value)}
                          className="w-full text-left rounded-lg p-3 font-display font-semibold"
                          style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <button onClick={() => setShowSwitchMachine(false)} className="text-xs underline mt-3 block" style={{ color: COLORS.inkDim }}>Cancel</button>
                  </div>
                </div>
              )}
            </React.Fragment>
          )}

          {activeType === 'winch' && (
            <DriverLogSection
              liveOdometer={(() => { const d = samsaraDiagnostics[slugForUnit(effectiveUnit)]; const k = d && d.odometerKm != null ? Math.round(parseFloat(d.odometerKm)) : NaN; return isNaN(k) ? null : k; })()}
              driver={currentMechanic}
              unitName={openDriverLog ? (openDriverLog.unit || effectiveUnit) : effectiveUnit}
              plate={openDriverLog && openDriverLog.plate != null ? openDriverLog.plate : ((unitPlates || {})[slugForUnit(openDriverLog ? (openDriverLog.unit || effectiveUnit) : effectiveUnit)] || '')}
              homeTerminal={openDriverLog && openDriverLog.homeTerminal ? openDriverLog.homeTerminal : myHomeTerminal}
              trailers={openDriverLog ? trailersForLog(openDriverLog, driverLogs, preTripInspections, unitPlates) : []}
              onSavePlate={savePlateForUnit}
              onSaveHome={saveMyHomeTerminal}
              openLog={openDriverLog}
              allLogs={driverLogs}
              onStart={(odo) => startDriverLog(odo, effectiveUnit)}
              onAddStatus={addDriverStatusChange}
              onEnd={endDriverLog}
              onUpdateStatusChange={updateDriverStatusChange}
              hasValidInspection={hasValidInspection(effectiveUnit, currentMechanic)}
              inspectionHoursRemaining={(() => {
                const latest = latestInspectionFor(effectiveUnit, currentMechanic);
                if (!latest) return null;
                const elapsedHrs = (Date.now() - new Date(latest.time).getTime()) / (1000 * 60 * 60);
                return 24 - elapsedHrs;
              })()}
              onOpenPreTrip={openPreTripForm}
              onOpenTrailerPreTrip={() => openPreTripForm(true)}
              onOpenInspectionMode={() => setShowInspectionMode(true)}
              isAdmin={isAdmin}
              documents={driverDocuments}
              onAddDocument={addDriverDocument}
              onDeleteDocument={deleteDriverDocument}
              onRenameDocument={renameDriverDocument}
              uploadingDocument={uploadingDriverDoc}
              renewalStatus={permitRenewalStatus}
            />
          )}

          {activeType === 'winch' && (
            <DriverRecentLogsSection
              driver={currentMechanic}
              allLogs={driverLogs}
              preTrips={preTripInspections}
              unitPlates={unitPlates}
              driverApprovals={driverLogApprovals}
              onSaveLog={updateDriverLog}
              onAddMissed={addMissedStatusChange}
              onUpdateChange={updateDriverStatusChange}
              onRemoveChange={removeDriverStatusChange}
              onBackfillOffDuty={backfillOffDutyDriverLogs}
            />
          )}

          <ProductionClockOutReviewOverlay
            askExtra={needsExtraAnswer(openProductionShift)}
            dayTasks={dayExtraTasks(openProductionShift)}
            show={showProductionClockOutReview}
            shift={openProductionShift}
            mechanic={currentMechanic}
            unitTypes={unitTypes}
            isSwitch={!!pendingSwitchMachine}
            onConfirm={pendingSwitchMachine ? confirmMachineSwitch : confirmProductionClockOut}
            onCancel={() => { setShowProductionClockOutReview(false); setPendingSwitchMachine(null); }}
          />

          {/* Camp iPad: enter a whole finished shift after the fact (no phone in the bush) */}
          {isCampIpad() && !openProductionShift && (showAddMissedDay ? (
            <AddMissedDayForm
              t={t}
              defaultMechanic={currentMechanic}
              {...selfMissedDayProps(() => { setShowAddMissedDay(false); campStateRef.current.quick = true; })}
              onSubmit={async (mechanicName, date, ci, co, ls, le, setError, jobs) => {
                if (isDayLocked(date)) { setError("That day is locked (more than 7 days ago) — ask admin to add this one for you."); return; }
                await addManualEntry(currentMechanic, date, ci, co, ls, le, jobs);
                setShowAddMissedDay(false);
                campStateRef.current.quick = true;
              }}
              onCancel={() => setShowAddMissedDay(false)}
            />
          ) : (
            <button
              onClick={() => setShowAddMissedDay(true)}
              className="w-full text-center text-sm font-display uppercase tracking-wide mb-6 py-3 rounded-lg"
              style={{ color: COLORS.accent, background: COLORS.surface, border: `2px dashed ${COLORS.accent}` }}
            >
              + Enter a shift I already finished
            </button>
          ))}

          <ProductionShiftHistory
            shifts={myProductionShifts}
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
        </div>
      </div>
    );
}
