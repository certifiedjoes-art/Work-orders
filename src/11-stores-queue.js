// Firebase Realtime Database rejects an entire write if ANY value anywhere
// in it is undefined (not null — undefined specifically), even deeply
// nested and even if the rest of the data is fine. This round-trip through
// JSON strips those out automatically, since JSON.stringify silently omits
// undefined properties.
function stripUndefined(data) {
  return JSON.parse(JSON.stringify(data));
}

// Turns "1-3, 5" into 0-indexed page numbers [0,1,2,4], clamped to what the
// document actually has. Blank input means every page — this is what makes
// "one page or as many as I want" work for both printing and sending.
function parsePageRangeInput(input, totalPages) {
  if (!input || !input.trim()) return Array.from({ length: totalPages }, (_, i) => i);
  const indices = new Set();
  input.split(',').forEach((part) => {
    const seg = part.trim();
    if (!seg) return;
    const m = seg.match(/^(\d+)(?:-(\d+))?$/);
    if (!m) return;
    const start = parseInt(m[1], 10);
    const end = m[2] ? parseInt(m[2], 10) : start;
    for (let p = start; p <= end; p++) {
      if (p >= 1 && p <= totalPages) indices.add(p - 1);
    }
  });
  return [...indices].sort((a, b) => a - b);
}

// Builds a new, smaller PDF containing only the chosen pages — used so
// printing or sending "just page 3" doesn't mean handling the whole manual.
async function extractPdfPageSubset(bytes, pageIndices) {
  const src = await PDFLib.PDFDocument.load(bytes);
  const out = await PDFLib.PDFDocument.create();
  const copied = await out.copyPages(src, pageIndices);
  copied.forEach((p) => out.addPage(p));
  return out.save();
}

// Combines one or more scanned photos into a single multi-page PDF, one
// photo per page, each page sized to match that photo so nothing gets
// cropped or stretched.
async function buildPdfFromImages(images) {
  const out = await PDFLib.PDFDocument.create();
  for (const img of images) {
    const bytes = await img.blob.arrayBuffer();
    const embedded = img.blob.type === 'image/png' ? await out.embedPng(bytes) : await out.embedJpg(bytes);
    const page = out.addPage([embedded.width, embedded.height]);
    page.drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height });
  }
  return out.save();
}

// Lays out one incident report as a clean, printable PDF — same fields in
// the same order as the digital form, with any collected signatures
// embedded as images at the bottom. This is what "Print" and "Send" on an
// incident report actually generate.
// Lays out one incident report as a clean, printable PDF — same nine
// sections, same order, as both the paper form and the digital one. Only
// sections that actually have data get printed (e.g. Section 4/Medical
// Treatment is skipped entirely if no injury was recorded), same as how
// someone filling out the paper form would leave inapplicable sections
// blank rather than write "N/A" through pages of boxes.
async function buildIncidentReportPdf(record) {
  const doc = await PDFLib.PDFDocument.create();
  const font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
  const bold = await doc.embedFont(PDFLib.StandardFonts.HelveticaBold);
  const pageWidth = 612, pageHeight = 792, margin = 50;
  let page = doc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const ensureSpace = (needed) => {
    if (y - needed < margin) {
      page = doc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
  };
  const wrapText = (text, size, maxWidth, useFont) => {
    const words = String(text || '—').split(/\s+/);
    const lines = [];
    let line = '';
    words.forEach((w) => {
      const test = line ? line + ' ' + w : w;
      if (useFont.widthOfTextAtSize(test, size) > maxWidth && line) {
        lines.push(line);
        line = w;
      } else {
        line = test;
      }
    });
    if (line) lines.push(line);
    return lines;
  };
  const drawField = (label, value) => {
    if (!value) return;
    ensureSpace(30);
    page.drawText(label.toUpperCase(), { x: margin, y, size: 8, font: bold, color: PDFLib.rgb(0.4, 0.4, 0.4) });
    y -= 12;
    wrapText(value, 11, pageWidth - margin * 2, font).forEach((line) => {
      ensureSpace(14);
      page.drawText(line, { x: margin, y, size: 11, font, color: PDFLib.rgb(0, 0, 0) });
      y -= 14;
    });
    y -= 8;
  };
  const drawChecks = (label, arr, other) => {
    if (!arr || arr.length === 0) return;
    drawField(label, arr.join(', ') + (other ? ` (${other})` : ''));
  };
  const drawHeading = (text) => {
    ensureSpace(26);
    y -= 6;
    page.drawText(text.toUpperCase(), { x: margin, y, size: 12, font: bold });
    y -= 6;
    page.drawLine({ start: { x: margin, y }, end: { x: pageWidth - margin, y }, thickness: 1, color: PDFLib.rgb(0.75, 0.75, 0.75) });
    y -= 14;
  };

  page.drawText('INCIDENT INVESTIGATION REPORT', { x: margin, y, size: 18, font: bold });
  y -= 22;
  page.drawText('Harder Contracting Ltd.', { x: margin, y, size: 10, font, color: PDFLib.rgb(0.4, 0.4, 0.4) });
  y -= 24;

  drawHeading('1-2. Employee & Employment Info');
  const pdfEmployees = incidentReportEmployees(record);
  pdfEmployees.forEach((emp, idx) => {
    if (pdfEmployees.length > 1) drawField('Person', String(idx + 1));
    drawField('Name', [emp.firstName, emp.initial, emp.lastName].filter(Boolean).join(' '));
    drawField('Equipment Operator / Equipment #', [emp.equipmentOperator, emp.equipmentNum].filter(Boolean).join(' / '));
    drawField('Company', emp.companyName);
    drawField('Department', emp.department);
    drawField('Occupation', emp.occupation);
    drawField('Supervisor', emp.supervisor);
  });

  drawHeading('3. Details of Incident');
  drawField('Exact Location', record.exactLocation);
  drawChecks('Location Category', record.locationCategories);
  drawField('Date/Time of Occurrence', `${record.dateOfOccurrence || ''} ${record.timeOfOccurrence || ''}`);
  drawField('Date/Time Reported', `${record.dateReported || ''} ${record.timeReported || ''}`);
  drawChecks('Type', record.incidentTypes, record.incidentTypeOther);
  drawChecks('Injury/Illness', record.injuryIllness);
  drawField('Body Part(s) Injured', record.bodyPartsInjured);
  drawField('Injury Description', record.injuryDescription);

  if (record.injuryIllness && record.injuryIllness.length > 0) {
    drawHeading('4. Medical Treatment Information');
    drawField('First Aid Attendant', record.firstAidAttendant);
    drawField('Incident Forms Filled Out', record.incidentFormsFilledOut);
    drawField('Level of First Aid', record.levelOfFirstAid);
    drawField('Type of First Aid Administered', record.typeOfFirstAid);
    drawField('Clinic/Hospital', record.clinicHospital);
    drawField('Attending Physician/Paramedic', record.attendingPhysician);
    drawField('Attending Police Officer', record.attendingPoliceOfficer);
  }

  if (record.incidentTypes && record.incidentTypes.includes('Property Damage')) {
    drawHeading('5. Property Damage');
    drawField('Property Damaged', record.propertyDamaged);
    drawField('Estimated Cost of Damage', record.estimatedCostOfDamage);
    drawField('Description', record.damagedPropertyDescription);
  }

  drawHeading('6. Witness Information');
  drawField('Witnesses', record.witnesses);
  drawField('Statement(s) Provided', record.witnessStatementProvided);

  drawHeading('7. Incident Information');
  drawChecks('Type of Occurrence', record.occurrenceTypes, record.occurrenceTypeOther);
  drawChecks('Contact With', record.contactWith, record.contactWithOther);
  drawField('Sequence of Events', record.sequenceDescription);
  drawField('Potential Consequence (Near Miss)', record.potentialConsequence);
  drawField('Diagram/Picture Attached', record.diagramAttached);
  drawChecks('7.a Unsafe Acts', record.unsafeActs, record.unsafeActsOther);
  drawField('Safety Device Made Inoperable', record.safetyDeviceInoperable);
  drawField('Substance Suspicion', record.substanceSuspicion);
  drawField('Operations Manager Notified', record.operationsManagerNotified);
  drawChecks('7.b Unsafe Conditions', record.unsafeConditions, record.unsafeConditionsOther);
  drawChecks('7.c Personal Factors', record.personalFactors, record.personalFactorsOther);
  drawChecks('7.c Job Factors', record.jobFactors, record.jobFactorsOther);

  drawHeading('8. Root Causes');
  drawChecks('Root Causes', record.rootCauses);

  drawHeading('9. Prevention');
  drawChecks('Prevention', record.prevention, record.preventionOther);
  drawField('Actions Taken to Prevent Recurrence', record.recurrenceActions);

  if (record.signatures && record.signatures.length > 0) {
    drawHeading('Signatures');
    for (const sig of record.signatures) {
      ensureSpace(30);
      page.drawText(`${sig.name}${sig.role ? ' — ' + sig.role : ''}`, { x: margin, y, size: 10, font: bold });
      y -= 14;
      if (sig.dataUrl) {
        try {
          const imgBytes = await (await fetch(sig.dataUrl)).arrayBuffer();
          const img = await doc.embedPng(imgBytes);
          const w = 160, h = (img.height / img.width) * 160;
          ensureSpace(h + 10);
          page.drawImage(img, { x: margin, y: y - h, width: w, height: h });
          y -= h + 6;
        } catch (e) { /* skip a broken signature image rather than fail the whole PDF */ }
      }
      page.drawText(`Signed: ${sig.signedAt ? new Date(sig.signedAt).toLocaleString(undefined, { timeZone: APP_TZ }) : ''}`, { x: margin, y, size: 8, font, color: PDFLib.rgb(0.4, 0.4, 0.4) });
      y -= 20;
    }
  }

  return doc.save();
}


// Prints via a hidden iframe rather than opening a new tab — works for
// both PDFs and plain images, and doesn't leave a stray tab behind.
function printBytes(bytes, mimeType) {
  const blob = new Blob([bytes], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const iframe = document.createElement('iframe');
  iframe.style.display = 'none';
  iframe.src = url;
  document.body.appendChild(iframe);
  iframe.onload = () => {
    try { iframe.contentWindow.focus(); iframe.contentWindow.print(); } catch (e) { /* best effort */ }
    setTimeout(() => { document.body.removeChild(iframe); URL.revokeObjectURL(url); }, 60000);
  };
}

// Hands the file to the device's own share sheet (Messages, email, WhatsApp,
// AirDrop, whatever's installed) when that's supported; otherwise falls
// back to a normal download so it can still be shared manually.
async function shareBytes(bytes, fileName, mimeType, title) {
  const blob = new Blob([bytes], { type: mimeType });
  const file = new File([blob], fileName, { type: mimeType });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return; // they cancelled the share sheet — not an error
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

// Shares a plain link (not a file) via the device's share sheet when
// available; otherwise copies it to the clipboard so it can be pasted into
// a text or email manually.
async function shareLink(url, title, text) {
  if (navigator.share) {
    try {
      await navigator.share({ url, title, text });
      return 'shared';
    } catch (e) {
      if (e.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return 'copied';
  } catch (e) {
    return 'unavailable';
  }
}

// Every save to these paths is a full read-modify-write of the whole list —
// safe ONLY if the local copy is guaranteed complete first. If anyone's
// phone writes before Firebase has finished syncing the real data down to
// it, this silently overwrites everything else with whatever little that
// phone had loaded. This check catches that specific failure mode before it
// can happen again: compare against a fresh, guaranteed-current read of the
// server, and refuse to write if the new list is suspiciously smaller than
// what's actually there right now. A single legitimate delete is still
// allowed through; a mass unexplained drop is not.
async function safeToOverwrite(path, nextArray) {
  try {
    const snap = await firebase.database().ref(path).once('value');
    const serverArray = snap.val() || [];
    if (nextArray.length < serverArray.length - 2) {
      return { ok: false, serverCount: serverArray.length, nextCount: nextArray.length };
    }
    return { ok: true };
  } catch (e) {
    // Can't verify right now (offline, etc.) — don't block a genuine
    // offline save over this; the real protection is the check itself
    // succeeding whenever there's a connection to check against.
    return { ok: true };
  }
}

async function saveOrders(orders) {
  // No try/catch here — persistOrders (the caller) needs to see failures
  // so it can retry and warn the user instead of silently losing the save.
  await firebase.database().ref('orders').set(stripUndefined(orders));
}

// --- New per-record work order storage (Firebase restructuring) ---
async function saveOrderRecord(order) {
  const ref = firebase.database().ref('workOrders/' + order.id);
  await ref.set(stripUndefined(order));
  // Read back immediately to confirm the write genuinely landed, not just
  // that the call didn't throw — catches any gap between those two
  // silently, right when it happens, instead of only showing up later as
  // a missing entry with no explanation.
  const check = await ref.once('value');
  if (!check.exists()) {
    throw new Error('Write appeared to succeed but the order is not actually readable at workOrders/' + order.id);
  }
}
async function patchOrderRecord(orderId, patch) {
  await firebase.database().ref('workOrders/' + orderId).update(stripUndefined(patch));
}
async function deleteOrderRecord(orderId) {
  await firebase.database().ref('workOrders/' + orderId).remove();
}
// A handful of operations genuinely touch several orders in one save (bulk
// checklist translation, auto-creating several orders from failed
// inspection items) — this does that as one atomic multi-path update
// rather than one write per order, same idea as the migration below.
async function bulkSaveOrderRecords(ordersArray) {
  const updates = {};
  ordersArray.forEach((o) => { updates[o.id] = stripUndefined(o); });
  await firebase.database().ref('workOrders').update(updates);
}

// Generic version of the same migration logic — copies any array-based
// collection into a per-record collection at a new path, verifying every
// entry afterward, without touching or deleting the original. Every
// collection-specific migrateXToPerRecord function below is just this,
// called with that collection's own path names and a label for the
// result message — so the actual copy-and-verify logic only has to be
// right in one place, not re-typed correctly for every collection.
async function migrateArrayCollectionToPerRecord(oldPath, newPath, itemLabel) {
  const db = firebase.database();
  const oldSnap = await db.ref(oldPath).once('value');
  const oldEntries = oldSnap.val() || [];
  if (!Array.isArray(oldEntries) || oldEntries.length === 0) {
    return { ok: true, migrated: 0, note: `No ${itemLabel} found to migrate.` };
  }
  const missingId = oldEntries.filter((e) => !e || !e.id);
  if (missingId.length > 0) {
    return { ok: false, migrated: 0, note: `${missingId.length} ${itemLabel} have no id and can't be safely migrated — stopped before writing anything.` };
  }
  const updates = {};
  oldEntries.forEach((entry) => { updates[entry.id] = stripUndefined(entry); });
  await db.ref(newPath).update(updates);
  const checkSnap = await db.ref(newPath).once('value');
  const checkVal = checkSnap.val() || {};
  const mismatches = oldEntries.filter((e) => JSON.stringify(checkVal[e.id]) !== JSON.stringify(stripUndefined(e)));
  const checkCount = Object.keys(checkVal).length;
  return {
    ok: mismatches.length === 0 && checkCount >= oldEntries.length,
    migrated: checkCount,
    expectedCount: oldEntries.length,
    mismatchCount: mismatches.length,
    note: mismatches.length === 0
      ? `Migrated and verified ${checkCount} ${itemLabel}. The original '${oldPath}' data is untouched.`
      : `${mismatches.length} of ${oldEntries.length} ${itemLabel} didn't verify correctly — nothing was deleted, safe to investigate before proceeding.`,
  };
}
// Self-healing check used right before each per-record listener attaches
// — guarantees the new collection is populated before the app ever
// treats it as the live source, whether or not anyone ran the migration
// button manually first. Safe to run redundantly on multiple devices at
// once, since the underlying migration is itself idempotent.
async function selfHealMigration(oldPath, newPath, itemLabel) {
  // Runs before a list starts loading. It used to download the WHOLE new list just to
  // check it exists (a second full download on every open) and, on a weak signal,
  // could wait forever so the list never started. Now: skipped once it has passed on
  // this device, only reads one record, and never holds things up more than 4 s.
  const doneKey = 'selfHealDone_' + newPath;
  try { if (localStorage.getItem(doneKey) === '1') return; } catch (e) { /* ignore */ }
  if (isLowData()) return; // low data mode only reads; migrations are for other devices
  const check = (async () => {
    const db = firebase.database();
    const newSnap = await db.ref(newPath).limitToFirst(1).once('value');
    if (!newSnap.exists()) {
      const oldSnap = await db.ref(oldPath).once('value');
      const oldVal = oldSnap.val();
      if (Array.isArray(oldVal) && oldVal.length > 0) {
        await migrateArrayCollectionToPerRecord(oldPath, newPath, itemLabel);
      }
    }
    try { localStorage.setItem(doneKey, '1'); } catch (e) { /* ignore */ }
  })();
  check.catch(() => {});
  await Promise.race([check.catch(() => {}), new Promise((resolve) => setTimeout(resolve, 4000))]);
}

async function migrateOrdersToPerRecord() {
  return migrateArrayCollectionToPerRecord('orders', 'workOrders', 'work orders');
}

// --- New per-record production shift storage (Firebase restructuring) ---
async function saveProductionShiftRecord(shift) {
  await firebase.database().ref('productionShiftRecords/' + shift.id).set(stripUndefined(shift));
}
async function patchProductionShiftRecord(shiftId, patch) {
  await updateIfExists('productionShiftRecords/' + shiftId, patch);
}
async function deleteProductionShiftRecord(shiftId) {
  await firebase.database().ref('productionShiftRecords/' + shiftId).remove();
}
async function migrateProductionShiftsToPerRecord() {
  return migrateArrayCollectionToPerRecord('productionShifts', 'productionShiftRecords', 'production shifts');
}

// --- New per-record driver log storage (Firebase restructuring) ---
async function saveDriverLogRecord(log) {
  await firebase.database().ref('driverLogRecords/' + log.id).set(stripUndefined(log));
}
async function patchDriverLogRecord(logId, patch) {
  await updateIfExists('driverLogRecords/' + logId, patch);
}
async function deleteDriverLogRecord(logId) {
  await firebase.database().ref('driverLogRecords/' + logId).remove();
}
async function bulkSaveDriverLogRecords(logsArray) {
  const updates = {};
  logsArray.forEach((l) => { updates[l.id] = stripUndefined(l); });
  await firebase.database().ref('driverLogRecords').update(updates);
}
async function migrateDriverLogsToPerRecord() {
  return migrateArrayCollectionToPerRecord('driverLogs', 'driverLogRecords', 'driver logs');
}

// --- New per-record pre-trip inspection storage (Firebase restructuring) ---
async function saveInspectionRecord(inspection) {
  await firebase.database().ref('inspectionRecords/' + inspection.id).set(stripUndefined(inspection));
}
async function deleteInspectionRecord(inspectionId) {
  await firebase.database().ref('inspectionRecords/' + inspectionId).remove();
}
async function migratePreTripInspectionsToPerRecord() {
  return migrateArrayCollectionToPerRecord('preTripInspections', 'inspectionRecords', 'pre-trip inspections');
}

// --- New per-record storage for the remaining collections (Firebase restructuring) ---
// --- Custom machine icon overrides — lets an admin replace the default
// emoji/SVG for a machine type with a real uploaded photo (background
// removed beforehand), without needing a code change each time. Stored by
// type slug (e.g. 'buncher'), reusing the mapImages/ storage path since
// that's the one already confirmed to have working Storage rules.
async function saveMachineIconOverride(type, url) {
  await firebase.database().ref('machineIconOverrides/' + type).set(url);
}
async function deleteMachineIconOverride(type) {
  await firebase.database().ref('machineIconOverrides/' + type).remove();
}

// --- Per-unit icon overrides — more specific than the per-type ones
// above: lets B1 and B2 (both bunchers) have two different photos, not
// just one shared photo for every buncher. Keyed by unit slug the same
// way unitTypes is, so it stays consistent if a unit ever gets renamed.
async function saveUnitIconOverride(unitSlug, url) {
  await firebase.database().ref('unitIconOverrides/' + unitSlug).set(url);
}
async function deleteUnitIconOverride(unitSlug) {
  await firebase.database().ref('unitIconOverrides/' + unitSlug).remove();
}

async function saveMapRecord(map) {
  await firebase.database().ref('mapRecords/' + map.id).set(stripUndefined(map));
}
async function patchMapRecord(mapId, patch) {
  await firebase.database().ref('mapRecords/' + mapId).update(stripUndefined(patch));
}
async function deleteMapRecord(mapId) {
  await firebase.database().ref('mapRecords/' + mapId).remove();
}
// setMapAsDefault touches every map at once (clearing isDefault on all
// others) — one atomic multi-path update rather than one write per map.
async function bulkPatchMapRecords(patchesById) {
  const updates = {};
  Object.keys(patchesById).forEach((id) => {
    Object.keys(patchesById[id]).forEach((field) => {
      updates[`mapRecords/${id}/${field}`] = patchesById[id][field];
    });
  });
  await firebase.database().ref().update(stripUndefined(updates));
}
// Matches Harder Contracting's paper "Monthly Vehicle Inspection Report"
// exactly — same item wording, same OK / N/A / Not OK columns, same
// Action Required/Comments column (kept always available per item, since
// the paper form has comments written next to OK'd items too, not just
// flagged ones).
const VEHICLE_INSPECTION_ITEMS = [
  'Check Oil Level',
  'Check Fire Extinguisher Level',
  'Inspect First Aid Kit',
  'Portable Spill Kit',
  'Emergency Response Phone List',
  'Is Phone, 2-way, etc. Operational?',
  'Is Vehicle Clean and Organized?',
  'Are all Lights in Working Order? Head Lights, Brake Lights, Back Up Lights, etc.',
  'Check for Road Side Flare Kit',
  'Check for WHMIS Labelling',
  'Check for Axe and Shovel (prior to Nov.1)',
  'Check insurance/registration/CVIP',
];
// Matches Harder Contracting's paper "Machine Inspection Report" — OK vs
// Action Required per item, same two-way shape as the yard form, so this
// reuses InspectionItemRow rather than a new component.
const EQUIPMENT_INSPECTION_ITEMS = [
  'Inspect for oil leaks',
  'Inspect hoses for wear and possible bursting points',
  'Check first aid kit',
  'Check fire extinguisher levels',
  'Inspect screens and guards',
  'Inspect for clean walkways on machine',
  'Make sure all lights are operational',
  'Check operator is wearing proper PPE',
  'Inspect for clean cab',
  'Inspect for damaged, cracked, or dirty glass and windows',
  'Check communication equipment is functional',
  'Check for emergency response phone list',
  'Observe machine is operating safely',
  'Check for spill kit/spill bag',
];
// Custom display order for inspection checklists — lets the safety
// coordinator long-press and drag items into whatever order makes sense
// on the ground, without touching what each item actually IS. Only the
// DISPLAY order changes; a reordered item keeps its original canonical
// index (its position in VEHICLE_INSPECTION_ITEMS / EQUIPMENT_INSPECTION_
// ITEMS / a YARD_INSPECTION_SECTIONS section) forever, and that canonical
// index is what an inspection record's answer gets keyed by — so
// reordering the checklist never breaks how an already-submitted
// inspection reads back, and adding a brand new item later is safe too
// (it just lands at the end of the display order until someone drags it
// somewhere else).
const identityOrder = (n) => Array.from({ length: n }, (_, i) => i);
function effectiveItemOrder(savedOrder, itemCount) {
  const valid = (savedOrder || []).filter((i) => Number.isInteger(i) && i >= 0 && i < itemCount);
  const seen = new Set(valid);
  const missing = identityOrder(itemCount).filter((i) => !seen.has(i));
  return [...valid, ...missing];
}
// All three checklists' custom orders live under one Firebase node:
// { vehicle: [canonical indices...], equipment: [...], yard: { 0: [...], 1: [...], ... } }
// (yard is keyed by section index, since its items are grouped by section
// and reordering only happens within a section, not across them).
async function saveInspectionItemOrder(type, order) {
  await firebase.database().ref('inspectionChecklistOrder/' + type).set(order);
}
async function saveYardInspectionItemOrder(sectionIdx, order) {
  await firebase.database().ref('inspectionChecklistOrder/yard/' + sectionIdx).set(order);
}
// Custom display order for the Documents folder's categories — long-
// press and drag directly on the collapsed list, same mechanism as the
// checklist reordering above, just keyed by category name instead of a
// numeric index since there's no fixed canonical position to preserve
// here (nothing else reads these by position).
async function saveSafetyCategoryOrder(order) {
  await firebase.database().ref('safetyCategoryOrder').set(order);
}
// Same idea, one level up — the order of the Safety page's top-level
// accordion sections themselves (Documents, Job Hazards, Training
// Courses, etc.), reusing effectiveCategoryOrder below since it's the
// same "ordered list of string keys" shape.
async function saveSafetyAccordionOrder(order) {
  await firebase.database().ref('safetyAccordionOrder').set(order);
}
function effectiveCategoryOrder(saved, allCategories) {
  const valid = (saved || []).filter((c) => allCategories.includes(c));
  const seen = new Set(valid);
  const missing = allCategories.filter((c) => !seen.has(c));
  return [...valid, ...missing];
}
// Whether a submitted inspection record has anything flagged Req. Att. /
// Not OK — used to highlight that record, and the unit/site "folder" it
// lives under, in orange so it's impossible to miss in the list.
function inspectionRecordNeedsAttention(record) {
  if (!record || !record.items) return false;
  return Object.values(record.items).some((v) => v && (v.status === 'reqAtt' || v.status === 'notOk'));
}

// and safety/committee meeting minutes, organized by category. Visible to
// everyone (crew included); adding or removing entries is gated to admins
// in the UI. Files themselves live in Firebase Storage under safetyDocs/,
// this record just holds the metadata + download URL.
async function saveDriverDocumentRecord(doc) {
  await firebase.database().ref('driverDocumentRecords/' + doc.id).set(stripUndefined(doc));
}
async function deleteDriverDocumentRecord(docId) {
  await firebase.database().ref('driverDocumentRecords/' + docId).remove();
}
async function saveSafetyDocRecord(doc) {
  await firebase.database().ref('safetyDocRecords/' + doc.id).set(stripUndefined(doc));
}
async function deleteSafetyDocRecord(docId) {
  await firebase.database().ref('safetyDocRecords/' + docId).remove();
}
// Safety inspections (yard, and eventually vehicle/equipment/fuel tank) —
// each submission is a standalone dated record, never edited in place after
// the fact (only a review sign-off gets added later), so these are simple
// save/delete per-record functions, same shape as safety docs above.
async function saveSafetyInspectionRecord(record) {
  await firebase.database().ref('safetyInspectionRecords/' + record.id).set(stripUndefined(record));
}
async function deleteSafetyInspectionRecord(recordId) {
  await firebase.database().ref('safetyInspectionRecords/' + recordId).remove();
}
// WHMIS/TDG training quiz results — one record per worker per course
// attempt (a retake creates a new record rather than overwriting, so a
// full attempt history is kept; admins only need the latest pass).
async function saveTrainingMatrixRecord(record) {
  await firebase.database().ref('trainingMatrixRecords/' + record.id).set(stripUndefined(record));
}
async function deleteTrainingMatrixRecord(recordId) {
  await firebase.database().ref('trainingMatrixRecords/' + recordId).remove();
}

async function saveTrainingRecord(record) {
  await firebase.database().ref('trainingRecords/' + record.id).set(stripUndefined(record));
}
async function deleteTrainingRecord(recordId) {
  await firebase.database().ref('trainingRecords/' + recordId).remove();
}
// Incident/near-miss/accident reports — unlike inspections, these get
// signatures ADDED over time as people become available (the reporter
// signs immediately, an investigator or an involved party may sign days
// later), so this is a full save (not just save-on-create) — the record
// gets re-saved each time a signature is appended.
async function saveIncidentReportRecord(record) {
  await firebase.database().ref('incidentReportRecords/' + record.id).set(stripUndefined(record));
}
async function deleteIncidentReportRecord(recordId) {
  await firebase.database().ref('incidentReportRecords/' + recordId).remove();
}
async function migrateMapsToPerRecord() {
  return migrateArrayCollectionToPerRecord('maps', 'mapRecords', 'maps');
}

async function saveMapPinRecord(pin) {
  await firebase.database().ref('mapPinRecords/' + pin.id).set(stripUndefined(pin));
}
async function patchMapPinRecord(pinId, patch) {
  await firebase.database().ref('mapPinRecords/' + pinId).update(stripUndefined(patch));
}
async function deleteMapPinRecord(pinId) {
  await firebase.database().ref('mapPinRecords/' + pinId).remove();
}
async function migrateMapPinsToPerRecord() {
  return migrateArrayCollectionToPerRecord('mapPins', 'mapPinRecords', 'map pins');
}

async function saveMapLineRecord(line) {
  await firebase.database().ref('mapLineRecords/' + line.id).set(stripUndefined(line));
}
async function patchMapLineRecord(lineId, patch) {
  await firebase.database().ref('mapLineRecords/' + lineId).update(stripUndefined(patch));
}
async function deleteMapLineRecord(lineId) {
  await firebase.database().ref('mapLineRecords/' + lineId).remove();
}
async function migrateMapLinesToPerRecord() {
  return migrateArrayCollectionToPerRecord('mapLines', 'mapLineRecords', 'map lines');
}

async function saveMachineTrackRecord(track) {
  await firebase.database().ref('machineTrackRecords/' + track.id).set(stripUndefined(track));
}
async function patchMachineTrackRecord(trackId, patch) {
  await firebase.database().ref('machineTrackRecords/' + trackId).update(stripUndefined(patch));
}
// A track's id is the id of the shift it belongs to. That lets a device that
// has downloaded no tracks (everyone except admins) still close its own track
// at clock-out without loading anything: it just checks that one small spot.
// Tracks created before this change have random ids, so if the shift-id spot
// is empty a one-off search finds the old one (rare, and only for tracks that
// were already open when this went live). If the device is offline and can't
// tell, it assumes the normal case and queues the close like any other write.
async function closeOpenTrackForShift(shiftId, endedAt, waitMs = 2500) {
  const db = firebase.database();
  let known = null; // true: track exists at the shift id, false: it doesn't, null: couldn't tell
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    // Offline: don't wait on a network check — assume the normal case and queue the close.
    await queueWrite('machineTracks', { kind: 'patch', entryId: shiftId, patch: { endedAt } });
    return;
  }
  try {
    known = await Promise.race([
      db.ref('machineTrackRecords/' + shiftId + '/machine').once('value').then((snap) => snap.exists()),
      new Promise((resolve) => setTimeout(() => resolve(null), waitMs)),
    ]);
  } catch (e) {
    known = null;
  }
  let trackId = shiftId;
  if (known === false) {
    trackId = null;
    try {
      // Bounded on purpose: an unindexed orderByChild would make this phone download
      // EVERY track ever recorded. Track ids start with their creation time, and an
      // old-style track was created right when its shift began, so look only at the
      // few tracks created from that moment on.
      const snap = await Promise.race([
        db.ref('machineTrackRecords').orderByKey().startAt(String(shiftId).slice(0, 8)).limitToFirst(25).once('value'),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 4000)),
      ]);
      const found = Object.values(snap.val() || {}).find((t) => t && t.id && t.shiftId === shiftId && !t.endedAt);
      trackId = found ? found.id : null;
    } catch (e) {
      trackId = null;
    }
  }
  if (!trackId) return;
  await queueWrite('machineTracks', { kind: 'patch', entryId: trackId, patch: { endedAt } });
}
async function migrateMachineTracksToPerRecord() {
  return migrateArrayCollectionToPerRecord('machineTracks', 'machineTrackRecords', 'machine tracks');
}

async function saveHighwayLocationRecord(loc) {
  await firebase.database().ref('highwayLocationRecords/' + loc.id).set(stripUndefined(loc));
}
async function deleteHighwayLocationRecord(locationId) {
  await firebase.database().ref('highwayLocationRecords/' + locationId).remove();
}
async function migrateHighwayLocationsToPerRecord() {
  return migrateArrayCollectionToPerRecord('highwayLocations', 'highwayLocationRecords', 'highway locations');
}

// --- Highway Map lines — brand new, built per-record from the start ---
async function saveHighwayLineRecord(line) {
  await firebase.database().ref('highwayLineRecords/' + line.id).set(stripUndefined(line));
}
async function patchHighwayLineRecord(lineId, patch) {
  await firebase.database().ref('highwayLineRecords/' + lineId).update(stripUndefined(patch));
}
async function deleteHighwayLineRecord(lineId) {
  await firebase.database().ref('highwayLineRecords/' + lineId).remove();
}

async function saveTemplates(templates) {
  await firebase.database().ref('templates').set(stripUndefined(templates));
}
async function saveBlocksList(blocks) {
  await firebase.database().ref('blocks').set(blocks);
}
async function saveProductionSettingsRecord(settings) {
  await firebase.database().ref('productionTimesheetSettings').set(settings);
}

async function savePins(pins) {
  await firebase.database().ref('pins').set(pins);
}

async function saveAdmins(admins) {
  try { await firebase.database().ref('admins').set(admins); } catch (e) { console.error('save admins failed', e); }
}

async function saveTimesheets(timesheets) {
  // No try/catch here — persistTimesheets (the caller) needs to see failures
  // so it can retry and warn the user instead of silently losing the save.
  await firebase.database().ref('timesheets').set(stripUndefined(timesheets));
}

// --- New per-record timesheet storage (Firebase restructuring, step 1) ---
// Each entry will eventually live at timesheetEntries/{entry.id} instead
// of the whole crew sharing one array under 'timesheets' — so two people
// clocking in around the same moment can never silently overwrite each
// other's entry, which the current array-based approach can't fully rule
// out. Nothing in the app reads from timesheetEntries yet; these
// functions exist so a verified migration can run safely before any
// live behavior actually switches over.
// An edit to a record that no longer exists must do nothing — a bare update() would
// quietly re-create it as a stub holding only the edited fields (no name, no machine).
async function updateIfExists(path, patch) {
  const ref = firebase.database().ref(path);
  const snap = await ref.once('value');
  if (!snap.exists()) return;
  await ref.update(stripUndefined(patch));
}
async function saveTimesheetEntryRecord(entry) {
  await firebase.database().ref('timesheetEntries/' + entry.id).set(stripUndefined(entry));
}
async function patchTimesheetEntryRecord(entryId, patch) {
  await updateIfExists('timesheetEntries/' + entryId, patch);
}
async function deleteTimesheetEntryRecord(entryId) {
  await firebase.database().ref('timesheetEntries/' + entryId).remove();
}

// --- Offline-safe write queue, covering every collection in the app ---
// This crew works from sites with genuinely bad signal, so a save can't
// be allowed to just quietly vanish if the connection drops before it
// reaches Firebase — and that's true for a work order or a map pin just
// as much as it's true for a clock-out. Every write, everywhere in the
// app, goes into this one shared queue — backed by localStorage, not
// React state — BEFORE it's attempted. If the attempt fails (or the app
// gets closed mid-attempt), the write stays queued and gets retried
// automatically the next time the app opens, the moment connectivity
// comes back, or on the periodic safety-net check, until it actually
// confirms. The underlying Firebase operations (set/update/remove) are
// already safe to repeat if a retry happens to succeed on the server
// after all, so there's no special de-duplication needed beyond that.
//
// Filled in directly here — every function referenced below uses a
// hoisted `function` declaration, so each one is already available at
// this point regardless of where it's actually defined further down in
// the file.
const OFFLINE_QUEUE_HANDLERS = {
  timesheets: { save: saveTimesheetEntryRecord, patch: patchTimesheetEntryRecord, delete: deleteTimesheetEntryRecord },
  orders: { save: saveOrderRecord, patch: patchOrderRecord, delete: deleteOrderRecord, bulkSave: bulkSaveOrderRecords },
  productionShifts: { save: saveProductionShiftRecord, patch: patchProductionShiftRecord, delete: deleteProductionShiftRecord },
  driverLogs: { save: saveDriverLogRecord, patch: patchDriverLogRecord, delete: deleteDriverLogRecord, bulkSave: bulkSaveDriverLogRecords },
  preTripInspections: { save: saveInspectionRecord, delete: deleteInspectionRecord },
  maps: { save: saveMapRecord, patch: patchMapRecord, delete: deleteMapRecord, bulkPatch: bulkPatchMapRecords },
  safetyDocs: { save: saveSafetyDocRecord, delete: deleteSafetyDocRecord },
  safetyInspections: { save: saveSafetyInspectionRecord, delete: deleteSafetyInspectionRecord },
  trainingRecords: { save: saveTrainingRecord, delete: deleteTrainingRecord },
  trainingMatrix: { save: saveTrainingMatrixRecord, delete: deleteTrainingMatrixRecord },
  incidentReports: { save: saveIncidentReportRecord, delete: deleteIncidentReportRecord },
  mapPins: { save: saveMapPinRecord, patch: patchMapPinRecord, delete: deleteMapPinRecord },
  mapLines: { save: saveMapLineRecord, patch: patchMapLineRecord, delete: deleteMapLineRecord },
  machineTracks: { save: saveMachineTrackRecord, patch: patchMachineTrackRecord },
  highwayLocations: { save: saveHighwayLocationRecord, delete: deleteHighwayLocationRecord },
  highwayLines: { save: saveHighwayLineRecord, patch: patchHighwayLineRecord, delete: deleteHighwayLineRecord },
  meta: { setWhole: saveMeta },
  fuelTankExtraUnits: { setWhole: saveFuelTankExtraUnits },
  fuelTankReminderSettings: { setWhole: saveFuelTankReminderSettings },
  fuelTankSubcontractors: { setWhole: saveFuelTankSubcontractors },
  templates: { setWhole: saveTemplates },
  pins: { setWhole: savePins },
  blocks: { setWhole: saveBlocksList },
  productionSettings: { setWhole: saveProductionSettingsRecord },
};

function loadPendingWrites() {
  return cacheGet('pendingWrites', []);
}
function savePendingWrites(queue) {
  cacheSet('pendingWrites', queue);
  try { window.dispatchEvent(new Event('pendingwrites')); } catch (e) { /* ignore */ }
}
// Firebase .once() never fails on a weak or missing signal; it just waits. This gives any such wait a time
// limit so the caller's offline fallback (the catch) runs instead of the screen sitting dead.
// A person's own recent records, read straight from the server (not from this phone's saved copy).
// Used to double-check whether they are already clocked in. Rejects if the server doesn't answer in `ms`.
async function fetchPersonRecords(collection, field, person, ms) {
  const base = firebase.database().ref(collection);
  const snap = await withTimeout(lowDataPersonRef(base, field, person).once('value'), ms || 6000);
  const out = [];
  snap.forEach((c) => { const v = c.val(); if (v && v[field] === person) out.push(v); });
  return out;
}
// Folds server records into this phone's list: adds ones the phone doesn't have, and fixes ones the phone
// still thinks are open but the server shows as ended. Unsent changes on this phone are applied on top.
function mergeFetchedRecords(prev, fetched, collection, endField) {
  if (!fetched || !fetched.length) return prev;
  let changed = false;
  const out = prev.slice();
  fetched.forEach((f) => {
    const i = out.findIndex((x) => x.id === f.id);
    if (i < 0) {
      const m = applyPendingWrites(collection, [f])[0];
      if (m) { out.push(m); changed = true; }
    } else if (!out[i][endField] && f[endField]) {
      const m = applyPendingWrites(collection, [f])[0];
      if (m) { out[i] = m; changed = true; }
    }
  });
  return changed ? out : prev;
}
// A shift still open after this many hours was almost certainly forgotten.
const STALE_OPEN_HOURS = 16;
function hoursOpenSince(iso) { return iso ? (Date.now() - new Date(iso).getTime()) / 3600000 : 0; }

function withTimeout(promise, ms) {
  return Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
}
async function queueWrite(collection, op) {
  const queue = loadPendingWrites();
  queue.push({ ...op, collection, qid: uid() });
  savePendingWrites(queue);
  // Try to send right away, but never keep the person waiting on a weak signal:
  // after a few seconds carry on — the change is safely saved on this device and
  // is retried in the background until it goes through.
  await Promise.race([
    flushPendingWrites().catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, 2500)),
  ]);
}

// Live listeners replace local state with whatever the server has — but on
// weak signal the server may not have received a just-made change yet (it's
// still sitting in the queue above). Without this, a clock-out made offline
// would "un-happen" on screen the moment the next server update arrived,
// the shift would look still open, and the person would clock out AGAIN on a
// later day — which then wins and moves the clock-out date forward. This
// lays any not-yet-confirmed changes for a collection back on top of the
// server's copy so the screen always shows what the person actually did.
function applyPendingWrites(collection, list) {
  const pending = loadPendingWrites().filter((op) => op.collection === collection);
  if (pending.length === 0) return list;
  let out = list.slice();
  for (const op of pending) {
    if (op.kind === 'save' && op.entry) {
      const i = out.findIndex((x) => x.id === op.entry.id);
      if (i >= 0) out[i] = op.entry; else out.push(op.entry);
    } else if (op.kind === 'patch') {
      out = out.map((x) => (x.id === op.entryId ? { ...x, ...op.patch } : x));
    } else if (op.kind === 'delete') {
      out = out.filter((x) => x.id !== op.entryId);
    }
  }
  return out;
}
// Safe to call anytime, as often as needed — does nothing if the queue is
// already empty, and only removes an item once its write has genuinely
// been confirmed. An item whose collection isn't recognized (shouldn't
// normally happen) is left in place rather than silently dropped, so
// nothing real ever quietly vanishes even in an unexpected case.
//
// Only ONE flush runs at a time. On weak signal a single write can take
// longer than the 15-second safety-net timer, and the old version let
// several flushes overlap — each worked from its own copy of the queue, so
// they could send the same write twice, replay an older change after a
// newer one, or save an out-of-date queue over writes added in the
// meantime (silently losing them). Now an overlapping call just waits for
// the one already running, then runs once more to catch anything added.
let flushInFlight = null;
let flushAgain = false;
function flushPendingWrites() {
  if (flushInFlight) { flushAgain = true; return flushInFlight; }
  flushInFlight = (async () => {
    try {
      do {
        flushAgain = false;
        await flushPendingWritesOnce();
      } while (flushAgain);
    } finally {
      flushInFlight = null;
    }
  })();
  return flushInFlight;
}
async function flushPendingWritesOnce() {
  const queue = loadPendingWrites();
  if (queue.length === 0) return;
  // Give any older queued item (from before ids existed) one too.
  if (queue.some((op) => !op.qid)) {
    queue.forEach((op) => { if (!op.qid) op.qid = uid(); });
    savePendingWrites(queue);
  }
  const doneIds = new Set();
  const blockedCollections = new Set();
  for (const op of queue) {
    // Once one write in a collection fails, hold the rest of that
    // collection: later writes may depend on it (a patch needs its save
    // first, a second edit must land after the first), so keep the order.
    if (blockedCollections.has(op.collection)) continue;
    const handlers = OFFLINE_QUEUE_HANDLERS[op.collection];
    if (!handlers) continue;
    try {
      // A send that gets no answer within 12 s counts as failed for now (kept in the
      // queue and retried) instead of freezing every other change behind it. Sends are
      // all "set this record / update these fields", so a retry is harmless.
      const sendWithTimeout = (p) => Promise.race([p, new Promise((_, reject) => setTimeout(() => reject(new Error('send timed out')), 12000))]);
      if (op.kind === 'save') await sendWithTimeout(handlers.save(op.entry));
      else if (op.kind === 'patch') await sendWithTimeout(handlers.patch(op.entryId, op.patch));
      else if (op.kind === 'delete') await sendWithTimeout(handlers.delete(op.entryId));
      else if (op.kind === 'bulkSave') await sendWithTimeout(handlers.bulkSave(op.entries));
      else if (op.kind === 'bulkPatch') await sendWithTimeout(handlers.bulkPatch(op.patchesById));
      else if (op.kind === 'setWhole') await sendWithTimeout(handlers.setWhole(op.value));
      doneIds.add(op.qid);
    } catch (e) {
      blockedCollections.add(op.collection);
    }
  }
  // Re-read the queue now rather than trusting the copy from before the
  // sends — anything added while those writes were in flight must survive.
  const latest = loadPendingWrites();
  savePendingWrites(latest.filter((op) => !doneIds.has(op.qid)));
}

// One-time (but safe to re-run) migration: copies every entry from the
// old array-based 'timesheets' collection into the new per-record
// 'timesheetEntries' collection, without touching or deleting the
// original — the old data stays exactly where it is as a backup. Uses a
// single atomic multi-path update rather than one write per entry, and
// verifies the result by reading everything back and comparing it
// against what was just written, rather than assuming the write
// succeeded just because the call didn't throw.
async function migrateTimesheetsToPerRecord() {
  return migrateArrayCollectionToPerRecord('timesheets', 'timesheetEntries', 'timesheet entries');
}

async function saveTimesheetSettings(settings) {
  try { await firebase.database().ref('timesheetSettings').set(settings); } catch (e) { console.error('save timesheet settings failed', e); }
}

async function saveTimesheetApprovals(approvals) {
  try { await firebase.database().ref('timesheetApprovals').set(approvals); } catch (e) { console.error('save timesheet approvals failed', e); }
}

// Firebase Authentication requires an email address, so each mechanic gets a
// made-up one behind the scenes — nobody needs to know or use this email,
// it's just how Firebase identifies their real, secure login.
// Live translation — used when a mechanic writes a note in Spanish, so it
// shows up in English on the admin side. Calls the same Cloud Run function
// used for weekly backups, just with a different (separate) secret key.
const CLOUD_FUNCTION_URL = 'https://weekly-backup-and-email-337605513419.northamerica-northeast1.run.app';
const APP_SECRET = '7606b2344e4100126f3eb1ac';

// Generate this in Firebase Console → Project Settings → Cloud Messaging →
// Web configuration → Web Push certificates → Generate key pair, then
// paste the public key string here.
const VAPID_PUBLIC_KEY = 'BD09Iyql5VZIAIC9jciUMEVOMubsNMVCPgylkuvNoPR-2ZtUc2EoFcd0fn5zWszSAFu64BlMt2CaaMV1misUMT0';

function slugForPush(name) {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

// Asks the browser for notification permission (must be called from inside
// a real tap — Safari on iOS silently ignores permission requests fired
// automatically on page load), then registers this device for push and
// saves the token so the backend knows where to send shift reminders.
async function registerPushNotifications(mechanicName) {
  try {
    if (!('Notification' in window) || !navigator.serviceWorker) return false;
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') return false;
    const reg = await navigator.serviceWorker.ready;
    const token = await firebase.messaging().getToken({ vapidKey: VAPID_PUBLIC_KEY, serviceWorkerRegistration: reg });
    if (!token) return false;
    await firebase.database().ref('pushTokens/' + slugForPush(mechanicName)).set({ token, enabled: true });
    return true;
  } catch (e) {
    console.error('push registration failed', e);
    return false;
  }
}

async function setPushEnabled(mechanicName, enabled) {
  try {
    await firebase.database().ref('pushTokens/' + slugForPush(mechanicName) + '/enabled').set(enabled);
  } catch (e) {
    console.error('save push preference failed', e);
  }
}


async function translateText(text, targetLang, timeoutMs) {
  try {
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), timeoutMs || 8000) : null;
    let res;
    try {
      res = await fetch(CLOUD_FUNCTION_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, key: APP_SECRET, targetLang: targetLang || 'en' }),
        signal: ctl ? ctl.signal : undefined,
      });
    } finally { if (timer) clearTimeout(timer); }
    if (!res.ok) return null;
    const data = await res.json();
    return data.translated || null;
  } catch (e) {
    return null; // offline or the call failed — fall back to showing the original text untranslated
  }
}

// Asks the backend to push a short notification to specific people by name
// (only those who've turned on notifications on their phone get one).
// Best-effort: if there's no signal the work order itself is still saved
// and queued reliably — this just tells people about it sooner.
async function notifyPeople(names, title, body) {
  if (!names || names.length === 0) return false;
  try {
    const res = await fetch(CLOUD_FUNCTION_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: APP_SECRET, mode: 'notifyUsers', names, title, body }),
    });
    return res.ok;
  } catch (e) {
    return false;
  }
}

function getLocalizedChecklistText(text, origLang, translations, lang, index) {
  if (origLang === lang) return text;
  const entry = Array.isArray(translations) ? translations[index] : (translations && translations[text]);
  return (entry && entry[lang]) || text;
}

function getLocalizedName(name, origLang, nameTranslations, lang) {
  if (origLang === lang) return name;
  return (nameTranslations && nameTranslations[lang]) || name;
}

// Resolves a piece of user-typed content (title, description, checklist
// item) to whatever language is currently active. `field` can be a plain
// string (older data, before this existed) or an object built by this
// feature: { text, origLang, translations: { en, es, pdt } }.
function getLocalizedText(field, lang) {
  if (!field) return '';
  if (typeof field === 'string') return field;
  if (field.origLang === lang) return field.text;
  if (field.translations && field.translations[lang]) return field.translations[lang];
  return field.text;
}

// Builds a multi-language content object at save time. Auto-translates
// between English and Spanish immediately (Google's translation service
// supports both); Plautdietsch has no automatic translation available, so
// that slot is left for a human to fill in later via the app.
async function buildLocalizedField(text, currentLang, timeoutMs) {
  const field = { text, origLang: currentLang, translations: {} };
  if (currentLang === 'en' || currentLang === 'es') {
    const other = currentLang === 'en' ? 'es' : 'en';
    const translated = await translateText(text, other, timeoutMs);
    if (translated) field.translations[other] = translated;
  }
  return field;
}

function emailForMechanic(name) {
  const slug = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `${slug}@harder-contracting.app`;
}

async function saveAuthMigrated(data) {
  try { await firebase.database().ref('authMigrated').set(data); } catch (e) { console.error('save authMigrated failed', e); }
}

function slugForMechanic(name) {
  if (typeof name !== 'string') return '';
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
// Real unit numbers can contain characters Firebase flatly rejects as a key
// (/, ., #, $, [, ]) — a unit like "104/A" would silently fail to save its
// type tag without this. Case-sensitive, unlike the mechanic slug, since
// unit numbers are often meaningfully cased (e.g. distinguishing similar IDs).
function slugForUnit(name) {
  if (typeof name !== 'string') return '';
  return name.trim().replace(/[.#$\[\]/]/g, '-');
}

async function saveMechanicEmail(name, email) {
  await firebase.database().ref('mechanicEmails/' + slugForMechanic(name)).set(email.trim().toLowerCase());
}

async function saveMechanicSchedule(name, start, end) {
  await firebase.database().ref('mechanicSchedules/' + slugForMechanic(name)).set({ start, end });
}

async function clearMechanicSchedule(name) {
  await firebase.database().ref('mechanicSchedules/' + slugForMechanic(name)).remove();
}

async function savePushMessages(data) {
  await firebase.database().ref('pushMessages').set(stripUndefined(data));
}

async function saveCustomPdtStrings(data) {
  await firebase.database().ref('customPdtStrings').set(stripUndefined(data));
}

async function saveCustomPdtJokes(data) {
  await firebase.database().ref('customPdtJokes').set(stripUndefined(data));
}

// One-way hash so raw PINs are never stored or sent anywhere in plain text.
async function sha256Hex(text) {
  const enc = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest('SHA-256', enc);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function webauthnKey(name) {
  return 'webauthn_cred_' + name;
}

async function webauthnAvailable() {
  return !!(
    window.PublicKeyCredential &&
    window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable &&
    (await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())
  );
}

// Registers Face ID / Touch ID (or Windows Hello, etc.) as a shortcut on THIS device only.
// The credential never leaves the device — it's just a local unlock, not shared identity proof.
async function registerBiometric(name) {
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const cred = await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: { name: 'Harder Contracting Work Orders' },
      user: {
        id: new TextEncoder().encode(name),
        name,
        displayName: name,
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
      timeout: 60000,
    },
  });
  const credIdB64 = btoa(String.fromCharCode(...new Uint8Array(cred.rawId)));
  localStorage.setItem(webauthnKey(name), credIdB64);
}

async function verifyBiometric(name) {
  const credIdB64 = localStorage.getItem(webauthnKey(name));
  if (!credIdB64) return false;
  try {
    const credId = Uint8Array.from(atob(credIdB64), (c) => c.charCodeAt(0));
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [{ id: credId, type: 'public-key' }],
        userVerification: 'required',
        timeout: 60000,
      },
    });
    return true;
  } catch (e) {
    return false;
  }
}

// Clean, work-friendly jokes only — rotates once per day, same joke for everyone that day.
const JOKES = [
  "My mechanic told me my car needs a new engine. I told him it needs a new mechanic.",
  "I'm not saying my job is dangerous, but my safety glasses have seen things.",
  "Coffee: because adulting is hard and mornings are undefeated.",
  "I told my boss I needed a raise because three companies were after me. He asked which ones. I said the gas company, the power company, and the water company.",
  "The five stages of grief now include checking your bank account.",
  "My therapist says I have a preoccupation with revenge. We'll see about that.",
  "I asked the torque wrench for advice. It just kept telling me the same thing, over and over, tighter each time.",
  "Nothing ruins a Friday afternoon faster than a Monday-shaped problem showing up early.",
  "I'm on a whiskey diet. I've lost three days already.",
  "My give-a-damn's busted, and parts are on backorder.",
  "There are two kinds of duct tape: the kind that works, and the kind you find out doesn't at the worst possible time.",
  "I told the new guy 'righty tighty, lefty loosey.' He's been in there a while.",
  "Behind every successful mechanic is a substantial amount of caffeine and a complete disregard for their own knuckles.",
  "My blood type is diesel.",
  "I used to think I was indecisive. Now I'm not so sure.",
  "The shortest horror story: 'Low oil pressure light.'",
  "I'm not lazy, I'm on energy-saving mode.",
  "Every tool has two uses: what it's for, and what you use it for at 4:45 on a Friday.",
  "I told my wife I was going to fix the leak myself. That was three trips to the hardware store ago.",
  "There's no such thing as a five-minute job. There's only a job that starts out looking like five minutes.",
  "I don't always test my code, but when I do, I do it in production. Same energy as 'it'll probably hold.'",
  "My New Year's resolution was to stop leaving tools on top of the machine. Update: the machine remembers.",
  "Rust never sleeps, and neither does whatever's making that noise.",
  "I'm not arguing, I'm just explaining why I'm right, loudly, near a running engine.",
  "The optimist says the glass is half full. The mechanic says someone left the reservoir cap off again.",
  "Whoever said 'money can't buy happiness' never bought the right size wrench on the first try.",
  "I put my phone on silent. That's why I didn't hear you asking who broke it.",
  "A good mechanic can fix anything except their own truck.",
  "Some people call it stubbornness. I call it 'refusing to admit the bolt won.'",
  "I'm fluent in sarcasm and hydraulic fluid.",
  "The check engine light isn't a warning, it's a personality trait at this point.",
  "I asked for a five-minute break. That was an hour, three coffees, and one existential crisis ago.",
];

const JOKES_ES = [
  "Mi mecánico me dijo que el auto necesita un motor nuevo. Le dije que él necesita un cliente nuevo.",
  "No digo que mi trabajo sea peligroso, pero mis lentes de seguridad han visto cosas.",
  "El café: porque ser adulto es difícil y las mañanas siempre ganan.",
  "Las cinco etapas del duelo ahora incluyen revisar tu cuenta bancaria.",
  "Le pregunté a la llave de torque qué opinaba. Me repitió lo mismo, cada vez más apretado.",
  "No hay trabajo de cinco minutos. Solo hay trabajos que empiezan pareciendo de cinco minutos.",
  "Mi tipo de sangre es diésel.",
  "El optimista dice que el vaso está medio lleno. El mecánico dice que alguien dejó la tapa del depósito abierta otra vez.",
  "No soy terco, solo me niego a admitir que el tornillo ganó.",
  "La luz de 'revisar motor' ya no es una advertencia, es parte de mi personalidad.",
  "Pedí un descanso de cinco minutos. Eso fue hace una hora, tres cafés y una crisis existencial.",
  "Detrás de todo buen mecánico hay una cantidad importante de café y ningún cuidado por sus propios nudillos.",
];

const JOKES_PDT = [
  "Waut es dee schwoatste Kolua? Dee es nich do.",
  "Waut sajcht dee Kuh toom Mundach? Ekj go nu melkje.",
  "Wanäa es en Dia nich en Dia? Wan et en Doa es.",
  "Waut es rund un rejcht en dee Küak? En Broodrol.",
  "Waut es daut Läajkste en dee Welt? En Foaza sitte enne Ruh.",
  "Wua läajt en Fesch soo goot? En Bad.",
  "Waut sajcht een Boom toom aundren? Blada mie nich aun.",
  "Waut es en Boa aun dän Torn? Doa woont dee Klock.",
  "Ekj sie nich fut, ekj sie bloos langsom scharp.",
  "Mien Bloot es diesel.",
];

function jokeOfTheDay(lang, customPdtJokes) {
  const list = lang === 'es' ? JOKES_ES : lang === 'pdt' ? [...JOKES_PDT, ...(customPdtJokes || [])] : JOKES;
  const start = new Date(new Date().getFullYear(), 0, 0);
  const diff = new Date() - start;
  const dayOfYear = Math.floor(diff / (1000 * 60 * 60 * 24));
  return list[dayOfYear % list.length];
}

const DEFAULT_TEMPLATES = [
  {
    id: 'buncher-b4',
    name: 'Buncher checklist B4',
    items: [
      'Change cab filter', 'Check coolant level', 'Check hydraulic level', 'Hydraulic tune up',
      'Valve setting on engine', 'Check lights', 'Check/top up a/c', 'Clean the cab',
      'Change hydraulic filters', 'Check/change air filters', 'Check all pins and bushings',
      'Change swing gear oil', 'Check/change final drive oils', 'Check bottom rollers',
      'Check undercarriage life', 'Check idlers', 'Check for leaks', 'Change worn hoses',
      'Touch up paint', 'Check emergency escape hatch', 'Check for proper hose orientation',
      'Check grease hoses', 'Check/change fuel filters', 'Check/change engine oil', 'Check for cracks',
    ],
  },
  {
    id: 'excavator-ex1',
    name: 'Excavator checklist Ex1',
    items: [
      'Change engine oil', 'Change fuel filters', 'Change air filters', 'Change cab filters',
      'Change hydraulic filters', 'Check/change final drive oil', 'Check/change pump drive oil',
      'Check pins and bushings', 'Check for oil leaks', 'Change broken hoses', 'Check bottom rollers',
      'Check idlers', 'Check top rollers', 'Check chain wear', 'Check for cracks', 'Clean cab',
    ],
  },
  {
    id: 'crawler',
    name: 'Crawler checklist',
    items: [
      'Change engine oil', 'Check/change air filters', 'Check/change fuel filters', 'Change final drives',
      'Check coolant level', 'Check hydraulic oil level', 'Change hydraulic filters', 'Check pins and bushings',
      'Check cylinders for drift', 'Check for oil leaks', 'Check for any worn hoses', 'Check for cracks',
      'Check lights', 'Check rails', 'Check idlers', 'Check bottom rollers', 'Check top rollers',
    ],
  },
  {
    id: 'processor',
    name: 'Processor checklist',
    items: [
      'Check/change air filters', 'Check/change fuel filters', 'Change final drive oil', 'Change swing drive oil',
      'Check coolant level', 'Check hydraulic oil level', 'Change hydraulic filters', 'Check pins and bushings',
      'Check cylinders for drift', 'Check for oil leaks', 'Check for any worn hoses', 'Check for cracks',
      'Check lights', 'Check escape hatch', 'Check rails', 'Check idlers', 'Check bottom rollers',
      'Sharpen delimb knives', 'Valve lash set on engine', 'Hydraulic tune up on machine',
      'Hydraulic tune up on head', 'Check/change engine oil',
    ],
  },
  {
    id: 'skidder',
    name: 'Skidder checklist',
    items: [
      'Check/change engine oil and filter', 'Check/change air filters', 'Check/change fuel filters',
      'Change hydraulic filter', 'Change differential filters', 'Change cab filters', 'Check coolant level',
      'Check hydraulic level', 'Check differential levels', 'Check final drive levels',
      'Change oil in park brake', 'Check pins and bushings', 'Check for oil leaks', 'Check hoses for bad wear',
      'Check for cracks', 'Check differential bolts', 'Check driveline/grease driveline',
      'Check grapple brakes', 'Check lights', 'Check and tighten chains', 'Check tire pressures',
      'Clean the cab', 'Hydraulic check/tune up', 'Check cylinders for drooping', 'Touch up painting',
    ],
  },
];

// Every unit is now a real Work Order Board unit, tagged with a type via
// /unitTypes — there's no separate hardcoded machine list anymore. Mechanics
// still use the plain clock in/out; production-tagged units get the fields
// below based on their tag.
// Only road vehicles carry a licence plate: trucks and trailers (and the other
// on-road vehicle types). Machines (buncher, processor, ...) don't. Untagged
// units still get the box, since we can't tell what they are.
function unitNeedsPlate(type) {
  return !type || ['truck', 'pickup', 'winch', 'fuel', 'trailer'].includes(type);
}
function machineType(name, unitTypesMap) {
  return (unitTypesMap || {})[slugForUnit(name || '')];
}
// 15-hour cap on WT1 timesheets. A sheet closes at 15 h at most; anything
// beyond that is "banked" on the shift (bankedOut) and the employee can later
// move it onto one of their own sheets that has room (bankedIn on that sheet).
const SHIFT_MAX_HOURS = 15;
const SHIFT_CAPPED_MACHINES = ['WT1'];
function shiftIsCapped(machine) { return SHIFT_CAPPED_MACHINES.includes(String(machine || '').trim().toUpperCase()); }
function shiftBankedInHours(s) { return ((s && s.bankedIn) || []).reduce((a, b) => a + (parseFloat(b && b.hours) || 0), 0); }
function shiftBankedOutHours(s) { return parseFloat(s && s.bankedOut) || 0; }
// Operator break (same lunchStart / lunchEnd fields as mechanics). Unpaid, so it comes off the shift.
// Only the part inside the shift counts, and a break that was never ended is not taken off.
function shiftBreakHours(s, endIso) {
  const end = endIso || (s && s.end);
  if (!s || !s.start || !end || !s.lunchStart || !s.lunchEnd) return 0;
  const from = Math.max(new Date(s.lunchStart), new Date(s.start));
  const to = Math.min(new Date(s.lunchEnd), new Date(end));
  return to > from ? (to - from) / 3600000 : 0;
}
function shiftRawHours(s) { return s && s.start && s.end ? Math.max(0, (new Date(s.end) - new Date(s.start)) / 3600000 - shiftBreakHours(s)) : 0; }
function shiftTotalHours(s) { return shiftRawHours(s) + shiftBankedInHours(s); }
// The patch that closes a shift at endIso — capped at 15 h (excess banked) for capped machines.
function shiftCapPatch(shift, endIso, allShifts) {
  if (!shift || !shiftIsCapped(shift.machine) || !shift.start) return { end: endIso };
  // The 15 h limit is for the whole day: earlier stretches the same person worked that day count too.
  const day = localDateFromIso(shift.start);
  const prior = (allShifts || []).filter((x) => x && x.id !== shift.id && x.employee === shift.employee && x.start && x.end && localDateFromIso(x.start) === day)
    .reduce((sum, x) => sum + shiftTotalHours(x), 0);
  const allowed = Math.max(0, SHIFT_MAX_HOURS - prior);
  const raw = (new Date(endIso) - new Date(shift.start)) / 3600000 - shiftBreakHours(shift, endIso);
  if (!(raw > allowed)) return { end: endIso };
  const banked = Math.round((raw - allowed) * 2) / 2;
  let capped = new Date(shift.start).getTime() + allowed * 3600000;
  if (shift.lunchStart && new Date(shift.lunchStart).getTime() < capped) capped += shiftBreakHours(shift, endIso) * 3600000;
  return { end: new Date(capped).toISOString(), bankedOut: banked };
}
// WT1 clock-in must match the driver log. Returns the log's first on-duty/driving
// start for the day the shift began (ISO), or null when there's nothing to compare
// (no log that day, or the driver was already on duty at midnight carrying over).
const LOG_MATCH_MINUTES = 15;
function driverLogDutyStartIso(driver, startIso, logs) {
  if (!driver || !startIso) return null;
  const isDuty = (st) => st === 'driving' || st === 'onDuty';
  const dayStr = localDateFromIso(startIso);
  const dayStartMs = new Date(dayStr + 'T00:00:00').getTime();
  let best = null;
  let carried = false;
  (logs || []).filter((l) => l && l.driver === driver).forEach((l) => {
    const sorted = [...(l.statusChanges || [])].filter((c) => c && c.time).sort((a, b) => new Date(a.time) - new Date(b.time));
    const before = sorted.filter((c) => new Date(c.time).getTime() < dayStartMs);
    if (before.length && isDuty(before[before.length - 1].status)) carried = true;
    sorted.forEach((c, i) => {
      if (!isDuty(c.status) || localDateFromIso(c.time) !== dayStr) return;
      const prev = sorted[i - 1];
      if (prev && isDuty(prev.status)) return;
      const t = new Date(c.time).getTime();
      if (best === null || t < best) best = t;
    });
  });
  if (carried || best === null) return null;
  return new Date(best).toISOString();
}
function winchLogMismatch(shift, logs) {
  if (!shift || !shiftIsCapped(shift.machine) || !shift.start) return null;
  const logIso = driverLogDutyStartIso(shift.employee, shift.start, logs);
  if (!logIso) return null;
  return Math.abs(new Date(shift.start) - new Date(logIso)) / 60000 > LOG_MATCH_MINUTES ? logIso : null;
}
// Who sees the Banked hours menu button: admin, safety, and anyone who has worked a capped machine (WT1).
function bankedMenuVisible(isAdmin, isSafety, shifts, who) {
  if (isAdmin || isSafety) return true;
  return (shifts || []).some((x) => x.employee === who && shiftIsCapped(x.machine));
}
// Banked balance = everything banked out of this person's sheets minus what they've moved onto sheets.
function bankedBalanceFor(shifts) {
  return Math.max(0, (shifts || []).reduce((a, x) => a + shiftBankedOutHours(x) - shiftBankedInHours(x), 0));
}
function productionSummary(s, unitTypesMap) {
  const type = machineType(s.machine, unitTypesMap);
  if (type === 'buncher') return s.trees ? `${s.trees} trees` : '—';
  if (type === 'skidder' || type === 'processor') {
    const parts = [];
    if (s.spruce) parts.push(`${s.spruce} spruce`);
    if (s.aspen) parts.push(`${s.aspen} aspen`);
    return parts.length ? parts.join(', ') : '—';
  }
  if (type === 'loader') {
    const parts = [];
    if (s.loadCount) parts.push(`${s.loadCount} loads`);
    if (s.topPileCount) parts.push(`${s.topPileCount} top piles`);
    return parts.length ? parts.join(', ') : '—';
  }
  if (type === 'fuel') {
    const total = Object.values(s.fuelLog || {}).flat().reduce((sum, v) => sum + (parseFloat(v) || 0), 0);
    return total > 0 ? `${total} L delivered` : '—';
  }
  return '—';
}
// Raw production totals for one block, broken out by machine type —
// every production shift logged against that block, summed per type
// (not per individual unit — two bunchers in the same block add
// together), using the same per-type fields productionSummary above
// reads for a single shift. Types with nothing quantifiable to show
// (crawler, grader, winch — hours only, no production count) are left
// out entirely rather than shown empty.
function blockProductionBreakdown(block, shifts, unitTypesMap) {
  const totals = {};
  shifts.filter((s) => s.block === block).forEach((s) => {
    const type = machineType(s.machine, unitTypesMap);
    if (!type || type === 'fuel') return;
    if (!totals[type]) totals[type] = { trees: 0, spruce: 0, aspen: 0, loadCount: 0, machines: new Set(), shiftCount: 0 };
    const t = totals[type];
    t.machines.add(s.machine);
    t.shiftCount += 1;
    if (type === 'buncher') t.trees += Number(s.trees) || 0;
    if (type === 'skidder' || type === 'processor') {
      t.spruce += Number(s.spruce) || 0;
      t.aspen += Number(s.aspen) || 0;
    }
    if (type === 'loader') {
      t.loadCount += Number(s.loadCount) || 0;
    }
  });
  // Order matches the harvest sequence (fell → skid → process → load)
  // rather than alphabetically, so it reads like the actual workflow.
  const order = ['buncher', 'skidder', 'processor', 'loader'];
  return order.filter((type) => totals[type]).map((type) => ({ type, ...totals[type] }));
}

const FONT_STYLE = (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Rajdhani:wght@500;600;700&family=Inter:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap');
    * { box-sizing: border-box; }
    .font-display { font-family: 'Rajdhani', sans-serif; }
    .font-body { font-family: 'Inter', sans-serif; }
    .font-mono { font-family: 'IBM Plex Mono', monospace; }
    input, textarea, select { font-family: 'Inter', sans-serif; }
    ::placeholder { color: #7d8a86; }
  `}</style>
);

function PunchHole({ bg }) {
  return (
    <span
      style={{ background: bg || COLORS.bg, boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.7)' }}
      className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full"
    />
  );
}

function StatusStamp({ status, small, t }) {
  const tr = t || ((k) => translations.en[k] || k);
  const display = status === 'Open' ? tr('statusOpen') : status === 'Done' ? tr('statusDone') : status;
  return (
    <span
      style={{
        borderColor: statusColor(status),
        color: statusColor(status),
        transform: 'rotate(-3deg)',
        fontSize: small ? '10px' : '11px',
      }}
      className="font-display border-2 rounded-sm px-2 py-0.5 font-bold uppercase tracking-wider whitespace-nowrap inline-block"
    >
      {display}
    </span>
  );
}

function Btn({ children, onClick, variant = 'primary', className = '', type = 'button', disabled }) {
  const base = 'font-display font-bold uppercase tracking-wide text-base px-6 py-3.5 rounded-xl transition-all focus:outline-none focus:ring-2 cursor-pointer active:scale-95';
  const styles = {
    primary: { background: COLORS.accent, color: '#1B1F19', boxShadow: '0 3px 8px rgba(0,0,0,0.35)', border: 'none' },
    ghost: { background: 'transparent', color: COLORS.ink, border: `2.5px solid ${COLORS.line}`, boxShadow: 'none' },
    danger: { background: 'transparent', color: '#E07A5F', border: '2.5px solid #E07A5F', boxShadow: 'none' },
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      style={{ ...styles[variant], opacity: disabled ? 0.5 : 1, pointerEvents: disabled ? 'none' : 'auto' }}
      className={`${base} ${className} hover:scale-105`}
    >
      {children}
    </button>
  );
}

function TextField({ label, value, onChange, placeholder, type = 'text', mono, helper }) {
  return (
    <label className="block mb-4">
      <span className="font-display text-sm font-semibold block mb-2" style={{ color: COLORS.ink }}>{label}</span>
      {helper && <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>{helper}</span>}
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full rounded-lg px-4 py-2.5 text-base focus:outline-none focus:ring-2 ${mono ? 'font-mono' : 'font-body'}`}
        style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
      />
    </label>
  );
}

