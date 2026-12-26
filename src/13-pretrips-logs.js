// Company details printed at the top of every emailed log / pre-trip page.
// Name and address reuse TRAINING_EMPLOYER; add a phone number and/or email in
// the contact line below; it prints on every page under the address.
const COMPANY_CONTACT = 'office@hardercontracting.ca   |   Ed 780-926-6375   |   Joe 780-285-1361';

// Where the phone is right now, for stamping each duty-status change (log
// start, every change, log end). Returns { lat, lng, acc, place? } or null if
// location is off / denied / too slow — logging a status never waits more
// than a few seconds for it and never fails because of it. The place name
// comes from OpenStreetMap's free reverse-geocoding lookup (cached by ~100 m
// square so a yard or camp is only looked up once); if that lookup fails the
// coordinates are still kept and shown instead.
const __placeCache = {};
async function getPhoneLocation() {
  if (typeof navigator === 'undefined' || !navigator.geolocation) return null;
  const pos = await new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    setTimeout(() => finish(null), 5000);
    try {
      navigator.geolocation.getCurrentPosition((p) => finish(p), () => finish(null), { enableHighAccuracy: true, timeout: 4500, maximumAge: 60000 });
    } catch (e) { finish(null); }
  });
  if (!pos || !pos.coords || typeof pos.coords.latitude !== 'number') return null;
  const lat = Math.round(pos.coords.latitude * 1e5) / 1e5;
  const lng = Math.round(pos.coords.longitude * 1e5) / 1e5;
  return addPlaceName({ lat, lng, acc: Math.round(pos.coords.accuracy || 0), src: 'phone' });
}
// Looks up the nearest road / town for a position (cached, 2.5 s cap).
async function addPlaceName(loc) {
  const lat = loc.lat, lng = loc.lng;
  const key = lat.toFixed(3) + ',' + lng.toFixed(3);
  let place = __placeCache[key];
  if (place === undefined) {
    try { place = localStorage.getItem('placeCache_' + key) || undefined; } catch (e) { place = undefined; }
  }
  if (place === undefined) {
    place = '';
    try {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 2500);
      const res = await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&accept-language=en&lat=' + lat + '&lon=' + lng, { signal: ctl.signal });
      clearTimeout(timer);
      if (res.ok) {
        const j = await res.json();
        const a = (j && j.address) || {};
        const where = a.hamlet || a.village || a.town || a.city || a.municipality || a.county || '';
        const road = a.road || '';
        place = [road, where].filter(Boolean).join(', ').slice(0, 80);
        if (place) { try { localStorage.setItem('placeCache_' + key, place); } catch (e) {} }
      }
    } catch (e) { place = ''; }
  }
  __placeCache[key] = place;
  if (place) loc.place = place;
  return loc;
}
// What to show for a saved location: the place name, else the coordinates.
function locLabel(loc) {
  if (!loc) return '';
  if (loc.place) return loc.place;
  return typeof loc.lat === 'number' ? loc.lat.toFixed(4) + ', ' + loc.lng.toFixed(4) : '';
}

// Turns a list of discrete status-change timestamps into total hours spent
// in each status — each segment runs from one change to the next, with the
// final (or only, if still open) segment running until endTime/now.
function computeDutyDurations(statusChanges, endTime) {
  const totals = { off: 0, sleeper: 0, driving: 0, onDuty: 0 };
  const sorted = [...(statusChanges || [])].sort((a, b) => new Date(a.time) - new Date(b.time));
  for (let i = 0; i < sorted.length; i++) {
    const segStart = new Date(sorted[i].time);
    const segEnd = i + 1 < sorted.length ? new Date(sorted[i + 1].time) : new Date(endTime || Date.now());
    const hrs = Math.max(0, (segEnd - segStart) / 1000 / 60 / 60);
    totals[sorted[i].status] = (totals[sorted[i].status] || 0) + hrs;
  }
  return totals;
}

// Alberta requires the driver to have the last 14 days of logs on hand —
// this shows exactly that, flags any gaps, and lets a stretch of no
// driving get backfilled as a full day of Off Duty, all covered by one
// signature rather than needing to sign each day separately.
function PreTripItemRow({ item, onSetStatus, onUpdateDetail, onAddPhoto }) {
  const fileInputRef = useRef(null);

  const handlePhotoSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    // Shrunk first (like photos everywhere else in the app) so it goes through on a weak signal.
    compressImage(file).then((dataUrl) => onAddPhoto(dataUrl)).catch(() => {
      const reader = new FileReader();
      reader.onload = () => onAddPhoto(reader.result);
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  return (
    <div className="rounded-lg p-3 mb-2" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm">{item.label}</p>
          {item.hint && <p className="text-xs mt-0.5" style={{ color: COLORS.inkDim }}>{item.hint}</p>}
        </div>
        <div className="flex gap-2 shrink-0">
          <button
            onClick={() => onSetStatus('good')}
            className="rounded-lg px-3 py-2 text-lg"
            style={{ background: item.status === 'good' ? COLORS.done : COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}
          >
            ✓
          </button>
          <button
            onClick={() => onSetStatus('deficiency')}
            className="rounded-lg px-3 py-2 text-lg"
            style={{ background: item.status === 'deficiency' ? '#E07A5F' : COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}
          >
            ✗
          </button>
        </div>
      </div>

      {item.status === 'deficiency' && (
        <div className="mt-3 pt-3" style={{ borderTop: `1px solid ${COLORS.line}` }}>
          <div className="flex gap-2 mb-2">
            {['minor', 'major'].map((sev) => (
              <button
                key={sev}
                onClick={() => onUpdateDetail({ severity: sev })}
                className="flex-1 rounded-lg px-3 py-2 text-xs font-semibold capitalize"
                style={{
                  background: item.severity === sev ? (sev === 'major' ? '#E07A5F' : COLORS.progress) : COLORS.surfaceRaised,
                  color: item.severity === sev ? COLORS.ink2 : COLORS.ink,
                  border: `1px solid ${COLORS.line}`,
                }}
              >
                {sev}
              </button>
            ))}
          </div>
          <TextInput value={item.note} onChange={(e) => onUpdateDetail({ note: e.target.value })} placeholder="What's wrong?" className="w-full mb-2" />
          <div className="flex items-center gap-2 flex-wrap">
            <button onClick={() => fileInputRef.current.click()} className="text-xs underline" style={{ color: COLORS.accent }}>📷 Add photo</button>
            <input ref={fileInputRef} type="file" accept="image/*" onChange={handlePhotoSelect} className="hidden" />
            {(item.photos || []).map((p, i) => (
              <img key={i} src={p} alt="" style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 4 }} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function PreTripUnitSection({ unit, unitIdx, expanded, onToggle, onSetStatus, onUpdateDetail, onAddPhoto }) {
  const sections = [...new Set(unit.items.map((i) => i.section))];
  const answeredCount = unit.items.filter((i) => i.status !== null).length;
  const deficiencyCount = unit.items.filter((i) => i.status === 'deficiency').length;

  return (
    <div className="rounded-lg mb-3 overflow-hidden" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>
      <button onClick={onToggle} className="w-full flex items-center justify-between p-4">
        <span className="font-display font-semibold">{unit.unitType === 'truck' ? '🚛' : '🚚'} {unit.unitName}</span>
        <span className="text-xs" style={{ color: COLORS.inkDim }}>
          {answeredCount}/{unit.items.length} checked{deficiencyCount > 0 ? ` · ${deficiencyCount} issue${deficiencyCount > 1 ? 's' : ''}` : ''} {expanded ? '▲' : '▼'}
        </span>
      </button>
      {expanded && (
        <div className="p-4 pt-0">
          {sections.map((section) => (
            <div key={section} className="mb-4">
              <p className="text-xs uppercase tracking-wide mb-2" style={{ color: COLORS.accent }}>{section}</p>
              {unit.items.map((item, itemIdx) => item.section === section && (
                <PreTripItemRow
                  key={itemIdx}
                  item={item}
                  onSetStatus={(status) => onSetStatus(unitIdx, itemIdx, status)}
                  onUpdateDetail={(patch) => onUpdateDetail(unitIdx, itemIdx, patch)}
                  onAddPhoto={(dataUrl) => onAddPhoto(unitIdx, itemIdx, dataUrl)}
                />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function PreTripInspectionDetail({ inspection, onDelete }) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <div className="flex items-center justify-between mb-3">
        <p className="font-semibold text-sm">{inspection.driver}</p>
        <p className="text-xs" style={{ color: COLORS.inkDim }}>{fmtDate(inspection.time)} · {fmtTime(inspection.time)}</p>
      </div>

      {(inspection.units || []).map((u, ui) => {
        const deficiencies = u.items.filter((item) => item.status === 'deficiency');
        return (
          <div key={ui} className="rounded-lg p-3 mb-2" style={{ background: COLORS.surfaceRaised }}>
            <p className="text-sm font-semibold mb-1">{u.unitType === 'truck' ? '🚛' : '🚚'} {u.unitName}</p>
            <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>
              {u.items.length - deficiencies.length}/{u.items.length} good
              {deficiencies.length > 0 ? ` · ${deficiencies.length} issue${deficiencies.length > 1 ? 's' : ''}` : ''}
            </p>
            {deficiencies.map((item, ii) => (
              <div key={ii} className="rounded-lg p-2 mb-1" style={{ background: COLORS.surface, border: `1px solid ${item.severity === 'major' ? '#E07A5F' : COLORS.progress}` }}>
                <p className="text-xs font-semibold" style={{ color: item.severity === 'major' ? '#E07A5F' : COLORS.progress }}>
                  {item.severity === 'major' ? '🔴 MAJOR' : '🟡 Minor'} — {item.label}
                </p>
                {item.note && <p className="text-xs mt-1">{item.note}</p>}
                {(item.photos || []).length > 0 && (
                  <div className="flex gap-1 mt-1 flex-wrap">
                    {item.photos.map((p, pi) => <img key={pi} src={p} alt="" style={{ width: 50, height: 50, objectFit: 'cover', borderRadius: 4 }} />)}
                  </div>
                )}
              </div>
            ))}
          </div>
        );
      })}

      {inspection.signature && (
        <div className="mt-2">
          <p className="text-xs mb-1" style={{ color: COLORS.done }}>✓ Signed</p>
          <img src={inspection.signature} alt="Signature" style={{ height: 50, background: '#fff', borderRadius: 4 }} />
        </div>
      )}

      {confirmDelete ? (
        <div className="rounded-lg p-3 mt-3" style={{ background: COLORS.surfaceRaised }}>
          <p className="text-sm mb-2" style={{ color: COLORS.inkDim }}>Delete this inspection? This can't be undone.</p>
          <div className="flex gap-2">
            <Btn variant="danger" onClick={onDelete}>Yes, delete it</Btn>
            <Btn variant="ghost" onClick={() => setConfirmDelete(false)}>Cancel</Btn>
          </div>
        </div>
      ) : (
        <button onClick={() => setConfirmDelete(true)} className="text-xs underline mt-3" style={{ color: '#E07A5F' }}>Delete this inspection</button>
      )}
    </div>
  );
}

function PreTripInspectionForm({ driver, truckUnitName, onSubmit, onCancel, units, unitTypes, trailerOnly, unitPlates }) {
  // trailerOnly: a trailer got switched midday — inspect just the trailer and record it as its own
  // inspection (it never touches the truck's 24-hour pre-trip).
  const [unitsData, setUnitsData] = useState(trailerOnly ? [] : [
    { unitName: truckUnitName, unitType: 'truck', plate: (unitPlates || {})[slugForUnit(truckUnitName || '')] || '', items: TRUCK_PRETRIP_ITEMS.map((def) => ({ ...def, status: null, severity: null, note: '', photos: [] })) },
  ]);
  const [expandedUnitIndex, setExpandedUnitIndex] = useState(0);
  const [addingTrailer, setAddingTrailer] = useState(!!trailerOnly);
  const [newTrailerName, setNewTrailerName] = useState('');
  const [trailerEntryMode, setTrailerEntryMode] = useState((units || []).some((u) => u && (unitTypes || {})[slugForUnit(u)] === 'trailer') ? 'dropdown' : 'manual');

  // Trailers already added to this inspection are dropped from the picker so
  // the same one can't be added twice.
  const alreadyAddedNames = unitsData.map((u) => u.unitName);
  const availableTrailerUnits = (units || [])
    .filter((u) => u && (unitTypes || {})[slugForUnit(u)] === 'trailer' && !alreadyAddedNames.includes(u));
  const [signature, setSignature] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const setItemStatus = (unitIdx, itemIdx, status) => {
    setUnitsData((prev) => prev.map((u, ui) => (ui !== unitIdx ? u : {
      ...u,
      items: u.items.map((item, ii) => (ii !== itemIdx ? item : { ...item, status, severity: status === 'good' ? null : item.severity })),
    })));
  };
  const updateItemDetail = (unitIdx, itemIdx, patch) => {
    setUnitsData((prev) => prev.map((u, ui) => (ui !== unitIdx ? u : {
      ...u,
      items: u.items.map((item, ii) => (ii !== itemIdx ? item : { ...item, ...patch })),
    })));
  };
  const addPhotoToItem = (unitIdx, itemIdx, dataUrl) => {
    setUnitsData((prev) => prev.map((u, ui) => (ui !== unitIdx ? u : {
      ...u,
      items: u.items.map((item, ii) => (ii !== itemIdx ? item : { ...item, photos: [...(item.photos || []), dataUrl] })),
    })));
  };
  const setUnitPlateDraft = (unitIdx, value) => {
    setUnitsData((prev) => prev.map((u, ui) => (ui !== unitIdx ? u : { ...u, plate: value.toUpperCase() })));
  };
  const addTrailer = () => {
    if (!newTrailerName.trim()) return;
    setUnitsData((prev) => [...prev, { unitName: newTrailerName.trim(), unitType: 'trailer', plate: (unitPlates || {})[slugForUnit(newTrailerName.trim())] || '', items: TRAILER_PRETRIP_ITEMS.map((def) => ({ ...def, status: null, severity: null, note: '', photos: [] })) }]);
    setExpandedUnitIndex(unitsData.length);
    setNewTrailerName('');
    setAddingTrailer(false);
  };

  const allAnswered = unitsData.every((u) => u.items.every((item) => item.status !== null));
  const deficienciesMissingSeverity = unitsData.some((u) => u.items.some((item) => item.status === 'deficiency' && !item.severity));
  const hasMajor = unitsData.some((u) => u.items.some((item) => item.status === 'deficiency' && item.severity === 'major'));
  const readyToSign = unitsData.length > 0 && allAnswered && !deficienciesMissingSeverity;

  return (
    <div className="p-5 font-body" style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }}>
      <div className="flex items-center justify-between mb-4">
        <h1 className="font-display text-xl font-bold">{trailerOnly ? 'Trailer Pre-Trip' : 'Pre-Trip Inspection'}</h1>
        <button onClick={onCancel} className="text-2xl" style={{ color: COLORS.inkDim }}>✕</button>
      </div>
      {trailerOnly && unitsData.length === 0 && (
        <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>Switched trailers? Pick the trailer you just hooked up, inspect it and sign. It is recorded as its own inspection.</p>
      )}

      {unitsData.map((u, unitIdx) => (
        <PreTripUnitSection
          key={unitIdx}
          unit={u}
          unitIdx={unitIdx}
          expanded={expandedUnitIndex === unitIdx}
          onToggle={() => setExpandedUnitIndex(expandedUnitIndex === unitIdx ? null : unitIdx)}
          onSetStatus={setItemStatus}
          onUpdateDetail={updateItemDetail}
          onAddPhoto={addPhotoToItem}
        />
      ))}

      {addingTrailer ? (
        <div className="rounded-lg p-4 mb-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
          {trailerEntryMode === 'dropdown' ? (
            <React.Fragment>
              <Select value={newTrailerName} onChange={(e) => setNewTrailerName(e.target.value)} className="w-full mb-2">
                <option value="" disabled>Select a trailer…</option>
                {availableTrailerUnits.map((u) => <option key={u} value={u}>{u}</option>)}
              </Select>
              {availableTrailerUnits.length === 0 && (
                <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>
                  No trailers left in the unit list — an admin can add one under Unit Numbers, or type one in below.
                </p>
              )}
              <button
                onClick={() => { setTrailerEntryMode('manual'); setNewTrailerName(''); }}
                className="text-xs underline mb-2"
                style={{ color: COLORS.accent }}
              >
                Not listed? Type it in instead
              </button>
            </React.Fragment>
          ) : (
            <React.Fragment>
              <TextInput value={newTrailerName} onChange={(e) => setNewTrailerName(e.target.value)} placeholder="Trailer unit name/number" className="w-full mb-2" />
              {availableTrailerUnits.length > 0 && (
                <button
                  onClick={() => { setTrailerEntryMode('dropdown'); setNewTrailerName(''); }}
                  className="text-xs underline mb-2"
                  style={{ color: COLORS.accent }}
                >
                  Pick from unit list instead
                </button>
              )}
            </React.Fragment>
          )}
          <div className="flex gap-2">
            <Btn onClick={addTrailer} disabled={!newTrailerName.trim()}>Add trailer</Btn>
            <Btn variant="ghost" onClick={() => { if (trailerOnly && unitsData.length === 0) { onCancel(); return; } setAddingTrailer(false); setNewTrailerName(''); setTrailerEntryMode('dropdown'); }}>Cancel</Btn>
          </div>
        </div>
      ) : (
        <button
          onClick={() => { setAddingTrailer(true); setTrailerEntryMode(availableTrailerUnits.length > 0 ? 'dropdown' : 'manual'); }}
          className="w-full rounded-lg p-3 mb-4 text-sm"
          style={{ border: `2px dashed ${COLORS.accent}`, color: COLORS.accent }}
        >
          + Add a trailer
        </button>
      )}

      {unitsData.length > 0 && (
        <div className="rounded-lg p-4 mb-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
          <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: COLORS.inkDim }}>Licence plates</p>
          {unitsData.map((u, ui) => (
            <label key={ui} className="flex items-center gap-2 mb-2">
              <span className="text-sm shrink-0" style={{ width: 110 }}>{u.unitType === 'trailer' ? '🚚' : '🚛'} {u.unitName}</span>
              <TextInput value={u.plate || ''} onChange={(e) => setUnitPlateDraft(ui, e.target.value)} placeholder="Plate number" autoCapitalize="characters" className="flex-1" />
            </label>
          ))}
          {unitsData.some((u) => !(u.plate || '').trim()) && <p className="text-xs" style={{ color: '#E07A5F' }}>Roadside inspectors ask for these. Fill in any that are blank.</p>}
        </div>
      )}

      {hasMajor && (
        <div className="rounded-lg p-4 mb-4" style={{ background: '#E07A5F', color: '#1B1F19' }}>
          <p className="font-bold text-sm">⚠ Major defect found</p>
          <p className="text-xs mt-1">By law, this vehicle should not be driven until it's repaired. You can still submit this inspection and choose to drive — that decision, and the risk of a separate citation, is yours.</p>
        </div>
      )}

      {readyToSign ? (
        <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
          <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Sign to confirm this inspection is accurate:</p>
          <SignaturePad onChange={setSignature} savedSignature={localStorage.getItem('savedSignature_' + driver)} />
          <div className="flex gap-2 mt-3">
            <Btn
              onClick={async () => {
                setSubmitting(true);
                try {
                  if (signature) localStorage.setItem('savedSignature_' + driver, signature);
                  await onSubmit(unitsData, signature);
                } catch (e) {
                  alert("Couldn't finish saving the inspection. Tap Submit again.");
                }
                setSubmitting(false);
              }}
              disabled={!signature || submitting}
            >
              {submitting ? '…' : 'Submit inspection'}
            </Btn>
            <Btn variant="ghost" onClick={onCancel}>Cancel</Btn>
          </div>
        </div>
      ) : (
        <p className="text-xs text-center" style={{ color: COLORS.inkDim }}>Check every item on every unit to continue.</p>
      )}
    </div>
  );
}

// Locked-down, read-only view meant for handing the phone directly to an
// inspecting officer. Alberta's regulation is specific about what a driver
// needs to produce on request: the record of duty status for "the current
// 24-hour period and the previous 14 consecutive days" — nothing about the
// rest of the app, no editing, no navigation elsewhere. This shows exactly
// that and nothing more, with one clear way back out.
// In-app viewer for a driver document — opens inline instead of a new
// browser tab, and works fully offline once the file has been viewed (or
// uploaded) at least once, since it's cached locally in IndexedDB rather
// than re-fetched from Firebase Storage every time.
function DriverDocViewer({ doc, onClose }) {
  const [blobUrl, setBlobUrl] = useState(null);
  const [error, setError] = useState(null);
  const [isPdf, setIsPdf] = useState(false);
  const canvasRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    let createdUrl = null;
    (async () => {
      let blob = await idbGetDriverDocBlob(doc.id);
      if (!blob) {
        try {
          const res = await fetch(doc.url);
          blob = await res.blob();
          idbSetDriverDocBlob(doc.id, blob);
        } catch (e) {
          if (!cancelled) setError("Couldn't load this document — no signal, and it hasn't been viewed on this device before.");
          return;
        }
      }
      if (cancelled) return;
      const pdf = blob.type === 'application/pdf' || /\.pdf$/i.test(doc.fileName || '');
      setIsPdf(pdf);
      createdUrl = URL.createObjectURL(blob);
      setBlobUrl(createdUrl);
    })();
    return () => { cancelled = true; if (createdUrl) URL.revokeObjectURL(createdUrl); };
  }, [doc.id]);

  useEffect(() => {
    if (!isPdf || !blobUrl || !canvasRef.current) return;
    (async () => {
      try {
        if (!window.pdfjsLib.GlobalWorkerOptions.workerSrc) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/pdf.worker.min.mjs';
        }
        const pdf = await window.pdfjsLib.getDocument(blobUrl).promise;
        const page = await pdf.getPage(1);
        const viewport = page.getViewport({ scale: 1.5 });
        const canvas = canvasRef.current;
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
      } catch (e) {
        setError("Couldn't render this PDF.");
      }
    })();
  }, [isPdf, blobUrl]);

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 700, background: 'rgba(0,0,0,0.92)', display: 'flex', flexDirection: 'column' }}>
      <div className="flex items-center justify-between p-4" style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}>
        <p className="text-white font-display font-bold truncate flex-1">{doc.title}</p>
        <button onClick={onClose} className="text-white text-2xl px-3">✕</button>
      </div>
      <div className="flex-1 overflow-auto flex items-center justify-center p-4">
        {error ? (
          <p className="text-sm text-center" style={{ color: '#E07A5F' }}>{error}</p>
        ) : !blobUrl ? (
          <p className="text-sm" style={{ color: COLORS.inkDim }}>Loading…</p>
        ) : isPdf ? (
          <canvas ref={canvasRef} style={{ maxWidth: '100%', height: 'auto' }} />
        ) : (
          <img src={blobUrl} alt={doc.title} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
        )}
      </div>
    </div>
  );
}

// Documents are shared company-wide (a permit belongs to the truck, not
// whichever person happens to be driving it that day) — not filtered per
// driver. Shown both editable (driver's own log section, Admin) and
// read-only (Inspection Mode, for the officer to actually look at).
function DriverDocumentsPanel({ driver, documents, canEdit, onAdd, onDelete, onRename, uploading, renewalStatus }) {
  const [addingCategory, setAddingCategory] = useState(null); // 'annual' | 'trip' | null
  const [titleDraft, setTitleDraft] = useState('');
  const [expiryDraft, setExpiryDraft] = useState('');
  const [fileDraft, setFileDraft] = useState(null);
  const [viewingDoc, setViewingDoc] = useState(null);
  const [renamingDocId, setRenamingDocId] = useState(null);
  const [renameDraft, setRenameDraft] = useState('');

  const annualDocs = (documents || []).filter((d) => d.category === 'annual');
  const tripDocs = (documents || []).filter((d) => d.category === 'trip');

  const resetForm = () => { setAddingCategory(null); setTitleDraft(''); setExpiryDraft(''); setFileDraft(null); };

  const renderDocList = (docs, category) => (
    <div className="space-y-2 mb-2">
      {docs.length === 0 && <p className="text-xs" style={{ color: COLORS.inkDim }}>None on file.</p>}
      {docs.map((d) => {
        const renewal = category === 'annual' ? renewalStatus(d.expiryDate) : null;
        if (renamingDocId === d.id) {
          return (
            <div key={d.id} className="rounded-lg p-3" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>
              <TextInput value={renameDraft} onChange={(e) => setRenameDraft(e.target.value)} placeholder="Document name" className="w-full mb-2" />
              <div className="flex gap-2">
                <Btn
                  onClick={async () => { if (renameDraft.trim()) await onRename(d.id, renameDraft.trim()); setRenamingDocId(null); }}
                  disabled={!renameDraft.trim()}
                >
                  Save
                </Btn>
                <Btn variant="ghost" onClick={() => setRenamingDocId(null)}>Cancel</Btn>
              </div>
            </div>
          );
        }
        return (
          <div key={d.id} className="rounded-lg p-3 flex items-center justify-between gap-2" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>
            <button onClick={() => setViewingDoc(d)} className="text-sm underline flex-1 min-w-0 truncate text-left" style={{ color: COLORS.accent }}>{d.title}</button>
            <div className="flex items-center gap-2 flex-shrink-0">
              {renewal && (
                <span className="text-xs font-semibold px-2 py-1 rounded" style={{ background: renewal.color, color: '#1B1F19' }}>{renewal.label}</span>
              )}
              {canEdit && (
                <React.Fragment>
                  <button onClick={() => { setRenamingDocId(d.id); setRenameDraft(d.title); }} className="text-xs underline" style={{ color: COLORS.inkDim }}>Edit</button>
                  <button onClick={() => onDelete(d.id)} className="text-xs underline" style={{ color: '#E07A5F' }}>Remove</button>
                </React.Fragment>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <React.Fragment>
    {viewingDoc && <DriverDocViewer doc={viewingDoc} onClose={() => setViewingDoc(null)} />}
    <div className="rounded-lg p-4 mb-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <p className="font-display text-sm font-bold uppercase tracking-wide mb-3" style={{ color: COLORS.accent }}>📄 Documents</p>

      <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: COLORS.inkDim }}>Annual Permits</p>
      {renderDocList(annualDocs, 'annual')}
      {canEdit && (
        addingCategory === 'annual' ? (
          <div className="rounded-lg p-3 mb-3" style={{ background: COLORS.surfaceRaised }}>
            <TextInput value={titleDraft} onChange={(e) => setTitleDraft(e.target.value)} placeholder="Permit name" className="w-full mb-2" />
            <label className="block mb-2">
              <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Expiry date</span>
              <input type="date" value={expiryDraft} onChange={(e) => setExpiryDraft(e.target.value)} className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
            </label>
            <input type="file" accept="image/*,application/pdf" onChange={(e) => setFileDraft(e.target.files[0])} className="w-full mb-2 text-xs" />
            <div className="flex gap-2">
              <Btn
                onClick={async () => { await onAdd(driver, 'annual', titleDraft, fileDraft, expiryDraft); resetForm(); }}
                disabled={!titleDraft.trim() || !fileDraft || !expiryDraft || uploading}
              >
                {uploading ? 'Uploading…' : 'Save'}
              </Btn>
              <Btn variant="ghost" onClick={resetForm}>Cancel</Btn>
            </div>
          </div>
        ) : (
          <button onClick={() => setAddingCategory('annual')} className="text-xs underline mb-4 block" style={{ color: COLORS.accent }}>+ Add annual permit</button>
        )
      )}

      <p className="text-xs font-semibold uppercase tracking-wide mb-2 mt-2" style={{ color: COLORS.inkDim }}>Trip Permits</p>
      {renderDocList(tripDocs, 'trip')}
      {canEdit && (
        addingCategory === 'trip' ? (
          <div className="rounded-lg p-3" style={{ background: COLORS.surfaceRaised }}>
            <TextInput value={titleDraft} onChange={(e) => setTitleDraft(e.target.value)} placeholder="Permit name" className="w-full mb-2" />
            <input type="file" accept="image/*,application/pdf" onChange={(e) => setFileDraft(e.target.files[0])} className="w-full mb-2 text-xs" />
            <div className="flex gap-2">
              <Btn
                onClick={async () => { await onAdd(driver, 'trip', titleDraft, fileDraft, null); resetForm(); }}
                disabled={!titleDraft.trim() || !fileDraft || uploading}
              >
                {uploading ? 'Uploading…' : 'Save'}
              </Btn>
              <Btn variant="ghost" onClick={resetForm}>Cancel</Btn>
            </div>
          </div>
        ) : (
          <button onClick={() => setAddingCategory('trip')} className="text-xs underline block" style={{ color: COLORS.accent }}>+ Add trip permit</button>
        )
      )}
    </div>
    </React.Fragment>
  );
}

// One page per daily log, for emailing to an officer: header (driver, date,
// time in/out, odometer start/end), the duty-status grid drawn the way the app
// draws it (Off / Sleeper / Driving / On Duty, with each row's total), the list
// of duty changes, and the driver's signature. Drawn straight into the PDF as
// vector lines, so it stays sharp when printed. A log spanning exactly two days
// gets one continuous 48-hour grid (same as the app); longer ones get a grid per
// day, continuing onto extra pages if needed.
async function buildDriverLogsPdf(driver, logs, preTrips) {
  const doc = await PDFLib.PDFDocument.create();
  const font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
  const bold = await doc.embedFont(PDFLib.StandardFonts.HelveticaBold);
  const rgb = PDFLib.rgb;
  const PW = 792, PH = 612, M = 36;
  const DAY_MS = 24 * 60 * 60 * 1000;
  const safe = (t) => String(t == null ? '' : t).replace(/[—–]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[\r\n]+/g, ' ').replace(/[^\x20-\x7E -ÿ]/g, '');
  const hm = (t) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const dayLabel = (t) => new Date(t).toLocaleDateString('en-CA', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
  const fmtH = (h) => { const m = Math.round(h * 60); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
  const STATUS_NAME = { off: 'Off Duty', sleeper: 'Sleeper Berth', driving: 'Driving', onDuty: 'On Duty' };
  const ROWS = ['off', 'sleeper', 'driving', 'onDuty'];
  const sorted = [...logs].sort((a, b) => a.start.localeCompare(b.start));
  // Company name, address and contact at the top of every page; returns how far down it used.
  const letterhead = (pg, yTop) => {
    pg.drawText(safe(TRAINING_EMPLOYER.name), { x: M, y: yTop - 11, size: 11, font: bold, color: rgb(0.1, 0.1, 0.1) });
    pg.drawText(safe(TRAINING_EMPLOYER.address.replace(/\s{2,}/g, ' ')), { x: M, y: yTop - 23, size: 8.5, font, color: rgb(0.35, 0.35, 0.35) });
    if (COMPANY_CONTACT) pg.drawText(safe(COMPANY_CONTACT), { x: M, y: yTop - 34, size: 8.5, font, color: rgb(0.35, 0.35, 0.35) });
  };
  const fitText = (str, size, maxW, f) => {
    let t = safe(str);
    while (t.length > 3 && (f || font).widthOfTextAtSize(t, size) > maxW) t = t.slice(0, -2);
    return t;
  };

  for (const log of sorted) {
    let page = doc.addPage([PW, PH]);
    let y = PH - M; // top cursor
    const text = (str, x, yy, size, f, color) => page.drawText(safe(str), { x, y: yy, size, font: f || font, color: color || rgb(0.1, 0.1, 0.1) });
    const textW = (str, size, f) => (f || font).widthOfTextAtSize(safe(str), size);
    const hline = (x1, x2, yy, th, color) => page.drawLine({ start: { x: x1, y: yy }, end: { x: x2, y: yy }, thickness: th, color: color || rgb(0.6, 0.6, 0.6) });
    const vline = (xx, y1, y2, th, color) => page.drawLine({ start: { x: xx, y: y1 }, end: { x: xx, y: y2 }, thickness: th, color: color || rgb(0.6, 0.6, 0.6) });
    const newPage = () => {
      page = doc.addPage([PW, PH]);
      y = PH - M;
      text(TRAINING_EMPLOYER.name + ' - Driver Daily Log (continued) - ' + driver + ' - ' + dayLabel(log.start), M, y - 10, 9, bold);
      y -= 26;
    };
    const ensure = (need) => { if (y - need < M) newPage(); };

    // ----- Header -----
    letterhead(page, y);
    text('DRIVER DAILY LOG', M, y - 58, 18, bold);
    text(driver, PW - M - textW(driver, 16, bold), y - 54, 16, bold);
    y -= 70;
    hline(M, PW - M, y, 1.2, rgb(0.2, 0.2, 0.2));
    y -= 16;
    const kmS = parseFloat(log.odometerStart), kmE = parseFloat(log.odometerEnd);
    const kmDriven = !isNaN(kmS) && !isNaN(kmE) && kmE >= kmS ? Math.round((kmE - kmS) * 10) / 10 : null;
    const fields = [
      ['DATE', dayLabel(log.start)],
      ['TIME IN', hm(log.start)],
      ['TIME OUT', log.end ? hm(log.end) : 'Still open', log.end && dayLabel(log.end) !== dayLabel(log.start) ? dayLabel(log.end) : ''],
      ['KM START', log.odometerStart ? String(log.odometerStart) : '-'],
      ['KM END', log.odometerEnd ? String(log.odometerEnd) : '-'],
      ['KM DRIVEN', kmDriven != null ? String(kmDriven) : '-'],
    ];
    const colW = (PW - 2 * M) / fields.length;
    fields.forEach((f, i) => {
      text(f[0], M + i * colW, y - 4, 7, bold, rgb(0.4, 0.4, 0.4));
      text(f[1], M + i * colW, y - 18, i === 0 ? 10 : 12, bold);
      if (f[2]) text(f[2], M + i * colW, y - 28, 8, font, rgb(0.3, 0.3, 0.3));
    });
    y -= 38;
    // Second header row: unit, licence plate, home terminal, trailers (one line each).
    [['UNIT', log.unit || '-', 0, 105], ['LICENCE PLATE', log.plate || '-', 110, 105], ['HOME TERMINAL LOCATION', log.homeTerminal || '-', 220, 180]].forEach((f) => {
      text(f[0], M + f[2], y - 4, 7, bold, rgb(0.4, 0.4, 0.4));
      text(fitText(f[1], 12, f[3], bold), M + f[2], y - 18, 12, bold);
    });
    const trl = (log.trailers || []).slice(0, 3);
    text(trl.length > 1 ? 'TRAILERS' : 'TRAILER', M + 410, y - 4, 7, bold, rgb(0.4, 0.4, 0.4));
    if (trl.length === 0) text('-', M + 410, y - 18, 12, bold);
    trl.forEach((t, i) => text(fitText(t.unitName + (t.plate ? '  -  ' + t.plate : '  -  plate not recorded'), trl.length > 1 ? 9.5 : 12, PW - M - (M + 410), bold), M + 410, y - 18 - i * 11, trl.length > 1 ? 9.5 : 12, bold));
    y -= 36 + Math.max(0, trl.length - 1) * 8;

    // ----- Grid(s) -----
    const dayGrids = computeDayGrids(log);
    const views = dayGrids.length === 2
      ? [{ dayStart: dayGrids[0].dayStart, dayEnd: dayGrids[1].dayEnd, dataEnd: dayGrids[1].dataEnd, points: [...dayGrids[0].points, ...dayGrids[1].points.filter((p) => !p.fixed)], startCumDriving: dayGrids[0].startCumDriving, startCumOnDuty: dayGrids[0].startCumOnDuty }]
      : dayGrids;
    if (views.length === 0) {
      text('No status changes logged.', M, y - 12, 10);
      y -= 24;
    }
    const labelW = 78, totW = 46;
    const gridW = PW - 2 * M - labelW - totW;
    const rowH = 22;
    for (const v of views) {
      ensure(18 + 14 + rowH * 4 + 12);
      const spanDays = Math.max(1, Math.round((v.dayEnd.getTime() - v.dayStart.getTime()) / DAY_MS));
      const range = spanDays * DAY_MS;
      const gx = M + labelW;
      const xOf = (t) => gx + ((new Date(t) - v.dayStart) / range) * gridW;
      text(dayLabel(v.dayStart.toISOString()) + (spanDays > 1 ? ' to ' + dayLabel(new Date(v.dayEnd.getTime() - 1000).toISOString()) : ''), M, y - 10, 9, bold);
      y -= 14;
      const top = y - 10; // axis labels sit in this 10pt strip
      const gridTop = top, gridBottom = top - rowH * 4;
      // hour labels + vertical lines
      for (let h = 0; h <= 24 * spanDays; h++) {
        const xx = gx + (h / (24 * spanDays)) * gridW;
        const isMid = h % 24 === 0;
        vline(xx, gridTop, gridBottom, isMid ? 0.9 : 0.4, isMid ? rgb(0.35, 0.35, 0.35) : rgb(0.8, 0.8, 0.8));
        if (h < 24 * spanDays && (spanDays === 1 || h % 2 === 0)) {
          const hh = h % 24;
          const lab = hh === 0 ? 'M' : hh === 12 ? 'N' : String(hh % 12);
          text(lab, xx - textW(lab, 6.5) / 2, gridTop + 3, 6.5, font, rgb(0.35, 0.35, 0.35));
        }
      }
      // row lines + labels
      for (let r = 0; r <= 4; r++) hline(gx, gx + gridW, gridTop - r * rowH, r === 0 || r === 4 ? 0.9 : 0.5, rgb(0.45, 0.45, 0.45));
      vline(gx + gridW, gridTop, gridBottom, 0.9, rgb(0.35, 0.35, 0.35));
      ROWS.forEach((st, r) => text(STATUS_NAME[st], M, gridTop - r * rowH - rowH / 2 - 3, 8, bold));
      text('Total', gx + gridW + 8, gridTop + 3, 6.5, bold, rgb(0.35, 0.35, 0.35));
      // segments
      const pts = [...v.points].sort((a, b) => new Date(a.time) - new Date(b.time));
      const drawEnd = log.end ? v.dayEnd : new Date(Math.min(v.dayEnd.getTime(), Date.now()));
      const hoursEnd = v.dataEnd || drawEnd;
      const totals = {};
      let cumD = v.startCumDriving, cumO = v.startCumOnDuty, prevY = null;
      for (let i = 0; i < pts.length; i++) {
        const segStart = new Date(pts[i].time);
        const last = i + 1 >= pts.length;
        const segEnd = last ? drawEnd : new Date(pts[i + 1].time);
        if (segEnd <= segStart) continue;
        const hrsReal = Math.max(0, ((last ? hoursEnd : segEnd) - segStart) / 3600000);
        if (pts[i].status === 'driving') cumD += hrsReal;
        if (pts[i].status === 'driving' || pts[i].status === 'onDuty') cumO += hrsReal;
        totals[pts[i].status] = (totals[pts[i].status] || 0) + Math.max(0, (segEnd - segStart) / 3600000);
        const over = cumD > HOS_LIMITS.driving || cumO > HOS_LIMITS.onDuty;
        const ry = gridTop - ROWS.indexOf(pts[i].status) * rowH - rowH / 2;
        const col = over ? rgb(0.8, 0.15, 0.1) : rgb(0.05, 0.05, 0.05);
        if (prevY != null && prevY !== ry) vline(xOf(segStart), prevY, ry, 1.6, col);
        hline(xOf(segStart), xOf(segEnd), ry, 2.2, col);
        prevY = ry;
      }
      ROWS.forEach((st, r) => text(fmtH(totals[st] || 0), gx + gridW + 8, gridTop - r * rowH - rowH / 2 - 3, 9, bold));
      y = gridBottom - 14;
    }

    // ----- Duty changes -----
    const changes = [...(log.statusChanges || [])].sort((a, b) => new Date(a.time) - new Date(b.time));
    if (changes.length) {
      ensure(30);
      text('DUTY CHANGES', M, y - 8, 8, bold, rgb(0.4, 0.4, 0.4));
      text('LOCATION / GPS COORDINATES', M + 460, y - 8, 8, bold, rgb(0.4, 0.4, 0.4));
      y -= 14;
      for (let i = 0; i < changes.length; i++) {
        const c = changes[i];
        // Place name, with the exact GPS coordinates always printed too so the
        // spot can be found on any map.
        const coords = c.loc && typeof c.loc.lat === 'number' && typeof c.loc.lng === 'number' ? c.loc.lat.toFixed(5) + ', ' + c.loc.lng.toFixed(5) : '';
        const placeName = c.loc && c.loc.place ? c.loc.place : '';
        const twoLines = !!(placeName && coords);
        ensure(twoLines ? 22 : 13);
        const sameDay = dayLabel(c.time) === dayLabel(log.start);
        const next = i + 1 < changes.length ? changes[i + 1].time : log.end;
        const dur = next ? fmtH((new Date(next) - new Date(c.time)) / 3600000) : '';
        text(hm(c.time) + (sameDay ? '' : ' (' + dayLabel(c.time) + ')'), M, y - 9, 9, bold);
        text(STATUS_NAME[c.status] || c.status, M + 120, y - 9, 9);
        text(dur, M + 240, y - 9, 9);
        if (c.note) text(fitText(c.note, 9, 160), M + 290, y - 9, 9, font, rgb(0.3, 0.3, 0.3));
        const where = placeName || coords;
        if (where) text(fitText(where, 9, PW - M - (M + 460)), M + 460, y - 9, 9, font, rgb(0.15, 0.3, 0.55));
        if (twoLines) text('GPS ' + coords, M + 460, y - 18, 7.5, font, rgb(0.3, 0.3, 0.3));
        y -= twoLines ? 22 : 13;
      }
      y -= 6;
    }

    // ----- Signature -----
    ensure(70);
    hline(M, PW - M, y - 2, 0.6, rgb(0.7, 0.7, 0.7));
    y -= 10;
    text('DRIVER SIGNATURE', M, y - 8, 8, bold, rgb(0.4, 0.4, 0.4));
    let drewSig = false;
    if (log.signature && typeof log.signature === 'string' && log.signature.startsWith('data:image/')) {
      try {
        const b64 = log.signature.split(',')[1];
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const img = log.signature.startsWith('data:image/png') ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
        const sc = Math.min(200 / img.width, 48 / img.height);
        page.drawImage(img, { x: M, y: y - 14 - img.height * sc, width: img.width * sc, height: img.height * sc });
        drewSig = true;
      } catch (e) { /* unreadable signature image: fall through to the label */ }
    }
    if (!drewSig) text(log.signature ? 'Signed (image not available)' : 'Not signed', M, y - 26, 10, bold, log.signature ? rgb(0.1, 0.1, 0.1) : rgb(0.8, 0.15, 0.1));
    text(driver, M + 230, y - 26, 10, font);
    text('Sent from the Harder Contracting driver log app', PW - M - textW('Sent from the Harder Contracting driver log app', 7), M - 14, 7, font, rgb(0.5, 0.5, 0.5));
  }

  // ----- Pre-trip inspections (last 24 hours), one page per unit, after the logs -----
  const embedSig = async (sig) => {
    if (!sig || typeof sig !== 'string' || !sig.startsWith('data:image/')) return null;
    try {
      const bin = atob(sig.split(',')[1]);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return sig.startsWith('data:image/png') ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
    } catch (e) { return null; }
  };
  const trips = [...(preTrips || [])].sort((a, b) => a.time.localeCompare(b.time));
  for (const insp of trips) {
    const sigImg = await embedSig(insp.signature);
    for (const u of (insp.units || [])) {
      let page = doc.addPage([PW, PH]);
      let y = PH - M;
      const text = (str, x, yy, size, f, color) => page.drawText(safe(str), { x, y: yy, size, font: f || font, color: color || rgb(0.1, 0.1, 0.1) });
      const textW = (str, size, f) => (f || font).widthOfTextAtSize(safe(str), size);
      const hl = (x1, x2, yy, th, color) => page.drawLine({ start: { x: x1, y: yy }, end: { x: x2, y: yy }, thickness: th, color: color || rgb(0.6, 0.6, 0.6) });
      const head = (cont) => {
        letterhead(page, y);
        text('PRE-TRIP INSPECTION' + (cont ? ' (continued)' : ''), M, y - 58, 18, bold);
        text(insp.driver || driver, PW - M - textW(insp.driver || driver, 16, bold), y - 54, 16, bold);
        y -= 70;
        hl(M, PW - M, y, 1.2, rgb(0.2, 0.2, 0.2));
        y -= 16;
      };
      head(false);
      const items = u.items || [];
      const bad = items.filter((it) => it.status === 'deficiency');
      const major = bad.filter((it) => it.severity === 'major').length;
      const info = [
        ['UNIT', u.unitName + (u.unitType === 'trailer' ? ' (trailer)' : u.unitType === 'truck' ? ' (truck)' : '')],
        ['LICENCE PLATE', u.plate || '-'],
        ['DATE', dayLabel(insp.time)],
        ['TIME', hm(insp.time)],
        ['RESULT', bad.length === 0 ? 'All OK (' + items.length + ' items)' : bad.length + ' defect' + (bad.length > 1 ? 's' : '') + (major ? ' (' + major + ' major)' : '')],
      ];
      const cw = (PW - 2 * M) / info.length;
      info.forEach((f, i) => {
        text(f[0], M + i * cw, y - 4, 7, bold, rgb(0.4, 0.4, 0.4));
        text(f[1], M + i * cw, y - 18, i === 4 ? 11 : 12, bold, i === 4 && bad.length ? rgb(0.8, 0.15, 0.1) : undefined);
      });
      y -= 34;

      // Items in two columns, grouped by section where the item has one.
      const colX = [M, M + (PW - 2 * M) / 2 + 8];
      const colW = (PW - 2 * M) / 2 - 8;
      const rowsPerCol = 30;
      let col = 0, rowY = y;
      const bottomLimit = M + 90; // keep room for the signature block
      let lastSection = null;
      const flow = [];
      items.forEach((it) => {
        if (it.section && it.section !== lastSection) { flow.push({ heading: it.section }); lastSection = it.section; }
        flow.push({ it });
      });
      for (const entry of flow) {
        const need = entry.heading ? 30 : (entry.it.status === 'deficiency' && entry.it.note ? 24 : 13);
        if (rowY - need < bottomLimit) {
          if (col === 0) { col = 1; rowY = y; }
          else { page = doc.addPage([PW, PH]); y = PH - M; head(true); col = 0; rowY = y; }
        }
        const x = colX[col];
        if (entry.heading) {
          text(String(entry.heading).toUpperCase(), x, rowY - 10, 7.5, bold, rgb(0.4, 0.4, 0.4));
          rowY -= 16;
          continue;
        }
        const it = entry.it;
        const isBad = it.status === 'deficiency';
        const tag = isBad ? (it.severity === 'major' ? 'MAJOR' : 'minor') : (it.status === 'good' ? 'OK' : '-');
        const tagCol = isBad ? rgb(0.8, 0.15, 0.1) : rgb(0.1, 0.45, 0.15);
        text(tag, x, rowY - 9, 8.5, bold, tagCol);
        let label = safe(it.label);
        while (label.length > 4 && textW(label, 8.5) > colW - 44) label = label.slice(0, -2);
        text(label, x + 38, rowY - 9, 8.5, isBad ? bold : font);
        rowY -= 13;
        if (isBad && it.note) {
          let note = safe(it.note);
          while (note.length > 4 && textW(note, 7.5) > colW - 44) note = note.slice(0, -2);
          text('Note: ' + note, x + 38, rowY - 8, 7.5, font, rgb(0.3, 0.3, 0.3));
          rowY -= 11;
        }
      }

      // Signature at the foot of the last page of this unit's inspection.
      const sy = M + 78;
      hl(M, PW - M, sy, 0.6, rgb(0.7, 0.7, 0.7));
      text('DRIVER SIGNATURE', M, sy - 12, 8, bold, rgb(0.4, 0.4, 0.4));
      if (sigImg) {
        const sc = Math.min(200 / sigImg.width, 44 / sigImg.height);
        page.drawImage(sigImg, { x: M, y: sy - 16 - sigImg.height * sc, width: sigImg.width * sc, height: sigImg.height * sc });
      } else {
        text(insp.signature ? 'Signed (image not available)' : 'Not signed', M, sy - 36, 10, bold, insp.signature ? rgb(0.1, 0.1, 0.1) : rgb(0.8, 0.15, 0.1));
      }
      text(insp.driver || driver, M + 230, sy - 36, 10, font);
      text('Signed ' + dayLabel(insp.signedAt || insp.time) + ' ' + hm(insp.signedAt || insp.time), M + 230, sy - 50, 8, font, rgb(0.4, 0.4, 0.4));
      text('Sent from the Harder Contracting driver log app', PW - M - textW('Sent from the Harder Contracting driver log app', 7), M - 14, 7, font, rgb(0.5, 0.5, 0.5));
    }
  }
  return doc.save();
}

function bytesToBase64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

// One past daily log in a list: tap to show or hide its duty grid (read-only,
// no dragging), plus time in/out, km start/end and whether it's signed. The
// driver can look back at any of the last 14 days after the log is closed.
function PastLogRow({ log, defaultOpen, trailers }) {
  const [open, setOpen] = useState(!!defaultOpen);
  return (
    <div className="rounded-lg p-3" style={{ background: COLORS.surfaceRaised }}>
      <button type="button" onClick={() => setOpen(!open)} className="w-full text-left">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-sm">{fmtDate(log.start)}</span>
          <span className="text-xs" style={{ color: log.signature ? COLORS.done : '#E07A5F' }}>{log.signature ? '✓ Signed' : 'Not signed'}</span>
        </div>
        <p className="text-xs mt-1" style={{ color: COLORS.inkDim }}>
          {driverDaySummaryLabel(log.statusChanges)}{!log.end ? ' · Still open' : ''} · {open ? 'Hide grid ▲' : 'Show grid ▼'}
        </p>
      </button>
      {open && (
        <div className="mt-3">
          <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>
            In {fmtTime(log.start)} · Out {log.end ? fmtTime(log.end) : 'still open'}
            {(log.odometerStart || log.odometerEnd) ? ` · KM ${log.odometerStart || '?'} → ${log.odometerEnd || '?'}` : ''}
          </p>
          {(log.unit || log.plate || log.homeTerminal) && (
            <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>
              {log.unit ? `Unit ${log.unit}` : ''}{log.plate ? ` · Plate ${log.plate}` : ''}{log.homeTerminal ? ` · Home terminal location: ${log.homeTerminal}` : ''}
            </p>
          )}
          {(trailers || []).length > 0 && (
            <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>
              Trailer{trailers.length > 1 ? 's' : ''}: {trailers.map((t) => t.unitName + (t.plate ? ' (' + t.plate + ')' : '')).join(', ')}
            </p>
          )}
          <div className="rounded-lg overflow-hidden" style={{ border: `1px solid ${COLORS.line}` }}>
            <DriverLogGrid log={log} />
          </div>
          {(log.statusChanges || []).some((c) => c.loc) && (
            <div className="mt-2 space-y-1">
              {[...(log.statusChanges || [])].sort((a, b) => new Date(a.time) - new Date(b.time)).map((c) => (
                <p key={c.id} className="text-xs" style={{ color: COLORS.inkDim }}>
                  <span className="font-mono">{fmtTime(c.time)}</span> {DUTY_STATUS_LABELS[c.status]}{c.loc ? (c.loc.src === 'samsara' ? ' · 🚛 ' : ' · 📍 ') + locLabel(c.loc) : ''}
                </p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Roadside / scale stop: the driver types the officer's email and the last 14
// days of this driver's logs go out as a plain-text email via the backend.
function EmailLogsPanel({ driver, allLogs, preTrips, unitPlates }) {
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState(() => { try { return localStorage.getItem('lastLogEmailTo') || ''; } catch (e) { return ''; } });
  const [state, setState] = useState('idle'); // idle | sending | sent | error
  const [msg, setMsg] = useState('');
  const [what, setWhat] = useState('both'); // 'both' | 'logs' | 'pretrip'

  const send = async () => {
    const addr = to.trim();
    if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(addr)) { setState('error'); setMsg("That email address doesn't look right."); return; }
    const dates = [];
    for (let i = 0; i < 14; i++) { const d = new Date(); d.setDate(d.getDate() - i); dates.push(localDateStr(d)); }
    const allMyLogs = (allLogs || [])
      .filter((l) => l.driver === driver && l.start && dates.includes(l.start.slice(0, 10)))
      .sort((a, b) => a.start.localeCompare(b.start))
      .map((l) => ({
        start: l.start, end: l.end || null, odometerStart: l.odometerStart || '', odometerEnd: l.odometerEnd || '',
        unit: l.unit || '', plate: l.plate || (unitPlates || {})[slugForUnit(l.unit || '')] || '', homeTerminal: l.homeTerminal || '',
        trailers: trailersForLog(l, allLogs, preTrips, unitPlates),
        statusChanges: (l.statusChanges || []).map((c) => ({ time: c.time, status: c.status, note: c.note || '', loc: c.loc || null })),
        signature: l.signature || null,
      }));
    const logs = what === 'pretrip' ? [] : allMyLogs;
    // Pre-trips from the last 24 hours (the truck's and any trailer swapped in midday).
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    const trips = what === 'logs' ? [] : (preTrips || [])
      .filter((t) => t && t.driver === driver && t.time && new Date(t.time).getTime() >= cutoff)
      .sort((a, b) => a.time.localeCompare(b.time))
      .map((t) => ({
        id: t.id, driver: t.driver, time: t.time, signedAt: t.signedAt || t.time, signature: t.signature || null,
        units: (t.units || []).map((u) => ({
          unitName: u.unitName, unitType: u.unitType, plate: u.plate || (unitPlates || {})[slugForUnit(u.unitName || '')] || '',
          items: (u.items || []).map((it) => ({ label: it.label, section: it.section || '', status: it.status, severity: it.severity || null, note: it.note || '' })),
        })),
      }));
    if (logs.length === 0 && trips.length === 0) {
      setState('error');
      setMsg(what === 'logs' ? 'No logs in the last 14 days to send.' : what === 'pretrip' ? 'No pre-trip in the last 24 hours to send.' : 'No logs or pre-trips to send.');
      return;
    }
    setState('sending'); setMsg('');
    try {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 60000);
      // One PDF page per log (grid, times, km, signature). If the PDF library
      // didn't load or the build fails, the backend still sends the text version.
      let pdfBase64 = null;
      try {
        if (typeof PDFLib !== 'undefined') pdfBase64 = bytesToBase64(await buildDriverLogsPdf(driver, logs, trips));
      } catch (e) { console.error('driver log PDF failed', e); }
      const lightLogs = logs.map((l) => ({ ...l, signature: undefined }));
      const res = await fetch(CLOUD_FUNCTION_URL, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl.signal,
        body: JSON.stringify({ key: APP_SECRET, mode: 'emailDriverLogs', to: addr, driver, logs: lightLogs, preTripCount: trips.length, pdfBase64 }),
      });
      clearTimeout(timer);
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) throw new Error(json.error || ('HTTP ' + res.status));
      try { localStorage.setItem('lastLogEmailTo', addr); } catch (e) {}
      const nL = logs.length, nT = trips.length;
      const parts = [];
      if (nL) parts.push(`${nL} log${nL === 1 ? '' : 's'}`);
      if (nT) parts.push(`${nT} pre-trip${nT === 1 ? '' : 's'}`);
      setState('sent'); setMsg(`Sent ${parts.join(' and ')} to ${addr}.`);
    } catch (e) {
      setState('error');
      setMsg(e && e.name === 'AbortError' ? 'Took too long — check your signal and try again.' : "Couldn't send — needs a connection (" + ((e && e.message) || 'try again') + ').');
    }
  };

  if (!open) {
    return <Btn variant="ghost" onClick={() => { setOpen(true); setState('idle'); setMsg(''); }}>📧 Email logs / pre-trip</Btn>;
  }
  return (
    <div className="rounded-lg p-3 mb-4" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.accent}` }}>
      <p className="text-sm font-semibold mb-2">What do you want to send?</p>
      <div className="flex gap-1 mb-1">
        {[['both', 'Logs + pre-trip'], ['logs', 'Logs only'], ['pretrip', 'Pre-trip only']].map(([k, label]) => (
          <button key={k} type="button" onClick={() => { setWhat(k); if (state !== 'sending') { setState('idle'); setMsg(''); } }}
            className="flex-1 text-xs font-semibold px-2 py-2 rounded-lg"
            style={{ background: what === k ? COLORS.accent : COLORS.surface, color: what === k ? '#1B1F19' : COLORS.ink, border: `1px solid ${what === k ? COLORS.accent : COLORS.line}` }}>
            {label}
          </button>
        ))}
      </div>
      <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>
        {what === 'logs' ? 'The last 14 days of logs.' : what === 'pretrip' ? 'Pre-trips from the last 24 hours.' : 'The last 14 days of logs, then pre-trips from the last 24 hours.'} Type the email address to send to.
      </p>
      <TextInput type="email" inputMode="email" autoCapitalize="none" autoCorrect="off" value={to}
        onChange={(e) => { setTo(e.target.value); if (state !== 'sending') { setState('idle'); setMsg(''); } }}
        placeholder="officer@example.com" className="w-full mb-2" />
      {msg && <p className="text-xs mb-2" style={{ color: state === 'sent' ? COLORS.done : '#E07A5F' }}>{msg}</p>}
      <div className="flex gap-2">
        <Btn onClick={send} disabled={state === 'sending' || !to.trim()}>{state === 'sending' ? 'Sending…' : (state === 'sent' ? 'Send again' : 'Send')}</Btn>
        <Btn variant="ghost" onClick={() => setOpen(false)}>Close</Btn>
      </div>
    </div>
  );
}

function InspectionModeScreen({ driver, allLogs, preTrips, unitPlates, onExit, documents, renewalStatus }) {
  const [confirmingExit, setConfirmingExit] = useState(false);
  const [exitPin, setExitPin] = useState('');
  const [exitError, setExitError] = useState('');
  const [verifying, setVerifying] = useState(false);

  const myLogs = allLogs.filter((l) => l.driver === driver);
  const today = new Date();
  const last14Dates = [];
  for (let i = 0; i < 14; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    last14Dates.push(localDateStr(d));
  }
  const recentLogs = myLogs
    .filter((l) => last14Dates.includes(l.start.slice(0, 10)))
    .sort((a, b) => b.start.localeCompare(a.start));
  const currentLog = myLogs.find((l) => !l.end) || recentLogs[0] || null;

  const attemptExit = async () => {
    if (exitPin.length < 4) return;
    setVerifying(true);
    setExitError('');
    try {
      // Re-checks the PIN against the driver's real account, the same way
      // login itself does — this doesn't touch or disrupt the session
      // that's already active, it's purely a verify step. Wrong PIN simply
      // rejects here without signing anyone out.
      await firebase.auth().signInWithEmailAndPassword(emailForMechanic(driver), exitPin);
      onExit();
    } catch (e) {
      setExitError('Wrong PIN — try again');
      setExitPin('');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 500, background: COLORS.bg, color: COLORS.ink, overflowY: 'auto' }} className="font-body p-5">
      <div className="flex items-center justify-between mb-6" style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}>
        <div>
          <p className="font-display text-xs uppercase tracking-wide" style={{ color: COLORS.accent }}>Inspection Mode</p>
          <h1 className="font-display text-xl font-bold">{driver}</h1>
        </div>
        <Btn variant="ghost" onClick={() => setConfirmingExit(true)}>Exit</Btn>
      </div>

      <DriverDocumentsPanel
        driver={driver}
        documents={documents}
        canEdit={false}
        renewalStatus={renewalStatus}
      />

      {confirmingExit && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 600, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center' }} className="p-6">
          <div className="w-full max-w-xs rounded-2xl p-6" style={{ background: COLORS.surface, border: `2px solid ${COLORS.accent}` }}>
            <p className="font-display text-lg font-bold text-center mb-1">Enter your PIN to exit</p>
            <p className="text-xs text-center mb-4" style={{ color: COLORS.inkDim }}>Only {driver} can leave Inspection Mode</p>
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              autoFocus
              value={exitPin}
              onChange={(e) => { setExitPin(e.target.value.replace(/\D/g, '')); setExitError(''); }}
              onKeyDown={(e) => { if (e.key === 'Enter') attemptExit(); }}
              className="w-full rounded-lg px-4 py-3 text-2xl text-center font-mono mb-2 focus:outline-none focus:ring-2"
              style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}`, letterSpacing: '0.5em' }}
            />
            {exitError && <p className="text-xs text-center mb-2" style={{ color: '#E07A5F' }}>{exitError}</p>}
            <div className="flex gap-2 mt-3">
              <Btn onClick={attemptExit} disabled={exitPin.length < 4 || verifying}>{verifying ? '…' : 'Exit'}</Btn>
              <Btn variant="ghost" onClick={() => { setConfirmingExit(false); setExitPin(''); setExitError(''); }}>Cancel</Btn>
            </div>
          </div>
        </div>
      )}

      {currentLog ? (
        <div className="mb-6">
          <p className="text-xs uppercase tracking-wide mb-2" style={{ color: COLORS.inkDim }}>
            {currentLog.end ? 'Most recent log' : 'Current log'} — {fmtDate(currentLog.start)}
          </p>
          <div className="rounded-lg overflow-hidden" style={{ border: `2px solid ${COLORS.line}` }}>
            <DriverLogGrid log={currentLog} />
          </div>
        </div>
      ) : (
        <p className="text-sm mb-6" style={{ color: COLORS.inkDim }}>No logs on record.</p>
      )}

      <div className="mb-4"><EmailLogsPanel driver={driver} allLogs={allLogs} preTrips={preTrips} unitPlates={unitPlates} /></div>

      <p className="text-xs uppercase tracking-wide mb-2" style={{ color: COLORS.inkDim }}>Last 14 days</p>
      {recentLogs.length === 0 ? (
        <p className="text-sm" style={{ color: COLORS.inkDim }}>No logs in the last 14 days.</p>
      ) : (
        <div className="space-y-2">
          {recentLogs.map((l) => <PastLogRow key={l.id} log={l} trailers={trailersForLog(l, myLogs, preTrips, unitPlates)} />)}
        </div>
      )}
    </div>
  );
}


// Alberta requires the driver to have the last 14 days of logs on hand —
// this shows exactly that, flags any gaps, and lets a stretch of no
// driving get backfilled as a full day of Off Duty, all covered by one
// signature rather than needing to sign each day separately.
function DriverRecentLogsSection({ driver, allLogs, preTrips, unitPlates, driverApprovals, onSaveLog, onAddMissed, onUpdateChange, onRemoveChange, onBackfillOffDuty }) {
  const [backfilling, setBackfilling] = useState(false);
  const [signature, setSignature] = useState(null);
  const [editingLogId, setEditingLogId] = useState(null);

  const today = new Date();
  const last14Dates = [];
  for (let i = 0; i < 14; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    last14Dates.push(localDateStr(d));
  }

  const myLogs = allLogs.filter((l) => l.driver === driver);
  const datesWithLogs = new Set(myLogs.map((l) => l.start.slice(0, 10)));
  const missingDates = last14Dates.filter((d) => !datesWithLogs.has(d));
  const recentLogs = myLogs
    .filter((l) => last14Dates.includes(l.start.slice(0, 10)))
    .sort((a, b) => b.start.localeCompare(a.start));

  return (
    <div className="rounded-lg p-5 mb-8" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <p className="font-display text-sm font-bold uppercase tracking-wide mb-1" style={{ color: COLORS.accent }}>Recent Logs</p>
      <p className="text-xs mb-4" style={{ color: COLORS.inkDim }}>Alberta requires the last 14 days of logs to be on hand.</p>
      <div className="mb-4"><EmailLogsPanel driver={driver} allLogs={allLogs} preTrips={preTrips} unitPlates={unitPlates} /></div>

      {missingDates.length > 0 && (
        <div className="rounded-lg p-3 mb-4" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.accent}` }}>
          <p className="text-sm mb-2">{missingDates.length} day{missingDates.length > 1 ? 's' : ''} missing a log in the last 14.</p>
          {backfilling ? (
            <div>
              <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>
                Fills in {missingDates.length} day{missingDates.length > 1 ? 's' : ''} as Off Duty, all day. Sign once to confirm:
              </p>
              <SignaturePad onChange={setSignature} savedSignature={localStorage.getItem('savedSignature_' + driver)} />
              <div className="flex gap-2 mt-3">
                <Btn
                  onClick={async () => {
                    if (signature) localStorage.setItem('savedSignature_' + driver, signature);
                    await onBackfillOffDuty(missingDates, signature);
                    setBackfilling(false); setSignature(null);
                  }}
                  disabled={!signature}
                >
                  Confirm — fill in all {missingDates.length}
                </Btn>
                <Btn variant="ghost" onClick={() => setBackfilling(false)}>Cancel</Btn>
              </div>
            </div>
          ) : (
            <Btn onClick={() => setBackfilling(true)}>Backfill as Off Duty</Btn>
          )}
        </div>
      )}

      {recentLogs.length === 0 ? (
        <p className="text-sm" style={{ color: COLORS.inkDim }}>No logs yet.</p>
      ) : (
        <div className="space-y-2">
          {recentLogs.map((l, idx) => {
            if (editingLogId === l.id) {
              return (
                <DriverLogEditCard
                  key={l.id}
                  log={l}
                  trailers={trailersForLog(l, myLogs, preTrips, unitPlates)}
                  isWeekApproved={(dateStr) => isDayLockedForWorker(driverApprovals, dateStr)}
                  isAdmin={false}
                  onSave={(patch) => { onSaveLog(l.id, patch); setEditingLogId(null); }}
                  onAddMissed={(status, time, note) => onAddMissed(l.id, status, time, note)}
                  onUpdateChange={(changeId, patch) => onUpdateChange(l.id, changeId, patch)}
                  onRemoveChange={(changeId) => onRemoveChange(l.id, changeId)}
                  onCancel={() => setEditingLogId(null)}
                />
              );
            }
            // A log is final for the driver once it is more than 7 days old (or in an old weekly-approved week).
            const approval = isDayLockedForWorker(driverApprovals, l.start.slice(0, 10)) ? { locked: true } : null;
            return (
              <div key={l.id}>
                <PastLogRow log={l} defaultOpen={idx === 0} trailers={trailersForLog(l, myLogs, preTrips, unitPlates)} />
                <div className="flex justify-end mt-1 mb-1">
                  {approval ? (
                    <span className="text-xs" style={{ color: COLORS.inkDim }}>🔒 Locked — ask admin if something needs changing</span>
                  ) : (
                    <button type="button" onClick={() => setEditingLogId(l.id)} className="text-xs underline" style={{ color: COLORS.accent }}>✏️ Edit this log</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Unit, licence plate and home terminal for the driver's log. Plate is kept per unit and
// home terminal per driver — they stay put until someone changes them here.
