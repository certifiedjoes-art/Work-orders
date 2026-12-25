// Extracted from App — renders the bankedHours screen.
// App still owns every piece of state; values arrive through the ctx prop.
function BankedHoursScreen({ ctx }) {
  const { productionShifts, currentMechanic, isOnline, pendingWriteCount, setScreen, landingScreenFor, patchOneProductionShift, isAdmin, isSafety } = ctx;
const wtShifts = productionShifts.filter((x) => shiftIsCapped(x.machine));
    const mineShifts = wtShifts.filter((x) => x.employee === currentMechanic);
    const myBalance = bankedBalanceFor(mineShifts);
    const byPerson = {};
    wtShifts.forEach((x) => { (byPerson[x.employee] = byPerson[x.employee] || []).push(x); });
    const people = Object.keys(byPerson)
      .map((name) => {
        const list = byPerson[name];
        const bal = bankedBalanceFor(list);
        const since = list.filter((x) => shiftBankedOutHours(x) > 0 && x.start).map((x) => x.start).sort()[0] || null;
        return { name, bal, since };
      })
      .sort((a, b) => b.bal - a.bal || a.name.localeCompare(b.name));
    return (
      <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
        {FONT_STYLE}
        <OfflineBanner isOnline={isOnline} pendingCount={pendingWriteCount} />
        <div className="max-w-3xl mx-auto">
          <button onClick={() => setScreen(landingScreenFor(currentMechanic))} className="font-display text-xs uppercase tracking-wider mb-6 focus:outline-none hover:opacity-70 transition-opacity" style={{ color: COLORS.inkDim }}>
            ← Back
          </button>
          <h1 className="font-display text-3xl font-bold mb-1">🏦 Banked hours</h1>
          <p className="text-xs mb-5" style={{ color: COLORS.inkDim }}>Timesheets on WT1 can't go over {SHIFT_MAX_HOURS} hours. Anything over is banked here, to be added to a day that has room.</p>
          {mineShifts.length > 0 && (
            myBalance > 0 ? (
              <BankedHoursCard
                shifts={mineShifts}
                onAdd={(target, hrs) => patchOneProductionShift(target.id, { bankedIn: [...(target.bankedIn || []), { hours: hrs, at: new Date().toISOString() }] })}
              />
            ) : (
              <div className="rounded-lg p-4 mb-5" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
                <p className="text-sm font-semibold">You have no banked hours.</p>
              </div>
            )
          )}
          {(isAdmin || isSafety) && (
            <React.Fragment>
              <p className="font-display text-xs uppercase tracking-wider mb-2" style={{ color: COLORS.inkDim }}>WT1 employees</p>
              {people.length === 0 ? (
                <p className="text-sm" style={{ color: COLORS.inkDim }}>No WT1 timesheets yet.</p>
              ) : (
                <div className="space-y-2">
                  {people.map((pp) => (
                    <div key={pp.name} className="flex items-center justify-between rounded-lg px-4 py-3" style={{ background: COLORS.surface, border: `1px solid ${pp.bal > 0 ? COLORS.accent : COLORS.line}` }}>
                      <div>
                        <p className="text-sm font-semibold">{pp.name}</p>
                        {pp.bal > 0 && pp.since && <p className="text-xs" style={{ color: COLORS.inkDim }}>Banking since {fmtDate(pp.since)}</p>}
                      </div>
                      <span className="font-bold" style={{ color: pp.bal > 0 ? COLORS.accent : COLORS.inkDim }}>{fmtHours(pp.bal)}</span>
                    </div>
                  ))}
                </div>
              )}
            </React.Fragment>
          )}
        </div>
      </div>
    );
}
