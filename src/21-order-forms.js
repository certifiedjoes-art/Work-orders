function OrderChecklistEditForm({ checklist, onSave, onCancel }) {
  const [name, setName] = useState(checklist.templateName);
  const [itemsText, setItemsText] = useState(checklist.items.map((i) => i.text).join('\n'));
  const canSave = name.trim() && itemsText.trim();

  return (
    <div className="rounded-lg p-5" style={{ background: COLORS.surface, border: `2px solid ${COLORS.accent}` }}>
      <h3 className="font-display text-lg font-bold mb-4">Edit checklist</h3>
      <TextField label="Checklist name" value={name} onChange={setName} />
      <label className="block mb-4">
        <span className="font-display text-sm font-semibold block mb-2" style={{ color: COLORS.ink }}>Steps</span>
        <span className="text-xs block mb-2" style={{ color: COLORS.inkDim }}>
          One step per line. Checked-off items stay checked as long as the wording doesn't change.
        </span>
        <textarea
          value={itemsText}
          onChange={(e) => setItemsText(e.target.value)}
          rows={8}
          className="w-full rounded-lg px-4 py-3 text-base font-body focus:outline-none focus:ring-2 resize-none"
          style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
        />
      </label>
      <div className="flex gap-2">
        <Btn disabled={!canSave} onClick={() => onSave(name, itemsText)}>Save changes</Btn>
        <Btn variant="ghost" onClick={onCancel}>Cancel</Btn>
      </div>
    </div>
  );
}

function PdtChecklistForm({ name, items, nameTranslations, itemTranslations, onSave, onCancel }) {
  const [namePdt, setNamePdt] = useState((nameTranslations && nameTranslations.pdt) || '');
  const [itemPdts, setItemPdts] = useState(
    items.map((_, i) => (itemTranslations && itemTranslations[i] && itemTranslations[i].pdt) || '')
  );
  return (
    <div className="rounded-lg p-5 mb-4" style={{ background: COLORS.surface, border: `2px dashed ${COLORS.accent}` }}>
      <h4 className="font-display text-sm font-bold uppercase tracking-wide mb-3">🌐 Add Plautdietsch</h4>
      <label className="block mb-3">
        <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>{name}</span>
        <input
          value={namePdt}
          onChange={(e) => setNamePdt(e.target.value)}
          placeholder="Plautdietsch name..."
          className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2"
          style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
        />
      </label>
      <div className="space-y-3 mb-4">
        {items.map((item, i) => (
          <label key={i} className="block">
            <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>{item}</span>
            <input
              value={itemPdts[i]}
              onChange={(e) => {
                const next = [...itemPdts];
                next[i] = e.target.value;
                setItemPdts(next);
              }}
              placeholder="Plautdietsch..."
              className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2"
              style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
            />
          </label>
        ))}
      </div>
      <div className="flex gap-2">
        <Btn onClick={() => onSave(namePdt, itemPdts)}>Save Plautdietsch</Btn>
        <Btn variant="ghost" onClick={onCancel}>Cancel</Btn>
      </div>
    </div>
  );
}

function PdtTranslationsScreen({ customPdtStrings, customPdtJokes, onSaveStrings, onSaveJokes, onBack, t }) {
  const [search, setSearch] = useState('');
  const [drafts, setDrafts] = useState(customPdtStrings);
  const [jokeDrafts, setJokeDrafts] = useState(customPdtJokes.length ? customPdtJokes : ['']);
  const [saving, setSaving] = useState(false);

  const keys = Object.keys(translations.en).sort();
  const q = search.trim().toLowerCase();
  const filteredKeys = q
    ? keys.filter((k) => translations.en[k].toLowerCase().includes(q) || k.toLowerCase().includes(q))
    : keys;

  const handleSaveStrings = async () => {
    setSaving(true);
    try {
      const cleaned = {};
      Object.entries(drafts).forEach(([k, v]) => { if (v && v.trim()) cleaned[k] = v.trim(); });
      await onSaveStrings(cleaned);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveJokes = async () => {
    setSaving(true);
    try {
      const cleaned = jokeDrafts.map((j) => j.trim()).filter(Boolean);
      await onSaveJokes(cleaned);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
      <div className="max-w-3xl mx-auto">
        <button onClick={onBack} className="font-display text-xs uppercase tracking-wider mb-6 focus:outline-none hover:opacity-70 transition-opacity" style={{ color: COLORS.inkDim }}>
          {t('backToBoard')}
        </button>
        <h1 className="font-display text-3xl font-bold mb-2">Plautdietsch Translations</h1>
        <p className="text-sm mb-6" style={{ color: COLORS.inkDim }}>
          Fix or add Plautdietsch wording for any button, label, or joke in the app. Leave a box blank to keep using the built-in default.
        </p>

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by the English text..."
          className="w-full rounded-lg px-4 py-2.5 text-base mb-6 focus:outline-none focus:ring-2"
          style={{ background: COLORS.surface, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
        />

        <div className="rounded-lg p-5 mb-6" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
          <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
            <h2 className="font-display text-sm font-bold uppercase tracking-wide">Buttons & Labels ({filteredKeys.length})</h2>
            <Btn onClick={handleSaveStrings} disabled={saving}>{saving ? 'Saving…' : 'Save all'}</Btn>
          </div>
          <div className="space-y-4" style={{ maxHeight: '60vh', overflowY: 'auto' }}>
            {filteredKeys.map((k) => (
              <div key={k}>
                <span className="text-xs block mb-1" style={{ color: COLORS.line }}>{translations.en[k]}</span>
                <input
                  value={drafts[k] || ''}
                  onChange={(e) => setDrafts({ ...drafts, [k]: e.target.value })}
                  placeholder={translations.pdt[k] || translations.en[k]}
                  className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2"
                  style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                />
              </div>
            ))}
            {filteredKeys.length === 0 && (
              <p className="text-sm" style={{ color: COLORS.line }}>No matches for that search.</p>
            )}
          </div>
        </div>

        <div className="rounded-lg p-5" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-sm font-bold uppercase tracking-wide">Jokes</h2>
            <Btn onClick={handleSaveJokes} disabled={saving}>{saving ? 'Saving…' : 'Save jokes'}</Btn>
          </div>
          <div className="space-y-3">
            {jokeDrafts.map((j, i) => (
              <div key={i} className="flex gap-2">
                <input
                  value={j}
                  onChange={(e) => {
                    const next = [...jokeDrafts];
                    next[i] = e.target.value;
                    setJokeDrafts(next);
                  }}
                  placeholder="Type a joke in Plautdietsch..."
                  className="flex-1 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2"
                  style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                />
                <button
                  onClick={() => setJokeDrafts(jokeDrafts.filter((_, idx) => idx !== i))}
                  className="px-2 text-sm"
                  style={{ color: '#E07A5F' }}
                >
                  ✕
                </button>
              </div>
            ))}
            <button
              onClick={() => setJokeDrafts([...jokeDrafts, ''])}
              className="text-sm underline"
              style={{ color: COLORS.accent }}
            >
              + Add another joke
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Block number picker: choose one from the list, or type any block number by hand.
function BlockPicker({ value, onChange, blocks, noneLabel, className, style }) {
  const list = blocks || [];
  const [typing, setTyping] = useState(!!value && !list.includes(value));
  if (typing) {
    return (
      <div className="flex gap-2">
        <input type="text" inputMode="text" autoFocus value={value} onChange={(e) => onChange(e.target.value)} placeholder="Type the block number" className={className} style={style} />
        <button type="button" onClick={() => { setTyping(false); onChange(''); }} className="text-xs underline whitespace-nowrap" style={{ color: COLORS.accent }}>Pick from list</button>
      </div>
    );
  }
  return (
    <select value={value} onChange={(e) => { if (e.target.value === '__type__') { setTyping(true); onChange(''); } else onChange(e.target.value); }} className={className} style={style}>
      <option value="">{noneLabel}</option>
      {list.map((b) => <option key={b} value={b}>{b}</option>)}
      <option value="__type__">✏️ Type a different block number…</option>
    </select>
  );
}

function AddMissedDayForm({ askExtra, onSubmit, onSubmitProduction, onSubmitDay, onCancel, mechanics, groupedEmployeeOptions, jobTypeFor, assignedUnitFor, unitTypesMap, unitOptions, blocks, defaultMechanic, t }) {
  const tr = t || ((k) => translations.en[k] || k);
  const initialPerson = defaultMechanic || (mechanics && mechanics[0]) || (groupedEmployeeOptions && groupedEmployeeOptions[0] && groupedEmployeeOptions[0].names[0]) || '';
  const [mechanic, setMechanic] = useState(initialPerson);
  const [date, setDate] = useState(() => localDateStr());
  const [clockInTime, setClockInTime] = useState('');
  const [clockOutTime, setClockOutTime] = useState('');
  const [lunchStartTime, setLunchStartTime] = useState('');
  const [lunchEndTime, setLunchEndTime] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [block, setBlock] = useState('');
  const [spruce, setSpruce] = useState('');
  const [aspen, setAspen] = useState('');
  const [trees, setTrees] = useState('');
  const [loadCount, setLoadCount] = useState('');
  const [topPileCount, setTopPileCount] = useState('');
  // More blocks the same day: [{ id, block, at:'HH:MM', spruce, aspen, trees, loadCount, topPileCount }]
  const [moreBlocks, setMoreBlocks] = useState([]);
  const setMore = (i, patch) => setMoreBlocks((prev) => prev.map((b, k) => (k === i ? { ...b, ...patch } : b)));
  const [error, setError] = useState('');
  // Downtime that happened during the day: [{ from:'HH:MM', to:'HH:MM', reason }]
  const [downtimes, setDowntimes] = useState([]);
  // Extra billable tasks: [{ id, desc, hours }]
  const [extraTasks, setExtraTasks] = useState([]);
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [newTaskHours, setNewTaskHours] = useState('');
  const [noExtra, setNoExtra] = useState(false);
  const setDown = (i, patch) => setDowntimes((prev) => prev.map((d, k) => (k === i ? { ...d, ...patch } : d)));
  // '' = their usual machine (production) / nothing (everyone else).
  const [machineChoice, setMachineChoice] = useState('');
  const [dayType, setDayType] = useState('');
  const [dayNotes, setDayNotes] = useState('');

  const combine = (d, time) => (time ? `${d}T${time}` : null);
  const isProductionMode = !!groupedEmployeeOptions && jobTypeFor && jobTypeFor(mechanic) === 'production';
  const isDayMode = !!onSubmitDay && !!jobTypeFor && jobTypeFor(mechanic) === 'cook';
  const rt = isProductionMode ? resolveMissedDayTimes(date, startTime, endTime, '', '') : resolveMissedDayTimes(date, clockInTime, clockOutTime, lunchStartTime, lunchEndTime);
  const summaryText = (() => {
    if (!date || !rt.start || !rt.end) return '';
    const sIso = new Date(rt.start).toISOString();
    const eIso = new Date(rt.end).toISOString();
    let ms = new Date(rt.end) - new Date(rt.start);
    if (rt.lunchStart && rt.lunchEnd) ms -= new Date(rt.lunchEnd) - new Date(rt.lunchStart);
    return fmtDate(sIso) + ', ' + fmtTime(sIso) + '  →  ' + fmtDate(eIso) + ', ' + fmtTime(eIso) + '  ·  ' + fmtHours(Math.max(0, ms) / 3600000);
  })();
  const startInFuture = !!(rt.start && new Date(rt.start).getTime() > Date.now() + 5 * 60000);
  const usualMachine = isProductionMode ? assignedUnitFor(mechanic) : '';
  const effectiveMachine = machineChoice || usualMachine;
  const activeType = isProductionMode ? (unitTypesMap || {})[slugForUnit(effectiveMachine)] : null;
  const showMachinePicker = !!unitOptions && unitOptions.length > 0;
  const unitSelect = (emptyLabel) => (
    <select value={machineChoice} onChange={(e) => setMachineChoice(e.target.value)} className={fieldClass} style={fieldStyle}>
      <option value="">{emptyLabel}</option>
      {(unitOptions || []).map((g) => (
        <optgroup key={g.label} label={g.label}>
          {g.units.map((u) => <option key={u} value={u}>{u}</option>)}
        </optgroup>
      ))}
    </select>
  );

  const handleSave = () => {
    if (isDayMode) {
      if (!date) { setError('Pick the date.'); return; }
      if (!dayType) { setError('Tap Half day, 3/4 day or Full day.'); return; }
      if (date > localDateStr()) { setError("That day hasn't happened yet."); return; }
      onSubmitDay(mechanic, date, dayType, dayNotes.trim(), setError);
      return;
    }
    if (isProductionMode) {
      if (!date || !startTime) {
        setError('Pick a date and at least a start time.');
        return;
      }
      if (startInFuture) { setError("That start time hasn't happened yet. Check the date."); return; }
      for (let i = 0; i < downtimes.length; i++) {
        const d = downtimes[i];
        if (!d.from || !d.to) { setError('Downtime ' + (i + 1) + ': put in when it started and when it ended.'); return; }
        if (!d.reason.trim()) { setError('Downtime ' + (i + 1) + ': say what was wrong (the details).'); return; }
        const fixErr = validateDowntimeFix(d, i);
        if (fixErr) { setError(fixErr); return; }
      }
      for (let i = 0; i < moreBlocks.length; i++) {
        if (!moreBlocks[i].block) { setError('Block ' + (i + 2) + ': pick the block.'); return; }
        if (!moreBlocks[i].at) { setError('Block ' + (i + 2) + ': put in the time they moved to it.'); return; }
      }
      const segTimes = moreBlocks.length ? orderedStretchTimes(date, [startTime, ...moreBlocks.map((b) => b.at)]).slice(1) : [];
      const segments = moreBlocks.map((b, i) => ({
        block: b.block,
        startIso: new Date(segTimes[i]).toISOString(),
        numbers: { spruce: b.spruce, aspen: b.aspen, trees: b.trees, loadCount: b.loadCount, topPileCount: b.topPileCount },
      }));
      // A half-typed extra task still counts if both boxes are filled.
      const taskList = [...extraTasks];
      if (extraComplete(newTaskDesc) && parseFloat(newTaskHours) > 0) taskList.push({ id: uid(), desc: newTaskDesc.trim(), hours: parseFloat(newTaskHours) });
      else if (newTaskDesc.trim() || newTaskHours) { setError('Extra task: put in both the description and the hours, then tap Add (or clear them).'); return; }
      if (askExtra && EXTRA_ASK_TYPES.includes(activeType) && taskList.length === 0 && !noExtra) { setError('Extra billable hours: add them, or tick "No extra billable hours".'); return; }
      onSubmitProduction(
        mechanic,
        date,
        rt.start,
        rt.end,
        effectiveMachine,
        block,
        { spruce, aspen, trees, loadCount, topPileCount },
        setError,
        downtimes.map((d) => { const dDay = rt.crosses && d.from < startTime ? nextDateStr(date) : date; return { from: combine(dDay, d.from), to: combine(dDay, d.to), reason: d.reason.trim(), ...fixFieldsOf(d) }; }),
        taskList,
        segments
      );
      return;
    }
    if (!date || !clockInTime) {
      setError('Pick a date and at least a clock-in time.');
      return;
    }
    if (startInFuture) { setError("That clock-in time hasn't happened yet. Check the date."); return; }
    // If they were on a machine that day, record it as a job on the timecard
    // with the paid hours (clock span minus break) so it shows like any other.
    let jobs = [];
    if (machineChoice && clockOutTime) {
      let ms = new Date(rt.end) - new Date(rt.start);
      if (rt.lunchStart && rt.lunchEnd) {
        let br = new Date(rt.lunchEnd) - new Date(rt.lunchStart);
        if (br < 0) br += 24 * 3600 * 1000;
        ms -= br;
      }
      const hours = Math.round((ms / 3600000) * 100) / 100;
      if (hours > 0) jobs = [{ id: uid(), unit: machineChoice, hours }];
    }
    onSubmit(
      mechanic,
      date,
      rt.start,
      rt.end,
      rt.lunchStart,
      rt.lunchEnd,
      setError,
      jobs
    );
  };

  const fieldStyle = { background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` };
  const fieldClass = 'w-full rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2';

  if (isDayMode) {
    return (
      <div className="rounded-lg p-5 mb-6" style={{ background: COLORS.surface, border: `2px dashed ${COLORS.accent}` }}>
        <h3 className="font-display text-sm font-bold uppercase tracking-wide mb-3">+ Add a missed day</h3>
        <label className="block mb-3">
          <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Employee</span>
          <select value={mechanic} onChange={(e) => { setMechanic(e.target.value); setMachineChoice(''); }} className={fieldClass} style={fieldStyle}>
            {groupedEmployeeOptions.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.names.map((m) => <option key={m} value={m}>{m}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="block mb-3">
          <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Date</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={fieldClass} style={fieldStyle} />
        </label>
        <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Day rate</span>
        <div className="grid grid-cols-3 gap-2 mb-3">
          {COOK_DAY_TYPES.map((d) => (
            <button key={d.key} type="button" onClick={() => setDayType(d.key)} className="rounded-lg py-3 text-sm font-semibold" style={{ background: dayType === d.key ? COLORS.accent : COLORS.surfaceRaised, color: dayType === d.key ? '#1B1F19' : COLORS.ink, border: `1px solid ${COLORS.line}` }}>{d.label}</button>
          ))}
        </div>
        <label className="block mb-3">
          <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>What did they do? (optional)</span>
          <textarea rows={2} value={dayNotes} onChange={(e) => setDayNotes(e.target.value)} className={fieldClass} style={fieldStyle} />
        </label>
        {error && <p className="text-sm mb-3" style={{ color: "#E07A5F" }}>{error}</p>}
        <div className="flex gap-2">
          <Btn onClick={handleSave}>Save day</Btn>
          <Btn variant="ghost" onClick={onCancel}>Cancel</Btn>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg p-5 mb-6" style={{ background: COLORS.surface, border: `2px dashed ${COLORS.accent}` }}>
      <h3 className="font-display text-sm font-bold uppercase tracking-wide mb-3">+ Add a missed day</h3>
      {groupedEmployeeOptions ? (
        <label className="block mb-3">
          <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Employee</span>
          <select value={mechanic} onChange={(e) => { setMechanic(e.target.value); setMachineChoice(''); }} className={fieldClass} style={fieldStyle}>
            {groupedEmployeeOptions.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.names.map((m) => <option key={m} value={m}>{m}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
      ) : mechanics && (
        <label className="block mb-3">
          <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Mechanic</span>
          <select value={mechanic} onChange={(e) => setMechanic(e.target.value)} className={fieldClass} style={fieldStyle}>
            {mechanics.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </label>
      )}
      <div className="grid grid-cols-2 gap-3 mb-3">
        <label className="block col-span-2">
          <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Date</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={fieldClass} style={fieldStyle} />
        </label>
        {showMachinePicker && (
          <label className="block col-span-2">
            <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>
              {isProductionMode ? 'Machine they operated' : 'What were they operating? (optional)'}
            </span>
            {unitSelect(isProductionMode ? `Their usual machine${usualMachine ? ' — ' + usualMachine : ''}` : '— Nothing / shop work —')}
          </label>
        )}
        {isProductionMode ? (
          <React.Fragment>
            <label className="block">
              <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Start</span>
              <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className={fieldClass} style={fieldStyle} />
            </label>
            <label className="block">
              <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>End</span>
              <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className={fieldClass} style={fieldStyle} />
            </label>
            {activeType !== 'fuel' && activeType !== 'winch' && (
              <label className="block col-span-2">
                <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Block number</span>
                <BlockPicker value={block} onChange={setBlock} blocks={blocks} noneLabel="— None —" className={fieldClass} style={fieldStyle} />
              </label>
            )}
            {activeType === 'buncher' && (
              <label className="block col-span-2">
                <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Tree count</span>
                <input type="number" inputMode="numeric" value={trees} onChange={(e) => setTrees(e.target.value)} className={fieldClass} style={fieldStyle} />
              </label>
            )}
            {(activeType === 'skidder' || activeType === 'processor') && (
              <React.Fragment>
                <label className="block">
                  <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Spruce</span>
                  <input type="number" inputMode="numeric" value={spruce} onChange={(e) => setSpruce(e.target.value)} className={fieldClass} style={fieldStyle} />
                </label>
                <label className="block">
                  <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Aspen</span>
                  <input type="number" inputMode="numeric" value={aspen} onChange={(e) => setAspen(e.target.value)} className={fieldClass} style={fieldStyle} />
                </label>
              </React.Fragment>
            )}
            {activeType === 'loader' && (
              <React.Fragment>
                <label className="block">
                  <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Loads</span>
                  <input type="number" inputMode="numeric" value={loadCount} onChange={(e) => setLoadCount(e.target.value)} className={fieldClass} style={fieldStyle} />
                </label>
                <label className="block">
                  <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Top piles</span>
                  <input type="number" inputMode="numeric" value={topPileCount} onChange={(e) => setTopPileCount(e.target.value)} className={fieldClass} style={fieldStyle} />
                </label>
              </React.Fragment>
            )}
            {activeType !== 'fuel' && activeType !== 'winch' && (
              <div className="col-span-2">
                {moreBlocks.map((mb, i) => (
                  <div key={mb.id} className="rounded-lg p-3 mb-3" style={{ background: COLORS.surface, border: `1px solid ${COLORS.accent}` }}>
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs font-display uppercase tracking-wide" style={{ color: COLORS.accent }}>Block {i + 2}</p>
                      <button type="button" onClick={() => setMoreBlocks((prev) => prev.filter((x) => x.id !== mb.id))} style={{ color: '#E07A5F' }}>✕ Remove</button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block">
                        <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Block</span>
                        <BlockPicker value={mb.block} onChange={(v) => setMore(i, { block: v })} blocks={blocks} noneLabel="— Pick —" className={fieldClass} style={fieldStyle} />
                      </label>
                      <label className="block">
                        <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Moved here at</span>
                        <input type="time" value={mb.at} onChange={(e) => setMore(i, { at: e.target.value })} className={fieldClass} style={fieldStyle} />
                      </label>
                      {activeType === 'buncher' && (
                        <label className="block col-span-2">
                          <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Tree count (this block)</span>
                          <input type="number" inputMode="numeric" value={mb.trees} onChange={(e) => setMore(i, { trees: e.target.value })} className={fieldClass} style={fieldStyle} />
                        </label>
                      )}
                      {(activeType === 'skidder' || activeType === 'processor') && (
                        <React.Fragment>
                          <label className="block">
                            <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Spruce</span>
                            <input type="number" inputMode="numeric" value={mb.spruce} onChange={(e) => setMore(i, { spruce: e.target.value })} className={fieldClass} style={fieldStyle} />
                          </label>
                          <label className="block">
                            <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Aspen</span>
                            <input type="number" inputMode="numeric" value={mb.aspen} onChange={(e) => setMore(i, { aspen: e.target.value })} className={fieldClass} style={fieldStyle} />
                          </label>
                        </React.Fragment>
                      )}
                      {activeType === 'loader' && (
                        <React.Fragment>
                          <label className="block">
                            <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Loads</span>
                            <input type="number" inputMode="numeric" value={mb.loadCount} onChange={(e) => setMore(i, { loadCount: e.target.value })} className={fieldClass} style={fieldStyle} />
                          </label>
                          <label className="block">
                            <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Top piles</span>
                            <input type="number" inputMode="numeric" value={mb.topPileCount} onChange={(e) => setMore(i, { topPileCount: e.target.value })} className={fieldClass} style={fieldStyle} />
                          </label>
                        </React.Fragment>
                      )}
                    </div>
                  </div>
                ))}
                <button type="button" onClick={() => setMoreBlocks((prev) => [...prev, { id: uid(), block: '', at: '', spruce: '', aspen: '', trees: '', loadCount: '', topPileCount: '' }])} className="w-full text-center text-sm font-display uppercase tracking-wide py-2 rounded-lg" style={{ color: COLORS.accent, background: COLORS.surface, border: `2px dashed ${COLORS.accent}` }}>+ Add another block</button>
                <p className="text-xs mt-1" style={{ color: COLORS.inkDim }}>Worked more than one block? The numbers above are for the first block. Each extra block gets its own time and numbers.</p>
              </div>
            )}
            <div className="col-span-2 rounded-lg p-3" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>
              <p className="text-xs font-display uppercase tracking-wide mb-1" style={{ color: '#C1521A' }}>⚠ Downtime &amp; deficiencies</p>
              <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>
                Was the machine down or broken at any point? Put it here — not in your regular hours. Each one is also sent to the mechanics as a repair job for {effectiveMachine || 'the machine'}.
              </p>
              {downtimes.map((d, i) => (
                <div key={i} className="rounded-lg p-3 mb-3" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
                  <div className="grid grid-cols-2 gap-2 mb-2">
                    <label className="block">
                      <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Went down at</span>
                      <input type="time" value={d.from} onChange={(e) => setDown(i, { from: e.target.value })} className={fieldClass} style={fieldStyle} />
                    </label>
                    <label className="block">
                      <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Back running at</span>
                      <input type="time" value={d.to} onChange={(e) => setDown(i, { to: e.target.value })} className={fieldClass} style={fieldStyle} />
                    </label>
                  </div>
                  <textarea
                    value={d.reason}
                    onChange={(e) => setDown(i, { reason: e.target.value })}
                    placeholder="What was wrong? (hose blew, wouldn't start, waiting on parts...)"
                    rows={2}
                    className="w-full rounded-lg px-3 py-2 text-sm mb-2 focus:outline-none focus:ring-2"
                    style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                  />
                  <DowntimeFixFields d={d} onChange={(patch) => setDown(i, patch)} />
                  <button type="button" onClick={() => setDowntimes((prev) => prev.filter((_, k) => k !== i))} className="text-xs underline" style={{ color: '#E07A5F' }}>Remove this downtime</button>
                </div>
              ))}
              <button type="button" onClick={() => setDowntimes((prev) => [...prev, { from: '', to: '', reason: '', fixed: undefined, whatFixed: '', fixedBy: [] }])} className="text-sm underline" style={{ color: COLORS.accent }}>
                + {downtimes.length ? 'Add another downtime' : 'Add downtime'}
              </button>
              <DowntimeTotalLine list={downtimes} />
            </div>
            <div className="col-span-2 rounded-lg p-3" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>
              <p className="text-xs font-display uppercase tracking-wide mb-1" style={{ color: COLORS.inkDim }}>Extra tasks (billable)</p>
              <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Extra billing hours (crossings, other jobs). Downtime doesn't go here — use the downtime box above.</p>
              {extraTasks.map((x) => (
                <div key={x.id} className="rounded-lg p-2 mb-2 flex items-center justify-between" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
                  <span className="text-sm">{x.desc}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm" style={{ color: COLORS.inkDim }}>{x.hours}h</span>
                    <button type="button" onClick={() => setExtraTasks((prev) => prev.filter((y) => y.id !== x.id))} style={{ color: '#E07A5F' }}>✕</button>
                  </div>
                </div>
              ))}
              <ExtraWhat value={newTaskDesc} onChange={setNewTaskDesc} style={fieldStyle} />
              <div className="flex gap-2">
                <input type="number" inputMode="decimal" value={newTaskHours} onChange={(e) => setNewTaskHours(e.target.value)} placeholder="Hours" className={fieldClass + ' flex-1'} style={fieldStyle} />
                <button type="button" disabled={!extraComplete(newTaskDesc) || !(parseFloat(newTaskHours) > 0)} onClick={() => { setNoExtra(false); setExtraTasks((prev) => [...prev, { id: uid(), desc: newTaskDesc.trim(), hours: parseFloat(newTaskHours) }]); setNewTaskDesc(''); setNewTaskHours(''); }} className="px-4 rounded-lg text-sm font-medium" style={{ background: COLORS.accent, color: '#fff', opacity: (!newTaskDesc.trim() || !(parseFloat(newTaskHours) > 0)) ? 0.4 : 1 }}>Add</button>
              </div>
              {askExtra && EXTRA_ASK_TYPES.includes(activeType) && extraTasks.length === 0 && (
                <label className="flex items-center gap-2 text-sm mt-3">
                  <input type="checkbox" checked={noExtra} onChange={(e) => setNoExtra(e.target.checked)} />
                  No extra billable hours
                </label>
              )}
            </div>
          </React.Fragment>
        ) : (
          <React.Fragment>
            <label className="block">
              <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>{tr('clockIn')}</span>
              <input type="time" value={clockInTime} onChange={(e) => setClockInTime(e.target.value)} className={fieldClass} style={fieldStyle} />
            </label>
            <label className="block">
              <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>{tr('clockOut')}</span>
              <input type="time" value={clockOutTime} onChange={(e) => setClockOutTime(e.target.value)} className={fieldClass} style={fieldStyle} />
            </label>
            <label className="block">
              <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Break start (optional)</span>
              <input type="time" value={lunchStartTime} onChange={(e) => setLunchStartTime(e.target.value)} className={fieldClass} style={fieldStyle} />
            </label>
            <label className="block">
              <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Break end (optional)</span>
              <input type="time" value={lunchEndTime} onChange={(e) => setLunchEndTime(e.target.value)} className={fieldClass} style={fieldStyle} />
            </label>
          </React.Fragment>
        )}
      </div>
      {summaryText && <p className="text-xs font-mono mb-3" style={{ color: COLORS.inkDim }}>{summaryText}{rt.crosses ? '  (night shift: clock-out is the next day)' : ''}</p>}
      {startInFuture && <p className="text-xs mb-3" style={{ color: '#E07A5F' }}>That start hasn't happened yet. Check the date.</p>}
      {error && <p className="text-xs mb-3" style={{ color: '#E07A5F' }}>{error}</p>}
      <div className="flex gap-2">
        <Btn onClick={handleSave}>Save day</Btn>
        <Btn variant="ghost" onClick={onCancel}>{tr('cancel')}</Btn>
      </div>
    </div>
  );
}

function PushMessageEditor({ pushMessages, onSave }) {
  const defaults = {
    startTitle: 'Shift starting soon',
    startBody: "Your shift starts at {time} — see you soon!",
    endTitle: 'Shift ending soon',
    endBody: "Your shift ends at {time} — don't forget to clock out.",
  };
  const [drafts, setDrafts] = useState({ ...defaults, ...pushMessages });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const field = (key, label) => (
    <label className="block mb-3">
      <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>{label}</span>
      <input
        value={drafts[key]}
        onChange={(e) => setDrafts({ ...drafts, [key]: e.target.value })}
        className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2"
        style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
      />
    </label>
  );

  return (
    <div className="rounded-lg p-5 mt-6" style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}` }}>
      <p className="text-sm font-semibold mb-1" style={{ color: COLORS.ink }}>🔔 Shift reminder wording</p>
      <p className="text-xs mb-4" style={{ color: COLORS.inkDim }}>
        What everyone's push notifications actually say. Use <code>{'{time}'}</code> anywhere you want their shift time inserted.
      </p>
      <p className="text-xs font-display uppercase tracking-wide mb-2" style={{ color: COLORS.accent }}>On clock-in</p>
      {field('startTitle', 'Title')}
      {field('startBody', 'Message')}
      <p className="text-xs font-display uppercase tracking-wide mb-2 mt-4" style={{ color: COLORS.accent }}>On clock-out</p>
      {field('endTitle', 'Title')}
      {field('endBody', 'Message')}
      <Btn
        onClick={async () => {
          setSaving(true);
          try {
            await onSave(drafts);
            setSaved(true);
            setTimeout(() => setSaved(false), 2000);
          } finally {
            setSaving(false);
          }
        }}
        disabled={saving}
      >
        {saving ? 'Saving…' : saved ? 'Saved ✓' : 'Save wording'}
      </Btn>
    </div>
  );
}

function MechanicScheduleEditor({ mechanic, schedule, onSave, onResetDefault, onCancel }) {
  const [start, setStart] = useState((schedule || { start: '07:50' }).start);
  const [end, setEnd] = useState((schedule || { end: '17:50' }).end);
  return (
    <div className="mt-3 rounded-lg p-3" style={{ background: COLORS.surfaceRaised }}>
      <div className="grid grid-cols-2 gap-3 mb-3">
        <label className="block">
          <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Shift start</span>
          <input type="time" value={start} onChange={(e) => setStart(e.target.value)} className="w-full rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2" style={{ background: COLORS.surface, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
        </label>
        <label className="block">
          <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Shift end</span>
          <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} className="w-full rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2" style={{ background: COLORS.surface, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
        </label>
      </div>
      <div className="flex gap-2 flex-wrap">
        <Btn onClick={() => onSave(start, end)}>Save</Btn>
        {schedule && <Btn variant="ghost" onClick={onResetDefault}>Reset to default</Btn>}
        <Btn variant="ghost" onClick={onCancel}>Cancel</Btn>
      </div>
    </div>
  );
}

function EmailListEditor({ label, helper, value, onSave, single }) {
  const [draft, setDraft] = useState(value);
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    const list = draft
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    onSave(single ? list.slice(0, 1) : list);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="mb-5 pb-5" style={{ borderBottom: `1px solid ${COLORS.line}` }}>
      <span className="text-sm font-semibold block mb-1" style={{ color: COLORS.ink }}>{label}</span>
      <span className="text-xs block mb-2" style={{ color: COLORS.inkDim }}>{helper}</span>
      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={single ? 'bookkeeper@yourcompany.com' : 'payroll@yourcompany.com, joe@yourcompany.com'}
          type="text"
          className="flex-1 rounded-lg px-4 py-2.5 text-base focus:outline-none focus:ring-2"
          style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
        />
        <Btn onClick={handleSave}>{saved ? 'Saved ✓' : 'Save'}</Btn>
      </div>
    </div>
  );
}

function AdHocChecklistForm({ onSubmit, onCancel }) {
  const [name, setName] = useState('');
  const [itemsText, setItemsText] = useState('');
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const canSubmit = name.trim() && itemsText.trim();

  return (
    <div className="mt-4 pt-4" style={{ borderTop: `1px solid ${COLORS.line}` }}>
      <TextField label="What's this checklist for?" value={name} onChange={setName} placeholder="e.g. Off-season transmission rebuild" />
      <label className="block mb-4">
        <span className="font-display text-sm font-semibold block mb-2" style={{ color: COLORS.ink }}>Steps to complete</span>
        <span className="text-xs block mb-2" style={{ color: COLORS.inkDim }}>Type one step per line</span>
        <textarea
          value={itemsText}
          onChange={(e) => setItemsText(e.target.value)}
          rows={6}
          placeholder={'Drain transmission fluid\nRemove pan and inspect\nReplace filter\nRefill and torque test'}
          className="w-full rounded-lg px-4 py-3 text-base font-body focus:outline-none focus:ring-2 resize-none"
          style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
        />
      </label>
      <label className="flex items-center gap-2 mb-4 cursor-pointer">
        <input
          type="checkbox"
          checked={saveAsTemplate}
          onChange={(e) => setSaveAsTemplate(e.target.checked)}
          className="w-4 h-4"
          style={{ accentColor: COLORS.accent }}
        />
        <span className="text-sm" style={{ color: COLORS.inkDim }}>Also save this to the checklist library for future jobs</span>
      </label>
      <div className="flex gap-2">
        <Btn disabled={!canSubmit} onClick={() => onSubmit(name, itemsText, saveAsTemplate)}>Add to this job</Btn>
        <Btn variant="ghost" onClick={onCancel}>Cancel</Btn>
      </div>
    </div>
  );
}

function NewOrderForm({ mechanics, units, onSubmit, onCancel, lockUnit, t, initialDescription, initialUnit, scanBanner, samsaraHoursFor }) {
  const tr = t || ((k) => translations.en[k] || k);
  const [description, setDescription] = useState(initialDescription || '');
  const [hours, setHours] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [unit, setUnit] = useState(lockUnit || initialUnit || '');
  const [addingNewUnit, setAddingNewUnit] = useState(false);
  const [newUnitName, setNewUnitName] = useState('');

  const handleUnitChange = (val) => {
    if (val === '__new__') {
      setAddingNewUnit(true);
      setUnit('');
    } else {
      setAddingNewUnit(false);
      setUnit(val);
    }
  };

  const finalUnit = addingNewUnit ? newUnitName.trim() : unit;
  const canSubmit = description.trim() && finalUnit;

  // Machine hours fill in by themselves from Samsara as soon as a machine is
  // picked. Typing in the box takes over (so a hand-read meter always wins),
  // and clearing it hands control back to Samsara.
  const [hoursTouched, setHoursTouched] = useState(false);
  const samsaraHours = samsaraHoursFor && finalUnit ? samsaraHoursFor(finalUnit) : '';
  useEffect(() => {
    if (!hoursTouched) setHours(samsaraHours === '' ? '' : String(samsaraHours));
  }, [samsaraHours, hoursTouched]);
  const onHoursChange = (v) => {
    setHours(v);
    setHoursTouched(v !== '');
  };

  return (
    <div className="rounded-lg p-6 mb-6" style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}` }}>
      <h3 className="font-display text-lg font-bold mb-4">{tr('createWorkOrder')}</h3>
      {scanBanner && (
        <div className="rounded-lg p-3 mb-4 text-sm" style={{ background: 'rgba(127,163,126,0.15)', border: `1px solid ${COLORS.accent}`, color: COLORS.inkDim }}>
          📷 Filled in from a scanned photo — double-check everything below before saving.
        </div>
      )}

      {!lockUnit && (
        <label className="block mb-4">
          <span className="font-display text-sm font-semibold block mb-2" style={{ color: COLORS.ink }}>{tr('whichMachine')}</span>
          {!addingNewUnit ? (
            <select
              value={unit}
              onChange={(e) => handleUnitChange(e.target.value)}
              className="w-full rounded-lg px-4 py-2.5 text-base focus:outline-none focus:ring-2"
              style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
            >
              <option value="">{tr('selectMachine')}</option>
              {units.map((u) => <option key={u} value={u}>{u}</option>)}
              <option value="__new__">{tr('addNewMachine')}</option>
            </select>
          ) : (
            <div className="flex gap-2">
              <input
                value={newUnitName}
                onChange={(e) => setNewUnitName(e.target.value)}
                placeholder={tr('newMachineUnitNumber')}
                autoFocus
                className="flex-1 rounded-lg px-4 py-2.5 text-base focus:outline-none focus:ring-2 font-mono"
                style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
              />
              <button
                onClick={() => { setAddingNewUnit(false); setNewUnitName(''); }}
                className="px-3 rounded-lg text-sm"
                style={{ color: COLORS.inkDim, border: `1px solid ${COLORS.line}` }}
              >
                {tr('cancel')}
              </button>
            </div>
          )}
        </label>
      )}

      <TextField label={tr('whatNeedsFixed')} value={description} onChange={setDescription} placeholder={tr('whatNeedsFixedPlaceholder')} helper={tr('whatNeedsFixedHelper')} />
      <div className="grid grid-cols-2 gap-4 mb-4">
        <TextField label={tr('machineHours')} value={hours} onChange={onHoursChange} placeholder={tr('hourMeterReading')} type="number" mono />
        <TextField label={tr('whenNeedDone')} value={dueDate} onChange={setDueDate} type="date" mono />
      </div>
      {!hoursTouched && samsaraHours !== '' && (
        <p className="text-xs -mt-2 mb-4" style={{ color: COLORS.inkDim }}>Machine hours filled in from Samsara — change them if the meter reads differently.</p>
      )}
      <div className="flex gap-2 mt-6">
        <Btn onClick={() => canSubmit && onSubmit({ unit: finalUnit, description, hours, dueDate })} disabled={!canSubmit}>{tr('createJob')}</Btn>
        <Btn variant="ghost" onClick={onCancel}>{tr('nevermind')}</Btn>
      </div>
    </div>
  );
}

function NoteCard({ note, isEditing, canEdit, onEdit, onCancel, onSave, onDelete, onSavePdt, lang }) {
  const [text, setText] = useState(note.text);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pdtEditing, setPdtEditing] = useState(false);
  const [pdtDraft, setPdtDraft] = useState(note.pdtText || '');

  if (isEditing) {
    return (
      <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `2px solid ${COLORS.accent}` }}>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          autoFocus
          className="w-full rounded-lg px-4 py-3 text-base focus:outline-none focus:ring-2 resize-none mb-3"
          style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
        />
        <div className="flex gap-2">
          <Btn onClick={() => text.trim() && onSave(text)} disabled={!text.trim()}>Save</Btn>
          <Btn variant="ghost" onClick={onCancel}>Cancel</Btn>
        </div>
      </div>
    );
  }

  return (
    <div
      className="rounded-lg p-4"
      style={{
        background: COLORS.surface,
        border: `1px solid ${COLORS.line}`,
      }}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="font-display font-semibold text-sm" style={{ color: COLORS.accent }}>
          💬 {note.author}
        </span>
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs" style={{ color: COLORS.line }}>
            {new Date(note.ts).toLocaleString(undefined, { timeZone: APP_TZ })}{note.edited ? ' (edited)' : ''}
          </span>
          {canEdit && !confirmDelete && (
            <button onClick={onEdit} className="text-xs underline" style={{ color: COLORS.inkDim }}>Edit</button>
          )}
          {canEdit && !confirmDelete && (
            <button onClick={() => setPdtEditing((s) => !s)} className="text-xs" style={{ color: COLORS.inkDim }}>🌐</button>
          )}
          {canEdit && !confirmDelete && (
            <button onClick={() => setConfirmDelete(true)} className="text-xs underline" style={{ color: '#E07A5F' }}>Delete</button>
          )}
          {confirmDelete && (
            <React.Fragment>
              <button onClick={onDelete} className="text-xs font-semibold underline" style={{ color: '#E07A5F' }}>Confirm</button>
              <button onClick={() => setConfirmDelete(false)} className="text-xs underline" style={{ color: COLORS.inkDim }}>Cancel</button>
            </React.Fragment>
          )}
        </div>
      </div>
      <p className="text-base">{lang === 'pdt' && note.pdtText ? note.pdtText : lang === 'es' && note.originalLang === 'es' ? note.originalText : note.text}</p>
      {note.originalLang === 'es' && lang !== 'es' && lang !== 'pdt' && (
        <p className="text-xs mt-1" style={{ color: COLORS.line }}>Translated from Spanish</p>
      )}
      {pdtEditing && (
        <div className="mt-3 pt-3" style={{ borderTop: `1px solid ${COLORS.line}` }}>
          <textarea
            value={pdtDraft}
            onChange={(e) => setPdtDraft(e.target.value)}
            placeholder="Plautdietsch..."
            rows={2}
            className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 resize-none mb-2"
            style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
          />
          <div className="flex gap-2">
            <Btn onClick={() => { onSavePdt(pdtDraft); setPdtEditing(false); }}>Save Plautdietsch</Btn>
            <Btn variant="ghost" onClick={() => setPdtEditing(false)}>Cancel</Btn>
          </div>
        </div>
      )}
    </div>
  );
}

function NoteForm({ onSubmit, t }) {
  const tr = t || ((k) => translations.en[k] || k);
  const [text, setText] = useState('');
  return (
    <div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={tr('statusPlaceholder')}
        rows={2}
        className="w-full rounded-lg px-4 py-3 text-base focus:outline-none focus:ring-2 resize-none mb-2"
        style={{
          background: COLORS.surface,
          color: COLORS.ink,
          border: `1px solid ${COLORS.line}`,
        }}
      />
      <div className="flex items-center justify-end gap-2">
        <Btn
          onClick={() => { onSubmit(text, 'note'); setText(''); }}
          disabled={!text.trim()}
        >
          {tr('post')}
        </Btn>
      </div>
    </div>
  );
}

function ChecklistItemVoiceNote({ url, onRecorded, onRemove, t }) {
  const tr = t || ((k) => translations.en[k] || k);
  const [recording, setRecording] = useState(false);
  const [uploading, setUploading] = useState(false);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((tk) => tk.stop());
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        setUploading(true);
        try {
          await onRecorded(blob);
        } catch (err) {
          console.error('voice note upload failed', err);
          alert("Couldn't save that voice note — check your signal and try again.");
        }
        setUploading(false);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch (err) {
      console.error('mic access failed', err);
      alert("Couldn't access the microphone — check that this device allows it for the app.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
      setRecording(false);
    }
  };

  return (
    <div className="flex items-center flex-wrap gap-2 mt-1" style={{ marginLeft: '2rem' }}>
      {url && !recording && (
        <audio controls src={url} className="h-8" style={{ maxWidth: '200px' }} />
      )}
      <button
        type="button"
        onClick={recording ? stopRecording : startRecording}
        disabled={uploading}
        className="text-xs px-2 py-1 rounded font-display uppercase tracking-wide"
        style={{
          background: recording ? '#D6604A' : COLORS.surfaceRaised,
          color: recording ? '#fff' : COLORS.accent,
          border: `1px solid ${COLORS.line}`,
        }}
      >
        {uploading ? tr('uploadingDots') : recording ? '⏹ ' + tr('stopRecording') : url ? '🎤 ' + tr('reRecordVoiceNote') : '🎤 ' + tr('recordVoiceNote')}
      </button>
      {url && !recording && (
        <button type="button" onClick={onRemove} className="text-xs px-2" style={{ color: '#D6604A' }}>
          ✕
        </button>
      )}
    </div>
  );
}

function PhotosSection({ order, onAdd, onRemove, t }) {
  const tr = t || ((k) => translations.en[k] || k);
  const [uploading, setUploading] = useState(false);
  const [viewerPhoto, setViewerPhoto] = useState(null);
  const media = order.media || [];

  const handleFiles = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    try {
      const compressed = await Promise.all(files.map((f) => compressImage(f)));
      await onAdd(compressed);
    } catch (err) {
      console.error('photo upload failed', err);
    }
    setUploading(false);
    e.target.value = '';
  };

  return (
    <div className="mt-8 no-print">
      <h3 className="font-display text-lg font-bold mb-4">{tr('photos')}</h3>

      {media.length > 0 && (
        <div className="grid grid-cols-3 gap-2 mb-4">
          {media.map((m) => (
            <div key={m.id} className="relative aspect-square rounded-lg overflow-hidden" style={{ border: `1px solid ${COLORS.line}` }}>
              <img
                src={m.dataUrl}
                onClick={() => setViewerPhoto(m)}
                className="w-full h-full object-cover cursor-pointer"
                alt="Problem photo"
              />
              <button
                onClick={() => onRemove(m.id)}
                className="absolute top-1 right-1 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold"
                style={{ background: 'rgba(0,0,0,0.6)', color: '#fff' }}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      <label
        className="block text-center rounded-lg py-4 cursor-pointer font-display font-semibold uppercase tracking-wide text-sm"
        style={{ background: COLORS.surface, border: `2px dashed ${COLORS.line}`, color: COLORS.accent }}
      >
        {uploading ? tr('uploadingDots') : tr('addPhotosProblem')}
        <input
          type="file"
          accept="image/*"
         
          multiple
          onChange={handleFiles}
          className="hidden"
          disabled={uploading}
        />
      </label>

      {viewerPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.9)' }}
          onClick={() => setViewerPhoto(null)}
        >
          <img src={viewerPhoto.dataUrl} className="max-w-full max-h-full rounded-lg" alt="Problem photo full size" />
        </div>
      )}
    </div>
  );
}


// Catches errors thrown while rendering and shows exactly which component
// broke and why — this is real diagnostic detail, unlike the browser's
// often-blank "Script error." for the same failure.
// A persistent bar pinned to the very top of the screen while personal
// tracking is on — same idea as the "navigating" banner in a normal maps
// app, visible no matter what else is currently on screen, since it's
// rendered as a sibling to App itself rather than as part of any one
// screen's own content.
function TrackingBanner({ show }) {
  if (!show) return null;
  return (
    <div
      style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 9999,
        paddingTop: 'env(safe-area-inset-top)',
        background: '#7FA37E', color: '#1B1F19',
        textAlign: 'center', fontWeight: 700, fontSize: 13,
        padding: '8px 12px',
        paddingLeft: 'calc(12px + env(safe-area-inset-left))',
        paddingRight: 'calc(12px + env(safe-area-inset-right))',
        boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
      }}
    >
      🚶 Tracking your walk — go to Maps to stop and save it
    </div>
  );
}

