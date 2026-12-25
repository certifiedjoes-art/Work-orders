// ==================== Production Shift screen (ported from Timesheets) ====================
function TextInput(props) {
  return (
    <input
      {...props}
      className={`w-full rounded-lg px-4 py-2.5 text-base focus:outline-none focus:ring-2 ${props.className || ''}`}
      style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}`, ...(props.style || {}) }}
    />
  );
}
function Select(props) {
  return (
    <select
      {...props}
      className={`w-full rounded-lg px-4 py-2.5 text-base focus:outline-none focus:ring-2 ${props.className || ''}`}
      style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}`, ...(props.style || {}) }}
    >
      {props.children}
    </select>
  );
}
function Section({ label, children }) {
  return (
    <div className="mb-5">
      <p className="font-display text-xs uppercase tracking-wider mb-2" style={{ color: COLORS.inkDim }}>{label}</p>
      {children}
    </div>
  );
}

function ExtraTasksEditor({ shift, onAdd, onRemove, onEdit }) {
  const [desc, setDesc] = useState('');
  const [hours, setHours] = useState('');
  return (
    <Section label="Extra tasks (billable)">
      {(shift.extraTasks || []).length > 0 && (
        <div className="space-y-2 mb-2">
          {shift.extraTasks.map((t) => (
            <ExtraTaskRow key={t.id} task={t} onSave={onEdit} onRemove={() => onRemove(t.id)} />
          ))}
        </div>
      )}
      <div className="rounded-lg p-3" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
        <ExtraWhat value={desc} onChange={setDesc} />
        <div className="flex gap-2">
          <TextInput type="number" inputMode="decimal" value={hours} onChange={(e) => setHours(e.target.value)} placeholder="Hours" className="flex-1" />
          <Btn onClick={() => { onAdd(desc, hours); setDesc(''); setHours(''); }} disabled={!extraComplete(desc) || !hours}>Add</Btn>
        </div>
      </div>
    </Section>
  );
}

// Mirrors the mechanic's Start/End Break toggle instead of just firing a
// one-shot report: hitting "Report downtime" starts a clock (same as
// starting a break), and the machine stays flagged down — with a running
// "down since" timer — until the operator taps "Back up" to close it out.
// That gives an actual downtime DURATION instead of just a timestamped
// note, which is what actually matters for tracking machine reliability.
function DowntimeButton({ activeDowntime, onStart, onEnd, actionPending, crewOptions, currentName }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  // "Back up" step — asks what was fixed and by whom so the work order
  // created when the downtime was reported can be closed out automatically.
  const [closing, setClosing] = useState(false);
  const [whatFixed, setWhatFixed] = useState('');
  const [fixedBy, setFixedBy] = useState([]);
  const [otherBy, setOtherBy] = useState('');
  // Only mechanics can be picked, exactly one, and nobody is pre-selected.
  const crew = (MECHANIC_CREW && MECHANIC_CREW.length ? MECHANIC_CREW : (crewOptions || [])).filter((n, i, arr) => n && arr.indexOf(n) === i);
  const toggleBy = (n) => setFixedBy((cur) => (cur.includes(n) ? [] : [n]));
  const resetClose = () => { setClosing(false); setWhatFixed(''); setFixedBy([]); setOtherBy(''); };
  const allBy = [...fixedBy];

  if (activeDowntime) {
    if (!closing) {
      return (
        <div className="mb-2 rounded-lg p-4" style={{ background: COLORS.surface, border: `2px solid #C1521A` }}>
          <p className="text-sm font-semibold mb-1" style={{ color: '#C1521A' }}>⚠ Down since {fmtTime(activeDowntime.start)}</p>
          <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>{activeDowntime.reason}</p>
          <Btn onClick={() => { setFixedBy([]); setClosing(true); }} disabled={actionPending}>✅ Back up</Btn>
        </div>
      );
    }
    return (
      <div className="mb-2 rounded-lg p-4" style={{ background: COLORS.surface, border: `2px solid #C1521A` }}>
        <p className="text-sm font-semibold mb-1" style={{ color: '#C1521A' }}>⚠ Down since {fmtTime(activeDowntime.start)}</p>
        <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>{activeDowntime.reason}</p>
        <p className="text-sm font-semibold mb-1">What was fixed?</p>
        <textarea
          value={whatFixed}
          onChange={(e) => setWhatFixed(e.target.value)}
          placeholder="e.g. Replaced hydraulic hose on the boom"
          rows={3}
          className="w-full rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 mb-3"
          style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
        />
        <p className="text-sm font-semibold mb-1">Which mechanic? <span className="font-normal" style={{ color: COLORS.inkDim }}>(pick one)</span></p>
        <div className="flex flex-wrap gap-2 mb-2">
          {crew.map((n) => {
            const on = fixedBy.includes(n);
            return (
              <button key={n} type="button" onClick={() => toggleBy(n)} className="text-xs font-semibold px-3 py-1.5 rounded-full" style={{ border: `2px solid ${on ? COLORS.accent : COLORS.line}`, background: on ? COLORS.accent : 'transparent', color: on ? '#1B1F19' : COLORS.ink }}>
                {on ? '✓ ' : ''}{n}
              </button>
            );
          })}
        </div>
        <div className="flex flex-col gap-2">
          <Btn
            onClick={async () => { await onEnd({ fixed: true, whatFixed: whatFixed.trim(), fixedBy: allBy }); resetClose(); }}
            disabled={!whatFixed.trim() || allBy.length === 0 || actionPending}
          >
            {actionPending ? '…' : '✅ Fixed — back up & close work order'}
          </Btn>
          <Btn variant="ghost" onClick={async () => { await onEnd({ fixed: false }); resetClose(); }} disabled={actionPending}>
            Back up, not fixed — leave work order open
          </Btn>
          <button type="button" onClick={resetClose} className="text-xs underline" style={{ color: COLORS.inkDim }}>Cancel</button>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-2">
      {!open ? (
        <button onClick={() => setOpen(true)} className="w-full font-display font-bold uppercase tracking-wide text-sm py-3 rounded-xl" style={{ border: `2px solid #C1521A`, color: '#C1521A', background: 'transparent' }}>
          ⚠ Report downtime
        </button>
      ) : (
        <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `2px solid #C1521A` }}>
          <p className="text-sm mb-2" style={{ color: COLORS.inkDim }}>This creates a new work order on the board right away, and keeps the machine flagged down until you tap "Back up" — then you'll say what was fixed and by whom.</p>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="What's going on with the machine?"
            rows={3}
            className="w-full rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 mb-3"
            style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
          />
          <div className="flex gap-2">
            <Btn onClick={() => { onStart(reason); setReason(''); setOpen(false); }} disabled={!reason.trim() || actionPending}>{actionPending ? '…' : 'Send report'}</Btn>
            <Btn variant="ghost" onClick={() => { setOpen(false); setReason(''); }}>Cancel</Btn>
          </div>
        </div>
      )}
    </div>
  );
}

// For things an operator notices that don't need attention right away —
// a worn hose, a cracked light, a leak that's slow. Opens a work order on
// the board for that machine and pushes a notification to the mechanics,
// WITHOUT flagging the machine down or starting a downtime clock.
function DeficiencyButton({ onSubmit }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [photos, setPhotos] = useState([]);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const addFiles = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    for (const f of files.slice(0, 3)) {
      try {
        const d = await compressImage(f);
        setPhotos((cur) => [...cur, d].slice(0, 3));
      } catch (err) { /* skip unreadable photo */ }
    }
  };
  const send = async () => {
    setBusy(true);
    try {
      await onSubmit(text, photos);
      setText(''); setPhotos([]); setOpen(false);
      setSent(true);
      setTimeout(() => setSent(false), 6000);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mb-2">
      {sent && (
        <p className="text-xs mb-2 text-center font-semibold" style={{ color: COLORS.accent }}>✓ Deficiency reported — work order opened and mechanics notified.</p>
      )}
      {!open ? (
        <button onClick={() => setOpen(true)} className="w-full font-display font-bold uppercase tracking-wide text-sm py-3 rounded-xl" style={{ border: `2px solid #D9A441`, color: '#D9A441', background: 'transparent' }}>
          🔧 Report deficiency
        </button>
      ) : (
        <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `2px solid #D9A441` }}>
          <p className="text-sm mb-2" style={{ color: COLORS.inkDim }}>Something that needs fixing but doesn't need attention right away. Opens a work order on the board and notifies the mechanics. The machine is NOT marked down.</p>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="What did you notice?"
            rows={3}
            className="w-full rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 mb-3"
            style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
          />
          <div className="flex flex-wrap gap-2 mb-3 items-center">
            {photos.map((d, i) => (
              <div key={i} className="relative">
                <img src={d} alt="" style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 8 }} />
                <button type="button" onClick={() => setPhotos((cur) => cur.filter((_, k) => k !== i))} className="absolute -top-2 -right-2 rounded-full text-xs font-bold" style={{ width: 20, height: 20, background: '#C1521A', color: '#fff' }}>×</button>
              </div>
            ))}
            {photos.length < 3 && (
              <label className="text-xs underline cursor-pointer" style={{ color: COLORS.accent }}>
                📷 Add photo
                <input type="file" accept="image/*" multiple onChange={addFiles} style={{ display: 'none' }} />
              </label>
            )}
          </div>
          <div className="flex gap-2">
            <Btn onClick={send} disabled={!text.trim() || busy}>{busy ? '…' : 'Send report'}</Btn>
            <Btn variant="ghost" onClick={() => { setOpen(false); setText(''); setPhotos([]); }} disabled={busy}>Cancel</Btn>
          </div>
        </div>
      )}
    </div>
  );
}

// Real edit/delete capability on past production shifts — the standalone
// Timesheets app never had this; mechanics' shifts already did, so this
// brings production shifts up to the same standard.
const DUTY_STATUS_LABELS = {
  off: 'Off Duty',
  sleeper: 'Sleeper Berth',
  driving: 'Driving',
  onDuty: 'On Duty (Not Driving)',
};

// Alberta provincial HOS limits, confirmed against the actual regulation:
// 13 hrs driving/day, 15 hrs on-duty/day, 70 hrs on-duty in any 7 days.
const HOS_LIMITS = { driving: 13, onDuty: 15, cycle7day: 70 };

// alwaysPublic: true means every pin of this type is visible to everyone,
// regardless of who dropped it. false means it defaults private to
// whoever dropped it, unless admin or foreman explicitly makes it public.
const pinTypeDef = (t) => PIN_TYPES[t] || PIN_TYPES.other;
// Drawn icon for pin types that have no matching emoji (machine ruts).
const RUTS_PATH = 'M-4 -7C-1.5 -4 -6.5 -1 -4 2C-2.5 4 -3 5.5 -4 7M4 -7C6.5 -4 1.5 -1 4 2C5.5 4 5 5.5 4 7';
function PinIcon({ def }) {
  if (def.image) return <img src={def.image} alt="" draggable="false" style={{ width: 20, height: 20, objectFit: 'contain', flexShrink: 0, pointerEvents: 'none' }} />;
  if (!def.drawn) return <span>{def.icon}</span>;
  return (
    <svg viewBox="-12 -12 24 24" width="20" height="20" style={{ flexShrink: 0 }}>
      <circle r="11" fill={def.color} stroke="#fff" strokeWidth="1.75" />
      <path d={RUTS_PATH} fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

const PIN_TYPES = {
  hazard: { label: 'Hazard', icon: '⚠️', color: '#E07A5F', alwaysPublic: true },
  wetland: { label: 'Wet Land', icon: '💧', color: '#5C8AA8', alwaysPublic: true },
  leftoverTrees: { label: 'Left Behind Trees', icon: '🌲', color: '#6FAE72', alwaysPublic: true },
  accident: { label: 'Accident / Incident', icon: '🚨', color: '#D14848', alwaysPublic: true },
  ruts: { label: 'Machine Ruts', drawn: true, color: '#7A4E2B', alwaysPublic: true },
  other: { label: 'Other', icon: '📍', color: '#9B8AA8', alwaysPublic: false },
};

// Pin types people add in the app, and uploaded icons, live in mapPinTypes/{id}.
// They are folded into PIN_TYPES so every place that draws a pin picks them up.
const BUILTIN_PIN_TYPES = { ...PIN_TYPES };
function applyCustomPinTypes(custom) {
  Object.keys(PIN_TYPES).forEach((k) => { if (!BUILTIN_PIN_TYPES[k]) delete PIN_TYPES[k]; });
  Object.assign(PIN_TYPES, BUILTIN_PIN_TYPES);
  Object.entries(custom || {}).forEach(([key, t]) => {
    if (!t) return;
    const image = typeof t.image === 'string' && t.image.indexOf('data:image/') === 0 ? t.image : undefined;
    if (BUILTIN_PIN_TYPES[key]) {
      if (image) PIN_TYPES[key] = { ...BUILTIN_PIN_TYPES[key], image, drawn: false };
    } else if (t.label) {
      PIN_TYPES[key] = { label: String(t.label), icon: '📍', color: '#9B8AA8', alwaysPublic: true, image, addedBy: t.addedBy };
    }
  });
}

// Shrinks a chosen picture to a small square PNG (see-through areas stay see-through).
function pinIconFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const size = 96;
      const canvas = document.createElement('canvas');
      canvas.width = size; canvas.height = size;
      const scale = Math.min(size / img.width, size / img.height);
      const w = img.width * scale; const h = img.height * scale;
      canvas.getContext('2d').drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad image')); };
    img.src = url;
  });
}

// New pin type (typeKey null), or a new icon for an existing one.
function PinTypeEditor({ typeKey, onSave, onClose }) {
  const existing = typeKey ? PIN_TYPES[typeKey] : null;
  const [name, setName] = useState('');
  const [image, setImage] = useState(existing && existing.image ? existing.image : '');
  const [error, setError] = useState('');
  const pick = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try { setImage(await pinIconFromFile(file)); setError(''); } catch (err) { setError("That picture couldn't be read. Try a PNG or JPG."); }
  };
  const save = () => {
    if (!existing && !name.trim()) { setError('Give the pin a name.'); return; }
    if (existing && !image) { setError('Choose a picture first.'); return; }
    if (!navigator.onLine) { setError('You need signal to save this.'); return; }
    onSave(typeKey, name.trim(), image);
  };
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 160, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'flex-end' }}>
      <div className="w-full p-5" style={{ background: COLORS.bg, borderRadius: '16px 16px 0 0', border: `2px solid ${COLORS.line}`, borderBottom: 'none' }}>
        <h2 className="font-display text-lg font-bold mb-3">{existing ? `Icon for ${existing.label}` : 'New pin type'}</h2>
        {!existing && <TextInput value={name} onChange={(e) => setName(e.target.value.slice(0, 30))} placeholder="Name" className="w-full mb-3" />}
        <label className="flex items-center gap-3 text-sm mb-3">
          <span className="rounded-lg flex items-center justify-center" style={{ width: 56, height: 56, background: COLORS.surfaceRaised, fontSize: 28 }}>
            {image ? <img src={image} alt="" style={{ width: 48, height: 48, objectFit: 'contain' }} /> : '📍'}
          </span>
          <span className="underline" style={{ color: COLORS.accent }}>Upload an icon</span>
          <input type="file" accept="image/*" onChange={pick} style={{ display: 'none' }} />
        </label>
        {error && <p className="text-sm mb-2" style={{ color: '#E07A5F' }}>{error}</p>}
        <div className="flex gap-2">
          <Btn onClick={save}>Save</Btn>
          <Btn variant="ghost" onClick={onClose}>Cancel</Btn>
        </div>
      </div>
    </div>
  );
}

const LINE_TYPES = {
  road: { label: 'Road', color: '#C9A227', alwaysPublic: true },
  skidTrail: { label: 'Skid Trail', color: '#8B5E3C', alwaysPublic: true },
  cutblockBoundary: { label: 'Cutblock Boundary', color: '#D14848', alwaysPublic: true },
  route: { label: '🧭 Route / Directions', color: '#4285F4', alwaysPublic: true },
  other: { label: 'Other', color: '#9B8AA8', alwaysPublic: false },
};

// One glyph per unit type, for the Highway Map's live machine markers.
// Keyed by the same type slugs as MACHINE_TYPE_LABELS/SUPPORT_TYPE_LABELS
// (defined inside App(), since they're tied to admin-editable unit type
// assignments) — kept here at top level since marker rendering needs it
// outside that closure. Falls back to a plain pin for anything unrecognized.
const MACHINE_ICONS = {
  buncher: '🌲',
  processor: '🪚',
  skidder: '⛓️',
  loader: '🏗️',
  crawler: '🚜',
  grader: '🛣️',
  winch: '🚛',
  fuel: '⛽',
  truck: '🚚',
  pickup: '🛻',
  trailer: '📦',
  lightTower: '💡',
  excavator: '⛏️',
  genset: '⚡',
};

// Custom flat-style icons built from real reference photos of the actual
// fleet, for the machine types where a generic emoji doesn't read as that
// specific type of equipment. Each is a simple silhouette capturing the
// one or two features that make that machine recognizable at a glance —
// tracked vs wheeled, boom shape, attachment type — rather than a detailed
// illustration, since these render small on the map. Types not in this
// map (pickup, fuel, trailer, lightTower) keep using MACHINE_ICONS' emoji.
const MACHINE_ICON_SVGS = {
  // Tracked base, boom bent sharply forward-down, round saw-disc head with
  // a small curved accumulator arm — the rounded head is what separates
  // this from the processor's long narrow head.
  buncher: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
    <rect x="3" y="25" width="19" height="6" rx="2" fill="#2B3327"/>
    <rect x="6" y="15" width="13" height="11" rx="2" fill="#2B3327"/>
    <path d="M17 17 L29 9 L34 11" stroke="#2B3327" stroke-width="3.5" stroke-linecap="round" fill="none"/>
    <circle cx="34" cy="11" r="5" fill="#2B3327"/>
    <path d="M30 8 Q34 3.5 38 7.5" stroke="#2B3327" stroke-width="2.2" fill="none" stroke-linecap="round"/>
  </svg>`,
  // Tracked base, boom articulated at two joints (zigzag), long narrow
  // roller head at the tip — drawn in red to match the real Waratah head.
  processor: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
    <rect x="3" y="25" width="18" height="6" rx="2" fill="#2B3327"/>
    <rect x="6" y="15" width="12" height="11" rx="2" fill="#2B3327"/>
    <path d="M16 17 L24 10 L26 15 L34 13" stroke="#2B3327" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <rect x="33" y="9" width="6" height="10" rx="2.5" fill="#C0392B" transform="rotate(20 36 14)"/>
  </svg>`,
  // The one wheeled machine among the tracked group — two large tires,
  // roll-cage lines over the cab, forward arm ending in an open grapple.
  skidder: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
    <circle cx="11" cy="29" r="7" fill="#2B3327"/>
    <circle cx="24" cy="29" r="7" fill="#2B3327"/>
    <circle cx="11" cy="29" r="2.5" fill="#5C7D5D"/>
    <circle cx="24" cy="29" r="2.5" fill="#5C7D5D"/>
    <rect x="9" y="14" width="19" height="12" rx="2" fill="#2B3327"/>
    <path d="M12 14 L12 8 M17 14 L17 7 M22 14 L22 8" stroke="#2B3327" stroke-width="2" stroke-linecap="round"/>
    <path d="M28 19 L37 17" stroke="#2B3327" stroke-width="3" stroke-linecap="round"/>
    <path d="M35 14 Q39 17 35 21" stroke="#2B3327" stroke-width="2.4" fill="none" stroke-linecap="round"/>
  </svg>`,
  // Compact base, boom bent upward reaching out, angular claw at the tip —
  // higher and more angular than the skidder's low forward-reaching arm.
  loader: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
    <rect x="3" y="26" width="34" height="5" rx="1.5" fill="#2B3327"/>
    <rect x="8" y="15" width="12" height="12" rx="2" fill="#2B3327"/>
    <path d="M17 17 L23 6 L31 9" stroke="#2B3327" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path d="M31 9 L36 6 M31 9 L35 13" stroke="#2B3327" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`,
  // Tracked base with a rollover cage over the cab, and the full-width
  // straight blade up front — the blade is what makes this unmistakably
  // a dozer/crawler rather than any of the armed machines.
  crawler: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
    <rect x="10" y="24" width="24" height="6" rx="2" fill="#2B3327"/>
    <rect x="14" y="14" width="14" height="11" rx="2" fill="#2B3327"/>
    <path d="M15 14 L15 8 L27 8 L27 14" stroke="#2B3327" stroke-width="2.2" fill="none" stroke-linejoin="round"/>
    <path d="M3 30 L8 20 L12 20 L12 30 Z" fill="#2B3327"/>
  </svg>`,
  // Long, low six-wheeled frame with the cab set well back and a thin
  // blade slung underneath the middle — no tracks, no arm, unlike
  // anything else in the set.
  grader: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
    <rect x="2" y="22" width="36" height="5" rx="2" fill="#2B3327"/>
    <rect x="22" y="13" width="11" height="10" rx="2" fill="#2B3327"/>
    <rect x="10" y="27" width="16" height="3" rx="1.2" fill="#2B3327"/>
    <circle cx="7" cy="30" r="3" fill="#2B3327"/>
    <circle cx="16" cy="31" r="3.4" fill="#2B3327"/>
    <circle cx="34" cy="31" r="3.4" fill="#2B3327"/>
  </svg>`,
  // Highway tractor — tall sleeper-cab hump, long hood, flatbed deck
  // behind with a small block for the winch/cable rig.
  winch: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
    <rect x="2" y="22" width="36" height="4" rx="1.5" fill="#2B3327"/>
    <path d="M25 22 L25 9 Q25 6 28 6 L33 6 Q36 6 36 9 L36 22 Z" fill="#2B3327"/>
    <rect x="17" y="14" width="9" height="8" rx="1.5" fill="#2B3327"/>
    <rect x="9" y="17" width="9" height="5" rx="1" fill="#2B3327"/>
    <circle cx="12" cy="27" r="3" fill="#2B3327"/>
    <circle cx="30" cy="27" r="3" fill="#2B3327"/>
    <circle cx="35" cy="27" r="3" fill="#2B3327"/>
  </svg>`,
  // Service truck, built to match the illustrated reference: sloped hood,
  // cab, then a tall utility body (same height as the cab, not shorter)
  // with a grid of compartment doors, and a bent two-segment crane at the
  // front of the body ending in a hook.
  truck: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
    <rect x="3" y="21" width="33" height="3" fill="#2B3327"/>
    <path d="M3 21 L3 18 Q3 16 5 16 L8 16 L8 21 Z" fill="#2B3327"/>
    <path d="M8 21 L8 9 Q8 7 10 7 L15 7 Q17 7 17 9 L17 21 Z" fill="#2B3327"/>
    <rect x="18" y="7" width="18" height="14" rx="1" fill="#2B3327"/>
    <line x1="18" y1="12" x2="36" y2="12" stroke="#fff" stroke-width="1"/>
    <line x1="24" y1="7" x2="24" y2="21" stroke="#fff" stroke-width="1"/>
    <line x1="30" y1="7" x2="30" y2="21" stroke="#fff" stroke-width="1"/>
    <path d="M19 7 L25 2 L31 6" stroke="#2B3327" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <circle cx="31" cy="7" r="1.3" fill="#2B3327"/>
    <circle cx="9" cy="25" r="3" fill="#2B3327"/>
    <circle cx="27" cy="25" r="2.6" fill="#2B3327"/>
    <circle cx="32" cy="25" r="2.6" fill="#2B3327"/>
  </svg>`,
};

// Machine tracks (the GPS trail recorded while clocked in) only make sense
// for the machines actually doing harvest work in a cutblock. Trucks are
// vehicles, not this kind of "working a block" activity, and grader/fuel
// are road maintenance and refueling logistics rather than production —
// so none of those get a track, even though they can still show a live
// icon on the Highway Map at all times.
// Real reference photo for the service truck specifically — the operator
// preferred the actual illustration over a hand-drawn approximation once
// it was clear which shape mattered. Takes priority over MACHINE_ICON_SVGS
// when present; other types can get the same treatment later if useful.
const MACHINE_ICON_IMAGES = {
  truck: 'data:image/png;base64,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',
};

const TRACK_ELIGIBLE_TYPES = ['buncher', 'skidder', 'processor', 'loader', 'crawler'];

// Finds places where a tracked machine sat in one spot for more than 30
// minutes during a shift with no downtime marked for that time. Tracks only
// record a point when the machine moves, so a parked machine shows up as a
// cluster of points (or one point) that stays put while time passes.
// An open shift counts time up to now; a finished one only counts up to its
// last recorded point (so parking at the end of the day isn't flagged).
// Returns [{lat, lng, startMs, endMs, minutes}].
const IDLE_MIN_MINUTES = 30;
const IDLE_RADIUS_M = 30;
function findIdleStops(track, shift) {
  const pts = (track.points || []).filter((p) => p && p.time).slice().sort((a, b) => new Date(a.time) - new Date(b.time));
  if (pts.length === 0) return [];
  const stops = [];
  let anchor = pts[0];
  let startMs = new Date(pts[0].time).getTime();
  let lastMs = startMs;
  const close = (endMs) => {
    if ((endMs - startMs) / 60000 > IDLE_MIN_MINUTES) stops.push({ lat: anchor.lat, lng: anchor.lng, startMs, endMs });
  };
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    const t = new Date(p.time).getTime();
    if (haversineMeters(anchor.lat, anchor.lng, p.lat, p.lng) <= IDLE_RADIUS_M) {
      lastMs = t;
    } else {
      close(lastMs);
      anchor = p; startMs = t; lastMs = t;
    }
  }
  // Machine still sitting at its last point while the shift is open
  close(track.endedAt ? lastMs : Date.now());
  // Remove any time covered by marked downtime
  const downs = ((shift && shift.downtimeLog) || []).map((d) => ({
    s: new Date(d.start || d.time).getTime(),
    e: d.end ? new Date(d.end).getTime() : Date.now(),
  })).filter((d) => !isNaN(d.s) && !isNaN(d.e));
  const result = [];
  stops.forEach((st) => {
    let pieces = [{ s: st.startMs, e: st.endMs }];
    downs.forEach((d) => {
      pieces = pieces.flatMap((pc) => {
        if (d.e <= pc.s || d.s >= pc.e) return [pc];
        const out = [];
        if (d.s > pc.s) out.push({ s: pc.s, e: d.s });
        if (d.e < pc.e) out.push({ s: d.e, e: pc.e });
        return out;
      });
    });
    pieces.forEach((pc) => {
      const minutes = (pc.e - pc.s) / 60000;
      if (minutes > IDLE_MIN_MINUTES) result.push({ lat: st.lat, lng: st.lng, startMs: pc.s, endMs: pc.e, minutes: Math.round(minutes) });
    });
  });
  return result;
}

// Deterministic color per operator name, for machine track trails on the
// Highway Map — same person always gets the same color, no admin setup
// needed. Just a name → hue hash, not tied to any stored preference.
// Each operator gets their own clearly different color from this palette
// (no greens, since the maps are mostly forest). Colors are handed out by
// each operator's position in OPERATOR_COLOR_ORDER (everyone with a track,
// sorted by name), so two operators never share or nearly share a color.
const OPERATOR_PALETTE = ['#FF2D2D', '#FFE600', '#00E5FF', '#FF2DF0', '#FF8A00', '#FFFFFF', '#7C4DFF', '#2D6BFF', '#FF9EC4', '#B4FF00'];
let OPERATOR_COLOR_ORDER = [];
function setOperatorColorOrder(names) {
  OPERATOR_COLOR_ORDER = [...new Set((names || []).filter(Boolean))].sort();
}
function colorForOperator(name) {
  const idx = OPERATOR_COLOR_ORDER.indexOf(name);
  if (idx >= 0) return OPERATOR_PALETTE[idx % OPERATOR_PALETTE.length];
  let hash = 0;
  const str = name || '';
  for (let i = 0; i < str.length; i++) {
    hash = (str.charCodeAt(i) + ((hash << 5) - hash)) | 0;
  }
  const hue = Math.abs(hash) % 360;
  return `hsl(${hue}, 75%, 55%)`;
}

// Based on the structure of NSC Standard 13, Schedule 1 (the daily trip
// inspection standard Alberta has adopted) — organized the way most
// carriers' own pre-trip forms group these checks. A few items include a
// short hint on what specifically counts as a major defect, drawn from
// documented examples; most items are left to the driver's own judgment,
// since the complete official criteria for every single item isn't
// something this app has direct access to.
const TRUCK_PRETRIP_ITEMS = [
  { section: 'Under Hood', label: 'Engine oil level' },
  { section: 'Under Hood', label: 'Coolant level' },
  { section: 'Under Hood', label: 'Power steering fluid' },
  { section: 'Under Hood', label: 'Belts and hoses' },
  { section: 'Under Hood', label: 'Air compressor / air lines' },
  { section: 'Under Hood', label: 'Fuel system', hint: 'Major: insecure fuel tank or dripping fuel leak' },

  { section: 'In-Cab', label: 'Service brakes — pedal feel, no excessive travel' },
  { section: 'In-Cab', label: 'Parking brake holds' },
  { section: 'In-Cab', label: 'Steering wheel play' },
  { section: 'In-Cab', label: 'Horn' },
  { section: 'In-Cab', label: 'Windshield wipers / washer fluid' },
  { section: 'In-Cab', label: 'Windshield condition', hint: 'Major: crack directly in the driver\'s line of sight' },
  { section: 'In-Cab', label: 'Mirrors', hint: 'Minor: cracked but still usable' },
  { section: 'In-Cab', label: 'Seatbelt' },
  { section: 'In-Cab', label: 'Gauges and warning lights' },

  { section: 'Lights & Reflectors', label: 'Headlights — high and low beam' },
  { section: 'Lights & Reflectors', label: 'Turn signals — front and rear' },
  { section: 'Lights & Reflectors', label: 'Brake lights' },
  { section: 'Lights & Reflectors', label: 'Tail lights' },
  { section: 'Lights & Reflectors', label: 'Clearance / marker lights', hint: 'Minor: a single inoperative light' },
  { section: 'Lights & Reflectors', label: 'Reflectors present and clean' },
  { section: 'Lights & Reflectors', label: 'Hazard lights' },

  { section: 'Tires & Wheels', label: 'Tread depth' },
  { section: 'Tires & Wheels', label: 'Tire condition — cuts, bulges, uneven wear' },
  { section: 'Tires & Wheels', label: 'Tire pressure' },
  { section: 'Tires & Wheels', label: 'Wheel / rim condition' },
  { section: 'Tires & Wheels', label: 'Lug nuts — none missing or loose' },
  { section: 'Tires & Wheels', label: 'Valve stems / caps', hint: 'Minor: a missing valve stem cap' },

  { section: 'Brakes', label: 'Brake lines / air lines — leaks, wear' },
  { section: 'Brakes', label: 'Brake chambers' },
  { section: 'Brakes', label: 'Slack adjusters' },
  { section: 'Brakes', label: 'Brake drums, rotors, or pads' },

  { section: 'Steering & Suspension', label: 'Steering linkage' },
  { section: 'Steering & Suspension', label: 'Springs / leaf springs' },
  { section: 'Steering & Suspension', label: 'Shock absorbers' },
  { section: 'Steering & Suspension', label: 'Air bags / ride height (if equipped)' },

  { section: 'Frame & Body', label: 'Frame condition — cracks, damage' },
  { section: 'Frame & Body', label: 'Exhaust system — secure, no leaks' },
  { section: 'Frame & Body', label: 'Doors latch properly' },

  { section: 'Coupling', label: 'Fifth wheel / hitch condition' },
  { section: 'Coupling', label: 'Safety chains / cables' },
  { section: 'Coupling', label: 'Air and electrical lines to trailer' },

  { section: 'Cargo & Safety Equipment', label: 'Cargo securement' },
  { section: 'Cargo & Safety Equipment', label: 'Fire extinguisher — present, charged' },
  { section: 'Cargo & Safety Equipment', label: 'Warning triangles / flares' },
  { section: 'Cargo & Safety Equipment', label: 'First aid kit' },
];

const TRAILER_PRETRIP_ITEMS = [
  { section: 'Structure', label: 'Frame condition — cracks, damage' },
  { section: 'Structure', label: 'Landing gear (if equipped)' },
  { section: 'Structure', label: 'Doors latch properly' },

  { section: 'Lights & Reflectors', label: 'Turn signals' },
  { section: 'Lights & Reflectors', label: 'Brake lights' },
  { section: 'Lights & Reflectors', label: 'Tail lights' },
  { section: 'Lights & Reflectors', label: 'Clearance / marker lights', hint: 'Minor: a single inoperative light' },
  { section: 'Lights & Reflectors', label: 'Reflectors present and clean' },

  { section: 'Tires & Wheels', label: 'Tread depth' },
  { section: 'Tires & Wheels', label: 'Tire condition — cuts, bulges, uneven wear' },
  { section: 'Tires & Wheels', label: 'Tire pressure' },
  { section: 'Tires & Wheels', label: 'Lug nuts — none missing or loose' },
  { section: 'Tires & Wheels', label: 'Valve stems / caps', hint: 'Minor: a missing valve stem cap' },

  { section: 'Brakes', label: 'Brake lines — leaks, wear' },
  { section: 'Brakes', label: 'Brake chambers' },
  { section: 'Brakes', label: 'Slack adjusters' },

  { section: 'Coupling', label: 'Kingpin / coupling device condition' },
  { section: 'Coupling', label: 'Safety chains / cables (if applicable)' },

  { section: 'Cargo', label: 'Cargo securement' },
  { section: 'Cargo', label: 'Tarps / covers (if applicable)' },
];

// A day with just one status the whole time reads much more clearly as
// "Off Duty" than as "1 status change" — the count only actually helps
// once there's more than one thing to summarize.
function driverDaySummaryLabel(statusChanges) {
  const list = statusChanges || [];
  if (list.length === 1) return DUTY_STATUS_LABELS[list[0].status];
  return `${list.length} status changes`;
}

