// Matches Harder Contracting's "Fuel Tank - Mobile Tanks - Contractor
// Trucks" ledger. Unit/plate # is never typed here — it comes from the
// app's own unit list (plus any ledger-only extras), so this only covers
// the columns that actually get filled in by hand each month.
const FUEL_TANK_YN_FIELDS = [
  { key: 'spillKitWhitePads', label: 'Spill Kit — White Pads (min. 10)' },
  { key: 'spillKitGreyPads', label: 'Spill Kit — Grey Pads (min. 5)' },
  { key: 'fireExtinguisher', label: 'Fire Extinguisher (charged & inspected this year)' },
  { key: 'nozzleContainment', label: 'Nozzle Containment' },
  { key: 'shovel', label: 'Shovel' },
  { key: 'firstAidKit', label: 'First Aid Kit' },
];

function YNField({ label, value, onChange, readOnly }) {
  if (readOnly) {
    return (
      <div className="flex items-center justify-between gap-3 py-1.5">
        <span className="text-sm flex-1">{label}</span>
        <span className="text-xs font-bold" style={{ color: value === 'Y' ? COLORS.accent : value === 'N' ? '#E07A5F' : COLORS.inkDim }}>
          {value || '—'}
        </span>
      </div>
    );
  }
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-sm flex-1">{label}</span>
      <div className="flex gap-1 flex-shrink-0">
        {['Y', 'N', 'N/A'].map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => onChange(opt)}
            className="text-xs font-bold px-2 py-1 rounded"
            style={value === opt
              ? (opt === 'N' ? { background: '#E07A5F', color: '#1B1F19' } : opt === 'N/A' ? { background: COLORS.inkDim, color: COLORS.bg } : { background: COLORS.accent, color: COLORS.bg })
              : { background: COLORS.surface, color: COLORS.inkDim, border: `1px solid ${COLORS.line}` }}
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}

// One unit's row for one month — pre-fills the mostly-static columns
// (construction standard, manufacture date, retest info) from that unit's
// most recent prior entry, since those rarely change month to month; the
// actual monthly checks always start blank.

// ---- Equipment / Vehicles / Camp tabs ----
// Vehicles = unit numbers starting with V; Camp = the separate camp list; everything else is equipment.
// Camp data (camp units, camp fuel tanks, training-matrix headers) lives inside the existing
// fuelTankExtraUnits list as special "!…" entries, so no new database path is needed.
const META_CAMP_UNITS = '!campunits:';
const META_CAMP_TANKS = '!camptanks:';
const META_MATRIX_HEADERS = '!mhdrs:';
function readMetaList(list, prefix) {
  const hit = (list || []).find((u) => typeof u === 'string' && u.startsWith(prefix));
  if (!hit) return null;
  try { const v = JSON.parse(hit.slice(prefix.length)); return Array.isArray(v) ? v : null; } catch (e) { return null; }
}
function writeMetaList(list, prefix, value) {
  return [...(list || []).filter((u) => !(typeof u === 'string' && u.startsWith(prefix))), prefix + JSON.stringify(value)];
}
const CAMP_TANK_SEED = [
  { name: 'Pump 1', fuelType: 'Diesel', size: '14,000', standard: '', manufactured: '', comments: 'Supplied by Platinum Fuels.' },
  { name: 'Pump 2', fuelType: 'Gas', size: '11,000', standard: '', manufactured: '', comments: 'Supplied by Platinum Fuels.' },
  { name: 'Pump 3', fuelType: 'Diesel', size: '50,000', standard: 'ULC-601-07', manufactured: '2011', comments: 'Supplied by Platinum Fuels.' },
];
const campTankKey = (name) => 'Camp: ' + name;
function unitKindOf(unit, campUnits) {
  if ((campUnits || []).includes(unit)) return 'camp';
  return /^v/i.test(String(unit || '').trim()) ? 'vehicle' : 'equipment';
}
const UNIT_KIND_TABS = [{ key: 'equipment', label: 'Equipment' }, { key: 'vehicle', label: 'Vehicles' }, { key: 'camp', label: 'Camp' }];
function UnitKindTabs({ value, onChange }) {
  return (
    <div className="flex gap-1 mb-4 p-1 rounded-lg" style={{ background: COLORS.surfaceRaised }}>
      {UNIT_KIND_TABS.map((t) => (
        <button
          key={t.key}
          type="button"
          onClick={() => onChange(t.key)}
          className="flex-1 text-xs font-bold py-2 rounded-md"
          style={value === t.key ? { background: COLORS.accent, color: COLORS.bg } : { background: 'transparent', color: COLORS.inkDim }}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
function CampUnitsManager({ campUnits, canEdit, onChange }) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  return (
    <div className="rounded-lg p-3 mb-4" style={{ border: `1px solid ${COLORS.line}` }}>
      <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: COLORS.inkDim }}>Camp units</p>
      {campUnits.length === 0 && <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>No camp units yet.</p>}
      <div className="flex flex-wrap gap-2 mb-2">
        {campUnits.map((u) => (
          <span key={u} className="text-xs font-semibold px-3 py-1.5 rounded-full" style={{ border: `1px solid ${COLORS.accent}` }}>
            {u}{canEdit && <button type="button" onClick={() => { if (confirm(`Remove camp unit ${u}? Its past inspections stay on file.`)) onChange(campUnits.filter((x) => x !== u)); }} className="ml-2" style={{ color: '#E07A5F' }} aria-label={'Remove ' + u}>✕</button>}
          </span>
        ))}
      </div>
      {canEdit && (adding ? (
        <div className="flex gap-2">
          <input type="text" placeholder="Camp unit number / name" value={name} onChange={(e) => setName(e.target.value)} className="flex-1 px-3 py-2 rounded-lg text-sm" style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
          <Btn onClick={() => { const t = name.trim(); if (t && !campUnits.includes(t)) onChange([...campUnits, t]); setName(''); setAdding(false); }} disabled={!name.trim()}>Add</Btn>
          <Btn variant="ghost" onClick={() => { setAdding(false); setName(''); }}>Cancel</Btn>
        </div>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="text-xs font-semibold px-3 py-2 rounded-lg" style={{ background: COLORS.surface, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}>+ Add camp unit</button>
      ))}
    </div>
  );
}
// Camp ledger tab: one row per stationary camp tank, filled in monthly.
function CampTankSection({ tanks, month, records, canEdit, dueKeys, onOpen, onChangeTanks }) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ name: '', fuelType: 'Diesel', size: '' });
  const inputStyle = { background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` };
  return (
    <div className="mb-4">
      <p className="font-display text-sm font-bold uppercase tracking-wide mb-1" style={{ color: COLORS.accent }}>Camp Stationary Fuel Tanks</p>
      <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>Diesel / Gasoline / Propane</p>
      <div className="space-y-2 mb-3">
        {tanks.map((t) => {
          const key = campTankKey(t.name);
          const rec = records.find((r) => r.type === 'fuelTank' && r.unit === key && r.month === month);
          const due = dueKeys.includes(key);
          return (
            <div key={t.name} className="flex items-stretch gap-2">
              <button onClick={() => onOpen(t.name)} className="flex-1 flex items-center justify-between gap-3 rounded-lg px-3 py-3 text-left" style={{ background: COLORS.surfaceRaised }}>
                <span className="text-sm font-semibold">{t.name}<span className="text-xs font-normal" style={{ color: COLORS.inkDim }}> · {t.fuelType}{t.size ? ` · ${t.size} L` : ''}</span></span>
                <span className="text-xs font-bold" style={{ color: rec ? COLORS.accent : due ? '#E07A5F' : COLORS.inkDim }}>{rec ? 'Filled' : due ? 'Due soon' : 'Not filled'}</span>
              </button>
              {canEdit && <button onClick={() => { if (confirm(`Take ${t.name} off the camp ledger? Its past records stay on file.`)) onChangeTanks(tanks.filter((x) => x.name !== t.name)); }} className="px-2 text-sm" style={{ color: COLORS.inkDim }} aria-label={'Remove ' + t.name}>✕</button>}
            </div>
          );
        })}
        {tanks.length === 0 && <p className="text-xs" style={{ color: COLORS.inkDim }}>No camp tanks yet.</p>}
      </div>
      {canEdit && (adding ? (
        <div className="space-y-2">
          <input type="text" placeholder="Tank # (e.g. Pump 4)" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
          <div className="flex gap-2">
            <select value={draft.fuelType} onChange={(e) => setDraft({ ...draft, fuelType: e.target.value })} className="px-3 py-2 rounded-lg text-sm" style={inputStyle}>
              {['Diesel', 'Gas', 'Propane'].map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
            <input type="text" placeholder="Size (L)" value={draft.size} onChange={(e) => setDraft({ ...draft, size: e.target.value })} className="flex-1 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
          </div>
          <div className="flex gap-2">
            <Btn onClick={() => { const n = draft.name.trim(); if (n && !tanks.some((x) => x.name.toLowerCase() === n.toLowerCase())) onChangeTanks([...tanks, { name: n, fuelType: draft.fuelType, size: draft.size.trim(), standard: '', manufactured: '', comments: '' }]); setDraft({ name: '', fuelType: 'Diesel', size: '' }); setAdding(false); }} disabled={!draft.name.trim()}>Add tank</Btn>
            <Btn variant="ghost" onClick={() => setAdding(false)}>Cancel</Btn>
          </div>
        </div>
      ) : (
        <button onClick={() => setAdding(true)} className="text-xs font-semibold px-3 py-2 rounded-lg" style={{ background: COLORS.surface, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}>+ Add Tank</button>
      ))}
    </div>
  );
}
// The camp tank form: laid out like the paper camp ledger.
function CampTankForm({ unit, month, priorRecord, existingRecord, defaultInitials, submitting, onCancel, onSubmit, tankDefaults }) {
  const base = existingRecord || {};
  const src = existingRecord || priorRecord || {};
  const d = tankDefaults || {};
  const inputStyle = { background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` };
  const [fuelType, setFuelType] = useState(src.fuelType || d.fuelType || 'Diesel');
  const [size, setSize] = useState(src.size || d.size || '');
  const [standard, setStandard] = useState(src.standard != null ? src.standard : (d.standard || ''));
  const [manufactured, setManufactured] = useState(src.manufactured != null ? src.manufactured : (d.manufactured || ''));
  const [condition, setCondition] = useState(base.condition || '');
  const [collision, setCollision] = useState(base.collision || '');
  const [extinguisher, setExtinguisher] = useState(base.extinguisher || '');
  const [whitePads, setWhitePads] = useState(base.whitePads || src.whitePads || '');
  const [greyPads, setGreyPads] = useState(base.greyPads || src.greyPads || '');
  const [dateOfInspection, setDateOfInspection] = useState(base.dateOfInspection || new Date().toISOString().slice(0, 10));
  const [initials, setInitials] = useState(base.inspectorInitials || defaultInitials || '');
  const [comments, setComments] = useState(base.comments != null ? base.comments : (src.comments != null ? src.comments : (d.comments || '')));
  const canSubmit = condition && collision && extinguisher && whitePads.trim() && greyPads.trim() && initials.trim() && !submitting;
  const Field = ({ label, children }) => (<div className="mb-3"><label className="block text-xs mb-1" style={{ color: COLORS.inkDim }}>{label}</label>{children}</div>);
  return (
    <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <p className="font-display text-lg font-bold mb-1">{String(unit).replace(/^Camp: /, '')}</p>
      <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>Camp stationary fuel tank · {month}</p>
      <div className="grid grid-cols-2 gap-2 mb-3">
        <div>
          <label className="block text-xs mb-1" style={{ color: COLORS.inkDim }}>Fuel type</label>
          <select value={fuelType} onChange={(e) => setFuelType(e.target.value)} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle}>
            {['Diesel', 'Gas', 'Propane'].map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs mb-1" style={{ color: COLORS.inkDim }}>Size / Volume (L)</label>
          <input type="text" value={size} onChange={(e) => setSize(e.target.value)} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
        </div>
        <div>
          <label className="block text-xs mb-1" style={{ color: COLORS.inkDim }}>Tank construction standard</label>
          <input type="text" value={standard} onChange={(e) => setStandard(e.target.value)} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
        </div>
        <div>
          <label className="block text-xs mb-1" style={{ color: COLORS.inkDim }}>Date of manufacture</label>
          <input type="text" value={manufactured} onChange={(e) => setManufactured(e.target.value)} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 py-1.5">
        <span className="text-sm flex-1">Condition</span>
        <div className="flex gap-1 flex-shrink-0">
          {['Good', 'Fair', 'Poor'].map((opt) => (
            <button key={opt} type="button" onClick={() => setCondition(opt)} className="text-xs font-bold px-2 py-1 rounded"
              style={condition === opt ? { background: COLORS.accent, color: COLORS.bg } : { background: COLORS.bg, color: COLORS.inkDim, border: `1px solid ${COLORS.line}` }}>{opt}</button>
          ))}
        </div>
      </div>
      <YNField label="Collision protection (oversize log or cement berm etc.)" value={collision} onChange={setCollision} />
      <YNField label="Fire extinguisher(s) (charged and inspected in the last year)" value={extinguisher} onChange={setExtinguisher} />
      <div className="grid grid-cols-2 gap-2 my-3">
        <div>
          <label className="block text-xs mb-1" style={{ color: COLORS.inkDim }}>Spill kit — white pads (hydrocarbons)</label>
          <input type="text" placeholder="e.g. Yes" value={whitePads} onChange={(e) => setWhitePads(e.target.value)} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
        </div>
        <div>
          <label className="block text-xs mb-1" style={{ color: COLORS.inkDim }}>Spill kit — grey pads (antifreeze)</label>
          <input type="text" placeholder="e.g. Yes - 15" value={greyPads} onChange={(e) => setGreyPads(e.target.value)} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
        </div>
        <div>
          <label className="block text-xs mb-1" style={{ color: COLORS.inkDim }}>Date of inspection</label>
          <input type="date" value={dateOfInspection} onChange={(e) => setDateOfInspection(e.target.value)} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
        </div>
        <div>
          <label className="block text-xs mb-1" style={{ color: COLORS.inkDim }}>Initials of inspector</label>
          <input type="text" value={initials} onChange={(e) => setInitials(e.target.value)} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
        </div>
      </div>
      <textarea placeholder="Comments" value={comments} onChange={(e) => setComments(e.target.value)} rows={2} className="w-full mb-3 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
      <div className="flex gap-2">
        <Btn onClick={() => onSubmit({ camp: true, fuelType, size: size.trim(), standard: standard.trim(), manufactured: manufactured.trim(), condition, collision, extinguisher, whitePads: whitePads.trim(), greyPads: greyPads.trim(), dateOfInspection, inspectorInitials: initials.trim(), comments: comments.trim() })} disabled={!canSubmit}>{submitting ? 'Saving…' : 'Save'}</Btn>
        <Btn variant="ghost" onClick={onCancel} disabled={submitting}>Cancel</Btn>
      </div>
    </div>
  );
}
function FuelTankUnitForm({ unit, month, priorRecord, existingRecord, defaultInitials, submitting, onCancel, onSubmit }) {
  const base = existingRecord || {};
  const staticSource = existingRecord || priorRecord || {};
  const [slipTank, setSlipTank] = useState(staticSource.slipTank || 'Y');
  const [slipTankSize, setSlipTankSize] = useState(staticSource.slipTankSize || '');
  const [constructionStandard, setConstructionStandard] = useState(staticSource.constructionStandard || '');
  const [dateOfManufacture, setDateOfManufacture] = useState(staticSource.dateOfManufacture || '');
  const [dateOf5YearRetest, setDateOf5YearRetest] = useState(staticSource.dateOf5YearRetest || '');
  const [transportCanadaRetestNum, setTransportCanadaRetestNum] = useState(staticSource.transportCanadaRetestNum || '');
  const [ynValues, setYnValues] = useState(() => {
    const initial = {};
    FUEL_TANK_YN_FIELDS.forEach((f) => { if (base[f.key]) initial[f.key] = base[f.key]; });
    return initial;
  });
  const [dateOfInspection, setDateOfInspection] = useState(base.dateOfInspection || new Date().toISOString().slice(0, 10));
  const [inspectorInitials, setInspectorInitials] = useState(base.inspectorInitials || defaultInitials);
  const [comments, setComments] = useState(base.comments || '');

  const allYnAnswered = FUEL_TANK_YN_FIELDS.every((f) => ynValues[f.key]);
  const canSubmit = allYnAnswered && inspectorInitials.trim() && !submitting;

  return (
    <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <p className="font-display text-lg font-bold mb-1">{unit}</p>
      <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>{month}</p>

      <YNField label="Slip Tank (Y/N)" value={slipTank} onChange={setSlipTank} />

      {slipTank === 'Y' && (
        <>
          <div className="flex items-center justify-between gap-3 py-1.5">
            <span className="text-sm flex-1">Slip Tank Size</span>
            <div className="flex gap-1 flex-shrink-0">
              {['<450L', '>450L'].map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setSlipTankSize(opt)}
                  className="text-xs font-bold px-2 py-1 rounded"
                  style={slipTankSize === opt ? { background: COLORS.accent, color: COLORS.bg } : { background: COLORS.bg, color: COLORS.inkDim, border: `1px solid ${COLORS.line}` }}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
          <input type="text" placeholder="Construction Standard" value={constructionStandard} onChange={(e) => setConstructionStandard(e.target.value)}
            className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
          <div className="grid grid-cols-2 gap-2 mb-2">
            <div>
              <label className="block text-xs mb-1" style={{ color: COLORS.inkDim }}>Date of Manufacture</label>
              <input type="text" placeholder="e.g. Feb-24" value={dateOfManufacture} onChange={(e) => setDateOfManufacture(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm" style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
            </div>
            <div>
              <label className="block text-xs mb-1" style={{ color: COLORS.inkDim }}>Date of 5 Yr Re-test</label>
              <input type="text" placeholder="e.g. 2029" value={dateOf5YearRetest} onChange={(e) => setDateOf5YearRetest(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm" style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
            </div>
          </div>
          <input type="text" placeholder="Transport Canada Re-test #" value={transportCanadaRetestNum} onChange={(e) => setTransportCanadaRetestNum(e.target.value)}
            className="w-full mb-3 px-3 py-2 rounded-lg text-sm" style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
        </>
      )}

      <div className="mt-2 pt-2" style={{ borderTop: `1px solid ${COLORS.line}` }}>
        {FUEL_TANK_YN_FIELDS.map((f) => (
          <YNField key={f.key} label={f.label} value={ynValues[f.key]} onChange={(v) => setYnValues((prev) => ({ ...prev, [f.key]: v }))} />
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 my-3">
        <div>
          <label className="block text-xs mb-1" style={{ color: COLORS.inkDim }}>Date of Inspection</label>
          <input type="date" value={dateOfInspection} onChange={(e) => setDateOfInspection(e.target.value)}
            className="w-full px-3 py-2 rounded-lg text-sm" style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
        </div>
        <div>
          <label className="block text-xs mb-1" style={{ color: COLORS.inkDim }}>Inspector Initials</label>
          <input type="text" value={inspectorInitials} onChange={(e) => setInspectorInitials(e.target.value)}
            className="w-full px-3 py-2 rounded-lg text-sm" style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
        </div>
      </div>
      <textarea placeholder="Comments (optional)" value={comments} onChange={(e) => setComments(e.target.value)} rows={2}
        className="w-full mb-3 px-3 py-2 rounded-lg text-sm" style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />

      <div className="flex gap-2">
        <Btn
          onClick={() => onSubmit({
            slipTank, slipTankSize, constructionStandard, dateOfManufacture, dateOf5YearRetest, transportCanadaRetestNum,
            ...ynValues, dateOfInspection, inspectorInitials: inspectorInitials.trim(), comments: comments.trim(),
          })}
          disabled={!canSubmit}
        >
          {submitting ? 'Saving…' : 'Save'}
        </Btn>
        <Btn variant="ghost" onClick={onCancel} disabled={submitting}>Cancel</Btn>
      </div>
    </div>
  );
}
async function saveMeta(meta) {
  await firebase.database().ref('meta').set(meta);
}
// Extra units for the Fuel Tank Ledger only — for any plate-numbered tank
// or truck that isn't in the app's main unit list. The ledger itself
// groups all units (these included) by prefix, so this list doesn't need
// to be kept in any particular order — just appended to.
async function saveFuelTankExtraUnits(list) {
  await firebase.database().ref('fuelTankExtraUnits').set(list);
}
// A simple on/off switch for the Fuel Tank Ledger's due-soon banner/badge
// — for seasonal shutdown, when nothing's running and nothing needs a
// monthly re-check. Doesn't touch the records themselves, just whether the
// reminder shows.
// Subcontractors for the Fuel Tank Ledger: [{ name: 'ABC Logging', units: ['P1', 'Skidder 2'] }].
// Their pickups and equipment get the same monthly ledger as company units;
// a record's unit is stored as "ABC Logging: P1" so it can never clash with
// one of the company's own unit numbers.
async function saveFuelTankSubcontractors(list) {
  await firebase.database().ref('fuelTankSubcontractors').set(list);
}
// Manual oil-change DATES, for equipment with no Samsara hours (e.g. a genset):
// oilChangeDates/{slug} = 'YYYY-MM-DD'.
async function saveOilChangeDate(slug, dateStr) {
  await firebase.database().ref('oilChangeDates/' + slug).set(dateStr || null);
}
// Time-based oil reminder for motorized support units with no Samsara hours (genset, light tower):
// oilChangeReminders/{slug} = { on: true, days: 14 }, and the optional hours the mechanic typed
// at the last oil change (record only) in oilChangeManualHours/{slug}.
async function saveOilReminder(slug, cfg) {
  await firebase.database().ref('oilChangeReminders/' + slug).set(cfg || null);
}
async function saveOilManualHours(slug, hours) {
  await firebase.database().ref('oilChangeManualHours/' + slug).set(hours == null ? null : hours);
}
// Home terminal is remembered per driver (driverHomeTerminals/{name}) and licence plate per
// unit (unitPlates/{unit}); both are copied onto each new driver log when it starts, so
// old logs keep what was true at the time. Blank home terminal falls back to the default.
const DEFAULT_HOME_TERMINAL = 'La Crete, Alberta';
async function saveDriverHomeTerminal(driver, value) {
  await firebase.database().ref('driverHomeTerminals/' + slugForMechanic(driver)).set(value || null);
}
async function saveUnitPlate(unit, value) {
  await firebase.database().ref('unitPlates/' + slugForUnit(unit)).set(value || null);
}
// Trailers a driver had on a given log: any trailer in that driver's pre-trips from 24 h before the
// log started (or since their previous log ended, whichever is later) up to the log's end. A midday
// trailer swap therefore lists both trailers. Plates come from the pre-trip record, else the saved unit plate.
function trailersForLog(log, driverLogs, preTrips, unitPlates) {
  if (!log || !log.start) return [];
  // Once someone has edited the trailers on this log by hand, that list is the answer.
  if (log.trailersEdited) return Array.isArray(log.trailers) ? log.trailers : [];
  const startMs = new Date(log.start).getTime();
  let from = startMs - 24 * 60 * 60 * 1000;
  (driverLogs || []).forEach((l) => {
    if (l && l.id !== log.id && l.driver === log.driver && l.end) {
      const e = new Date(l.end).getTime();
      if (e <= startMs && e > from) from = e;
    }
  });
  const to = log.end ? new Date(log.end).getTime() : Date.now();
  const out = [];
  const idx = {};
  (preTrips || [])
    .filter((t) => t && t.driver === log.driver && t.time)
    .sort((a, b) => a.time.localeCompare(b.time))
    .forEach((t) => {
      const ms = new Date(t.time).getTime();
      if (ms < from || ms > to) return;
      (t.units || []).forEach((u) => {
        if (!u || u.unitType !== 'trailer' || !u.unitName) return;
        const plate = u.plate || (unitPlates || {})[slugForUnit(u.unitName)] || '';
        if (idx[u.unitName] === undefined) { idx[u.unitName] = out.length; out.push({ unitName: u.unitName, plate }); }
        else if (plate) out[idx[u.unitName]].plate = plate;
      });
    });
  return out;
}
// Unit types that can use the time-based oil reminder (never trailers — they have no engine).
const TIMED_OIL_TYPES = ['genset', 'lightTower'];
// Trucks and pickups are tracked by Samsara hours AND by date, so they always get the date reminder too.
const DATE_AND_HOURS_OIL_TYPES = ['truck', 'pickup'];
const DEFAULT_OIL_REMINDER_DAYS = 14;
const OIL_REMINDER_SOON_DAYS = 2;
// Whole days between two YYYY-MM-DD strings (b minus a), done in UTC so DST never shifts it.
function wholeDaysBetween(a, b) {
  const pa = a.split('-').map(Number), pb = b.split('-').map(Number);
  return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 86400000);
}
async function saveFuelTankReminderSettings(settings) {
  await firebase.database().ref('fuelTankReminderSettings').set(settings);
}
