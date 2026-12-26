// Extracted from App — renders the diagnostics screen.
// App still owns every piece of state; values arrive through the ctx prop.
function DiagnosticsScreen({ ctx }) {
  const { currentMechanic, setScreen, landingScreenFor, setStuckStatus, productionShifts, setStuckTracks, stuckTracks, mechanics, diagSearch, admins, roleFor, assignedUnitFor, unitTypes, jobTypeFor, usesShiftScreen, altListFor, timesheets, driverLogs, VEHICLE_UNIT_TYPES, hoursUntilInspectionExpires, hasValidInspection, isOnline, pendingWriteCount, stuckStatus, groupedUnitOptions, diagExampleChoice, setDiagExampleChoice, startViewAsExample, setDiagSearch, diagExpanded, setDiagExpanded, SUPPORT_TYPE_LABELS, MACHINE_TYPE_LABELS, startViewAs } = ctx;
if (currentMechanic !== DIAGNOSTICS_OWNER) {
      return (
        <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8 flex items-center justify-center">
          {FONT_STYLE}
          <div className="text-center">
            <p className="font-display text-lg font-bold mb-4">Not available</p>
            <Btn onClick={() => setScreen(landingScreenFor(currentMechanic))}>Back</Btn>
          </div>
        </div>
      );
    }
    // GPS tracks left "open" long after the shift ended make the recorder re-download them on every run
    // (that was most of the Firebase bill). This finds them (open for over 24 h) and closes them by writing
    // only a past endedAt — nothing is deleted, and the points list is never downloaded again to do it.
    const checkStuckTracks = async () => {
      setStuckStatus('Checking…');
      try {
        const snap = await firebase.database().ref('machineTrackRecords').orderByChild('endedAt').equalTo(null).once('value');
        const cutoff = Date.now() - 24 * 60 * 60 * 1000;
        const list = Object.values(snap.val() || {})
          .filter((t) => t && t.id && !t.endedAt && t.startedAt && new Date(t.startedAt).getTime() < cutoff)
          .map((t) => {
            const pts = Array.isArray(t.points) ? t.points : Object.values(t.points || {});
            const shift = productionShifts.find((x) => x.id === (t.shiftId || t.id));
            const endIso = shift && shift.end ? shift.end : new Date(new Date(t.startedAt).getTime() + 12 * 60 * 60 * 1000).toISOString();
            return { id: t.id, machine: t.machine, employee: t.employee, startedAt: t.startedAt, points: pts.length, endIso };
          });
        setStuckTracks(list);
        setStuckStatus(list.length ? '' : 'None stuck. Every open track started in the last 24 hours.');
      } catch (e) {
        setStuckStatus("Couldn't check. Check your signal and try again.");
      }
    };
    const closeStuckTracks = async () => {
      const list = stuckTracks || [];
      if (!list.length) return;
      if (!window.confirm(`Close ${list.length} stuck GPS track${list.length === 1 ? '' : 's'}? Nothing is deleted. They just stop being recorded.`)) return;
      // Each write gets 25 seconds to be confirmed by Firebase; the screen shows which track it is on and,
      // if one fails or times out, the reason, so a stall is never silent.
      const withTimeout = (promise, ms) => Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new Error('no answer from Firebase after ' + Math.round(ms / 1000) + ' seconds')), ms))]);
      let done = 0;
      const problems = [];
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        setStuckStatus(`Closing ${i + 1} of ${list.length} (${t.machine})…`);
        try {
          await withTimeout(firebase.database().ref('machineTrackRecords/' + t.id + '/endedAt').set(t.endIso), 25000);
          done++;
        } catch (e) {
          problems.push(`${t.machine}: ${e && e.message ? e.message : 'failed'}`);
        }
      }
      setStuckTracks(null);
      setStuckStatus(`Closed ${done} of ${list.length}.${problems.length ? ' Problems: ' + problems.join('; ') + '. Tap "Check for stuck tracks" to see what is still open.' : ' The recorder skips them from its next run.'}`);
    };
    const altLabel = (v) => (v === '__mechanic__' ? 'Mechanic' : v === '__cook__' ? 'Cook' : v === '__day__' ? 'Day rate' : v);
    const SCREEN_LABELS = { admin: 'Admin screen', shift: 'Shift screen (clock in / production / driver log)', dashboard: 'Work Order Board' };
    const people = mechanics.slice().sort((a, b) => a.localeCompare(b)).filter((n) => !diagSearch.trim() || n.toLowerCase().includes(diagSearch.trim().toLowerCase()));
    const profileFor = (n) => {
      const adm = admins.includes(n);
      const role = roleFor(n);
      const safe = role === 'safety';
      const unit = assignedUnitFor(n);
      const utype = unit ? unitTypes[slugForUnit(unit)] : null;
      const jt = jobTypeFor(n);
      const prod = usesShiftScreen(jt);
      const alts = altListFor(n);
      const hasBoard = !adm && alts.includes('__mechanic__');
      const landing = adm ? 'admin' : prod ? 'shift' : 'dashboard';
      // Mirrors the ☰ menu (SidebarMenu) so this shows what that person's menu holds.
      const menu = [];
      if (adm || safe) menu.push('Admin');
      menu.push('Shift');
      if (hasBoard) menu.push('Work Order Board');
      if (!adm) menu.push('Timesheets');
      menu.push('Maps', 'Highway Map');
      if (!adm) menu.push('Safety');
      if (adm) menu.push('Unit Numbers', 'Block Numbers');
      if (!prod) menu.push('Checklists');
      if (!prod || adm) menu.push('Oil Changes');
      menu.push('Settings');
      if (n === DIAGNOSTICS_OWNER) menu.push('Diagnostics');
      const clock = timesheets.find((t) => t.mechanic === n && !t.clockOut);
      const log = driverLogs.find((l) => l.driver === n && !l.end);
      const isVehicle = unit && VEHICLE_UNIT_TYPES.includes(utype);
      const hrsLeft = isVehicle ? hoursUntilInspectionExpires(unit, n) : null;
      const valid = isVehicle ? hasValidInspection(unit, n) : null;
      return { n, adm, role, unit, utype, jt, prod, alts, landing, menu, clock, log, isVehicle, hrsLeft, valid };
    };
    const roleColor = { admin: COLORS.accent, foreman: COLORS.progress, safety: COLORS.progress, employee: COLORS.inkDim };
    return (
      <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
        {FONT_STYLE}
        <OfflineBanner isOnline={isOnline} pendingCount={pendingWriteCount} />
        <div className="max-w-3xl mx-auto">
          <button onClick={() => setScreen(landingScreenFor(currentMechanic))} className="font-display text-xs uppercase tracking-wider mb-6 focus:outline-none hover:opacity-70 transition-opacity" style={{ color: COLORS.inkDim }}>
            ← Back
          </button>
          <h1 className="font-display text-3xl font-bold mb-1">🩺 Diagnostics</h1>
          <p className="text-xs mb-4" style={{ color: COLORS.inkDim }}>What each person gets when they sign in: their home screen, ☰ menu, unit, job and today's status. Tap a name, then "View the app as" to open the real screens exactly as they see them. Nothing you do there is saved, and only you can see this page.</p>
          {(() => {
            // Shifts that look wrong: forgotten open shifts, two open at once, or impossibly long ones.
            const cutoff = Date.now() - 21 * 24 * 3600 * 1000;
            const items = [];
            const openByPerson = {};
            productionShifts.forEach((sh) => {
              if (!sh.start) return;
              if (!sh.end) {
                (openByPerson[sh.employee] = openByPerson[sh.employee] || []).push(sh.start);
                const h = hoursOpenSince(sh.start);
                if (h > STALE_OPEN_HOURS) items.push({ key: 'po' + sh.id, when: sh.start, text: `${sh.employee} · ${sh.machine || 'shift'} · still open since ${fmtDate(sh.start)} ${fmtTime(sh.start)} (${Math.round(h)}h)` });
              } else if (new Date(sh.start).getTime() > cutoff) {
                const h = (new Date(sh.end) - new Date(sh.start)) / 3600000;
                if (h > STALE_OPEN_HOURS) items.push({ key: 'pl' + sh.id, when: sh.start, text: `${sh.employee} · ${sh.machine || 'shift'} · ${fmtDate(sh.start)} runs ${fmtHours(h)} (${fmtTime(sh.start)} to ${fmtDate(sh.end)} ${fmtTime(sh.end)})` });
              }
            });
            timesheets.forEach((e) => {
              if (!e.clockIn || cookDayInfo(e)) return;
              if (!e.clockOut) {
                (openByPerson[e.mechanic] = openByPerson[e.mechanic] || []).push(e.clockIn);
                const h = hoursOpenSince(e.clockIn);
                if (h > STALE_OPEN_HOURS) items.push({ key: 'to' + e.id, when: e.clockIn, text: `${e.mechanic} · timesheet · still open since ${fmtDate(e.clockIn)} ${fmtTime(e.clockIn)} (${Math.round(h)}h)` });
              } else if (new Date(e.clockIn).getTime() > cutoff) {
                const h = entryHours(e);
                if (h > STALE_OPEN_HOURS) items.push({ key: 'tl' + e.id, when: e.clockIn, text: `${e.mechanic} · timesheet · ${fmtDate(e.clockIn)} adds up to ${fmtHours(h)}` });
              }
            });
            Object.keys(openByPerson).forEach((name) => {
              if (openByPerson[name].length > 1) items.push({ key: 'dup' + name, when: openByPerson[name][0], text: `${name} has ${openByPerson[name].length} shifts open at the same time (started ${openByPerson[name].map((x) => fmtDate(x) + ' ' + fmtTime(x)).join(', ')})` });
            });
            items.sort((a, b) => new Date(b.when) - new Date(a.when));
            return (
              <div className="rounded-lg p-3 mb-4" style={{ background: COLORS.surface, border: `1px solid ${items.length ? '#E3A23C' : COLORS.line}` }}>
                <p className="font-display font-semibold text-sm mb-1">⚠ Needs attention {items.length ? `(${items.length})` : ''}</p>
                <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Shifts open more than {STALE_OPEN_HOURS} hours, two open at once, or longer than {STALE_OPEN_HOURS} hours (last 3 weeks). Based on what this device has loaded.</p>
                {items.length === 0 ? <p className="text-xs" style={{ color: COLORS.done }}>✓ Nothing looks wrong.</p> : items.map((it) => <p key={it.key} className="text-xs font-mono mb-1">{it.text}</p>)}
              </div>
            );
          })()}
          <div className="rounded-lg p-3 mb-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
            <p className="font-display font-semibold text-sm mb-1">🛰️ Stuck GPS tracks</p>
            <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Tracks still "open" from over a day ago make the server download them again and again, which drives up the Firebase bill. This finds them and closes them.</p>
            <Btn onClick={checkStuckTracks}>Check for stuck tracks</Btn>
            {stuckStatus && <p className="text-xs mt-2" style={{ color: COLORS.inkDim }}>{stuckStatus}</p>}
            {stuckTracks && stuckTracks.length > 0 && (
              <div className="mt-2">
                {stuckTracks.map((t) => (
                  <p key={t.id} className="text-xs font-mono mb-1">{t.machine} · {t.employee} · started {fmtDate(t.startedAt)} · {t.points.toLocaleString()} points</p>
                ))}
                <Btn onClick={closeStuckTracks} className="mt-2 w-full">Close these {stuckTracks.length} tracks</Btn>
              </div>
            )}
          </div>
          {(() => {
            const exOpts = {};
            const add = (key, label, unit, role) => { exOpts[key] = { label, unit, role }; };
            add('mechanic', 'Mechanic', '', 'employee');
            add('cook', 'Cook', '__cook__', 'employee');
            add('foreman', 'Foreman', '', 'foreman');
            add('safety', 'Safety coordinator', '', 'safety');
            const groups = groupedUnitOptions();
            groups.forEach((g) => g.units.forEach((u) => add('u:' + u, g.label + ' — ' + u, u, 'employee')));
            const chosen = exOpts[diagExampleChoice];
            return (
              <div className="rounded-lg p-3 mb-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
                <p className="font-display font-semibold text-sm mb-1">👁 See a job with nothing in it</p>
                <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Pick a job to see its screens as a made-up employee with no shifts, logs or timesheets. Nothing is saved. Machine-level info (like a machine's recent history) can still show.</p>
                <select value={diagExampleChoice} onChange={(e) => setDiagExampleChoice(e.target.value)} className="w-full rounded-lg px-3 py-2 text-sm mb-2 focus:outline-none focus:ring-2" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}>
                  <option value="">Pick a job…</option>
                  <optgroup label="Roles">
                    <option value="mechanic">Mechanic</option>
                    <option value="cook">Cook</option>
                    <option value="foreman">Foreman</option>
                    <option value="safety">Safety coordinator</option>
                  </optgroup>
                  {groups.map((g) => (
                    <optgroup key={g.label} label={g.label}>
                      {g.units.map((u) => <option key={u} value={'u:' + u}>{u}</option>)}
                    </optgroup>
                  ))}
                </select>
                <Btn onClick={() => { if (!chosen) { alert('Pick a job first.'); return; } startViewAsExample(chosen); }} className="w-full">👁 View blank example (read-only)</Btn>
              </div>
            );
          })()}
          <TextInput value={diagSearch} onChange={(e) => setDiagSearch(e.target.value)} placeholder="Search a name" className="w-full mb-4" />
          <div className="space-y-2">
            {people.map((n) => {
              const d = profileFor(n);
              const open = diagExpanded === n;
              return (
                <div key={n} className="rounded-lg" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
                  <button onClick={() => setDiagExpanded(open ? null : n)} className="w-full flex items-center justify-between gap-2 px-3 py-3 text-left">
                    <span>
                      <span className="font-display font-bold block">{n}</span>
                      <span className="text-xs" style={{ color: COLORS.inkDim }}>{d.unit ? `${d.unit}${d.utype ? ` (${SUPPORT_TYPE_LABELS[d.utype] || MACHINE_TYPE_LABELS[d.utype] || d.utype})` : ''}` : 'No unit assigned'}</span>
                    </span>
                    <span className="text-right">
                      <span className="text-xs font-semibold block uppercase" style={{ color: roleColor[d.role] || COLORS.inkDim }}>{d.role}</span>
                      <span className="text-xs" style={{ color: COLORS.inkDim }}>Home: {d.landing === 'dashboard' ? 'Board' : d.landing === 'shift' ? 'Shift' : 'Admin'}</span>
                    </span>
                  </button>
                  {open && (
                    <div className="px-3 pb-3 text-sm space-y-2" style={{ borderTop: `1px solid ${COLORS.line}` }}>
                      <p className="pt-2"><span style={{ color: COLORS.inkDim }}>Lands on: </span>{SCREEN_LABELS[d.landing]}</p>
                      <p><span style={{ color: COLORS.inkDim }}>Job type: </span>{d.jt === 'production' ? 'Production operator' : d.jt === 'cook' ? 'Cook' : 'Mechanic / support'}{d.prod ? ' (sees the production menu)' : ''}</p>
                      <p><span style={{ color: COLORS.inkDim }}>Alternate jobs: </span>{d.alts.length ? d.alts.map(altLabel).join(', ') : 'None'}</p>
                      <p><span style={{ color: COLORS.inkDim }}>☰ menu: </span>{d.menu.join(' · ')}</p>
                      <p><span style={{ color: COLORS.inkDim }}>Clocked in now: </span>{d.clock ? `Yes, since ${fmtDate(d.clock.clockIn)} ${fmtTime(d.clock.clockIn)}` : 'No'}</p>
                      <p><span style={{ color: COLORS.inkDim }}>Open driver log: </span>{d.log ? `Yes, started ${fmtDate(d.log.start)} ${fmtTime(d.log.start)}` : 'No'}</p>
                      {d.isVehicle && (
                        <p>
                          <span style={{ color: COLORS.inkDim }}>Pre-trip on {d.unit}: </span>
                          {d.valid ? `valid, about ${Math.max(0, Math.round(d.hrsLeft))} h left` : 'none in the last 24 h'}
                        </p>
                      )}
                      {n !== currentMechanic && (
                        <Btn onClick={() => startViewAs(n)} className="w-full">👁 View the app as {n} (read-only)</Btn>
                      )}
                      <p className="text-xs" style={{ color: COLORS.inkDim }}>If today's job was switched in the app ("Working as today"), their home screen and menu can differ from this for that day.</p>
                    </div>
                  )}
                </div>
              );
            })}
            {people.length === 0 && <p className="text-sm" style={{ color: COLORS.inkDim }}>No one matches that search.</p>}
          </div>
        </div>
      </div>
    );
}
