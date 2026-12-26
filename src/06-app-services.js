const DIAGNOSTICS_OWNER = 'Joe';
const EXAMPLE_VIEW_NAME = 'Example Employee';
// Phone app only: a small status line so we can see whether background sending is working.
function KeepAliveStatus() {
  const [, tick] = React.useState(0);
  React.useEffect(() => { const i = setInterval(() => tick((n) => n + 1), 3000); return () => clearInterval(i); }, []);
  const cap = window.Capacitor;
  if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return null;
  const ka = window.__keepAlive || {};
  const waiting = loadPendingWrites().length;
  const when = ka.lastWake ? new Date(ka.lastWake).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' }) : 'none yet';
  return (
    <p className="text-xs mb-3 px-1" style={{ color: COLORS.inkDim }}>
      Background send: {ka.running ? 'on' : 'off'} · last wake-up: {when} · waiting to send: {waiting}{ka.error ? ' · ' + ka.error : ''}
    </p>
  );
}

// ---- Admin production chart (same numbers as the Monday production summary Excel) ----
const DOWNTIME_FLAG_PCT = 10;
function shiftDowntimeHrs(s) {
  return ((s && s.downtimeLog) || []).reduce((sum, d) => {
    if (!d || !d.start) return sum;
    const end = d.end || s.end;
    if (!end) return sum;
    const ms = new Date(end) - new Date(d.start);
    return sum + (ms > 0 ? ms / 3600000 : 0);
  }, 0);
}
function prodWeekStart(dateStr) { // pay week runs Sunday–Saturday
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - dt.getDay());
  return localDateStr(dt);
}
function prodAddDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + n);
  return localDateStr(dt);
}
function ProductionChartScreen({ shifts, unitTypes, onBack, isOnline, pendingCount }) {
  const thisWeek = prodWeekStart(localDateStr(new Date()));
  const [weekStart, setWeekStart] = useState(prodAddDays(thisWeek, -7)); // last full week
  const weekEnd = prodAddDays(weekStart, 6);
  const [openName, setOpenName] = useState(null);
  const inWeek = shifts.filter((x) => {
    if (!x || !x.end || !x.employee) return false;
    const d = localDateFromIso(x.end);
    return d >= weekStart && d <= weekEnd;
  });
  const people = {};
  inWeek.forEach((x) => {
    const p = people[x.employee] || (people[x.employee] = { machines: [], days: {}, hours: 0, down: 0, trees: 0, spruce: 0, aspen: 0, loads: 0, piles: 0, types: {} });
    if (x.machine && !p.machines.includes(x.machine)) p.machines.push(x.machine);
    p.days[localDateFromIso(x.end)] = true;
    p.hours += shiftTotalHours(x);
    p.down += shiftDowntimeHrs(x);
    const type = machineType(x.machine, unitTypes);
    p.types[type] = true;
    if (type === 'buncher') p.trees += parseFloat(x.trees) || 0;
    if (type === 'skidder' || type === 'processor') { p.spruce += parseFloat(x.spruce) || 0; p.aspen += parseFloat(x.aspen) || 0; }
    if (type === 'loader') { p.loads += parseFloat(x.loadCount) || 0; p.piles += parseFloat(x.topPileCount) || 0; }
  });
  const names = Object.keys(people).sort((a, b) => a.localeCompare(b));
  const f1 = (n) => (Math.round(n * 10) / 10).toLocaleString();
  const f2 = (n) => (Math.round(n * 100) / 100).toFixed(2);
  const totalHours = names.reduce((a, n) => a + people[n].hours, 0);
  const totalDown = names.reduce((a, n) => a + people[n].down, 0);
  const Stat = ({ label, value }) => (
    <div><p className="text-xs" style={{ color: COLORS.inkDim }}>{label}</p><p className="text-sm font-semibold font-mono">{value}</p></div>
  );
  return (
    <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
      {FONT_STYLE}
      <OfflineBanner isOnline={isOnline} pendingCount={pendingCount} />
      <div className="max-w-3xl mx-auto">
        <button onClick={onBack} className="font-display text-xs uppercase tracking-wider mb-6 focus:outline-none" style={{ color: COLORS.inkDim }}>← Back</button>
        <h1 className="font-display text-3xl font-bold mb-1">📊 Production chart</h1>
        <div className="flex items-center justify-between my-4">
          <button onClick={() => setWeekStart(prodAddDays(weekStart, -7))} className="px-3 py-2 rounded-lg text-sm font-bold" style={{ background: COLORS.surfaceRaised }}>◀</button>
          <div className="text-center">
            <p className="text-sm font-semibold">{fmtDate(weekStart)} – {fmtDate(weekEnd)}</p>
            {weekStart !== thisWeek && <button onClick={() => setWeekStart(thisWeek)} className="text-xs underline" style={{ color: COLORS.accent }}>This week</button>}
          </div>
          <button onClick={() => setWeekStart(prodAddDays(weekStart, 7))} disabled={weekStart >= thisWeek} className="px-3 py-2 rounded-lg text-sm font-bold" style={{ background: COLORS.surfaceRaised, opacity: weekStart >= thisWeek ? 0.3 : 1 }}>▶</button>
        </div>
        {names.length === 0 ? (
          <p className="text-sm" style={{ color: COLORS.inkDim }}>No production shifts this week.</p>
        ) : (
          <div className="space-y-3">
            {names.map((n) => {
              const p = people[n];
              const prod = Math.max(0, p.hours - p.down);
              const pct = p.hours > 0 ? (p.down / p.hours) * 100 : 0;
              const flagged = pct >= DOWNTIME_FLAG_PCT;
              const stems = p.trees + p.spruce + p.aspen;
              const sa = p.types.skidder || p.types.processor;
              return (
                <div key={n} className="rounded-lg p-4" style={{ background: COLORS.surface, border: `${flagged ? 2 : 1}px solid ${flagged ? '#C1521A' : COLORS.line}` }}>
                  <div className="flex items-start justify-between gap-2 mb-3" onClick={() => setOpenName(openName === n ? null : n)} style={{ cursor: 'pointer' }}>
                    <div>
                      <p className="font-display text-lg font-bold">{n}</p>
                      <p className="text-xs" style={{ color: COLORS.inkDim }}>{p.machines.join(', ')} · {Object.keys(p.days).length} day{Object.keys(p.days).length === 1 ? '' : 's'}</p>
                    </div>
                    {flagged && <span className="text-xs font-bold" style={{ color: '#C1521A' }}>⚠ downtime</span>}
                  </div>
                  <div className="grid grid-cols-4 gap-3 mb-3">
                    <Stat label="Hours" value={f2(p.hours)} />
                    <Stat label="Downtime" value={f2(p.down)} />
                    <Stat label="Down %" value={p.hours > 0 ? pct.toFixed(1) + '%' : '—'} />
                    <Stat label="Productive" value={f2(prod)} />
                  </div>
                  <div className="grid grid-cols-4 gap-3">
                    {p.types.buncher && <Stat label="Trees" value={p.trees.toLocaleString()} />}
                    {sa && <Stat label="Spruce" value={p.spruce.toLocaleString()} />}
                    {sa && <Stat label="Aspen" value={p.aspen.toLocaleString()} />}
                    {p.types.loader && <Stat label="Loads" value={p.loads.toLocaleString()} />}
                    {p.types.loader && <Stat label="Top piles" value={p.piles.toLocaleString()} />}
                    {prod > 0 && stems > 0 && <Stat label="Stems / hr" value={f1(stems / prod)} />}
                    {prod > 0 && sa && <Stat label="Spruce / hr" value={f1(p.spruce / prod)} />}
                    {prod > 0 && sa && <Stat label="Aspen / hr" value={f1(p.aspen / prod)} />}
                    {prod > 0 && p.types.loader && <Stat label="Loads / hr" value={f1(p.loads / prod)} />}
                  </div>
                  <button type="button" onClick={() => setOpenName(openName === n ? null : n)} className="text-xs underline mt-3" style={{ color: COLORS.accent }}>
                    {openName === n ? 'Hide shifts' : `Show the ${inWeek.filter((x) => x.employee === n).length} shifts behind these numbers`}
                  </button>
                  {openName === n && (
                    <div className="mt-2 space-y-1">
                      {inWeek.filter((x) => x.employee === n).sort((a, b) => new Date(a.start || a.end) - new Date(b.start || b.end)).map((x) => {
                        const t = machineType(x.machine, unitTypes);
                        const counts = t === 'buncher' ? `${parseFloat(x.trees) || 0} trees`
                          : (t === 'skidder' || t === 'processor') ? `${parseFloat(x.spruce) || 0} spruce · ${parseFloat(x.aspen) || 0} aspen`
                          : t === 'loader' ? `${parseFloat(x.loadCount) || 0} loads · ${parseFloat(x.topPileCount) || 0} piles` : '';
                        const dh = shiftDowntimeHrs(x);
                        return (
                          <div key={x.id} className="rounded px-3 py-2 text-xs" style={{ background: COLORS.surfaceRaised }}>
                            <div className="flex justify-between"><span className="font-semibold">{fmtDate(localDateFromIso(x.end))} · {x.machine}{x.block ? ' · Block ' + x.block : ''}</span><span className="font-mono">{f2(shiftTotalHours(x))} h</span></div>
                            <div className="flex justify-between" style={{ color: COLORS.inkDim }}><span>{fmtTime(x.start)}–{fmtTime(x.end)}{dh > 0 ? ` · down ${f2(dh)} h` : ''}</span><span>{counts || '—'}</span></div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
            <div className="rounded-lg p-4" style={{ background: COLORS.surfaceRaised }}>
              <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: COLORS.inkDim }}>Total</p>
              <div className="grid grid-cols-4 gap-3">
                <Stat label="Hours" value={f2(totalHours)} />
                <Stat label="Downtime" value={f2(totalDown)} />
                <Stat label="Down %" value={totalHours > 0 ? ((totalDown / totalHours) * 100).toFixed(1) + '%' : '—'} />
                <Stat label="Productive" value={f2(Math.max(0, totalHours - totalDown))} />
              </div>
            </div>
            <p className="text-xs" style={{ color: COLORS.inkDim }}>Productive hours = hours minus downtime. Stems / hr = trees (or spruce + aspen) per productive hour. ⚠ = downtime is {DOWNTIME_FLAG_PCT}% or more of hours. Pay week runs Sunday–Saturday.</p>
          </div>
        )}
      </div>
    </div>
  );
}
function SidebarMenu({ show, onClose, mechanic, isAdmin, isSafety, isForeman, showBanked, isProduction, onOpenBoard, onNavigate, onLogout, onCheckUpdates, t }) {
  if (!show) return null;
  const item = (icon, label, onClick, color) => (
    <button
      onClick={() => { onClick(); onClose(); }}
      className="w-full flex items-center gap-3 text-left px-4 py-3.5 rounded-lg font-display font-semibold text-sm uppercase tracking-wide transition-all hover:scale-102"
      style={{ color: color || COLORS.ink, background: COLORS.surface }}
    >
      <span style={{ fontSize: '1.1rem' }}>{icon}</span>
      {label}
    </button>
  );
  return (
    <React.Fragment>
      <div
        onClick={onClose}
        className="fixed inset-0 z-40"
        style={{ background: 'rgba(0,0,0,0.6)' }}
      />
      <div
        className="fixed top-0 left-0 h-full z-50 overflow-y-auto"
        style={{ width: '85vw', maxWidth: 340, background: COLORS.bg, borderRight: `2px solid ${COLORS.line}`, boxShadow: '4px 0 20px rgba(0,0,0,0.4)' }}
      >
        <div className="p-5">
          <div className="flex items-center justify-between mb-6">
            <div>
              <p className="font-display text-xs uppercase" style={{ color: COLORS.accent, letterSpacing: '0.3em' }}>Harder Contracting</p>
              <p className="font-display text-xl font-bold mt-1">👤 {mechanic}</p>
            </div>
            <button onClick={onClose} className="text-2xl leading-none" style={{ color: COLORS.inkDim }}>✕</button>
          </div>

          {isLowData() ? (
            <div className="space-y-1 mb-4">
              {item('⏱️', 'Shift', () => onNavigate('shift'))}
              {showBanked && item('🏦', 'Banked hours', () => onNavigate('bankedHours'))}
              {isAdmin && item('📊', 'Production chart', () => onNavigate('prodChart'))}
              {!isAdmin && item('🗒️', 'Timesheets', () => onNavigate('myTimesheets'))}
              {isAdmin && item('⚙️', 'Settings', () => onNavigate('settings'))}
            </div>
          ) : (
          <React.Fragment>
          <div className="space-y-1 mb-4">
            {(isAdmin || isSafety) && item('🛠️', 'Admin', () => onNavigate('admin'))}
            {item('⏱️', 'Shift', () => onNavigate('shift'))}
            {onOpenBoard && item('📋', 'Work Order Board', onOpenBoard)}
            {showBanked && item('🏦', 'Banked hours', () => onNavigate('bankedHours'))}
            {isAdmin && item('📊', 'Production chart', () => onNavigate('prodChart'))}
            {!isAdmin && item('🗒️', 'Timesheets', () => onNavigate('myTimesheets'))}
            {item('🗺️', 'Maps', () => onNavigate('maps'))}
            {item('🛣️', 'Highway Map', () => onNavigate('highwayMap'))}
            {!isAdmin && item('🦺', 'Safety', () => onNavigate('safety'))}
            {isAdmin && item('🔢', 'Unit Numbers', () => onNavigate('units'))}
            {isAdmin && item('📍', 'Block Numbers', () => onNavigate('blocks'))}
            {!isProduction && item('📋', t('checklists'), () => onNavigate('checklists'))}
            {(!isProduction || isAdmin) && item('🛢️', 'Oil Changes', () => onNavigate('oilChanges'))}
            {item('⚙️', 'Settings', () => onNavigate('settings'))}
            {mechanic === DIAGNOSTICS_OWNER && item('🩺', 'Diagnostics', () => onNavigate('diagnostics'))}
          </div>

          <div className="h-px my-4" style={{ background: COLORS.line }} />

          <div className="space-y-1 mb-4">
            {item('🔄', t('checkForUpdates').replace('🔄 ', ''), onCheckUpdates)}
          </div>
          </React.Fragment>
          )}

          <div className="h-px my-4" style={{ background: COLORS.line }} />

          <KeepAliveStatus />
          {item('🚪', t('logout'), onLogout, '#E07A5F')}
        </div>
      </div>
    </React.Fragment>
  );
}

function ClockInPromptOverlay({ show, mechanic, onClockIn, onSkip, t }) {
  const tr = t || ((k) => translations.en[k] || k);
  if (!show) return null;
  return (
    <div className="fixed inset-0 z-50 p-6" style={{ background: 'rgba(0,0,0,0.75)', minHeight: '100vh' }}>
      <div className="w-full max-w-xs mx-auto my-8 rounded-2xl p-6 text-center overflow-y-auto" style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}`, maxHeight: '85vh' }}>
        <p className="text-4xl mb-3">⏱️</p>
        <p className="font-display text-lg font-bold mb-2">{tr('clockInQuestion')} {mechanic}?</p>
        <p className="text-sm mb-5" style={{ color: COLORS.inkDim }}>
          {tr('haventClockedInYet')}
        </p>
        <div className="flex flex-col gap-2">
          <Btn onClick={onClockIn}>{tr('clockInNow')}</Btn>
          <Btn variant="ghost" onClick={onSkip}>{tr('notRightNow')}</Btn>
        </div>
      </div>
    </div>
  );
}

function statusColor(s) {
  if (s === 'Open') return COLORS.open;
  if (s === 'In Progress') return COLORS.progress;
  return COLORS.done;
}

// isVehicle picks the 12V cutoff (trucks/pickups/winch/fuel — whatever's
// in VEHICLE_UNIT_TYPES); everything else (the tracked equipment) uses
// the 24V cutoff. Returns false for a missing/unreadable voltage rather
// than flagging it low — no Samsara reading yet shouldn't look like a
// dead battery.
function isLowVoltage(voltage, isVehicle) {
  const v = parseFloat(voltage);
  if (voltage == null || isNaN(v)) return false;
  return v < (isVehicle ? LOW_VOLTAGE_CUTOFF_12V : LOW_VOLTAGE_CUTOFF_24V);
}

// Oil-change-due: unit's current engine hours (from Samsara) minus the
// hours recorded at its last oil change, compared against the one global
// interval setting. Returns false (not due) if either number is missing
// — a unit with no baseline set yet should never look "overdue" the
// moment its Samsara hours start reporting.
function isOilChangeDue(currentHours, baselineHours, intervalHours) {
  const cur = parseFloat(currentHours);
  const base = parseFloat(baselineHours);
  if (isNaN(cur) || isNaN(base)) return false;
  return (cur - base) >= (intervalHours || DEFAULT_OIL_CHANGE_INTERVAL_HOURS);
}

// Mirrors the last-known data into localStorage so mechanics can still SEE
// their board (read-only) even opening the app fresh with zero signal.
// New changes made offline still rely on Firebase's own queue-and-sync,
// which only survives as long as the app isn't fully closed before
// reconnecting — this cache is purely for offline viewing, not writes.
// Saved copies of the app's data on this device (localStorage, roughly 5 MB total).
// Reads see the newest value even if it hasn't been written to storage yet.
// Writes of the big lists are held back ~1.5 s and merged (they used to be re-saved
// in full on every single update, which freezes slower phones); the list of changes
// waiting to be sent ("pendingWrites") is always written immediately, and if the
// storage is full it clears other saved copies (largest first — they simply
// download again when there's signal) so that list can never be lost.
const _cachePending = {};
const _cacheTimers = {};
function cacheGet(key, fallback) {
  if (Object.prototype.hasOwnProperty.call(_cachePending, key)) return _cachePending[key];
  try {
    const raw = localStorage.getItem('cache_' + key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}
function cacheEvictLargest(exceptKey) {
  try {
    const items = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('cache_') && k !== 'cache_' + exceptKey && k !== 'cache_pendingWrites') {
        items.push({ k, n: (localStorage.getItem(k) || '').length });
      }
    }
    items.sort((a, b) => b.n - a.n);
    if (items.length === 0) return false;
    localStorage.removeItem(items[0].k);
    return true;
  } catch (e) { return false; }
}
function cacheWriteNow(key, value) {
  let text;
  try { text = JSON.stringify(value); } catch (e) { return; }
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      localStorage.setItem('cache_' + key, text);
      return;
    } catch (e) {
      // Storage full. Only the waiting-to-send list is worth clearing space for.
      if (key !== 'pendingWrites') return;
      if (!cacheEvictLargest(key)) return;
    }
  }
}
function cacheFlushAll() {
  Object.keys(_cacheTimers).forEach((k) => {
    clearTimeout(_cacheTimers[k]);
    delete _cacheTimers[k];
    if (Object.prototype.hasOwnProperty.call(_cachePending, k)) {
      const v = _cachePending[k];
      delete _cachePending[k];
      cacheWriteNow(k, v);
    }
  });
}
function cacheSet(key, value) {
  if (key === 'pendingWrites') { cacheWriteNow(key, value); return; }
  _cachePending[key] = value;
  clearTimeout(_cacheTimers[key]);
  _cacheTimers[key] = setTimeout(() => {
    delete _cacheTimers[key];
    if (!Object.prototype.hasOwnProperty.call(_cachePending, key)) return;
    const v = _cachePending[key];
    delete _cachePending[key];
    cacheWriteNow(key, v);
  }, 1500);
}
// iPhone/Android app only: a second copy of the few things the sign-in screen
// needs (the name list, the names used on this phone) kept in the phone's own
// app storage, which iOS doesn't clear the way it can clear a web view's
// storage. If the web copy is ever missing at start-up (and the native copy
// isn't), the native copy is put back and the app restarts once.
const NATIVE_MIRROR_KEYS = ['cache_mechanics', 'cache_units', 'deviceMechanic', 'deviceUsers'];
function nativePrefs() {
  try {
    const cap = window.Capacitor;
    if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return null;
    return cap.registerPlugin('Preferences');
  } catch (e) { return null; }
}
function nativeMirrorSnapshot() {
  const p = nativePrefs();
  if (!p) return;
  NATIVE_MIRROR_KEYS.forEach((k) => {
    try {
      const v = localStorage.getItem(k);
      if (v) p.set({ key: 'mirror_' + k, value: v }).catch(() => {});
    } catch (e) { /* ignore */ }
  });
}
function nativeMirrorRestore() {
  const p = nativePrefs();
  if (!p) return;
  Promise.all(NATIVE_MIRROR_KEYS.map((k) =>
    p.get({ key: 'mirror_' + k }).then((r) => [k, r && r.value]).catch(() => [k, null])
  )).then((pairs) => {
    let restored = false;
    pairs.forEach(([k, v]) => {
      try {
        if (v && localStorage.getItem(k) === null) { localStorage.setItem(k, v); restored = true; }
      } catch (e) { /* ignore */ }
    });
    try {
      if (restored && !sessionStorage.getItem('mirrorReloaded')) {
        sessionStorage.setItem('mirrorReloaded', '1');
        location.reload();
      }
    } catch (e) { /* ignore */ }
  });
}
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => { cacheFlushAll(); nativeMirrorSnapshot(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { cacheFlushAll(); nativeMirrorSnapshot(); }
  });
  nativeMirrorRestore();
  // Also save a native copy shortly after start-up, once the first data has arrived.
  setTimeout(() => { cacheFlushAll(); nativeMirrorSnapshot(); }, 8000);
}

// Icon uploads. Two things made these hang in the iPhone app: the picked photo
// was released by iOS the instant the file picker was cleared (which the old
// code did right after starting the upload), and a full-size phone photo is far
// bigger than an icon needs. So: copy the bytes out first, shrink to a small PNG,
// then upload with a "no progress for 30 seconds" timeout so it fails loudly
// instead of sitting on "Uploading…" forever.
function readFileBytes(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error || new Error("Couldn't read that image."));
    r.readAsArrayBuffer(file);
  });
}
async function prepareIconBlob(file) {
  const buf = await readFileBytes(file);
  const copy = new Blob([buf], { type: file.type || 'image/png' });
  try {
    const url = URL.createObjectURL(copy);
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('bad image'));
      i.src = url;
    });
    const max = 512;
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').drawImage(img, 0, 0, w, h);
    URL.revokeObjectURL(url);
    const out = await new Promise((resolve) => c.toBlob(resolve, 'image/png'));
    if (out && out.size > 0) return out;
  } catch (e) { /* fall back to the plain copy below */ }
  return copy;
}
function uploadIconBlob(path, blob, onProgress) {
  return new Promise((resolve, reject) => {
    const ref = firebase.storage().ref(path);
    const task = ref.put(blob, { contentType: blob.type || 'image/png' });
    let finished = false;
    let timer = null;
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (finished) return;
        finished = true;
        try { task.cancel(); } catch (e) { /* ignore */ }
        reject(new Error('The upload stalled — check your signal and try again.'));
      }, 30000);
    };
    arm();
    task.on('state_changed', (snap) => {
      if (finished) return;
      arm();
      if (onProgress && snap.totalBytes) onProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100));
    }, (err) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      reject(err);
    }, () => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      ref.getDownloadURL().then(resolve, reject);
    });
  });
}

