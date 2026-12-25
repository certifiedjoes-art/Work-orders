// Extracted from App — renders the settings screen.
// App still owns every piece of state; values arrive through the ctx prop.
function SettingsScreen({ ctx }) {
  const { currentMechanic, pushTokens, setScreen, landingScreenFor, t, isAdmin, pushMessages, timesheetSettings, startChangePin, toggleBiometric } = ctx;
const slug = slugForMechanic(currentMechanic);
    const tokenInfo = pushTokens[slug];
    const pushEnabled = tokenInfo ? tokenInfo.enabled !== false : true;
    return (
      <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
        {FONT_STYLE}
        <div className="max-w-lg mx-auto">
          <button onClick={() => setScreen(landingScreenFor(currentMechanic))} className="font-display text-xs uppercase tracking-wider mb-6 focus:outline-none hover:opacity-70 transition-opacity" style={{ color: COLORS.inkDim }}>
            {t('backToBoard')}
          </button>
          <h1 className="font-display text-3xl font-bold mb-8">Settings</h1>

          {isAdmin && (
            <div className="rounded-lg p-5 mb-4" style={{ background: COLORS.surface, border: `2px solid ${isCampIpad() ? COLORS.accent : COLORS.line}` }}>
              <span className="text-sm font-semibold block" style={{ color: COLORS.ink }}>🏕️ Camp iPad mode — {isCampIpad() ? 'ON for this device' : 'off'}</span>
              <span className="text-xs block mb-3" style={{ color: COLORS.inkDim }}>
                For a shared tablet in camp. Everyone signs in with their name and PIN every time, and the tablet signs them out by itself when they're done. Their clock keeps running. This only changes this one device.
              </span>
              <Btn onClick={async () => {
                const turningOn = !isCampIpad();
                if (!confirm(turningOn ? 'Turn this device into the Camp iPad?\n\nYou will be signed out and the tablet will show the name list.' : 'Turn Camp iPad mode OFF on this device?')) return;
                try { if (turningOn) localStorage.setItem('campIpadMode', '1'); else localStorage.removeItem('campIpadMode'); } catch (e) { alert("Couldn't save that on this device."); return; }
                if (turningOn) {
                  try { localStorage.removeItem('sessionMechanic'); localStorage.removeItem('sessionLastActive'); } catch (e) { /* ignore */ }
                  await firebase.auth().signOut().catch(() => {});
                }
                window.location.reload();
              }}>{isCampIpad() ? 'Turn off Camp iPad mode' : 'Make this the Camp iPad'}</Btn>
            </div>
          )}

          {isAdmin && (
            <div className="rounded-lg p-5 mb-4" style={{ background: COLORS.surface, border: `2px solid ${isLowData() ? COLORS.accent : COLORS.line}` }}>
              <span className="text-sm font-semibold block" style={{ color: COLORS.ink }}>📶 Low data mode — {isLowData() ? 'ON for this device' : 'off'}</span>
              <span className="text-xs block mb-3" style={{ color: COLORS.inkDim }}>
                For a device on a weak or capped connection (like a hotspot). Timesheets only — no maps, Samsara, work orders or safety. After someone signs in it only downloads the last 14 days. And it does <b>not</b> update itself when a new version is pushed. Turn it off once you're somewhere with good data. This only changes this one device.
              </span>
              <Btn onClick={async () => {
                const turningOn = !isLowData();
                if (!confirm(turningOn ? 'Turn Low data mode ON for this device?\n\nIt will only show timesheets, and stop updating itself.' : 'Turn Low data mode OFF for this device?\n\nIt will download the newest version (about 5 MB) and go back to the full app.')) return;
                try { if (turningOn) localStorage.setItem('lowDataMode', '1'); else localStorage.removeItem('lowDataMode'); } catch (e) { alert("Couldn't save that on this device."); return; }
                if (!turningOn) {
                  // Back to normal: forget the frozen copy so it picks up the latest version.
                  try {
                    const regs = await navigator.serviceWorker.getRegistrations();
                    await Promise.all(regs.map((r) => r.unregister()));
                    const keys = await caches.keys();
                    await Promise.all(keys.map((k) => caches.delete(k)));
                  } catch (e) { /* ignore */ }
                }
                window.location.reload();
              }}>{isLowData() ? 'Turn off Low data mode' : 'Turn on Low data mode'}</Btn>
              {isLowData() && (
                <div className="mt-4 pt-4" style={{ borderTop: `1px solid ${COLORS.line}` }}>
                  <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>
                    Want this device on the newest version but still in Low data mode? Tap below on a good connection. It downloads about 5 MB and restarts the app.
                  </p>
                  <Btn variant="ghost" onClick={async () => {
                    if (!confirm('Update this device to the newest version now? It downloads about 5 MB and restarts the app.')) return;
                    try {
                      const regs = await navigator.serviceWorker.getRegistrations();
                      await Promise.all(regs.map((r) => r.unregister()));
                      const keys = await caches.keys();
                      await Promise.all(keys.map((k) => caches.delete(k)));
                    } catch (e) { /* ignore */ }
                    window.location.reload();
                  }}>🔄 Update this device now</Btn>
                </div>
              )}
            </div>
          )}

          <div className="rounded-lg p-5" style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}` }}>
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <span className="text-sm font-semibold block" style={{ color: COLORS.ink }}>🔔 Shift reminders</span>
                <span className="text-xs" style={{ color: COLORS.inkDim }}>
                  A push notification 5 minutes before your shift starts and ends.
                </span>
              </div>
              <input
                type="checkbox"
                checked={pushEnabled}
                onChange={async (e) => {
                  if (e.target.checked) {
                    localStorage.setItem('pushAsked_' + currentMechanic, '1');
                    const ok = await registerPushNotifications(currentMechanic);
                    if (!ok) alert("Couldn't enable notifications — check that this phone allows notifications for this app in its system settings, then try again.");
                  } else {
                    await setPushEnabled(currentMechanic, false);
                  }
                }}
                className="w-5 h-5 flex-shrink-0"
                style={{ accentColor: COLORS.accent }}
              />
            </label>
          </div>

          {isAdmin && (
            <div className="rounded-lg p-5 mt-4" style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}` }}>
              <h2 className="font-display text-sm font-bold uppercase tracking-wide mb-4">🔔 Push Notification Wording</h2>
              <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>What everyone's shift-reminder notifications actually say.</p>
              <PushMessageEditor pushMessages={pushMessages} onSave={savePushMessages} />
            </div>
          )}

          {isAdmin && (
            <div className="rounded-lg p-5 mt-4" style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}` }}>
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
                  <span className="text-xs" style={{ color: COLORS.inkDim }}>Turn off to pause the weekly timesheet and backup emails without deleting the addresses above. The monthly summary isn't affected by this.</span>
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
          )}

          <div className="rounded-lg p-5 mt-4 space-y-1" style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}` }}>
            <button
              onClick={startChangePin}
              className="w-full flex items-center gap-3 text-left px-3 py-3 rounded-lg font-display font-semibold text-sm uppercase tracking-wide transition-all hover:scale-102"
              style={{ color: COLORS.ink, background: COLORS.surfaceRaised }}
            >
              <span style={{ fontSize: '1.1rem' }}>🔑</span>
              Change PIN
            </button>
            <button
              onClick={toggleBiometric}
              className="w-full flex items-center gap-3 text-left px-3 py-3 rounded-lg font-display font-semibold text-sm uppercase tracking-wide transition-all hover:scale-102"
              style={{ color: COLORS.ink, background: COLORS.surfaceRaised }}
            >
              <span style={{ fontSize: '1.1rem' }}>🔓</span>
              {!!localStorage.getItem('webauthn_cred_' + currentMechanic) ? 'Turn off Face/Touch ID' : 'Enable Face/Touch ID'}
            </button>
          </div>
        </div>
      </div>
    );
}
