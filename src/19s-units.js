// Extracted from App — renders the units screen.
// App still owns every piece of state; values arrive through the ctx prop.
function UnitsScreen({ ctx }) {
  const { isOnline, pendingWriteCount, lowVoltageUnits, oilBannerUnits, showSidebar, setShowSidebar, currentMechanic, isAdmin, isSafety, isForeman, productionShifts, usesShiftScreen, jobTypeFor, admins, hasBoardAccess, todaysJobChoice, altListFor, setScreen, setExpandedAdmin, setCurrentMechanic, t, units, editingUnitName, renamedUnitText, setRenamedUnitText, renameUnit, setEditingUnitName, unitTypes, setUnitType, SUPPORT_TYPE_LABELS, MACHINE_TYPE_LABELS, editingPlateForUnit, plateDraftText, setPlateDraftText, setEditingPlateForUnit, unitPlates, unitIconOverrides, machineIconOverrides, uploadingUnitIconSlug, iconUploadPct, uploadUnitIcon, resetUnitIcon, VEHICLE_UNIT_TYPES, setEditingDriversForUnit, editingDriversForUnit, vehicleDriverAssignments, mechanics, toggleVehicleDriver, samsaraDiagnostics, setEditingOilBaselineForUnit, editingOilBaselineForUnit, oilChangeDates, oilReminders, oilManualHours, setManualOilChange, oilChangeBaselines, setOilChangeBaseline, voltageMonitoringDisabled, toggleVoltageMonitoring, showAddUnit, newUnitName, setNewUnitName, newUnitTypeDraft, newUnitPlate, setNewUnitPlate, setNewUnitTypeDraft, addUnit, setShowAddUnit } = ctx;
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
          <div className="flex items-center justify-between mb-6">
            <button onClick={() => setScreen('admin')} className="font-display text-xs uppercase tracking-wider focus:outline-none hover:opacity-70 transition-opacity" style={{ color: COLORS.inkDim }}>
              {t('backToBoard')}
            </button>
            <button
              onClick={() => setShowSidebar(true)}
              className="text-3xl leading-none px-3 py-2 rounded-lg transition-all hover:scale-105"
              style={{ color: COLORS.accent, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}
            >
              ☰
            </button>
          </div>
          <h1 className="font-display text-3xl font-bold mb-2">🔢 Unit Numbers</h1>
          <p className="text-xs mb-4" style={{ color: COLORS.inkDim }}>
            The same units used for work orders. Tagging a unit here is what decides who's a mechanic vs. an operator when you invite or reassign someone — untagged units still work fine for work orders, they just won't show up as pickable in Timesheets.
          </p>
          <div className="rounded-lg p-5" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
            {units.length === 0 ? (
              <p className="text-sm mb-3" style={{ color: COLORS.inkDim }}>No units added yet.</p>
            ) : (
              <div className="space-y-2 mb-3">
                {units.slice().sort((a, b) => a.localeCompare(b)).map((u) => (
                  <div key={u} className="rounded-lg px-3 py-2" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>
                    {editingUnitName === u ? (
                      <div className="flex items-center gap-2">
                        <TextInput
                          value={renamedUnitText}
                          onChange={(e) => setRenamedUnitText(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && renamedUnitText.trim() && renamedUnitText.trim() !== u && (async () => { await renameUnit(u, renamedUnitText); setEditingUnitName(null); })()}
                          className="flex-1 text-sm"
                          autoFocus
                        />
                        <button
                          onClick={async () => { await renameUnit(u, renamedUnitText); setEditingUnitName(null); }}
                          disabled={!renamedUnitText.trim() || renamedUnitText.trim() === u}
                          className="text-xs font-display uppercase tracking-wider font-semibold px-3 py-2 rounded-lg"
                          style={{ color: COLORS.accent, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}
                        >
                          Save
                        </button>
                        <button
                          onClick={() => setEditingUnitName(null)}
                          className="text-xs underline"
                          style={{ color: COLORS.inkDim }}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div>
                      <div className="flex items-center justify-between gap-2">
                        <button
                          onClick={() => { setEditingUnitName(u); setRenamedUnitText(u); }}
                          className="text-sm font-mono underline decoration-dotted text-left"
                          style={{ color: COLORS.ink }}
                          title="Tap to rename this unit"
                        >
                          {u}
                        </button>
                        <select
                          value={unitTypes[slugForUnit(u)] || ''}
                          onChange={(e) => setUnitType(u, e.target.value)}
                          className="text-xs rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2"
                          style={{ background: COLORS.surface, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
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
                      {unitNeedsPlate(unitTypes[slugForUnit(u)]) && (
                      <div className="mt-2 pt-2" style={{ borderTop: `1px solid ${COLORS.line}` }}>
                        {editingPlateForUnit === u ? (
                          <div className="flex items-center gap-2">
                            <TextInput value={plateDraftText} onChange={(e) => setPlateDraftText(e.target.value)} placeholder="Licence plate" autoCapitalize="characters" className="flex-1 text-sm" autoFocus />
                            <Btn onClick={async () => { try { await saveUnitPlate(u, plateDraftText.trim().toUpperCase()); setEditingPlateForUnit(null); } catch (e) { alert("Couldn't save — check your signal and try again."); } }}>Save</Btn>
                            <Btn variant="ghost" onClick={() => setEditingPlateForUnit(null)}>Cancel</Btn>
                          </div>
                        ) : (
                          <button
                            onClick={() => { setEditingPlateForUnit(u); setPlateDraftText((unitPlates || {})[slugForUnit(u)] || ''); }}
                            className="text-xs font-display uppercase tracking-wider underline"
                            style={{ color: COLORS.inkDim }}
                          >
                            🪪 Licence plate: {(unitPlates || {})[slugForUnit(u)] || 'Not set'}
                          </button>
                        )}
                      </div>
                      )}
                      {unitTypes[slugForUnit(u)] && (() => {
                        const uSlug = slugForUnit(u);
                        const uType = unitTypes[uSlug];
                        const customUrl = unitIconOverrides[uSlug];
                        const fallbackImage = machineIconOverrides[uType] || MACHINE_ICON_IMAGES[uType];
                        const isUploading = uploadingUnitIconSlug === uSlug;
                        return (
                          <div className="flex items-center gap-2 mt-2 pt-2" style={{ borderTop: `1px solid ${COLORS.line}` }}>
                            <div className="flex items-center justify-center flex-shrink-0" style={{ width: 32, height: 32, background: COLORS.surface, borderRadius: 6, border: `1px solid ${COLORS.line}` }}>
                              {customUrl || fallbackImage ? (
                                <img src={customUrl || fallbackImage} alt={u} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                              ) : (
                                <span style={{ fontSize: '1rem' }}>{MACHINE_ICONS[uType] || '📍'}</span>
                              )}
                            </div>
                            <span className="text-xs flex-1" style={{ color: COLORS.inkDim }}>
                              {customUrl ? `Custom icon for ${u}` : 'Using the type default'}
                            </span>
                            <label
                              className="text-xs font-semibold px-2 py-1.5 rounded-lg whitespace-nowrap cursor-pointer flex-shrink-0"
                              style={{ background: COLORS.surface, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
                            >
                              {isUploading ? `Uploading… ${iconUploadPct}%` : 'Upload'}
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                disabled={isUploading}
                                onChange={(e) => {
                                  const input = e.target;
                                  const file = input.files && input.files[0];
                                  // Don't clear the picker until the photo has been copied
                                  // and sent — clearing it early made iOS drop the file.
                                  if (file) uploadUnitIcon(uSlug, file).finally(() => { try { input.value = ''; } catch (err) { /* ignore */ } });
                                  else input.value = '';
                                }}
                              />
                            </label>
                            {customUrl && (
                              <button onClick={() => resetUnitIcon(uSlug)} className="text-xs underline flex-shrink-0" style={{ color: COLORS.line }}>
                                Reset
                              </button>
                            )}
                          </div>
                        );
                      })()}
                      {VEHICLE_UNIT_TYPES.includes(unitTypes[slugForUnit(u)]) && (
                      <div className="mt-2 pt-2" style={{ borderTop: `1px solid ${COLORS.line}` }}>
                        <button
                          onClick={() => setEditingDriversForUnit(editingDriversForUnit === u ? null : u)}
                          className="text-xs font-display uppercase tracking-wider underline"
                          style={{ color: COLORS.inkDim }}
                        >
                          🚗 Assigned drivers: {(vehicleDriverAssignments[slugForUnit(u)] || []).length ? (vehicleDriverAssignments[slugForUnit(u)] || []).join(', ') : 'None'}
                        </button>
                        {editingDriversForUnit === u && (
                          <div className="rounded-lg p-2 mt-2 max-h-48 overflow-y-auto" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
                            <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Just a label for who normally drives this — no connection to timesheets or production.</p>
                            {mechanics.slice().sort((a, b) => a.localeCompare(b)).map((m) => (
                              <label key={m} className="flex items-center gap-2 text-sm py-1 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={(vehicleDriverAssignments[slugForUnit(u)] || []).includes(m)}
                                  onChange={() => toggleVehicleDriver(u, m)}
                                />
                                <span>{m}</span>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                      )}
                      {TIMED_OIL_TYPES.includes(unitTypes[slugForUnit(u)]) && !(samsaraDiagnostics[slugForUnit(u)] && samsaraDiagnostics[slugForUnit(u)].hours != null) ? (
                      <div className="mt-2 pt-2" style={{ borderTop: `1px solid ${COLORS.line}` }}>
                        <button
                          onClick={() => setEditingOilBaselineForUnit(editingOilBaselineForUnit === u ? null : u)}
                          className="text-xs font-display uppercase tracking-wider underline"
                          style={{ color: COLORS.inkDim }}
                        >
                          🛢️ Last oil change: {oilChangeDates[slugForUnit(u)] || 'Not set'}{oilReminders[slugForUnit(u)] && oilReminders[slugForUnit(u)].on ? ` · reminder ${oilReminders[slugForUnit(u)].days} days` : ' · reminder off'}
                        </button>
                        {editingOilBaselineForUnit === u && (
                          <div className="rounded-lg p-2 mt-2" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
                            <ManualOilEditor
                              currentDate={oilChangeDates[slugForUnit(u)]}
                              currentHours={oilManualHours[slugForUnit(u)]}
                              reminder={oilReminders[slugForUnit(u)]}
                              onSave={(v) => setManualOilChange(u, v)}
                            />
                          </div>
                        )}
                      </div>
                      ) : (
                      <div className="mt-2 pt-2" style={{ borderTop: `1px solid ${COLORS.line}` }}>
                        <button
                          onClick={() => setEditingOilBaselineForUnit(editingOilBaselineForUnit === u ? null : u)}
                          className="text-xs font-display uppercase tracking-wider underline"
                          style={{ color: COLORS.inkDim }}
                        >
                          🛢️ Oil change baseline: {oilChangeBaselines[slugForUnit(u)] != null ? `${oilChangeBaselines[slugForUnit(u)]} hrs` : 'Not set'}
                        </button>
                        {editingOilBaselineForUnit === u && (
                          <div className="rounded-lg p-2 mt-2" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
                            <OilBaselineEditor
                              currentBaseline={oilChangeBaselines[slugForUnit(u)]}
                              currentHours={samsaraDiagnostics[slugForUnit(u)] && samsaraDiagnostics[slugForUnit(u)].hours}
                              onSave={(hours) => setOilChangeBaseline(u, hours)}
                            />
                          </div>
                        )}
                      </div>
                      )}
                      {unitTypes[slugForUnit(u)] && (
                      <div className="mt-2 pt-2" style={{ borderTop: `1px solid ${COLORS.line}` }}>
                        <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
                          <span className="font-display uppercase tracking-wider" style={{ color: COLORS.inkDim }}>
                            🔋 Low-voltage monitoring{voltageMonitoringDisabled[slugForUnit(u)] ? ' — OFF' : ' — ON'}
                          </span>
                          <input
                            type="checkbox"
                            checked={!voltageMonitoringDisabled[slugForUnit(u)]}
                            onChange={() => toggleVoltageMonitoring(u)}
                          />
                        </label>
                        <p className="text-xs mt-1" style={{ color: COLORS.inkDim }}>
                          Turn off for units with a battery master switch — otherwise it flags low voltage every time it's just parked and switched off.
                        </p>
                      </div>
                      )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
            {showAddUnit ? (
              <div className="space-y-2">
                <TextInput value={newUnitName} onChange={(e) => setNewUnitName(e.target.value)} placeholder="Unit number, e.g. UNIT-104" className="w-full" />
                {unitNeedsPlate(newUnitTypeDraft) && <TextInput value={newUnitPlate} onChange={(e) => setNewUnitPlate(e.target.value)} placeholder="Licence plate (optional)" autoCapitalize="characters" className="w-full" />}
                <select
                  value={newUnitTypeDraft}
                  onChange={(e) => setNewUnitTypeDraft(e.target.value)}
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
                <div className="flex gap-2">
                  <Btn onClick={async () => { await addUnit(newUnitTypeDraft); setNewUnitTypeDraft(''); }} disabled={!newUnitName.trim()}>Add unit</Btn>
                  <Btn variant="ghost" onClick={() => { setShowAddUnit(false); setNewUnitName(''); setNewUnitPlate(''); setNewUnitTypeDraft(''); }}>Cancel</Btn>
                </div>
              </div>
            ) : (
              <Btn variant="ghost" onClick={() => setShowAddUnit(true)}>+ Add unit</Btn>
            )}
          </div>
        </div>
      </div>
    );
}
