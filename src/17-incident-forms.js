// Generic quick-report form — used both for near-miss requests (admin-
// initiated, via the "Request Near Miss Report" flow below) and for any
// employee reporting a regular incident on their own, unprompted. Same
// shape either way: what happened, where, when, who's reporting it —
// the deep WCB-style investigation form (NewIncidentReportForm) is for
// admin/safety to fill in afterward, not something a reporting employee
// should have to wade through.
function NewNearMissForm({ defaultReporter, submitting, onCancel, onSubmit, title, subtitle, submitLabel }) {
  const inputStyle = { background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` };
  const [dateOfOccurrence, setDateOfOccurrence] = useState(() => new Date().toISOString().slice(0, 10));
  const [timeOfOccurrence, setTimeOfOccurrence] = useState('');
  const [exactLocation, setExactLocation] = useState('');
  const [locationCategories, setLocationCategories] = useState([]);
  const [sequenceDescription, setSequenceDescription] = useState('');
  const [potentialConsequence, setPotentialConsequence] = useState('');
  const [reportedBy, setReportedBy] = useState(defaultReporter);
  const [signatureData, setSignatureData] = useState(null);

  const canSubmit = exactLocation.trim() && sequenceDescription.trim() && reportedBy.trim() && signatureData && !submitting;

  return (
    <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <p className="font-display text-lg font-bold mb-1">{title || 'Near Miss Report'}</p>
      <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>{subtitle || 'A quick report — no fault, just what almost happened, so it can get fixed before it does.'}</p>

      <div className="grid grid-cols-2 gap-2 mb-2">
        <div>
          <label className="block text-xs mb-1" style={{ color: COLORS.inkDim }}>Date</label>
          <input type="date" value={dateOfOccurrence} onChange={(e) => setDateOfOccurrence(e.target.value)} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
        </div>
        <div>
          <label className="block text-xs mb-1" style={{ color: COLORS.inkDim }}>Time</label>
          <input type="time" value={timeOfOccurrence} onChange={(e) => setTimeOfOccurrence(e.target.value)} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
        </div>
      </div>
      <input type="text" placeholder="Exact Location" value={exactLocation} onChange={(e) => setExactLocation(e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
      <CheckboxGroup label="Location" options={INCIDENT_LOCATION_OPTIONS} selected={locationCategories} onChange={setLocationCategories} />

      <textarea placeholder="What happened?" value={sequenceDescription} onChange={(e) => setSequenceDescription(e.target.value)} rows={3} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
      <textarea placeholder="What could have happened if things had gone differently?" value={potentialConsequence} onChange={(e) => setPotentialConsequence(e.target.value)} rows={2} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />

      <input type="text" placeholder="Your name" value={reportedBy} onChange={(e) => setReportedBy(e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
      <p className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: COLORS.inkDim }}>Signature</p>
      <div className="mb-4">
        <SignaturePad onChange={setSignatureData} savedSignature={localStorage.getItem('savedSignature_' + defaultReporter)} />
      </div>

      <div className="flex gap-2">
        <Btn
          onClick={() => onSubmit({
            dateOfOccurrence, timeOfOccurrence, exactLocation: exactLocation.trim(), locationCategories,
            dateReported: new Date().toISOString().slice(0, 10),
            sequenceDescription: sequenceDescription.trim(), potentialConsequence: potentialConsequence.trim(),
            reportedBy: reportedBy.trim(),
            reporterSignature: { name: reportedBy.trim(), role: 'Employee', dataUrl: signatureData, signedAt: Date.now() },
          })}
          disabled={!canSubmit}
        >
          {submitting ? 'Submitting…' : (submitLabel || 'Submit Near Miss Report')}
        </Btn>
        <Btn variant="ghost" onClick={onCancel} disabled={submitting}>Cancel</Btn>
      </div>
    </div>
  );
}

function NewIncidentReportForm({ defaultReporter, submitting, onCancel, onSubmit }) {
  const inputStyle = { background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` };
  const sectionHeading = (num, text) => (
    <p className="font-display text-sm font-bold uppercase tracking-wide mt-4 mb-2" style={{ color: COLORS.accent }}>{num}. {text}</p>
  );

  // Sections 1-2 — Employee Personal & Employment Information. An array
  // rather than flat fields, since more than one person can be involved in
  // the same incident — each gets their own full block, same fields as the
  // paper form has for the one employee it assumes.
  const blankEmployee = () => ({ lastName: '', firstName: '', initial: '', equipmentOperator: '', equipmentNum: '', companyName: '', department: '', occupation: '', supervisor: '' });
  const [employees, setEmployees] = useState([blankEmployee()]);
  const updateEmployee = (idx, field, value) => {
    setEmployees((prev) => prev.map((e, i) => (i === idx ? { ...e, [field]: value } : e)));
  };
  // Section 3 — Details of Incident
  const [exactLocation, setExactLocation] = useState('');
  const [locationCategories, setLocationCategories] = useState([]);
  const [dateOfOccurrence, setDateOfOccurrence] = useState(() => new Date().toISOString().slice(0, 10));
  const [timeOfOccurrence, setTimeOfOccurrence] = useState('');
  const [dateReported] = useState(() => new Date().toISOString().slice(0, 10));
  const [timeReported, setTimeReported] = useState('');
  const [incidentTypes, setIncidentTypes] = useState([]);
  const [incidentTypeOther, setIncidentTypeOther] = useState('');
  const [injuryIllness, setInjuryIllness] = useState([]);
  const [bodyPartsInjured, setBodyPartsInjured] = useState('');
  const [injuryDescription, setInjuryDescription] = useState('');
  // Section 4 — Medical Treatment Information
  const [firstAidAttendant, setFirstAidAttendant] = useState('');
  const [incidentFormsFilledOut, setIncidentFormsFilledOut] = useState('');
  const [levelOfFirstAid, setLevelOfFirstAid] = useState('');
  const [typeOfFirstAid, setTypeOfFirstAid] = useState('');
  const [clinicHospital, setClinicHospital] = useState('');
  const [attendingPhysician, setAttendingPhysician] = useState('');
  const [attendingPoliceOfficer, setAttendingPoliceOfficer] = useState('');
  // Section 5 — Property Damage
  const [propertyDamaged, setPropertyDamaged] = useState('');
  const [estimatedCostOfDamage, setEstimatedCostOfDamage] = useState('');
  const [damagedPropertyDescription, setDamagedPropertyDescription] = useState('');
  // Section 6 — Witness Information
  const [witnesses, setWitnesses] = useState('');
  const [witnessStatementProvided, setWitnessStatementProvided] = useState('');
  // Section 7 — Incident Information
  const [occurrenceTypes, setOccurrenceTypes] = useState([]);
  const [occurrenceTypeOther, setOccurrenceTypeOther] = useState('');
  const [contactWith, setContactWith] = useState([]);
  const [contactWithOther, setContactWithOther] = useState('');
  const [sequenceDescription, setSequenceDescription] = useState('');
  const [diagramAttached, setDiagramAttached] = useState('');
  // 7.a — Immediate Causes: Unsafe Acts
  const [unsafeActs, setUnsafeActs] = useState([]);
  const [unsafeActsOther, setUnsafeActsOther] = useState('');
  const [safetyDeviceInoperable, setSafetyDeviceInoperable] = useState('');
  const [substanceSuspicion, setSubstanceSuspicion] = useState('');
  const [operationsManagerNotified, setOperationsManagerNotified] = useState('');
  // 7.b — Unsafe Conditions
  const [unsafeConditions, setUnsafeConditions] = useState([]);
  const [unsafeConditionsOther, setUnsafeConditionsOther] = useState('');
  // 7.c — Basic Causes
  const [personalFactors, setPersonalFactors] = useState([]);
  const [personalFactorsOther, setPersonalFactorsOther] = useState('');
  const [jobFactors, setJobFactors] = useState([]);
  const [jobFactorsOther, setJobFactorsOther] = useState('');
  // Section 8 — Root Causes
  const [rootCauses, setRootCauses] = useState([]);
  // Section 9 — Prevention
  const [prevention, setPrevention] = useState([]);
  const [preventionOther, setPreventionOther] = useState('');
  const [recurrenceActions, setRecurrenceActions] = useState('');
  // Reporter signature
  const [reportedBy, setReportedBy] = useState(defaultReporter);
  const [reporterSignatureData, setReporterSignatureData] = useState(null);

  const canSubmit = exactLocation.trim() && dateOfOccurrence && reportedBy.trim() && sequenceDescription.trim() && reporterSignatureData && !submitting;

  return (
    <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <p className="font-display text-lg font-bold mb-1">New Incident Report</p>
      <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Harder Contracting Ltd.</p>

      {sectionHeading(1, 'Employee Personal Information')}
      {employees.map((emp, idx) => (
        <div key={idx} className="mb-3 pl-3" style={{ borderLeft: `2px solid ${COLORS.line}` }}>
          {employees.length > 1 && (
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs font-semibold" style={{ color: COLORS.inkDim }}>Person {idx + 1}</p>
              <button type="button" onClick={() => setEmployees((prev) => prev.filter((_, i) => i !== idx))} className="text-xs" style={{ color: '#E07A5F' }}>Remove</button>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2 mb-2">
            <input type="text" placeholder="Last Name" value={emp.lastName} onChange={(e) => updateEmployee(idx, 'lastName', e.target.value)} className="px-3 py-2 rounded-lg text-sm" style={inputStyle} />
            <input type="text" placeholder="First Name" value={emp.firstName} onChange={(e) => updateEmployee(idx, 'firstName', e.target.value)} className="px-3 py-2 rounded-lg text-sm" style={inputStyle} />
          </div>
          <div className="grid grid-cols-3 gap-2 mb-2">
            <input type="text" placeholder="Initial" value={emp.initial} onChange={(e) => updateEmployee(idx, 'initial', e.target.value)} className="px-3 py-2 rounded-lg text-sm" style={inputStyle} />
            <input type="text" placeholder="Equipment Operator" value={emp.equipmentOperator} onChange={(e) => updateEmployee(idx, 'equipmentOperator', e.target.value)} className="px-3 py-2 rounded-lg text-sm" style={inputStyle} />
            <input type="text" placeholder="Equipment #" value={emp.equipmentNum} onChange={(e) => updateEmployee(idx, 'equipmentNum', e.target.value)} className="px-3 py-2 rounded-lg text-sm" style={inputStyle} />
          </div>
          <input type="text" placeholder="Company Name" value={emp.companyName} onChange={(e) => updateEmployee(idx, 'companyName', e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />

          <p className="text-xs font-semibold uppercase tracking-wide mb-1 mt-2" style={{ color: COLORS.inkDim }}>Employment Information</p>
          <input type="text" placeholder="Department" value={emp.department} onChange={(e) => updateEmployee(idx, 'department', e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
          <input type="text" placeholder="Occupation/Job at Time of Incident" value={emp.occupation} onChange={(e) => updateEmployee(idx, 'occupation', e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
          <input type="text" placeholder="Supervisor" value={emp.supervisor} onChange={(e) => updateEmployee(idx, 'supervisor', e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
        </div>
      ))}
      <button
        type="button"
        onClick={() => setEmployees((prev) => [...prev, blankEmployee()])}
        className="text-xs font-semibold px-3 py-2 rounded-lg mb-2"
        style={{ background: COLORS.surfaceRaised, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
      >
        + Add Another Person Involved
      </button>

      {sectionHeading(3, 'Details of Incident')}
      <input type="text" placeholder="Exact Location" value={exactLocation} onChange={(e) => setExactLocation(e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
      <CheckboxGroup label="Location" options={INCIDENT_LOCATION_OPTIONS} selected={locationCategories} onChange={setLocationCategories} />
      <div className="grid grid-cols-2 gap-2 mb-2">
        <div>
          <label className="block text-xs mb-1" style={{ color: COLORS.inkDim }}>Occurrence Date</label>
          <input type="date" value={dateOfOccurrence} onChange={(e) => setDateOfOccurrence(e.target.value)} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
        </div>
        <div>
          <label className="block text-xs mb-1" style={{ color: COLORS.inkDim }}>Occurrence Time</label>
          <input type="time" value={timeOfOccurrence} onChange={(e) => setTimeOfOccurrence(e.target.value)} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
        </div>
      </div>
      <div className="mb-2">
        <label className="block text-xs mb-1" style={{ color: COLORS.inkDim }}>Time Reported (date is today)</label>
        <input type="time" value={timeReported} onChange={(e) => setTimeReported(e.target.value)} className="w-full px-3 py-2 rounded-lg text-sm" style={inputStyle} />
      </div>
      <CheckboxGroup label="Type" options={INCIDENT_TYPE_OPTIONS} selected={incidentTypes} onChange={setIncidentTypes} otherText={incidentTypeOther} onOtherTextChange={setIncidentTypeOther} />
      <CheckboxGroup label="Injury/Illness" options={INJURY_ILLNESS_OPTIONS} selected={injuryIllness} onChange={setInjuryIllness} />
      {injuryIllness.length > 0 && (
        <>
          <input type="text" placeholder="Body part(s) injured (specify left or right)" value={bodyPartsInjured} onChange={(e) => setBodyPartsInjured(e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
          <textarea placeholder="Detailed description of the injury" value={injuryDescription} onChange={(e) => setInjuryDescription(e.target.value)} rows={2} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
        </>
      )}

      {injuryIllness.length > 0 && (
        <>
          {sectionHeading(4, 'Medical Treatment Information')}
          <input type="text" placeholder="Name of First Aid Attendant" value={firstAidAttendant} onChange={(e) => setFirstAidAttendant(e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
          <input type="text" placeholder="Incident Forms Filled Out? (Yes/No)" value={incidentFormsFilledOut} onChange={(e) => setIncidentFormsFilledOut(e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
          <input type="text" placeholder="Level of First Aid" value={levelOfFirstAid} onChange={(e) => setLevelOfFirstAid(e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
          <input type="text" placeholder="Type of First Aid Administered" value={typeOfFirstAid} onChange={(e) => setTypeOfFirstAid(e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
          <input type="text" placeholder="Clinic/Hospital Sent To" value={clinicHospital} onChange={(e) => setClinicHospital(e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
          <input type="text" placeholder="Attending Physician/Paramedic (if applicable)" value={attendingPhysician} onChange={(e) => setAttendingPhysician(e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
          <input type="text" placeholder="Attending Police Officer (if applicable)" value={attendingPoliceOfficer} onChange={(e) => setAttendingPoliceOfficer(e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
        </>
      )}

      {incidentTypes.includes('Property Damage') && (
        <>
          {sectionHeading(5, 'Property Damage')}
          <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Photographs must be taken for all property damage incidents — attach via Print/Send later, or note in comments where photos are filed.</p>
          <input type="text" placeholder="Property Damaged" value={propertyDamaged} onChange={(e) => setPropertyDamaged(e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
          <input type="text" placeholder="Estimated Cost of Damage" value={estimatedCostOfDamage} onChange={(e) => setEstimatedCostOfDamage(e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
          <textarea placeholder="Description of damaged property — where the damage is, what the employee was doing, size/type/weight of equipment or materials, weather conditions" value={damagedPropertyDescription} onChange={(e) => setDamagedPropertyDescription(e.target.value)} rows={3} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
        </>
      )}

      {sectionHeading(6, 'Witness Information')}
      <textarea placeholder="Witness name(s) and contact info, one per line" value={witnesses} onChange={(e) => setWitnesses(e.target.value)} rows={2} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
      <input type="text" placeholder="Witness statement(s) provided? (Yes/No)" value={witnessStatementProvided} onChange={(e) => setWitnessStatementProvided(e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />

      {sectionHeading(7, 'Incident Information')}
      <CheckboxGroup label="Type of Occurrence" options={OCCURRENCE_TYPE_OPTIONS} selected={occurrenceTypes} onChange={setOccurrenceTypes} otherText={occurrenceTypeOther} onOtherTextChange={setOccurrenceTypeOther} />
      <CheckboxGroup label="Contact With" options={CONTACT_WITH_OPTIONS} selected={contactWith} onChange={setContactWith} otherText={contactWithOther} onOtherTextChange={setContactWithOther} />
      <textarea placeholder="Describe in detail the sequence of events leading up to the incident — where it occurred, what the employee was doing, mental state, size/type/weight of equipment or materials, weather conditions" value={sequenceDescription} onChange={(e) => setSequenceDescription(e.target.value)} rows={4} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
      <input type="text" placeholder="Diagram/Picture attached? (Yes/No)" value={diagramAttached} onChange={(e) => setDiagramAttached(e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />

      <p className="font-display text-sm font-bold uppercase tracking-wide mt-4 mb-2" style={{ color: COLORS.accent }}>7.a Unsafe Acts Which Contributed to the Incident</p>
      <CheckboxGroup options={UNSAFE_ACTS_OPTIONS} selected={unsafeActs} onChange={setUnsafeActs} otherText={unsafeActsOther} onOtherTextChange={setUnsafeActsOther} label="" />
      <input type="text" placeholder="Making Safety Device Inoperable (specify)" value={safetyDeviceInoperable} onChange={(e) => setSafetyDeviceInoperable(e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
      <input type="text" placeholder="Suspicion of alcohol/drugs? (Yes/No/N-A)" value={substanceSuspicion} onChange={(e) => setSubstanceSuspicion(e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
      <input type="text" placeholder="Operations Manager notified? (Yes/No/N-A)" value={operationsManagerNotified} onChange={(e) => setOperationsManagerNotified(e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />

      <p className="font-display text-sm font-bold uppercase tracking-wide mt-4 mb-2" style={{ color: COLORS.accent }}>7.b Unsafe Conditions Which Contributed to the Incident</p>
      <CheckboxGroup options={UNSAFE_CONDITIONS_OPTIONS} selected={unsafeConditions} onChange={setUnsafeConditions} otherText={unsafeConditionsOther} onOtherTextChange={setUnsafeConditionsOther} label="" />

      <p className="font-display text-sm font-bold uppercase tracking-wide mt-4 mb-2" style={{ color: COLORS.accent }}>7.c Basic Causes — Personal Factors</p>
      <CheckboxGroup options={PERSONAL_FACTORS_OPTIONS} selected={personalFactors} onChange={setPersonalFactors} otherText={personalFactorsOther} onOtherTextChange={setPersonalFactorsOther} label="" />
      <p className="font-display text-sm font-bold uppercase tracking-wide mt-4 mb-2" style={{ color: COLORS.accent }}>7.c Basic Causes — Job Factors</p>
      <CheckboxGroup options={JOB_FACTORS_OPTIONS} selected={jobFactors} onChange={setJobFactors} otherText={jobFactorsOther} onOtherTextChange={setJobFactorsOther} label="" />

      {sectionHeading(8, 'Root Causes')}
      <CheckboxGroup options={ROOT_CAUSES_OPTIONS} selected={rootCauses} onChange={setRootCauses} label="" />

      {sectionHeading(9, 'Prevention')}
      <CheckboxGroup options={PREVENTION_OPTIONS} selected={prevention} onChange={setPrevention} otherText={preventionOther} onOtherTextChange={setPreventionOther} label="" />
      <textarea placeholder="Describe action(s) taken to prevent recurrence (short and long term). Assign dates of completion if possible." value={recurrenceActions} onChange={(e) => setRecurrenceActions(e.target.value)} rows={3} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />

      <p className="font-display text-sm font-bold uppercase tracking-wide mt-4 mb-2" style={{ color: COLORS.accent }}>Reporter Signature</p>
      <input type="text" placeholder="Your name" value={reportedBy} onChange={(e) => setReportedBy(e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={inputStyle} />
      <div className="mb-4">
        <SignaturePad onChange={setReporterSignatureData} savedSignature={localStorage.getItem('savedSignature_' + defaultReporter)} />
      </div>

      <div className="flex gap-2">
        <Btn
          onClick={() => onSubmit({
            employees: employees.map((e) => ({
              lastName: e.lastName.trim(), firstName: e.firstName.trim(), initial: e.initial.trim(),
              equipmentOperator: e.equipmentOperator.trim(), equipmentNum: e.equipmentNum.trim(), companyName: e.companyName.trim(),
              department: e.department.trim(), occupation: e.occupation.trim(), supervisor: e.supervisor.trim(),
            })),
            exactLocation: exactLocation.trim(), locationCategories, dateOfOccurrence, timeOfOccurrence, dateReported, timeReported,
            incidentTypes, incidentTypeOther: incidentTypeOther.trim(),
            injuryIllness, bodyPartsInjured: bodyPartsInjured.trim(), injuryDescription: injuryDescription.trim(),
            firstAidAttendant: firstAidAttendant.trim(), incidentFormsFilledOut: incidentFormsFilledOut.trim(), levelOfFirstAid: levelOfFirstAid.trim(), typeOfFirstAid: typeOfFirstAid.trim(), clinicHospital: clinicHospital.trim(), attendingPhysician: attendingPhysician.trim(), attendingPoliceOfficer: attendingPoliceOfficer.trim(),
            propertyDamaged: propertyDamaged.trim(), estimatedCostOfDamage: estimatedCostOfDamage.trim(), damagedPropertyDescription: damagedPropertyDescription.trim(),
            witnesses: witnesses.trim(), witnessStatementProvided: witnessStatementProvided.trim(),
            occurrenceTypes, occurrenceTypeOther: occurrenceTypeOther.trim(), contactWith, contactWithOther: contactWithOther.trim(), sequenceDescription: sequenceDescription.trim(), diagramAttached: diagramAttached.trim(),
            unsafeActs, unsafeActsOther: unsafeActsOther.trim(), safetyDeviceInoperable: safetyDeviceInoperable.trim(), substanceSuspicion: substanceSuspicion.trim(), operationsManagerNotified: operationsManagerNotified.trim(),
            unsafeConditions, unsafeConditionsOther: unsafeConditionsOther.trim(),
            personalFactors, personalFactorsOther: personalFactorsOther.trim(), jobFactors, jobFactorsOther: jobFactorsOther.trim(),
            rootCauses, prevention, preventionOther: preventionOther.trim(), recurrenceActions: recurrenceActions.trim(),
            reportedBy: reportedBy.trim(),
            reporterSignature: { name: reportedBy.trim(), role: 'Employee', dataUrl: reporterSignatureData, signedAt: Date.now() },
          })}
          disabled={!canSubmit}
        >
          {submitting ? 'Submitting…' : 'Submit Report'}
        </Btn>
        <Btn variant="ghost" onClick={onCancel} disabled={submitting}>Cancel</Btn>
      </div>
    </div>
  );
}

// Read-only detail view of one incident report — same section order as the
// form above. Admin/safety can add more signatures here (Supervisor,
// Management, H&S Coordinator — matching the paper form's sign-off table)
// as people become available, and print/send the report as a PDF at any
// point.
// A role picker that defaults to the four expected sign-off roles (so the
// completion checklist below can actually match against them reliably)
// but still allows a free-text role for anyone outside that list, like a
// witness or an involved third party.
function RoleSelect({ value, onChange }) {
  const [custom, setCustom] = useState(value && !INCIDENT_EXPECTED_SIGNERS.includes(value));
  if (custom) {
    return (
      <div className="flex gap-2 mb-2">
        <input
          type="text"
          placeholder="Role"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 px-3 py-2 rounded-lg text-sm"
          style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
        />
        <button type="button" onClick={() => { setCustom(false); onChange(''); }} className="text-xs" style={{ color: COLORS.inkDim }}>Pick from list</button>
      </div>
    );
  }
  return (
    <select
      value={value}
      onChange={(e) => { if (e.target.value === '__other__') { setCustom(true); onChange(''); } else onChange(e.target.value); }}
      className="w-full mb-2 px-3 py-2 rounded-lg text-sm"
      style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
    >
      <option value="">Role…</option>
      {INCIDENT_EXPECTED_SIGNERS.map((r) => <option key={r} value={r}>{r}</option>)}
      <option value="__other__">Other (witness, involved party, etc.)</option>
    </select>
  );
}

function IncidentReportDetail({ record, isAdmin, actionBusy, onAddSignature, onSetStatus, onFollowUp, onAction, onDelete, onCreateSignLink, onBack }) {
  const [addingSignature, setAddingSignature] = useState(false);
  const [signerName, setSignerName] = useState('');
  const [signerRole, setSignerRole] = useState('');
  const [pendingSignatureData, setPendingSignatureData] = useState(null);
  const [savingSignature, setSavingSignature] = useState(false);
  const [sendingSignLink, setSendingSignLink] = useState(false);
  const [linkSignerName, setLinkSignerName] = useState('');
  const [linkSignerRole, setLinkSignerRole] = useState('');
  const [creatingLink, setCreatingLink] = useState(false);
  const [followUpNotes, setFollowUpNotes] = useState(record.followUpNotes || '');

  const field = (label, value) => {
    if (!value) return null;
    return (
      <div className="mb-2">
        <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: COLORS.inkDim }}>{label}</p>
        <p className="text-sm whitespace-pre-wrap">{value}</p>
      </div>
    );
  };
  const checks = (label, arr, other) => {
    if (!arr || arr.length === 0) return null;
    return (
      <div className="mb-2">
        <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: COLORS.inkDim }}>{label}</p>
        <p className="text-sm">{arr.join(', ')}{other ? ` (${other})` : ''}</p>
      </div>
    );
  };
  const signersStatus = incidentSignersStatus(record);

  return (
    <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <button onClick={onBack} className="text-xs uppercase tracking-wide mb-3" style={{ color: COLORS.inkDim }}>← Back to list</button>

      <div className="flex items-center justify-between mb-1">
        <p className="font-display text-lg font-bold">{record.exactLocation}</p>
        <span className="text-xs font-bold px-2 py-1 rounded" style={record.status === 'closed' ? { background: COLORS.accent + '33', color: COLORS.accent } : { background: '#E07A5F33', color: '#E07A5F' }}>
          {record.status === 'closed' ? 'Closed' : 'Open'}
        </span>
      </div>
      <p className="text-sm mb-3" style={{ color: COLORS.inkDim }}>{record.dateOfOccurrence} {record.timeOfOccurrence} · {(record.incidentTypes || []).join(', ')}</p>

      <div className="rounded-lg p-3 mb-4" style={signersStatus.complete ? { background: COLORS.accent + '22', border: `1px solid ${COLORS.accent}` } : { background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>
        <p className="text-xs font-bold mb-1" style={{ color: signersStatus.complete ? COLORS.accent : COLORS.inkDim }}>
          {signersStatus.complete ? '✅ Fully signed — ready to send' : `Signatures: ${signersStatus.signedCount} of ${signersStatus.total}`}
        </p>
        {!signersStatus.complete && (
          <p className="text-xs" style={{ color: COLORS.inkDim }}>Still needed: {signersStatus.missing.join(', ')}</p>
        )}
      </div>

      <div className="flex gap-3 mb-4">
        <button onClick={() => onAction(record, 'print')} disabled={actionBusy === record.id} className="text-xs font-semibold" style={{ color: COLORS.accent }}>🖨️ Print</button>
        <button onClick={() => onAction(record, 'send')} disabled={actionBusy === record.id} className="text-xs font-semibold" style={{ color: COLORS.accent }}>📤 Send</button>
      </div>

      <p className="font-display text-sm font-bold uppercase tracking-wide mb-2" style={{ color: COLORS.accent }}>1–2. Employee & Employment Info</p>
      {incidentReportEmployees(record).map((emp, idx) => (
        <div key={idx} className="mb-3">
          {incidentReportEmployees(record).length > 1 && (
            <p className="text-xs font-semibold mb-1" style={{ color: COLORS.inkDim }}>Person {idx + 1}</p>
          )}
          {field('Name', [emp.firstName, emp.initial, emp.lastName].filter(Boolean).join(' '))}
          {field('Equipment Operator / Equipment #', [emp.equipmentOperator, emp.equipmentNum].filter(Boolean).join(' / '))}
          {field('Company', emp.companyName)}
          {field('Department', emp.department)}
          {field('Occupation', emp.occupation)}
          {field('Supervisor', emp.supervisor)}
        </div>
      ))}

      <p className="font-display text-sm font-bold uppercase tracking-wide mt-4 mb-2" style={{ color: COLORS.accent }}>3. Details of Incident</p>
      {checks('Location', record.locationCategories)}
      {field('Date Reported', record.dateReported)}
      {checks('Type', record.incidentTypes, record.incidentTypeOther)}
      {checks('Injury/Illness', record.injuryIllness)}
      {field('Body Part(s) Injured', record.bodyPartsInjured)}
      {field('Injury Description', record.injuryDescription)}

      {record.injuryIllness && record.injuryIllness.length > 0 && (
        <>
          <p className="font-display text-sm font-bold uppercase tracking-wide mt-4 mb-2" style={{ color: COLORS.accent }}>4. Medical Treatment</p>
          {field('First Aid Attendant', record.firstAidAttendant)}
          {field('Incident Forms Filled Out', record.incidentFormsFilledOut)}
          {field('Level of First Aid', record.levelOfFirstAid)}
          {field('Type of First Aid Administered', record.typeOfFirstAid)}
          {field('Clinic/Hospital', record.clinicHospital)}
          {field('Attending Physician/Paramedic', record.attendingPhysician)}
          {field('Attending Police Officer', record.attendingPoliceOfficer)}
        </>
      )}

      {record.incidentTypes && record.incidentTypes.includes('Property Damage') && (
        <>
          <p className="font-display text-sm font-bold uppercase tracking-wide mt-4 mb-2" style={{ color: COLORS.accent }}>5. Property Damage</p>
          {field('Property Damaged', record.propertyDamaged)}
          {field('Estimated Cost of Damage', record.estimatedCostOfDamage)}
          {field('Description', record.damagedPropertyDescription)}
        </>
      )}

      <p className="font-display text-sm font-bold uppercase tracking-wide mt-4 mb-2" style={{ color: COLORS.accent }}>6. Witness Information</p>
      {field('Witnesses', record.witnesses)}
      {field('Statement(s) Provided', record.witnessStatementProvided)}

      <p className="font-display text-sm font-bold uppercase tracking-wide mt-4 mb-2" style={{ color: COLORS.accent }}>7. Incident Information</p>
      {checks('Type of Occurrence', record.occurrenceTypes, record.occurrenceTypeOther)}
      {checks('Contact With', record.contactWith, record.contactWithOther)}
      {field('Sequence of Events', record.sequenceDescription)}
      {field('Potential Consequence (Near Miss)', record.potentialConsequence)}
      {field('Diagram/Picture Attached', record.diagramAttached)}
      {checks('7.a Unsafe Acts', record.unsafeActs, record.unsafeActsOther)}
      {field('Safety Device Made Inoperable', record.safetyDeviceInoperable)}
      {field('Substance Suspicion', record.substanceSuspicion)}
      {field('Operations Manager Notified', record.operationsManagerNotified)}
      {checks('7.b Unsafe Conditions', record.unsafeConditions, record.unsafeConditionsOther)}
      {checks('7.c Personal Factors', record.personalFactors, record.personalFactorsOther)}
      {checks('7.c Job Factors', record.jobFactors, record.jobFactorsOther)}
      {checks('8. Root Causes', record.rootCauses)}
      {checks('9. Prevention', record.prevention, record.preventionOther)}
      {field('Actions Taken to Prevent Recurrence', record.recurrenceActions)}

      <div className="mt-3 pt-3" style={{ borderTop: `1px solid ${COLORS.line}` }}>
        <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: COLORS.inkDim }}>Signatures</p>
        {(record.signatures || []).map((sig, i) => (
          <div key={i} className="mb-3">
            <p className="text-sm font-semibold">{sig.name}{sig.role ? ` — ${sig.role}` : ''}</p>
            {sig.dataUrl && <img src={sig.dataUrl} alt="Signature" className="rounded-lg my-1" style={{ background: '#F4F1E8', width: 160 }} />}
            <p className="text-xs" style={{ color: COLORS.inkDim }}>{sig.signedAt ? new Date(sig.signedAt).toLocaleString(undefined, { timeZone: APP_TZ }) : ''}</p>
          </div>
        ))}

        {isAdmin && (
          addingSignature ? (
            <div className="mt-2">
              <input type="text" placeholder="Name" value={signerName} onChange={(e) => setSignerName(e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
              <RoleSelect value={signerRole} onChange={setSignerRole} />
              <SignaturePad onChange={setPendingSignatureData} />
              <div className="flex gap-2 mt-2">
                <Btn
                  disabled={savingSignature}
                  onClick={async () => {
                    if (!signerName.trim()) { alert('Enter a name first.'); return; }
                    if (!pendingSignatureData) { alert('Draw a signature first.'); return; }
                    setSavingSignature(true);
                    await onAddSignature(record.id, { name: signerName.trim(), role: signerRole.trim(), dataUrl: pendingSignatureData, signedAt: Date.now() });
                    setSavingSignature(false);
                    setAddingSignature(false);
                    setSignerName('');
                    setSignerRole('');
                    setPendingSignatureData(null);
                  }}
                >
                  {savingSignature ? 'Saving…' : 'Save Signature'}
                </Btn>
                <Btn
                  variant="ghost"
                  disabled={savingSignature}
                  onClick={() => { setAddingSignature(false); setSignerName(''); setSignerRole(''); setPendingSignatureData(null); }}
                >
                  Cancel
                </Btn>
              </div>
            </div>
          ) : sendingSignLink ? (
            <div className="mt-2">
              <input type="text" placeholder="Name" value={linkSignerName} onChange={(e) => setLinkSignerName(e.target.value)} className="w-full mb-2 px-3 py-2 rounded-lg text-sm" style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
              <RoleSelect value={linkSignerRole} onChange={setLinkSignerRole} />
              <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Creates a link good for 7 days that opens straight to this report with a signature pad — no login needed on their end.</p>
              <div className="flex gap-2">
                <Btn
                  disabled={creatingLink}
                  onClick={async () => {
                    if (!linkSignerName.trim()) { alert('Enter a name first.'); return; }
                    setCreatingLink(true);
                    const url = await onCreateSignLink(record.id, linkSignerName.trim(), linkSignerRole.trim());
                    const result = await shareLink(url, 'Sign Incident Report', `Please sign this incident report as ${linkSignerName.trim()}.`);
                    setCreatingLink(false);
                    if (result === 'copied') alert('Link copied — paste it into a text or email.');
                    if (result === 'unavailable') alert('Link: ' + url);
                    setSendingSignLink(false);
                    setLinkSignerName('');
                    setLinkSignerRole('');
                  }}
                >
                  {creatingLink ? 'Creating…' : 'Create & Send Link'}
                </Btn>
                <Btn variant="ghost" disabled={creatingLink} onClick={() => { setSendingSignLink(false); setLinkSignerName(''); setLinkSignerRole(''); }}>Cancel</Btn>
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              <button
                onClick={() => setAddingSignature(true)}
                className="text-xs font-semibold px-3 py-2 rounded-lg"
                style={{ background: COLORS.surfaceRaised, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
              >
                ✍️ Add a Signature
              </button>
              <button
                onClick={() => setSendingSignLink(true)}
                className="text-xs font-semibold px-3 py-2 rounded-lg"
                style={{ background: COLORS.surfaceRaised, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
              >
                🔗 Send Signing Link
              </button>
            </div>
          )
        )}
      </div>

      {isAdmin && record.status !== 'closed' && (
        <div className="mt-4 pt-3" style={{ borderTop: `1px solid ${COLORS.line}` }}>
          <p className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: COLORS.inkDim }}>Follow-up Notes</p>
          <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>For anything minor that doesn't need a full investigation — a line on what was done, then close it out.</p>
          <textarea
            placeholder="What was done about it?"
            value={followUpNotes}
            onChange={(e) => setFollowUpNotes(e.target.value)}
            rows={2}
            className="w-full mb-2 px-3 py-2 rounded-lg text-sm"
            style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
          />
        </div>
      )}
      {isAdmin && (
        <div className="flex items-center justify-between mt-2 pt-3" style={{ borderTop: `1px solid ${COLORS.line}` }}>
          <button
            onClick={() => onFollowUp(record.id, followUpNotes.trim(), record.status === 'closed' ? 'open' : 'closed')}
            className="text-xs font-semibold px-3 py-2 rounded-lg"
            style={{ background: COLORS.surface, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
          >
            {record.status === 'closed' ? 'Reopen' : 'Mark Closed'}
          </button>
          <button
            onClick={() => { if (confirm('Delete this incident report? This cannot be undone.')) onDelete(); }}
            className="text-xs"
            style={{ color: '#E07A5F' }}
          >
            🗑️ Delete Record
          </button>
        </div>
      )}
      {record.followUpNotes && (
        <div className="mt-3 pt-3" style={{ borderTop: `1px solid ${COLORS.line}` }}>
          <p className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: COLORS.inkDim }}>Follow-up</p>
          <p className="text-sm whitespace-pre-wrap">{record.followUpNotes}</p>
          <p className="text-xs mt-1" style={{ color: COLORS.inkDim }}>{record.followUpBy}{record.followUpAt ? ` · ${new Date(record.followUpAt).toLocaleString(undefined, { timeZone: APP_TZ })}` : ''}</p>
        </div>
      )}
    </div>
  );
}

// Full admin editing for one driver's logged day — always available, even
// after the week is approved, since this data may need real correction
// (a missed break added back in, a wrong time fixed) more often than
// regular timesheets do.
// Top-to-bottom row order, matching the traditional paper log book layout.
const DUTY_STATUS_ROWS = ['off', 'sleeper', 'driving', 'onDuty'];

// Splits a log into one set of duty-status points per calendar day it
// touches — a real paper log book has one grid per day, and a shift
// crossing midnight carries its active status onto the next day's grid,
// picking up exactly where it left off. Also tracks the running driving/
// on-duty totals carried INTO each day, since the 13hr/15hr limits are
// per work shift, not per calendar day — a shift that goes over on day 2
// needs to show red starting from wherever it was actually crossed, not
// reset at midnight.
function computeDayGrids(log) {
  const shiftStart = new Date(log.start);
  const sorted = [...(log.statusChanges || [])].sort((a, b) => new Date(a.time) - new Date(b.time));
  if (sorted.length === 0) return [];
  // The closing Off Duty can be stamped a minute after the log's saved end —
  // count the log as ending at whichever is later, or the grid drops that
  // Off Duty and draws the last On Duty status through to midnight.
  const shiftEnd = log.end
    ? new Date(Math.max(new Date(log.end).getTime(), new Date(sorted[sorted.length - 1].time).getTime()))
    : new Date(Date.now());

  const days = [];
  let dayCursor = new Date(shiftStart);
  dayCursor.setHours(0, 0, 0, 0);
  let cumDriving = 0;
  let cumOnDuty = 0;

  // A log that ends after midnight (e.g. Off Duty at 12:01 AM) gets its next
  // day on the grid too, so the closing entry shows on the day it happened.
  while (dayCursor < shiftEnd) {
    const dayStart = new Date(dayCursor);
    const dayEndFull = new Date(dayCursor);
    dayEndFull.setDate(dayEndFull.getDate() + 1);
    // dataEnd is where REAL logged time actually stops for this day —
    // the log's real end, or "now" for a still-open log (shiftEnd
    // already resolves to whichever applies). dayEndFull (midnight) is
    // always passed as the grid's own boundary below — a day column is
    // always the full 24 hours regardless of where the real data stops,
    // so the last status's line can visually continue through to
    // midnight (see DriverLogDayGrid's drawEnd/hoursEnd split) the way
    // a paper log reads, without inflating actual driving/on-duty hours
    // past what really happened.
    const dataEnd = new Date(Math.min(dayEndFull.getTime(), shiftEnd.getTime()));

    // Before a log's first entry the driver was off duty — don't paint the
    // first entry's status backwards over the hours before it happened.
    let carriedStatus = new Date(sorted[0].time) > dayStart ? 'off' : sorted[0].status;
    for (const c of sorted) {
      if (new Date(c.time) <= dayStart) carriedStatus = c.status; else break;
    }
    // On the log's final day, an entry exactly AT the end (the closing Off Duty)
    // belongs on the grid too — otherwise the previous status gets drawn
    // right through to the end and the Off Duty never shows.
    const isFinalDay = dataEnd.getTime() === shiftEnd.getTime();
    const pointsInDay = sorted.filter((c) => new Date(c.time) > dayStart && (isFinalDay && log.end ? new Date(c.time) <= dataEnd : new Date(c.time) < dataEnd));
    const points = [{ id: 'carried-' + dayStart.getTime(), status: carriedStatus, time: dayStart.toISOString(), fixed: true }, ...pointsInDay];

    days.push({ dayStart, dayEnd: dayEndFull, dataEnd, points, startCumDriving: cumDriving, startCumOnDuty: cumOnDuty });

    // Advance the running totals across this day's REAL segments only —
    // never past dataEnd, so a visually-extended off-duty line on the
    // last day never inflates tomorrow's carried totals.
    for (let i = 0; i < points.length; i++) {
      const segStart = new Date(points[i].time);
      const segEnd = i + 1 < points.length ? new Date(points[i + 1].time) : dataEnd;
      const hrs = Math.max(0, (segEnd - segStart) / 1000 / 60 / 60);
      if (points[i].status === 'driving') cumDriving += hrs;
      if (points[i].status === 'driving' || points[i].status === 'onDuty') cumOnDuty += hrs;
    }
    dayCursor = dayEndFull;
  }
  return days;
}

// One full 24-hour (midnight-to-midnight) day's grid. Drag support is only
// active when onUpdateChangeTime is provided — the compact preview passes
// none, since it's just a glance, not meant to be edited directly.
function DriverLogDayGrid({ dayStart, dayEnd, dataEnd, points, startCumDriving, startCumOnDuty, onUpdateChangeTime, compact, logEnded }) {
  const svgRef = useRef(null);
  const [dragging, setDragging] = useState(null);
  const [draftTime, setDraftTime] = useState(null);
  const [debugBounds, setDebugBounds] = useState(null);
  // A grid is normally one 24-hour day; a log that spans two days passes a
  // 48-hour range so both days read as one continuous line.
  const DAY_MS = 24 * 60 * 60 * 1000;
  const spanDays = Math.max(1, Math.round((dayEnd.getTime() - dayStart.getTime()) / DAY_MS));
  const viewWidth = 1200 * spanDays;
  // A right-hand "Total" column, listing each status row's hours for
  // this day — only in the full expanded view, the compact preview is
  // too small for it to be legible.
  const totalsColWidth = compact ? 0 : 110;
  const fullWidth = viewWidth + totalsColWidth;
  const rowsHeight = compact ? 90 : 176;
  const axisHeight = compact ? 16 : 26;
  const height = rowsHeight + axisHeight;
  const rowHeight = rowsHeight / DUTY_STATUS_ROWS.length;
  const pxPerUnit = 1500 / 1200;

  const rangeMs = spanDays * DAY_MS;
  const rowY = (status) => DUTY_STATUS_ROWS.indexOf(status) * rowHeight + rowHeight / 2;
  const timeToX = (t) => ((new Date(t) - dayStart) / rangeMs) * viewWidth;
  const xToTime = (x) => new Date(dayStart.getTime() + (x / viewWidth) * rangeMs);

  const ticks = [];
  for (let hh = 0; hh < 24 * spanDays; hh++) {
    const h = hh % 24;
    for (let q = 0; q < 4; q++) {
      const t = new Date(dayStart.getTime() + (hh * 60 + q * 15) * 60000);
      const isHour = q === 0;
      const h12 = h % 12 === 0 ? 12 : h % 12;
      ticks.push({ x: timeToX(t), isHour, label: isHour ? (h === 0 && spanDays > 1 && hh > 0 ? fmtDate(t.toISOString()) : `${h12} ${h < 12 ? 'AM' : 'PM'}`) : null });
    }
  }

  const sorted = [...points].sort((a, b) => new Date(a.time) - new Date(b.time));
  const effective = sorted.map((c) => (dragging === c.id && draftTime ? { ...c, time: draftTime } : c))
    .sort((a, b) => new Date(a.time) - new Date(b.time));

  // drawEnd is where the LAST status's line visually ends — for a
  // completed log this is the full day boundary (dayEnd/midnight), so
  // e.g. a final "off duty" status reads through to the end of the day
  // the way a paper log does, rather than stopping dead wherever the
  // driver happened to sign the log off. hoursEnd is the separate,
  // never-extended real-data boundary used for actual hour totals
  // (cumDriving/cumOnDuty/overLimit) — falls back to drawEnd if the
  // caller didn't pass dataEnd, so nothing breaks if some other caller
  // still doesn't supply it.
  const drawEnd = logEnded ? dayEnd : new Date(Math.min(dayEnd.getTime(), Date.now()));
  const hoursEnd = dataEnd || drawEnd;
  const segments = [];
  const statusTotals = {};
  let cumDriving = startCumDriving;
  let cumOnDuty = startCumOnDuty;
  for (let i = 0; i < effective.length; i++) {
    const segStart = new Date(effective[i].time);
    const isLast = i + 1 >= effective.length;
    const segEndDraw = isLast ? drawEnd : new Date(effective[i + 1].time);
    if (segEndDraw <= segStart) continue;
    const segEndHours = isLast ? hoursEnd : segEndDraw;
    const hrs = Math.max(0, (segEndHours - segStart) / 1000 / 60 / 60);
    if (effective[i].status === 'driving') cumDriving += hrs;
    if (effective[i].status === 'driving' || effective[i].status === 'onDuty') cumOnDuty += hrs;
    const drawHrs = Math.max(0, (segEndDraw - segStart) / 1000 / 60 / 60);
    statusTotals[effective[i].status] = (statusTotals[effective[i].status] || 0) + drawHrs;
    segments.push({
      id: effective[i].id,
      status: effective[i].status,
      note: effective[i].note || '',
      startX: timeToX(segStart),
      endX: timeToX(segEndDraw),
      y: rowY(effective[i].status),
      draggable: !effective[i].fixed && !!onUpdateChangeTime,
      overLimit: cumDriving > HOS_LIMITS.driving || cumOnDuty > HOS_LIMITS.onDuty,
    });
  }

  const pointerX = (e) => {
    const svg = svgRef.current;
    const screenCTM = svg.getScreenCTM();
    if (!screenCTM) return 0;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    // Correctly accounts for any CSS transform on the SVG or its ancestors
    // (including the 90° rotation for the landscape view) — plain
    // clientX-minus-rect-left math breaks once rotation is involved, since
    // clientX/Y stay in the device's natural, un-rotated coordinate space
    // while the bounding rect reflects the rotated, on-screen appearance.
    return pt.matrixTransform(screenCTM.inverse()).x;
  };

  const draftTimeRef = useRef(null);

  const handlePointerDown = (e, changeId) => {
    e.preventDefault();
    setDragging(changeId);
  };

  // Window-level listeners, attached only while actively dragging — more
  // reliable than element-level pointer capture turned out to be here,
  // since it doesn't depend on any specific DOM node keeping hold of the
  // pointer inside the rotated container. A ref tracks the live position
  // alongside the state, since the "pointer up" handler is created once
  // when the drag starts and would otherwise only ever see that starting
  // value, not whatever the position ends up being.
  useEffect(() => {
    if (!dragging || !svgRef.current) return;
    const onMove = (e) => {
      e.preventDefault();
      const idx = sorted.findIndex((c) => c.id === dragging);
      if (idx <= 0) {
        setDebugBounds(`idx=${idx} (blocked, no earlier point found) sortedLen=${sorted.length}`);
        return;
      }
      const prevTime = new Date(sorted[idx - 1].time).getTime();
      const nextTime = idx + 1 < sorted.length ? new Date(sorted[idx + 1].time).getTime() : drawEnd.getTime();
      const minX = Math.max(0, timeToX(new Date(prevTime + 60000)));
      const maxX = Math.min(viewWidth, timeToX(new Date(nextTime - 60000)));
      const rawX = pointerX(e);
      const x = Math.max(minX, Math.min(maxX, rawX));
      const newTime = xToTime(x).toISOString();
      setDebugBounds(`idx=${idx} prev=${new Date(prevTime).toLocaleTimeString()} minX=${minX.toFixed(0)} maxX=${maxX.toFixed(0)} rawX=${rawX.toFixed(0)} clampedX=${x.toFixed(0)}`);
      draftTimeRef.current = newTime;
      setDraftTime(newTime);

      // The grid is wider than the screen now, so dragging toward an edge
      // needs to actually scroll the view — otherwise a finger simply runs
      // out of physical screen before it reaches an earlier/later point
      // that's still logically draggable, off to the side and out of view.
      const scrollContainer = svgRef.current && svgRef.current.parentElement;
      if (scrollContainer) {
        const rect = scrollContainer.getBoundingClientRect();
        const edgeZone = 50;
        const maxScrollSpeed = 18;
        if (e.clientX < rect.left + edgeZone) {
          const strength = (edgeZone - (e.clientX - rect.left)) / edgeZone;
          scrollContainer.scrollLeft -= maxScrollSpeed * Math.max(0.2, strength);
        } else if (e.clientX > rect.right - edgeZone) {
          const strength = (edgeZone - (rect.right - e.clientX)) / edgeZone;
          scrollContainer.scrollLeft += maxScrollSpeed * Math.max(0.2, strength);
        }
      }
    };
    const onUp = () => {
      if (draftTimeRef.current) onUpdateChangeTime(dragging, draftTimeRef.current);
      draftTimeRef.current = null;
      setDragging(null);
      setDraftTime(null);
    };
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [dragging]);

  return (
    <React.Fragment>
      {!compact && dragging && (
        <div style={{ position: 'fixed', top: 60, left: 8, right: 8, zIndex: 300, background: 'rgba(0,0,0,0.85)', color: '#fff', fontSize: 11, padding: 8, borderRadius: 6, fontFamily: 'monospace' }}>
          {debugBounds || 'DEBUG: waiting for first move event...'}
        </div>
      )}
      <svg
        ref={svgRef}
        viewBox={`0 0 ${fullWidth} ${height}`}
        className={compact ? 'w-full h-full rounded-lg' : 'rounded-lg'}
        style={compact
          ? { background: '#fff', touchAction: 'none', display: 'block' }
          : { background: '#fff', touchAction: 'none', display: 'block', width: fullWidth * pxPerUnit, height: height * pxPerUnit }}
      >
        {DUTY_STATUS_ROWS.map((status, i) => (
        <g key={status}>
          <line x1={0} y1={i * rowHeight} x2={viewWidth} y2={i * rowHeight} stroke="#ddd" strokeWidth={1} />
          <text x={4} y={i * rowHeight + (compact ? 9 : 14)} fontSize={compact ? 8 : 13} fill="#666">{DUTY_STATUS_LABELS[status]}</text>
        </g>
      ))}
      <line x1={0} y1={rowsHeight} x2={viewWidth} y2={rowsHeight} stroke="#ddd" strokeWidth={1} />

      {!compact && (
        <g>
          <line x1={viewWidth + 8} y1={0} x2={viewWidth + 8} y2={rowsHeight} stroke="#ccc" strokeWidth={1} />
          {DUTY_STATUS_ROWS.map((status, i) => (
            <text
              key={status + '-total'}
              x={viewWidth + 20}
              y={i * rowHeight + rowHeight / 2 + 4}
              fontSize={13}
              fontWeight="700"
              fill="#1B1F19"
            >
              {(statusTotals[status] || 0).toFixed(1)}h
            </text>
          ))}
          {/* Complete on-duty total under the column: driving + on duty (not driving) */}
          {(() => {
            const onDutyTotal = (statusTotals.driving || 0) + (statusTotals.onDuty || 0);
            return (
              <text
                x={viewWidth + 14}
                y={rowsHeight + 19}
                fontSize={13}
                fontWeight="700"
                fill={onDutyTotal > HOS_LIMITS.onDuty ? '#E07A5F' : '#1B1F19'}
              >
                On duty: {onDutyTotal.toFixed(1)}h
              </text>
            );
          })()}
        </g>
      )}

      {ticks.map((tick, i) => (
        <g key={i}>
          <line x1={tick.x} y1={rowsHeight} x2={tick.x} y2={rowsHeight + (tick.isHour ? (compact ? 6 : 10) : (compact ? 3 : 5))} stroke={tick.isHour ? '#999' : '#ccc'} strokeWidth={1} />
          {tick.isHour && !compact && <text x={tick.x} y={rowsHeight + 26} fontSize={11} fill="#666" textAnchor="middle">{tick.label}</text>}
        </g>
      ))}

      {segments.map((seg) => (
        <line key={seg.id + '-seg'} x1={seg.startX} y1={seg.y} x2={seg.endX} y2={seg.y} stroke={seg.overLimit ? '#E07A5F' : '#1B1F19'} strokeWidth={compact ? 2 : 4} />
      ))}

      {!compact && segments.filter((seg) => seg.status === 'onDuty' && seg.note).map((seg) => (
        <text
          key={seg.id + '-note'}
          x={(seg.startX + seg.endX) / 2}
          y={seg.y + 16}
          fontSize={10}
          fill="#666"
          textAnchor="middle"
        >
          {seg.note.length > 40 ? seg.note.slice(0, 40) + '…' : seg.note}
        </text>
      ))}

      {segments.slice(1).map((seg, i) => (
        <g key={seg.id + '-connector'}>
          <line
            x1={seg.startX} y1={segments[i].y} x2={seg.startX} y2={seg.y}
            stroke={dragging === seg.id ? '#7FA37E' : (seg.overLimit ? '#E07A5F' : '#1B1F19')}
            strokeWidth={dragging === seg.id ? (compact ? 3 : 6) : (compact ? 1.5 : 3)}
          />
          {seg.draggable && segments[i].y === seg.y && (
            // Same status on both sides means the line above draws with
            // zero visual height — nothing to actually see. This small
            // marker is what makes an otherwise-invisible draggable point
            // discoverable at all.
            <circle
              cx={seg.startX} cy={seg.y} r={compact ? 3 : 5}
              fill={dragging === seg.id ? '#7FA37E' : '#999'}
            />
          )}
          {seg.draggable && (() => {
            const hitWidth = compact ? 14 : 28;
            const minHitHeight = compact ? 20 : 36; // a same-status transition draws with zero visual height — still needs a real, grabbable area
            const top = Math.min(segments[i].y, seg.y) - minHitHeight / 2;
            const actualHeight = Math.max(minHitHeight, Math.abs(seg.y - segments[i].y) + minHitHeight);
            return (
              <rect
                x={seg.startX - hitWidth / 2} y={top} width={hitWidth} height={actualHeight}
                fill="transparent"
                style={{ cursor: 'grab', touchAction: 'none' }}
                onPointerDown={(e) => handlePointerDown(e, seg.id)}
              />
            );
          })()}
        </g>
      ))}
      </svg>
    </React.Fragment>
  );
}

// The compact preview shown inline; tapping it opens a full-screen,
// landscape-rotated view with day-to-day navigation for shifts spanning
// more than one calendar day, and full drag-to-correct on every real point.
function DriverLogGrid({ log, onUpdateChangeTime }) {
  const [expanded, setExpanded] = useState(false);
  const [dayIndex, setDayIndex] = useState(0);
  const dayGrids = computeDayGrids(log);

  if (dayGrids.length === 0) {
    return <p className="text-xs" style={{ color: COLORS.inkDim }}>No status changes yet — the grid will fill in as they're logged.</p>;
  }
  // A log spanning exactly two days reads as one continuous 48-hour grid.
  // Longer logs keep one grid per day with the arrows.
  const views = dayGrids.length === 2
    ? [{
        dayStart: dayGrids[0].dayStart, dayEnd: dayGrids[1].dayEnd, dataEnd: dayGrids[1].dataEnd,
        points: [...dayGrids[0].points, ...dayGrids[1].points.filter((p) => !p.fixed)],
        startCumDriving: dayGrids[0].startCumDriving, startCumOnDuty: dayGrids[0].startCumOnDuty,
        merged: true,
      }]
    : dayGrids;
  // Preview the last day that has a real stretch of data — not a final day
  // holding only a minute or two (a log ending just after midnight).
  const previewDay = views.length === 1 ? views[0] : ([...views].reverse().find((d) => d.dataEnd.getTime() - d.dayStart.getTime() > 30 * 60 * 1000) || views[views.length - 1]);

  return (
    <div>
      <button onClick={() => { setDayIndex(Math.max(0, views.indexOf(previewDay))); setExpanded(true); }} className="w-full text-left" style={{ height: 100 }}>
        <DriverLogDayGrid
          dayStart={previewDay.dayStart} dayEnd={previewDay.dayEnd} dataEnd={previewDay.dataEnd} points={previewDay.points}
          startCumDriving={previewDay.startCumDriving} startCumOnDuty={previewDay.startCumOnDuty}
          compact
          logEnded={!!log.end}
        />
        <p className="text-xs mt-1 text-center" style={{ color: COLORS.accent }}>Tap to expand{dayGrids.length > 1 ? ' — spans ' + (views[0].merged ? 'two days' : 'multiple days') : ''}</p>
      </button>

      {expanded && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 200, background: '#fff', display: 'flex', flexDirection: 'column' }}>
          <div className="flex items-center justify-between p-3" style={{ flexShrink: 0, borderBottom: '1px solid #ddd', paddingTop: 'calc(env(safe-area-inset-top, 0px) + 12px)' }}>
            <button
              onClick={() => setDayIndex(Math.max(0, dayIndex - 1))}
              disabled={dayIndex === 0}
              style={{ fontSize: 20, padding: '4px 12px', opacity: dayIndex === 0 ? 0.3 : 1 }}
            >
              ←
            </button>
            <span style={{ fontWeight: 700, fontSize: 14, color: '#1B1F19' }}>
              {fmtDate(views[dayIndex].dayStart.toISOString())}{views[dayIndex].merged ? ' → ' + fmtDate(new Date(views[dayIndex].dayEnd.getTime() - 1000).toISOString()) : ''}
              {views.length > 1 ? ` (day ${dayIndex + 1} of ${views.length})` : ''}
            </span>
            <button
              onClick={() => setDayIndex(Math.min(views.length - 1, dayIndex + 1))}
              disabled={dayIndex === views.length - 1}
              style={{ fontSize: 20, padding: '4px 12px', opacity: dayIndex === views.length - 1 ? 0.3 : 1 }}
            >
              →
            </button>
            <button onClick={() => setExpanded(false)} style={{ fontSize: 20, padding: '4px 12px', marginLeft: 12, fontWeight: 700, color: '#1B1F19' }}>✕</button>
          </div>
          <div style={{ flex: 1, overflowX: 'auto', overflowY: 'hidden', WebkitOverflowScrolling: 'touch' }}>
            <DriverLogDayGrid
              dayStart={views[dayIndex].dayStart} dayEnd={views[dayIndex].dayEnd} dataEnd={views[dayIndex].dataEnd} points={views[dayIndex].points}
              startCumDriving={views[dayIndex].startCumDriving} startCumOnDuty={views[dayIndex].startCumOnDuty}
              onUpdateChangeTime={onUpdateChangeTime}
              logEnded={!!log.end}
            />
          </div>
          <p className="text-xs text-center p-2" style={{ color: '#666', flexShrink: 0 }}>Scroll sideways to see the full log. Drag a duty change line left or right to correct when it happened.</p>
        </div>
      )}
    </div>
  );
}

// Paper-friendly rendering of a full HOS log — used by both the driver's
// own current-day view and the admin review folder. Deliberately separate
// from DriverLogGrid/DriverLogEditCard, which are built for on-screen
// editing (compact preview, tap-to-expand, drag handles): none of that
// works on paper, so this renders every day's grid at full size, un-draggable,
// stacked in order, alongside a plain-text duty summary.
function PrintableDriverLog({ log, driverName }) {
  const dayGrids = computeDayGrids(log);
  const sorted = [...(log.statusChanges || [])].sort((a, b) => new Date(a.time) - new Date(b.time));
  const totals = computeDutyDurations(log.statusChanges, log.end);

  return (
    <div style={{ background: '#fff', color: '#1B1F19', padding: 16 }}>
      <div className="flex items-start justify-between mb-3">
        <div>
          <p style={{ fontWeight: 700, fontSize: 16 }}>{driverName || log.driver}</p>
          <p style={{ fontSize: 12, color: '#555' }}>{fmtDate(log.start)}{!log.end ? ' · Still open' : ''}</p>
        </div>
        {(log.odometerStart || log.odometerEnd) && (
          <div style={{ fontSize: 12, textAlign: 'right', color: '#555' }}>
            {log.odometerStart && <p>Odometer start: {log.odometerStart}</p>}
            {log.odometerEnd && <p>Odometer end: {log.odometerEnd}{log.odometerEndFromNextLog ? " (from next log's start)" : ''}</p>}
          </div>
        )}
      </div>

      {dayGrids.length === 0 ? (
        <p style={{ fontSize: 12, color: '#555' }}>No status changes logged.</p>
      ) : (
        dayGrids.map((d, i) => (
          <div key={i} style={{ marginBottom: 12 }}>
            {dayGrids.length > 1 && <p style={{ fontSize: 11, fontWeight: 600, marginBottom: 4 }}>{fmtDate(d.dayStart.toISOString())} (day {i + 1} of {dayGrids.length})</p>}
            <DriverLogDayGrid
              dayStart={d.dayStart} dayEnd={d.dayEnd} dataEnd={d.dataEnd} points={d.points}
              startCumDriving={d.startCumDriving} startCumOnDuty={d.startCumOnDuty}
              logEnded={!!log.end}
            />
          </div>
        ))
      )}

      <div className="grid grid-cols-4 gap-2 my-3" style={{ fontSize: 11 }}>
        <div><span style={{ color: '#555' }}>Off duty</span><br /><strong>{fmtHours(totals.off)}</strong></div>
        <div><span style={{ color: '#555' }}>Sleeper</span><br /><strong>{fmtHours(totals.sleeper)}</strong></div>
        <div><span style={{ color: '#555' }}>Driving</span><br /><strong>{fmtHours(totals.driving)}</strong></div>
        <div><span style={{ color: '#555' }}>On duty (not driving)</span><br /><strong>{fmtHours(totals.onDuty)}</strong></div>
        <div className="col-span-4" style={{ borderTop: '1px solid #ccc', paddingTop: 4 }}><span style={{ color: '#555' }}>Total on duty (driving + on duty not driving)</span> <strong>{fmtHours(totals.driving + totals.onDuty)}</strong></div>
      </div>

      <table style={{ width: '100%', fontSize: 11, borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ color: '#555', textAlign: 'left' }}>
            <th style={{ padding: '4px 6px', borderBottom: '1px solid #ccc' }}>Time</th>
            <th style={{ padding: '4px 6px', borderBottom: '1px solid #ccc' }}>Status</th>
            <th style={{ padding: '4px 6px', borderBottom: '1px solid #ccc' }}>Note</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((c) => (
            <tr key={c.id}>
              <td style={{ padding: '4px 6px', borderBottom: '1px solid #eee', whiteSpace: 'nowrap' }}>{fmtDate(c.time)} {fmtTime(c.time)}</td>
              <td style={{ padding: '4px 6px', borderBottom: '1px solid #eee' }}>{DUTY_STATUS_LABELS[c.status]}</td>
              <td style={{ padding: '4px 6px', borderBottom: '1px solid #eee' }}>{c.note || ''}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div style={{ marginTop: 16 }}>
        {log.signature ? (
          <div>
            <p style={{ fontSize: 11, color: '#555', marginBottom: 4 }}>Driver signature:</p>
            <img src={log.signature} alt="Signature" style={{ height: 50, background: '#fff' }} />
          </div>
        ) : (
          <p style={{ fontSize: 11, color: '#555' }}>Not yet signed.</p>
        )}
      </div>
    </div>
  );
}

function DriverLogEditCard({ log, trailers, isWeekApproved, onSave, onDelete, onAddMissed, onUpdateChange, onRemoveChange, onCancel, isAdmin, onCloseLog, onSplitLog }) {
  const [closeAt, setCloseAt] = useState('');
  const [odometerStart, setOdometerStart] = useState(log.odometerStart || '');
  const [odometerEnd, setOdometerEnd] = useState(log.odometerEnd || '');
  const [startDraft, setStartDraft] = useState(isoToLocalInput(log.start));
  const [endDraft, setEndDraft] = useState(isoToLocalInput(log.end));
  const [unitDraft, setUnitDraft] = useState(log.unit || '');
  const [plateDraft, setPlateDraft] = useState(log.plate || '');
  const [homeDraft, setHomeDraft] = useState(log.homeTerminal || '');
  const [trailersDraft, setTrailersDraft] = useState(() => (trailers || []).map((t) => ({ unitName: t.unitName || '', plate: t.plate || '' })));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [addingMissed, setAddingMissed] = useState(false);
  const [missedStatus, setMissedStatus] = useState('off');
  const [missedTime, setMissedTime] = useState('');
  const [missedNote, setMissedNote] = useState('');
  const [editingChangeId, setEditingChangeId] = useState(null);
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removeReady, setRemoveReady] = useState(false);

  const sorted = [...(log.statusChanges || [])].sort((a, b) => new Date(a.time) - new Date(b.time));

  return (
    <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `2px solid ${COLORS.accent}` }}>
      <div className="flex items-center justify-between mb-3 no-print">
        <p className="font-display font-semibold">{fmtDate(log.start)} — {log.driver}</p>
        {isAdmin && (
          <button
            onClick={() => window.print()}
            className="font-display text-xs uppercase tracking-wider font-semibold px-3 py-1.5 rounded-lg transition-all hover:scale-105"
            style={{ color: COLORS.accent, background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}
          >
            🖨️ Print
          </button>
        )}
      </div>
      {isAdmin && (
        <PrintPortal>
          <PrintableDriverLog log={log} driverName={log.driver} />
        </PrintPortal>
      )}

      <div className="grid grid-cols-2 gap-3 mb-4">
        <label className="block">
          <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Odometer start</span>
          <TextInput type="number" inputMode="numeric" value={odometerStart} onChange={(e) => setOdometerStart(e.target.value)} />
        </label>
        <label className="block">
          <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Odometer end</span>
          <TextInput type="number" inputMode="numeric" value={odometerEnd} onChange={(e) => setOdometerEnd(e.target.value)} />
        </label>
        <label className="block">
          <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Unit</span>
          <TextInput value={unitDraft} onChange={(e) => setUnitDraft(e.target.value)} />
        </label>
        <label className="block">
          <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Licence plate</span>
          <TextInput value={plateDraft} onChange={(e) => setPlateDraft(e.target.value)} />
        </label>
        <label className="block col-span-2">
          <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Home terminal location</span>
          <TextInput value={homeDraft} onChange={(e) => setHomeDraft(e.target.value)} placeholder={DEFAULT_HOME_TERMINAL} />
        </label>
      </div>

      <p className="text-xs uppercase tracking-wide mb-2" style={{ color: COLORS.accent }}>Log start and end</p>
      <div className="grid grid-cols-1 gap-3 mb-4">
        <label className="block">
          <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Time in (log start)</span>
          <input type="datetime-local" value={startDraft} onChange={(e) => setStartDraft(e.target.value)} className="w-full rounded-lg px-3 py-2 text-sm font-mono" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
        </label>
        {log.end && (
          <label className="block">
            <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Time out (log end)</span>
            <input type="datetime-local" value={endDraft} onChange={(e) => setEndDraft(e.target.value)} className="w-full rounded-lg px-3 py-2 text-sm font-mono" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
          </label>
        )}
      </div>

      <p className="text-xs uppercase tracking-wide mb-2" style={{ color: COLORS.accent }}>Trailers</p>
      <div className="mb-4">
        {trailersDraft.length === 0 && <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>No trailers on this log.</p>}
        {trailersDraft.map((t, ti) => (
          <div key={ti} className="flex gap-2 mb-2 items-center">
            <TextInput value={t.unitName} onChange={(e) => setTrailersDraft((prev) => prev.map((x, i) => (i === ti ? { ...x, unitName: e.target.value } : x)))} placeholder="Trailer" className="flex-1" />
            <TextInput value={t.plate} onChange={(e) => setTrailersDraft((prev) => prev.map((x, i) => (i === ti ? { ...x, plate: e.target.value.toUpperCase() } : x)))} placeholder="Plate" autoCapitalize="characters" className="flex-1" />
            <button type="button" onClick={() => setTrailersDraft((prev) => prev.filter((_, i) => i !== ti))} className="text-xs underline shrink-0" style={{ color: '#E07A5F' }}>Remove</button>
          </div>
        ))}
        <button type="button" onClick={() => setTrailersDraft((prev) => [...prev, { unitName: '', plate: '' }])} className="text-xs underline" style={{ color: COLORS.accent }}>+ Add a trailer</button>
      </div>

      <p className="text-xs uppercase tracking-wide mb-2" style={{ color: COLORS.accent }}>Grid</p>
      <div className="mb-4">
        <DriverLogGrid log={log} onUpdateChangeTime={(changeId, newTime) => onUpdateChange(changeId, { time: newTime })} />
      </div>

      {!log.end && onCloseLog && (
        <div className="rounded-lg p-3 mb-4" style={{ background: COLORS.surfaceRaised, border: `2px solid ${COLORS.accent}` }}>
          <p className="text-sm font-semibold mb-1">This log is still open</p>
          <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Close it at the time the driver actually finished. This adds an Off Duty entry at that time and ends the log.</p>
          <input
            type="datetime-local"
            value={closeAt}
            onChange={(e) => setCloseAt(e.target.value)}
            className="w-full rounded-lg px-3 py-2 text-sm font-mono mb-2"
            style={{ background: COLORS.surface, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
          />
          <Btn onClick={async () => {
            if (!closeAt) { alert('Pick the date and time the driver finished.'); return; }
            const ok = await onCloseLog(log, new Date(closeAt).toISOString());
            if (ok !== false) setCloseAt('');
          }}>Close log at this time</Btn>
        </div>
      )}

      <p className="text-xs uppercase tracking-wide mb-2" style={{ color: COLORS.accent }}>Status changes</p>
      <div className="space-y-2 mb-3">
        {sorted.map((c, rowIdx) =>
          editingChangeId === c.id ? (
            <DriverStatusChangeEditRow
              key={c.id}
              change={c}
              onSave={(patch) => { onUpdateChange(c.id, patch); setEditingChangeId(null); }}
              onCancel={() => setEditingChangeId(null)}
            />
          ) : (
            <div key={c.id} className="rounded-lg p-2 flex items-center justify-between gap-2" style={{ background: COLORS.surfaceRaised }}>
              <div className="text-xs">
                <span className="font-mono">{fmtDate(c.time)} {fmtTime(c.time)}</span> — {DUTY_STATUS_LABELS[c.status]}
                {c.note && <span style={{ color: COLORS.inkDim }}> · {c.note}</span>}
                {c.loc && (
                  <div style={{ color: COLORS.inkDim }}>
                    {c.loc.src === 'samsara' ? '🚛' : '📍'} {locLabel(c.loc)}{typeof c.loc.lat === 'number' && <a href={`https://www.google.com/maps?q=${c.loc.lat},${c.loc.lng}`} target="_blank" rel="noopener noreferrer" className="underline ml-1" style={{ color: COLORS.accent }}>map</a>}
                  </div>
                )}
              </div>
              <div className="flex gap-2 shrink-0">
                <button onClick={() => setEditingChangeId(c.id)} className="text-xs underline" style={{ color: COLORS.accent }}>Edit</button>
                {onSplitLog && rowIdx > 0 && <button onClick={() => onSplitLog(log, c.id)} className="text-xs underline" style={{ color: COLORS.accent }}>Split</button>}
                <button onClick={() => { setRemoveTarget(c); setRemoveReady(false); setTimeout(() => setRemoveReady(true), 900); }} className="text-xs underline" style={{ color: '#E07A5F' }}>Remove</button>
              </div>
            </div>
          )
        )}
      </div>

      {removeTarget && (
        <div className="fixed inset-0 z-50 flex items-start justify-center px-4" style={{ background: 'rgba(0,0,0,0.75)', paddingTop: '18vh' }}>
          <div className="w-full max-w-sm rounded-xl p-5" style={{ background: COLORS.surface, border: `2px solid ${COLORS.accent}` }}>
            <p className="font-display font-semibold mb-2">Remove this entry?</p>
            <p className="text-sm font-mono mb-1">{fmtDate(removeTarget.time)} {fmtTime(removeTarget.time)}</p>
            <p className="text-sm mb-4">{DUTY_STATUS_LABELS[removeTarget.status] || removeTarget.status}{removeTarget.note ? ' · ' + removeTarget.note : ''}</p>
            <p className="text-xs mb-4" style={{ color: COLORS.inkDim }}>This can't be undone.</p>
            <Btn onClick={() => setRemoveTarget(null)} className="w-full mb-10">Keep it</Btn>
            <div className="flex justify-start">
              <button
                disabled={!removeReady}
                onClick={() => { const id = removeTarget.id; setRemoveTarget(null); onRemoveChange(id); }}
                className="text-sm underline px-3 py-2"
                style={{ color: removeReady ? '#E07A5F' : COLORS.inkDim, opacity: removeReady ? 1 : 0.4 }}
              >
                Yes, remove it
              </button>
            </div>
          </div>
        </div>
      )}

      {addingMissed ? (
        <div className="rounded-lg p-3 mb-4" style={{ background: COLORS.surfaceRaised }}>
          <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Add a status that was missed at the time:</p>
          <select
            value={missedStatus}
            onChange={(e) => setMissedStatus(e.target.value)}
            className="w-full rounded-lg px-3 py-2 text-sm mb-2 focus:outline-none focus:ring-2"
            style={{ background: COLORS.surface, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
          >
            {Object.entries(DUTY_STATUS_LABELS).map(([status, label]) => <option key={status} value={status}>{label}</option>)}
          </select>
          <input
            type="datetime-local"
            value={missedTime}
            onChange={(e) => setMissedTime(e.target.value)}
            className="w-full rounded-lg px-3 py-2 text-sm mb-2 font-mono focus:outline-none focus:ring-2"
            style={{ background: COLORS.surface, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
          />
          <TextInput value={missedNote} onChange={(e) => setMissedNote(e.target.value)} placeholder="Note (optional)" className="w-full mb-2" />
          <div className="flex gap-2">
            <Btn
              onClick={() => {
                if (!missedTime) return;
                onAddMissed(missedStatus, missedTime, missedNote);
                setAddingMissed(false); setMissedTime(''); setMissedNote('');
              }}
              disabled={!missedTime}
            >
              Add it
            </Btn>
            <Btn variant="ghost" onClick={() => setAddingMissed(false)}>Cancel</Btn>
          </div>
        </div>
      ) : (
        <button onClick={() => setAddingMissed(true)} className="text-xs underline mb-4" style={{ color: COLORS.accent }}>+ Add a missed status</button>
      )}

      {confirmDelete ? (
        <div className="rounded-lg p-3 mb-3" style={{ background: COLORS.surfaceRaised }}>
          <p className="text-sm mb-2" style={{ color: COLORS.inkDim }}>Delete this whole log? This can't be undone.</p>
          <div className="flex gap-2">
            <Btn variant="danger" onClick={onDelete}>Yes, delete it</Btn>
            <Btn variant="ghost" onClick={() => setConfirmDelete(false)}>Cancel</Btn>
          </div>
        </div>
      ) : (
        <div className="flex gap-2 flex-wrap">
          <Btn onClick={() => {
            const newStartMs = new Date(startDraft).getTime();
            const newEndMs = log.end ? new Date(endDraft).getTime() : null;
            if (isNaN(newStartMs)) { alert('Pick a valid time in.'); return; }
            if (log.end && isNaN(newEndMs)) { alert('Pick a valid time out.'); return; }
            if (newStartMs > Date.now() + 60000 || (newEndMs && newEndMs > Date.now() + 60000)) { alert("That time hasn't happened yet."); return; }
            if (newEndMs && newEndMs <= newStartMs) { alert('Time out has to be after time in.'); return; }
            if (isWeekApproved && (isWeekApproved(localDateStr(new Date(newStartMs))) || (newEndMs && isWeekApproved(localDateStr(new Date(newEndMs)))))) { alert('That time is more than 7 days ago, so it is locked. Ask admin to change it.'); return; }
            const startChanged = newStartMs !== new Date(log.start).getTime();
            const endChanged = !!log.end && newEndMs !== new Date(log.end).getTime();
            const patch = { odometerStart, odometerEnd, unit: unitDraft.trim(), plate: plateDraft.trim().toUpperCase(), homeTerminal: homeDraft.trim(), trailersEdited: true, trailers: trailersDraft.map((t) => ({ unitName: t.unitName.trim(), plate: t.plate.trim().toUpperCase() })).filter((t) => t.unitName) };
            if (startChanged) patch.start = new Date(newStartMs).toISOString();
            if (endChanged) patch.end = new Date(newEndMs).toISOString();
            // The first entry is the shift start; keep it lined up with the new time in.
            const first = sorted[0];
            const firstFollowsStart = first && new Date(first.time).getTime() === new Date(log.start).getTime();
            const earlier = sorted.filter((c) => new Date(c.time).getTime() < newStartMs && !(firstFollowsStart && c.id === first.id));
            // The closing Off Duty is the log's end — keep it lined up with the new time out (like the first entry follows the time in).
            const closing = sorted.length > 1 ? sorted[sorted.length - 1] : null;
            const closingFollowsEnd = !!(log.end && closing && (closing.note === 'Ending shift' || Math.abs(new Date(closing.time).getTime() - new Date(log.end).getTime()) <= 60000));
            const later = endChanged ? sorted.filter((c) => new Date(c.time).getTime() > newEndMs && !(closingFollowsEnd && c.id === closing.id)) : [];
            if ((earlier.length || later.length) && !confirm('Some status entries fall outside the new time in / time out. They will stay as they are — fix them below if needed. Save anyway?')) return;
            onSave(patch);
            if (startChanged && firstFollowsStart && onUpdateChange) onUpdateChange(first.id, { time: patch.start });
            if (endChanged && closingFollowsEnd && onUpdateChange) onUpdateChange(closing.id, { time: patch.end });
          }}>Save changes</Btn>
          <Btn variant="ghost" onClick={onCancel}>Cancel</Btn>
          {onDelete && <button onClick={() => setConfirmDelete(true)} className="text-xs underline ml-auto" style={{ color: '#E07A5F' }}>Delete log</button>}
        </div>
      )}
    </div>
  );
}

function DriverStatusChangeEditRow({ change, onSave, onCancel }) {
  const [status, setStatus] = useState(change.status);
  const [place, setPlace] = useState((change.loc && change.loc.place) || '');
  const [time, setTime] = useState(() => isoToLocalInput(change.time));
  const [note, setNote] = useState(change.note || '');
  return (
    <div className="rounded-lg p-3" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.accent}` }}>
      <select
        value={status}
        onChange={(e) => setStatus(e.target.value)}
        className="w-full rounded-lg px-3 py-2 text-sm mb-2 focus:outline-none focus:ring-2"
        style={{ background: COLORS.surface, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
      >
        {Object.entries(DUTY_STATUS_LABELS).map(([s, label]) => <option key={s} value={s}>{label}</option>)}
      </select>
      <input
        type="datetime-local"
        value={time}
        onChange={(e) => setTime(e.target.value)}
        className="w-full rounded-lg px-3 py-2 text-sm mb-2 font-mono focus:outline-none focus:ring-2"
        style={{ background: COLORS.surface, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
      />
      <TextInput value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" className="w-full mb-2" />
      <TextInput value={place} onChange={(e) => setPlace(e.target.value)} placeholder={change.loc && typeof change.loc.lat === 'number' ? 'Location (GPS: ' + change.loc.lat.toFixed(4) + ', ' + change.loc.lng.toFixed(4) + ')' : 'Location (optional)'} className="w-full mb-2" />
      <div className="flex gap-2">
        <Btn onClick={() => {
          const p = place.trim();
          const hasCoords = change.loc && typeof change.loc.lat === 'number';
          let loc = change.loc || null;
          if (p) loc = { ...(change.loc || {}), place: p };
          else if (hasCoords) { loc = { ...change.loc }; delete loc.place; }
          else loc = null;
          onSave({ status, time: new Date(time).toISOString(), note, loc });
        }}>Save</Btn>
        <Btn variant="ghost" onClick={onCancel}>Cancel</Btn>
      </div>
    </div>
  );
}

