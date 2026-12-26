// Extracted from App — renders the admin screen.
// App still owns every piece of state; values arrive through the ctx prop.
function AdminScreen({ ctx }) {
  const { isAdmin, isForeman, isSafety, setScreen, landingScreenFor, currentMechanic, timesheets, tsFilterMechanic, tsFilterStart, tsFilterEnd, productionShifts, todayStr, tsWeekOffset, groupedEmployees, unitTypes, MACHINE_TYPE_LABELS, units, driverLogWeekOffset, driverLogs, preTripInspections, isOnline, pendingWriteCount, lowVoltageUnits, approvalChangedCount, openApprovalsPage, screen, approvalItems, oilBannerUnits, showSidebar, setShowSidebar, usesShiftScreen, jobTypeFor, admins, hasBoardAccess, todaysJobChoice, altListFor, setExpandedAdmin, setCurrentMechanic, t, trainingMatrix, setTrainingMatrixExpanded, setEditingTrainingPersonId, expandedAdmin, inviteNameDraft, setInviteNameDraft, inviteEmailDraft, setInviteEmailDraft, inviteRoleDraft, setInviteRoleDraft, addingUnitAtInvite, inviteUnitDraft, setAddingUnitAtInvite, setInviteUnitDraft, groupedUnitOptions, newInviteUnitName, setNewInviteUnitName, newInviteUnitType, setNewInviteUnitType, SUPPORT_TYPE_LABELS, inviteTrainingDraft, setInviteTrainingDraft, setGeneratingInvite, persistMeta, mechanics, generateInvite, setGeneratedInviteLink, generatingInvite, generatedInviteLink, boardAccess, boardDraft, boardByDefault, setBoardDraft, boardSaveFailed, expandedEmployee, setExpandedEmployee, roleFor, setRoleFor, assignedUnitFor, setAssignedUnit, setAltJobsDropdownOpen, altJobsDropdownOpen, toggleAltAssignedUnit, mechanicEmails, pendingRequiredTrainingFor, skipRequiredTraining, setEditingTrainingFor, editingTrainingFor, assignedTraining, toggleAssignedTraining, showRemoveConfirm, removeMechanic, setShowRemoveConfirm, authMigrated, clearAuthMigration, setEditingScheduleFor, editingScheduleFor, mechanicSchedules, sinceLabel, setShowTimesheetMigration, setTsWeekOffset, approvalPendingCount, showAddMissedDayAdmin, blocks, addManualEntry, setShowAddMissedDayAdmin, addManualProductionShift, patchOneTimesheetEntry, saveOneTimesheetEntry, setTsFilterMechanic, setTsFilterStart, setTsFilterEnd, exportTimesheetsFullMonth, olderButton, editingEntryId, setEditingEntryId, updateTimesheetEntry, deleteTimesheetEntry, addTimesheetJob, removeTimesheetJob, editingShiftId, setEditingShiftId, updateProductionShift, deleteProductionShift, driverDocuments, permitRenewalStatus, addDriverDocument, deleteDriverDocument, renameDriverDocument, uploadingDriverDoc, removeDriverEntirely, setDriverLogWeekOffset, expandedDriverFolder, setExpandedDriverFolder, unitPlates, editingDriverLogId, adminCloseDriverLog, adminSplitDriverLog, updateDriverLog, setEditingDriverLogId, deleteDriverLog, addMissedStatusChange, updateDriverStatusChange, removeDriverStatusChange, approvalStateById, expandedPreTripUnitFolder, setExpandedPreTripUnitFolder, expandedPreTripId, setExpandedPreTripId, deletePreTripInspection, productionSettings, persistProductionSettings, showTimesheetMigration } = ctx;
if (!isAdmin && !isForeman && !isSafety) {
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

    // The Safety Coordinator gets the same Admin screen as an admin. Not included: GPS machine tracks (those live on the Maps screen, still admin-only), changing roles, and removing employees.
    const adminAccess = isAdmin || isSafety;

    const filtered = timesheets.filter((t) => {
      if (tsFilterMechanic && t.mechanic !== tsFilterMechanic) return false;
      if (tsFilterStart && t.date < tsFilterStart) return false;
      if (tsFilterEnd && t.date > tsFilterEnd) return false;
      return true;
    });
    // Still-open shifts (clocked in, not yet out) used to be excluded here
    // entirely — that made an in-progress shift invisible in "All Shifts"
    // even though "Clocked In Now" showed the person as on the clock, which
    // looked like the shift (and its timesheet) simply didn't exist. Now an
    // open shift is bucketed by its start date instead of its (nonexistent)
    // end date, so it shows up right away and can be reviewed/edited —
    // e.g. to fix a bad start time — without waiting for it to be closed out.
    const filteredProduction = productionShifts.filter((s) => {
      const d = localDateFromIso(s.start || s.end);
      if (tsFilterMechanic && s.employee !== tsFilterMechanic) return false;
      if (tsFilterStart && d < tsFilterStart) return false;
      if (tsFilterEnd && d > tsFilterEnd) return false;
      return true;
    });
    const totalsByMechanic = {};
    const daysByMechanic = {};
    filtered.forEach((e) => { totalsByMechanic[e.mechanic] = (totalsByMechanic[e.mechanic] || 0) + entryHours(e); if (cookDaysOf(e)) daysByMechanic[e.mechanic] = (daysByMechanic[e.mechanic] || 0) + cookDaysOf(e); });
    const groupedByMechanic = {};
    filtered.forEach((e) => {
      if (!groupedByMechanic[e.mechanic]) groupedByMechanic[e.mechanic] = [];
      groupedByMechanic[e.mechanic].push(e);
    });
    Object.values(groupedByMechanic).forEach((list) => list.sort((a, b) => (b.date || '').localeCompare(a.date || '')));
    const mechanicGroups = Object.keys(groupedByMechanic).sort((a, b) => a.localeCompare(b));
    // Combined per-person timeline — mechanic timesheet entries and
    // production shifts merged together and sorted by date, so a
    // person's WT1 shift shows right alongside their mechanic entries
    // for the same day instead of in a separate section underneath.
    // Each item keeps its own real card (TimesheetEntryCard or
    // ProductionShiftCard/EditCard) — only the ordering is merged.
    const productionHoursByEmployee = {};
    filteredProduction.forEach((s) => {
      if (s.start && s.end) productionHoursByEmployee[s.employee] = (productionHoursByEmployee[s.employee] || 0) + shiftTotalHours(s);
    });
    const combinedNames = Array.from(new Set([...mechanicGroups, ...filteredProduction.map((s) => s.employee)])).sort((a, b) => a.localeCompare(b));
    const combinedByPerson = {};
    combinedNames.forEach((name) => {
      const mechItems = (groupedByMechanic[name] || []).map((e) => ({ kind: 'mechanic', sortDate: e.date || '', data: e }));
      const prodItems = filteredProduction.filter((s) => s.employee === name).map((s) => ({ kind: 'production', sortDate: localDateFromIso(s.start || s.end), data: s }));
      const sortedItems = [...mechItems, ...prodItems].sort((a, b) => (b.sortDate || '').localeCompare(a.sortDate || ''));
      // One timesheet per day: a day's production stretches collapse into a single item.
      const dayItems = [];
      const dayByDate = {};
      sortedItems.forEach((it) => {
        if (it.kind !== 'production') { dayItems.push(it); return; }
        if (dayByDate[it.sortDate]) { dayByDate[it.sortDate].shifts.push(it.data); return; }
        const grp = { kind: 'productionDay', sortDate: it.sortDate, shifts: [it.data], data: it.data };
        dayByDate[it.sortDate] = grp;
        dayItems.push(grp);
      });
      combinedByPerson[name] = dayItems;
    });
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
    weekEntries.forEach((e) => { weekTotalsByMechanic[e.mechanic] = (weekTotalsByMechanic[e.mechanic] || 0) + entryHours(e); if (cookDaysOf(e)) weekDaysByMechanic[e.mechanic] = (weekDaysByMechanic[e.mechanic] || 0) + cookDaysOf(e); });

    const productionClockedInNow = productionShifts.filter((s) => !s.end);
    const recentProductionShifts = productionShifts.filter((s) => s.end).sort((a, b) => b.end.localeCompare(a.end)).slice(0, 20);

    // Combined weekly breakdown for Timesheets — everyone, grouped by job
    // the same way the Employees picker is, with hours plus whatever
    // production number fits their actual machine. Extra/billable hours are
    // tracked separately and never folded into the hours total, since
    // they're for billing only. Fuel deliveries don't show a "production"
    // number here at all — that's what the Fuel Log section is for.
    const weekProductionShifts = productionShifts.filter((s) => s.end && s.start && localDateFromIso(s.start) >= viewedWeekStart && localDateFromIso(s.start) <= viewedWeekEnd);
    const productionWeekByPerson = {};
    weekProductionShifts.forEach((s) => {
      if (!productionWeekByPerson[s.employee]) {
        productionWeekByPerson[s.employee] = { hours: 0, extraHours: 0, trees: 0, spruce: 0, aspen: 0, loadCount: 0, topPileCount: 0 };
      }
      const p = productionWeekByPerson[s.employee];
      p.hours += shiftTotalHours(s);
      p.extraHours += (s.extraTasks || []).reduce((sum, t) => sum + (parseFloat(t.hours) || 0), 0);
      p.trees += parseFloat(s.trees) || 0;
      p.spruce += parseFloat(s.spruce) || 0;
      p.aspen += parseFloat(s.aspen) || 0;
      p.loadCount += parseFloat(s.loadCount) || 0;
      p.topPileCount += parseFloat(s.topPileCount) || 0;
    });
    const weekGroups = groupedEmployees().map((group) => ({
      ...group,
      // Cooks are paid by the day and their days are saved as timesheet entries
      // (not production shifts), so a cook shows up if they have either.
      names: group.names.filter((n) => (group.label === 'Mechanics' ? weekTotalsByMechanic[n] !== undefined : group.label === 'Cooks' ? (weekTotalsByMechanic[n] !== undefined || !!productionWeekByPerson[n]) : productionWeekByPerson[n])),
    })).filter((group) => group.names.length > 0);
    // Safety net: a name might have real hours this week but not exactly
    // match anyone in the current roster (a rename, a spelling difference,
    // anything) — that must never mean the data silently vanishes from
    // view. Catch anything not already shown above and surface it plainly.
    const namesAlreadyShown = new Set(weekGroups.flatMap((g) => g.names));
    const orphanedMechanicNames = Object.keys(weekTotalsByMechanic).filter((n) => !namesAlreadyShown.has(n));
    const orphanedProductionNames = Object.keys(productionWeekByPerson).filter((n) => !namesAlreadyShown.has(n));
    if (orphanedMechanicNames.length > 0 || orphanedProductionNames.length > 0) {
      weekGroups.push({ label: "Needs attention — name doesn't match current roster", names: [...orphanedMechanicNames, ...orphanedProductionNames] });
    }

    // Fuel Log — a completely separate concern from Timesheets/payroll,
    // purely informational tracking of who delivered how much fuel to which
    // unit and when.
    const fuelDeliveries = [];
    productionShifts.forEach((s) => {
      if (machineType(s.machine, unitTypes) !== 'fuel' || !s.fuelLog) return;
      Object.entries(s.fuelLog).forEach(([receivingUnit, amounts]) => {
        const liters = (amounts || []).reduce((sum, v) => sum + (parseFloat(v) || 0), 0);
        if (liters > 0) {
          fuelDeliveries.push({ date: localDateFromIso(s.start || s.end), truck: s.machine, receivingUnit, liters });
        }
      });
    });
    const fuelByUnit = {};
    fuelDeliveries.forEach((d) => {
      if (!fuelByUnit[d.receivingUnit]) fuelByUnit[d.receivingUnit] = { total: 0, monthly: {} };
      fuelByUnit[d.receivingUnit].total += d.liters;
      const month = d.date.slice(0, 7);
      fuelByUnit[d.receivingUnit].monthly[month] = (fuelByUnit[d.receivingUnit].monthly[month] || 0) + d.liters;
    });
    const fuelGroups = [];
    Object.entries(MACHINE_TYPE_LABELS).forEach(([type, label]) => {
      const unitsOfType = units.filter((u) => u && unitTypes[slugForUnit(u)] === type && fuelByUnit[u]);
      if (unitsOfType.length > 0) fuelGroups.push({ label, units: unitsOfType });
    });
    const taggedFuelUnits = new Set(fuelGroups.flatMap((g) => g.units));
    const untrackedUnits = Object.keys(fuelByUnit).filter((u) => !taggedFuelUnits.has(u));
    if (untrackedUnits.length > 0) fuelGroups.push({ label: 'Other', units: untrackedUnits });

    // Log Book — grouped into one folder per driver, since there may be
    // more than one winch truck driver eventually. A driver's folder shows
    // up here as soon as they've ever logged anything, regardless of the
    // currently viewed week.
    const driverLogWeekStart = (() => {
      const d = new Date(weekStartOf(todayStr()) + 'T00:00:00');
      d.setDate(d.getDate() + driverLogWeekOffset * 7);
      return localDateStr(d);
    })();
    const driverLogWeekEnd = weekEndOf(driverLogWeekStart);
    const driverNames = [...new Set(driverLogs.map((l) => l.driver))].sort((a, b) => a.localeCompare(b));
    const driverLogsThisWeek = (name) => driverLogs
      .filter((l) => l.driver === name && l.start.slice(0, 10) >= driverLogWeekStart && l.start.slice(0, 10) <= driverLogWeekEnd)
      .sort((a, b) => b.start.localeCompare(a.start));

    // Pre-Trip inspections — grouped by unit rather than by driver, since
    // what matters here is a given vehicle's own inspection history, and a
    // unit might get inspected by more than one driver over time.
    const preTripUnitNames = [...new Set(preTripInspections.flatMap((insp) => (insp.units || []).map((u) => u.unitName)))].sort((a, b) => a.localeCompare(b));
    const preTripInspectionsForUnit = (unitName) => preTripInspections
      .filter((insp) => (insp.units || []).some((u) => u.unitName === unitName))
      .sort((a, b) => b.time.localeCompare(a.time));

    return (
      <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
        {FONT_STYLE}
        <OfflineBanner isOnline={isOnline} pendingCount={pendingWriteCount} />
        <LowVoltageBanner lowUnits={lowVoltageUnits} />
        {isSafety && <ChangedItemsBanner count={approvalChangedCount} onOpen={() => openApprovalsPage(screen)} />}
        {isSafety && <UnfinishedNumbersAdminBanner items={approvalItems} onOpen={() => openApprovalsPage(screen)} />}
        <OilOverdueBanner overdueUnits={oilBannerUnits} />
        <SidebarMenu
          show={showSidebar}
          onClose={() => setShowSidebar(false)}
          mechanic={currentMechanic}
          isAdmin={isAdmin}
            isSafety={isSafety}
          isForeman={isForeman}
          showBanked={bankedMenuVisible(isAdmin, isSafety, productionShifts, currentMechanic)}
          isProduction={usesShiftScreen(jobTypeFor(currentMechanic))}
          onOpenBoard={(!admins.includes(currentMechanic) && hasBoardAccess(currentMechanic) && (todaysJobChoice === '__mechanic__' || altListFor(currentMechanic).includes('__mechanic__'))) ? () => setScreen('dashboard') : null}
          onNavigate={(s, adminSection) => { setScreen(s); if (adminSection) setExpandedAdmin(adminSection); }}
          onCheckUpdates={async () => {
            try {
              const regs = await navigator.serviceWorker.getRegistrations();
              await Promise.all(regs.map((r) => r.unregister()));
              const keys = await caches.keys();
              await Promise.all(keys.map((k) => caches.delete(k)));
            } catch (e) {
              // ignore — reload will still fetch fresh from network
            }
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
        <div className="max-w-3xl mx-auto">
          {!isAdmin && (
            <button onClick={() => setScreen(landingScreenFor(currentMechanic))} className="font-display text-xs uppercase tracking-wider mb-6 focus:outline-none hover:opacity-70 transition-opacity" style={{ color: COLORS.inkDim }}>
              {t('backToBoard')}
            </button>
          )}
          <div className="flex items-center justify-between mb-2">
            <h1 className="font-display text-3xl font-bold">Admin</h1>
            <button
              onClick={() => setShowSidebar(true)}
              className="text-3xl leading-none px-3 py-2 rounded-lg transition-all hover:scale-105"
              style={{ color: COLORS.accent, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}
            >
              ☰
            </button>
          </div>

          {isSafety && (
            <TrainingMatrixAlertBanner
              trainingMatrix={trainingMatrix}
              onOpen={() => { setScreen('safety'); setTrainingMatrixExpanded(true); setEditingTrainingPersonId(null); }}
            />
          )}

          {adminAccess && (
          <button
            onClick={() => setScreen('pdtTranslations')}
            className="font-display text-xs uppercase tracking-wider font-semibold px-3 py-2 rounded-lg mb-6"
            style={{ color: COLORS.accent, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}
          >
            🌐 Plautdietsch Translations
          </button>
          )}

          {adminAccess && (
          <button
            onClick={() => setScreen('dashboard')}
            className="w-full flex items-center justify-between rounded-lg px-4 py-3.5 mb-3 font-display font-semibold text-sm uppercase tracking-wide"
            style={{ color: COLORS.ink, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}
          >
            <span>📋 Work Order Board</span>
            <span style={{ color: COLORS.inkDim }}>→</span>
          </button>
          )}

          {adminAccess && (
          <button
            onClick={() => setScreen('maps')}
            className="w-full flex items-center justify-between rounded-lg px-4 py-3.5 mb-3 font-display font-semibold text-sm uppercase tracking-wide"
            style={{ color: COLORS.ink, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}
          >
            <span>🗺️ Maps</span>
            <span style={{ color: COLORS.inkDim }}>→</span>
          </button>
          )}

          {adminAccess && (
          <button
            onClick={() => setScreen('highwayMap')}
            className="w-full flex items-center justify-between rounded-lg px-4 py-3.5 mb-3 font-display font-semibold text-sm uppercase tracking-wide"
            style={{ color: COLORS.ink, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}
          >
            <span>🛣️ Highway Map</span>
            <span style={{ color: COLORS.inkDim }}>→</span>
          </button>
          )}

          {(isAdmin || isSafety || isForeman) && (
          <button
            onClick={() => setScreen('safety')}
            className="w-full flex items-center justify-between rounded-lg px-4 py-3.5 mb-3 font-display font-semibold text-sm uppercase tracking-wide"
            style={{ color: COLORS.ink, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}
          >
            <span>🦺 Safety</span>
            <span style={{ color: COLORS.inkDim }}>→</span>
          </button>
          )}

          <AdminSection
            icon="👥"
            title="Employees & Invites"
            expanded={expandedAdmin === 'employees'}
            onToggle={() => setExpandedAdmin(expandedAdmin === 'employees' ? null : 'employees')}
          >
          {/* ---- Invite ---- */}
          {(isAdmin || isSafety) && (
          <div className="rounded-lg p-5 mb-6" style={{ background: COLORS.surface, border: `2px dashed ${COLORS.accent}` }}>
            <p className="font-display text-sm uppercase tracking-wide mb-2" style={{ color: COLORS.accent }}>+ Invite a new employee</p>
            <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>
              Accounts can only be created via an invite link — pick their role and job, then send them the link this generates.
            </p>
            <div className="flex gap-2 mb-2">
              <input
                value={inviteNameDraft}
                onChange={(e) => setInviteNameDraft(e.target.value)}
                placeholder="Their name"
                className="flex-1 rounded-lg px-4 py-2 text-base focus:outline-none focus:ring-2"
                style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
              />
            </div>
            <div className="mb-2">
              <input
                type="email"
                value={inviteEmailDraft}
                onChange={(e) => setInviteEmailDraft(e.target.value)}
                placeholder="Their email (optional — they'll be asked for it themselves after signing up)"
                className="w-full rounded-lg px-4 py-2 text-base focus:outline-none focus:ring-2"
                style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
              />
            </div>
            <div className="mb-2">
              <select
                value={inviteRoleDraft}
                onChange={(e) => setInviteRoleDraft(e.target.value)}
                className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2"
                style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
              >
                <option value="employee">Employee</option>
                <option value="foreman">Foreman</option>
                <option value="admin">Admin</option>
                <option value="safety">Safety Coordinator</option>
              </select>
            </div>
            <div className="mb-3">
              <select
                value={addingUnitAtInvite ? '__new__' : inviteUnitDraft}
                onChange={(e) => {
                  if (e.target.value === '__new__') {
                    setAddingUnitAtInvite(true);
                    setInviteUnitDraft('');
                  } else {
                    setAddingUnitAtInvite(false);
                    setInviteUnitDraft(e.target.value);
                  }
                }}
                className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2"
                style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
              >
                <option value="">— No unit · hourly (mechanic / foreman) —</option>
                <option value="__day__">👷 Day rate (foreman, no machine)</option>
                <option value="__cook__">🍳 Cook (no machine, day rate)</option>
                {groupedUnitOptions().map((group) => (
                  <optgroup key={group.label} label={group.label}>
                    {group.units.map((u) => <option key={u} value={u}>{u}</option>)}
                  </optgroup>
                ))}
                <option value="__new__">+ Add a new unit…</option>
              </select>
              {addingUnitAtInvite ? (
                <div className="mt-2 space-y-2">
                  <TextInput value={newInviteUnitName} onChange={(e) => setNewInviteUnitName(e.target.value)} placeholder="Unit number, e.g. UNIT-104" className="w-full" />
                  <select
                    value={newInviteUnitType}
                    onChange={(e) => setNewInviteUnitType(e.target.value)}
                    className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2"
                    style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                  >
                    <option value="">— Untagged —</option>
                    {Object.entries(SUPPORT_TYPE_LABELS).map(([type, label]) => (
                  <option key={type} value={type}>{label}</option>
                ))}
                    {Object.entries(MACHINE_TYPE_LABELS).map(([type, label]) => (
                      <option key={type} value={type}>{label}</option>
                    ))}
                  </select>
                </div>
              ) : (
                <p className="text-xs mt-1" style={{ color: COLORS.inkDim }}>Picking their unit is what makes them a mechanic or an operator — a Service Truck means mechanic, any machine means operator. Reassignable anytime below.</p>
              )}
            </div>
            <div className="mb-3">
              <p className="font-display text-xs uppercase tracking-wide mb-1" style={{ color: COLORS.accent }}>Required training before app access</p>
              <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Check anything this person must complete before they can use the app — they'll be walked through these right after setting their PIN, and locked out of everything else until they're done.</p>
              <div className="rounded-lg p-2 max-h-64 overflow-y-auto" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>
                <TrainingChecklist
                  selected={inviteTrainingDraft}
                  onToggle={(key) => setInviteTrainingDraft((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]))}
                />
              </div>
            </div>
            <Btn
              onClick={async () => {
                setGeneratingInvite(true);
                let unitToUse = inviteUnitDraft;
                if (addingUnitAtInvite && newInviteUnitName.trim()) {
                  const name = newInviteUnitName.trim();
                  if (!units.includes(name)) await persistMeta(mechanics, [...units, name]);
                  if (newInviteUnitType) await firebase.database().ref('unitTypes/' + slugForUnit(name)).set(newInviteUnitType).catch(() => alert("Couldn't save the type tag — check your signal and try again."));
                  unitToUse = name;
                  setInviteUnitDraft(name);
                  setAddingUnitAtInvite(false);
                  setNewInviteUnitName('');
                  setNewInviteUnitType('');
                }
                if (inviteEmailDraft.trim()) await saveMechanicEmail(inviteNameDraft, inviteEmailDraft);
                const link = await generateInvite(inviteNameDraft, unitToUse, inviteTrainingDraft);
                setGeneratedInviteLink(link);
                setInviteTrainingDraft([]);
                setGeneratingInvite(false);
              }}
              disabled={!inviteNameDraft.trim() || generatingInvite}
            >
              {generatingInvite ? '…' : 'Generate link'}
            </Btn>
            {generatedInviteLink && (
              <div className="rounded-lg p-3 mt-3" style={{ background: COLORS.surfaceRaised }}>
                <p className="text-xs mb-2 break-all font-mono" style={{ color: COLORS.ink }}>{generatedInviteLink}</p>
                <div className="flex gap-2 flex-wrap">
                  <button
                    onClick={() => {
                      const body = encodeURIComponent(`Harder Contracting — join the team: ${generatedInviteLink}`);
                      // iOS wants "sms:&body=", Android wants "sms:?body=" — the
                      // wrong separator silently fails to prefill the message on
                      // some phones, so this picks the one that matches the
                      // device actually being used to tap the button.
                      const isAndroid = /Android/i.test(navigator.userAgent);
                      window.location.href = `sms:${isAndroid ? '?' : '&'}body=${body}`;
                    }}
                    className="text-xs font-display uppercase tracking-wider font-semibold px-3 py-2 rounded-lg"
                    style={{ color: COLORS.accent, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}
                  >
                    📱 Text this link
                  </button>
                  <button
                    onClick={async () => {
                      if (navigator.share) {
                        navigator.share({ title: 'Harder Contracting — join the team', url: generatedInviteLink }).catch(() => {});
                      } else {
                        navigator.clipboard.writeText(generatedInviteLink).catch(() => {});
                      }
                    }}
                    className="text-xs font-display uppercase tracking-wider font-semibold px-3 py-2 rounded-lg"
                    style={{ color: COLORS.accent, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}
                  >
                    {navigator.share ? 'Share link' : 'Copy link'}
                  </button>
                  <button
                    onClick={() => { setGeneratedInviteLink(null); setInviteNameDraft(''); }}
                    className="text-xs underline"
                    style={{ color: COLORS.inkDim }}
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
          )}

          {/* ---- Employees: role + job + machine ---- */}

          {isAdmin && !boardAccess._on && (
            <div className="rounded-lg p-4 mb-4" style={{ background: COLORS.surface, border: `2px solid ${COLORS.accent}` }}>
              <p className="font-display font-bold text-sm uppercase tracking-wide mb-1">Who gets the work order board?</p>
              <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>Ticked people have it now. Untick anyone who shouldn't, then save. After that, new people start without it.</p>
              {mechanics.filter((m) => !admins.includes(m)).sort((a, b) => a.localeCompare(b)).map((m) => (
                <label key={m} className="flex items-center gap-3 py-1.5 text-sm">
                  <input type="checkbox" checked={m in boardDraft ? boardDraft[m] : boardByDefault(m)} onChange={(e) => setBoardDraft({ ...boardDraft, [m]: e.target.checked })} />
                  <span>{m}</span>
                </label>
              ))}
              <div className="mt-3">
                <Btn onClick={() => {
                  const next = { _on: true };
                  mechanics.forEach((m) => { next[slugForMechanic(m)] = admins.includes(m) || (m in boardDraft ? boardDraft[m] : boardByDefault(m)); });
                  firebase.database().ref('boardAccess').set(next).catch(boardSaveFailed);
                }}>Save</Btn>
              </div>
            </div>
          )}
          <label className="block mb-4">
            <select
              value={expandedEmployee || ''}
              onChange={(e) => setExpandedEmployee(e.target.value || null)}
              className="w-full rounded-lg px-4 py-3 text-base focus:outline-none focus:ring-2"
              style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
            >
              <option value="">Employees</option>
              {groupedEmployees().map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.names.map((m) => (
                    <option key={m} value={m}>
                      {m}{m === currentMechanic ? ' (you)' : ''} — {roleFor(m)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>

          {expandedEmployee && mechanics.includes(expandedEmployee) && (() => {
            const m = expandedEmployee;
            const isSelf = m === currentMechanic;
            const mIsAdmin = admins.includes(m);
            return (
              <div className="rounded-lg p-4 mb-8" style={{ background: COLORS.surface, border: `2px solid ${COLORS.accent}` }}>
                <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
                  <div className="flex items-center gap-2">
                    <p className="font-display font-bold text-lg">{m}</p>
                    {isSelf && <span className="text-xs" style={{ color: COLORS.inkDim }}>(you)</span>}
                  </div>
                  <div className="flex gap-2">
                    {isAdmin ? (
                      <select
                        value={roleFor(m)}
                        onChange={(e) => setRoleFor(m, e.target.value)}
                        disabled={isSelf}
                        title={isSelf ? 'Ask another admin to change your own access' : undefined}
                        className="text-xs rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2"
                        style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}`, opacity: isSelf ? 0.5 : 1 }}
                      >
                        <option value="employee">Employee</option>
                        <option value="foreman">Foreman</option>
                        <option value="admin">Admin</option>
                        <option value="safety">Safety Coordinator</option>
                      </select>
                    ) : (
                      <span className="text-xs uppercase tracking-wide px-2 py-1.5" style={{ color: COLORS.accent }}>{roleFor(m) === 'safety' ? 'Safety Coordinator' : roleFor(m)}</span>
                    )}
                    <span className="text-xs px-2 py-1.5" style={{ color: COLORS.inkDim }}>{jobTypeFor(m) === 'mechanic' ? '🔧 Mechanic' : jobTypeFor(m) === 'cook' ? (assignedUnitFor(m) === '__day__' ? '👷 Day rate' : '🍳 Cook') : '⏱️ Operator'}</span>
                  </div>
                </div>

                {isAdmin && boardAccess._on && (
                  <label className="flex items-center gap-3 mb-3 text-sm">
                    <input type="checkbox" checked={hasBoardAccess(m)} disabled={mIsAdmin} onChange={(e) => firebase.database().ref('boardAccess/' + slugForMechanic(m)).set(e.target.checked).catch(boardSaveFailed)} />
                    <span>Work order board{mIsAdmin ? ' (admins always have it)' : ''}</span>
                  </label>
                )}

                {adminAccess ? (
                  <select
                    value={assignedUnitFor(m)}
                    onChange={(e) => setAssignedUnit(m, e.target.value)}
                    className="text-xs rounded-lg px-2 py-1.5 w-full mb-3 focus:outline-none focus:ring-2"
                    style={{ background: COLORS.surfaceRaised, color: COLORS.inkDim, border: `1px solid ${COLORS.line}` }}
                  >
                    <option value="">— No unit · hourly (mechanic / foreman) —</option>
                    <option value="__day__">👷 Day rate (foreman, no machine)</option>
                    <option value="__cook__">🍳 Cook (no machine, day rate)</option>
                    {groupedUnitOptions().map((group) => (
                      <optgroup key={group.label} label={group.label}>
                        {group.units.map((u) => <option key={u} value={u}>{u}</option>)}
                      </optgroup>
                    ))}
                  </select>
                ) : (
                  <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>
                    {jobTypeFor(m) === 'cook' ? (assignedUnitFor(m) === '__day__' ? '👷 Day rate' : '🍳 Cook') : assignedUnitFor(m) ? `${jobTypeFor(m) === 'mechanic' ? '🚚' : '🚜'} ${assignedUnitFor(m)}` : 'No unit assigned'}
                  </p>
                )}

                {adminAccess && (
                  <div className="mb-3">
                    <span className="text-xs block mb-2" style={{ color: COLORS.inkDim }}>Alternate jobs (optional) — check any others this person regularly switches into</span>
                    <button
                      onClick={() => setAltJobsDropdownOpen(!altJobsDropdownOpen)}
                      className="w-full flex items-center justify-between rounded-lg px-3 py-2.5 text-sm"
                      style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                    >
                      <span>
                        {altListFor(m).length === 0
                          ? '— None selected —'
                          : altListFor(m).map((v) => (v === '__mechanic__' ? 'Mechanic' : v)).join(', ')}
                      </span>
                      <span style={{ color: COLORS.inkDim }}>{altJobsDropdownOpen ? '▲' : '▼'}</span>
                    </button>
                    {altJobsDropdownOpen && (
                      <div className="rounded-lg p-3 mt-1" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>
                        <label className="flex items-center gap-2 text-xs py-0.5">
                          <input
                            type="checkbox"
                            checked={altListFor(m).includes('__mechanic__')}
                            onChange={() => toggleAltAssignedUnit(m, '__mechanic__')}
                          />
                          Mechanic (no unit)
                        </label>
                        {groupedUnitOptions().map((group) => (
                          <div key={group.label}>
                            <p className="text-xs font-display uppercase tracking-wide mt-2 mb-1" style={{ color: COLORS.accent }}>{group.label}</p>
                            {group.units.map((u) => (
                              <label key={u} className="flex items-center gap-2 text-xs py-0.5">
                                <input
                                  type="checkbox"
                                  checked={altListFor(m).includes(u)}
                                  onChange={() => toggleAltAssignedUnit(m, u)}
                                />
                                {u}
                              </label>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {adminAccess && (
                  <EmployeeEmailEditor
                    key={m}
                    name={m}
                    currentEmail={mechanicEmails[slugForMechanic(m)] || ''}
                    onSave={(email) => saveMechanicEmail(m, email)}
                  />
                )}

                {(isAdmin || isSafety || isForeman) && pendingRequiredTrainingFor(m).length > 0 && (
                  <div className="rounded-lg p-2 mb-3" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>
                    <p className="text-xs font-semibold mb-1" style={{ color: COLORS.inkDim }}>🔒 Must finish before {m} can use the app:</p>
                    {pendingRequiredTrainingFor(m).map((ck) => (
                      <div key={ck} className="flex items-center justify-between gap-2 py-1">
                        <span className="text-sm">{((TRAINING_COURSES[ck] || EXTERNAL_TRAINING_COURSES[ck] || {}).label) || ck}</span>
                        <Btn variant="ghost" onClick={() => { if (window.confirm('Skip this course for now? ' + m + ' gets into the app right away. It stays on their list as a reminder until done.')) skipRequiredTraining(m, ck); }}>Skip for now</Btn>
                      </div>
                    ))}
                  </div>
                )}

                {(isAdmin || isSafety || isForeman) && (
                  <div className="mb-3">
                    <button
                      onClick={() => setEditingTrainingFor(editingTrainingFor === m ? null : m)}
                      className="text-xs font-display uppercase tracking-wider underline"
                      style={{ color: COLORS.inkDim }}
                    >
                      🎓 Assigned training: {(assignedTraining[slugForMechanic(m)] || []).length || 'None'}
                    </button>
                    {editingTrainingFor === m && (
                      <div className="rounded-lg p-2 mt-2 max-h-64 overflow-y-auto" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>
                        <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Doesn't lock them out of the app — just adds a reminder on their Safety page until each item is done.</p>
                        <TrainingChecklist
                          selected={assignedTraining[slugForMechanic(m)] || []}
                          onToggle={(key) => toggleAssignedTraining(m, key)}
                        />
                      </div>
                    )}
                  </div>
                )}

                {adminAccess && (isAdmin || !admins.includes(m)) && (showRemoveConfirm === m ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm" style={{ color: COLORS.inkDim }}>Remove {m}? Their timesheets, log books and past work orders all stay on record.</span>
                    <Btn variant="danger" onClick={() => removeMechanic(m)}>Yes, remove</Btn>
                    <Btn variant="ghost" onClick={() => setShowRemoveConfirm(null)}>Cancel</Btn>
                  </div>
                ) : (
                  <div className="flex gap-2 flex-wrap">
                    {!isSelf && (
                      <button
                        onClick={() => setShowRemoveConfirm(m)}
                        className="text-xs font-display uppercase tracking-wider font-semibold px-3 py-2 rounded-lg"
                        style={{ color: '#E07A5F', background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}
                      >
                        Remove from team
                      </button>
                    )}
                    {authMigrated[m] && (
                      <button
                        onClick={() => clearAuthMigration(m)}
                        className="text-xs font-display uppercase tracking-wider font-semibold px-3 py-2 rounded-lg"
                        style={{ color: COLORS.accent, background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}
                        title="Only works after you've also deleted their account in Firebase Console → Authentication"
                      >
                        Reset login
                      </button>
                    )}
                    {isSelf && (
                      <span className="text-xs" style={{ color: COLORS.line }}>Ask another admin to change your own access</span>
                    )}
                  </div>
                ))}
                <div className="mt-3 pt-3" style={{ borderTop: `1px solid ${COLORS.line}` }}>
                  <button
                    onClick={() => setEditingScheduleFor(editingScheduleFor === m ? null : m)}
                    className="text-xs font-display uppercase tracking-wider underline"
                    style={{ color: COLORS.inkDim }}
                  >
                    ⏰ Shift hours: {(mechanicSchedules[slugForMechanic(m)] || { start: '07:50', end: '17:50' }).start} – {(mechanicSchedules[slugForMechanic(m)] || { start: '07:50', end: '17:50' }).end}
                    {!mechanicSchedules[slugForMechanic(m)] && ' (default)'}
                  </button>
                  {editingScheduleFor === m && (
                    <MechanicScheduleEditor
                      mechanic={m}
                      schedule={mechanicSchedules[slugForMechanic(m)]}
                      onSave={async (start, end) => {
                        await saveMechanicSchedule(m, start, end);
                        setEditingScheduleFor(null);
                      }}
                      onResetDefault={async () => {
                        await clearMechanicSchedule(m);
                        setEditingScheduleFor(null);
                      }}
                      onCancel={() => setEditingScheduleFor(null)}
                    />
                  )}
                </div>
              </div>
            );
          })()}

          </AdminSection>

          <AdminSection
            icon="🟢"
            title="Clocked In Now"
            expanded={expandedAdmin === 'clocked'}
            onToggle={() => setExpandedAdmin(expandedAdmin === 'clocked' ? null : 'clocked')}
          >
          {/* ---- Clocked in right now (both job types) ---- */}
          <div className="rounded-lg p-5 mb-8" style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}` }}>
            {clockedInNow.length === 0 && productionClockedInNow.length === 0 ? (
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
                {productionClockedInNow.map((s) => (
                  <div key={s.id} className="flex items-center justify-between">
                    <span className="font-display font-semibold">🟢 {s.employee}</span>
                    <span className="font-mono text-sm" style={{ color: COLORS.inkDim }}>{s.machine} · {sinceLabel(s.start)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          </AdminSection>

          {(isAdmin || isSafety) && (
          <AdminSection
            icon="💰"
            title="Timesheets"
            expanded={expandedAdmin === 'payroll'}
            onToggle={() => setExpandedAdmin(expandedAdmin === 'payroll' ? null : 'payroll')}
          >
          <button onClick={() => setShowTimesheetMigration(true)} className="text-xs underline mb-4 block" style={{ color: COLORS.inkDim }}>🔄 Data migration</button>
          {/* ---- Combined weekly totals + approval, everyone, grouped by job ---- */}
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

            {weekGroups.length === 0 ? (
              <p className="text-sm text-center mb-4" style={{ color: COLORS.line }}>No shifts this week.</p>
            ) : (
              <div className="space-y-5 mb-4">
                {weekGroups.map((group) => (
                  <div key={group.label}>
                    <p className="font-display text-xs uppercase tracking-wide mb-2 pb-1" style={{ color: COLORS.accent, borderBottom: `1px solid ${COLORS.line}` }}>{group.label}</p>
                    <div className="space-y-2">
                      {group.names.map((name) => {
                        if (weekTotalsByMechanic[name] !== undefined) {
                          return (
                            <div key={name} className="flex items-center justify-between py-1">
                              <span className="font-display font-semibold">{name}</span>
                              <span className="font-mono" style={{ color: COLORS.ink }}>{fmtHoursDays(weekTotalsByMechanic[name] || 0, weekDaysByMechanic[name] || 0)}</span>
                            </div>
                          );
                        }
                        const p = productionWeekByPerson[name] || {};
                        const metricParts = [];
                        // Always show the numbers, with a 0 when there are none.
                        if (group.label === 'Buncher') metricParts.push(`${p.trees || 0} trees`);
                        if ((group.label === 'Skidder' || group.label === 'Processor')) {
                          metricParts.push(`${p.spruce || 0} spruce`);
                          metricParts.push(`${p.aspen || 0} aspen`);
                        }
                        if (group.label === 'Log Loader') {
                          metricParts.push(`${p.loadCount || 0} loads`);
                          metricParts.push(`${p.topPileCount || 0} top piles`);
                        }
                        return (
                          <div key={name} className="py-1">
                            <div className="flex items-center justify-between">
                              <span className="font-display font-semibold">{name}</span>
                              <span className="font-mono" style={{ color: COLORS.ink }}>{fmtHours(p.hours || 0)}</span>
                            </div>
                            <div className="flex items-center justify-between text-xs" style={{ color: COLORS.inkDim }}>
                              <span>{metricParts.length > 0 ? metricParts.join(', ') : '—'}</span>
                              {p.extraHours > 0 && <span>+ {fmtHours(p.extraHours)} extra (billing only)</span>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <Btn onClick={() => openApprovalsPage(screen)}>✅ Review timesheets to approve{approvalPendingCount > 0 ? ` (${approvalPendingCount})` : ''}</Btn>
            <div className="flex gap-2 flex-wrap mt-3">
                {adminAccess && (
                  <Btn variant="ghost" onClick={() => window.print()} disabled={weekEntries.length === 0 && weekProductionShifts.length === 0}>
                    🖨️ Print
                  </Btn>
                )}
            </div>
            {adminAccess && (<PrintPortal>
              <WeekReviewTable
                entries={tsFilterMechanic ? weekEntries.filter((e) => e.mechanic === tsFilterMechanic) : weekEntries}
                productionEntries={tsFilterMechanic ? weekProductionShifts.filter((sh) => sh.employee === tsFilterMechanic) : weekProductionShifts}
                printMode
              />
            </PrintPortal>)}
            <p className="text-xs mt-3 no-print" style={{ color: COLORS.line }}>
              Approve timesheets one at a time on the review page. Workers can edit their own shifts for 7 days, then they lock. If a worker changes an approved timesheet, it goes back to needing approval.
            </p>
          </div>

          {/* ---- Add a missed day (mechanic) ---- */}
          {showAddMissedDayAdmin ? (
            <AddMissedDayForm
              t={t}
              groupedEmployeeOptions={groupedEmployees()}
              jobTypeFor={jobTypeFor}
              assignedUnitFor={assignedUnitFor}
              unitTypesMap={unitTypes}
              unitOptions={groupedUnitOptions()}
              blocks={blocks}
              onSubmit={async (mechanicName, date, ci, co, ls, le, setError, jobs) => {
                await addManualEntry(mechanicName, date, ci, co, ls, le, jobs);
                setShowAddMissedDayAdmin(false);
              }}
              onSubmitProduction={async (employeeName, date, startLocal, endLocal, machine, block, numbers, setError, downtimes, extraTasks, segments) => {
                await addManualProductionShift(employeeName, date, startLocal, endLocal, machine, block, numbers, downtimes, extraTasks, segments);
                setShowAddMissedDayAdmin(false);
              }}
              onSubmitDay={async (employeeName, date, dayTypeKey, notes) => {
                const fields = { date, dayType: dayTypeKey, notes, clockIn: cookNoonIso(date), clockOut: cookNoonIso(date) };
                const existing = timesheets.find((x) => x.mechanic === employeeName && x.date === date && x.dayType);
                if (existing) await patchOneTimesheetEntry(existing.id, fields);
                else await saveOneTimesheetEntry({ id: uid(), mechanic: employeeName, lunchStart: null, lunchEnd: null, skippedLunch: true, jobs: [], jobType: 'cook', ...fields });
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

          {/* ---- Filters + totals + all shifts, everyone ---- */}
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
              {groupedEmployees().map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.names.map((m) => <option key={m} value={m}>{m}</option>)}
                </optgroup>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3 mt-3">
                <label className="block">
                  <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>From</span>
                  <input type="date" value={tsFilterStart} onChange={(e) => setTsFilterStart(e.target.value)} className="w-full rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
                </label>
                <label className="block">
                  <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>To</span>
                  <input type="date" value={tsFilterEnd} onChange={(e) => setTsFilterEnd(e.target.value)} className="w-full rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
                </label>
              </div>
          </div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold uppercase tracking-wide">Totals</h2>
            <Btn variant="ghost" onClick={() => exportTimesheetsFullMonth(true)}>📤 Export & Share (full month)</Btn>
          </div>
          {olderButton}

          {Object.keys(totalsByMechanic).length === 0 && filteredProduction.length === 0 ? (
            <p className="text-sm mb-8" style={{ color: COLORS.line }}>No shifts in this range.</p>
          ) : (
            <div className="rounded-lg p-5 mb-8" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
              {/* One row per person, mechanic + production hours combined —
                  previously these were two separate un-merged lists, so
                  anyone with both mechanic and production shifts (or who'd
                  briefly been mis-typed as the wrong one) showed up twice
                  with two different partial totals instead of one real
                  total. A blank/missing name (a corrupted entry with no
                  mechanic/employee field saved) is called out explicitly
                  instead of silently showing as "undefined", so it's
                  obviously something to go track down rather than a real
                  person. */}
              {combinedNames.map((name) => {
                // Object keys are always strings, so a timesheet/shift saved
                // with no mechanic/employee name at all doesn't disappear —
                // it groups under the literal string "undefined" (from
                // JS coercing an undefined key), which is what showed up as
                // a bare "undefined" row here instead of a real person.
                const isMissing = !name || name === 'undefined';
                return (
                  <div key={name || '__missing__'} className="flex items-center justify-between py-2" style={{ borderBottom: `1px solid ${COLORS.line}` }}>
                    <span className="font-display font-semibold" style={isMissing ? { color: '#E07A5F' } : undefined}>{isMissing ? '⚠ (missing name — corrupted entry)' : name}</span>
                    <span className="font-mono">{fmtHoursDays((totalsByMechanic[name] || 0) + (productionHoursByEmployee[name] || 0), daysByMechanic[name] || 0)}</span>
                  </div>
                );
              })}
            </div>
          )}

          {tsFilterMechanic && (
            <React.Fragment>
              <h2 className="font-display text-lg font-semibold uppercase tracking-wide mb-4">All shifts</h2>
              <p className="text-xs mb-4" style={{ color: COLORS.line }}>As an admin, you can edit or delete anyone's shift here — including in approved weeks.</p>
              {filtered.length === 0 && filteredProduction.length === 0 ? (
                <p className="text-sm" style={{ color: COLORS.line }}>Nothing to show yet.</p>
              ) : (
                <div className="space-y-6 mb-8">
                  {combinedNames.map((name) => (
                    <div key={name}>
                      <p className="font-display text-xs uppercase tracking-wide mb-2 pb-2 flex items-center justify-between" style={{ color: COLORS.accent, borderBottom: `1px solid ${COLORS.line}` }}>
                        <span>{name}</span>
                        <span>{fmtHoursDays((totalsByMechanic[name] || 0) + (productionHoursByEmployee[name] || 0), daysByMechanic[name] || 0)} total</span>
                      </p>
                      <div className="space-y-3">
                        {combinedByPerson[name].map((item) => (
                          item.kind === 'mechanic' ? (
                            <TimesheetEntryCard
                              key={item.data.id}
                              entry={item.data}
                              locked={false}
                              canEdit={true}
                              isEditing={editingEntryId === item.data.id}
                              onEdit={() => setEditingEntryId(item.data.id)}
                              onCancelEdit={() => setEditingEntryId(null)}
                              onSave={async (patch) => { await updateTimesheetEntry(item.data.id, patch); setEditingEntryId(null); }}
                              onDelete={() => deleteTimesheetEntry(item.data.id)}
                              onAddJob={addTimesheetJob}
                              onRemoveJob={removeTimesheetJob}
                              isAdmin={adminAccess}
                              onConfirmHours={(val) => updateTimesheetEntry(item.data.id, { hoursConfirmedGood: val })}
                            />
                          ) : (
                            <ProductionDayBlock
                              key={'day-' + item.data.id}
                              shifts={item.shifts}
                              unitTypes={unitTypes}
                              units={units}
                              isAdmin={adminAccess}
                              editingShiftId={editingShiftId}
                              setEditingShiftId={setEditingShiftId}
                              updateProductionShift={updateProductionShift}
                              deleteProductionShift={deleteProductionShift}
                            />
                          )
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </React.Fragment>
          )}
          </AdminSection>
          )}

          {adminAccess && (
          <AdminSection
            icon="⛽"
            title="Fuel Log"
            expanded={expandedAdmin === 'fuel'}
            onToggle={() => setExpandedAdmin(expandedAdmin === 'fuel' ? null : 'fuel')}
          >
          <p className="text-xs mb-4" style={{ color: COLORS.inkDim }}>
            For your own tracking — this doesn't affect anyone's pay or production numbers.
          </p>
          {fuelGroups.length === 0 ? (
            <p className="text-sm" style={{ color: COLORS.inkDim }}>No fuel deliveries logged yet.</p>
          ) : (
            <div className="space-y-6">
              {fuelGroups.map((group) => (
                <div key={group.label}>
                  <p className="font-display text-xs uppercase tracking-wide mb-3 pb-1" style={{ color: COLORS.accent, borderBottom: `1px solid ${COLORS.line}` }}>{group.label}</p>
                  <div className="space-y-4">
                    {group.units.map((u) => (
                      <div key={u} className="rounded-lg p-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
                        <div className="flex items-center justify-between mb-3">
                          <span className="font-display font-semibold text-sm">{u}</span>
                          <span className="font-mono text-sm" style={{ color: COLORS.accent }}>{fuelByUnit[u].total.toFixed(0)} L total</span>
                        </div>
                        <MonthlyFuelChart monthTotals={fuelByUnit[u].monthly} />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          </AdminSection>
          )}

          {(isAdmin || isSafety) && (
          <AdminSection
            icon="📋"
            title="Log Book"
            expanded={expandedAdmin === 'driverLog'}
            onToggle={() => setExpandedAdmin(expandedAdmin === 'driverLog' ? null : 'driverLog')}
          >
          {(() => {
            const expiringDocs = driverDocuments
              .filter((d) => d.category === 'annual' && d.expiryDate)
              .map((d) => ({ ...d, renewal: permitRenewalStatus(d.expiryDate) }))
              .filter((d) => d.renewal)
              .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
            if (expiringDocs.length === 0) return null;
            return (
              <div className="rounded-lg p-3 mb-4" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>
                <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: COLORS.inkDim }}>Permits due for renewal</p>
                <div className="space-y-1">
                  {expiringDocs.map((d) => (
                    <div key={d.id} className="flex items-center justify-between text-sm">
                      <span>{d.title}</span>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded" style={{ background: d.renewal.color, color: '#1B1F19' }}>{d.renewal.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
          <div className="mb-4">
            <DriverDocumentsPanel
              driver={currentMechanic}
              documents={driverDocuments}
              canEdit={true}
              onAdd={addDriverDocument}
              onDelete={deleteDriverDocument}
              onRename={renameDriverDocument}
              uploading={uploadingDriverDoc}
              renewalStatus={permitRenewalStatus}
            />
          </div>
          {driverNames.length > 0 && (
            <div className="mb-4">
              <p className="font-display text-xs font-bold uppercase tracking-wide mb-2" style={{ color: COLORS.inkDim }}>Drivers</p>
              <div className="space-y-1">
                {driverNames.map((name) => (
                  <div key={name} className="flex items-center justify-between text-sm rounded-lg p-2" style={{ background: COLORS.surfaceRaised }}>
                    <span>{name}</span>
                    {/* Permanently deleting a log book is admin-only — removing an employee from the roster never touches their logs. */}
                    {isAdmin && (
                    <button
                      onClick={() => {
                        const count = driverLogs.filter((l) => l.driver === name).length;
                        const typed = prompt(`This permanently deletes ALL ${count} log${count !== 1 ? 's' : ''} for ${name}, from every week. It can't be undone.\n\nTo confirm, type their name exactly:\n${name}`);
                        if (typed === null) return;
                        if (typed.trim().toLowerCase() !== name.trim().toLowerCase()) { alert('Name did not match — nothing was deleted.'); return; }
                        removeDriverEntirely(name);
                      }}
                      className="text-xs underline"
                      style={{ color: '#E07A5F' }}
                    >
                      Remove driver
                    </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
          {driverNames.length === 0 ? (
            <p className="text-sm" style={{ color: COLORS.inkDim }}>No driver logs yet.</p>
          ) : (
            <React.Fragment>
              <div className="flex items-center justify-between mb-4">
                <button onClick={() => setDriverLogWeekOffset(driverLogWeekOffset - 1)} className="text-lg px-2" style={{ color: COLORS.inkDim }}>←</button>
                <div className="text-center">
                  <p className="font-display font-bold">{fmtWeekRange(driverLogWeekStart)}</p>
                </div>
                <button
                  onClick={() => setDriverLogWeekOffset(Math.min(0, driverLogWeekOffset + 1))}
                  disabled={driverLogWeekOffset >= 0}
                  className="text-lg px-2"
                  style={{ color: COLORS.inkDim, opacity: driverLogWeekOffset >= 0 ? 0.3 : 1 }}
                >
                  →
                </button>
              </div>

              <div className="space-y-3 mb-4">
                {driverNames.map((name) => {
                  const logsThisWeek = driverLogsThisWeek(name);
                  const isOpen = expandedDriverFolder === name;
                  return (
                    <div key={name} className="rounded-lg overflow-hidden" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
                      <button onClick={() => setExpandedDriverFolder(isOpen ? null : name)} className="w-full flex items-center justify-between p-4">
                        <span className="font-display font-semibold">📁 {name}</span>
                        <span className="text-xs" style={{ color: COLORS.inkDim }}>{logsThisWeek.length} log{logsThisWeek.length !== 1 ? 's' : ''} this week {isOpen ? '▲' : '▼'}</span>
                      </button>
                      {isOpen && (
                        <div className="p-4 pt-0">
                          <div className="mb-3"><EmailLogsPanel key={name} driver={name} allLogs={driverLogs} preTrips={preTripInspections} unitPlates={unitPlates} /></div>
                          {logsThisWeek.length === 0 ? (
                            <p className="text-sm" style={{ color: COLORS.inkDim }}>No logs this week.</p>
                          ) : (
                            <div className="space-y-2">
                              {logsThisWeek.map((l) => (
                                editingDriverLogId === l.id ? (
                                  <DriverLogEditCard
                                    key={l.id}
                                    log={l}
                                    trailers={trailersForLog(l, driverLogs, preTripInspections, unitPlates)}
                                    onCloseLog={adminCloseDriverLog}
                                    onSplitLog={adminSplitDriverLog}
                                    onSave={(patch) => { updateDriverLog(l.id, patch); setEditingDriverLogId(null); }}
                                    onDelete={() => deleteDriverLog(l.id)}
                                    onAddMissed={(status, time, note) => addMissedStatusChange(l.id, status, time, note)}
                                    onUpdateChange={(changeId, patch) => updateDriverStatusChange(l.id, changeId, patch)}
                                    onRemoveChange={(changeId) => removeDriverStatusChange(l.id, changeId)}
                                    onCancel={() => setEditingDriverLogId(null)}
                                    isAdmin={adminAccess}
                                  />
                                ) : (
                                  <button
                                    key={l.id}
                                    onClick={() => setEditingDriverLogId(l.id)}
                                    className="w-full text-left rounded-lg p-3"
                                    style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}
                                  >
                                    <div className="flex items-center justify-between mb-1">
                                      <span className="font-semibold text-sm">{fmtDate(l.start)}</span>
                                      <span className="underline text-xs" style={{ color: COLORS.accent }}>Edit</span>
                                    </div>
                                    <div className="flex items-center justify-between text-xs" style={{ color: COLORS.inkDim }}>
                                      <span>{driverDaySummaryLabel(l.statusChanges)}</span>
                                      <span>{l.end ? '✓ Closed' : 'Still open'}</span>
                                    </div>
                                    {l.signature && <p className="text-xs mt-1" style={{ color: COLORS.done }}>✓ Signed</p>}
                                    {approvalStateById[l.id] && <div className="mt-1"><ApprovalStatusChip state={approvalStateById[l.id]} /></div>}
                                  </button>
                                )
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <Btn onClick={() => openApprovalsPage(screen)}>✅ Review driver logs to approve{approvalPendingCount > 0 ? ` (${approvalPendingCount})` : ''}</Btn>
              <p className="text-xs mt-2" style={{ color: COLORS.line }}>Driver logs are approved on the same review page as timesheets, one at a time. Drivers can edit their own logs for 7 days, then they lock. If a driver changes an approved log, it goes back to needing approval.</p>
            </React.Fragment>
          )}
          </AdminSection>
          )}

          {(isAdmin || isSafety) && (
          <AdminSection
            icon="🔧"
            title="Pre-Trips"
            expanded={expandedAdmin === 'preTrips'}
            onToggle={() => setExpandedAdmin(expandedAdmin === 'preTrips' ? null : 'preTrips')}
          >
          {preTripUnitNames.length === 0 ? (
            <p className="text-sm" style={{ color: COLORS.inkDim }}>No pre-trip inspections yet.</p>
          ) : (
            <div className="space-y-3">
              {preTripUnitNames.map((unitName) => {
                const inspections = preTripInspectionsForUnit(unitName);
                const isOpen = expandedPreTripUnitFolder === unitName;
                return (
                  <div key={unitName} className="rounded-lg overflow-hidden" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
                    <button
                      onClick={() => setExpandedPreTripUnitFolder(isOpen ? null : unitName)}
                      className="w-full flex items-center justify-between p-4"
                    >
                      <span className="font-display font-semibold">📁 {unitName}</span>
                      <span className="text-xs" style={{ color: COLORS.inkDim }}>{inspections.length} inspection{inspections.length !== 1 ? 's' : ''} {isOpen ? '▲' : '▼'}</span>
                    </button>
                    {isOpen && (
                      <div className="p-4 pt-0 space-y-2">
                        {inspections.map((insp) => {
                          const deficiencyCount = (insp.units || []).reduce((sum, u) => sum + u.items.filter((i) => i.status === 'deficiency').length, 0);
                          const isExpanded = expandedPreTripId === insp.id;
                          return isExpanded ? (
                            <div key={insp.id}>
                              <button onClick={() => setExpandedPreTripId(null)} className="text-xs underline mb-2" style={{ color: COLORS.accent }}>← Back to list</button>
                              <PreTripInspectionDetail inspection={insp} onDelete={() => deletePreTripInspection(insp.id)} />
                            </div>
                          ) : (
                            <button
                              key={insp.id}
                              onClick={() => setExpandedPreTripId(insp.id)}
                              className="w-full text-left rounded-lg p-3"
                              style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-sm font-semibold">{fmtDate(insp.time)}</span>
                                <span className="text-xs" style={{ color: COLORS.inkDim }}>{insp.driver}</span>
                              </div>
                              <div className="flex items-center justify-between text-xs mt-1" style={{ color: deficiencyCount > 0 ? '#E07A5F' : COLORS.inkDim }}>
                                <span>{deficiencyCount > 0 ? `${deficiencyCount} issue${deficiencyCount > 1 ? 's' : ''} found` : 'No issues'}</span>
                                <span className="underline" style={{ color: COLORS.accent }}>View</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          </AdminSection>
          )}

          {adminAccess && (
          <AdminSection
            icon="💵"
            title="Extra-Task Billing"
            expanded={expandedAdmin === 'billing'}
            onToggle={() => setExpandedAdmin(expandedAdmin === 'billing' ? null : 'billing')}
          >
          {/* ---- Production billing email ---- */}
          <div className="rounded-lg p-5" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
            <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>Where the extra-tasks billing summary goes. It is sent automatically on the 1st and the 16th.</p>
            <ExtraTypesEditor types={productionSettings.extraTypes || []} onSave={(extraTypes) => persistProductionSettings({ ...productionSettings, extraTypes })} />
            <BillingEmailEditor value={productionSettings.billingEmail} onSave={(email) => persistProductionSettings({ ...productionSettings, billingEmail: email })} />
            <BillingSendNow billingEmail={productionSettings.billingEmail} />
          </div>
          </AdminSection>
          )}

          {adminAccess && (
          <AdminSection
            icon="🛢️"
            title="Oil Change & Voltage Alerts"
            expanded={expandedAdmin === 'oilVoltage'}
            onToggle={() => setExpandedAdmin(expandedAdmin === 'oilVoltage' ? null : 'oilVoltage')}
          >
          <div className="rounded-lg p-5 space-y-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
            <div>
              <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>
                Hours since a unit's last oil change before a red work order gets auto-created on the board.
                Set each unit's starting baseline from Unit Numbers.
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  value={productionSettings.oilChangeIntervalHours ?? DEFAULT_OIL_CHANGE_INTERVAL_HOURS}
                  onChange={(e) => persistProductionSettings({ ...productionSettings, oilChangeIntervalHours: parseFloat(e.target.value) || 0 })}
                  className="w-24 rounded-lg px-3 py-2 text-sm"
                  style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                />
                <span className="text-sm" style={{ color: COLORS.inkDim }}>hours</span>
              </div>
            </div>
            <div className="pt-3" style={{ borderTop: `1px solid ${COLORS.line}` }}>
              <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>
                Stay signed in: how many hours after someone's last use the app lets them straight back in without picking their name again. 0 = always ask. Logging out always ends it.
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  value={productionSettings.sessionHours ?? 12}
                  onChange={(e) => persistProductionSettings({ ...productionSettings, sessionHours: Math.max(0, parseFloat(e.target.value) || 0) })}
                  className="w-24 rounded-lg px-3 py-2 text-sm"
                  style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                />
                <span className="text-sm" style={{ color: COLORS.inkDim }}>hours</span>
              </div>
            </div>
            <div className="pt-3" style={{ borderTop: `1px solid ${COLORS.line}` }}>
              <p className="text-xs" style={{ color: COLORS.inkDim }}>
                Voltage cutoffs for the low-voltage banner — 24V machines vs. 12V trucks/pickups:
              </p>
              <p className="text-sm font-mono mt-1">Machines: below {LOW_VOLTAGE_CUTOFF_24V}V &nbsp;•&nbsp; Vehicles: below {LOW_VOLTAGE_CUTOFF_12V}V</p>
            </div>
          </div>
          </AdminSection>
          )}
        </div>

        {showTimesheetMigration && (
          <DataMigrationOverlay onClose={() => setShowTimesheetMigration(false)} />
        )}
      </div>
    );
}
