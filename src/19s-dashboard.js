// Extracted from App — renders the dashboard screen.
// App still owns every piece of state; values arrive through the ctx prop.
function DashboardScreen({ ctx }) {
  const { searchQuery, orders, lang, getAssignedMechanics, isOnBoard, setActiveUnit, setActiveOrderId, setScreen, setConfirmDelete, t, pullOffBoard, showFireworks, isOnline, pendingWriteCount, lowVoltageUnits, oilBannerUnits, pinModal, pinInput, setPinInput, pinError, submitPin, cancelPinModal, forgotPin, showEmailPrompt, currentMechanic, setShowEmailPrompt, showPushPrompt, setShowPushPrompt, offerBiometric, setOfferBiometric, showClockInPrompt, setShowClockInPrompt, clockIn, isAdmin, isForeman, isSafety, setShowSidebar, trainingMatrix, setTrainingMatrixExpanded, setEditingTrainingPersonId, showSidebar, productionShifts, usesShiftScreen, jobTypeFor, admins, hasBoardAccess, todaysJobChoice, altListFor, setExpandedAdmin, setCurrentMechanic, openEntry, openProductionShift, setSearchQuery, showDone, setShowDone, pullOntoBoard, scanningReceipt, handleScanReceipt, setShowAddOrder, showAddOrder, mechanics, units, setScanReviewData, createOrder, scanReviewData, samsaraHoursFor } = ctx;
const q = searchQuery.trim().toLowerCase();
    const searchResults = q
      ? orders.filter((o) => {
          const haystack = [
            getLocalizedText(o.description, lang),
            o.unit,
            ...getAssignedMechanics(o),
            o.status,
            ...(o.notes || []).map((n) => n.text),
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          return haystack.includes(q);
        })
      : [];
    const openOrders = orders
      .filter((o) => o.status !== 'Done')
      .slice()
      .sort((a, b) => {
        if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
        if (a.dueDate) return -1;
        if (b.dueDate) return 1;
        return 0;
      });

    // Only orders someone has actually pulled onto the board show here —
    // everything else stays tucked away in the dropdown until picked, so
    // the board doesn't get cluttered with every open job at once.
    const visibleOpenOrders = openOrders.filter(isOnBoard);
    const queuedOrders = openOrders.filter((o) => !isOnBoard(o));

    // Queued orders, grouped by unit for the "pull onto board" dropdown —
    // sorted numerically so "C10" comes after "C2", not before it.
    const queuedByUnit = {};
    queuedOrders.forEach((o) => {
      const key = o.unit || 'No unit';
      if (!queuedByUnit[key]) queuedByUnit[key] = [];
      queuedByUnit[key].push(o);
    });
    const queuedUnitGroups = Object.keys(queuedByUnit).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    const renderOrderCard = (o) => {
      const isDone = o.status === 'Done';
      const isOilAlert = o.oilChangeDue && !isDone;
      return (
        <div
          key={o.id}
          onClick={() => { setActiveUnit(o.unit); setActiveOrderId(o.id); setScreen('order'); setConfirmDelete(false); }}
          role="button"
          tabIndex={0}
          style={{
            background: isDone ? COLORS.line : COLORS.manila,
            color: isDone ? COLORS.inkDim : COLORS.ink2,
            border: isOilAlert ? `2px solid ${COLORS.danger}` : 'none',
          }}
          className="relative rounded-lg p-5 pl-8 text-left w-full focus:outline-none focus:ring-2 transition-all hover:scale-102 active:scale-98 cursor-pointer"
        >
          <PunchHole bg={isDone ? COLORS.line : COLORS.manila} />
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <p className="font-mono text-xs mb-1 font-semibold" style={{ color: isDone ? COLORS.line : '#5B5342' }}>{o.unit}</p>
              {isOilAlert && (
                <p className="font-display text-xs uppercase font-bold tracking-wide mb-1" style={{ color: COLORS.danger }}>🛢️ Oil change due</p>
              )}
              <p className="font-body font-semibold text-base leading-snug mb-2">{getLocalizedText(o.description, lang) || t('noDescription')}</p>
              <div className="flex flex-wrap items-center gap-4 font-mono text-xs" style={{ color: isDone ? COLORS.line : '#5B5342', opacity: isDone ? 0.6 : 1 }}>
                {getAssignedMechanics(o).length > 0 && <span>👤 {getAssignedMechanics(o).join(', ')}</span>}
                {o.dueDate && <span>📅 {fmtDate(o.dueDate)}</span>}
              </div>
            </div>
            <div className="flex flex-col items-end gap-2">
              <StatusStamp status={o.status} small t={t} />
              {!isDone && (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); pullOffBoard(o.id); }}
                  title="Take off the board — waiting on parts, etc."
                  className="text-xs px-2 py-1 rounded-full focus:outline-none"
                  style={{ color: '#8A7F5E', background: 'rgba(0,0,0,0.08)' }}
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        </div>
      );
    };

    return (
      <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
        {FONT_STYLE}
        <FireworksOverlay show={showFireworks} />
        <OfflineBanner isOnline={isOnline} pendingCount={pendingWriteCount} />
        <LowVoltageBanner lowUnits={lowVoltageUnits} />
        <OilOverdueBanner overdueUnits={oilBannerUnits} />
        <PinModalOverlay
          pinModal={pinModal}
          pinInput={pinInput}
          setPinInput={setPinInput}
          pinError={pinError}
          onSubmit={submitPin}
          onCancel={cancelPinModal}
          onForgot={forgotPin}
          t={t}
        />
        <EmailPromptOverlay
          show={showEmailPrompt}
          onSave={async (email) => {
            await saveMechanicEmail(currentMechanic, email);
            setShowEmailPrompt(false);
          }}
          onSkip={() => setShowEmailPrompt(false)}
        />
        <PushPromptOverlay
          show={showPushPrompt}
          mechanic={currentMechanic}
          onEnable={async () => {
            await registerPushNotifications(currentMechanic);
            setShowPushPrompt(false);
          }}
          onSkip={() => setShowPushPrompt(false)}
        />
        <BiometricOfferOverlay
          mechanic={offerBiometric}
          onEnable={async () => {
            const name = offerBiometric;
            setOfferBiometric(null);
            try {
              await registerBiometric(name);
            } catch (e) {
              // ignore — user can enable it later from the board
            }
          }}
          onSkip={() => setOfferBiometric(null)}
        />
        <ClockInPromptOverlay
          show={showClockInPrompt}
          mechanic={currentMechanic}
          onClockIn={async () => {
            setShowClockInPrompt(false);
            await clockIn();
          }}
          onSkip={() => setShowClockInPrompt(false)}
          t={t}
        />
        <div className="max-w-5xl mx-auto">
          <div className="flex items-start justify-between mb-10">
            <div>
              <p className="font-display text-xs uppercase mb-2" style={{ color: COLORS.accent, letterSpacing: '0.3em' }}>Harder Contracting</p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold">{t('board')}</h1>
              {(isAdmin || isForeman || isSafety) && (
                <button
                  onClick={() => setScreen('admin')}
                  className="font-display text-xs uppercase tracking-wider mt-2 focus:outline-none hover:opacity-70 transition-opacity"
                  style={{ color: COLORS.inkDim }}
                >
                  Admin →
                </button>
              )}
            </div>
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
              setShowClockInPrompt(false);
            }}
            t={t}
          />

          {(() => {
            const bannerJobType = jobTypeFor(currentMechanic);
            const isOpen = bannerJobType === 'mechanic' ? !!openEntry : !!openProductionShift;
            return (
              <button
                onClick={() => setScreen('shift')}
                className="w-full flex items-center justify-between rounded-2xl px-6 py-6 mb-8 transition-all hover:scale-102 active:scale-98 focus:outline-none focus:ring-2 shop-card"
                style={{
                  background: isOpen ? COLORS.accent : COLORS.surface,
                  border: `3px solid ${isOpen ? COLORS.accent : COLORS.line}`,
                }}
              >
                {bannerJobType === 'mechanic' ? (
                  <React.Fragment>
                    <div className="flex items-center gap-4">
                      <span style={{ fontSize: '2.5rem' }}>⏱️</span>
                      <div className="text-left">
                        <p className="font-display text-xl font-bold" style={{ color: openEntry ? '#1B1F19' : COLORS.ink }}>
                          {openEntry ? t('clockedIn') : t('timeClock')}
                        </p>
                        <p className="text-sm" style={{ color: openEntry ? '#1B1F19' : COLORS.inkDim, opacity: openEntry ? 0.75 : 1 }}>
                          {openEntry ? `${t('clockedInSince')} ${fmtTime(openEntry.clockIn)} — ${t('sinceTapToLog')}` : t('tapToClockIn')}
                        </p>
                      </div>
                    </div>
                    <span style={{ fontSize: '2rem', color: openEntry ? '#1B1F19' : COLORS.inkDim }}>→</span>
                  </React.Fragment>
                ) : (
                  <React.Fragment>
                    <div className="flex items-center gap-4">
                      <span style={{ fontSize: '2.5rem' }}>⏱️</span>
                      <div className="text-left">
                        <p className="font-display text-xl font-bold" style={{ color: openProductionShift ? '#1B1F19' : COLORS.ink }}>
                          {openProductionShift ? 'On shift' : 'Shift'}
                        </p>
                        <p className="text-sm" style={{ color: openProductionShift ? '#1B1F19' : COLORS.inkDim, opacity: openProductionShift ? 0.75 : 1 }}>
                          {openProductionShift ? `${openProductionShift.machine} — since ${fmtTime(openProductionShift.start)}` : 'Tap to clock in for the day'}
                        </p>
                      </div>
                    </div>
                    <span style={{ fontSize: '2rem', color: openProductionShift ? '#1B1F19' : COLORS.inkDim }}>→</span>
                  </React.Fragment>
                )}
              </button>
            );
          })()}

          <div className="relative mb-8">
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="w-full rounded-xl px-5 py-4 text-base focus:outline-none focus:ring-2"
              style={{ background: COLORS.surface, color: COLORS.ink, border: `2px solid ${COLORS.line}` }}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-lg"
                style={{ color: COLORS.inkDim }}
              >
                ✕
              </button>
            )}
          </div>

          {q ? (
            <div>
              <h2 className="font-display text-lg font-semibold uppercase tracking-wide mb-5">
                {searchResults.length} result{searchResults.length !== 1 ? 's' : ''} for "{searchQuery}"
              </h2>
              {searchResults.length === 0 ? (
                <div className="rounded-lg p-10 text-center" style={{ background: COLORS.surface, border: `2px dashed ${COLORS.line}` }}>
                  <p className="text-base" style={{ color: COLORS.inkDim }}>{t('noOrdersMatchSearch')}</p>
                </div>
              ) : (
                <div className="space-y-3">{searchResults.map(renderOrderCard)}</div>
              )}
              {!showDone && <div className="my-3"><Btn variant="ghost" onClick={() => setShowDone(true)}>Show finished jobs</Btn></div>}
            </div>
          ) : (
            <React.Fragment>
              <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
                <h2 className="font-display text-lg font-semibold uppercase tracking-wide">{t('openWorkOrders')}</h2>
                <div className="flex gap-2 flex-wrap">
                  <select
                    value=""
                    onChange={(e) => { if (e.target.value) pullOntoBoard(e.target.value); }}
                    disabled={queuedOrders.length === 0}
                    className="text-xs font-display uppercase tracking-wider font-semibold px-2 py-1.5 rounded-lg focus:outline-none focus:ring-2"
                    style={{ color: COLORS.accent, background: COLORS.surface, border: `1px solid ${COLORS.line}`, opacity: queuedOrders.length === 0 ? 0.5 : 1 }}
                  >
                    <option value="">
                      {queuedOrders.length === 0 ? 'Nothing queued' : `+ Pull a job onto the board (${queuedOrders.length} queued)`}
                    </option>
                    {queuedUnitGroups.map((unit) => (
                      <optgroup key={unit} label={unit}>
                        {queuedByUnit[unit].map((o) => (
                          <option key={o.id} value={o.id}>
                            {getLocalizedText(o.description, lang) || t('noDescription')}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <button
                    onClick={() => setScreen('machines')}
                    className="font-display text-xs uppercase tracking-wider font-semibold px-3 py-2 rounded-lg transition-all hover:scale-105"
                    style={{ color: COLORS.inkDim, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}
                  >
                    {t('viewByMachine')}
                  </button>
                  <label
                    className="font-display font-bold uppercase tracking-wide text-sm px-4 py-3 rounded-xl transition-all cursor-pointer text-center"
                    style={{ background: COLORS.surfaceRaised, color: COLORS.accent, border: `2px solid ${COLORS.accent}` }}
                  >
                    {scanningReceipt ? 'Reading photo…' : '📷 Scan a receipt'}
                    <input
                      type="file"
                      accept="image/*"
                     
                      className="hidden"
                      disabled={scanningReceipt}
                      onChange={(e) => {
                        const file = e.target.files && e.target.files[0];
                        if (file) handleScanReceipt(file);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  <Btn onClick={() => setShowAddOrder((s) => !s)}>{t('newWorkOrder')}</Btn>
                </div>
              </div>

              {showAddOrder && (
                <NewOrderForm
                  mechanics={mechanics}
                  units={units}
                  onCancel={() => { setShowAddOrder(false); setScanReviewData(null); }}
                  onSubmit={(data) => createOrder(data, scanReviewData ? scanReviewData.photoDataUrl : null)}
                  initialDescription={scanReviewData ? scanReviewData.description : ''}
                  initialUnit={scanReviewData ? scanReviewData.unit : ''}
                  scanBanner={!!scanReviewData}
                  samsaraHoursFor={samsaraHoursFor}
                  t={t}
                />
              )}

              {visibleOpenOrders.length === 0 ? (
                <div className="rounded-lg p-10 text-center" style={{ background: COLORS.surface, border: `2px dashed ${COLORS.line}` }}>
                  <p className="font-body text-base mb-2" style={{ color: COLORS.inkDim }}>
                    {queuedOrders.length > 0 ? 'Board is clear' : 'All caught up!'}
                  </p>
                  <p className="font-body text-sm" style={{ color: COLORS.line }}>
                    {queuedOrders.length > 0
                      ? `${queuedOrders.length} job${queuedOrders.length !== 1 ? 's' : ''} waiting in the dropdown above — pull one out when you're ready to start it.`
                      : t('noOpenOrders')}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {visibleOpenOrders.map(renderOrderCard)}
                </div>
              )}
            </React.Fragment>
          )}

          <p className="font-body text-xs mt-12 text-center" style={{ color: COLORS.line }}>All mechanics see the same board in real time</p>
        </div>
      </div>
    );
}
