// Read-only detail view of one past inspection — plus the Management Review
// sign-off step from the bottom of the paper form, which happens later and
// by someone other than whoever did the walk-through.
// Shared printable table of an inspection's answered items — same idea
// across all three inspection types, just fed a different item list.
// entries: [{ label, value: { status, note } }]
// ---- Sending inspections (single or several) as one PDF via the share sheet ----
function inspectionPdfSection(record, orders) {
  const statusLabel = (s) => s === 'reqAtt' ? 'Req. Att.' : s === 'notOk' ? 'Not OK' : s === 'na' ? 'N/A' : s === 'ok' ? 'OK' : '-';
  const rowsFrom = (labelsInOrder) => labelsInOrder.map(({ label, value }) => ({
    label, status: statusLabel(value && value.status), note: (value && value.note) || '',
    flag: !!(value && (value.status === 'reqAtt' || value.status === 'notOk')),
  }));
  const reviewed = (verb) => record.reviewedBy
    ? `${verb} by ${record.reviewedBy} on ${new Date(record.reviewedAt).toLocaleDateString(undefined, { timeZone: APP_TZ })}${record.followUpDate ? ` (dated ${record.followUpDate})` : ''}`
    : 'Not yet reviewed';
  if (record.type === 'yard') {
    const entries = [];
    YARD_INSPECTION_SECTIONS.forEach((section, sIdx) => {
      effectiveItemOrder((orders && orders.yard && orders.yard[sIdx]) || null, section.items.length).forEach((iIdx) => {
        entries.push({ label: `${section.name} - ${section.items[iIdx]}`, value: record.items && record.items[`${sIdx}-${iIdx}`] });
      });
    });
    return { title: `Yard Inspection - ${record.site || ''}`, subtitle: `${fmtDate(record.date)} - Inspected by ${record.inspectedBy || ''}`, rows: rowsFrom(entries), notes: [], footer: reviewed('Reviewed'), signature: record.signature };
  }
  if (record.type === 'vehicle' || record.type === 'equipment') {
    const list = record.type === 'vehicle' ? VEHICLE_INSPECTION_ITEMS : EQUIPMENT_INSPECTION_ITEMS;
    const entries = effectiveItemOrder(orders && orders[record.type], list.length).map((i) => ({ label: list[i], value: record.items && record.items[i] }));
    const sub = record.type === 'vehicle'
      ? `${fmtDate(record.date)}${record.km ? ` - ${record.km} km` : ''} - Inspected by ${record.inspectedBy || ''}`
      : `${record.machine || ''}${record.hourMeter ? ` - ${record.hourMeter} hrs` : ''} - ${fmtDate(record.date)} - Inspected by ${record.inspectedBy || ''}`;
    return {
      title: `${record.type === 'vehicle' ? 'Vehicle' : 'Equipment'} Inspection - Unit ${record.unit || ''}`, subtitle: sub, rows: rowsFrom(entries),
      notes: record.comments ? ['Comments: ' + record.comments] : [], footer: reviewed('Follow-up'), signature: record.signature,
    };
  }
  if (record.camp) {
    const yn = (v) => v || '-';
    const rowsCamp = [
      { label: 'Fuel type / size', status: '-', note: [record.fuelType, record.size && (record.size + ' L')].filter(Boolean).join(' - ') },
      { label: 'Tank construction standard', status: '-', note: record.standard || '' },
      { label: 'Date of manufacture', status: '-', note: record.manufactured || '' },
      { label: 'Condition', status: yn(record.condition), note: '', flag: record.condition === 'Poor' },
      { label: 'Collision protection', status: yn(record.collision), note: '', flag: record.collision === 'N' },
      { label: 'Fire extinguisher(s)', status: yn(record.extinguisher), note: '', flag: record.extinguisher === 'N' },
      { label: 'Spill kit - white pads (hydrocarbons)', status: '-', note: record.whitePads || '' },
      { label: 'Spill kit - grey pads (antifreeze)', status: '-', note: record.greyPads || '' },
    ];
    return {
      title: `Camp Fuel Tank Ledger - ${String(record.unit || '').replace(/^Camp: /, '')}`, subtitle: `${record.month || ''} - Inspected ${record.dateOfInspection || ''} - Initials ${record.inspectorInitials || ''}`,
      rows: rowsCamp, notes: record.comments ? ['Comments: ' + record.comments] : [], footer: '', signature: null,
    };
  }
  // fuel tank ledger entry
  const rows = [{ label: 'Slip Tank', status: record.slipTank || '-', note: record.slipTank === 'Y' ? [record.slipTankSize, record.constructionStandard, record.dateOfManufacture && ('Mfd ' + record.dateOfManufacture), record.dateOf5YearRetest && ('Retest ' + record.dateOf5YearRetest), record.transportCanadaRetestNum && ('TC# ' + record.transportCanadaRetestNum)].filter(Boolean).join(' | ') : '', flag: false }]
    .concat(FUEL_TANK_YN_FIELDS.map((f) => ({ label: f.label, status: record[f.key] || '-', note: '', flag: record[f.key] === 'N' })));
  return {
    title: `Fuel Tank Ledger - ${record.unit || ''}`, subtitle: `${record.month || ''} - Inspected ${record.dateOfInspection || ''} - Initials ${record.inspectorInitials || ''}`,
    rows, notes: record.comments ? ['Comments: ' + record.comments] : [], footer: '', signature: null,
  };
}
async function buildInspectionsPdf(records, orders) {
  const doc = await PDFLib.PDFDocument.create();
  const font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
  const bold = await doc.embedFont(PDFLib.StandardFonts.HelveticaBold);
  const W = 612, H = 792, M = 46;
  const clean = (s) => String(s == null ? '' : s).replace(/[^\x20-\x7E]/g, ' ');
  const wrap = (text, size, maxW, f) => {
    const out = []; let line = '';
    clean(text).split(/\s+/).forEach((w) => {
      const t = line ? line + ' ' + w : w;
      if (f.widthOfTextAtSize(t, size) > maxW && line) { out.push(line); line = w; } else line = t;
    });
    if (line) out.push(line);
    return out.length ? out : [''];
  };
  for (const record of records) {
    const sec = inspectionPdfSection(record, orders);
    let page = doc.addPage([W, H]); let y = H - M;
    const need = (n) => { if (y - n < M) { page = doc.addPage([W, H]); y = H - M; } };
    page.drawText(clean(sec.title), { x: M, y, size: 16, font: bold }); y -= 18;
    wrap(sec.subtitle, 10, W - M * 2, font).forEach((l) => { page.drawText(l, { x: M, y, size: 10, font, color: PDFLib.rgb(0.35, 0.35, 0.35) }); y -= 13; });
    page.drawText('Harder Contracting Ltd.', { x: M, y, size: 8, font, color: PDFLib.rgb(0.5, 0.5, 0.5) }); y -= 16;
    page.drawText('ITEM', { x: M, y, size: 8, font: bold }); page.drawText('STATUS', { x: M + 300, y, size: 8, font: bold }); page.drawText('NOTES', { x: M + 365, y, size: 8, font: bold });
    y -= 4; page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.8, color: PDFLib.rgb(0.7, 0.7, 0.7) }); y -= 12;
    for (const r of sec.rows) {
      const a = wrap(r.label, 9, 290, font), c = wrap(r.note, 9, W - M - (M + 365), font);
      const n = Math.max(a.length, c.length); need(n * 11 + 4);
      const col = r.flag ? PDFLib.rgb(0.75, 0.2, 0.15) : PDFLib.rgb(0, 0, 0);
      a.forEach((l, i) => page.drawText(l, { x: M, y: y - i * 11, size: 9, font, color: PDFLib.rgb(0, 0, 0) }));
      page.drawText(clean(r.status), { x: M + 300, y, size: 9, font: r.flag ? bold : font, color: col });
      c.forEach((l, i) => page.drawText(l, { x: M + 365, y: y - i * 11, size: 9, font, color: PDFLib.rgb(0, 0, 0) }));
      y -= n * 11 + 4;
    }
    y -= 6;
    for (const t of sec.notes) wrap(t, 10, W - M * 2, font).forEach((l) => { need(14); page.drawText(l, { x: M, y, size: 10, font }); y -= 13; });
    if (sec.footer) { need(16); y -= 4; page.drawText(clean(sec.footer), { x: M, y, size: 9, font, color: PDFLib.rgb(0.35, 0.35, 0.35) }); y -= 14; }
    if (sec.signature && String(sec.signature).startsWith('data:image/png')) {
      try {
        const img = await doc.embedPng(sec.signature); const h = 45, w = Math.min(160, img.width * (h / img.height));
        need(h + 16); page.drawText('Signature:', { x: M, y, size: 8, font, color: PDFLib.rgb(0.4, 0.4, 0.4) }); y -= h + 2;
        page.drawImage(img, { x: M, y, width: w, height: h });
      } catch (e) {}
    }
  }
  return await doc.save();
}
async function sendInspectionsPdf(records, orders) {
  if (!records.length) return;
  const bytes = await buildInspectionsPdf(records, orders);
  const stamp = new Date().toISOString().slice(0, 10);
  const name = records.length === 1
    ? `Inspection ${(records[0].unit || records[0].site || '').toString().replace(/[^A-Za-z0-9]+/g, '-')} ${stamp}.pdf`
    : `Inspections (${records.length}) ${stamp}.pdf`;
  await shareBytes(bytes, name, 'application/pdf', name.replace('.pdf', ''));
}
function SendInspectionButton({ record, orders }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      disabled={busy}
      onClick={async () => { setBusy(true); try { await sendInspectionsPdf([record], orders); } catch (e) { alert('Could not make the PDF: ' + (e.message || e)); } setBusy(false); }}
      className="font-display text-xs uppercase tracking-wider font-semibold px-3 py-1.5 rounded-lg"
      style={{ color: COLORS.bg, background: COLORS.accent }}
    >
      {busy ? '...' : '📤 Send'}
    </button>
  );
}
function InspectionSendPanel({ type, records, orders }) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState({});
  const [busy, setBusy] = useState(false);
  const list = records.filter((r) => r.type === type).slice().sort((a, b) =>
    String(b.date || b.dateOfInspection || b.month || '').localeCompare(String(a.date || a.dateOfInspection || a.month || '')));
  const label = (r) => r.type === 'yard' ? `${r.site || ''} - ${fmtDate(r.date)}`
    : r.type === 'fuelTank' ? `${r.unit || ''} - ${r.month || ''}`
    : `Unit ${r.unit || ''} - ${fmtDate(r.date)}`;
  const ids = Object.keys(picked).filter((k) => picked[k]);
  const chosen = list.filter((r) => picked[r.id]);
  return (
    <div className="mb-3">
      <button onClick={() => setOpen((x) => !x)} className="text-xs font-semibold px-3 py-2 rounded-lg"
        style={{ background: COLORS.surface, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}>
        📤 Send inspections {open ? '▲' : '▼'}
      </button>
      {open && (
        <div className="rounded-lg p-3 mt-2" style={{ border: `1px solid ${COLORS.line}`, background: COLORS.surface }}>
          {list.length === 0 ? <p className="text-xs" style={{ color: COLORS.inkDim }}>Nothing on file yet.</p> : (
            <>
              <div className="flex gap-3 mb-2">
                <button className="text-xs underline" style={{ color: COLORS.accent }} onClick={() => setPicked(Object.fromEntries(list.map((r) => [r.id, true])))}>Select all</button>
                <button className="text-xs underline" style={{ color: COLORS.inkDim }} onClick={() => setPicked({})}>Clear</button>
              </div>
              <div style={{ maxHeight: 280, overflowY: 'auto' }}>
                {list.map((r) => (
                  <label key={r.id} className="flex items-center gap-2 py-1.5 text-sm">
                    <input type="checkbox" checked={!!picked[r.id]} onChange={(e) => setPicked((p) => ({ ...p, [r.id]: e.target.checked }))} />
                    <span className="flex-1">{label(r)}</span>
                    {inspectionRecordNeedsAttention(r) && <span className="text-xs" style={{ color: '#E07A5F' }}>⚠️</span>}
                  </label>
                ))}
              </div>
              <button
                disabled={busy || chosen.length === 0}
                onClick={async () => { setBusy(true); try { await sendInspectionsPdf(chosen, orders); } catch (e) { alert('Could not make the PDF: ' + (e.message || e)); } setBusy(false); }}
                className="mt-3 text-xs font-semibold px-3 py-2 rounded-lg"
                style={{ background: COLORS.accent, color: COLORS.bg, opacity: chosen.length === 0 ? 0.5 : 1 }}
              >
                {busy ? 'Building PDF...' : `📤 Send ${chosen.length || ''} selected`}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
function PrintableInspectionItemRows({ entries }) {
  const statusLabel = (status) => status === 'reqAtt' ? 'Req. Att.' : status === 'notOk' ? 'Not OK' : status === 'na' ? 'N/A' : status === 'ok' ? 'OK' : '—';
  return (
    <table style={{ width: '100%', fontSize: 11, borderCollapse: 'collapse' }}>
      <thead>
        <tr style={{ color: '#555', textAlign: 'left' }}>
          <th style={{ padding: '4px 6px', borderBottom: '1px solid #ccc' }}>Item</th>
          <th style={{ padding: '4px 6px', borderBottom: '1px solid #ccc' }}>Status</th>
          <th style={{ padding: '4px 6px', borderBottom: '1px solid #ccc' }}>Notes</th>
        </tr>
      </thead>
      <tbody>
        {entries.map((e, i) => {
          const status = e.value && e.value.status;
          const flagged = status === 'reqAtt' || status === 'notOk';
          return (
            <tr key={i}>
              <td style={{ padding: '4px 6px', borderBottom: '1px solid #eee' }}>{e.label}</td>
              <td style={{ padding: '4px 6px', borderBottom: '1px solid #eee', fontWeight: flagged ? 700 : 400, color: flagged ? '#C0392B' : '#1B1F19' }}>{statusLabel(status)}</td>
              <td style={{ padding: '4px 6px', borderBottom: '1px solid #eee' }}>{(e.value && e.value.note) || ''}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
function PrintableYardInspection({ record, sectionOrders }) {
  const entries = [];
  YARD_INSPECTION_SECTIONS.forEach((section, sIdx) => {
    effectiveItemOrder((sectionOrders && sectionOrders[sIdx]) || null, section.items.length).forEach((iIdx) => {
      entries.push({ label: `${section.name} — ${section.items[iIdx]}`, value: record.items && record.items[`${sIdx}-${iIdx}`] });
    });
  });
  return (
    <div style={{ background: '#fff', color: '#1B1F19', padding: 16 }}>
      <p style={{ fontWeight: 700, fontSize: 16 }}>Yard Inspection — {record.site}</p>
      <p style={{ fontSize: 12, color: '#555', marginBottom: 12 }}>{fmtDate(record.date)} · Inspected by {record.inspectedBy}</p>
      <PrintableInspectionItemRows entries={entries} />
      <div style={{ marginTop: 16, fontSize: 11, color: '#555' }}>
        {record.reviewedBy ? `Reviewed by ${record.reviewedBy} on ${new Date(record.reviewedAt).toLocaleDateString(undefined, { timeZone: APP_TZ })}` : 'Not yet reviewed'}
      </div>
      {record.signature && (
        <div style={{ marginTop: 12 }}>
          <p style={{ fontSize: 11, color: '#555', marginBottom: 4 }}>Signature:</p>
          <img src={record.signature} alt="Signature" style={{ height: 50, background: '#fff' }} />
        </div>
      )}
    </div>
  );
}
function PrintableVehicleInspection({ record, itemOrder }) {
  const entries = effectiveItemOrder(itemOrder, VEHICLE_INSPECTION_ITEMS.length).map((iIdx) => ({
    label: VEHICLE_INSPECTION_ITEMS[iIdx], value: record.items && record.items[iIdx],
  }));
  return (
    <div style={{ background: '#fff', color: '#1B1F19', padding: 16 }}>
      <p style={{ fontWeight: 700, fontSize: 16 }}>Vehicle Inspection — Unit {record.unit}</p>
      <p style={{ fontSize: 12, color: '#555', marginBottom: 12 }}>{fmtDate(record.date)}{record.km ? ` · ${record.km} km` : ''} · Inspected by {record.inspectedBy}</p>
      <PrintableInspectionItemRows entries={entries} />
      <div style={{ marginTop: 16, fontSize: 11, color: '#555' }}>
        {record.reviewedBy ? `Follow-up by ${record.reviewedBy} on ${new Date(record.reviewedAt).toLocaleDateString(undefined, { timeZone: APP_TZ })}${record.followUpDate ? ` (dated ${record.followUpDate})` : ''}` : 'No follow-up recorded yet'}
      </div>
      {record.signature && (
        <div style={{ marginTop: 12 }}>
          <p style={{ fontSize: 11, color: '#555', marginBottom: 4 }}>Signature:</p>
          <img src={record.signature} alt="Signature" style={{ height: 50, background: '#fff' }} />
        </div>
      )}
    </div>
  );
}
function PrintableEquipmentInspection({ record, itemOrder }) {
  const entries = effectiveItemOrder(itemOrder, EQUIPMENT_INSPECTION_ITEMS.length).map((iIdx) => ({
    label: EQUIPMENT_INSPECTION_ITEMS[iIdx], value: record.items && record.items[iIdx],
  }));
  return (
    <div style={{ background: '#fff', color: '#1B1F19', padding: 16 }}>
      <p style={{ fontWeight: 700, fontSize: 16 }}>Equipment Inspection — Unit {record.unit}</p>
      <p style={{ fontSize: 12, color: '#555', marginBottom: 12 }}>
        {record.machine}{record.hourMeter ? ` · ${record.hourMeter} hrs` : ''} · {fmtDate(record.date)} · Inspected by {record.inspectedBy}
      </p>
      <PrintableInspectionItemRows entries={entries} />
      {record.comments && (
        <div style={{ marginTop: 12 }}>
          <p style={{ fontSize: 11, color: '#555', marginBottom: 2 }}>Comments:</p>
          <p style={{ fontSize: 12 }}>{record.comments}</p>
        </div>
      )}
      <div style={{ marginTop: 16, fontSize: 11, color: '#555' }}>
        {record.reviewedBy ? `Follow-up by ${record.reviewedBy} on ${new Date(record.reviewedAt).toLocaleDateString(undefined, { timeZone: APP_TZ })}${record.followUpDate ? ` (dated ${record.followUpDate})` : ''}` : 'No follow-up recorded yet'}
      </div>
      {record.signature && (
        <div style={{ marginTop: 12 }}>
          <p style={{ fontSize: 11, color: '#555', marginBottom: 4 }}>Signature:</p>
          <img src={record.signature} alt="Signature" style={{ height: 50, background: '#fff' }} />
        </div>
      )}
    </div>
  );
}

function YardInspectionDetail({ record, isAdmin, onReview, onUpdateItem, onDelete, onBack, sectionOrders }) {
  const [reviewerName, setReviewerName] = useState('');
  const [reviewing, setReviewing] = useState(false);
  return (
    <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <div className="flex items-center justify-between mb-3 no-print">
        <button onClick={onBack} className="text-xs uppercase tracking-wide" style={{ color: COLORS.inkDim }}>← Back to list</button>
<div className="flex gap-2"><SendInspectionButton record={record} orders={{ yard: sectionOrders }} />
        <button
          onClick={() => window.print()}
          className="font-display text-xs uppercase tracking-wider font-semibold px-3 py-1.5 rounded-lg"
          style={{ color: COLORS.accent, background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}
        >
          🖨️ Export
        </button></div>
      </div>
      <PrintPortal>
        <PrintableYardInspection record={record} sectionOrders={sectionOrders} />
      </PrintPortal>
      <p className="font-display text-lg font-bold">{record.site}</p>
      <p className="text-sm mb-1" style={{ color: COLORS.inkDim }}>{record.date} · Inspected by {record.inspectedBy}</p>
      <p className="text-xs mb-4" style={{ color: COLORS.inkDim }}>
        {record.reviewedBy ? `Reviewed by ${record.reviewedBy} on ${new Date(record.reviewedAt).toLocaleDateString(undefined, { timeZone: APP_TZ })}` : 'Not yet reviewed'}
      </p>

      {YARD_INSPECTION_SECTIONS.map((section, sIdx) => (
        <div key={section.name} className="mb-4">
          <p className="font-display text-sm font-bold uppercase tracking-wide mb-1" style={{ color: COLORS.accent }}>{section.name}</p>
          {effectiveItemOrder((sectionOrders && sectionOrders[sIdx]) || null, section.items.length).map((iIdx) => {
            const key = `${sIdx}-${iIdx}`;
            return (
              <InspectionItemRow
                key={key}
                label={section.items[iIdx]}
                value={record.items && record.items[key]}
                readOnly={!isAdmin}
                followedUp={!!record.reviewedBy}
                onChange={(v) => onUpdateItem(key, v)}
              />
            );
          })}
        </div>
      ))}

      {isAdmin && !record.reviewedBy && (
        <div className="mt-2 pt-3" style={{ borderTop: `1px solid ${COLORS.line}` }}>
          <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: COLORS.inkDim }}>Management Review</p>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Reviewer name"
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg text-sm"
              style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
            />
            <Btn
              onClick={async () => { setReviewing(true); await onReview(reviewerName.trim()); setReviewing(false); }}
              disabled={!reviewerName.trim() || reviewing}
            >
              {reviewing ? '…' : 'Mark Reviewed'}
            </Btn>
          </div>
        </div>
      )}

      {isAdmin && (
        <button
          onClick={() => { if (confirm('Delete this inspection record? This cannot be undone.')) onDelete(); }}
          className="text-xs mt-4"
          style={{ color: '#E07A5F' }}
        >
          🗑️ Delete Record
        </button>
      )}
    </div>
  );
}

// One item row on the Vehicle Inspection form — three-way OK / N/A / Not OK
// instead of the yard form's two-way, and the comment box stays available
// regardless of status, matching how the paper form has notes written next
// to OK'd items too, not just flagged ones.
function VehicleInspectionItemRow({ label, value, onChange, readOnly, followedUp }) {
  const status = value && value.status;
  const comment = (value && value.comment) || '';
  // Once the whole record's been followed up, a Not OK item shouldn't go
  // on showing red forever — it reads as still-outstanding even after
  // someone's actually dealt with it. Flip it to the same green
  // "Followed up" treatment the record list uses once reviewedBy is set
  // (see the Yard/Vehicle/Equipment folder lists); OK and N/A items are
  // unaffected, there was nothing to follow up on for those.
  const showFollowedUp = readOnly && followedUp && status === 'notOk';
  const badgeStyle = showFollowedUp
    ? { background: '#6FAE7233', color: '#6FAE72' }
    : status === 'notOk'
    ? { background: '#E07A5F33', color: '#E07A5F' }
    : status === 'na'
      ? { background: COLORS.inkDim + '33', color: COLORS.inkDim }
      : { background: COLORS.accent + '33', color: COLORS.accent };
  const badgeLabel = showFollowedUp ? '✅ Followed up' : status === 'notOk' ? 'Not OK' : status === 'na' ? 'N/A' : status === 'ok' ? 'OK' : '—';
  if (readOnly) {
    return (
      <div className="py-2 border-b" style={{ borderColor: COLORS.line }}>
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm flex-1">{label}</span>
          <span className="text-xs font-bold px-2 py-1 rounded flex-shrink-0" style={badgeStyle}>{badgeLabel}</span>
        </div>
        {comment && <p className="text-xs mt-1" style={{ color: COLORS.inkDim }}>{comment}</p>}
      </div>
    );
  }
  return (
    <div className="py-2 border-b" style={{ borderColor: COLORS.line }}>
      <div className="flex items-center justify-between gap-3 mb-2">
        <span className="text-sm flex-1">{label}</span>
        <div className="flex gap-1 flex-shrink-0">
          {[['ok', 'OK'], ['na', 'N/A'], ['notOk', 'Not OK']].map(([key, lbl]) => (
            <button
              key={key}
              type="button"
              onClick={() => onChange({ status: key, comment })}
              className="text-xs font-bold px-2 py-1 rounded"
              style={status === key
                ? (key === 'notOk' ? { background: '#E07A5F', color: '#1B1F19' } : key === 'na' ? { background: COLORS.inkDim, color: COLORS.bg } : { background: COLORS.accent, color: COLORS.bg })
                : { background: COLORS.surface, color: COLORS.inkDim, border: `1px solid ${COLORS.line}` }}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>
      <input
        type="text"
        placeholder="Action required / comments (optional)"
        value={comment}
        onChange={(e) => onChange({ status: status || null, comment: e.target.value })}
        className="w-full px-3 py-2 rounded-lg text-sm"
        style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
      />
    </div>
  );
}

// New Vehicle Inspection form — digitized "Monthly Vehicle Inspection
// Report". Same shape as the yard form (unit picker, date, checklist,
// typed-name signature) plus the Km reading the paper form also tracks.
function NewVehicleInspectionForm({ knownUnits, defaultInspector, submitting, onCancel, onSubmit, itemOrder }) {
  const [unit, setUnit] = useState(knownUnits[0] || '');
  const [addingNewUnit, setAddingNewUnit] = useState(knownUnits.length === 0);
  const [newUnitName, setNewUnitName] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [km, setKm] = useState('');
  const [inspectedBy, setInspectedBy] = useState(defaultInspector);
  const [items, setItems] = useState({});
  const [signature, setSignature] = useState('');

  const effectiveUnit = addingNewUnit ? newUnitName.trim() : unit;
  const answeredItems = Object.values(items).filter((v) => v && v.status).length;
  const canSubmit = effectiveUnit && inspectedBy.trim() && signature.trim() && answeredItems === VEHICLE_INSPECTION_ITEMS.length && !submitting;

  return (
    <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <p className="font-display text-lg font-bold mb-3">New Vehicle Inspection</p>

      <label className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: COLORS.inkDim }}>Vehicle Unit #</label>
      {!addingNewUnit ? (
        <div className="flex gap-2 mb-3">
          <select
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            className="flex-1 px-3 py-2 rounded-lg text-sm"
            style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
          >
            {knownUnits.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
          <button
            type="button"
            onClick={() => { setAddingNewUnit(true); setNewUnitName(''); }}
            className="text-xs font-semibold px-3 py-2 rounded-lg flex-shrink-0"
            style={{ background: COLORS.surfaceRaised, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
          >
            + New Unit
          </button>
        </div>
      ) : (
        <div className="flex gap-2 mb-3">
          <input
            type="text"
            placeholder="Unit # (e.g. V8)"
            value={newUnitName}
            onChange={(e) => setNewUnitName(e.target.value)}
            className="flex-1 px-3 py-2 rounded-lg text-sm"
            style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
          />
          {knownUnits.length > 0 && (
            <button
              type="button"
              onClick={() => setAddingNewUnit(false)}
              className="text-xs font-semibold px-3 py-2 rounded-lg flex-shrink-0"
              style={{ background: COLORS.surfaceRaised, color: COLORS.inkDim, border: `1px solid ${COLORS.line}` }}
            >
              Pick Existing
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-3 gap-2 mb-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: COLORS.inkDim }}>Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full px-3 py-2 rounded-lg text-sm"
            style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: COLORS.inkDim }}>Km</label>
          <input
            type="number"
            inputMode="numeric"
            value={km}
            onChange={(e) => setKm(e.target.value)}
            className="w-full px-3 py-2 rounded-lg text-sm"
            style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: COLORS.inkDim }}>Inspected By</label>
          <input
            type="text"
            value={inspectedBy}
            onChange={(e) => setInspectedBy(e.target.value)}
            className="w-full px-3 py-2 rounded-lg text-sm"
            style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
          />
        </div>
      </div>

      {effectiveItemOrder(itemOrder, VEHICLE_INSPECTION_ITEMS.length).map((iIdx) => (
        <VehicleInspectionItemRow
          key={iIdx}
          label={VEHICLE_INSPECTION_ITEMS[iIdx]}
          value={items[iIdx]}
          onChange={(v) => setItems((prev) => ({ ...prev, [iIdx]: v }))}
        />
      ))}

      <p className="text-xs my-3" style={{ color: COLORS.inkDim }}>{answeredItems} / {VEHICLE_INSPECTION_ITEMS.length} items answered</p>

      <label className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: COLORS.inkDim }}>Signature</label>
      <input
        type="text"
        placeholder="Type your name to sign"
        value={signature}
        onChange={(e) => setSignature(e.target.value)}
        className="w-full mb-4 px-3 py-2 rounded-lg text-sm"
        style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}`, fontFamily: 'cursive' }}
      />

      <div className="flex gap-2">
        <Btn
          onClick={() => onSubmit({ unit: effectiveUnit, date, km: km.trim(), inspectedBy: inspectedBy.trim(), items, signature: signature.trim(), signedAt: Date.now() })}
          disabled={!canSubmit}
        >
          {submitting ? 'Submitting…' : 'Submit Inspection'}
        </Btn>
        <Btn variant="ghost" onClick={onCancel} disabled={submitting}>Cancel</Btn>
      </div>
    </div>
  );
}

// Read-only detail view of one past vehicle inspection, plus the paper
// form's "Follow up Action Dated" + Signature line — filled in later, once
// anything flagged Not OK actually gets addressed.
function VehicleInspectionDetail({ record, isAdmin, onReview, onUpdateItem, onDelete, onBack, itemOrder }) {
  const [followUpDate, setFollowUpDate] = useState('');
  const [reviewerName, setReviewerName] = useState('');
  const [reviewing, setReviewing] = useState(false);
  return (
    <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <div className="flex items-center justify-between mb-3 no-print">
        <button onClick={onBack} className="text-xs uppercase tracking-wide" style={{ color: COLORS.inkDim }}>← Back to list</button>
<div className="flex gap-2"><SendInspectionButton record={record} orders={{ vehicle: itemOrder }} />
        <button
          onClick={() => window.print()}
          className="font-display text-xs uppercase tracking-wider font-semibold px-3 py-1.5 rounded-lg"
          style={{ color: COLORS.accent, background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}
        >
          🖨️ Export
        </button></div>
      </div>
      <PrintPortal>
        <PrintableVehicleInspection record={record} itemOrder={itemOrder} />
      </PrintPortal>
      <p className="font-display text-lg font-bold">Unit {record.unit}</p>
      <p className="text-sm mb-1" style={{ color: COLORS.inkDim }}>{record.date} · {record.km ? `${record.km} km · ` : ''}Inspected by {record.inspectedBy}</p>
      <p className="text-xs mb-4" style={{ color: COLORS.inkDim }}>
        {record.reviewedBy ? `Follow-up by ${record.reviewedBy} on ${new Date(record.reviewedAt).toLocaleDateString(undefined, { timeZone: APP_TZ })}${record.followUpDate ? ` (dated ${record.followUpDate})` : ''}` : 'No follow-up recorded yet'}
      </p>

      {effectiveItemOrder(itemOrder, VEHICLE_INSPECTION_ITEMS.length).map((iIdx) => (
        <VehicleInspectionItemRow
          key={iIdx}
          label={VEHICLE_INSPECTION_ITEMS[iIdx]}
          value={record.items && record.items[iIdx]}
          readOnly={!isAdmin}
          followedUp={!!record.reviewedBy}
          onChange={(v) => onUpdateItem(iIdx, v)}
        />
      ))}

      {isAdmin && !record.reviewedBy && (
        <div className="mt-2 pt-3" style={{ borderTop: `1px solid ${COLORS.line}` }}>
          <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: COLORS.inkDim }}>Follow-up</p>
          <div className="flex gap-2 mb-2">
            <input
              type="date"
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg text-sm"
              style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
            />
            <input
              type="text"
              placeholder="Signed off by"
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg text-sm"
              style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
            />
          </div>
          <Btn
            onClick={async () => { setReviewing(true); await onReview({ reviewedBy: reviewerName.trim(), followUpDate }); setReviewing(false); }}
            disabled={!reviewerName.trim() || reviewing}
          >
            {reviewing ? '…' : 'Mark Followed Up'}
          </Btn>
        </div>
      )}

      {isAdmin && (
        <button
          onClick={() => { if (confirm('Delete this inspection record? This cannot be undone.')) onDelete(); }}
          className="text-xs mt-4"
          style={{ color: '#E07A5F' }}
        >
          🗑️ Delete Record
        </button>
      )}
    </div>
  );
}

// New Equipment Inspection form — digitized "Machine Inspection Report".
// OK / Action Required per item (reuses InspectionItemRow, same shape as
// the yard form), plus Hour Meter in place of the vehicle form's Km.
function NewEquipmentInspectionForm({ knownUnits, defaultInspector, submitting, onCancel, onSubmit, itemOrder }) {
  const [unit, setUnit] = useState(knownUnits[0] ? knownUnits[0].unit : '');
  const [addingNewUnit, setAddingNewUnit] = useState(knownUnits.length === 0);
  const [newUnitName, setNewUnitName] = useState('');
  const priorForUnit = knownUnits.find((k) => k.unit === unit);
  const [machine, setMachine] = useState((priorForUnit && priorForUnit.machine) || '');
  const [hourMeter, setHourMeter] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [inspectedBy, setInspectedBy] = useState(defaultInspector);
  const [items, setItems] = useState({});
  const [comments, setComments] = useState('');
  const [signature, setSignature] = useState('');

  const effectiveUnit = addingNewUnit ? newUnitName.trim() : unit;
  const answeredItems = Object.values(items).filter((v) => v && v.status).length;
  const canSubmit = effectiveUnit && machine.trim() && inspectedBy.trim() && signature.trim() && answeredItems === EQUIPMENT_INSPECTION_ITEMS.length && !submitting;

  return (
    <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <p className="font-display text-lg font-bold mb-3">New Equipment Inspection</p>

      <label className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: COLORS.inkDim }}>Unit #</label>
      {!addingNewUnit ? (
        <div className="flex gap-2 mb-3">
          <select
            value={unit}
            onChange={(e) => { setUnit(e.target.value); const p = knownUnits.find((k) => k.unit === e.target.value); setMachine((p && p.machine) || ''); }}
            className="flex-1 px-3 py-2 rounded-lg text-sm"
            style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
          >
            {knownUnits.map((k) => <option key={k.unit} value={k.unit}>{k.unit}</option>)}
          </select>
          <button
            type="button"
            onClick={() => { setAddingNewUnit(true); setNewUnitName(''); setMachine(''); }}
            className="text-xs font-semibold px-3 py-2 rounded-lg flex-shrink-0"
            style={{ background: COLORS.surfaceRaised, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
          >
            + New Unit
          </button>
        </div>
      ) : (
        <div className="flex gap-2 mb-3">
          <input
            type="text"
            placeholder="Unit # (e.g. S3)"
            value={newUnitName}
            onChange={(e) => setNewUnitName(e.target.value)}
            className="flex-1 px-3 py-2 rounded-lg text-sm"
            style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
          />
          {knownUnits.length > 0 && (
            <button
              type="button"
              onClick={() => setAddingNewUnit(false)}
              className="text-xs font-semibold px-3 py-2 rounded-lg flex-shrink-0"
              style={{ background: COLORS.surfaceRaised, color: COLORS.inkDim, border: `1px solid ${COLORS.line}` }}
            >
              Pick Existing
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 mb-2">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: COLORS.inkDim }}>Machine</label>
          <input
            type="text"
            placeholder="e.g. Skidder"
            value={machine}
            onChange={(e) => setMachine(e.target.value)}
            className="w-full px-3 py-2 rounded-lg text-sm"
            style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: COLORS.inkDim }}>Hour Meter</label>
          <input
            type="text"
            inputMode="numeric"
            value={hourMeter}
            onChange={(e) => setHourMeter(e.target.value)}
            className="w-full px-3 py-2 rounded-lg text-sm"
            style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 mb-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: COLORS.inkDim }}>Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full px-3 py-2 rounded-lg text-sm"
            style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: COLORS.inkDim }}>Inspected By</label>
          <input
            type="text"
            value={inspectedBy}
            onChange={(e) => setInspectedBy(e.target.value)}
            className="w-full px-3 py-2 rounded-lg text-sm"
            style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
          />
        </div>
      </div>

      {effectiveItemOrder(itemOrder, EQUIPMENT_INSPECTION_ITEMS.length).map((iIdx) => (
        <InspectionItemRow
          key={iIdx}
          label={EQUIPMENT_INSPECTION_ITEMS[iIdx]}
          value={items[iIdx]}
          onChange={(v) => setItems((prev) => ({ ...prev, [iIdx]: v }))}
          allowNA
        />
      ))}

      <p className="text-xs my-3" style={{ color: COLORS.inkDim }}>{answeredItems} / {EQUIPMENT_INSPECTION_ITEMS.length} items answered</p>

      <textarea
        placeholder="Comments (optional)"
        value={comments}
        onChange={(e) => setComments(e.target.value)}
        rows={3}
        className="w-full mb-4 px-3 py-2 rounded-lg text-sm"
        style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
      />

      <label className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: COLORS.inkDim }}>Signature</label>
      <input
        type="text"
        placeholder="Type your name to sign"
        value={signature}
        onChange={(e) => setSignature(e.target.value)}
        className="w-full mb-4 px-3 py-2 rounded-lg text-sm"
        style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}`, fontFamily: 'cursive' }}
      />

      <div className="flex gap-2">
        <Btn
          onClick={() => onSubmit({ unit: effectiveUnit, machine: machine.trim(), hourMeter: hourMeter.trim(), date, inspectedBy: inspectedBy.trim(), items, comments: comments.trim(), signature: signature.trim(), signedAt: Date.now() })}
          disabled={!canSubmit}
        >
          {submitting ? 'Submitting…' : 'Submit Inspection'}
        </Btn>
        <Btn variant="ghost" onClick={onCancel} disabled={submitting}>Cancel</Btn>
      </div>
    </div>
  );
}

// Read-only detail view of one past equipment inspection, plus the paper
// form's "Follow up Dated" + Signature line.
function EquipmentInspectionDetail({ record, isAdmin, onReview, onUpdateItem, onDelete, onBack, itemOrder }) {
  const [followUpDate, setFollowUpDate] = useState('');
  const [reviewerName, setReviewerName] = useState('');
  const [reviewing, setReviewing] = useState(false);
  return (
    <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <div className="flex items-center justify-between mb-3 no-print">
        <button onClick={onBack} className="text-xs uppercase tracking-wide" style={{ color: COLORS.inkDim }}>← Back to list</button>
<div className="flex gap-2"><SendInspectionButton record={record} orders={{ equipment: itemOrder }} />
        <button
          onClick={() => window.print()}
          className="font-display text-xs uppercase tracking-wider font-semibold px-3 py-1.5 rounded-lg"
          style={{ color: COLORS.accent, background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}
        >
          🖨️ Export
        </button></div>
      </div>
      <PrintPortal>
        <PrintableEquipmentInspection record={record} itemOrder={itemOrder} />
      </PrintPortal>
      <p className="font-display text-lg font-bold">Unit {record.unit}</p>
      <p className="text-sm mb-1" style={{ color: COLORS.inkDim }}>
        {record.machine}{record.hourMeter ? ` · ${record.hourMeter} hrs` : ''} · {record.date} · Inspected by {record.inspectedBy}
      </p>
      <p className="text-xs mb-4" style={{ color: COLORS.inkDim }}>
        {record.reviewedBy ? `Follow-up by ${record.reviewedBy} on ${new Date(record.reviewedAt).toLocaleDateString(undefined, { timeZone: APP_TZ })}${record.followUpDate ? ` (dated ${record.followUpDate})` : ''}` : 'No follow-up recorded yet'}
      </p>

      {effectiveItemOrder(itemOrder, EQUIPMENT_INSPECTION_ITEMS.length).map((iIdx) => (
        <InspectionItemRow
          key={iIdx}
          label={EQUIPMENT_INSPECTION_ITEMS[iIdx]}
          value={record.items && record.items[iIdx]}
          readOnly={!isAdmin}
          allowNA
          followedUp={!!record.reviewedBy}
          onChange={(v) => onUpdateItem(iIdx, v)}
        />
      ))}

      {record.comments && (
        <div className="mt-3 pt-3" style={{ borderTop: `1px solid ${COLORS.line}` }}>
          <p className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: COLORS.inkDim }}>Comments</p>
          <p className="text-sm">{record.comments}</p>
        </div>
      )}

      {isAdmin && !record.reviewedBy && (
        <div className="mt-2 pt-3" style={{ borderTop: `1px solid ${COLORS.line}` }}>
          <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: COLORS.inkDim }}>Follow-up</p>
          <div className="flex gap-2 mb-2">
            <input
              type="date"
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg text-sm"
              style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
            />
            <input
              type="text"
              placeholder="Signed off by"
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg text-sm"
              style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
            />
          </div>
          <Btn
            onClick={async () => { setReviewing(true); await onReview({ reviewedBy: reviewerName.trim(), followUpDate }); setReviewing(false); }}
            disabled={!reviewerName.trim() || reviewing}
          >
            {reviewing ? '…' : 'Mark Followed Up'}
          </Btn>
        </div>
      )}

      {isAdmin && (
        <button
          onClick={() => { if (confirm('Delete this inspection record? This cannot be undone.')) onDelete(); }}
          className="text-xs mt-4"
          style={{ color: '#E07A5F' }}
        >
          🗑️ Delete Record
        </button>
      )}
    </div>
  );
}

// A single checklist row for the two Worker Orientation checklists below
// — plain checked/unchecked (the paper forms just have a blank to
// initial when a topic's been covered), unlike the inspection rows which
// need OK/N/A/Req.Att.
function ChecklistItemRow({ label, checked, onChange, readOnly }) {
  if (readOnly) {
    return (
      <div className="flex items-center gap-2 py-1.5">
        <span style={{ color: checked ? COLORS.accent : COLORS.inkDim, fontSize: 15 }}>{checked ? '☑' : '☐'}</span>
        <span className="text-sm">{label}</span>
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="w-full flex items-center gap-2 py-1.5 text-left"
    >
      <span style={{ color: checked ? COLORS.accent : COLORS.inkDim, fontSize: 15 }}>{checked ? '☑' : '☐'}</span>
      <span className="text-sm">{label}</span>
    </button>
  );
}
function ChecklistSections({ sections, checked, onChange, readOnly }) {
  return sections.map((section) => (
    <div key={section.name} className="mb-3">
      <p className="font-display text-xs font-bold uppercase tracking-wide mb-1" style={{ color: COLORS.accent }}>{section.name}</p>
      {section.items.map((label, i2) => {
        const key = `${section.name}-${i2}`;
        return (
          <ChecklistItemRow
            key={key}
            label={label}
            checked={!!checked[key]}
            readOnly={readOnly}
            onChange={readOnly ? undefined : (v) => onChange(key, v)}
          />
        );
      })}
    </div>
  ));
}
function PrintableChecklist({ title, sections, checked, fields, employeeSigLabel, counterpartSigLabel, employeeSignature, counterpartSignature, comments }) {
  return (
    <div style={{ background: '#fff', color: '#1B1F19', padding: 16 }}>
      <p style={{ fontWeight: 700, fontSize: 16 }}>Harder Contracting Ltd — {title}</p>
      <div style={{ fontSize: 11, color: '#555', marginBottom: 10 }}>
        {fields.map((f, i) => <div key={i}>{f.label}: {f.value || '—'}</div>)}
      </div>
      {sections.map((section) => (
        <div key={section.name} style={{ marginBottom: 8 }}>
          <p style={{ fontWeight: 700, fontSize: 11, marginBottom: 2 }}>{section.name}</p>
          {section.items.map((label, i2) => {
            const key = `${section.name}-${i2}`;
            return (
              <div key={key} style={{ fontSize: 11, display: 'flex', gap: 6 }}>
                <span>{checked[key] ? '☑' : '☐'}</span><span>{label}</span>
              </div>
            );
          })}
        </div>
      ))}
      {comments != null && (
        <div style={{ marginTop: 8, marginBottom: 8 }}>
          <p style={{ fontWeight: 700, fontSize: 11 }}>Comments:</p>
          <p style={{ fontSize: 11 }}>{comments || '—'}</p>
        </div>
      )}
      <div style={{ display: 'flex', gap: 40, marginTop: 20 }}>
        <div>
          <p style={{ fontSize: 11, color: '#555', marginBottom: 4 }}>{employeeSigLabel}:</p>
          {employeeSignature ? <img src={employeeSignature} alt="Signature" style={{ height: 45 }} /> : <p style={{ fontSize: 11 }}>—</p>}
        </div>
        <div>
          <p style={{ fontSize: 11, color: '#555', marginBottom: 4 }}>{counterpartSigLabel}:</p>
          {counterpartSignature ? <img src={counterpartSignature} alt="Signature" style={{ height: 45 }} /> : <p style={{ fontSize: 11 }}>—</p>}
        </div>
      </div>
    </div>
  );
}

// New Employee Safety Orientation checklist — the digitized version of
// the "Employee Safety Orientation" paper form: a topic-by-topic
// walkthrough a supervisor completes with a new hire, closed out with
// both signatures. Every topic must be checked before it'll submit,
// same completion-gating idea as the inspection forms.
function NewEmployeeOrientationForm({ defaultCoordinator, submitting, onCancel, onSubmit }) {
  const [employeeName, setEmployeeName] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [dateOfHire, setDateOfHire] = useState('');
  const [checked, setChecked] = useState({});
  const [employeeSignature, setEmployeeSignature] = useState(null);
  const [coordinatorSignature, setCoordinatorSignature] = useState(null);
  const savedCoordinatorSig = defaultCoordinator ? localStorage.getItem('savedSignature_' + defaultCoordinator) : null;

  const allChecked = allChecklistItemsChecked(EMPLOYEE_ORIENTATION_SECTIONS, checked);
  const canSubmit = employeeName.trim() && date && allChecked && employeeSignature && coordinatorSignature;

  return (
    <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <p className="font-display text-lg font-bold mb-3">New Employee Orientation</p>
      <input type="text" placeholder="Employee Name" value={employeeName} onChange={(e) => setEmployeeName(e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
      <div className="flex gap-2 mb-3">
        <div className="flex-1">
          <label className="text-xs" style={{ color: COLORS.inkDim }}>Date</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-3 py-2 rounded-lg text-sm" style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
        </div>
        <div className="flex-1">
          <label className="text-xs" style={{ color: COLORS.inkDim }}>Date of Hire</label>
          <input type="date" value={dateOfHire} onChange={(e) => setDateOfHire(e.target.value)} className="w-full px-3 py-2 rounded-lg text-sm" style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
        </div>
      </div>

      <ChecklistSections sections={EMPLOYEE_ORIENTATION_SECTIONS} checked={checked} onChange={(key, v) => setChecked((prev) => ({ ...prev, [key]: v }))} />
      <p className="text-xs my-2" style={{ color: allChecked ? COLORS.accent : COLORS.inkDim }}>
        {Object.values(checked).filter(Boolean).length} / {EMPLOYEE_ORIENTATION_SECTIONS.reduce((n, s) => n + s.items.length, 0)} topics covered
      </p>

      <p className="text-xs font-semibold uppercase tracking-wide mt-3 mb-1" style={{ color: COLORS.inkDim }}>Employee Signature</p>
      <SignaturePad onChange={setEmployeeSignature} />
      <p className="text-xs font-semibold uppercase tracking-wide mt-3 mb-1" style={{ color: COLORS.inkDim }}>Safety Coordinator Signature</p>
      <SignaturePad onChange={setCoordinatorSignature} savedSignature={savedCoordinatorSig} />

      <div className="flex gap-2 mt-4">
        <Btn onClick={onCancel} variant="secondary">Cancel</Btn>
        <Btn
          onClick={async () => {
            if (defaultCoordinator && coordinatorSignature) localStorage.setItem('savedSignature_' + defaultCoordinator, coordinatorSignature);
            await onSubmit({ employeeName: employeeName.trim(), date, dateOfHire, items: checked, employeeSignature, coordinatorSignature });
          }}
          disabled={!canSubmit || submitting}
        >
          {submitting ? 'Submitting\u2026' : 'Submit'}
        </Btn>
      </div>
      {!allChecked && <p className="text-xs mt-2" style={{ color: COLORS.inkDim }}>Every topic must be checked off before this can be submitted.</p>}
    </div>
  );
}
function EmployeeOrientationDetail({ record, isAdmin, onDelete, onBack }) {
  return (
    <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <div className="flex items-center justify-between mb-3 no-print">
        <button onClick={onBack} className="text-xs uppercase tracking-wide" style={{ color: COLORS.inkDim }}>← Back to list</button>
        <button onClick={() => window.print()} className="font-display text-xs uppercase tracking-wider font-semibold px-3 py-1.5 rounded-lg" style={{ color: COLORS.accent, background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>🖨️ Export</button>
      </div>
      <PrintPortal>
        <PrintableChecklist
          title="Employee Safety Orientation"
          sections={EMPLOYEE_ORIENTATION_SECTIONS}
          checked={record.items || {}}
          fields={[{ label: 'Employee Name', value: record.employeeName }, { label: 'Date', value: fmtDate(record.date) }, { label: 'Date of Hire', value: fmtDate(record.dateOfHire) }]}
          employeeSigLabel="Employee Signature"
          counterpartSigLabel="Safety Coordinator Signature"
          employeeSignature={record.employeeSignature}
          counterpartSignature={record.coordinatorSignature}
        />
      </PrintPortal>
      <p className="font-display text-lg font-bold">{record.employeeName}</p>
      <p className="text-sm mb-3" style={{ color: COLORS.inkDim }}>{fmtDate(record.date)}{record.dateOfHire ? ` · Hired ${fmtDate(record.dateOfHire)}` : ''}</p>
      <ChecklistSections sections={EMPLOYEE_ORIENTATION_SECTIONS} checked={record.items || {}} readOnly />
      {record.employeeSignature && (
        <div className="mt-3">
          <p className="text-xs mb-1" style={{ color: COLORS.inkDim }}>Employee Signature</p>
          <img src={record.employeeSignature} alt="Signature" style={{ height: 50, background: '#fff', borderRadius: 4 }} />
        </div>
      )}
      {record.coordinatorSignature && (
        <div className="mt-3">
          <p className="text-xs mb-1" style={{ color: COLORS.inkDim }}>Safety Coordinator Signature</p>
          <img src={record.coordinatorSignature} alt="Signature" style={{ height: 50, background: '#fff', borderRadius: 4 }} />
        </div>
      )}
      {isAdmin && (
        <button onClick={() => { if (confirm('Delete this orientation record? This cannot be undone.')) onDelete(); }} className="text-xs mt-4 no-print" style={{ color: '#E07A5F' }}>🗑️ Delete Record</button>
      )}
    </div>
  );
}

// New Operator Training Checklist — the digitized version of the paper
// per-equipment training sign-off. Same completion gating as above, plus
// the four signature fields the paper form actually has (Employee,
// Instructor/Trainer, and a separate Management Review sign-off — the
// paper form's Date field under Management Review is folded into the one
// record date here rather than tracked separately).
function NewOperatorTrainingForm({ defaultInstructor, submitting, onCancel, onSubmit }) {
  const [employeeName, setEmployeeName] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [instructorName, setInstructorName] = useState(defaultInstructor || '');
  const [instructorTitle, setInstructorTitle] = useState('');
  const [equipmentDescription, setEquipmentDescription] = useState('');
  const [unitNo, setUnitNo] = useState('');
  const [checked, setChecked] = useState({});
  const [comments, setComments] = useState('');
  const [employeeSignature, setEmployeeSignature] = useState(null);
  const [instructorSignature, setInstructorSignature] = useState(null);
  const savedInstructorSig = defaultInstructor ? localStorage.getItem('savedSignature_' + defaultInstructor) : null;

  const allChecked = allChecklistItemsChecked(OPERATOR_TRAINING_SECTIONS, checked);
  const canSubmit = employeeName.trim() && date && equipmentDescription.trim() && allChecked && employeeSignature && instructorSignature;

  return (
    <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <p className="font-display text-lg font-bold mb-3">New Operator Training Record</p>
      <input type="text" placeholder="Employee (Trainee) Name" value={employeeName} onChange={(e) => setEmployeeName(e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
      <div className="flex gap-2 mb-2">
        <input type="text" placeholder="Equipment Description" value={equipmentDescription} onChange={(e) => setEquipmentDescription(e.target.value)} className="flex-1 px-3 py-2 rounded-lg text-sm" style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
        <input type="text" placeholder="Unit No." value={unitNo} onChange={(e) => setUnitNo(e.target.value)} className="w-28 px-3 py-2 rounded-lg text-sm" style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
      </div>
      <div className="flex gap-2 mb-2">
        <input type="text" placeholder="Instructor Name" value={instructorName} onChange={(e) => setInstructorName(e.target.value)} className="flex-1 px-3 py-2 rounded-lg text-sm" style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
        <input type="text" placeholder="Instructor Title" value={instructorTitle} onChange={(e) => setInstructorTitle(e.target.value)} className="flex-1 px-3 py-2 rounded-lg text-sm" style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
      </div>
      <label className="text-xs" style={{ color: COLORS.inkDim }}>Date</label>
      <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full mb-3 px-3 py-2 rounded-lg text-sm" style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />

      <ChecklistSections sections={OPERATOR_TRAINING_SECTIONS} checked={checked} onChange={(key, v) => setChecked((prev) => ({ ...prev, [key]: v }))} />
      <p className="text-xs my-2" style={{ color: allChecked ? COLORS.accent : COLORS.inkDim }}>
        {Object.values(checked).filter(Boolean).length} / {OPERATOR_TRAINING_SECTIONS.reduce((n, s) => n + s.items.length, 0)} items covered
      </p>

      <textarea placeholder="Comments" value={comments} onChange={(e) => setComments(e.target.value)} rows={2} className="w-full mb-3 px-3 py-2 rounded-lg text-sm" style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />

      <p className="text-xs font-semibold uppercase tracking-wide mt-2 mb-1" style={{ color: COLORS.inkDim }}>Employee Signature</p>
      <SignaturePad onChange={setEmployeeSignature} />
      <p className="text-xs font-semibold uppercase tracking-wide mt-3 mb-1" style={{ color: COLORS.inkDim }}>Instructor (Trainer) Signature</p>
      <SignaturePad onChange={setInstructorSignature} savedSignature={savedInstructorSig} />

      <div className="flex gap-2 mt-4">
        <Btn onClick={onCancel} variant="secondary">Cancel</Btn>
        <Btn
          onClick={async () => {
            if (instructorName.trim() && instructorSignature) localStorage.setItem('savedSignature_' + instructorName.trim(), instructorSignature);
            await onSubmit({
              employeeName: employeeName.trim(), date, instructorName: instructorName.trim(), instructorTitle: instructorTitle.trim(),
              equipmentDescription: equipmentDescription.trim(), unitNo: unitNo.trim(), items: checked, comments: comments.trim(),
              employeeSignature, instructorSignature,
            });
          }}
          disabled={!canSubmit || submitting}
        >
          {submitting ? 'Submitting\u2026' : 'Submit'}
        </Btn>
      </div>
      {!allChecked && <p className="text-xs mt-2" style={{ color: COLORS.inkDim }}>Every item must be checked off before this can be submitted.</p>}
    </div>
  );
}
function OperatorTrainingDetail({ record, isAdmin, onDelete, onBack }) {
  return (
    <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <div className="flex items-center justify-between mb-3 no-print">
        <button onClick={onBack} className="text-xs uppercase tracking-wide" style={{ color: COLORS.inkDim }}>← Back to list</button>
        <button onClick={() => window.print()} className="font-display text-xs uppercase tracking-wider font-semibold px-3 py-1.5 rounded-lg" style={{ color: COLORS.accent, background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>🖨️ Export</button>
      </div>
      <PrintPortal>
        <PrintableChecklist
          title="Operator Training Checklist"
          sections={OPERATOR_TRAINING_SECTIONS}
          checked={record.items || {}}
          fields={[
            { label: 'Employee (Trainee) Name', value: record.employeeName }, { label: 'Date', value: fmtDate(record.date) },
            { label: 'Instructor Name', value: record.instructorName }, { label: 'Instructor Title', value: record.instructorTitle },
            { label: 'Equipment Description', value: record.equipmentDescription }, { label: 'Unit No.', value: record.unitNo },
          ]}
          employeeSigLabel="Employee Signature"
          counterpartSigLabel="Instructor (Trainer) Signature"
          employeeSignature={record.employeeSignature}
          counterpartSignature={record.instructorSignature}
          comments={record.comments}
        />
      </PrintPortal>
      <p className="font-display text-lg font-bold">{record.employeeName}</p>
      <p className="text-sm mb-3" style={{ color: COLORS.inkDim }}>
        {record.equipmentDescription}{record.unitNo ? ` · Unit ${record.unitNo}` : ''} · {fmtDate(record.date)} · Instructor {record.instructorName}
      </p>
      <ChecklistSections sections={OPERATOR_TRAINING_SECTIONS} checked={record.items || {}} readOnly />
      {record.comments && (
        <div className="mt-3 pt-3" style={{ borderTop: `1px solid ${COLORS.line}` }}>
          <p className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: COLORS.inkDim }}>Comments</p>
          <p className="text-sm">{record.comments}</p>
        </div>
      )}
      {record.employeeSignature && (
        <div className="mt-3">
          <p className="text-xs mb-1" style={{ color: COLORS.inkDim }}>Employee Signature</p>
          <img src={record.employeeSignature} alt="Signature" style={{ height: 50, background: '#fff', borderRadius: 4 }} />
        </div>
      )}
      {record.instructorSignature && (
        <div className="mt-3">
          <p className="text-xs mb-1" style={{ color: COLORS.inkDim }}>Instructor Signature</p>
          <img src={record.instructorSignature} alt="Signature" style={{ height: 50, background: '#fff', borderRadius: 4 }} />
        </div>
      )}
      {isAdmin && (
        <button onClick={() => { if (confirm('Delete this training record? This cannot be undone.')) onDelete(); }} className="text-xs mt-4 no-print" style={{ color: '#E07A5F' }}>🗑️ Delete Record</button>
      )}
    </div>
  );
}


// fields: what happened and where, who was involved, injury details (only
// asked about if an injury actually occurred), and the investigation
// section (cause, corrective/preventive actions, follow-up). The reporter
// signs at filing time; anyone else's signature (investigator, an involved
// party, a witness) gets added afterward from the report's detail view —
// they may not be available to sign the same day it's filed.
// Reusable check-all-that-apply group — the reference form is built almost
// entirely out of these (locations, injury type, unsafe acts/conditions,
// root causes, prevention...), so one data-driven component renders all of
// them rather than hand-writing dozens of near-identical checkbox blocks.
// An "Other" option (however it's worded) reveals a specify box.
function PhotoCapture({ photos, onChange }) {
  const fileInputRef = useRef(null);
  const addedRef = useRef([]);
  const addedTimer = useRef(null);
  const addPhoto = (file) => {
    if (!file) return;
    addedRef.current.push({ id: uid(), blob: file, previewUrl: URL.createObjectURL(file) });
    onChange([...photos, ...addedRef.current]); // several files picked at once all land in the list
    clearTimeout(addedTimer.current);
    addedTimer.current = setTimeout(() => { addedRef.current = []; }, 0);
  };
  const removePhoto = (id) => {
    const target = photos.find((p) => p.id === id);
    if (target) URL.revokeObjectURL(target.previewUrl);
    onChange(photos.filter((p) => p.id !== id));
  };
  return (
    <div className="mb-4">
      <p className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: COLORS.inkDim }}>Photos</p>
      {photos.length > 0 && (
        <div className="flex gap-2 mb-2 overflow-x-auto">
          {photos.map((p) => (
            <div key={p.id} className="relative flex-shrink-0">
              {p.blob && p.blob.type === 'application/pdf'
                ? <a href={p.previewUrl} target="_blank" rel="noopener noreferrer" className="rounded flex items-center justify-center text-xs font-bold" style={{ width: 72, height: 72, background: COLORS.surfaceRaised, color: COLORS.accent, border: `1px solid ${COLORS.line}` }}>📄 PDF</a>
                : <img src={p.previewUrl} alt="Photo" className="rounded" style={{ width: 72, height: 72, objectFit: 'cover', border: `1px solid ${COLORS.line}` }} />}
              <button
                type="button"
                onClick={() => removePhoto(p.id)}
                className="absolute -top-1 -right-1 rounded-full text-xs w-5 h-5 flex items-center justify-center"
                style={{ background: '#E07A5F', color: '#1B1F19' }}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
      <input ref={fileInputRef} type="file" accept="image/*,application/pdf" multiple className="hidden" onChange={(e) => { Array.from(e.target.files || []).forEach(addPhoto); e.target.value = ''; }} />
      <button
        type="button"
        onClick={() => fileInputRef.current && fileInputRef.current.click()}
        className="text-xs font-semibold px-3 py-2 rounded-lg"
        style={{ background: COLORS.surfaceRaised, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
      >
        📷 Add Photo / File
      </button>
    </div>
  );
}

function CheckboxGroup({ label, options, selected, onChange, otherText, onOtherTextChange, readOnly }) {
  const hasOther = options.some((o) => /other/i.test(o)) && selected.some((o) => /other/i.test(o));
  if (readOnly) {
    if (!selected || selected.length === 0) return null;
    return (
      <div className="mb-2">
        <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: COLORS.inkDim }}>{label}</p>
        <p className="text-sm">{selected.join(', ')}{hasOther && otherText ? ` (${otherText})` : ''}</p>
      </div>
    );
  }
  const toggle = (opt) => {
    onChange(selected.includes(opt) ? selected.filter((o) => o !== opt) : [...selected, opt]);
  };
  return (
    <div className="mb-3">
      <p className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: COLORS.inkDim }}>{label}</p>
      <div className="flex flex-wrap gap-1">
        {options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => toggle(opt)}
            className="text-xs px-2 py-1 rounded-full"
            style={selected.includes(opt) ? { background: COLORS.accent, color: COLORS.bg } : { background: COLORS.bg, color: COLORS.inkDim, border: `1px solid ${COLORS.line}` }}
          >
            {opt}
          </button>
        ))}
      </div>
      {hasOther && onOtherTextChange && (
        <input
          type="text"
          placeholder="Specify"
          value={otherText}
          onChange={(e) => onOtherTextChange(e.target.value)}
          className="w-full mt-2 px-3 py-2 rounded-lg text-sm"
          style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
        />
      )}
    </div>
  );
}

// New Incident Report form — digitized "Incident Investigation Report
// Form," same nine numbered sections in the same order, so it reads the
// same as the paper original it replaces. Two intentional simplifications
// from the paper form: the front/back body diagram becomes a plain "body
// part(s) injured" text field, and per-witness statement checkboxes become
// one witness list plus one overall "statement(s) provided" toggle —
// everything else is a direct match, right down to the checkbox wording.
// Quick Near Miss form — a fraction of the full Incident Investigation
// Report, deliberately. A near miss is meant to be easy to flag ("this
// almost happened") so people actually report them; the full root-cause
// investigation apparatus can always be added later from the report's
// detail view if it turns out to warrant one.
// Date box that shows "Not set" when empty. Safari on Mac draws an empty
// <input type="date"> as today's date in a dim colour, which looks like a
// real completion date. Empty = plain "Not set" button; tap it to get the
// date picker; ✕ clears a date. Nothing is saved until a real date is picked.
function DateField({ value, onChange, className, style }) {
  const [editing, setEditing] = useState(false);
  if (!value && !editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className={className}
        style={{ ...style, color: COLORS.inkDim, textAlign: 'left', fontStyle: 'italic', display: 'block' }}
      >
        Not set — tap to enter
      </button>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <input
        type="date"
        value={value || ''}
        autoFocus={!value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={(e) => { if (!e.target.value) setEditing(false); }}
        className={className}
        style={style}
      />
      {value && (
        <button type="button" onClick={() => { onChange(''); setEditing(false); }} className="text-xs flex-shrink-0" style={{ color: '#E07A5F' }} aria-label="Clear date">✕</button>
      )}
    </div>
  );
}
function TrainingPersonForm({ initial, submitting, onCancel, onSubmit, onDelete, courseCerts, assignedCourseKeys, canSignCerts, onSignEmployee, onSignEmployer }) {
  const [empSigDraft, setEmpSigDraft] = useState(null);
  const [emprSigDraft, setEmprSigDraft] = useState(null);
  const inputStyle = { background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` };
  const [name, setName] = useState((initial && initial.name) || '');
  const [role, setRole] = useState((initial && initial.role) || '');
  const matrixCats = MATRIX_HEADERS_LIVE || TRAINING_MATRIX_CATEGORIES;
  const [category, setCategory] = useState((initial && initial.category) || matrixCats[0]);
  const [customCategory, setCustomCategory] = useState(!!(initial && initial.category && !matrixCats.includes(initial.category)));
  const [notes, setNotes] = useState((initial && initial.notes) || '');
  const [values, setValues] = useState(() => {
    const v = {};
    TRAINING_MATRIX_FIELDS.forEach((f) => { v[f.key] = (initial && initial[f.key]) || ''; });
    return v;
  });
  const [courseDates, setCourseDates] = useState((initial && initial.courseDates) || {});
  const [keptCertPhotos, setKeptCertPhotos] = useState((initial && initial.certPhotos) || []);
  const [newCertPhotos, setNewCertPhotos] = useState([]);
  const [courseExpiry, setCourseExpiry] = useState((initial && initial.courseExpiry) || {});
  const [courseKeys, setCourseKeys] = useState((initial && initial.courseKeys) || []); // courses safety/admin added by hand to this person
  const [newCoursePhotos, setNewCoursePhotos] = useState({}); // { [courseKey]: photos } — certificates for courses done outside the app, filed under that course
  const [viewingCertKey, setViewingCertKey] = useState(null);

  const canSubmit = name.trim() && !submitting;
  const statusColor = (field) => {
    const s = trainingFieldStatus(field, values).status;
    return TRAINING_STATUS_COLORS[s] || COLORS.inkDim;
  };

  return (
    <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <p className="font-display text-lg font-bold mb-3">{initial ? 'Edit Person' : 'Add Person'}</p>

      <input type="text" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
      <input type="text" placeholder="Role/Position" value={role} onChange={(e) => setRole(e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />

      {customCategory ? (
        <div className="flex gap-2 mb-3">
          <input type="text" placeholder="Category" value={category} onChange={(e) => setCategory(e.target.value)} className="flex-1 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
          <button type="button" onClick={() => { setCustomCategory(false); setCategory(matrixCats[0]); }} className="text-xs" style={{ color: COLORS.inkDim }}>Pick from list</button>
        </div>
      ) : (
        <select
          value={category}
          onChange={(e) => { if (e.target.value === '__other__') { setCustomCategory(true); setCategory(''); } else setCategory(e.target.value); }}
          className="w-full mb-3 px-3 py-2 rounded-lg text-sm"
          style={inputStyle}
        >
          {matrixCats.map((c) => <option key={c} value={c}>{c}</option>)}
          <option value="__other__">Other…</option>
        </select>
      )}

      {TRAINING_MATRIX_FIELDS.map((f) => (
        <div key={f.key} className="mb-2">
          <label className="block text-xs font-semibold mb-1" style={{ color: statusColor(f) }}>{f.label}</label>
          {f.type === 'date' ? (
            <DateField
              value={values[f.key]}
              onChange={(v) => setValues((prev) => ({ ...prev, [f.key]: v }))}
              className="w-full px-3 py-2 rounded-lg text-sm"
              style={inputStyle}
            />
          ) : (
            <input
              type={f.type}
              value={values[f.key]}
              onChange={(e) => setValues((prev) => ({ ...prev, [f.key]: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg text-sm"
              style={inputStyle}
            />
          )}
        </div>
      ))}

      {initial && (() => {
        const autoKeys = new Set([...(assignedCourseKeys || []), ...Object.keys(courseCerts || {})]);
        const rowKeys = [...new Set([...autoKeys, ...courseKeys, ...Object.keys(courseDates)])];
        const addable = [...Object.keys(TRAINING_COURSES), ...Object.keys(EXTERNAL_TRAINING_COURSES)].filter((k) => !rowKeys.includes(k));
        return (
        <div className="mb-3 mt-3">
          <p className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: COLORS.inkDim }}>Course dates &amp; certificates</p>
          <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Shows the courses assigned to this person or already finished. Courses finished in the app fill in the date, expiry and certificate automatically. For outside courses (like Woodlands Training), add the course below, then enter the date and attach a photo of the certificate.</p>
          {rowKeys.length === 0 && <p className="text-xs mb-2 italic" style={{ color: COLORS.inkDim }}>No courses assigned or finished yet.</p>}
          {rowKeys.map((ck) => {
            const cert = (courseCerts || {})[ck];
            const external = !!EXTERNAL_TRAINING_COURSES[ck];
            const keptForCourse = keptCertPhotos.filter((ph) => ph.course === ck);
            const expStatus = courseExpiry[ck] ? trainingFieldStatus({ key: 'd', tracked: true }, { d: courseExpiry[ck] }).status : 'none';
            const canRemove = !autoKeys.has(ck);
            return (
              <div key={ck} className="rounded-lg p-3 mb-2" style={{ background: COLORS.surfaceRaised }}>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold" style={{ color: COLORS.ink }}>{courseLabelFor(ck)}</span>
                  {canRemove && (
                    <button
                      type="button"
                      onClick={() => {
                        setCourseKeys((prev) => prev.filter((k) => k !== ck));
                        setCourseDates((prev) => { const n = { ...prev }; delete n[ck]; return n; });
                        setCourseExpiry((prev) => { const n = { ...prev }; delete n[ck]; return n; });
                      }}
                      className="text-xs flex-shrink-0"
                      style={{ color: '#E07A5F' }}
                    >
                      Remove
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs" style={{ color: COLORS.inkDim }}>Completed
                    <DateField
                      value={courseDates[ck] || ''}
                      onChange={(v) => setCourseDates((prev) => ({ ...prev, [ck]: v }))}
                      className="w-full px-2 py-1.5 rounded-lg text-sm mt-1"
                      style={inputStyle}
                    />
                  </label>
                  <label className="text-xs" style={{ color: TRAINING_STATUS_COLORS[expStatus] || COLORS.inkDim }}>Expires (if it does)
                    <DateField
                      value={courseExpiry[ck] || ''}
                      onChange={(v) => setCourseExpiry((prev) => ({ ...prev, [ck]: v }))}
                      className="w-full px-2 py-1.5 rounded-lg text-sm mt-1"
                      style={inputStyle}
                    />
                  </label>
                </div>
                {cert && (
                  <button
                    type="button"
                    onClick={() => setViewingCertKey(viewingCertKey === ck ? null : ck)}
                    className="text-xs font-semibold mt-2"
                    style={{ color: COLORS.accent }}
                  >
                    {viewingCertKey === ck ? 'Hide certificate' : '📜 View certificate'}
                  </button>
                )}
                {cert && viewingCertKey === ck && (
                  <div className="mt-2">
                    <CertificateOfTraining record={cert.record} course={cert.course} />
                    <Btn variant="ghost" className="mt-2 no-print" onClick={() => window.print()}>🖨️ Print Certificate</Btn>
                    <PrintPortal>
                      <div style={{ padding: 24 }}>
                        <CertificateOfTraining record={cert.record} course={cert.course} />
                      </div>
                    </PrintPortal>
                    {canSignCerts && cert.record.id && !cert.record.noQuiz && !cert.record.employeeSignature && (
                      <div className="mt-3 no-print">
                        <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Employee signature — hand {cert.record.mechanic} this device to sign:</p>
                        <SignaturePad onChange={setEmpSigDraft} />
                        <Btn className="mt-2" disabled={!empSigDraft} onClick={async () => { await onSignEmployee(cert.record.id, empSigDraft); setEmpSigDraft(null); }}>Save employee signature</Btn>
                      </div>
                    )}
                    {canSignCerts && cert.record.id && !cert.record.noQuiz && !cert.record.employerSignature && (
                      <div className="mt-3 no-print">
                        <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Countersign as employer to issue this certificate (stamps today's issue date and the 3-year expiry):</p>
                        <SignaturePad onChange={setEmprSigDraft} />
                        <Btn className="mt-2" disabled={!emprSigDraft} onClick={async () => { await onSignEmployer(cert.record.id, emprSigDraft); setEmprSigDraft(null); }}>Countersign & Issue Certificate</Btn>
                      </div>
                    )}
                  </div>
                )}
                {!cert && (
                  <div className="mt-2">
                    <p className="text-xs mb-1" style={{ color: COLORS.inkDim }}>Certificate</p>
                    {keptForCourse.length > 0 && (
                      <div className="flex gap-2 mb-2 overflow-x-auto">
                        {keptForCourse.map((ph) => (
                          <div key={ph.id} className="relative flex-shrink-0">
                            <a href={ph.url} target="_blank" rel="noopener noreferrer">
                              {/\.pdf$/i.test(ph.fileName || '') ? <span className="rounded flex items-center justify-center text-xs font-bold" style={{ width: 72, height: 72, background: COLORS.surfaceRaised, color: COLORS.accent, border: `1px solid ${COLORS.line}` }}>📄 PDF</span>
                                : <img src={ph.url} alt="Certificate" className="rounded" style={{ width: 72, height: 72, objectFit: 'cover', border: `1px solid ${COLORS.line}` }} />}
                            </a>
                            <button
                              type="button"
                              onClick={() => setKeptCertPhotos((prev) => prev.filter((x) => x.id !== ph.id))}
                              className="absolute -top-1 -right-1 rounded-full text-xs w-5 h-5 flex items-center justify-center"
                              style={{ background: '#E07A5F', color: '#1B1F19' }}
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <PhotoCapture photos={newCoursePhotos[ck] || []} onChange={(list) => setNewCoursePhotos((prev) => ({ ...prev, [ck]: list }))} />
                  </div>
                )}
              </div>
            );
          })}
          {addable.length > 0 && (
            <select
              value=""
              onChange={(e) => { if (e.target.value) setCourseKeys((prev) => [...prev, e.target.value]); }}
              className="w-full px-3 py-2 rounded-lg text-sm"
              style={inputStyle}
            >
              <option value="">+ Add a course…</option>
              {addable.map((k) => <option key={k} value={k}>{courseLabelFor(k)}</option>)}
            </select>
          )}
        </div>
        );
      })()}

      {keptCertPhotos.filter((p) => !p.course).length > 0 && (
        <div className="flex gap-2 mb-2 overflow-x-auto">
          {keptCertPhotos.filter((p) => !p.course).map((p) => (
            <div key={p.id} className="relative flex-shrink-0">
              <a href={p.url} target="_blank" rel="noopener noreferrer">
                {/\.pdf$/i.test(p.fileName || '') ? <span className="rounded flex items-center justify-center text-xs font-bold" style={{ width: 72, height: 72, background: COLORS.surfaceRaised, color: COLORS.accent, border: `1px solid ${COLORS.line}` }}>📄 PDF</span>
                  : <img src={p.url} alt="Certificate" className="rounded" style={{ width: 72, height: 72, objectFit: 'cover', border: `1px solid ${COLORS.line}` }} />}
              </a>
              <button
                type="button"
                onClick={() => setKeptCertPhotos((prev) => prev.filter((x) => x.id !== p.id))}
                className="absolute -top-1 -right-1 rounded-full text-xs w-5 h-5 flex items-center justify-center"
                style={{ background: '#E07A5F', color: '#1B1F19' }}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
      <PhotoCapture photos={newCertPhotos} onChange={setNewCertPhotos} />

      <textarea placeholder="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="w-full mt-2 mb-4 px-3 py-2 rounded-lg text-sm" style={inputStyle} />

      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <Btn
            onClick={() => onSubmit({ ...(initial ? { id: initial.id } : {}), name: name.trim(), role: role.trim(), category, notes: notes.trim(), certPhotos: keptCertPhotos, pendingCertPhotos: [...newCertPhotos, ...Object.entries(newCoursePhotos).flatMap(([ck, list]) => list.map((ph) => ({ ...ph, course: ck })))], courseDates, courseExpiry, courseKeys, courseSynced: (initial && initial.courseSynced) || {}, ...values })}
            disabled={!canSubmit}
          >
            {submitting ? 'Saving…' : 'Save'}
          </Btn>
          <Btn variant="ghost" onClick={onCancel} disabled={submitting}>Cancel</Btn>
        </div>
        {initial && onDelete && (
          <button
            onClick={() => { if (confirm(`Remove ${name} from the training matrix?`)) onDelete(initial.id); }}
            className="text-xs"
            style={{ color: '#E07A5F' }}
          >
            🗑️ Remove
          </button>
        )}
      </div>
    </div>
  );
}

