// Extracted from App — renders the blocks screen.
// App still owns every piece of state; values arrive through the ctx prop.
function BlocksScreen({ ctx }) {
  const { isOnline, pendingWriteCount, lowVoltageUnits, oilBannerUnits, showSidebar, setShowSidebar, currentMechanic, isAdmin, isSafety, isForeman, productionShifts, usesShiftScreen, jobTypeFor, admins, hasBoardAccess, todaysJobChoice, altListFor, setScreen, setExpandedAdmin, setCurrentMechanic, t, blocks, unitTypes, persistBlocks, MACHINE_TYPE_LABELS, addingBlock, newBlockText, setNewBlockText, addBlock, setAddingBlock } = ctx;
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
          <h1 className="font-display text-3xl font-bold mb-4">📍 Block Numbers</h1>
          <div className="rounded-lg p-5" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
            {blocks.length === 0 ? (
              <p className="text-sm mb-3" style={{ color: COLORS.inkDim }}>No blocks added yet.</p>
            ) : (
              <div className="space-y-3 mb-3">
                {blocks.map((b) => {
                  const breakdown = blockProductionBreakdown(b, productionShifts, unitTypes);
                  return (
                    <div key={b} className="rounded-lg p-3" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-sm font-mono font-bold">{b}</span>
                        <button
                          onClick={() => persistBlocks(blocks.filter((x) => x !== b))}
                          className="text-xs"
                          style={{ color: COLORS.inkDim }}
                        >
                          Remove ×
                        </button>
                      </div>
                      {breakdown.length === 0 ? (
                        <p className="text-xs" style={{ color: COLORS.inkDim }}>No production logged in this block yet.</p>
                      ) : (
                        <div className="space-y-1.5">
                          {breakdown.map((row) => {
                            const parts = [];
                            if (row.type === 'buncher') parts.push(`${row.trees} trees`);
                            if (row.type === 'skidder' || row.type === 'processor') {
                              if (row.spruce) parts.push(`${row.spruce} spruce`);
                              if (row.aspen) parts.push(`${row.aspen} aspen`);
                              if (!row.spruce && !row.aspen) parts.push('0 spruce, 0 aspen');
                            }
                            if (row.type === 'loader') {
                              parts.push(`${row.loadCount || 0} loads`);
                            }
                            return (
                              <div key={row.type} className="flex items-center justify-between gap-2 text-xs">
                                <span style={{ color: COLORS.inkDim }}>
                                  {MACHINE_TYPE_LABELS[row.type]}
                                  <span style={{ opacity: 0.7 }}> ({[...row.machines].join(', ')})</span>
                                </span>
                                <span className="font-mono font-semibold">{parts.join(', ')}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            {addingBlock ? (
              <div className="flex gap-2">
                <TextInput value={newBlockText} onChange={(e) => setNewBlockText(e.target.value)} placeholder="e.g. 40-A" className="flex-1" />
                <Btn onClick={async () => { await addBlock(newBlockText); setNewBlockText(''); setAddingBlock(false); }} disabled={!newBlockText.trim()}>Add</Btn>
                <Btn variant="ghost" onClick={() => { setAddingBlock(false); setNewBlockText(''); }}>Cancel</Btn>
              </div>
            ) : (
              <Btn variant="ghost" onClick={() => setAddingBlock(true)}>+ Add block</Btn>
            )}
          </div>
        </div>
      </div>
    );
}
