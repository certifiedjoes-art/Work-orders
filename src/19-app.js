function App({ personalTrackingOn, setPersonalTrackingOn }) {
  // If we already have cached data from a previous session, skip the loading
  // screen entirely — show it immediately, then let Firebase update it live
  // once (if) a connection is available. Only show "loading" on a true first
  // run with nothing cached yet.
  const [loading, setLoading] = useState(() => cacheGet('orders', null) === null);
  const [loadingTooLong, setLoadingTooLong] = useState(false);
  // The loading screen (buncher animation) stays up for at least 5 seconds, but
  // only when it hasn't been shown in the last LOADING_SCREEN_RESET_HOURS. Opened
  // again within that window, the app goes straight in. (If the app genuinely has
  // nothing saved yet to show, the loading screen still appears until data arrives.)
  const LOADING_SCREEN_RESET_HOURS = 12;
  const [minLoadDone, setMinLoadDone] = useState(() => {
    try {
      const last = parseInt(localStorage.getItem('loadingScreenShownAt') || '0', 10);
      return !!last && (Date.now() - last) < LOADING_SCREEN_RESET_HOURS * 3600 * 1000;
    } catch (e) { return false; }
  });
  useEffect(() => {
    if (minLoadDone) return undefined;
    try { localStorage.setItem('loadingScreenShownAt', String(Date.now())); } catch (e) { /* ignore */ }
    const t = setTimeout(() => setMinLoadDone(true), 5000);
    return () => clearTimeout(t);
  }, []);
  const [mechanics, setMechanics] = useState(() => cacheGet('mechanics', []));
  const [units, setUnits] = useState(() => cacheGet('units', []));
  const [unitTypes, setUnitTypes] = useState(() => cacheGet('unitTypes', {})); // { [unitName]: 'buncher'|'processor'|...|'truck'|'other' } — tags a real work-order unit for production/mechanic tracking
  const [machineIconOverrides, setMachineIconOverrides] = useState(() => cacheGet('machineIconOverrides', {})); // { [type]: imageUrl } — admin-uploaded custom icon, takes priority over MACHINE_ICON_IMAGES/SVGS/emoji
  const [unitIconOverrides, setUnitIconOverrides] = useState(() => cacheGet('unitIconOverrides', {})); // { [unitSlug]: imageUrl } — more specific than machineIconOverrides, takes top priority
  const [uploadingUnitIconSlug, setUploadingUnitIconSlug] = useState(null);
  const [iconUploadPct, setIconUploadPct] = useState(0);
  const [uploadingMachineIconType, setUploadingMachineIconType] = useState(null);
  const [orders, setOrders] = useState(() => cacheGet('orders', []));
  const [ordersLive, setOrdersLive] = useState(false);
  const [historyAll, setHistoryAll] = useState(false); // "Load older" (admin / safety)
  const [currentMechanic, setCurrentMechanic] = useState(null);
  const [campShowEveryone, setCampShowEveryone] = useState(false);
  const [screen, setScreen] = useState('login');
  // If this phone is about to sign itself back in (still inside the stay-signed-in
  // window), keep our loading screen up until it lands on its real screen — otherwise
  // the login screen (and its banners) flashes for a second first.
  const [autoSignInPending, setAutoSignInPending] = useState(() => {
    try {
      if (isCampIpad()) return false;
      const name = localStorage.getItem('sessionMechanic');
      const last = parseInt(localStorage.getItem('sessionLastActive'), 10) || 0;
      const h = parseFloat(localStorage.getItem('sessionHours'));
      return !!name && (Date.now() - last) < (isNaN(h) ? 12 : h) * 3600 * 1000;
    } catch (e) { return false; }
  });
  useEffect(() => {
    if (!autoSignInPending) return undefined;
    const t = setTimeout(() => setAutoSignInPending(false), 8000); // never get stuck
    return () => clearTimeout(t);
  }, [autoSignInPending]);
  useEffect(() => { if (screen !== 'login' && autoSignInPending) setAutoSignInPending(false); }, [screen, autoSignInPending]);
  useEffect(() => { window.__appScreen = screen; }, [screen]); // read by the auto-update check in <head>
  const [lang, setLang] = useState(() => localStorage.getItem('appLang') || 'en');
  const setLangPersist = (l) => {
    localStorage.setItem('appLang', l);
    setLang(l);
  };
  const [customPdtStrings, setCustomPdtStrings] = useState({});
  const [mechanicEmails, setMechanicEmails] = useState({});
  const [pushTokens, setPushTokens] = useState({});
  const [mechanicSchedules, setMechanicSchedules] = useState({});
  const [pushMessages, setPushMessages] = useState({});
  const [editingScheduleFor, setEditingScheduleFor] = useState(null);
  const [editingTrainingFor, setEditingTrainingFor] = useState(null);
  const [inviteNameDraft, setInviteNameDraft] = useState('');
  const [inviteEmailDraft, setInviteEmailDraft] = useState('');
  const [generatedInviteLink, setGeneratedInviteLink] = useState(null);
  const [generatingInvite, setGeneratingInvite] = useState(false);
  const [showEmailPrompt, setShowEmailPrompt] = useState(false);
  const [showPushPrompt, setShowPushPrompt] = useState(false);
  const [loginTokenState, setLoginTokenState] = useState(null); // { token, mechanic } | 'invalid' | null while checking
  // Read once at mount — a signing link is a dead-end, single-purpose page,
  // so there's no need to re-check this on every render the way the other
  // token flows below do (those need to distinguish "still checking" from
  // "checked and invalid"; this one hands the whole thing off to
  // PublicSignScreen, which does its own validation against the Cloud
  // Function).
  const [signTokenValue] = useState(() => new URLSearchParams(window.location.search).get('signToken'));
  const [inviteTokenState, setInviteTokenState] = useState(null); // { token, name } | 'invalid' | 'used' | null while checking
  const [inviteConsumed, setInviteConsumed] = useState(false);
  const [customPdtJokes, setCustomPdtJokes] = useState([]);
  const t = (key) => {
    // Admins get a bare arrow everywhere, since "back" always means "back
    // to Admin" for them now (see landingScreenFor) — full "Back to board"
    // wording only makes sense for the crew, who land on their actual
    // work screen (shift/dashboard) instead.
    if (key === 'backToBoard' && isAdmin) return '←';
    if (lang === 'pdt' && customPdtStrings[key]) return customPdtStrings[key];
    return (translations[lang] && translations[lang][key]) || translations.en[key] || key;
  };
  const [activeUnit, setActiveUnit] = useState(null);
  const [activeOrderId, setActiveOrderId] = useState(null);
  const [newMechanicName, setNewMechanicName] = useState('');
  const [newUnitName, setNewUnitName] = useState('');
  const [newUnitTypeDraft, setNewUnitTypeDraft] = useState('');
  const [editingUnitName, setEditingUnitName] = useState(null);
  const [editingPlateForUnit, setEditingPlateForUnit] = useState(null);
  const [plateDraftText, setPlateDraftText] = useState('');
  const [newUnitPlate, setNewUnitPlate] = useState('');
  const [editingDriversForUnit, setEditingDriversForUnit] = useState(null);
  const [renamedUnitText, setRenamedUnitText] = useState('');
  const [showAddUnit, setShowAddUnit] = useState(false);
  const [showAddOrder, setShowAddOrder] = useState(false);
  const [scanningReceipt, setScanningReceipt] = useState(false);
  const [scanReviewData, setScanReviewData] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [templates, setTemplates] = useState(() => cacheGet('templates', []));
  const [showNewTemplate, setShowNewTemplate] = useState(false);
  const [confirmDeleteTemplate, setConfirmDeleteTemplate] = useState(null);
  const [attachTemplateId, setAttachTemplateId] = useState('');
  const [isOnline, setIsOnline] = useState(true);
  const [pendingWriteCount, setPendingWriteCount] = useState(() => loadPendingWrites().length);
  const [pins, setPins] = useState({});
  const [authMigrated, setAuthMigrated] = useState(() => cacheGet('authMigrated', {}));
  const [firebaseUser, setFirebaseUser] = useState(undefined); // undefined = still checking, null = signed out

  // ---- Unified Shift screen data (ported from the standalone Timesheets app) ----
  const [roles, setRoles] = useState(() => cacheGet('roles', {})); // { [slug]: 'employee'|'foreman'|'admin' }
  const [unitAssignments, setUnitAssignments] = useState(() => cacheGet('unitAssignments', {})); // { [slug]: unitName } — a service truck or a production machine. Which one it is determines mechanic vs. production automatically.
  const [fixOutEntryVal, setFixOutEntryVal] = useState(''); // My Timesheets: datetime-local for closing a forgotten timecard
  const [fixOutShiftVal, setFixOutShiftVal] = useState(''); // My Timesheets: same, for a forgotten production shift
  const [cookDate, setCookDate] = useState(() => localDateStr());
  const [cookNotes, setCookNotes] = useState(null); // null = show what's already saved for that day
  const [cookMsg, setCookMsg] = useState('');
  const [cookFixOut, setCookFixOut] = useState(''); // datetime-local value for fixing a forgotten cook clock-out
  const [altUnitAssignments, setAltUnitAssignments] = useState(() => cacheGet('altUnitAssignments', {})); // { [slug]: (unitName | '__mechanic__')[] } — any additional jobs someone regularly switches into, beyond their primary. Missing/empty = no alternates, behaves exactly as before.
  // Training required before someone gets into the app — set per employee
  // at invite time (see the invite form's checklist). { [slug]: courseKey[] }.
  // Empty/missing = nothing required, same as every existing employee today.
  const [requiredTraining, setRequiredTrainingState] = useState(() => cacheGet('requiredTraining', {}));
  // Training assigned to an existing employee by admin/safety (see
  // toggleAssignedTraining) — same shape as requiredTraining but never
  // blocks access; just follows them as a reminder until each item is
  // done (see the Safety page banner).
  const [assignedTraining, setAssignedTraining] = useState(() => cacheGet('assignedTraining', {}));
  // Emergency response phone numbers — an ordered list of header rows
  // ("Ambulance", "RCMP", "Mill") interspersed with contact rows (name +
  // phone), edited by admin/safety and visible to everyone. One flat
  // ordered array rather than grouped-by-header data so headers and
  // contacts can be freely reordered/interspersed with the same drag
  // list (see LongPressReorderList).
  const [emergencyContacts, setEmergencyContacts] = useState(() => cacheGet('emergencyContacts', []));
  // Which drivers are assigned to which vehicle/unit — purely a lookup
  // for "who normally drives this," shown when tapping a vehicle on the
  // map (see MachineMarkerDetail). Deliberately separate from
  // unitAssignments (which drives job type / timesheets) and from
  // openTracks/activeTrack (who's actually clocked in right now) — this
  // is just a static label, no connection to time or production.
  // { [slugForUnit(unit)]: driverName[] }.
  const [vehicleDriverAssignments, setVehicleDriverAssignments] = useState(() => cacheGet('vehicleDriverAssignments', {}));
  // Populated by the Samsara-polling Cloud Function, keyed by slugForUnit:
  // { [slug]: { hours, voltage, updatedAt } }. Voltage/hours show up here
  // automatically once that function is deployed — nothing else to wire
  // up client-side when it lands.
  const [samsaraDiagnostics, setSamsaraDiagnostics] = useState(() => cacheGet('samsaraDiagnostics', {}));
  // Units where the low-voltage banner/warning is muted, keyed by
  // slugForUnit: { [slug]: true }. For units with a physical battery
  // master switch — voltage reads low/zero whenever it's just switched
  // off (parked), not an actual charging problem, so the mechanic can
  // turn monitoring off for that specific unit from Unit Numbers. Engine
  // hours / oil-change tracking for that unit is unaffected — this only
  // silences the voltage side.
  const [voltageMonitoringDisabled, setVoltageMonitoringDisabled] = useState(() => cacheGet('voltageMonitoringDisabled', {}));
  // Hours-at-last-oil-change per unit, keyed by slugForUnit: { [slug]: hours }.
  // Set manually from Unit Numbers, and auto-reset to the unit's current
  // Samsara hours whenever an order tagged oilChangeDue gets closed.
  const [oilChangeBaselines, setOilChangeBaselines] = useState(() => cacheGet('oilChangeBaselines', {}));
  const [oilChangeDates, setOilChangeDates] = useState(() => cacheGet('oilChangeDates', {}));
  const [oilReminders, setOilReminders] = useState(() => cacheGet('oilChangeReminders', {}));
  const [oilManualHours, setOilManualHours] = useState(() => cacheGet('oilChangeManualHours', {}));
  const [driverHomeTerminals, setDriverHomeTerminals] = useState(() => cacheGet('driverHomeTerminals', {}));
  const [unitPlates, setUnitPlates] = useState(() => cacheGet('unitPlates', {}));
  const [editingOilBaselineForUnit, setEditingOilBaselineForUnit] = useState(null);
  const [diagExpanded, setDiagExpanded] = useState(null);
  const [diagSearch, setDiagSearch] = useState('');
  const [viewAsExample, setViewAsExample] = useState(null); // { unit, role } while previewing a blank example job
  const [diagExampleChoice, setDiagExampleChoice] = useState('');
  const [stuckTracks, setStuckTracks] = useState(null);
  const [stuckStatus, setStuckStatus] = useState('');
  // Completion record for watch-only (noQuiz) job-hazard courses, which
  // don't produce a trainingRecords quiz entry — { [slug]: { [courseKey]: timestamp } }.
  const [receipts, setReceipts] = useState(() => cacheGet('receipts', [])); // [{ id, employee, date, amount, note, photoUrl, createdAt, reimbursed }]
  const [savingReceipt, setSavingReceipt] = useState(false);
  const [woodlandsUrlSetting, setWoodlandsUrlSetting] = useState(() => cacheGet('woodlandsUrl', '')); // admin-editable link to the Woodlands Training course; falls back to the built-in default
  const [editingWoodlandsUrl, setEditingWoodlandsUrl] = useState(false);
  const [woodlandsUrlDraft, setWoodlandsUrlDraft] = useState('');
  const [videoWatched, setVideoWatched] = useState(() => cacheGet('videoWatched', {}));
  const [blocks, setBlocks] = useState([]);
  // Start from what this phone saved last (plus any clock-in/out not yet sent to the
  // server) so an open shift is recognised even with no signal at app start.
  const [productionShifts, setProductionShifts] = useState(() => applyPendingWrites('productionShifts', cacheGet('productionShifts', [])));
  const [driverLogsLive, setDriverLogsLive] = useState(false); // true once the live Firebase copy of the logs has arrived
  const [driverLogs, setDriverLogs] = useState(() => cacheGet('driverLogs', [])); // hours-of-service log book — winch truck driver only, separate from paid clock-in
  const [driverLogApprovals, setDriverLogApprovals] = useState(() => cacheGet('driverLogApprovals', {}));
  const [itemApprovals, setItemApprovals] = useState(() => cacheGet('itemApprovals', {}));
  const [approvalSelectedId, setApprovalSelectedId] = useState(null);
  const [showApprovedItems, setShowApprovedItems] = useState(false);
  const [approvalsFrom, setApprovalsFrom] = useState('team');
  const [preTripInspections, setPreTripInspections] = useState(() => cacheGet('preTripInspections', []));
  const [maps, setMaps] = useState(() => cacheGet('maps', [])); // [{id, name, isPublic, isDefault, addedBy}] — real file content comes in a later stage
  // Maps loaded straight from a file on this device (AirDrop/email → Files),
  // never touch Firebase, and only ever exist on this one iPad — see
  // addLocalMapFromFile. Kept separate from `maps` so admin actions that
  // write to Firebase (delete, publish, set default) can't accidentally
  // target one of these.
  const [localMaps, setLocalMaps] = useState(() => cacheGet('localMaps', []));
  const [addingLocalMap, setAddingLocalMap] = useState(false);
  const [safetyDocs, setSafetyDocs] = useState(() => cacheGet('safetyDocs', [])); // [{id, title, category, url, fileName, addedBy, addedAt}]
  const [uploadingSafetyDoc, setUploadingSafetyDoc] = useState(false);
  const [driverDocuments, setDriverDocuments] = useState(() => cacheGet('driverDocuments', []));
  const [uploadingDriverDoc, setUploadingDriverDoc] = useState(false);
  const [expandedSafetyCategory, setExpandedSafetyCategory] = useState(null);
  const [documentsFolderExpanded, setDocumentsFolderExpanded] = useState(false);
  const [safetyCategoryOrder, setSafetyCategoryOrder] = useState(() => cacheGet('safetyCategoryOrder', []));
  const [safetyAccordionOrder, setSafetyAccordionOrder] = useState(() => cacheGet('safetyAccordionOrder', []));
  const [jobHazardsExpanded, setJobHazardsExpanded] = useState(false);
  const [selectedJobHazard, setSelectedJobHazard] = useState(null); // JOB_HAZARDS key, or null (showing the job picker)
  const [emergencyContactsExpanded, setEmergencyContactsExpanded] = useState(false);
  const [emergencyContactsEditMode, setEmergencyContactsEditMode] = useState(false);
  const [trainingExpanded, setTrainingExpanded] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState(null); // TRAINING_COURSES key, or null
  const [courseStage, setCourseStage] = useState('modules'); // 'modules' | 'video' | 'quiz' | 'result'
  const [videoSlideIndex, setVideoSlideIndex] = useState(0);
  const [videoSpeaking, setVideoSpeaking] = useState(false);
  const [audioDebugMsg, setAudioDebugMsg] = useState(''); // temporary diagnostic — shows exactly why narration failed, if it does
  const [videoPaused, setVideoPaused] = useState(false); // true only when deliberately paused mid-clip — distinct from "finished" or "not yet started"
  // Locks the page behind it from scrolling while the full-screen training
  // video is open — belt-and-suspenders alongside the video's own opaque
  // background, so there's no way to see the app peeking through at the
  // edges on any device.
  useEffect(() => {
    if (courseStage !== 'video') return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [courseStage]);
  const [videoCaptionsOn, setVideoCaptionsOn] = useState(true);
  const [ttsVoices, setTtsVoices] = useState([]);
  const [ttsVoiceURI, setTtsVoiceURI] = useState(() => {
    try { return localStorage.getItem('trainingVoiceURI') || ''; } catch (e) { return ''; }
  });
  // Holds whichever pre-recorded narration clip is currently playing, so
  // the Pause button (and switching slides) can stop it. Kept as a plain
  // ref rather than state since audio playback control doesn't need
  // re-renders — only the derived "is something playing" flag does.
  const trainingAudioRef = useRef(null);
  // Tracks which slide index we've already auto-started narration for, so
  // the slideshow-style auto-advance (see courseStage 'video' below) only
  // triggers once per slide instead of re-firing on every unrelated
  // re-render (e.g. a Firebase listener updating some other piece of
  // state). Reset to -1 whenever a video is (re)started.
  const autoplayedSlideRef = useRef(-1);
  const [quizAnswers, setQuizAnswers] = useState({}); // { questionIndex: optionIndex }
  // Per-attempt shuffled copies — regenerated every time a quiz/video
  // starts (see startQuizSession below) so the same questions don't
  // always appear in the same order with the correct answer sitting in
  // the same spot every time, which just teaches "it's the third option"
  // instead of the actual material.
  const [sessionQuiz, setSessionQuiz] = useState(null); // course.quiz, same length/index positions, options shuffled + correct re-mapped per question
  const [sessionQuizOrder, setSessionQuizOrder] = useState(null); // shuffled array of indices into sessionQuiz — display order only, for the flat (non-video) quiz screen
  const [sessionCheckpointQuestions, setSessionCheckpointQuestions] = useState(null); // { moduleIndex: [question, question, ...] } — this attempt's randomly-drawn checkpoint questions, video-mode courses only
  const [quizResult, setQuizResult] = useState(null); // { scorePercent, passed, recordId }
  const [certSignatureDraft, setCertSignatureDraft] = useState(null); // data URL from SignaturePad, for either employee or employer signing
  const [inspectionsExpanded, setInspectionsExpanded] = useState(false);
  const [incidentReportingExpanded, setIncidentReportingExpanded] = useState(false);
  const [showAddSafetyDoc, setShowAddSafetyDoc] = useState(null); // category name, or null
  const [showScanSafetyDoc, setShowScanSafetyDoc] = useState(null); // category name, or null
  const [safetyDocActionBusy, setSafetyDocActionBusy] = useState(null); // doc id currently printing/sending, or null
  const [openingSafetyDocId, setOpeningSafetyDocId] = useState(null);
  const warmedSafetyDocIds = useRef(new Set());
  const [safetyInspections, setSafetyInspections] = useState(() => cacheGet('safetyInspections', []));
  const [trainingRecords, setTrainingRecords] = useState(() => cacheGet('trainingRecords', []));
  const [trainingMatrix, setTrainingMatrix] = useState(() => cacheGet('trainingMatrix', []));
  const [trainingMatrixExpanded, setTrainingMatrixExpanded] = useState(false);
  const [matrixDrag, setMatrixDrag] = useState(null); // {id, name, x, y, overCat} while a name is being dragged
  const matrixDragRef = useRef(null);
  const matrixSuppressClickRef = useRef(false);
  const [editingTrainingPersonId, setEditingTrainingPersonId] = useState(null); // null = list view; 'new' = add form; else a person's id
  const [submittingTrainingPerson, setSubmittingTrainingPerson] = useState(false);
  const [importingTrainingMatrix, setImportingTrainingMatrix] = useState(false);
  const [incidentReports, setIncidentReports] = useState(() => cacheGet('incidentReports', []));
  const [nearMissRequests, setNearMissRequests] = useState(() => cacheGet('nearMissRequests', []));
  const [showRequestNearMiss, setShowRequestNearMiss] = useState(false);
  const [requestNearMissTarget, setRequestNearMissTarget] = useState('');
  const [sendingNearMissRequest, setSendingNearMissRequest] = useState(false);
  const [fillingNearMissRequestId, setFillingNearMissRequestId] = useState(undefined); // undefined = not open; null = open but no specific request tied to it; else the request's id
  const [submittingNearMiss, setSubmittingNearMiss] = useState(false);
  const [newIncidentReportOpen, setNewIncidentReportOpen] = useState(false);
  const [reportingQuickIncident, setReportingQuickIncident] = useState(false); // employee-facing "Report an Incident" quick form
  const [submittingQuickIncident, setSubmittingQuickIncident] = useState(false);
  const [viewingIncidentReportId, setViewingIncidentReportId] = useState(null);
  const [submittingIncidentReport, setSubmittingIncidentReport] = useState(false);
  const [incidentReportActionBusy, setIncidentReportActionBusy] = useState(null);
  const [safetyInspectionType, setSafetyInspectionType] = useState(null); // one of SAFETY_INSPECTION_TYPES.key, or null (showing the menu)
  const [checklistItemsExpanded, setChecklistItemsExpanded] = useState(false); // toggles the inline reorderable checklist panel on Vehicle/Equipment/Yard inspections
  const [workerOrientations, setWorkerOrientations] = useState(() => cacheGet('workerOrientations', []));
  const [workerOrientationType, setWorkerOrientationType] = useState(null); // 'employeeOrientation' | 'operatorTraining' | null
  const [newWorkerOrientationOpen, setNewWorkerOrientationOpen] = useState(false);
  const [viewingWorkerOrientationId, setViewingWorkerOrientationId] = useState(null);
  const [submittingWorkerOrientation, setSubmittingWorkerOrientation] = useState(false);
  const [workerOrientationExpanded, setWorkerOrientationExpanded] = useState(false);
  const [inspectionChecklistOrder, setInspectionChecklistOrder] = useState(() => cacheGet('inspectionChecklistOrder', {}));
  const [safetyInspectionSite, setSafetyInspectionSite] = useState(null); // which site's list is expanded, for types that are bySite
  const [newYardInspectionOpen, setNewYardInspectionOpen] = useState(false);
  const [newVehicleInspectionOpen, setNewVehicleInspectionOpen] = useState(false);
  const [newEquipmentInspectionOpen, setNewEquipmentInspectionOpen] = useState(false);
  const [viewingSafetyInspectionId, setViewingSafetyInspectionId] = useState(null);
  const oilAutoInFlight = useRef({});
  const [submittingSafetyInspection, setSubmittingSafetyInspection] = useState(false);
  const [fuelTankExtraUnits, setFuelTankExtraUnits] = useState(() => cacheGet('fuelTankExtraUnits', []));
  const [fuelTankRemindersPaused, setFuelTankRemindersPaused] = useState(() => cacheGet('fuelTankRemindersPaused', false));
  const [addingFuelTankUnit, setAddingFuelTankUnit] = useState(false);
  const [newFuelTankUnitName, setNewFuelTankUnitName] = useState('');
  const [fuelTankMonth, setFuelTankMonth] = useState(() => new Date().toISOString().slice(0, 7)); // 'YYYY-MM'
  const [editingFuelTankUnit, setEditingFuelTankUnit] = useState(null);
  const [fuelTankSubcontractors, setFuelTankSubcontractors] = useState(() => cacheGet('fuelTankSubcontractors', [])); // [{ name, units: [] }]
  const [fuelTankSubsOpen, setFuelTankSubsOpen] = useState(false);
  const [addingSubcontractor, setAddingSubcontractor] = useState(false);
  const [newSubcontractorName, setNewSubcontractorName] = useState('');
  const [addingSubUnitFor, setAddingSubUnitFor] = useState(null); // company name currently getting a new unit
  const [newSubUnitName, setNewSubUnitName] = useState('');
  // The Fuel Tank Ledger's row order: only actual vehicles (trucks and
  // pickups — the ones that carry a slip tank), grouped by their letter
  // prefix (all V's together, all S's together, etc.) and sorted
  // numerically within each group, so V4 comes before V12 rather than
  // string-sorting them the wrong way. A ledger-only extra unit slots into
  // its matching prefix group the same as any other unit.
  const fuelTankUnitSortKey = (u) => {
    const m = u.match(/^([A-Za-z]+)-?(\d+)?/);
    const prefix = m ? m[1].toUpperCase() : u.toUpperCase();
    const num = m && m[2] ? parseInt(m[2], 10) : 0;
    return { prefix, num };
  };
  // Units taken off the ledger are stored as "!hide:<unit>" entries in the
  // same fuelTankExtraUnits list (no new Firebase path needed).
  const fuelTankHiddenUnits = fuelTankExtraUnits.filter((u) => typeof u === 'string' && u.startsWith('!hide:')).map((u) => u.slice(6));
  const fuelTankRealExtraUnits = fuelTankExtraUnits.filter((u) => !(typeof u === 'string' && u.startsWith('!')));
  const campUnits = readMetaList(fuelTankExtraUnits, META_CAMP_UNITS) || [];
  const campTanks = readMetaList(fuelTankExtraUnits, META_CAMP_TANKS) || CAMP_TANK_SEED;
  const campTankKeys = campTanks.map((t) => campTankKey(t.name));
  const matrixHeaders = readMetaList(fuelTankExtraUnits, META_MATRIX_HEADERS) || TRAINING_MATRIX_CATEGORIES;
  MATRIX_HEADERS_LIVE = matrixHeaders;
  const [unitTabs, setUnitTabs] = useState({ vehicle: 'vehicle', equipment: 'equipment', fuelTank: 'vehicle' });
  const setUnitTab = (type, tab) => setUnitTabs((prev) => ({ ...prev, [type]: tab }));
  const saveMetaEntry = async (prefix, value) => {
    const next = writeMetaList(fuelTankExtraUnits, prefix, value);
    setFuelTankExtraUnits(next);
    cacheSet('fuelTankExtraUnits', next);
    await queueWrite('fuelTankExtraUnits', { kind: 'setWhole', value: next });
  };
  const fuelTankLedgerUnits = [
    ...units.filter((u) => { const t = unitTypes[slugForUnit(u)]; return t === 'truck' || t === 'pickup'; }),
    ...fuelTankRealExtraUnits,
  ].filter((u) => !fuelTankHiddenUnits.includes(u)).sort((a, b) => {
    const ka = fuelTankUnitSortKey(a);
    const kb = fuelTankUnitSortKey(b);
    return ka.prefix.localeCompare(kb.prefix) || ka.num - kb.num || a.localeCompare(b);
  });
  // Flags any unit whose last fuel tank inspection is 25+ days old (or has
  // never had one) — a 5-day heads-up on the roughly-monthly cycle these
  // need to stay current on. This only surfaces as an in-app banner/badge
  // when someone opens the Safety page; it can't push a notification to a
  // closed app on its own (that needs a small server-side scheduled job —
  // flagged separately, not something this file alone can do). Comes back
  // empty while paused (seasonal shutdown), so every banner/badge that
  // reads from this just naturally goes quiet — nothing else to gate.
  const subUnitKey = (company, unit) => `${company}: ${unit}`;
  const fuelTankSubUnitKeys = fuelTankSubcontractors.flatMap((c) => (c.units || []).map((u) => subUnitKey(c.name, u)));
  const fuelTankDueSoonUnits = fuelTankRemindersPaused ? [] : [...fuelTankLedgerUnits, ...fuelTankSubUnitKeys, ...campTankKeys].filter((u) => {
    const records = safetyInspections.filter((r) => r.type === 'fuelTank' && r.unit === u);
    if (records.length === 0) return true;
    const latest = records.reduce((a, b) => ((a.dateOfInspection || '') > (b.dateOfInspection || '') ? a : b));
    const days = (Date.now() - new Date(latest.dateOfInspection).getTime()) / 86400000;
    return days >= 25;
  });
  const [mapPins, setMapPins] = useState(() => cacheGet('mapPins', [])); // [{id, mapId, x, y, type, note, addedBy, isPublic, time}]
  const [inviteRoleDraft, setInviteRoleDraft] = useState('employee');
  const [inviteUnitDraft, setInviteUnitDraft] = useState('');
  // Which TRAINING_COURSES keys are required before this new hire gets
  // into the app — picked by whoever's sending the invite (see the
  // checklist in the invite form). Cleared after each successful invite.
  const [inviteTrainingDraft, setInviteTrainingDraft] = useState([]);
  const [addingUnitAtInvite, setAddingUnitAtInvite] = useState(false);
  const [newInviteUnitName, setNewInviteUnitName] = useState('');
  const [newInviteUnitType, setNewInviteUnitType] = useState('');
  const [newBlockText, setNewBlockText] = useState('');
  const [addingBlock, setAddingBlock] = useState(false);
  const [extraDesc, setExtraDesc] = useState('');
  const [extraHours, setExtraHours] = useState('');
  const [addingExtra, setAddingExtra] = useState(false);
  const [downtimeOpen, setDowntimeOpen] = useState(false);
  const [downtimeReason, setDowntimeReason] = useState('');
  const [downtimePhoto, setDowntimePhoto] = useState(null);
  const [editingShiftId, setEditingShiftId] = useState(null);
  const [expandedAdmin, setExpandedAdmin] = useState(null);
  const [expandedEmployee, setExpandedEmployee] = useState(null);
  const [altJobsDropdownOpen, setAltJobsDropdownOpen] = useState(false);
  const [expandedDriverFolder, setExpandedDriverFolder] = useState(null);
  const [expandedPreTripUnitFolder, setExpandedPreTripUnitFolder] = useState(null);
  // Remember the last map you were on (per device), so the app reopens to it instead of the default.
  const [selectedMapId, setSelectedMapId] = useState(() => cacheGet('lastMapId', null));
  // Admin-only terrain layers on a calibrated PDF map. Always starts off, so nothing downloads unless asked for.
  const [mapTerrain, setMapTerrain] = useState({});
  const [mapTerrainOpen, setMapTerrainOpen] = useState(false);
  useEffect(() => { if (selectedMapId) cacheSet('lastMapId', selectedMapId); }, [selectedMapId]);
  // Same "which public map is currently showing" logic used down in the
  // Maps screen itself, kept here too (hooks can't be called conditionally)
  // purely to feed the image-resolving hook below.
  const publicMapsForImage = [...maps, ...localMaps].filter((m) => m.isPublic);
  const currentMapForImage = (selectedMapId && publicMapsForImage.find((m) => m.id === selectedMapId)) || publicMapsForImage.find((m) => m.isDefault) || publicMapsForImage[0] || null;
  const [currentMapImageSrc, reloadCurrentMapImage] = useMapImageSrc(currentMapForImage);
  const [showManageMaps, setShowManageMaps] = useState(false);
  const [mapFolders, setMapFolders] = useState(() => cacheGet('mapFolders', [])); // [{id, name}] — folders for sorting maps by job/year; also read by the Field Map app
  const [placingPin, setPlacingPin] = useState(false);
  const [pendingPinPosition, setPendingPinPosition] = useState(null); // {x, y} in map viewBox coordinates, set once they tap a spot
  const [viewingPinId, setViewingPinId] = useState(null);
  const [mapLines, setMapLines] = useState(() => cacheGet('mapLines', [])); // [{id, mapId, type, note, points: [{x,y}...], length, addedBy, isPublic, time}]
  const [measureMode, setMeasureMode] = useState(false); // tap-to-vertex "Draw & Measure" mode
  const [measureKind, setMeasureKind] = useState('line'); // while measureMode is on: 'line' = Draw & Measure, 'area' = Measure area
  const [areaUnit, setAreaUnit] = useState(() => cacheGet('areaUnit', 'ha')); // this device only
  const [pencilMode, setPencilMode] = useState(false); // freehand drag-to-draw mode
  const [oilExpandedUnit, setOilExpandedUnit] = useState(null);
  const [showOilNoData, setShowOilNoData] = useState(false);
  const [pencilStrokes, setPencilStrokes] = useState([]); // pencil: every stroke drawn so far (lifting your finger no longer ends the drawing)
  useEffect(() => { if (!pencilMode) setPencilStrokes((st) => (st.length ? [] : st)); }, [pencilMode]); // leaving pencil mode always discards unsaved strokes
  const [linePoints, setLinePoints] = useState([]); // points accumulated while measureMode or pencilMode is true, not yet saved
  const [pendingLineSubmit, setPendingLineSubmit] = useState(false); // true once drawing is finished, shows the type/note form
  const [viewingLineId, setViewingLineId] = useState(null);
  // Machine tracks — scaffolding for automated GPS tracking via Samsara.
  // Track sessions start/end automatically alongside a driver log or
  // production shift; points stay empty until the Samsara API token and
  // backend endpoint exist (see pollSamsaraLocation below).
  const [machineTracks, setMachineTracks] = useState(() => cacheGet('machineTracks', []));
  const [calibratingMap, setCalibratingMap] = useState(false);
  const [calibrationPointIndex, setCalibrationPointIndex] = useState(0); // 0 or 1 — which of the two reference points we're setting
  const [pendingCalibrationPixel, setPendingCalibrationPixel] = useState(null); // {px, py} just tapped, awaiting lat/lng entry
  const [uploadingMapPdf, setUploadingMapPdf] = useState(null); // mapId currently uploading, for a loading indicator
  const [showMachineTracksPanel, setShowMachineTracksPanel] = useState(false);
  // Admin tracks panel: false = only the last 12 hours, true = the 40 newest.
  const [showOlderTracks, setShowOlderTracks] = useState(false);
  // Tracks are only downloaded while an admin has this switched on (off every time the app opens).
  const [tracksOn, setTracksOn] = useState(false);
  const [olderStatus, setOlderStatus] = useState('');
  const [olderReload, setOlderReload] = useState(0);
  const liveTracksRef = useRef([]);
  const archivedTracksRef = useRef([]);
  const archivedIdsRef = useRef(new Set());
  const [viewingIdleStop, setViewingIdleStop] = useState(null); // tapped orange idle highlight
  const [viewingTrackId, setViewingTrackId] = useState(null); // tapped track on the map -> shows that day's production
  const [hiddenOpenTrackIds, setHiddenOpenTrackIds] = useState([]); // open tracks the admin chose to hide from the map
  const [shownTrackIds, setShownTrackIds] = useState([]); // closed tracks the admin chose to draw on the map (open ones always show)
  const [highwayLocations, setHighwayLocations] = useState(() => cacheGet('highwayLocations', [])); // [{id, name, lat, lng, addedBy, time}]
  const [highwayLines, setHighwayLines] = useState(() => cacheGet('highwayLines', [])); // [{id, points: [{lat,lng}], type, color, strokeWidth, note, addedBy, isPublic, time}]
  const [placingHighwayPin, setPlacingHighwayPin] = useState(false);
  const [pickingDestination, setPickingDestination] = useState(false);
  const [directionsDestination, setDirectionsDestination] = useState(null);
  const [routeInfo, setRouteInfo] = useState(null);
  const [pendingHighwayPosition, setPendingHighwayPosition] = useState(null); // {lat, lng}
  const [viewingHighwayLocationId, setViewingHighwayLocationId] = useState(null);
  const [viewingMachineName, setViewingMachineName] = useState(null);
  const [liveFleetPositions, setLiveFleetPositions] = useState([]); // all Samsara positions, refreshed while Highway Map is open
  const [myLiveLocation, setMyLiveLocation] = useState(null); // {lat, lng} — this device's own GPS position, for the "you are here" marker
  const [highwayPendingLineSubmit, setHighwayPendingLineSubmit] = useState(false);
  const [viewingHighwayLineId, setViewingHighwayLineId] = useState(null);
  const [personalTrackPoints, setPersonalTrackPoints] = useState(() => cacheGet('personalTrackPoints', [])); // raw {lat,lng} points while tracking — converted to one map's pixel space only once tracking stops. Persisted continuously as it grows, not just on save, so a walk in progress survives the app being closed or killed mid-walk.
  const highwayMapRef = useRef(null);
  const [highwayFollowing, setHighwayFollowing] = useState(false); // recenter button keeps the map on you until you drag it
  const gestureMapViewportRef = useRef(null);
  const pinLongPressTimerRef = useRef(null);
  const pinLongPressFiredRef = useRef(false);

  const machinePositions = useMemo(() => liveFleetPositions.map((p) => {
    const typeSlug = machineType(p.name, unitTypes);
    return {
      ...p,
      iconImage: unitIconOverrides[slugForUnit(p.name)] || machineIconOverrides[typeSlug] || MACHINE_ICON_IMAGES[typeSlug] || null,
      iconSvg: MACHINE_ICON_SVGS[typeSlug] || null,
      icon: MACHINE_ICONS[typeSlug] || '📍',
    };
  }), [liveFleetPositions, unitTypes, machineIconOverrides, unitIconOverrides]);
  const openTracks = useMemo(() => machineTracks.filter((t) => !t.endedAt), [machineTracks]);

  // When someone signs in (and whenever the app comes back to the screen), ask the server directly
  // for their own recent shifts, so a phone with a stale or incomplete saved copy still knows whether
  // they are clocked in. Until the server answers (max ~5 s) the Shift screen says "Checking your
  // shift…" instead of wrongly showing "Not clocked in".
  const [shiftCheck, setShiftCheck] = useState({ name: null, done: true });
  useEffect(() => {
    if (!currentMechanic || window.__viewAs) return undefined;
    let cancelled = false;
    setShiftCheck({ name: currentMechanic, done: navigator.onLine === false });
    const timer = setTimeout(() => { if (!cancelled) setShiftCheck({ name: currentMechanic, done: true }); }, 5000);
    const run = async () => {
      try {
        const [pr, ts] = await Promise.all([
          fetchPersonRecords('productionShiftRecords', 'employee', currentMechanic, 6000),
          fetchPersonRecords('timesheetEntries', 'mechanic', currentMechanic, 6000),
        ]);
        if (cancelled) return;
        setProductionShifts((prev) => { const n = mergeFetchedRecords(prev, pr, 'productionShifts', 'end'); if (n !== prev) cacheSet('productionShifts', n); return n; });
        setTimesheets((prev) => { const n = mergeFetchedRecords(prev, ts, 'timesheets', 'clockOut'); if (n !== prev) cacheSet('timesheets', n); return n; });
        setShiftCheck({ name: currentMechanic, done: true });
      } catch (e) {
        // offline or too slow — the 5 second timer ends the "checking" state
      }
    };
    run();
    const onVis = () => { if (document.visibilityState === 'visible') run(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { cancelled = true; clearTimeout(timer); document.removeEventListener('visibilitychange', onVis); };
  }, [currentMechanic]);
  const [expandedPreTripId, setExpandedPreTripId] = useState(null);
  const [editingDriverLogId, setEditingDriverLogId] = useState(null);
  const [driverLogWeekOffset, setDriverLogWeekOffset] = useState(0);
  const [productionSettings, setProductionSettings] = useState({ billingEmail: '', oilChangeIntervalHours: DEFAULT_OIL_CHANGE_INTERVAL_HOURS });
  EXTRA_TYPES = (productionSettings && productionSettings.extraTypes) || [];

  useEffect(() => {
    const unsubscribe = firebase.auth().onAuthStateChanged((u) => {
      setFirebaseUser(u);
      // A fresh device/browser (or one that just had its site data
      // cleared) has no session at all yet, and the database rules
      // require *some* authenticated user to read even the mechanic
      // list needed to show the login screen in the first place. An
      // anonymous session satisfies that without granting anyone any
      // real identity — the moment someone actually taps their name and
      // enters their PIN, signInWithEmailAndPassword below replaces this
      // anonymous session with their real one.
      if (!u) {
        firebase.auth().signInAnonymously().catch(() => {
          // Offline, most likely — the retry logic already built into
          // the data-loading listeners below will pick this back up
          // once a connection is available.
        });
      }
    });
    return () => unsubscribe();
  }, []);

  // ---- Stay signed in for a set number of hours ----
  // While someone is signed in, the time of their last activity is kept in
  // localStorage (refreshed every minute and whenever the app comes back to
  // the foreground). Reopening the app within the configured number of hours
  // of that skips the name/Face ID screen and drops them straight back in.
  // Logging out (or switching user) clears it. The hours setting lives in
  // Admin > settings (productionSettings.sessionHours, default 12) and is
  // mirrored to localStorage so it is known before anyone has signed in.
  const sessionHadUserRef = useRef(false);
  const autoSignInTriedRef = useRef(false);
  const stayHours = () => { const h = parseFloat(localStorage.getItem('sessionHours')); return isNaN(h) ? 12 : h; };
  useEffect(() => {
    try { if (productionSettings.sessionHours != null) localStorage.setItem('sessionHours', String(productionSettings.sessionHours)); } catch (e) { /* ignore */ }
  }, [productionSettings.sessionHours]);
  useEffect(() => {
    try {
      if (window.__viewAs) return; // previewing as someone: never store them as the signed-in person
      if (currentMechanic) {
        sessionHadUserRef.current = true;
        localStorage.setItem('sessionMechanic', currentMechanic);
        localStorage.setItem('sessionLastActive', String(Date.now()));
        const beat = () => { if (document.visibilityState === 'visible') localStorage.setItem('sessionLastActive', String(Date.now())); };
        const timer = setInterval(beat, 60000);
        document.addEventListener('visibilitychange', beat);
        return () => { clearInterval(timer); document.removeEventListener('visibilitychange', beat); };
      }
      if (sessionHadUserRef.current) { // an actual logout / switch user — not just the first render
        sessionHadUserRef.current = false;
        localStorage.removeItem('sessionMechanic');
        localStorage.removeItem('sessionLastActive');
        localStorage.removeItem('sessionOpenShift');
      }
    } catch (e) { /* ignore */ }
  }, [currentMechanic]);
  useEffect(() => {
    if (autoSignInTriedRef.current || currentMechanic || !firebaseUser || !firebaseUser.email || mechanics.length === 0) return;
    if (isCampIpad()) { autoSignInTriedRef.current = true; return; } // camp tablet: always name + PIN
    let name = null, last = 0;
    try { name = localStorage.getItem('sessionMechanic'); last = parseInt(localStorage.getItem('sessionLastActive'), 10) || 0; } catch (e) { return; }
    if (!name) { autoSignInTriedRef.current = true; return; }
    autoSignInTriedRef.current = true;
    let openHours = 0;
    try { if (localStorage.getItem('sessionOpenShift') === name) openHours = 24; } catch (e) { /* ignore */ }
    const withinWindow = Date.now() - last < Math.max(stayHours(), openHours) * 3600 * 1000;
    if (!withinWindow || !mechanics.includes(name) || firebaseUser.email !== emailForMechanic(name)) {
      try { localStorage.removeItem('sessionMechanic'); localStorage.removeItem('sessionLastActive'); } catch (e) { /* ignore */ }
      return;
    }
    (async () => {
      try { localStorage.setItem('deviceMechanic', name); } catch (e) { /* ignore */ }
      addDeviceUser(name);
      setCurrentMechanic(name);
      setScreen(await freshLandingScreenFor(name));
      checkAndPromptEmail(name);
      checkAndPromptPush(name);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser, mechanics.length, currentMechanic]);
  const [pinModal, setPinModal] = useState(null); // { mode: 'verify'|'setup', mechanic, stage, firstEntry }
  // The "create a PIN" screen can open before the app has finished loading that this person
  // already has a login. As soon as it learns they do (and they aren't signed in as themselves
  // — which would make it a genuine Change PIN), switch to entering their existing PIN.
  
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [mechanicTapInProgress, setMechanicTapInProgress] = useState(false);
  const [offerBiometric, setOfferBiometric] = useState(null);
  const [bioMsg, setBioMsg] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [admins, setAdmins] = useState(() => cacheGet('admins', []));
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(null);
  const [showRemoveAllConfirm, setShowRemoveAllConfirm] = useState(false);
  const [editingTemplateId, setEditingTemplateId] = useState(null);
  const [pdtEditingTemplateId, setPdtEditingTemplateId] = useState(null);
  const [pdtEditingChecklistId, setPdtEditingChecklistId] = useState(null);
  const [pdtEditingDescription, setPdtEditingDescription] = useState(false);
  const [showAllMechanics, setShowAllMechanics] = useState(false);
  const [unitPicker, setUnitPicker] = useState(false);
  const [todaysJobChoice, setTodaysJobChoice] = useState(null); // null (use primary) | a specific unit name | '__mechanic__' — only relevant for people with alternates set; resets naturally on reload, which is fine since it's re-asked whenever there's no open shift yet
  const [showPreTripForm, setShowPreTripForm] = useState(false);
  const [preTripTrailerOnly, setPreTripTrailerOnly] = useState(false);
  const [showInspectionMode, setShowInspectionMode] = useState(false);
  const [showProductionClockOutReview, setShowProductionClockOutReview] = useState(false);
  const [showSwitchMachine, setShowSwitchMachine] = useState(false);
  const [showSwitchBlock, setShowSwitchBlock] = useState(false);
  const [newSwitchBlockText, setNewSwitchBlockText] = useState('');
  const [pendingSwitchMachine, setPendingSwitchMachine] = useState(null);
  const [showLostAccess, setShowLostAccess] = useState(false);
  const [lostAccessEmail, setLostAccessEmail] = useState('');
  const [lostAccessSubmitting, setLostAccessSubmitting] = useState(false);
  const [lostAccessSubmitted, setLostAccessSubmitted] = useState(false);
  const [showAdHocChecklist, setShowAdHocChecklist] = useState(false);
  const [timesheets, setTimesheets] = useState(() => applyPendingWrites('timesheets', cacheGet('timesheets', [])));
  const [timesheetSettings, setTimesheetSettings] = useState({ email: '', autoEmail: false });
  const [mapUnit, setMapUnit] = useState(() => cacheGet('mapUnit', 'feet'));
  const [showMapSettings, setShowMapSettings] = useState(false);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [mapQuery, setMapQuery] = useState('');
  const [pickerFolderId, setPickerFolderId] = useState(null); // folder page open inside the map picker
  const [selectedPinType, setSelectedPinType] = useState(() => cacheGet('selectedPinType', 'hazard'));
  const [showPinTypePicker, setShowPinTypePicker] = useState(false);
  const [pinTypeEdit, setPinTypeEdit] = useState(null); // { key } while adding a type or changing an icon
  const [customPinTypes, setCustomPinTypes] = useState(() => { const c = cacheGet('mapPinTypes', {}); applyCustomPinTypes(c); return c; });
  const [showMapToolsMenu, setShowMapToolsMenu] = useState(false);
  const [showTimesheetMigration, setShowTimesheetMigration] = useState(false);
  const [lunchPrompt, setLunchPrompt] = useState(false);
  const [showAddMissedDay, setShowAddMissedDay] = useState(false);
  const [showAddMissedDayAdmin, setShowAddMissedDayAdmin] = useState(false);
  const [editingEntryId, setEditingEntryId] = useState(null);
  const [tsFilterMechanic, setTsFilterMechanic] = useState('');
  const [tsFilterStart, setTsFilterStart] = useState('');
  const [tsFilterEnd, setTsFilterEnd] = useState('');
  const [tsEmailDraft, setTsEmailDraft] = useState(null);
  const [showClockInPrompt, setShowClockInPrompt] = useState(false);
  const [timesheetsReady, setTimesheetsReady] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [editingOrderChecklistId, setEditingOrderChecklistId] = useState(null);
  const [showFireworks, setShowFireworks] = useState(false);
  const [timesheetApprovals, setTimesheetApprovals] = useState({});
  const [tsWeekOffset, setTsWeekOffset] = useState(0);
  const [showWeekTable, setShowWeekTable] = useState(false);
  const [showSidebar, setShowSidebar] = useState(false);
  const [mySummaryStart, setMySummaryStart] = useState('');
  const [mySummaryEnd, setMySummaryEnd] = useState('');

  useEffect(() => {
    const apRef = firebase.database().ref('timesheetApprovals');
    const onAp = apRef.on('value', (snap) => {
      setTimesheetApprovals(snap.val() || {});
    });
    return () => apRef.off('value', onAp);
  }, []);

  // How far back each phone loads (database cost). Crew: about a week. Admin and safety: two
  // weeks. Screens that need more (approvals, timesheets, payroll, banked hours, production
  // chart) switch to this month and last month, and stay that way until sign-out. "Load older"
  // adds one more week each press. Finished work orders only load when asked for.
  const seesAll = !!currentMechanic && (admins.includes(currentMechanic) || roles[slugForMechanic(currentMechanic)] === 'safety');
  const [wideShifts, setWideShifts] = useState(false);
  const [wideInspections, setWideInspections] = useState(false);
  const [olderWeeks, setOlderWeeks] = useState(0);
  const [showDone, setShowDone] = useState(false);
  const daysAgo = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
  const needsWideShifts = ['approvals', 'timesheets', 'team', 'myTimesheets', 'bankedHours', 'prodChart'].includes(screen)
    || (screen === 'admin' && !!expandedAdmin && !['clocked', 'employees', 'preTrips'].includes(expandedAdmin))
    || (!!mySummaryStart && mySummaryStart < localDateStr(daysAgo(7)));
  const needsWideInspections = screen === 'approvals' || (screen === 'admin' && ['preTrips', 'driverLog', 'payroll', 'billing'].includes(expandedAdmin));
  useEffect(() => { if (needsWideShifts) setWideShifts(true); }, [needsWideShifts]);
  useEffect(() => { if (needsWideInspections) setWideInspections(true); }, [needsWideInspections]);
  const shiftStart = new Date(wideShifts ? recentCutoffDate().setHours(0, 0, 0, 0) : daysAgo(seesAll ? 14 : 8).getTime());
  shiftStart.setDate(shiftStart.getDate() - olderWeeks * 7);
  const shiftFrom = shiftStart.getTime().toString(36);
  const logStart = new Date(recentCutoffDate().setHours(0, 0, 0, 0));
  logStart.setDate(logStart.getDate() - olderWeeks * 7);
  const logFrom = logStart.getTime().toString(36);
  const inspFrom = wideInspections || olderWeeks ? logFrom : daysAgo(2).getTime().toString(36);
  // Winch truck people need all of their own shifts, because banked hours add up over time.
  const hasCappedShifts = productionShifts.some((x) => x.employee === currentMechanic && shiftIsCapped(x.machine));

  useEffect(() => {
    // Reads from the new per-record collection now — see the timesheet
    // restructuring notes near saveTimesheetEntryRecord. Firebase returns
    // this as a plain object keyed by each entry's own id, so it's
    // converted to an array here, in exactly one place, so every other
    // part of the app that reads `timesheets` keeps working completely
    // unchanged — none of them need to know or care how it's actually
    // stored underneath.
    const tsBase = firebase.database().ref('timesheetEntries');
    // Low data mode: nothing is downloaded until someone signs in, and then only the last
    // 14 days (ids start with a base36 timestamp, so no database index is needed).
    setTimesheetsReady(false);
    if (isLowData() && !currentMechanic) return undefined;
    const tsRef = isLowData() ? lowDataPersonRef(tsBase, 'mechanic', currentMechanic)
      : (historyAll ? tsBase : tsBase.orderByKey().startAt(shiftFrom));
    // Your own newest entries always come too, so an older open shift is never missed.
    const tsOwnRef = (!isLowData() && !historyAll && currentMechanic && !seesAll)
      ? lowDataPersonRef(tsBase, 'mechanic', currentMechanic) : null;
    let onTs = null;
    let onTsOwn = null;
    let main = null;
    let own = null;
    const publish = () => {
      if (!main || (tsOwnRef && !own)) return; // never replace the saved copy with only part of the list
      const val = applyPendingWrites('timesheets', Object.values({ ...own, ...main }));
      setTimesheets(val);
      cacheSet('timesheets', val);
      setTimesheetsReady(true);
    };
    (async () => {
      await selfHealMigration('timesheets', 'timesheetEntries', 'timesheet entries');
      onTs = tsRef.on('value', (snap) => { main = snap.val() || {}; publish(); });
      if (tsOwnRef) onTsOwn = tsOwnRef.on('value', (snap) => { own = snap.val() || {}; publish(); });
    })();
    return () => { if (onTs) tsRef.off('value', onTs); if (onTsOwn) tsOwnRef.off('value', onTsOwn); };
  }, [currentMechanic, seesAll, historyAll, shiftFrom]);

  useEffect(() => {
    const ref = firebase.database().ref('driverLogApprovals');
    const on = ref.on('value', (snap) => {
      const val = snap.val() || {};
      setDriverLogApprovals(val);
      cacheSet('driverLogApprovals', val);
    });
    return () => ref.off('value', on);
  }, []);

  useEffect(() => {
    const ref = firebase.database().ref('itemApprovals');
    const on = ref.on('value', (snap) => {
      const val = snap.val() || {};
      setItemApprovals(val);
      cacheSet('itemApprovals', val);
    });
    return () => ref.off('value', on);
  }, []);

  useEffect(() => {
    const ref = firebase.database().ref('mapFolders');
    const on = ref.on('value', (snap) => {
      const val = Object.values(snap.val() || {}).filter((f) => f && f.id && f.name);
      setMapFolders(val);
      cacheSet('mapFolders', val);
    }, () => {});
    return () => ref.off('value', on);
  }, []);

  useEffect(() => {
    const ref = firebase.database().ref('mapRecords');
    let on = null;
    (async () => {
      await selfHealMigration('maps', 'mapRecords', 'maps');
      on = ref.on('value', (snap) => {
        const val = Object.values(snap.val() || {});
        setMaps(val);
        cacheSet('maps', val);
      });
    })();
    return () => { if (on) ref.off('value', on); };
  }, []);

  useEffect(() => {
    const ref = firebase.database().ref('safetyDocRecords');
    const on = ref.on('value', (snap) => {
      const val = Object.values(snap.val() || {});
      setSafetyDocs(val);
      cacheSet('safetyDocs', val);
    });
    return () => ref.off('value', on);
  }, []);

  useEffect(() => {
    const ref = firebase.database().ref('driverDocumentRecords');
    const on = ref.on('value', (snap) => {
      const val = Object.values(snap.val() || {});
      setDriverDocuments(val);
      cacheSet('driverDocuments', val);
    });
    return () => ref.off('value', on);
  }, []);

  useEffect(() => {
    const ref = firebase.database().ref('safetyInspectionRecords');
    const on = ref.on('value', (snap) => {
      const val = Object.values(snap.val() || {});
      setSafetyInspections(val);
      cacheSet('safetyInspections', val);
    });
    return () => ref.off('value', on);
  }, []);

  useEffect(() => {
    const ref = firebase.database().ref('inspectionChecklistOrder');
    const on = ref.on('value', (snap) => {
      const val = snap.val() || {};
      setInspectionChecklistOrder(val);
      cacheSet('inspectionChecklistOrder', val);
    });
    return () => ref.off('value', on);
  }, []);

  useEffect(() => {
    const ref = firebase.database().ref('safetyCategoryOrder');
    const on = ref.on('value', (snap) => {
      const val = Array.isArray(snap.val()) ? snap.val() : (snap.val() ? Object.values(snap.val()) : []);
      setSafetyCategoryOrder(val);
      cacheSet('safetyCategoryOrder', val);
    });
    return () => ref.off('value', on);
  }, []);

  useEffect(() => {
    const ref = firebase.database().ref('safetyAccordionOrder');
    const on = ref.on('value', (snap) => {
      const val = Array.isArray(snap.val()) ? snap.val() : (snap.val() ? Object.values(snap.val()) : []);
      setSafetyAccordionOrder(val);
      cacheSet('safetyAccordionOrder', val);
    });
    return () => ref.off('value', on);
  }, []);

  useEffect(() => {
    const ref = firebase.database().ref('workerOrientations');
    const on = ref.on('value', (snap) => {
      const val = Object.values(snap.val() || {});
      setWorkerOrientations(val);
      cacheSet('workerOrientations', val);
    });
    return () => ref.off('value', on);
  }, []);

  useEffect(() => {
    const ref = firebase.database().ref('trainingRecords');
    const on = ref.on('value', (snap) => {
      const val = Object.values(snap.val() || {});
      setTrainingRecords(val);
      cacheSet('trainingRecords', val);
    });
    return () => ref.off('value', on);
  }, [firebaseUser]);

  useEffect(() => {
    const ref = firebase.database().ref('trainingMatrixRecords');
    const on = ref.on('value', (snap) => {
      const val = Object.values(snap.val() || {});
      setTrainingMatrix(val);
      cacheSet('trainingMatrix', val);
    });
    return () => ref.off('value', on);
  }, []);

  // Voices load asynchronously (and differently per OS) — Chrome/Android
  // fires 'voiceschanged' once the list is ready, Safari/iOS sometimes has
  // it available immediately. Covering both with an initial read + the
  // event listener means the picker doesn't come up empty on either.
  useEffect(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    const loadVoices = () => setTtsVoices(window.speechSynthesis.getVoices());
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => { window.speechSynthesis.onvoiceschanged = null; };
  }, []);

  useEffect(() => {
    const ref = firebase.database().ref('incidentReportRecords');
    const on = ref.on('value', (snap) => {
      const val = Object.values(snap.val() || {});
      setIncidentReports(val);
      cacheSet('incidentReports', val);
    });
    return () => ref.off('value', on);
  }, []);

  useEffect(() => {
    const ref = firebase.database().ref('nearMissRequests');
    const on = ref.on('value', (snap) => {
      const val = Object.values(snap.val() || {});
      setNearMissRequests(val);
      cacheSet('nearMissRequests', val);
    });
    return () => ref.off('value', on);
  }, []);

  useEffect(() => {
    const ref = firebase.database().ref('fuelTankExtraUnits');
    const on = ref.on('value', (snap) => {
      const val = (snap.val() || []).filter((u) => typeof u === 'string' && u.trim());
      setFuelTankExtraUnits(val);
      cacheSet('fuelTankExtraUnits', val);
    });
    return () => ref.off('value', on);
  }, []);

  useEffect(() => {
    const ref = firebase.database().ref('fuelTankSubcontractors');
    const on = ref.on('value', (snap) => {
      const raw = snap.val() || [];
      const list = (Array.isArray(raw) ? raw : Object.values(raw))
        .filter((c) => c && typeof c.name === 'string' && c.name.trim())
        .map((c) => ({ name: c.name, units: (Array.isArray(c.units) ? c.units : Object.values(c.units || {})).filter((u) => typeof u === 'string' && u.trim()) }));
      setFuelTankSubcontractors(list);
      cacheSet('fuelTankSubcontractors', list);
    });
    return () => ref.off('value', on);
  }, []);

  useEffect(() => {
    const ref = firebase.database().ref('fuelTankReminderSettings');
    const on = ref.on('value', (snap) => {
      const paused = !!(snap.val() && snap.val().paused);
      setFuelTankRemindersPaused(paused);
      cacheSet('fuelTankRemindersPaused', paused);
    });
    return () => ref.off('value', on);
  }, []);

  // Proactively pulls every safety doc's actual file into the service
  // worker's cache the moment the list loads (while there's signal), so
  // crew can open them later with zero bars — the SW's generic fetch
  // handler caches any successful response, this just makes sure that
  // happens well before anyone's standing in the bush needing the SDS
  // sheet. Each doc is only fetched once per app session (warmedSafetyDocIds),
  // not on every re-render.
  useEffect(() => {
    if (!isOnline) return;
    safetyDocs.forEach((doc) => {
      if (warmedSafetyDocIds.current.has(doc.id)) return;
      warmedSafetyDocIds.current.add(doc.id);
      fetch(doc.url).catch(() => {
        // No signal after all, or the fetch failed for some other reason —
        // it'll just get cached the next time someone actually opens it
        // (or the next time this effect re-runs) instead.
        warmedSafetyDocIds.current.delete(doc.id);
      });
    });
  }, [safetyDocs, isOnline]);

  useEffect(() => {
    const ref = firebase.database().ref('pins');
    const on = ref.on('value', (snap) => {
      const val = snap.val() || [];
      setPins(val);
      cacheSet('pins', val);
    });
    return () => ref.off('value', on);
  }, []);

  useEffect(() => {
    const ref = firebase.database().ref('mapPinTypes');
    const on = ref.on('value', (snap) => {
      const val = snap.val() || {};
      applyCustomPinTypes(val);
      setCustomPinTypes(val);
      cacheSet('mapPinTypes', val);
    });
    return () => ref.off('value', on);
  }, []);

  useEffect(() => {
    const ref = firebase.database().ref('mapPinRecords');
    let on = null;
    (async () => {
      await selfHealMigration('mapPins', 'mapPinRecords', 'map pins');
      on = ref.on('value', (snap) => {
        const val = Object.values(snap.val() || {});
        setMapPins(val);
        cacheSet('mapPins', val);
      });
    })();
    return () => { if (on) ref.off('value', on); };
  }, []);

  useEffect(() => {
    const ref = firebase.database().ref('mapLineRecords');
    let on = null;
    (async () => {
      await selfHealMigration('mapLines', 'mapLineRecords', 'map lines');
      on = ref.on('value', (snap) => {
        const val = Object.values(snap.val() || {});
        setMapLines(val);
        cacheSet('mapLines', val);
      });
    })();
    return () => { if (on) ref.off('value', on); };
  }, []);

  // Tracks hold thousands of GPS points each and only admins can see them, and only
  // while an admin switches them on in the Machine Tracks panel. Every other device downloads none (and
  // drops any copy an earlier version of the app saved on the device).
  const canLoadTracks = tracksOn && !!currentMechanic && admins.includes(currentMechanic);
  useEffect(() => {
    if (!canLoadTracks) {
      setMachineTracks((prev) => (prev.length ? [] : prev));
      cacheSet('machineTracks', []);
      return;
    }
    // Track ids start with the time they were made (base 36), so keys sort by
    // time: only tracks from the last 12 hours are listened to live. "Load older
    // tracks" (the effect below) adds the 40 newest, from this phone's saved copies.
    const ref = firebase.database().ref('machineTrackRecords').orderByKey().startAt((Date.now() - 12 * 60 * 60 * 1000).toString(36));
    let on = null;
    (async () => {
      await selfHealMigration('machineTracks', 'machineTrackRecords', 'machine tracks');
      on = ref.on('value', (snap) => {
        const val = Object.values(snap.val() || {}).filter((t) => t && t.id && t.startedAt);
        liveTracksRef.current = val;
        setMachineTracks(mergeTracks(val, archivedTracksRef.current));
        // Save finished tracks on this phone so "Load older tracks" never re-downloads them.
        val.forEach((t) => {
          if (isFinalTrack(t) && !archivedIdsRef.current.has(t.id)) {
            archivedIdsRef.current.add(t.id);
            trackArchivePut(t);
          }
        });
      });
    })();
    return () => { if (on) ref.off('value', on); };
  }, [canLoadTracks]);

  // "Load older tracks": the 40 newest. Finished tracks come from this phone's
  // saved (compressed) copies; only ones never seen before are downloaded.
  useEffect(() => {
    if (!canLoadTracks || !showOlderTracks) {
      if (archivedTracksRef.current.length) {
        archivedTracksRef.current = [];
        setMachineTracks(mergeTracks(liveTracksRef.current, []));
      }
      setOlderStatus('');
      return;
    }
    let cancelled = false;
    (async () => {
      setOlderStatus('Checking for older tracks…');
      let keys = [];
      try { keys = (await fetchTrackKeysShallow()).slice(-40); } catch (e) { keys = null; }
      if (cancelled) return;
      const cached = await trackArchiveGetMany(keys || []);
      if (cancelled) return;
      cached.forEach((t, id) => archivedIdsRef.current.add(id));
      let shown = Array.from(cached.values());
      archivedTracksRef.current = shown;
      setMachineTracks(mergeTracks(liveTracksRef.current, shown));
      if (keys === null) { setOlderStatus('No signal — showing the older tracks saved on this phone.'); return; }
      const missing = keys.filter((k) => !cached.has(k));
      let done = 0;
      for (let i = 0; i < missing.length && !cancelled; i += 3) {
        const batch = missing.slice(i, i + 3);
        await Promise.all(batch.map(async (k) => {
          try {
            const snap = await firebase.database().ref('machineTrackRecords/' + k).once('value');
            const t = snap.val();
            if (t && t.id && t.startedAt) {
              shown = shown.concat([t]);
              if (isFinalTrack(t)) { archivedIdsRef.current.add(t.id); trackArchivePut(t); }
            }
          } catch (e) { /* skipped — tried again next time */ }
          done++;
        }));
        if (cancelled) return;
        archivedTracksRef.current = shown;
        setMachineTracks(mergeTracks(liveTracksRef.current, shown));
        setOlderStatus(`Downloading new tracks… ${done} of ${missing.length}`);
      }
      if (!cancelled) setOlderStatus(missing.length ? `Done. ${cached.size} tracks came from this phone, ${missing.length} downloaded (saved for next time).` : `All ${cached.size} tracks came from this phone — nothing downloaded.`);
    })();
    return () => { cancelled = true; };
  }, [canLoadTracks, showOlderTracks, olderReload]);

  useEffect(() => {
    const ref = firebase.database().ref('highwayLocationRecords');
    let on = null;
    (async () => {
      await selfHealMigration('highwayLocations', 'highwayLocationRecords', 'highway locations');
      on = ref.on('value', (snap) => {
        const val = Object.values(snap.val() || {});
        setHighwayLocations(val);
        cacheSet('highwayLocations', val);
      });
    })();
    return () => { if (on) ref.off('value', on); };
  }, []);

  useEffect(() => {
    const ref = firebase.database().ref('highwayLineRecords');
    const on = ref.on('value', (snap) => {
      const val = Object.values(snap.val() || {});
      setHighwayLines(val);
      cacheSet('highwayLines', val);
    });
    return () => ref.off('value', on);
  }, []);

  useEffect(() => {
    const settingsRef = firebase.database().ref('timesheetSettings');
    const onSettings = settingsRef.on('value', (snap) => {
      setTimesheetSettings(snap.val() || { email: '', autoEmail: false });
    });
    return () => settingsRef.off('value', onSettings);
  }, []);

  useEffect(() => {
    const mapUnitRef = firebase.database().ref('mapSettings/unit');
    const onMapUnit = mapUnitRef.on('value', (snap) => {
      const val = snap.val();
      if (val === 'feet' || val === 'meters') {
        setMapUnit(val);
        cacheSet('mapUnit', val);
      }
    });
    return () => mapUnitRef.off('value', onMapUnit);
  }, []);

  useEffect(() => {
    const connectedRef = firebase.database().ref('.info/connected');
    const onConnected = connectedRef.on('value', (snap) => {
      setIsOnline(snap.val() === true);
      if (snap.val() === true) flushPendingWrites().then(() => setPendingWriteCount(loadPendingWrites().length));
    });
    return () => connectedRef.off('value', onConnected);
  }, []);

  // Two more safety nets alongside the connectivity listener above: catch
  // anything still sitting in the queue from a previous session the
  // moment the app opens, and check again periodically in case a
  // connectivity change is ever missed (e.g. the phone reports "online"
  // technically but the connection is too weak for the write to actually
  // land the first time). Also keeps pendingWriteCount current for the
  // "still syncing" banner — a queue item that's saved locally but never
  // gets the chance to actually send (app closed, phone storage cleared
  // by the OS) is genuinely lost, so surfacing this matters.
  useEffect(() => {
    const onQueueChange = () => setPendingWriteCount(loadPendingWrites().length);
    window.addEventListener('pendingwrites', onQueueChange);
    // Coming back to the app (unlocking, switching back) sends anything waiting right away.
    const onVisible = () => { if (document.visibilityState === 'visible') flushPendingWrites().then(onQueueChange).catch(() => {}); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { window.removeEventListener('pendingwrites', onQueueChange); document.removeEventListener('visibilitychange', onVisible); };
  }, []);
  useEffect(() => {
    const tick = () => flushPendingWrites().then(() => setPendingWriteCount(loadPendingWrites().length));
    tick();
    const interval = setInterval(tick, 15000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const pinsRef = firebase.database().ref('pins');
    const onPins = pinsRef.on('value', (snap) => {
      setPins(snap.val() || {});
    });
    return () => pinsRef.off('value', onPins);
  }, []);

  // Check for a login-recovery link (?loginToken=...) on load. Validated
  // directly against Firebase — reads are open, and the token itself is
  // the proof of identity here (only reachable via the emailed link).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('loginToken');
    if (!token) return;
    (async () => {
      try {
        const snap = await firebase.database().ref('loginTokens/' + token).once('value');
        const data = snap.val();
        if (!data || Date.now() > data.expiresAt) {
          setLoginTokenState('invalid');
        } else {
          setLoginTokenState({ token, mechanic: data.mechanic });
        }
      } catch (e) {
        setLoginTokenState('invalid');
      }
      // Clean the token out of the visible URL either way.
      window.history.replaceState({}, '', window.location.pathname);
    })();
  }, []);

  // Check for a new-employee invite link (?inviteToken=...) on load — same
  // pattern as the login-recovery link above. Only reachable via a link an
  // admin generated, since new accounts can no longer be self-created just
  // by knowing the app's URL.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('inviteToken');
    if (!token) return;
    (async () => {
      try {
        const snap = await firebase.database().ref('inviteTokens/' + token).once('value');
        const data = snap.val();
        if (!data || Date.now() > data.expiresAt) {
          setInviteTokenState('invalid');
        } else {
          setInviteTokenState({ token, name: data.name, role: data.role || 'employee', unit: data.unit || null, requiredTraining: data.requiredTraining || null });
        }
      } catch (e) {
        setInviteTokenState('invalid');
      }
      window.history.replaceState({}, '', window.location.pathname);
    })();
  }, []);

  // A valid invite goes straight into PIN setup for the name the admin
  // assigned — no free-form name entry needed, since that's exactly the
  // open door this whole feature is meant to close.
  useEffect(() => {
    if (inviteTokenState && inviteTokenState !== 'invalid') {
      setPinInput('');
      setPinError('');
      setPinModal({ mode: 'setup', mechanic: inviteTokenState.name, role: inviteTokenState.role, unit: inviteTokenState.unit, stage: 'first', firstEntry: '' });
    }
  }, [inviteTokenState]);

  useEffect(() => {
    const amRef = firebase.database().ref('authMigrated');
    const onAm = amRef.on('value', (snap) => {
      const val = snap.val() || {};
      setAuthMigrated(val);
      cacheSet('authMigrated', val);
    });
    return () => amRef.off('value', onAm);
  }, []);

  useEffect(() => {
    const pdtRef = firebase.database().ref('customPdtStrings');
    const onPdt = pdtRef.on('value', (snap) => {
      setCustomPdtStrings(snap.val() || {});
    });
    return () => pdtRef.off('value', onPdt);
  }, []);

  useEffect(() => {
    const emailsRef = firebase.database().ref('mechanicEmails');
    const onEmails = emailsRef.on('value', (snap) => {
      setMechanicEmails(snap.val() || {});
    });
    return () => emailsRef.off('value', onEmails);
  }, []);

  useEffect(() => {
    const tokensRef = firebase.database().ref('pushTokens');
    const onTokens = tokensRef.on('value', (snap) => {
      setPushTokens(snap.val() || {});
    });
    return () => tokensRef.off('value', onTokens);
  }, []);

  useEffect(() => {
    const schedulesRef = firebase.database().ref('mechanicSchedules');
    const onSchedules = schedulesRef.on('value', (snap) => {
      setMechanicSchedules(snap.val() || {});
    });
    return () => schedulesRef.off('value', onSchedules);
  }, []);

  useEffect(() => {
    const pushMsgRef = firebase.database().ref('pushMessages');
    const onPushMsg = pushMsgRef.on('value', (snap) => {
      setPushMessages(snap.val() || {});
    });
    return () => pushMsgRef.off('value', onPushMsg);
  }, []);

  useEffect(() => {
    const pdtJokesRef = firebase.database().ref('customPdtJokes');
    const onPdtJokes = pdtJokesRef.on('value', (snap) => {
      const val = snap.val();
      setCustomPdtJokes(Array.isArray(val) ? val : []);
    });
    return () => pdtJokesRef.off('value', onPdtJokes);
  }, []);

  useEffect(() => {
    const adminsRef = firebase.database().ref('admins');
    const onAdmins = adminsRef.on('value', (snap) => {
      const val = snap.val();
      if (val && val.length > 0) {
        setAdmins(val);
        cacheSet('admins', val);
      } else {
        // Seed the very first admin so someone can always manage the team.
        adminsRef.set(['Joe']);
        setAdmins(['Joe']);
        cacheSet('admins', ['Joe']);
      }
    });
    return () => adminsRef.off('value', onAdmins);
  }, []);

  useEffect(() => {
    if (pinModal && pinInput.length === 6) {
      submitPin();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinInput]);

  useEffect(() => {
    const db = firebase.database();
    const metaRef = db.ref('meta');
    const ready = { meta: false, orders: false, templates: false };
    const checkReady = () => {
      if (ready.meta && ready.orders && ready.templates) setLoading(false);
    };
    // A permission or connection error on any of these three reads used to
    // fail completely silently — Firebase's .on() success callback just
    // never fires, "ready" never becomes true, and the app sits on
    // "Loading board..." forever with no way for anyone to know why. The
    // error callback here (the second, previously-omitted argument to
    // .on()) surfaces exactly what went wrong using the same fatal-error
    // screen the rest of the app falls back to, instead of a silent hang.
    const onLoadError = (label) => (err) => {
      if (typeof showFatalError === 'function') {
        showFatalError(`Couldn't load ${label} — ${err && err.message ? err.message : err}\n\nThis usually means either no signal, or the database rules are blocking a signed-out read.`);
      }
    };

    const onMeta = metaRef.on('value', (snap) => {
      const meta = snap.val() || { mechanics: [], units: [] };
      const cleanMechanics = (meta.mechanics || []).filter((m) => typeof m === 'string' && m.trim());
      const cleanUnits = (meta.units || []).filter((u) => typeof u === 'string' && u.trim());
      setMechanics(cleanMechanics);
      setUnits(cleanUnits);
      cacheSet('mechanics', cleanMechanics);
      cacheSet('units', cleanUnits);
      ready.meta = true;
      checkReady();
    }, onLoadError('the employee list'));
    // Work orders and checklists load separately, only for people who use the board.
    ready.orders = true;
    ready.templates = true;
    checkReady();
    return () => { metaRef.off('value', onMeta); };
  }, []);

  useEffect(() => {
    if (!loading) { setLoadingTooLong(false); return; }
    const timer = setTimeout(() => setLoadingTooLong(true), 12000);
    // A device someone is already signed in on shouldn't sit on "Loading board…" with
    // no signal: after 6 s open the app with whatever is saved on the device. The
    // lists fill in by themselves as soon as signal returns.
    const openAnyway = setTimeout(() => {
      try { if (localStorage.getItem('deviceMechanic') || firebase.auth().currentUser) setLoading(false); } catch (e) { /* ignore */ }
    }, 6000);
    return () => { clearTimeout(timer); clearTimeout(openAnyway); };
  }, [loading]);

  // Who may open the work order board: boardAccess/<slug> = true. Until an admin
  // has saved the list once (_on), nothing changes from how it was before.
  const [boardAccess, setBoardAccess] = useState(() => cacheGet('boardAccess', {}));
  const [boardDraft, setBoardDraft] = useState({});
  useEffect(() => {
    const ref = firebase.database().ref('boardAccess');
    const on = ref.on('value', (snap) => {
      const val = snap.val() || {};
      setBoardAccess(val);
      cacheSet('boardAccess', val);
    });
    return () => ref.off('value', on);
  }, [firebaseUser]);

  // ---- Unified Shift screen listeners ----
  useEffect(() => {
    const ref = firebase.database().ref('roles');
    const on = ref.on('value', (snap) => {
      const val = snap.val() || {};
      setRoles(val);
      cacheSet('roles', val);
    });
    return () => ref.off('value', on);
  }, [firebaseUser]);

  useEffect(() => {
    const ref = firebase.database().ref('unitAssignments');
    const on = ref.on('value', (snap) => {
      const val = snap.val() || {};
      setUnitAssignments(val);
      cacheSet('unitAssignments', val);
    });
    return () => ref.off('value', on);
  }, [firebaseUser]);

  useEffect(() => {
    const ref = firebase.database().ref('requiredTraining');
    const on = ref.on('value', (snap) => {
      const val = snap.val() || {};
      setRequiredTrainingState(val);
      cacheSet('requiredTraining', val);
    });
    return () => ref.off('value', on);
  }, [firebaseUser]);

  useEffect(() => {
    const ref = firebase.database().ref('assignedTraining');
    const on = ref.on('value', (snap) => {
      const val = snap.val() || {};
      setAssignedTraining(val);
      cacheSet('assignedTraining', val);
    });
    return () => ref.off('value', on);
  }, [firebaseUser]);

  useEffect(() => {
    const ref = firebase.database().ref('emergencyContacts');
    const on = ref.on('value', (snap) => {
      const val = snap.val() || [];
      setEmergencyContacts(val);
      cacheSet('emergencyContacts', val);
    });
    return () => ref.off('value', on);
  }, []);

  useEffect(() => {
    const ref = firebase.database().ref('vehicleDriverAssignments');
    const on = ref.on('value', (snap) => {
      const val = snap.val() || {};
      setVehicleDriverAssignments(val);
      cacheSet('vehicleDriverAssignments', val);
    });
    return () => ref.off('value', on);
  }, []);

  useEffect(() => {
    const ref = firebase.database().ref('samsaraDiagnostics');
    const on = ref.on('value', (snap) => {
      const val = snap.val() || {};
      setSamsaraDiagnostics(val);
      cacheSet('samsaraDiagnostics', val);
    });
    return () => ref.off('value', on);
  }, []);

  useEffect(() => {
    const ref = firebase.database().ref('voltageMonitoringDisabled');
    const on = ref.on('value', (snap) => {
      const val = snap.val() || {};
      setVoltageMonitoringDisabled(val);
      cacheSet('voltageMonitoringDisabled', val);
    });
    return () => ref.off('value', on);
  }, []);

  useEffect(() => {
    const dref = firebase.database().ref('oilChangeDates');
    const don = dref.on('value', (snap) => {
      const val = snap.val() || {};
      setOilChangeDates(val);
      cacheSet('oilChangeDates', val);
    });
    const ref = firebase.database().ref('oilChangeBaselines');
    const on = ref.on('value', (snap) => {
      const val = snap.val() || {};
      setOilChangeBaselines(val);
      cacheSet('oilChangeBaselines', val);
    });
    const rref = firebase.database().ref('oilChangeReminders');
    const ron = rref.on('value', (snap) => {
      const val = snap.val() || {};
      setOilReminders(val);
      cacheSet('oilChangeReminders', val);
    });
    const href = firebase.database().ref('oilChangeManualHours');
    const hon = href.on('value', (snap) => {
      const val = snap.val() || {};
      setOilManualHours(val);
      cacheSet('oilChangeManualHours', val);
    });
    return () => { ref.off('value', on); dref.off('value', don); rref.off('value', ron); href.off('value', hon); };
  }, []);


  useEffect(() => {
    const hRef = firebase.database().ref('driverHomeTerminals');
    const hOn = hRef.on('value', (snap) => { const val = snap.val() || {}; setDriverHomeTerminals(val); cacheSet('driverHomeTerminals', val); });
    const pRef = firebase.database().ref('unitPlates');
    const pOn = pRef.on('value', (snap) => { const val = snap.val() || {}; setUnitPlates(val); cacheSet('unitPlates', val); });
    return () => { hRef.off('value', hOn); pRef.off('value', pOn); };
  }, []);

  useEffect(() => {
    const ref = firebase.database().ref('receipts');
    const on = ref.on('value', (snap) => {
      const val = Object.values(snap.val() || {});
      setReceipts(val);
      cacheSet('receipts', val);
    });
    return () => ref.off('value', on);
  }, [firebaseUser]);

  useEffect(() => {
    const ref = firebase.database().ref('appSettings/woodlandsTrainingUrl');
    const on = ref.on('value', (snap) => {
      const val = typeof snap.val() === 'string' ? snap.val() : '';
      setWoodlandsUrlSetting(val);
      cacheSet('woodlandsUrl', val);
    });
    return () => ref.off('value', on);
  }, [firebaseUser]);

  useEffect(() => {
    const ref = firebase.database().ref('videoWatched');
    const on = ref.on('value', (snap) => {
      const val = snap.val() || {};
      setVideoWatched(val);
      cacheSet('videoWatched', val);
    });
    return () => ref.off('value', on);
  }, [firebaseUser]);

  useEffect(() => {
    const ref = firebase.database().ref('altUnitAssignments');
    const on = ref.on('value', (snap) => {
      const val = snap.val() || {};
      setAltUnitAssignments(val);
      cacheSet('altUnitAssignments', val);
    });
    return () => ref.off('value', on);
  }, []);

  useEffect(() => {
    const ref = firebase.database().ref('unitTypes');
    const on = ref.on('value', (snap) => {
      const val = snap.val() || {};
      setUnitTypes(val);
      cacheSet('unitTypes', val);
    });
    return () => ref.off('value', on);
  }, [firebaseUser]);

  useEffect(() => {
    const ref = firebase.database().ref('machineIconOverrides');
    const on = ref.on('value', (snap) => {
      const val = snap.val() || {};
      setMachineIconOverrides(val);
      cacheSet('machineIconOverrides', val);
    });
    return () => ref.off('value', on);
  }, []);

  useEffect(() => {
    const ref = firebase.database().ref('unitIconOverrides');
    const on = ref.on('value', (snap) => {
      const val = snap.val() || {};
      setUnitIconOverrides(val);
      cacheSet('unitIconOverrides', val);
    });
    return () => ref.off('value', on);
  }, []);

  useEffect(() => {
    const ref = firebase.database().ref('blocks');
    const on = ref.on('value', (snap) => setBlocks(snap.val() || []));
    return () => ref.off('value', on);
  }, []);

  const seesEveryone = !!currentMechanic && (admins.includes(currentMechanic) || roles[slugForMechanic(currentMechanic)] === 'safety');
  useEffect(() => {
    const base = firebase.database().ref('productionShiftRecords');
    if (isLowData() && !currentMechanic) return undefined;
    const ref = isLowData() ? lowDataPersonRef(base, 'employee', currentMechanic)
      : (historyAll ? base : base.orderByKey().startAt(shiftFrom));
    // Your own newest shifts always come too; all of them if banked hours apply to you.
    const ownRef = (!isLowData() && !historyAll && currentMechanic && !seesEveryone)
      ? (hasCappedShifts || wideShifts ? base.orderByChild('employee').equalTo(currentMechanic) : lowDataPersonRef(base, 'employee', currentMechanic)) : null;
    let on = null;
    let onOwn = null;
    let main = null;
    let own = null;
    const publish = () => {
      if (!main || (ownRef && !own)) return; // never replace the saved copy with only part of the list
      const val = applyPendingWrites('productionShifts', Object.values({ ...own, ...main }));
      setProductionShifts(val);
      cacheSet('productionShifts', val);
    };
    (async () => {
      await selfHealMigration('productionShifts', 'productionShiftRecords', 'production shifts');
      on = ref.on('value', (snap) => { main = snap.val() || {}; publish(); });
      if (ownRef) onOwn = ownRef.on('value', (snap) => { own = snap.val() || {}; publish(); });
    })();
    return () => { if (on) ref.off('value', on); if (onOwn) ownRef.off('value', onOwn); };
  }, [currentMechanic, historyAll, seesEveryone, shiftFrom, hasCappedShifts, wideShifts]);

  const [tickets, setTickets] = useState(null);
  useEffect(() => {
    const ref = firebase.database().ref('tickets');
    const on = ref.on('value', (snap) => { const v = snap.val() || {}; TICKETS = v.ids || {}; setTickets(v); });
    return () => ref.off('value', on);
  }, []);
  useEffect(() => {
    if (!tickets || !tickets.last) return;
    const need = daysNeedingTickets(timesheets, productionShifts);
    if (!need.length) return;
    firebase.database().ref('tickets').transaction((t) => {
      if (!t) return t;
      t.ids = t.ids || {};
      need.forEach((k) => { if (!t.ids[k]) t.ids[k] = ++t.last; });
      return t;
    }, undefined, false);
  }, [tickets, timesheets, productionShifts]);

  useEffect(() => {
    const ref = firebase.database().ref('productionTimesheetSettings');
    const on = ref.on('value', (snap) => setProductionSettings(snap.val() || { billingEmail: '' }));
    return () => ref.off('value', on);
  }, []);

  const persistMeta = async (nextMechanics, nextUnits) => {
    setMechanics(nextMechanics);
    setUnits(nextUnits);
    cacheSet('mechanics', nextMechanics);
    cacheSet('units', nextUnits);
    await queueWrite('meta', { kind: 'setWhole', value: { mechanics: nextMechanics, units: nextUnits } });
  };
  // Saves are retried once automatically, and if it still fails, the person
  // is told directly rather than the app silently pretending it worked.
  const persistOrders = async (next) => {
    const check = await safeToOverwrite('orders', next);
    if (!check.ok) {
      alert(`Save blocked to protect existing data — this device only has ${check.nextCount} orders loaded, but the server has ${check.serverCount}. Close and fully reopen the app to sync everything, then try again.`);
      throw new Error('overwrite-blocked');
    }
    setOrders(next);
    try {
      await saveOrders(next);
    } catch (e) {
      try {
        await new Promise((r) => setTimeout(r, 1500));
        await saveOrders(next);
      } catch (e2) {
        alert("Couldn't save — check your signal and try again. This action was NOT recorded.");
        throw e2;
      }
    }
  };

  // Per-record equivalents, same throw-on-failure behavior as above.
  const saveOneOrder = async (order) => {
    const next = orders.some((o) => o.id === order.id) ? orders.map((o) => (o.id === order.id ? order : o)) : [order, ...orders];
    setOrders(next);
    cacheSet('orders', next);
    await queueWrite('orders', { kind: 'save', entry: order });
  };
  const patchOneOrder = async (orderId, patch) => {
    const next = orders.map((o) => (o.id === orderId ? { ...o, ...patch } : o));
    setOrders(next);
    cacheSet('orders', next);
    await queueWrite('orders', { kind: 'patch', entryId: orderId, patch });
  };
  const deleteOneOrder = async (orderId) => {
    const next = orders.filter((o) => o.id !== orderId);
    setOrders(next);
    cacheSet('orders', next);
    await queueWrite('orders', { kind: 'delete', entryId: orderId });
  };
  const bulkSaveOrders = async (ordersArray) => {
    const byId = new Map(orders.map((o) => [o.id, o]));
    ordersArray.forEach((o) => byId.set(o.id, o));
    // New ones (not previously in the list) go to the front, matching how
    // the callers of this already expected new orders to appear.
    const newOnes = ordersArray.filter((o) => !orders.some((p) => p.id === o.id));
    const updatedOnes = orders.map((o) => byId.get(o.id));
    const next = [...newOnes, ...updatedOnes];
    setOrders(next);
    cacheSet('orders', next);
    await queueWrite('orders', { kind: 'bulkSave', entries: ordersArray });
  };
  const persistTemplates = async (next) => {
    setTemplates(next);
    cacheSet('templates', next);
    await queueWrite('templates', { kind: 'setWhole', value: next });
  };

  const persistCustomPdtStrings = async (next) => {
    setCustomPdtStrings(next);
    try {
      await saveCustomPdtStrings(next);
    } catch (e) {
      alert("Couldn't save — check your signal and try again.");
      throw e;
    }
  };

  const persistCustomPdtJokes = async (next) => {
    setCustomPdtJokes(next);
    try {
      await saveCustomPdtJokes(next);
    } catch (e) {
      alert("Couldn't save — check your signal and try again.");
      throw e;
    }
  };

  const persistPins = async (next) => {
    setPins(next);
    cacheSet('pins', next);
    await queueWrite('pins', { kind: 'setWhole', value: next });
  };

  const requestLoginLink = async () => {
    if (!lostAccessEmail.trim()) return;
    setLostAccessSubmitting(true);
    try {
      await fetch(CLOUD_FUNCTION_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          key: APP_SECRET,
          mode: 'requestLoginLink',
          email: lostAccessEmail.trim(),
        }),
      });
    } catch (e) {
      // still show the same confirmation regardless — see backend comment
    } finally {
      setLostAccessSubmitting(false);
      setLostAccessSubmitted(true);
    }
  };

  const checkAndPromptEmail = async (name) => {
    if (isCampIpad()) return;
    // Same fresh-page-load risk seen elsewhere — local mechanicEmails state
    // may not have finished syncing yet right after a fresh login, which
    // would incorrectly show this prompt even when an email is already on
    // file. A direct, current read avoids that.
    try {
      const snap = await firebase.database().ref('mechanicEmails/' + slugForMechanic(name)).once('value');
      if (!snap.val()) setShowEmailPrompt(true);
    } catch (e) {
      // offline or similar — fall back to local state rather than not checking at all
      if (!mechanicEmails[slugForMechanic(name)]) setShowEmailPrompt(true);
    }
  };

  // Default is on — the person is asked once per device, and the prompt
  // itself needs a real tap to satisfy Safari's requirement that
  // Notification.requestPermission() only works inside a genuine gesture.
  const checkAndPromptPush = (name) => {
    if (isCampIpad()) return; // shared tablet — no personal notifications
    if (!localStorage.getItem('pushAsked_' + name)) {
      setShowPushPrompt(true);
    }
  };

  // Generates a one-time invite link for a brand-new employee — this is
  // now the only way a new account can be created, closing the open door
  // where anyone with the app's address could sign themselves up.
  const generateInvite = async (name, unit, requiredTrainingKeys) => {
    const trimmed = name.trim();
    if (!trimmed) return null;
    const token = Array.from(crypto.getRandomValues(new Uint8Array(24))).map((b) => b.toString(16).padStart(2, '0')).join('');
    await firebase.database().ref('inviteTokens/' + token).set({
      name: trimmed,
      role: inviteRoleDraft,
      unit: unit || null,
      requiredTraining: (requiredTrainingKeys && requiredTrainingKeys.length) ? requiredTrainingKeys : null,
      createdAt: Date.now(),
      expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000, // a week — plenty of time to actually send and use it
    });
    // New hire shows up in the training matrix right away, under the group for the unit on the invite.
    try {
      const already = trainingMatrix.some((x) => String(x.name || '').trim().toLowerCase() === trimmed.toLowerCase());
      if (!already) {
        const cat = trainingCategoryForUnitType(unit ? unitTypes[slugForUnit(unit)] : null);
        await saveTrainingPerson({ name: trimmed, category: cat });
      }
    } catch (e) { /* the invite itself is what matters — the matrix entry can be added by hand */ }
    return `https://certifiedjoes-art.github.io/Work-orders/?inviteToken=${token}`;
  };

  const handleMechanicTap = async (name) => {
    if (mechanicTapInProgress) return; // avoid a double-tap firing this twice while the async check below is in flight
    setMechanicTapInProgress(true);
    setPinError('');
    try {
      const hasCred = !!localStorage.getItem('webauthn_cred_' + name);
      // If this device already has a valid signed-in session for this exact
      // person, we can skip straight through — Firebase restores this from
      // its local cache without needing a network round-trip, which is what
      // makes this work offline. This applies whether or not they have
      // biometric set up; biometric is an extra unlock step on top of it,
      // not a requirement for it.
      let sessionUser = firebaseUser;
      if (sessionUser === undefined) {
        sessionUser = await new Promise((resolve) => {
          const timer = setTimeout(() => resolve(firebase.auth().currentUser || null), 4000);
          const unsub = firebase.auth().onAuthStateChanged((u) => {
            clearTimeout(timer);
            unsub();
            resolve(u);
          });
        });
      }
      const sessionAlreadyValid = !isCampIpad() && sessionUser && sessionUser.email === emailForMechanic(name);

      if (sessionAlreadyValid) {
        // Biometric only ever unlocks a session that's already real and
        // signed-in on this device — it can't establish a brand new one (that
        // needs the actual PIN). So only ask for it when it can actually do
        // something; otherwise the person sees a Face ID prompt that then
        // dead-ends into the PIN screen anyway, which is just confusing.
        if (hasCred) {
          const ok = await verifyBiometric(name);
          if (ok) {
            localStorage.setItem('deviceMechanic', name);
            addDeviceUser(name);
            setCurrentMechanic(name);
            setScreen(await freshLandingScreenFor(name));
            checkAndPromptEmail(name);
            checkAndPromptPush(name);
            return;
          }
          // Biometric failed/cancelled — e.g. a laptop with no fingerprint
          // reader offering "use a QR code or security key" instead, which
          // the person can't actually complete. Fall through to PIN entry
          // below rather than leaving them stuck with no way in — this is
          // safe here specifically because the session is already known
          // valid, so PIN verification will go through its offline backstop.
        } else {
          localStorage.setItem('deviceMechanic', name);
          addDeviceUser(name);
          setCurrentMechanic(name);
          setScreen(await freshLandingScreenFor(name));
          checkAndPromptEmail(name);
          checkAndPromptPush(name);
          return;
        }
      }
      setPinInput('');
      if (authMigrated[name]) {
        setPinModal({ mode: 'verify', mechanic: name });
      } else {
        setPinModal({ mode: 'setup', mechanic: name, stage: 'first', firstEntry: '' });
      }
    } finally {
      setMechanicTapInProgress(false);
    }
  };

  const submitPin = async () => {
    if (!pinModal || pinInput.length !== 6) return;
    if (pinModal.mode === 'verify') {
      // Same cached-session backstop as handleMechanicTap — if this device
      // is already validly signed in as this exact person (which Firebase
      // can confirm from its local cache, no network needed), just let them
      // through instead of attempting a fresh network sign-in. This matters
      // whenever the PIN screen was already open before going offline, not
      // just the moment someone taps their name.
      const cachedUser = firebase.auth().currentUser;
      if (cachedUser && cachedUser.email === emailForMechanic(pinModal.mechanic)) {
        const mechanic = pinModal.mechanic;
        localStorage.setItem('deviceMechanic', mechanic);
        addDeviceUser(mechanic);
        setPinModal(null);
        setPinInput('');
        setPinError('');
        setCurrentMechanic(mechanic);
        setScreen(await freshLandingScreenFor(mechanic));
        checkAndPromptEmail(mechanic);
        checkAndPromptPush(mechanic);
        return;
      }
      try {
        await firebase.auth().signInWithEmailAndPassword(emailForMechanic(pinModal.mechanic), pinInput);
        const mechanic = pinModal.mechanic;
        localStorage.setItem('deviceMechanic', mechanic);
        addDeviceUser(mechanic);
        setPinModal(null);
        setPinInput('');
        setPinError('');
        setCurrentMechanic(mechanic);
        setScreen(await freshLandingScreenFor(mechanic));
        maybeOfferBiometric(mechanic);
        checkAndPromptEmail(mechanic);
        checkAndPromptPush(mechanic);
      } catch (e) {
        if (e && (e.code === 'auth/network-request-failed' || !navigator.onLine)) {
          setPinError("Can't verify — you're offline, and this device isn't currently signed in as you. Signing in for the first time (or after logging out) needs a connection. Try again once you have signal.");
        } else {
          setPinError(t('wrongPin') + (e && e.code ? ' [' + e.code + ']' : ''));
        }
        setPinInput('');
      }
    } else if (pinModal.mode === 'setup') {
      if (pinModal.stage === 'first') {
        setPinModal({ ...pinModal, stage: 'confirm', firstEntry: pinInput });
        setPinInput('');
      } else {
        if (pinInput === pinModal.firstEntry) {
          const mechanic = pinModal.mechanic;
          const email = emailForMechanic(mechanic);
          const alreadyMigrated = authMigrated[mechanic];
          try {
            const signedInAsThem = firebase.auth().currentUser && firebase.auth().currentUser.email === email;
            if (alreadyMigrated && signedInAsThem) {
              // Changing an existing PIN while signed in as this person.
              await firebase.auth().currentUser.updatePassword(pinInput);
            } else {
              // New login — or the "already set up" flag is stale (login was deleted/reset).
              // Try to create it; if it truly exists, the catch below sends them to enter their PIN.
              const cred = await firebase.auth().createUserWithEmailAndPassword(email, pinInput);
              await firebase.database().ref('users/' + cred.user.uid).set({ name: mechanic, isAdmin: admins.includes(mechanic) });
              const nextMigrated = { ...authMigrated, [mechanic]: true };
              setAuthMigrated(nextMigrated);
              await saveAuthMigrated(nextMigrated);
            }
          } catch (e) {
            if (e.code === 'auth/email-already-in-use' || e.code === 'needs-reauth') {
              // This person already has a login (the app just hadn't finished loading that
              // when the PIN screen opened). Don't leave them stuck on "create a PIN" —
              // switch to entering the PIN they already have.
              setPinModal({ mode: 'verify', mechanic: pinModal.mechanic });
              setPinInput('');
              setPinError('You already have a PIN on this account — enter it to sign in. [' + (e.code === 'needs-reauth' ? 'flag: authMigrated still set' : 'login exists in Firebase Authentication') + ']');
              return;
            }
            setPinError('Could not save your PIN. Check your connection and try again.');
            setPinModal({ ...pinModal, stage: 'first', firstEntry: '' });
            setPinInput('');
            return;
          }
          const isNewMechanic = !mechanics.includes(mechanic);
          setPinModal(null);
          setPinInput('');
          setPinError('');
          if (isNewMechanic) {
            await persistMeta([...mechanics, mechanic], units);
          }
          // If this is a fresh invite, unit was JUST written to Firebase
          // above — jobTypeFor() would still read the old (stale) local
          // state for a moment, since the listener hasn't caught up yet.
          // Compute the effective job type from the unit we just decided,
          // directly, instead of relying on possibly-stale state.
          let effectiveJobType = jobTypeFor(mechanic);
          if (inviteTokenState && inviteTokenState !== 'invalid' && inviteTokenState.name === mechanic) {
            if (inviteTokenState.role) await setRoleFor(mechanic, inviteTokenState.role);
            if (inviteTokenState.unit) {
              await setAssignedUnit(mechanic, inviteTokenState.unit);
              effectiveJobType = jobTypeForUnit(inviteTokenState.unit, unitTypes);
            }
            if (inviteTokenState.requiredTraining && inviteTokenState.requiredTraining.length) {
              await setRequiredTraining(mechanic, inviteTokenState.requiredTraining);
              // Show the courses right away, without waiting for the listener
              // (which may not have caught up yet on a brand-new login).
              setRequiredTrainingState((prev) => ({ ...prev, [slugForMechanic(mechanic)]: inviteTokenState.requiredTraining }));
            }
            firebase.database().ref('inviteTokens/' + inviteTokenState.token).remove().catch(() => {});
            setInviteTokenState(null);
          } else if (alreadyMigrated) {
            // An existing person setting/resetting their PIN — not a fresh
            // invite. On a brand new page load (e.g. clicking a reset-PIN
            // link), the ambient unitAssignments/unitTypes state may not have
            // finished syncing from Firebase yet, which would silently
            // default them to 'mechanic'. Read their real assignment
            // directly to be sure, rather than trusting whatever's already
            // loaded locally at this exact moment.
            try {
              const slug = slugForMechanic(mechanic);
              const [assignSnap, typesSnap] = await withTimeout(Promise.all([
                firebase.database().ref('unitAssignments/' + slug).once('value'),
                firebase.database().ref('unitTypes').once('value'),
              ]), 4000);
              const realUnit = assignSnap.val() || '';
              const realUnitTypes = typesSnap.val() || {};
              effectiveJobType = jobTypeForUnit(realUnit, realUnitTypes);
            } catch (e) {
              // network hiccup — fall back to whatever's already loaded locally
            }
          }
          localStorage.setItem('deviceMechanic', mechanic);
          addDeviceUser(mechanic);
          setCurrentMechanic(mechanic);
          setScreen(usesShiftScreen(effectiveJobType) ? 'shift' : 'dashboard');
          maybeOfferBiometric(mechanic);
          checkAndPromptEmail(mechanic);
        checkAndPromptPush(mechanic);
        } else {
          setPinError(t('pinMismatch'));
          setPinModal({ ...pinModal, stage: 'first', firstEntry: '' });
          setPinInput('');
        }
      }
    }
  };

  const cancelPinModal = () => {
    setPinModal(null);
    setPinInput('');
    setPinError('');
  };

  const forgotPin = () => {
    // Real accounts can't be self-service reset from here anymore — that needs
    // an admin to clear it from the Firebase console and the Team screen.
    setPinError('Forgotten your PIN? Ask an admin to reset your login for you — they can do this from the Team screen.');
  };

  const clearAuthMigration = async (name) => {
    const next = { ...authMigrated };
    delete next[name];
    setAuthMigrated(next);
    await saveAuthMigrated(next);
    localStorage.removeItem('webauthn_cred_' + name);
  };

  const startChangePin = () => {
    setPinError('');
    setPinInput('');
    setPinModal({ mode: 'setup', mechanic: currentMechanic, stage: 'first', firstEntry: '' });
  };

  const maybeOfferBiometric = async (name) => {
    if (localStorage.getItem('webauthn_cred_' + name)) return;
    const avail = await webauthnAvailable().catch(() => false);
    if (avail) setOfferBiometric(name);
  };

  const toggleBiometric = async () => {
    const key = 'webauthn_cred_' + currentMechanic;
    if (localStorage.getItem(key)) {
      localStorage.removeItem(key);
      setBioMsg('Face ID / Touch ID turned off on this device.');
    } else {
      try {
        await registerBiometric(currentMechanic);
        setBioMsg('Face ID / Touch ID enabled on this device.');
      } catch (e) {
        setBioMsg('Could not set that up on this device.');
      }
    }
    setTimeout(() => setBioMsg(''), 4000);
  };

  // Translates a checklist's name and every item into the other of
  // {en, es} at save time (Plautdietsch has no automatic translation
  // available — see buildLocalizedField for the same note).
  const [migratingTranslations, setMigratingTranslations] = useState(false);

  // One-time catch-up for anything created before auto-translation existed —
  // checklist templates, attached checklists, and work order descriptions
  // that are still plain strings with no translation data at all. Assumes
  // that older content was written in English, since that's all the app
  // supported at the time. Always re-processes everything rather than
  // trying to detect what's "already done" — safe and cheap to repeat,
  // and avoids leaving partially-failed items stuck unfixable.
  const translateAllExistingContent = async () => {
    setMigratingTranslations(true);
    let successCount = 0;
    let failCount = 0;
    try {
      const updatedTemplates = await Promise.all(templates.map(async (tpl) => {
        const result = await translateChecklistContent(tpl.name, tpl.items, tpl.nameOrigLang || 'en');
        if (result.nameTranslations && Object.keys(result.nameTranslations).length > 0) successCount++;
        else failCount++;
        return { ...tpl, ...result };
      }));
      await persistTemplates(updatedTemplates);

      const updatedOrders = await Promise.all(orders.map(async (o) => {
        let next = o;
        // Always reprocess, whether description is still a plain string
        // (never touched) or already an object with empty/broken
        // translations (created while the backend was still broken) —
        // pull out the original text either way and retranslate.
        const origText = typeof o.description === 'string' ? o.description : (o.description ? o.description.text : '');
        if (origText && origText.trim()) {
          const field = await buildLocalizedField(origText, 'en');
          if (field.translations && Object.keys(field.translations).length > 0) successCount++;
          else failCount++;
          next = { ...next, description: field };
        }
        const existingChecklists = getChecklists(o);
        if (existingChecklists.length > 0) {
          const updatedChecklists = await Promise.all(existingChecklists.map(async (c) => {
            const result = await translateChecklistContent(c.templateName, c.items.map((i) => i.text), c.nameOrigLang || 'en');
            if (result.nameTranslations && Object.keys(result.nameTranslations).length > 0) successCount++;
            else failCount++;
            return { ...c, ...result };
          }));
          next = { ...next, checklists: updatedChecklists, checklist: null };
        }
        return next;
      }));
      await bulkSaveOrders(updatedOrders);
      alert(`Done — ${successCount} translated successfully${failCount > 0 ? `, ${failCount} failed (check your connection and try again for those)` : ''}.`);
    } catch (err) {
      alert('Something went wrong: ' + err.message);
    } finally {
      setMigratingTranslations(false);
    }
  };

  // Translates a checklist's name and every item into the other of
  // {en, es} at save time (Plautdietsch has no automatic translation
  // available — see buildLocalizedField for the same note). Item
  // translations are stored by POSITION (an array matching `items`), not
  // by the item's own text — some items contain a "/" (like "Check/top up
  // a/c"), which Firebase flatly refuses as an object key.
  const translateChecklistContent = async (name, items, currentLang) => {
    if (currentLang !== 'en' && currentLang !== 'es') {
      return { nameOrigLang: currentLang, nameTranslations: {}, itemTranslations: [] };
    }
    const other = currentLang === 'en' ? 'es' : 'en';
    const [nameTranslated, itemTranslatedList] = await Promise.all([
      translateText(name, other),
      Promise.all(items.map((it) => translateText(it, other))),
    ]);
    const itemTranslations = items.map((it, i) => (itemTranslatedList[i] ? { [other]: itemTranslatedList[i] } : null));
    return {
      nameOrigLang: currentLang,
      nameTranslations: nameTranslated ? { [other]: nameTranslated } : {},
      itemTranslations,
    };
  };

  const addTemplate = async (name, itemsText) => {
    const trimmedName = name.trim();
    const items = itemsText.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!trimmedName || items.length === 0) return;
    const { nameOrigLang, nameTranslations, itemTranslations } = await translateChecklistContent(trimmedName, items, lang);
    const newTpl = { id: uid(), name: trimmedName, items, nameOrigLang, nameTranslations, itemTranslations };
    await persistTemplates([...templates, newTpl]);
    setShowNewTemplate(false);
  };

  const deleteTemplate = async (id) => {
    await persistTemplates(templates.filter((t) => t.id !== id));
    setConfirmDeleteTemplate(null);
  };

  const updateTemplate = async (id, name, itemsText) => {
    const trimmedName = name.trim();
    const items = itemsText.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!trimmedName || items.length === 0) return;
    const { nameOrigLang, nameTranslations, itemTranslations } = await translateChecklistContent(trimmedName, items, lang);
    const next = templates.map((t) => (t.id === id ? { ...t, name: trimmedName, items, nameOrigLang, nameTranslations, itemTranslations } : t));
    await persistTemplates(next);
    setEditingTemplateId(null);
  };

  // Adds (or fixes) just the Plautdietsch wording for a template's name and
  // items, without touching the original text or the English/Spanish
  // translations already there — since Plautdietsch can't be auto-translated,
  // this is the manual path for filling it in.
  const updateTemplatePdt = async (templateId, namePdt, itemPdtList) => {
    const next = templates.map((tpl) => {
      if (tpl.id !== templateId) return tpl;
      const nameTranslations = { ...(tpl.nameTranslations || {}) };
      if (namePdt.trim()) nameTranslations.pdt = namePdt.trim(); else delete nameTranslations.pdt;
      const itemTranslations = (tpl.items || []).map((_, i) => {
        const existing = { ...((tpl.itemTranslations && tpl.itemTranslations[i]) || {}) };
        const val = itemPdtList[i];
        if (val && val.trim()) existing.pdt = val.trim(); else delete existing.pdt;
        return Object.keys(existing).length > 0 ? existing : null;
      });
      return { ...tpl, nameTranslations, itemTranslations };
    });
    await persistTemplates(next);
  };

  const updateChecklistPdt = async (orderId, checklistId, namePdt, itemPdtList) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    const nextChecklists = getChecklists(order).map((c) => {
      if (c.id !== checklistId) return c;
      const nameTranslations = { ...(c.nameTranslations || {}) };
      if (namePdt.trim()) nameTranslations.pdt = namePdt.trim(); else delete nameTranslations.pdt;
      const itemTranslations = (c.items || []).map((_, i) => {
        const existing = { ...((c.itemTranslations && c.itemTranslations[i]) || {}) };
        const val = itemPdtList[i];
        if (val && val.trim()) existing.pdt = val.trim(); else delete existing.pdt;
        return Object.keys(existing).length > 0 ? existing : null;
      });
      return { ...c, nameTranslations, itemTranslations };
    });
    await updateOrder(orderId, { checklists: nextChecklists, checklist: null });
  };

  // A work order can hold several checklists at once (e.g. the standard
  // summer checklist plus an off-season repair checklist). Older orders
  // saved before this existed have a single `checklist` field instead of
  // a `checklists` array — this helper reads either shape transparently.
  const getChecklists = (order) => {
    if (order.checklists) return order.checklists;
    if (order.checklist) return [{ id: 'legacy', ...order.checklist }];
    return [];
  };

  // Who's "worked on" a job is now tracked automatically (see
  // withWorkedOnBy above) rather than manually assigned. Older orders from
  // before that existed still have the old assignedMechanics/assignedMechanic
  // fields — this reads whichever shape an order happens to have.
  const getAssignedMechanics = (order) => {
    if (order.workedOnBy) return order.workedOnBy;
    if (order.assignedMechanics) return order.assignedMechanics;
    if (order.assignedMechanic) return [order.assignedMechanic];
    return [];
  };

  const attachChecklist = async (orderId, templateId) => {
    const template = templates.find((t) => t.id === templateId);
    if (!template) return;
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    const checklist = {
      id: uid(),
      templateId: template.id,
      templateName: template.name,
      nameOrigLang: template.nameOrigLang,
      nameTranslations: template.nameTranslations,
      itemTranslations: template.itemTranslations,
      items: template.items.map((text) => ({ id: uid(), text, checked: false, checkedBy: null, checkedAt: null, note: '', noteAudioUrl: null })),
    };
    const nextChecklists = [...getChecklists(order), checklist];
    await updateOrder(orderId, { checklists: nextChecklists, checklist: null });
    setAttachTemplateId('');
  };

  const detachChecklist = async (orderId, checklistId) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    const nextChecklists = getChecklists(order).filter((c) => c.id !== checklistId);
    await updateOrder(orderId, { checklists: nextChecklists, checklist: null });
  };

  const createAdHocChecklist = async (orderId, name, itemsText, saveAsTemplate) => {
    const trimmedName = name.trim();
    const items = itemsText.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!trimmedName || items.length === 0) return;
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    const { nameOrigLang, nameTranslations, itemTranslations } = await translateChecklistContent(trimmedName, items, lang);
    const checklist = {
      id: uid(),
      templateId: null,
      templateName: trimmedName,
      nameOrigLang,
      nameTranslations,
      itemTranslations,
      items: items.map((text) => ({ id: uid(), text, checked: false, checkedBy: null, checkedAt: null, note: '', noteAudioUrl: null })),
    };
    const nextChecklists = [...getChecklists(order), checklist];
    await updateOrder(orderId, { checklists: nextChecklists, checklist: null });
    if (saveAsTemplate) {
      await persistTemplates([...templates, { id: uid(), name: trimmedName, items, nameOrigLang, nameTranslations, itemTranslations }]);
    }
  };

  const toggleChecklistItem = async (orderId, checklistId, itemId) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    const nextChecklists = getChecklists(order).map((c) => {
      if (c.id !== checklistId) return c;
      const items = c.items.map((it) => {
        if (it.id !== itemId) return it;
        const nowChecked = !it.checked;
        return {
          ...it,
          checked: nowChecked,
          checkedBy: nowChecked ? currentMechanic : null,
          checkedAt: nowChecked ? new Date().toISOString() : null,
        };
      });
      return { ...c, items };
    });
    await updateOrder(orderId, { checklists: nextChecklists, checklist: null });
  };

  const setChecklistItemNote = async (orderId, checklistId, itemId, note) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    const nextChecklists = getChecklists(order).map((c) => {
      if (c.id !== checklistId) return c;
      const items = c.items.map((it) => (it.id === itemId ? { ...it, note } : it));
      return { ...c, items };
    });
    await updateOrder(orderId, { checklists: nextChecklists, checklist: null });
  };

  const setChecklistItemVoiceNote = async (orderId, checklistId, itemId, url) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    const nextChecklists = getChecklists(order).map((c) => {
      if (c.id !== checklistId) return c;
      const items = c.items.map((it) => (it.id === itemId ? { ...it, noteAudioUrl: url } : it));
      return { ...c, items };
    });
    await updateOrder(orderId, { checklists: nextChecklists, checklist: null });
  };

  const uploadChecklistItemVoiceNote = async (orderId, checklistId, itemId, blob) => {
    const storageRef = firebase.storage().ref(`checklistVoiceNotes/${orderId}-${checklistId}-${itemId}-${Date.now()}.webm`);
    await storageRef.put(blob);
    const url = await storageRef.getDownloadURL();
    await setChecklistItemVoiceNote(orderId, checklistId, itemId, url);
  };

  const updateOrderChecklist = async (orderId, checklistId, name, itemsText) => {
    const trimmedName = name.trim();
    const lines = itemsText.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!trimmedName || lines.length === 0) return;
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    const existing = getChecklists(order).find((c) => c.id === checklistId);
    const existingByText = {};
    (existing ? existing.items : []).forEach((it) => { existingByText[it.text] = it; });
    // Keep the checked state for any item whose text didn't change; new/edited
    // lines start fresh so a corrected item doesn't stay marked done by mistake.
    const items = lines.map((text) => existingByText[text] || { id: uid(), text, checked: false, checkedBy: null, checkedAt: null, note: '', noteAudioUrl: null });
    const { nameOrigLang, nameTranslations, itemTranslations } = await translateChecklistContent(trimmedName, lines, lang);
    const nextChecklists = getChecklists(order).map((c) =>
      c.id === checklistId ? { ...c, templateName: trimmedName, items, nameOrigLang, nameTranslations, itemTranslations } : c
    );
    await updateOrder(orderId, { checklists: nextChecklists, checklist: null });
    setEditingOrderChecklistId(null);
  };

  const addMechanic = () => {
    const name = newMechanicName.trim();
    if (!name || mechanics.includes(name)) return;
    setNewMechanicName('');
    setPinError('');
    setPinInput('');
    // New mechanics set up a PIN before their name is added to the board —
    // persistMeta happens once PIN setup completes, in submitPin().
    setPinModal({ mode: 'setup', mechanic: name, stage: 'first', firstEntry: '' });
  };

  const isAdmin = admins.includes(currentMechanic);

  // ---- Unified Shift screen helpers ----
  // Role (employee/foreman/admin) — falls back to the existing /admins array
  // for anyone who predates this system, so nobody's access silently changes.
  const roleFor = (name) => {
    if (viewAsExample && name === EXAMPLE_VIEW_NAME) return viewAsExample.role;
    const slug = slugForMechanic(name);
    if (roles[slug]) return roles[slug];
    if (admins.includes(name)) return 'admin';
    return 'employee';
  };
  const isForeman = !!currentMechanic && roleFor(currentMechanic) === 'foreman';
  const hasBoardAccess = (name) => admins.includes(name) || roleFor(name) === 'safety'
    || (boardAccess._on ? boardAccess[slugForMechanic(name)] === true : (roleFor(name) !== 'foreman' && boardByDefault(name)));
  // Who gets the board today, used to pre-tick the list the first time.
  const boardByDefault = (name) => admins.includes(name) || jobTypeFor(name) === 'mechanic' || altListFor(name).includes('__mechanic__');
  const boardSaveFailed = () => alert("That didn't save. Check your signal and try again.");
  const isSafety = !!currentMechanic && roleFor(currentMechanic) === 'safety';
  // ---- Diagnostics "View as": open the app exactly as another employee sees it, read-only ----
  const viewAsSavedRef = useRef(null);
  const startViewAs = async (name) => {
    if (currentMechanic !== DIAGNOSTICS_OWNER || !name || name === currentMechanic || window.__viewAs) return;
    viewAsSavedRef.current = { owner: currentMechanic, todaysJobChoice };
    window.__viewAs = name;          // turn the write-blocking guard on before anything else changes
    window.__viewAsBar.show(name);
    setTodaysJobChoice(null);
    setCurrentMechanic(name);
    setScreen(await freshLandingScreenFor(name));
  };
  // A made-up employee with no records, in whatever job is picked: shows the blank layout of that job.
  const startViewAsExample = (opt) => {
    if (currentMechanic !== DIAGNOSTICS_OWNER || !opt || window.__viewAs) return;
    viewAsSavedRef.current = { owner: currentMechanic, todaysJobChoice };
    window.__viewAs = EXAMPLE_VIEW_NAME;
    window.__viewAsBar.show('a blank example: ' + opt.label);
    setViewAsExample({ unit: opt.unit, role: opt.role });
    setTodaysJobChoice(null);
    setCurrentMechanic(EXAMPLE_VIEW_NAME);
    setScreen(usesShiftScreen(jobTypeForUnit(opt.unit, unitTypes)) ? 'shift' : 'dashboard');
  };
  const exitViewAs = () => {
    const saved = viewAsSavedRef.current;
    if (!saved) return;
    setViewAsExample(null);
    viewAsSavedRef.current = null;
    window.__viewAs = null;          // guard off first, so the owner's own session is restored normally
    window.__viewAsBar.hide();
    setTodaysJobChoice(saved.todaysJobChoice);
    setCurrentMechanic(saved.owner);
    setScreen('diagnostics');
  };
  useEffect(() => {
    window.__exitViewAs = exitViewAs;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  });
  const setRoleFor = async (name, role) => {
    await firebase.database().ref('roles/' + slugForMechanic(name)).set(role);
    // /admins is the actual access-control source of truth everywhere else
    // in the app (isAdmin, "Admins only" screens) — it must stay in sync in
    // BOTH directions, or demoting someone here would silently fail to
    // actually revoke their access.
    if (role === 'admin' && !admins.includes(name)) {
      await saveAdmins([...admins, name]);
    } else if (role !== 'admin' && admins.includes(name)) {
      await saveAdmins(admins.filter((a) => a !== name));
    }
  };
  // Job type decides which Shift layout someone gets. Defaults to 'mechanic'
  // for anyone unassigned — that covers your whole existing crew automatically.
  // Whichever unit someone's assigned to — a service truck or a production
  // machine. Defaults to empty (no unit), NOT the first truck on the list —
  // a mechanic with nothing assigned should show as unassigned, not get
  // silently tagged with someone else's truck.
  const assignedUnitFor = (name) => (viewAsExample && name === EXAMPLE_VIEW_NAME ? viewAsExample.unit : (unitAssignments[slugForMechanic(name)] || ''));
  const setAssignedUnit = async (name, unit) => {
    await firebase.database().ref('unitAssignments/' + slugForMechanic(name)).set(unit).catch(() => alert("Couldn't save that assignment — check your signal and try again."));
  };
  // Training required before someone gets into the app — set once at
  // invite time (see the invite form's checklist) and copied onto their
  // own record when they finish PIN setup (see the invite-consumption
  // block). Completion itself isn't stored here — it's computed live by
  // checking trainingRecords (quiz courses) or videoWatched (noQuiz
  // courses) against this list, so nothing gets out of sync if a course
  // is retaken.
  const setRequiredTraining = async (name, courseKeys) => {
    const slug = slugForMechanic(name);
    const ref = firebase.database().ref('requiredTraining/' + slug);
    await (courseKeys && courseKeys.length ? ref.set(courseKeys) : ref.remove()).catch(() => alert("Couldn't save required training — check your signal and try again."));
  };
  // Training assigned to someone already on the app (admin/safety, from
  // the Employees panel) — same course list shape as requiredTraining,
  // but never blocks access; it's just a reminder that follows them
  // around (see the Safety page banner) until each item is done.
  // Admin/safety "skip for now": lifts a course out of the blocking
  // required list (so the person gets into the app) and moves it onto
  // their assigned list, so the Safety-page reminder and Training Matrix
  // still show it as outstanding.
  const skipRequiredTraining = async (name, courseKey) => {
    const slug = slugForMechanic(name);
    const req = (requiredTraining[slug] || []).filter((k) => k !== courseKey);
    const asg = assignedTraining[slug] || [];
    const nextAsg = asg.includes(courseKey) ? asg : [...asg, courseKey];
    const db = firebase.database();
    try {
      await (req.length ? db.ref('requiredTraining/' + slug).set(req) : db.ref('requiredTraining/' + slug).remove());
      await db.ref('assignedTraining/' + slug).set(nextAsg);
    } catch (e) {
      alert("Couldn't skip that course — check your signal and try again.");
    }
  };
  const toggleAssignedTraining = async (name, courseKey) => {
    const slug = slugForMechanic(name);
    const current = assignedTraining[slug] || [];
    const next = current.includes(courseKey) ? current.filter((k) => k !== courseKey) : [...current, courseKey];
    const ref = firebase.database().ref('assignedTraining/' + slug);
    await (next.length ? ref.set(next) : ref.remove()).catch(() => alert("Couldn't save that — check your signal and try again."));
  };
  // Toggles a driver in/out of a vehicle's assigned-drivers list — a
  // plain lookup of "who normally drives this," nothing more. No link to
  // timesheets, production, or who's actually clocked in right now.
  const toggleVehicleDriver = async (unit, driverName) => {
    const slug = slugForUnit(unit);
    const current = vehicleDriverAssignments[slug] || [];
    const next = current.includes(driverName) ? current.filter((n) => n !== driverName) : [...current, driverName];
    const ref = firebase.database().ref('vehicleDriverAssignments/' + slug);
    await (next.length ? ref.set(next) : ref.remove()).catch(() => alert("Couldn't save that — check your signal and try again."));
  };
  // Manual set from Unit Numbers, and also called automatically whenever
  // an oilChangeDue order for this unit gets closed (see updateOrder) —
  // both paths land here so there's one place that writes this value.
  // Equipment with no Samsara hours (genset): just the date of the last oil change.
  const setOilChangeDate = async (unit, dateStr) => {
    if (!dateStr) return;
    await saveOilChangeDate(slugForUnit(unit), dateStr).catch(() => alert("Couldn't save that — check your signal and try again."));
  };
  // Genset / light tower oil change: date, optional hours (record only), and the time-based
  // reminder switch + days, all saved together from the one editor.
  const setManualOilChange = async (unit, { date, hours, remindOn, days }) => {
    if (!date) return;
    const slug = slugForUnit(unit);
    const fail = () => alert("Couldn't save that — check your signal and try again.");
    await saveOilChangeDate(slug, date).catch(fail);
    const h = parseFloat(hours);
    if (!isNaN(h)) await saveOilManualHours(slug, h).catch(fail);
    const d = parseInt(days, 10);
    await saveOilReminder(slug, remindOn ? { on: true, days: d > 0 ? d : DEFAULT_OIL_REMINDER_DAYS } : null).catch(fail);
  };
  const setOilReminderOnly = async (unit, remindOn, days) => {
    const d = parseInt(days, 10);
    await saveOilReminder(slugForUnit(unit), remindOn ? { on: true, days: d > 0 ? d : DEFAULT_OIL_REMINDER_DAYS } : null)
      .catch(() => alert("Couldn't save that — check your signal and try again."));
  };
  const setOilChangeBaseline = async (unit, hours) => {
    const slug = slugForUnit(unit);
    const val = parseFloat(hours);
    if (isNaN(val)) return;
    await firebase.database().ref('oilChangeBaselines/' + slug).set(val).catch(() => alert("Couldn't save that — check your signal and try again."));
  };
  // Mutes/unmutes the low-voltage banner for one unit — for units with a
  // physical battery master switch, where a low/zero reading just means
  // it's parked and switched off, not an actual charging problem.
  const toggleVoltageMonitoring = async (unit) => {
    const slug = slugForUnit(unit);
    const ref = firebase.database().ref('voltageMonitoringDisabled/' + slug);
    await (voltageMonitoringDisabled[slug] ? ref.remove() : ref.set(true)).catch(() => alert("Couldn't save that — check your signal and try again."));
  };
  // Marks a watch-only (noQuiz) job-hazard course — or a self-reported
  // external course like Woodlands Training — as done for the CURRENT
  // mechanic. Quiz courses (WHMIS/TDG) don't need this, they already
  // get a trainingRecords entry from submitTrainingQuiz.
  const markVideoWatched = async (courseKey) => {
    const slug = slugForMechanic(currentMechanic);
    await firebase.database().ref(`videoWatched/${slug}/${courseKey}`).set(Date.now()).catch(() => {});
  };
  // Whether `mechanic` has finished `courseKey` — passed for a quiz
  // course, watched for a noQuiz one, self-reported for an external
  // course like Woodlands Training (see EXTERNAL_TRAINING_COURSES). An
  // unknown courseKey (renamed or removed) is treated as complete so it
  // can never permanently block someone's access.
  const isTrainingCourseComplete = (courseKey, mechanic) => {
    const course = TRAINING_COURSES[courseKey];
    const slug = slugForMechanic(mechanic);
    if (!course) {
      if (EXTERNAL_TRAINING_COURSES[courseKey]) return !!(videoWatched[slug] && videoWatched[slug][courseKey]);
      return true;
    }
    if (course.noQuiz) return !!(videoWatched[slug] && videoWatched[slug][courseKey]);
    return trainingRecords.some((r) => r.courseKey === courseKey && r.mechanic === mechanic && r.passed);
  };
  const pendingRequiredTrainingFor = (mechanic) => {
    if (!mechanic) return [];
    const list = requiredTraining[slugForMechanic(mechanic)] || [];
    return list.filter((ck) => !isTrainingCourseComplete(ck, mechanic));
  };
  const pendingAssignedTrainingFor = (mechanic) => {
    if (!mechanic) return [];
    const list = assignedTraining[slugForMechanic(mechanic)] || [];
    return list.filter((ck) => !isTrainingCourseComplete(ck, mechanic));
  };
  // One row for a required/assigned training item — shared by the
  // blocking onboarding gate and the non-blocking Safety-page reminder
  // banner, so both look and behave identically. A TRAINING_COURSES
  // entry drops the person straight into that course's real video/quiz
  // player; an EXTERNAL_TRAINING_COURSES entry (Woodlands Training)
  // instead opens the outside course in a new tab and offers a
  // self-report "Mark Complete" button, since there's nothing in-app to
  // track its progress.
  // Receipt photo goes to Storage first (needs signal), then the record.
  const submitReceipt = async ({ photo, amount, note, date }) => {
    if (savingReceipt) return false;
    setSavingReceipt(true);
    let step = 'photo upload';
    try {
      const id = uid();
      // mapImages/ is the Storage folder already confirmed to accept uploads.
      const storageRef = firebase.storage().ref(`mapImages/receipt-${id}.jpg`);
      await storageRef.putString(photo, 'data_url');
      const photoUrl = await storageRef.getDownloadURL();
      step = 'saving the receipt details';
      await firebase.database().ref('receipts/' + id).set(stripUndefined({
        id, employee: currentMechanic, date: date || todayStr(), amount: amount || '', note: note || '', photoUrl, createdAt: Date.now(),
      }));
      return true;
    } catch (e) {
      alert(`Couldn't send the receipt (problem with ${step}: ${(e && (e.code || e.message)) || 'unknown'}). Keep the paper receipt and tell Joe.`);
      return false;
    } finally {
      setSavingReceipt(false);
    }
  };
  const woodlandsUrl = woodlandsUrlSetting || EXTERNAL_SAFETY_LINKS['Woodlands Training'].url;
  const externalCourseUrl = (key) => (key === 'woodlandsTraining' ? woodlandsUrl : (EXTERNAL_TRAINING_COURSES[key] || {}).url);
  const saveWoodlandsUrl = async (raw) => {
    const url = (raw || '').trim();
    if (url && !/^https?:\/\//i.test(url)) { alert('The link needs to start with https://'); return false; }
    const ref = firebase.database().ref('appSettings/woodlandsTrainingUrl');
    try {
      await (url ? ref.set(url) : ref.remove());
      return true;
    } catch (e) {
      alert("Couldn't save the link — check your signal and try again.");
      return false;
    }
  };
  const renderTrainingListItem = (key) => {
    const course = TRAINING_COURSES[key];
    const external = EXTERNAL_TRAINING_COURSES[key];
    if (!course && !external) return null;
    if (external) {
      return (
        <div key={key} className="rounded-lg px-4 py-3" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>
          <p className="text-sm font-semibold mb-1">{external.label}</p>
          <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>{external.description}</p>
          <div className="flex gap-2 flex-wrap">
            <a
              href={externalCourseUrl(key)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-display uppercase tracking-wider font-semibold px-3 py-2 rounded-lg"
              style={{ color: COLORS.accent, background: COLORS.surface, border: `1px solid ${COLORS.line}`, textDecoration: 'none' }}
            >
              Open Course ↗
            </a>
            <button
              onClick={() => markVideoWatched(key)}
              className="text-xs font-display uppercase tracking-wider font-semibold px-3 py-2 rounded-lg"
              style={{ color: '#1B1F19', background: COLORS.accent }}
            >
              ✓ Mark Complete
            </button>
          </div>
        </div>
      );
    }
    return (
      <button
        key={key}
        onClick={() => {
          setScreen('safety');
          setTrainingExpanded(true);
          setSelectedCourse(key);
          setQuizAnswers({});
          setQuizResult(null);
          setVideoSlideIndex(0);
          startQuizSession(key);
          if (COURSE_VIDEO_CHECKPOINTS[key]) {
            setCourseStage('video');
            playTrainingSlide(key, 0);
          } else {
            setCourseStage('modules');
          }
        }}
        className="w-full flex items-center justify-between gap-3 rounded-lg px-4 py-3 text-left"
        style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}
      >
        <span>
          <span className="text-sm font-semibold block">{course.label}</span>
          <span className="text-xs" style={{ color: COLORS.inkDim }}>{course.noQuiz ? 'Watch the video' : 'Watch and pass the quiz'}</span>
        </span>
        <span className="text-xs font-bold flex-shrink-0" style={{ color: COLORS.progress }}>Start →</span>
      </button>
    );
  };
  // Emergency response phone list — a single ordered array of header
  // and contact rows (see the emergencyContacts state comment above).
  // Always rewritten as a whole array on every edit rather than patched
  // in place, since inserts/deletes/reorders all shift positions anyway
  // and the list is small enough that this is simpler and cheap.
  const saveEmergencyContacts = async (list) => {
    await firebase.database().ref('emergencyContacts').set(list).catch(() => alert("Couldn't save — check your signal and try again."));
  };
  const addEmergencyHeader = () => saveEmergencyContacts([...emergencyContacts, { id: uid(), type: 'header', text: 'New Section' }]);
  const addEmergencyContactRow = () => saveEmergencyContacts([...emergencyContacts, { id: uid(), type: 'contact', name: '', phone: '' }]);
  const updateEmergencyItem = (id, patch) => saveEmergencyContacts(emergencyContacts.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  const removeEmergencyItem = (id) => saveEmergencyContacts(emergencyContacts.filter((item) => item.id !== id));
  const reorderEmergencyContacts = (newOrderIds) => {
    const byId = {};
    emergencyContacts.forEach((item) => { byId[item.id] = item; });
    saveEmergencyContacts(newOrderIds.map((id) => byId[id]).filter(Boolean));
  };
  // Toggles one unit in or out of someone's list of alternate jobs — admin
  // can check as many as apply. An empty resulting list removes the field
  // entirely (rather than storing an empty array) so this person cleanly
  // goes back to having no alternates at all.
  const toggleAltAssignedUnit = async (name, unit) => {
    const slug = slugForMechanic(name);
    const current = altListFor(name);
    const next = current.includes(unit) ? current.filter((u) => u !== unit) : [...current, unit];
    const ref = firebase.database().ref('altUnitAssignments/' + slug);
    await (next.length > 0 ? ref.set(next) : ref.remove()).catch(() => alert("Couldn't save that assignment — check your signal and try again."));
  };
  // Production types — a unit tagged with one of these gets the full
  // production Shift screen (tree counts, spruce/aspen, etc.) and counts as
  // 'production' for job type.
  const MACHINE_TYPE_LABELS = {
    buncher: 'Buncher', processor: 'Processor', skidder: 'Skidder', loader: 'Log Loader',
    crawler: 'Crawler', grader: 'Grader', winch: 'Winch Truck', fuel: 'Fuel Truck', excavator: 'Excavator',
  };
  // Support equipment — tagging a unit with one of these is purely for
  // organizing the unit list. Anyone assigned to one of these still gets the
  // plain mechanic clock in/out, same as having no unit at all.
  const SUPPORT_TYPE_LABELS = {
    truck: 'Service Truck', pickup: 'Pickup', trailer: 'Trailer', lightTower: 'Light Tower', genset: 'Genset',
  };
  // Which unit types are actual drivable vehicles — this is what gates
  // the "Assigned drivers" feature (Unit Numbers + the map marker
  // detail). Heavy equipment (buncher, processor, skidder, etc.) is
  // operated in place, not driven, so it never needed a driver
  // assignment; trailers and light towers are towed/stationary, not
  // self-driven either.
  const VEHICLE_UNIT_TYPES = ['truck', 'pickup', 'winch', 'fuel'];
  // Voltage-cutoff purposes only: which units run 12V vs 24V systems.
  // Normally this follows VEHICLE_UNIT_TYPES, but WT1 is a 12V system
  // even though it's tagged/used as a production unit, not one of the
  // vehicle types above — so it's called out explicitly here rather than
  // by unit type. Add any other exceptions like it to this same list.
  const TWELVE_VOLT_UNIT_OVERRIDES = ['WT1'];
  const is12VoltUnit = (unitName) =>
    VEHICLE_UNIT_TYPES.includes(unitTypes[slugForUnit(unitName)]) || TWELVE_VOLT_UNIT_OVERRIDES.includes(unitName);
  // Every unit whose last Samsara voltage reading is below the cutoff
  // for its type — feeds the low-voltage banner shown on every screen.
  // Recomputed whenever fresh diagnostics come in; no reading yet for a
  // unit just means it's left out, not flagged.
  const lowVoltageUnits = units
    .map((unit) => {
      if (voltageMonitoringDisabled[slugForUnit(unit)]) return null;
      const diag = samsaraDiagnostics[slugForUnit(unit)];
      if (!diag) return null;
      // Samsara's own alert (battery under 21 V for 30 s) tags the machine;
      // the backend mirrors that as lowBattery. It shows with no number.
      if (diag.lowBattery === true) return { name: unit, voltage: diag.voltage != null && isLowVoltage(diag.voltage, is12VoltUnit(unit)) ? diag.voltage : null };
      if (diag.voltage == null) return null;
      return isLowVoltage(diag.voltage, is12VoltUnit(unit)) ? { name: unit, voltage: diag.voltage } : null;
    })
    .filter(Boolean);
  // Machines past the oil-change interval (same test the auto work order uses). Clears as soon
  // as the oil change work order is closed and the new baseline is recorded.
  // Time-based oil reminder (genset / light tower with no Samsara hours). Returns null unless the
  // unit is an eligible type, has no Samsara hours, has the reminder switched on and a last-change date.
  const timedOilInfo = (unit) => {
    const slug = slugForUnit(unit);
    if (!TIMED_OIL_TYPES.includes(unitTypes[slug])) return null;
    const diag = samsaraDiagnostics[slug];
    if (diag && diag.hours != null) return null;
    const cfg = oilReminders[slug];
    const date = oilChangeDates[slug];
    if (!cfg || !cfg.on || !date) return null;
    const days = Number(cfg.days) > 0 ? Number(cfg.days) : DEFAULT_OIL_REMINDER_DAYS;
    const daysSince = wholeDaysBetween(date, localDateStr());
    const daysLeft = days - daysSince;
    return { slug, date, days, daysSince, daysLeft, overdue: daysLeft <= 0, soon: daysLeft > 0 && daysLeft <= OIL_REMINDER_SOON_DAYS };
  };
  const oilOverdueUnits = units
    .map((unit) => {
      const slug = slugForUnit(unit);
      const timed = timedOilInfo(unit);
      if (timed) return timed.overdue ? { name: unit, over: -timed.daysLeft, days: true } : null;
      const diag = samsaraDiagnostics[slug];
      const baseline = oilChangeBaselines[slug];
      if (!diag || diag.hours == null || baseline == null) return null;
      const interval = productionSettings.oilChangeIntervalHours || DEFAULT_OIL_CHANGE_INTERVAL_HOURS;
      if (!isOilChangeDue(diag.hours, baseline, interval)) return null;
      return { name: unit, over: Math.round(diag.hours - baseline - interval) };
    })
    .filter(Boolean);
  // Job type is now fully derived from the unit itself — no separate stored
  // choice. Only an actual production-type unit makes someone 'production';
  // a truck/pickup/trailer/light tower (or nothing at all) is 'mechanic' —
  // this is also why "mechanic" is the safe default for anyone unassigned,
  // matching the whole existing crew automatically.
  // Job type comes from the assigned "unit": a real production machine type
  // means operator ('production'), the special value '__cook__' means cook
  // (no machine, simple clock in/out, paid by the day), anything else is a
  // mechanic.
  const jobTypeForUnit = (unit, utMap) => ((unit === '__cook__' || unit === '__day__') ? 'cook' : (MACHINE_TYPE_LABELS[machineType(unit, utMap)] ? 'production' : 'mechanic'));
  const jobTypeFor = (name) => jobTypeForUnit(assignedUnitFor(name), unitTypes);
  const usesShiftScreen = (jobType) => jobType === 'production' || jobType === 'cook';
  // Alternate-job helpers — for the few people who regularly switch between
  // more than one job (e.g. a mechanic who also drives the winch truck, or
  // covers a second machine sometimes). hasAltRole gates whether that
  // person ever sees a choice at all; everyone without any alternates set
  // never sees any of this.
  // Safe read for alternate jobs — anyone whose alternate was set up before
  // this became a list is still storing a plain string in Firebase, not an
  // array, since the format changed but existing data didn't get migrated.
  // Normalizing here means both the old and new shapes work correctly,
  // rather than crashing the moment old data gets touched.
  const altListFor = (name) => {
    const v = altUnitAssignments[slugForMechanic(name)];
    if (Array.isArray(v)) return v;
    if (v) return [v];
    return [];
  };
  const hasAltRole = (name) => altListFor(name).length > 0;
  const jobTypeForValue = (value) => (value === '__mechanic__' ? 'mechanic' : jobTypeForUnit(value, unitTypes));
  // ---- Only download what this person actually uses ----
  const [roleInfoReady, setRoleInfoReady] = useState(false);
  useEffect(() => {
    if (!currentMechanic) return undefined;
    let live = true;
    Promise.all(['admins', 'roles', 'boardAccess', 'unitAssignments', 'altUnitAssignments', 'unitTypes']
      .map((p) => firebase.database().ref(p).once('value')))
      .then(() => setTimeout(() => { if (live) setRoleInfoReady(true); }, 0))
      .catch(() => {});
    return () => { live = false; };
  }, [currentMechanic]);
  const accessKnown = !!currentMechanic && (roleInfoReady || Object.keys(unitAssignments).length > 0);
  const canBoard = accessKnown && hasBoardAccess(currentMechanic);
  const isDriver = accessKnown && [assignedUnitFor(currentMechanic), ...altListFor(currentMechanic), todaysJobChoice]
    .some((v) => v && v !== '__mechanic__' && machineType(v, unitTypes) === 'winch');
  const canSeeLogs = accessKnown && (seesEveryone || isDriver);

  // Work order board and checklists: mechanics, admin and safety only.
  const activeOrderRef = useRef(null);
  activeOrderRef.current = screen === 'order' ? activeOrderId : null;
  useEffect(() => {
    if (!accessKnown) return undefined;
    if (!canBoard || isLowData()) {
      setOrders((prev) => (prev.length ? [] : prev));
      cacheSet('orders', []);
      return undefined;
    }
    const ordersRef = firebase.database().ref('workOrders');
    const templatesRef = firebase.database().ref('templates');
    const failed = (label) => (err) => {
      if (typeof showFatalError === 'function') showFatalError(`Couldn't load ${label} — ${err && err.message ? err.message : err}`);
    };
    // "Done" sorts before "In Progress" and "Open", so this leaves finished ones on the server.
    const ordersQuery = showDone ? ordersRef : ordersRef.orderByChild('status').startAt('I');
    let onOrders = null;
    let stopped = false;
    (async () => {
      await selfHealMigration('orders', 'workOrders', 'work orders');
      if (stopped) return;
      onOrders = ordersQuery.on('value', (snap) => {
        const val = Object.values(snap.val() || {});
        const openId = activeOrderRef.current;
        setOrders((prev) => {
          // Keep the order on screen if it was just marked Done, while finished ones load.
          const held = !showDone && openId && !val.some((o) => o.id === openId) && prev.find((o) => o.id === openId);
          if (held) setTimeout(() => setShowDone(true), 0);
          return held ? [...val, held] : val;
        });
        setOrdersLive(true);
      }, failed('work orders'));
    })();
    const onTemplates = templatesRef.on('value', (snap) => {
      const t = snap.val();
      if (t) {
        setTemplates(t);
        cacheSet('templates', t);
      } else {
        templatesRef.set(DEFAULT_TEMPLATES);
      }
    }, failed('checklist templates'));
    return () => {
      stopped = true;
      setOrdersLive(false);
      if (onOrders) ordersQuery.off('value', onOrders);
      templatesRef.off('value', onTemplates);
    };
  }, [accessKnown, canBoard, showDone]);

  // Driver logs and pre-trips: the driver (last 30 days), admin and safety.
  useEffect(() => {
    if (!accessKnown) return undefined;
    if (!canSeeLogs) {
      setDriverLogs((prev) => (prev.length ? [] : prev));
      setPreTripInspections((prev) => (prev.length ? [] : prev));
      cacheSet('driverLogs', []);
      cacheSet('preTripInspections', []);
      return undefined;
    }
    const monthAgo = daysAgo(30).getTime().toString(36);
    const scoped = (path, from) => {
      const base = firebase.database().ref(path);
      return from ? base.orderByKey().startAt(from) : base;
    };
    const logRef = scoped('driverLogRecords', seesEveryone ? (historyAll ? null : logFrom) : monthAgo);
    // Office: pre-trips from the last two days (the 24-hour check) until a screen asks for more.
    const inspRef = scoped('inspectionRecords', seesEveryone ? (historyAll ? null : (isDriver ? logFrom : inspFrom)) : monthAgo);
    let onLog = null;
    let onInsp = null;
    let stopped = false;
    (async () => {
      await selfHealMigration('driverLogs', 'driverLogRecords', 'driver logs');
      await selfHealMigration('preTripInspections', 'inspectionRecords', 'pre-trip inspections');
      if (stopped) return;
      onLog = logRef.on('value', (snap) => {
        const val = applyPendingWrites('driverLogs', Object.values(snap.val() || {}));
        setDriverLogs(val);
        cacheSet('driverLogs', val);
        setDriverLogsLive(true);
      });
      onInsp = inspRef.on('value', (snap) => {
        const val = Object.values(snap.val() || {});
        setPreTripInspections(val);
        cacheSet('preTripInspections', val);
      });
    })();
    return () => {
      stopped = true;
      if (onLog) logRef.off('value', onLog);
      if (onInsp) inspRef.off('value', onInsp);
    };
  }, [accessKnown, canSeeLogs, seesEveryone, isDriver, historyAll, logFrom, inspFrom]);

  // What changed in this update, once per person (not in Diagnostics "View as").
  useEffect(() => {
    if (!accessKnown || window.__viewAs) return undefined;
    showWhatsNew(currentMechanic, seesEveryone);
    return () => { const el = document.getElementById('whats-new'); if (el) el.remove(); };
  }, [currentMechanic, accessKnown, seesEveryone]);

  // Banked hours totals for everyone need every shift ever.
  useEffect(() => { if (screen === 'bankedHours' && seesEveryone) setHistoryAll(true); }, [screen, seesEveryone]);
  useEffect(() => { setHistoryAll(false); setWideShifts(false); setWideInspections(false); setOlderWeeks(0); setShowDone(false); }, [currentMechanic]);

  // One work order straight from the database, for people who don't load the board
  // (an operator closing their own downtime). Falls back to the phone's copy.
  const getOrder = async (id, mustBeFresh) => {
    try {
      const snap = await withTimeout(firebase.database().ref('workOrders/' + id).once('value'), 3000);
      return snap.val() || null;
    } catch (e) {
      return (mustBeFresh && !canBoard) ? null : (orders.find((o) => o.id === id) || null);
    }
  };

  const finishedOrderExists = async (id) => {
    try { return (await withTimeout(firebase.database().ref('workOrders/' + id).once('value'), 5000)).exists(); }
    catch (e) { return true; } // can't tell (no signal): don't create, try again later
  };

  // The oil-overdue banner is for mechanics only: whoever is signed in and working as a mechanic
  // today (their assigned unit isn't a production machine, or they picked Mechanic as today's job).
  const oilBannerUnits = (currentMechanic && (todaysJobChoice ? jobTypeForValue(todaysJobChoice) : jobTypeFor(currentMechanic)) === 'mechanic') ? oilOverdueUnits : [];
  // The full list of options someone with alternates can choose from today
  // — their primary first, then each configured alternate — each resolved
  // to a real label and job type, ready to drive a dropdown directly.
  const altOptionsFor = (name) => {
    const primaryUnit = assignedUnitFor(name);
    const primaryValue = primaryUnit || '__mechanic__';
    const primaryLabel = primaryUnit === '__cook__' ? '🍳 Cook' : primaryUnit === '__day__' ? '👷 Day rate' : primaryUnit ? `🚜 ${primaryUnit}` : '🔧 Mechanic';
    const alternates = altListFor(name);
    const altOpts = alternates
      .filter((v) => v !== primaryValue) // don't double-list their primary if it was also checked as an alternate
      .map((v) => ({ value: v, label: v === '__mechanic__' ? '🔧 Mechanic' : `🚜 ${v}`, jobType: jobTypeForValue(v) }));
    return [{ value: primaryValue, label: primaryLabel, jobType: jobTypeForValue(primaryValue) }, ...altOpts];
  };

  // Where someone lands immediately after signing in. Production employees
  // go straight to their Shift screen; admins land on the Admin screen
  // itself, since that's effectively their home base now; everyone else
  // (mechanics) lands on the work order dashboard, their daily tool.
  const landingScreenFor = (name) => {
    if (admins.includes(name)) return 'admin';
    // Someone who picked "Working as today: Mechanic" gets the board as home.
    if (todaysJobChoice && name === currentMechanic) return usesShiftScreen(jobTypeForValue(todaysJobChoice)) ? 'shift' : 'dashboard';
    return usesShiftScreen(jobTypeFor(name)) ? 'shift' : 'dashboard';
  };
  // Same fresh-page-load risk as checkAndPromptEmail above, but higher
  // stakes: right after a fresh login (new device, or cache cleared),
  // unitAssignments/unitTypes may still be empty because their Firebase
  // listeners haven't delivered a first snapshot yet. jobTypeFor() falls
  // back to 'mechanic' whenever it can't see a real unit assignment — a
  // safe default in general, but it means a production employee logging in
  // during that narrow window gets routed to the mechanic dashboard instead
  // of their Shift screen, and if they clock in there, the wrong-typed
  // timesheet entry that creates is permanent (job type is only decided at
  // the moment of clocking in, never re-checked afterward). A direct,
  // current read right before routing avoids that.
  const freshLandingScreenFor = async (name) => {
    if (admins.includes(name)) return 'admin';
    try {
      // Firebase .once() never fails on a weak/stalled connection — it just
      // waits forever, which made tapping a name appear to do nothing. Give
      // it 4 seconds, then fall through to the offline answer below.
      const withTimeout = (promise) => Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 4000))]);
      const [uaSnap, utSnap] = await withTimeout(Promise.all([
        firebase.database().ref('unitAssignments').once('value'),
        firebase.database().ref('unitTypes').once('value'),
      ]));
      const ua = uaSnap.val() || {};
      const ut = utSnap.val() || {};
      setUnitAssignments(ua);
      setUnitTypes(ut);
      cacheSet('unitAssignments', ua);
      cacheSet('unitTypes', ut);
      const unit = ua[slugForMechanic(name)] || '';
      const landing = usesShiftScreen(jobTypeForUnit(unit, ut)) ? 'shift' : 'dashboard';
      // Remember the last real answer on this phone, so a weak-signal login
      // later can't drop a machine operator onto the work order board.
      try { localStorage.setItem('landingKind_' + name, landing); } catch (e2) { /* ignore */ }
      return landing;
    } catch (e) {
      // Offline / timed out — use the last real answer saved on this phone
      // (operators never default to the board), else whatever is loaded.
      let remembered = null;
      try { remembered = localStorage.getItem('landingKind_' + name); } catch (e2) { /* ignore */ }
      if (remembered === 'shift') return 'shift';
      return usesShiftScreen(jobTypeFor(name)) ? 'shift' : 'dashboard';
    }
  };

  // Same race as freshLandingScreenFor above, different symptom: opening
  // the pre-trip form reads assignedUnitFor() from React state, which can
  // still be showing stale/cached unitAssignments if this is called soon
  // after login/reload, before the live Firebase listener has delivered
  // the real values. That mistags the whole inspection under the wrong
  // (or an empty) unit name, so it silently never shows up under the
  // truck it was actually done on. Re-fetching fresh right before opening
  // the form — same pattern as login — closes that window.
  const openPreTripForm = async (trailerOnly) => {
    try {
      const [uaSnap, utSnap] = await withTimeout(Promise.all([
        firebase.database().ref('unitAssignments').once('value'),
        firebase.database().ref('unitTypes').once('value'),
      ]), 2500);
      const ua = uaSnap.val() || {};
      const ut = utSnap.val() || {};
      setUnitAssignments(ua);
      setUnitTypes(ut);
      cacheSet('unitAssignments', ua);
      cacheSet('unitTypes', ut);
    } catch (e) {
      // Offline or weak signal (gave up after 2.5 s) — nothing fresher available than what's already
      // loaded; fall back to whatever's currently in state/cache.
    }
    setPreTripTrailerOnly(trailerOnly === true); // a click event passed in by mistake counts as false
    setShowPreTripForm(true);
  };

  // Groups the crew by job/machine type for any dropdown that needs to show
  // everyone together but organized — Mechanics first, then one group per
  // machine type, only including types that actually have someone on them.
  const groupedEmployees = () => {
    const sorted = mechanics.slice().sort((a, b) => a.localeCompare(b));
    const groups = [{ label: 'Mechanics', names: sorted.filter((m) => jobTypeFor(m) === 'mechanic') }];
    Object.entries(MACHINE_TYPE_LABELS).forEach(([type, label]) => {
      const names = sorted.filter((m) => jobTypeFor(m) === 'production' && machineType(assignedUnitFor(m), unitTypes) === type);
      if (names.length > 0) groups.push({ label, names });
    });
    const cooks = sorted.filter((m) => jobTypeFor(m) === 'cook');
    if (cooks.length > 0) groups.push({ label: 'Cooks', names: cooks });
    return groups;
  };
  // Every assignable unit, grouped the same way — Service Trucks (and other
  // support equipment) first, then one group per machine type. Used anywhere
  // someone picks a unit (invite form, Employees reassignment) so the choice
  // itself is what determines mechanic vs. production, instead of a separate
  // toggle.
  const groupedUnitOptions = () => {
    const groups = [];
    Object.entries(SUPPORT_TYPE_LABELS).forEach(([type, label]) => {
      const typeUnits = units.filter((u) => u && unitTypes[slugForUnit(u)] === type);
      if (typeUnits.length > 0) groups.push({ label, units: typeUnits });
    });
    Object.entries(MACHINE_TYPE_LABELS).forEach(([type, label]) => {
      const typeUnits = units.filter((u) => u && unitTypes[slugForUnit(u)] === type);
      if (typeUnits.length > 0) groups.push({ label, units: typeUnits });
    });
    return groups;
  };

  // ---- Production shift lifecycle (ported from the standalone Timesheets app) ----
  const persistProductionShifts = async (next) => {
    const check = await safeToOverwrite('productionShifts', next);
    if (!check.ok) {
      alert(`Save blocked to protect existing data — this device only has ${check.nextCount} entries loaded, but the server has ${check.serverCount}. Close and fully reopen the app to sync everything, then try again.`);
      return;
    }
    setProductionShifts(next);
    try {
      await firebase.database().ref('productionShifts').set(stripUndefined(next));
    } catch (e) {
      try {
        await new Promise((r) => setTimeout(r, 1500));
        await firebase.database().ref('productionShifts').set(stripUndefined(next));
      } catch (e2) {
        alert("Couldn't save — check your signal and try again. This action was NOT recorded.");
      }
    }
  };
  const saveOneProductionShift = async (shift) => {
    if (shift && (shift.end || shift.start)) flagItemChanged('prod', shift.id, localDateFromIso(shift.start || shift.end), 'Changed');
    setProductionShifts((prev) => {
      const next = prev.some((s) => s.id === shift.id) ? prev.map((s) => (s.id === shift.id ? shift : s)) : [...prev, shift];
      cacheSet('productionShifts', next);
      return next;
    });
    await queueWrite('productionShifts', { kind: 'save', entry: shift });
  };
  const patchOneProductionShift = async (shiftId, patch) => {
    { const prevS = productionShifts.find((x) => x.id === shiftId); if (prevS && (prevS.end || prevS.start)) flagItemChanged('prod', shiftId, localDateFromIso(prevS.start || prevS.end), 'Changed'); }
    setProductionShifts((prev) => {
      const next = prev.map((s) => (s.id === shiftId ? { ...s, ...patch } : s));
      cacheSet('productionShifts', next);
      return next;
    });
    await queueWrite('productionShifts', { kind: 'patch', entryId: shiftId, patch });
  };
  const deleteOneProductionShift = async (shiftId) => {
    { const prevS = productionShifts.find((x) => x.id === shiftId); if (prevS && (prevS.end || prevS.start)) flagItemChanged('prod', shiftId, localDateFromIso(prevS.start || prevS.end), 'Changed'); }
    setProductionShifts((prev) => {
      const next = prev.filter((s) => s.id !== shiftId);
      cacheSet('productionShifts', next);
      return next;
    });
    await queueWrite('productionShifts', { kind: 'delete', entryId: shiftId });
  };
  const persistDriverLogs = async (next) => {
    const check = await safeToOverwrite('driverLogs', next);
    if (!check.ok) {
      alert(`Save blocked to protect existing data — this device only has ${check.nextCount} entries loaded, but the server has ${check.serverCount}. Close and fully reopen the app to sync everything, then try again.`);
      return;
    }
    setDriverLogs(next);
    try {
      await firebase.database().ref('driverLogs').set(stripUndefined(next));
    } catch (e) {
      try {
        await new Promise((r) => setTimeout(r, 1500));
        await firebase.database().ref('driverLogs').set(stripUndefined(next));
      } catch (e2) {
        alert("Couldn't save — check your signal and try again. This action was NOT recorded.");
      }
    }
  };
  const saveOneDriverLog = async (log) => {
    const next = driverLogs.some((l) => l.id === log.id) ? driverLogs.map((l) => (l.id === log.id ? log : l)) : [...driverLogs, log];
    setDriverLogs(next);
    cacheSet('driverLogs', next);
    await queueWrite('driverLogs', { kind: 'save', entry: log });
  };
  const patchOneDriverLog = async (logId, patch) => {
    const next = driverLogs.map((l) => (l.id === logId ? { ...l, ...patch } : l));
    setDriverLogs(next);
    cacheSet('driverLogs', next);
    await queueWrite('driverLogs', { kind: 'patch', entryId: logId, patch });
  };
  const deleteOneDriverLog = async (logId) => {
    const next = driverLogs.filter((l) => l.id !== logId);
    setDriverLogs(next);
    cacheSet('driverLogs', next);
    await queueWrite('driverLogs', { kind: 'delete', entryId: logId });
  };
  const bulkSaveDriverLogs = async (logsArray) => {
    const next = [...driverLogs, ...logsArray];
    setDriverLogs(next);
    cacheSet('driverLogs', next);
    await queueWrite('driverLogs', { kind: 'bulkSave', entries: logsArray });
  };

  const persistPreTripInspections = async (next) => {
    const check = await safeToOverwrite('preTripInspections', next);
    if (!check.ok) {
      alert(`Save blocked to protect existing data — this device only has ${check.nextCount} entries loaded, but the server has ${check.serverCount}. Close and fully reopen the app to sync everything, then try again.`);
      return;
    }
    setPreTripInspections(next);
    try {
      await firebase.database().ref('preTripInspections').set(stripUndefined(next));
    } catch (e) {
      try {
        await new Promise((r) => setTimeout(r, 1500));
        await firebase.database().ref('preTripInspections').set(stripUndefined(next));
      } catch (e2) {
        alert("Couldn't save — check your signal and try again. This action was NOT recorded.");
      }
    }
  };
  const saveOneInspection = async (inspection) => {
    const next = [...preTripInspections, inspection];
    setPreTripInspections(next);
    cacheSet('preTripInspections', next);
    await queueWrite('preTripInspections', { kind: 'save', entry: inspection });
  };
  const deleteOneInspection = async (inspectionId) => {
    const next = preTripInspections.filter((insp) => insp.id !== inspectionId);
    setPreTripInspections(next);
    cacheSet('preTripInspections', next);
    await queueWrite('preTripInspections', { kind: 'delete', entryId: inspectionId });
  };

  const deletePreTripInspection = async (inspectionId) => {
    await deleteOneInspection(inspectionId);
    setExpandedPreTripId(null);
  };

  const persistMaps = async (next) => {
    const check = await safeToOverwrite('maps', next);
    if (!check.ok) {
      alert(`Save blocked to protect existing data — this device only has ${check.nextCount} entries loaded, but the server has ${check.serverCount}. Close and fully reopen the app to sync everything, then try again.`);
      return;
    }
    setMaps(next);
    try {
      await firebase.database().ref('maps').set(stripUndefined(next));
    } catch (e) {
      try {
        await new Promise((r) => setTimeout(r, 1500));
        await firebase.database().ref('maps').set(stripUndefined(next));
      } catch (e2) {
        alert("Couldn't save — check your signal and try again. This action was NOT recorded.");
      }
    }
  };
  const saveOneMap = async (map) => {
    const next = maps.some((m) => m.id === map.id) ? maps.map((m) => (m.id === map.id ? map : m)) : [...maps, map];
    setMaps(next);
    cacheSet('maps', next);
    await queueWrite('maps', { kind: 'save', entry: map });
  };
  const patchOneMap = async (mapId, patch) => {
    // A local-only map (loaded from Files, this device only) has no
    // Firebase record to patch — e.g. calibrating it just updates its
    // entry in localMaps/localStorage instead.
    if (localMaps.some((m) => m.id === mapId)) {
      const next = localMaps.map((m) => (m.id === mapId ? { ...m, ...patch } : m));
      setLocalMaps(next);
      cacheSet('localMaps', next);
      return;
    }
    const next = maps.map((m) => (m.id === mapId ? { ...m, ...patch } : m));
    setMaps(next);
    cacheSet('maps', next);
    await queueWrite('maps', { kind: 'patch', entryId: mapId, patch });
  };
  const deleteOneMap = async (mapId) => {
    const next = maps.filter((m) => m.id !== mapId);
    setMaps(next);
    cacheSet('maps', next);
    await queueWrite('maps', { kind: 'delete', entryId: mapId });
  };
  const bulkPatchMaps = async (patchesById) => {
    const next = maps.map((m) => (patchesById[m.id] ? { ...m, ...patchesById[m.id] } : m));
    setMaps(next);
    cacheSet('maps', next);
    await queueWrite('maps', { kind: 'bulkPatch', patchesById });
  };
  const addMap = async (name, isPublic = true) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const entry = { id: uid(), name: trimmed, isPublic: !!isPublic, isDefault: false, addedBy: currentMechanic };
    await saveOneMap(entry);
  };
  const setMapPublic = async (mapId, isPublic) => {
    await patchOneMap(mapId, { isPublic });
  };
  const setMapAsDefault = async (mapId) => {
    const patches = {};
    maps.forEach((m) => { patches[m.id] = { isDefault: m.id === mapId }; });
    await bulkPatchMaps(patches);
  };
  const addSafetyDoc = async (category, title, file) => {
    if (!file || !title.trim()) return;
    setUploadingSafetyDoc(true);
    try {
      const storageRef = firebase.storage().ref(`safetyDocs/${Date.now()}-${file.name}`);
      await storageRef.put(file);
      const url = await storageRef.getDownloadURL();
      const doc = {
        id: uid(),
        category,
        title: title.trim(),
        fileName: file.name,
        url,
        addedBy: currentMechanic,
        addedAt: Date.now(),
      };
      const next = [...safetyDocs, doc];
      setSafetyDocs(next);
      cacheSet('safetyDocs', next);
      await queueWrite('safetyDocs', { kind: 'save', entry: doc });
      setShowAddSafetyDoc(null);
    } catch (e) {
      alert("Couldn't upload that document — " + (e.message || 'check your signal and try again.'));
    }
    setUploadingSafetyDoc(false);
  };
  const deleteSafetyDoc = async (docId) => {
    const next = safetyDocs.filter((d) => d.id !== docId);
    setSafetyDocs(next);
    cacheSet('safetyDocs', next);
    await queueWrite('safetyDocs', { kind: 'delete', entryId: docId });
  };
  // Annual permits carry an expiry date so a renewal warning can show
  // before one lapses; trip permits don't need one (pass null) since
  // they're inherently short-lived and just get replaced per trip.
  const addDriverDocument = async (driver, category, title, file, expiryDate) => {
    if (!file || !title.trim()) return;
    setUploadingDriverDoc(true);
    try {
      const storageRef = firebase.storage().ref(`mapImages/driver-doc-${slugForMechanic(driver)}-${Date.now()}-${file.name}`);
      await storageRef.put(file);
      const url = await storageRef.getDownloadURL();
      const doc = {
        id: uid(),
        driver,
        category, // 'annual' | 'trip'
        title: title.trim(),
        fileName: file.name,
        url,
        expiryDate: expiryDate || null,
        addedBy: currentMechanic,
        addedAt: Date.now(),
      };
      await saveDriverDocumentRecord(doc);
      // Cache the file locally right away, on the device that uploaded
      // it — so it's available offline immediately rather than only
      // after someone happens to view it once while online.
      idbSetDriverDocBlob(doc.id, file);
    } catch (e) {
      alert("Couldn't upload that document — " + (e.message || 'check your signal and try again.'));
    }
    setUploadingDriverDoc(false);
  };
  const renameDriverDocument = async (docId, newTitle) => {
    await firebase.database().ref('driverDocumentRecords/' + docId + '/title').set(newTitle);
  };
  const deleteDriverDocument = async (docId) => {
    await deleteDriverDocumentRecord(docId);
    idbDeleteDriverDocBlob(docId);
  };
  // Under 30 days left counts as "due soon" — matches the same threshold
  // already used for the fuel tank ledger, for consistency across the app.
  const permitRenewalStatus = (expiryDate) => {
    if (!expiryDate) return null;
    const daysLeft = Math.ceil((new Date(expiryDate + 'T00:00:00') - new Date(todayStr() + 'T00:00:00')) / (1000 * 60 * 60 * 24));
    if (daysLeft < 0) return { label: 'Expired', color: '#E07A5F' };
    if (daysLeft <= 30) return { label: `Renews in ${daysLeft}d`, color: COLORS.progress };
    return null;
  };
  const submitSafetyInspection = async (record) => {
    const full = {
      id: uid(),
      createdBy: currentMechanic,
      createdAt: Date.now(),
      reviewedBy: null,
      reviewedAt: null,
      ...record,
    };
    const next = [...safetyInspections, full];
    setSafetyInspections(next);
    cacheSet('safetyInspections', next);
    await queueWrite('safetyInspections', { kind: 'save', entry: full });
    return full;
  };
  const reviewSafetyInspection = async (recordId, extra) => {
    const record = safetyInspections.find((r) => r.id === recordId);
    if (!record) return;
    const updated = { ...record, reviewedAt: Date.now(), ...extra };
    const next = safetyInspections.map((r) => (r.id === recordId ? updated : r));
    setSafetyInspections(next);
    cacheSet('safetyInspections', next);
    await queueWrite('safetyInspections', { kind: 'save', entry: updated });
  };
  // Lets an admin correct a single item's OK/N/A/Req.Att. status after an
  // inspection has already been submitted — e.g. a mechanic actually fixed
  // something flagged, or an item was mis-tapped during the walk-around.
  const updateSafetyInspectionItem = async (recordId, itemKey, value) => {
    const record = safetyInspections.find((r) => r.id === recordId);
    if (!record) return;
    const updated = { ...record, items: { ...(record.items || {}), [itemKey]: value } };
    const next = safetyInspections.map((r) => (r.id === recordId ? updated : r));
    setSafetyInspections(next);
    cacheSet('safetyInspections', next);
    await queueWrite('safetyInspections', { kind: 'save', entry: updated });
  };
  const deleteSafetyInspection = async (recordId) => {
    const next = safetyInspections.filter((r) => r.id !== recordId);
    setSafetyInspections(next);
    cacheSet('safetyInspections', next);
    await queueWrite('safetyInspections', { kind: 'delete', entryId: recordId });
  };
  const submitWorkerOrientation = async (record) => {
    const full = { id: uid(), createdBy: currentMechanic, createdAt: Date.now(), ...record };
    const next = [...workerOrientations, full];
    setWorkerOrientations(next);
    cacheSet('workerOrientations', next);
    await queueWrite('workerOrientations', { kind: 'save', entry: full });
    return full;
  };
  const deleteWorkerOrientation = async (recordId) => {
    const next = workerOrientations.filter((r) => r.id !== recordId);
    setWorkerOrientations(next);
    cacheSet('workerOrientations', next);
    await queueWrite('workerOrientations', { kind: 'delete', entryId: recordId });
  };
  // Records one quiz attempt — a retake adds a new record rather than
  // overwriting, so the full attempt history is kept for admins.
  // Narration playback for the video-style courses. Lifted to the top
  // level (rather than defined inside the video-render block) specifically
  // so it can be called directly, synchronously, from the exact tap that
  // starts a course — mobile Safari/Chrome only allow audio to start
  // playing when the play() call happens as an immediate, uninterrupted
  // continuation of a real user gesture. Routing it through a setTimeout
  // or a state-driven re-render (even a few ms later) breaks that chain
  // and the browser silently blocks it — for the recording AND the
  // built-in-voice fallback, since both are gesture-gated the same way.
  const chosenTrainingVoice = ttsVoices.find((v) => v.voiceURI === ttsVoiceURI) || pickBestVoice(ttsVoices);
  // Fully silences + detaches the current recording so a stale clip can never
  // fire its onended/onerror (which would start a second voice or skip ahead).
  const killTrainingAudio = () => {
    const a = trainingAudioRef.current;
    if (a) {
      a.onplay = null; a.onended = null; a.onerror = null;
      try { a.pause(); } catch (e) {}
      trainingAudioRef.current = null;
    }
  };
  const speakWithBrowserVoice = (text, onDone) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      setAudioDebugMsg('This browser has no speech synthesis available at all.');
      return;
    }
    // Never let the browser voice talk over a recording.
    killTrainingAudio();
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    if (chosenTrainingVoice) utter.voice = chosenTrainingVoice;
    utter.rate = 0.93;
    utter.pitch = 1;
    utter.onstart = () => { setVideoSpeaking(true); setVideoPaused(false); setAudioDebugMsg(''); };
    utter.onend = () => { setVideoSpeaking(false); setVideoPaused(false); if (onDone) onDone(); };
    utter.onerror = (e) => { setVideoSpeaking(false); setVideoPaused(false); setAudioDebugMsg('Browser voice also failed: ' + (e && e.error ? e.error : 'unknown error')); };
    window.speechSynthesis.speak(utter);
  };
  // Prefers a pre-recorded narration clip (natural-sounding, generated
  // ahead of time — see the "Narrator voice" section) at ./{slideId}.mp3,
  // falling back to the phone's built-in voice for any slide that doesn't
  // have a recorded clip yet, so nothing ever goes silent just because
  // audio hasn't been generated for it. Once played once online, the
  // service worker caches the file automatically for offline playback
  // after that.
  // onDone fires when the clip finishes — used to chain straight into the
  // next slide's narration (see the video render block), which browsers
  // treat as a continuation of already-permitted playback rather than a
  // fresh autoplay attempt, as long as it's called synchronously from
  // here rather than deferred.
  const speakTraining = (text, audioId, courseKey, onDone) => {
    killTrainingAudio();
    if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel();
    if (!audioId) { speakWithBrowserVoice(text, onDone); return; }
    const audio = new Audio(`./${audioId}.mp3`);
    trainingAudioRef.current = audio;
    const isCurrent = () => trainingAudioRef.current === audio;
    audio.onplay = () => { if (!isCurrent()) return; setVideoSpeaking(true); setVideoPaused(false); setAudioDebugMsg(''); };
    audio.onended = () => { if (!isCurrent()) return; setVideoSpeaking(false); setVideoPaused(false); if (onDone) onDone(); };
    audio.onerror = () => { if (!isCurrent()) return; setAudioDebugMsg(`Recording didn't load (./${audioId}.mp3) — falling back to browser voice.`); speakWithBrowserVoice(text, onDone); };
    audio.play().catch((err) => {
      // A newer clip replaced this one (or it was stopped) — do nothing, or two voices overlap.
      if (!isCurrent()) return;
      setAudioDebugMsg('Recording blocked from playing: ' + (err && err.name ? err.name + ' — ' + err.message : String(err)));
      speakWithBrowserVoice(text, onDone);
    });
  };
  // True pause — keeps the current clip's position instead of throwing it
  // away, so Resume picks up where it left off rather than restarting
  // from the top (that was the old "Pause" bug: it discarded the Audio
  // element entirely, so hitting play again always replayed from 0:00).
  const pauseTrainingSpeech = () => {
    if (trainingAudioRef.current && !trainingAudioRef.current.ended) trainingAudioRef.current.pause();
    if (typeof window !== 'undefined' && window.speechSynthesis && window.speechSynthesis.speaking) window.speechSynthesis.pause();
    setVideoSpeaking(false);
    setVideoPaused(true);
  };
  const resumeTrainingSpeech = () => {
    if (trainingAudioRef.current && !trainingAudioRef.current.ended) {
      trainingAudioRef.current.play().catch(() => {});
      setVideoSpeaking(true);
      setVideoPaused(false);
      return;
    }
    if (typeof window !== 'undefined' && window.speechSynthesis && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setVideoSpeaking(true);
      setVideoPaused(false);
    }
  };
  // Hard stop — for actually moving on (slide change, exit), not for a
  // deliberate pause. Throws away position on purpose.
  const stopTrainingSpeech = () => {
    if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel();
    killTrainingAudio();
    setVideoSpeaking(false);
    setVideoPaused(false);
  };
  // Regenerates the shuffled quiz state for a fresh attempt — call this
  // any time a course's quiz or video is (re)started (course selection,
  // "Take the Quiz", Retake). Doesn't touch TRAINING_COURSES or the
  // question pools themselves; everything downstream (video checkpoints,
  // the flat quiz screen, scoring) reads from sessionQuiz/
  // sessionCheckpointQuestions/sessionQuizOrder instead once a session is
  // running.
  const shuffleQuestionOptions = (q) => {
    const order = shuffleArray(q.options.map((_, i) => i));
    return { ...q, options: order.map((i) => q.options[i]), correct: order.indexOf(q.correct) };
  };
  const startQuizSession = (courseKey) => {
    const pools = WHMIS_QUESTION_POOLS_BY_COURSE[courseKey];
    if (pools) {
      // Video-mode course: for each module, randomly draw as many
      // DISTINCT questions from that module's pool as that module's
      // checkpoint needs (see COURSE_VIDEO_CHECKPOINTS), then shuffle
      // each one's answer order too.
      const counts = COURSE_VIDEO_CHECKPOINTS[courseKey] || {};
      const drawn = {};
      Object.keys(counts).forEach((mi) => {
        const need = counts[mi].length;
        const pool = pools[mi] || [];
        drawn[mi] = shuffleArray(pool).slice(0, need).map(shuffleQuestionOptions);
      });
      setSessionCheckpointQuestions(drawn);
      setSessionQuiz(null);
      setSessionQuizOrder(null);
      return;
    }
    // Flat quiz course (TDG): draw a random subset the size of passScore's
    // usual quiz length from a larger pool where one exists, otherwise
    // just shuffle the whole thing — either way, order and options are
    // freshly randomized every attempt.
    const fullQuiz = TRAINING_COURSES[courseKey].quiz;
    const targetCount = Math.min(fullQuiz.length, TRAINING_COURSES[courseKey].quizDrawCount || fullQuiz.length);
    const drawnQuiz = shuffleArray(fullQuiz).slice(0, targetCount).map(shuffleQuestionOptions);
    setSessionQuiz(drawnQuiz);
    setSessionQuizOrder(shuffleArray(drawnQuiz.map((_, i) => i)));
    setSessionCheckpointQuestions(null);
  };
  // Pure function of a course's data — same flattening used by the video
  // render block, kept here too so playTrainingSlide below doesn't need
  // that block to exist yet (it's called from the course-selection tap,
  // before courseStage has even switched to 'video'). Deliberately reads
  // the checkpoint STRUCTURE straight from the fixed COURSE_VIDEO_CHECKPOINTS
  // constant rather than anything session-shuffled — this function gets
  // called from inside a recursive audio-chain closure that can run several
  // renders removed from a state update, so it needs a value that's
  // guaranteed identical no matter which render's closure is reading it.
  // (Only the multiple-choice options get shuffled per attempt — see
  // sessionQuiz — which is safe to read fresh each render since it never
  // changes slide count or order, only which text sits in which position.)
  const buildCourseSlides = (courseKey) => {
    const course = TRAINING_COURSES[courseKey];
    const checkpoints = COURSE_VIDEO_CHECKPOINTS[courseKey] || {};
    // Orientation courses repeat the EXACT same wording, word for word, in
    // every module except index 2 — the role-specific "Hazards for
    // [Role]" module buildOrientationModules always splices in at that
    // fixed position. Sharing one narration clip across all 14 roles for
    // those identical modules (audioId "orientationBase-...") means
    // recording ~68 clips once instead of the same lines ~14 separate
    // times; only the Hazards module (mi === 2) still gets a per-role
    // audioId. WHMIS/TDG and anything else keep the original
    // courseKey-based audioId untouched.
    const isOrientation = !!ORIENTATION_AUTO_COURSES[courseKey];
    const slides = [];
    course.modules.forEach((m, mi) => {
      const audioBase = isOrientation && mi !== 2 ? `orientationBase-${mi}` : `${courseKey}-${mi}`;
      slides.push({ type: 'title', moduleIndex: mi, title: m.title, audioId: `${audioBase}-title` });
      m.content.forEach((text, pi) => slides.push({ type: 'text', moduleIndex: mi, title: m.title, text, pictograms: (SLIDE_PICTOGRAMS_BY_COURSE[courseKey] || {})[`${mi}-${pi}`], audioId: `${audioBase}-${pi}` }));
      (checkpoints[mi] || []).forEach((qi) => slides.push({ type: 'quiz', qi, moduleIndex: mi, audioId: `${courseKey}-quiz-${qi}` }));
    });
    return slides;
  };
  // Plays slide `idx` of `courseKey`'s video, and — once its narration
  // ends — automatically advances and plays the next slide too,
  // continuing the chain until it hits a quiz slide (stops, waits for an
  // answer) or the end of the course. Always takes an explicit index
  // rather than reading videoSlideIndex from a closure, so each link in
  // the chain recomputes fresh instead of a stale one replaying itself.
  // Called directly from the tap that starts it (course selection, or a
  // manual Next) so the first audio.play() is a genuine user gesture;
  // every link after that fires from inside the previous clip's 'ended'
  // event, which browsers treat as a continuation of already-permitted
  // playback rather than a fresh autoplay attempt.
  const playTrainingSlide = (courseKey, idx) => {
    const slides = buildCourseSlides(courseKey);
    const s = slides[idx];
    if (!s || s.type === 'quiz') return;
    const isLast = idx === slides.length - 1;
    speakTraining(s.type === 'title' ? s.title : s.text, s.audioId, courseKey, () => {
      if (isLast) return;
      setVideoSlideIndex(idx + 1);
      playTrainingSlide(courseKey, idx + 1);
    });
  };
  const submitTrainingQuiz = async (courseKey, scorePercent, passed, answers) => {
    const full = {
      id: uid(),
      courseKey,
      mechanic: currentMechanic,
      scorePercent,
      passed,
      answers,
      completedAt: Date.now(),
    };
    const next = [...trainingRecords, full];
    setTrainingRecords(next);
    cacheSet('trainingRecords', next);
    await queueWrite('trainingRecords', { kind: 'save', entry: full });
    return full;
  };
  // Employee signs right after passing — this alone does NOT issue the
  // certificate (TDG Regs require BOTH signatures — Section 6.3(3)); it
  // just marks the certificate as awaiting employer countersignature.
  const signTrainingCertAsEmployee = async (recordId, dataUrl) => {
    const record = trainingRecords.find((r) => r.id === recordId);
    if (!record) return;
    const updated = { ...record, employeeSignature: { dataUrl, signedAt: Date.now() } };
    const next = trainingRecords.map((r) => (r.id === recordId ? updated : r));
    setTrainingRecords(next);
    cacheSet('trainingRecords', next);
    await queueWrite('trainingRecords', { kind: 'save', entry: updated });
  };
  // Employer countersignature is what actually issues the certificate —
  // this is the point the issue date and 3-year expiry get stamped, per
  // TDG Regulations Section 6.3 (employer must have "reasonable grounds to
  // believe" the employee is adequately trained before issuing).
  const signTrainingCertAsEmployer = async (recordId, employerName, dataUrl) => {
    const record = trainingRecords.find((r) => r.id === recordId);
    if (!record) return;
    const issuedAt = Date.now();
    const expires = new Date(issuedAt);
    expires.setFullYear(expires.getFullYear() + CERTIFICATE_VALID_YEARS);
    const updated = {
      ...record,
      employerSignature: { name: employerName, dataUrl, signedAt: issuedAt },
      certIssuedAt: issuedAt,
      certExpiresOn: expires.toISOString().slice(0, 10),
    };
    const next = trainingRecords.map((r) => (r.id === recordId ? updated : r));
    setTrainingRecords(next);
    cacheSet('trainingRecords', next);
    await queueWrite('trainingRecords', { kind: 'save', entry: updated });
  };
  // Press and hold a name in the training matrix, then drag it onto another group.
  useEffect(() => {
    const h = (e) => { if (matrixDragRef.current && matrixDragRef.current.active && e.cancelable) e.preventDefault(); };
    document.addEventListener('touchmove', h, { passive: false });
    return () => document.removeEventListener('touchmove', h);
  }, []);
  const matrixPress = (e, person) => {
    if (!(isAdmin || isSafety)) return;
    if (e.button !== undefined && e.button > 0) return;
    if (matrixDragRef.current) return;
    const d = { id: person.id, name: person.name, startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY, active: false, overCat: null, timer: null, scroller: null };
    matrixDragRef.current = d;
    const catAt = (x, y) => {
      const el = document.elementFromPoint(x, y);
      const box = el && el.closest ? el.closest('[data-matrix-cat]') : null;
      return box ? box.getAttribute('data-matrix-cat') : null;
    };
    const cleanup = () => {
      clearTimeout(d.timer);
      clearInterval(d.scroller);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      matrixDragRef.current = null;
    };
    const onMove = (ev) => {
      d.x = ev.clientX; d.y = ev.clientY;
      if (!d.active) {
        if (Math.abs(d.x - d.startX) > 10 || Math.abs(d.y - d.startY) > 10) cleanup(); // they're scrolling, not dragging
        return;
      }
      d.overCat = catAt(d.x, d.y);
      setMatrixDrag({ id: d.id, name: d.name, x: d.x, y: d.y, overCat: d.overCat });
    };
    const onUp = async () => {
      const wasActive = d.active;
      const cat = d.overCat;
      cleanup();
      setMatrixDrag(null);
      if (wasActive) {
        matrixSuppressClickRef.current = true;
        setTimeout(() => { matrixSuppressClickRef.current = false; }, 400);
        const person = trainingMatrix.find((x) => x.id === d.id);
        if (cat && person && (person.category || matrixHeaders[0]) !== cat) {
          await saveTrainingPerson({ ...person, category: cat });
        }
      }
    };
    const onCancel = () => { cleanup(); setMatrixDrag(null); };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    d.timer = setTimeout(() => {
      d.active = true;
      try { if (navigator.vibrate) navigator.vibrate(30); } catch (err) { /* ignore */ }
      setMatrixDrag({ id: d.id, name: d.name, x: d.x, y: d.y, overCat: catAt(d.x, d.y) });
      // Keep the page scrolling while a name is held near the top or bottom edge.
      d.scroller = setInterval(() => {
        if (d.y < 110) window.scrollBy(0, -14);
        else if (d.y > window.innerHeight - 110) window.scrollBy(0, 14);
      }, 16);
    }, 450);
  };
  const saveTrainingPerson = async (person) => {
    const { pendingCertPhotos, ...rest } = person;
    const id = rest.id || uid();
    let certPhotos = rest.certPhotos || [];
    // Same pattern as incident report photos — upload happens here, once
    // there's a real id to file them under, not inside the form itself.
    if (pendingCertPhotos && pendingCertPhotos.length > 0) {
      const uploaded = await Promise.all(pendingCertPhotos.map(async (p) => {
        const storageRef = firebase.storage().ref(`trainingCertPhotos/${id}/${Date.now()}-${p.blob.name || 'cert.jpg'}`);
        await storageRef.put(p.blob);
        const url = await storageRef.getDownloadURL();
        return { id: uid(), url, fileName: p.blob.name || 'cert.jpg', addedBy: currentMechanic, addedAt: Date.now(), ...(p.course ? { course: p.course } : {}) };
      }));
      certPhotos = [...certPhotos, ...uploaded];
    }
    const full = rest.id
      ? { ...rest, id, certPhotos }
      : { ...rest, id, certPhotos, createdBy: currentMechanic, createdAt: Date.now() };
    const next = trainingMatrix.some((p) => p.id === full.id)
      ? trainingMatrix.map((p) => (p.id === full.id ? full : p))
      : [...trainingMatrix, full];
    setTrainingMatrix(next);
    cacheSet('trainingMatrix', next);
    await queueWrite('trainingMatrix', { kind: 'save', entry: full });
  };
  const deleteTrainingPerson = async (personId) => {
    const next = trainingMatrix.filter((p) => p.id !== personId);
    setTrainingMatrix(next);
    cacheSet('trainingMatrix', next);
    await queueWrite('trainingMatrix', { kind: 'delete', entryId: personId });
  };

  // When an admin/safety coordinator has the app open, copy any newly finished
  // course (quiz passed, video watched, external course marked done) onto the
  // matching person's matrix record. `courseSynced` remembers which completion
  // was already copied, so a date someone later edits by hand isn't overwritten
  // until the course is actually finished again.
  useEffect(() => {
    if (!(isAdmin || isSafety) || trainingMatrix.length === 0) return;
    const courseKeys = [...Object.keys(TRAINING_COURSES), ...Object.keys(EXTERNAL_TRAINING_COURSES)];
    const completionMs = (courseKey, mechanic) => {
      const course = TRAINING_COURSES[courseKey];
      const slug = slugForMechanic(mechanic);
      if (!course || course.noQuiz) return (videoWatched[slug] && videoWatched[slug][courseKey]) || 0;
      return trainingRecords
        .filter((r) => r.courseKey === courseKey && r.mechanic === mechanic && r.passed)
        .reduce((m, r) => Math.max(m, r.completedAt || 0), 0);
    };
    trainingMatrix.forEach((person) => {
      const emp = mechanics.find((m) => sameTrainingPerson(m, person.name));
      if (!emp) return;
      const courseDates = { ...(person.courseDates || {}) };
      const courseSynced = { ...(person.courseSynced || {}) };
      const courseExpiry = { ...(person.courseExpiry || {}) };
      const patch = {};
      let changed = false;
      courseKeys.forEach((ck) => {
        const ms = completionMs(ck, emp);
        if (!ms || ms <= (courseSynced[ck] || 0)) return;
        const d = new Date(ms);
        const dateStr = localDateStr(d);
        courseDates[ck] = dateStr;
        courseSynced[ck] = ms;
        // Quiz courses get a certificate that's good for 3 years; watch-only
        // orientation videos and outside courses don't expire on their own.
        if (TRAINING_COURSES[ck] && !TRAINING_COURSES[ck].noQuiz) {
          const ex = new Date(d);
          ex.setFullYear(ex.getFullYear() + CERTIFICATE_VALID_YEARS);
          courseExpiry[ck] = localDateStr(ex);
        }
        const map = COURSE_MATRIX_FIELD[ck];
        if (map) {
          if (map.addYears) { const e = new Date(d); e.setFullYear(e.getFullYear() + map.addYears); patch[map.field] = localDateStr(e); }
          else patch[map.field] = dateStr;
        }
        changed = true;
      });
      if (changed) saveTrainingPerson({ ...person, ...patch, courseDates, courseSynced, courseExpiry });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trainingRecords, videoWatched, trainingMatrix, mechanics, isAdmin, isSafety]);

  const submitIncidentReport = async (record) => {
    const full = {
      id: uid(),
      status: 'open',
      signatures: record.reporterSignature ? [record.reporterSignature] : [],
      createdBy: currentMechanic,
      createdAt: Date.now(),
      ...record,
    };
    delete full.reporterSignature;
    const next = [...incidentReports, full];
    setIncidentReports(next);
    cacheSet('incidentReports', next);
    await queueWrite('incidentReports', { kind: 'save', entry: full });
    return full;
  };
  // Signatures accumulate over time — the reporter signs at filing, an
  // investigator or an involved party may not sign until days later once
  // the report's been shared with them, so this appends to whatever's
  // already there rather than replacing it.
  const addIncidentReportSignature = async (recordId, signature) => {
    const record = incidentReports.find((r) => r.id === recordId);
    if (!record) return;
    const updated = { ...record, signatures: [...(record.signatures || []), signature] };
    const next = incidentReports.map((r) => (r.id === recordId ? updated : r));
    setIncidentReports(next);
    cacheSet('incidentReports', next);
    await queueWrite('incidentReports', { kind: 'save', entry: updated });
  };
  const setIncidentReportStatus = async (recordId, status) => {
    const record = incidentReports.find((r) => r.id === recordId);
    if (!record) return;
    const updated = { ...record, status };
    const next = incidentReports.map((r) => (r.id === recordId ? updated : r));
    setIncidentReports(next);
    cacheSet('incidentReports', next);
    await queueWrite('incidentReports', { kind: 'save', entry: updated });
  };
  // Closes out (or reopens) a report while recording who followed up and
  // what was done — the lightweight path for a small incident that
  // doesn't need the full investigation form filled in, just a note on
  // what was actually done about it.
  const followUpIncidentReport = async (recordId, notes, status) => {
    const record = incidentReports.find((r) => r.id === recordId);
    if (!record) return;
    const updated = {
      ...record, status,
      ...(notes ? { followUpNotes: notes, followUpBy: currentMechanic, followUpAt: Date.now() } : {}),
    };
    const next = incidentReports.map((r) => (r.id === recordId ? updated : r));
    setIncidentReports(next);
    cacheSet('incidentReports', next);
    await queueWrite('incidentReports', { kind: 'save', entry: updated });
  };
  const deleteIncidentReport = async (recordId) => {
    const next = incidentReports.filter((r) => r.id !== recordId);
    setIncidentReports(next);
    cacheSet('incidentReports', next);
    await queueWrite('incidentReports', { kind: 'delete', entryId: recordId });
  };
  const handleIncidentReportAction = async (record, action) => {
    setIncidentReportActionBusy(record.id);
    try {
      const bytes = await buildIncidentReportPdf(record);
      const fileName = `Incident Report - ${record.dateOfOccurrence || ''} - ${record.exactLocation || ''}.pdf`;
      if (action === 'print') {
        printBytes(bytes, 'application/pdf');
      } else {
        await shareBytes(bytes, fileName, 'application/pdf', 'Incident Report');
      }
    } catch (e) {
      alert("Couldn't complete that — " + (e.message || 'try again.'));
    }
    setIncidentReportActionBusy(null);
  };
  // Generates a one-time, 7-day signing link for someone who isn't in the
  // app — a contractor, a witness, anyone without a login. The link itself
  // is the proof of who's allowed to sign; opening it hands the visitor
  // straight to PublicSignScreen with no login required. Actually recording
  // the signature happens through the Cloud Function (see submitSignature
  // there), not a direct database write, since this visitor is never
  // authenticated.
  const createIncidentSignRequest = async (reportId, signerName, signerRole) => {
    const token = (crypto.randomUUID ? crypto.randomUUID() : uid() + uid()).replace(/-/g, '');
    await firebase.database().ref('incidentSignRequests/' + token).set({
      reportId, signerName, signerRole,
      createdBy: currentMechanic,
      createdAt: Date.now(),
      expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
      used: false,
    });
    return `${window.location.origin}${window.location.pathname}?signToken=${token}`;
  };
  // Hands a specific person the quick Near Miss form, right inside the app
  // — unlike the incident-report signing links (for people with no
  // login), this is for someone who already has an account but doesn't
  // have Safety-section access. They just see a "you've been asked to
  // report a near miss" prompt the next time they open Safety.
  const sendNearMissRequest = async (mechanicName) => {
    const id = uid();
    await firebase.database().ref('nearMissRequests/' + id).set({
      id, forMechanic: mechanicName,
      requestedBy: currentMechanic,
      requestedAt: Date.now(),
      completed: false,
    });
  };
  const submitNearMissReport = async (record, requestId) => {
    const full = { formType: 'nearMiss', incidentTypes: ['Near Miss'], ...record };
    const saved = await submitIncidentReport(full);
    if (requestId) {
      await firebase.database().ref('nearMissRequests/' + requestId).update({ completed: true, completedReportId: saved.id, completedAt: Date.now() });
    }
    return saved;
  };
  // Adds a unit to the Fuel Tank Ledger's own extra list — the ledger
  // groups everything by prefix on display, so it'll land in its matching
  // group automatically rather than needing to be inserted in any
  // particular spot here.
  const addFuelTankExtraUnit = async (name) => {
    let trimmed = name.trim();
    if (!trimmed) return;
    // Snap to the existing machine's exact spelling if the capitals differ.
    const existing = [...units, ...fuelTankRealExtraUnits].find((u) => u.toLowerCase() === trimmed.toLowerCase());
    if (existing) trimmed = existing;
    if (fuelTankLedgerUnits.includes(trimmed)) return;
    // Always add it to the ledger's own list (even if it's a machine that
    // already exists in the app but isn't a truck/pickup), and clear any
    // earlier "take off the ledger" hide for it.
    const base = fuelTankExtraUnits.filter((u) => u !== '!hide:' + trimmed);
    const isAutoListed = units.includes(trimmed) && ['truck', 'pickup'].includes(unitTypes[slugForUnit(trimmed)]);
    const next = (isAutoListed || base.includes(trimmed)) ? base : [...base, trimmed];
    setFuelTankExtraUnits(next);
    cacheSet('fuelTankExtraUnits', next);
    await queueWrite('fuelTankExtraUnits', { kind: 'setWhole', value: next });
  };
  const removeFuelTankUnit = async (unit) => {
    if (!window.confirm(`Take ${unit} off the Fuel Tank Ledger? Its past ledger records stay on file.`)) return;
    let next = fuelTankExtraUnits.filter((u) => u !== unit);
    if (units.includes(unit) && !next.includes('!hide:' + unit)) next = [...next, '!hide:' + unit];
    setFuelTankExtraUnits(next);
    cacheSet('fuelTankExtraUnits', next);
    await queueWrite('fuelTankExtraUnits', { kind: 'setWhole', value: next });
  };
  const deleteInspectionUnit = async (type, unitName) => {
    const recs = safetyInspections.filter((r) => r.type === type && r.unit === unitName);
    if (!window.confirm(`Remove unit ${unitName}? This permanently deletes its ${recs.length} inspection record${recs.length === 1 ? '' : 's'}.`)) return;
    const ids = new Set(recs.map((r) => r.id));
    const next = safetyInspections.filter((r) => !ids.has(r.id));
    setSafetyInspections(next);
    cacheSet('safetyInspections', next);
    for (const r of recs) await queueWrite('safetyInspections', { kind: 'delete', entryId: r.id });
  };
  const saveSubcontractors = async (next) => {
    setFuelTankSubcontractors(next);
    cacheSet('fuelTankSubcontractors', next);
    await queueWrite('fuelTankSubcontractors', { kind: 'setWhole', value: next });
  };
  const addSubcontractor = async (name) => {
    const trimmed = name.trim();
    if (!trimmed || fuelTankSubcontractors.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) return;
    await saveSubcontractors([...fuelTankSubcontractors, { name: trimmed, units: [] }]);
  };
  const addSubcontractorUnit = async (company, unit) => {
    const trimmed = unit.trim();
    if (!trimmed) return;
    await saveSubcontractors(fuelTankSubcontractors.map((c) => (
      c.name === company && !(c.units || []).some((u) => u.toLowerCase() === trimmed.toLowerCase())
        ? { ...c, units: [...(c.units || []), trimmed] }
        : c
    )));
  };
  const removeSubcontractorUnit = async (company, unit) => {
    if (!window.confirm(`Remove ${unit} from ${company}? Past ledger records for it stay on file.`)) return;
    await saveSubcontractors(fuelTankSubcontractors.map((c) => (c.name === company ? { ...c, units: (c.units || []).filter((u) => u !== unit) } : c)));
  };
  const removeSubcontractor = async (company) => {
    if (!window.confirm(`Remove ${company} and all its units from the list? Past ledger records stay on file.`)) return;
    await saveSubcontractors(fuelTankSubcontractors.filter((c) => c.name !== company));
  };
  const toggleFuelTankReminders = async () => {
    const next = !fuelTankRemindersPaused;
    setFuelTankRemindersPaused(next);
    cacheSet('fuelTankRemindersPaused', next);
    await queueWrite('fuelTankReminderSettings', { kind: 'setWhole', value: { paused: next } });
  };
  // Opens a safety doc by fetching it in-app (rather than navigating an <a>
  // tag straight to the Firebase Storage URL) so the request passes through
  // the service worker's cache — same file whether there's signal or not,
  // once it's been warmed at least once. Building a local blob: URL avoids
  // ever depending on a live connection to actually render the document.
  const openSafetyDoc = async (doc) => {
    setOpeningSafetyDocId(doc.id);
    try {
      const res = await fetch(doc.url);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      window.open(blobUrl, '_blank');
    } catch (e) {
      alert("Couldn't open that document — it hasn't been downloaded to this device yet. Connect once with signal, open Safety, then it'll be available offline after that.");
    }
    setOpeningSafetyDocId(null);
  };
  // Print or send a doc — for a multi-page PDF, asks which pages first
  // (blank = all) so "just page 3" doesn't mean handling the whole thing.
  // Single-page PDFs and plain images skip straight to the action.
  const handleSafetyDocAction = async (doc, action) => {
    setSafetyDocActionBusy(doc.id);
    try {
      const res = await fetch(doc.url);
      const blob = await res.blob();
      const isPdf = /\.pdf$/i.test(doc.fileName || doc.title || '') || blob.type === 'application/pdf';
      let bytes = await blob.arrayBuffer();
      let mimeType = blob.type || (isPdf ? 'application/pdf' : 'application/octet-stream');

      if (isPdf) {
        const pdf = await PDFLib.PDFDocument.load(bytes);
        const total = pdf.getPageCount();
        if (total > 1) {
          const input = window.prompt(`This document has ${total} pages. Which pages would you like? (e.g. "1-3,5") Leave blank for all.`, '');
          if (input === null) { setSafetyDocActionBusy(null); return; } // cancelled
          const indices = parsePageRangeInput(input, total);
          if (indices.length > 0 && indices.length < total) {
            bytes = await extractPdfPageSubset(bytes, indices);
          }
        }
        mimeType = 'application/pdf';
      }

      if (action === 'print') {
        printBytes(bytes, mimeType);
      } else {
        await shareBytes(bytes, doc.fileName || `${doc.title}.pdf`, mimeType, doc.title);
      }
    } catch (e) {
      alert("Couldn't complete that — " + (e.message || 'check your signal and try again.'));
    }
    setSafetyDocActionBusy(null);
  };
  const deleteMap = async (mapId) => {
    await deleteOneMap(mapId);
  };

  // Folders — a simple one-level way to sort maps by job or year. The folder
  // list lives at mapFolders/{id}; each map just remembers its folderId.
  const addMapFolder = async (name) => {
    const trimmed = (name || '').trim();
    if (!trimmed) return;
    const id = uid();
    try {
      await firebase.database().ref('mapFolders/' + id).set({ id, name: trimmed, addedBy: currentMechanic });
    } catch (e) {
      alert("Couldn't add the folder — check your signal and try again.");
    }
  };
  const renameMapFolder = async (folderId, name) => {
    const trimmed = (name || '').trim();
    if (!trimmed) return;
    try {
      await firebase.database().ref('mapFolders/' + folderId + '/name').set(trimmed);
    } catch (e) {
      alert("Couldn't rename the folder — check your signal and try again.");
    }
  };
  const deleteMapFolder = async (folderId) => {
    try {
      // Maps inside go back to "Unfiled" — they are never deleted with a folder.
      for (const m of maps.filter((x) => x.folderId === folderId)) {
        await patchOneMap(m.id, { folderId: null });
      }
      await firebase.database().ref('mapFolders/' + folderId).remove();
    } catch (e) {
      alert("Couldn't delete the folder — check your signal and try again.");
    }
  };
  const moveMapToFolder = async (mapId, folderId) => {
    await patchOneMap(mapId, { folderId: folderId || null });
  };

  const setAreaUnitPref = (unit) => {
    setAreaUnit(unit);
    cacheSet('areaUnit', unit);
  };

  const setMapUnitPref = async (unit) => {
    setMapUnit(unit);
    cacheSet('mapUnit', unit);
    try {
      await firebase.database().ref('mapSettings/unit').set(unit);
    } catch (e) {
      alert("Couldn't save that — check your signal and try again.");
    }
  };

  // Replacing the image invalidates any existing calibration — the old
  // reference points (manual or PDF-extracted) were tied to pixel
  // positions on the old image, which have no meaning on a newly-rendered
  // one.
  const setMapImage = async (mapId, imageUrl, imageWidth, imageHeight, geoData) => {
    await patchOneMap(mapId, {
      imageUrl, imageWidth, imageHeight, refPoints: [],
      geoCorners: (geoData && geoData.corners) || null,
      geoBBoxFraction: (geoData && geoData.bboxFraction) || null,
    });
  };
  const uploadMachineIcon = async (type, file) => {
    setUploadingMachineIconType(type);
    setIconUploadPct(0);
    try {
      const blob = await prepareIconBlob(file);
      const url = await uploadIconBlob(`mapImages/machine-icon-${type}-${Date.now()}.png`, blob, setIconUploadPct);
      await saveMachineIconOverride(type, url);
    } catch (e) {
      alert("Couldn't upload that image — " + (e.message || 'check your signal and try again.'));
    }
    setUploadingMachineIconType(null);
  };
  const resetMachineIcon = async (type) => {
    await deleteMachineIconOverride(type);
  };
  const uploadUnitIcon = async (unitSlug, file) => {
    setUploadingUnitIconSlug(unitSlug);
    setIconUploadPct(0);
    try {
      const blob = await prepareIconBlob(file);
      const url = await uploadIconBlob(`mapImages/unit-icon-${unitSlug}-${Date.now()}.png`, blob, setIconUploadPct);
      await saveUnitIconOverride(unitSlug, url);
    } catch (e) {
      alert("Couldn't upload that image — " + (e.message || 'check your signal and try again.'));
    }
    setUploadingUnitIconSlug(null);
  };
  const resetUnitIcon = async (unitSlug) => {
    await deleteUnitIconOverride(unitSlug);
  };
  const uploadMapPdf = async (mapId, file) => {
    setUploadingMapPdf(mapId);
    try {
      const { blob, width, height, geoData } = await renderPdfFirstPageToBlob(file);
      const storageRef = firebase.storage().ref(`mapImages/${mapId}-${Date.now()}.jpg`);
      await storageRef.put(blob);
      const url = await storageRef.getDownloadURL();
      await setMapImage(mapId, url, width, height, geoData);
      // Keep the original PDF too (on this device only) — this is what
      // lets "Share PDF" hand the exact same georeferenced file straight
      // to the Field Map app later, instead of just the rendered image.
      await idbSetMapImageBlob('pdf:' + mapId, file);
    } catch (e) {
      alert("Couldn't process that PDF — " + (e.message || 'try again or try a different file.'));
    }
    setUploadingMapPdf(null);
  };

  // Hands the original georeferenced PDF back out via the iPhone/iPad share
  // sheet — AirDrop it to a machine's iPad, save it to Files, or email it —
  // so the same file that was uploaded here can be added on the Field Map
  // app's "Add map from Files" button.
  // Shares a single PNG with this map's calibration data (refPoints from
  // manual 2-point calibration, or geoCorners/geoBBoxFraction from an
  // auto-georeferenced PDF upload) embedded directly inside the file
  // itself as a tEXt chunk — no separate JSON file needed, and the image
  // still opens and looks completely normal anywhere else it's used.
  // Uses the exact same field names this app stores internally, on the
  // theory that a receiving app built by referencing this one has the
  // best shot at recognizing it.
  const shareGeoreferencedMap = async (map) => {
    if (!map.imageUrl) {
      alert("This map doesn't have an image uploaded yet — nothing to share.");
      return;
    }
    if (!isMapGeoreferenced(map)) {
      alert("This map isn't calibrated yet — calibrate it first so there's real georeferencing data to include.");
      return;
    }
    const baseName = (map.name || 'map').replace(/[^\w\- ]/g, '');
    try {
      const res = await fetch(map.imageUrl);
      const arrayBuffer = await res.arrayBuffer();
      const geoData = {
        name: map.name,
        imageWidth: map.imageWidth,
        imageHeight: map.imageHeight,
        refPoints: map.refPoints || null,
        geoCorners: map.geoCorners || null,
        geoBBoxFraction: map.geoBBoxFraction || null,
      };
      const embeddedBytes = embedJsonInPng(arrayBuffer, JSON.stringify(geoData));
      // .hcmap instead of .png, and a generic MIME type instead of
      // image/png — this is still exactly a valid PNG underneath, but a
      // non-image extension/type keeps iOS's share sheet from treating it
      // as a Photo, which would route it into the Photos library rather
      // than Files, and Photos' picker isn't reliable about preserving
      // custom metadata chunks like this one when it's picked back up.
      const imageFile = new File([embeddedBytes], baseName + '.hcmap', { type: 'application/octet-stream' });
      if (navigator.canShare && navigator.canShare({ files: [imageFile] })) {
        try {
          await navigator.share({ files: [imageFile], title: baseName });
          return;
        } catch (e) {
          if (e && e.name === 'AbortError') return; // user cancelled the share sheet
          // fall through to the download fallback below
        }
      }
      const url = URL.createObjectURL(imageFile);
      const a = document.createElement('a');
      a.href = url; a.download = imageFile.name;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (e) {
      alert("Couldn't share this map — check your signal and try again.");
    }
  };
  // Shares the map's actual displayed image via the native share sheet —
  // unlike shareMapPdf below (which only works on whichever device the
  // original PDF was uploaded from), this works from any device, since
  // the image itself is a normal public URL already loading fine for
  // everyone who opens this map. This is what "share this map with
  // another device" should actually mean for most people.
  const shareCurrentMapImage = async (map) => {
    if (!map.imageUrl) {
      alert("This map doesn't have an image uploaded yet — nothing to share.");
      return;
    }
    const fileName = (map.name || 'map').replace(/[^\w\- ]/g, '') + '.png';
    try {
      const res = await fetch(map.imageUrl);
      const blob = await res.blob();
      const file = new File([blob], fileName, { type: blob.type || 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: fileName });
          return;
        } catch (e) {
          if (e && e.name === 'AbortError') return; // user cancelled the share sheet
          // fall through to the download fallback below
        }
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = fileName;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (e) {
      alert("Couldn't share this map — check your signal and try again.");
    }
  };
  const shareMapPdf = async (mapId, mapName) => {
    const blob = await idbGetMapImageBlob('pdf:' + mapId);
    if (!blob) {
      alert("The original PDF for this map isn't saved on this device — it needs to be shared from whichever phone or computer it was uploaded from. If that's this device, try re-uploading the PDF here first.");
      return;
    }
    const fileName = (mapName || 'map').replace(/[^\w\- ]/g, '') + '.pdf';
    const file = new File([blob], fileName, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: fileName });
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return; // user cancelled the share sheet
        // fall through to the download fallback below
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = fileName;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };
  // Loads a PDF straight from this device's Files app — no Firebase, no
  // internet, at any point. Covers both AirDrop and "Save to Files" from an
  // emailed map: by the time either lands in Files, they're identical to
  // this function. GeoPDF metadata is still auto-detected exactly the same
  // way as the admin upload path.
  const addLocalMapFromFile = async (file) => {
    setAddingLocalMap(true);
    try {
      const { blob, width, height, geoData } = await renderPdfFirstPageToBlob(file);
      const id = 'local-' + uid();
      await idbSetMapImageBlob(id, blob);
      const record = {
        id,
        name: file.name.replace(/\.pdf$/i, ''),
        isPublic: true,
        isDefault: false,
        localOnly: true,
        imageUrl: 'local://' + id, // marker only — the real image comes from IndexedDB via useMapImageSrc
        imageWidth: width,
        imageHeight: height,
        geoCorners: geoData ? geoData.corners : undefined,
        geoBBoxFraction: geoData ? geoData.bboxFraction : undefined,
        refPoints: [],
        addedBy: currentMechanic,
        addedAt: new Date().toISOString(),
      };
      const next = [...localMaps, record];
      setLocalMaps(next);
      cacheSet('localMaps', next);
    } catch (e) {
      alert("Couldn't load that PDF — " + (e.message || 'try a different file.'));
    }
    setAddingLocalMap(false);
  };
  const deleteLocalMap = async (mapId) => {
    await idbDeleteMapImageBlob(mapId);
    const next = localMaps.filter((m) => m.id !== mapId);
    setLocalMaps(next);
    cacheSet('localMaps', next);
    if (selectedMapId === mapId) setSelectedMapId(null);
  };
  // Turns a "this device only" map (loaded from Files) into a normal shared
  // map: uploads its image to Firebase Storage, creates a public map record
  // with the same georeferencing, then removes the local-only copy so it
  // doesn't show up twice on this device.
  const shareLocalMapWithCrew = async (localId) => {
    const local = localMaps.find((m) => m.id === localId);
    if (!local) return;
    try {
      const blob = await idbGetMapImageBlob(localId);
      if (!blob) { alert("This map's image isn't saved on this device anymore — try adding it from Files again."); return; }
      const newId = uid();
      const storageRef = firebase.storage().ref(`mapImages/${newId}-${Date.now()}.png`);
      await storageRef.put(blob);
      const url = await storageRef.getDownloadURL();
      await saveOneMap({
        id: newId,
        name: local.name,
        isPublic: true,
        isDefault: false,
        addedBy: currentMechanic,
        imageUrl: url,
        imageWidth: local.imageWidth,
        imageHeight: local.imageHeight,
        geoCorners: local.geoCorners || null,
        geoBBoxFraction: local.geoBBoxFraction || null,
        refPoints: local.refPoints || [],
      });
      await deleteLocalMap(localId);
    } catch (e) {
      alert("Couldn't share that map — " + (e.message || 'check your signal and try again.'));
    }
  };
  const setMapRefPoint = async (mapId, index, point) => {
    const map = maps.find((m) => m.id === mapId);
    if (!map) return;
    const refPoints = [...(map.refPoints || [])];
    refPoints[index] = point;
    await patchOneMap(mapId, { refPoints });
  };
  const clearMapRefPoints = async (mapId) => {
    await patchOneMap(mapId, { refPoints: [] });
  };

  const saveOneMapPin = async (pin) => {
    const next = [...mapPins, pin];
    setMapPins(next);
    cacheSet('mapPins', next);
    await queueWrite('mapPins', { kind: 'save', entry: pin });
  };
  const deleteOneMapPin = async (pinId) => {
    const next = mapPins.filter((p) => p.id !== pinId);
    setMapPins(next);
    cacheSet('mapPins', next);
    await queueWrite('mapPins', { kind: 'delete', entryId: pinId });
  };
  const patchOneMapPin = async (pinId, patch) => {
    const next = mapPins.map((p) => (p.id === pinId ? { ...p, ...patch } : p));
    setMapPins(next);
    cacheSet('mapPins', next);
    await queueWrite('mapPins', { kind: 'patch', entryId: pinId, patch });
  };
  const addMapPin = async (mapId, x, y, type, note, isPublicChoice) => {
    const entry = {
      id: uid(),
      mapId, x, y, type,
      note: note.trim(),
      addedBy: currentMechanic,
      isPublic: pinTypeDef(type).alwaysPublic || !!isPublicChoice,
      time: new Date().toISOString(),
    };
    await saveOneMapPin(entry);
  };
  // Anyone can add a type. Its icon can be changed by whoever added it or an admin;
  // the built-in icons are admin only.
  const canEditPinIcon = (key) => isAdmin || (!BUILTIN_PIN_TYPES[key] && !!PIN_TYPES[key] && PIN_TYPES[key].addedBy === currentMechanic);
  const savePinType = (key, label, image) => {
    const id = key || 'custom_' + uid();
    const patch = BUILTIN_PIN_TYPES[id] ? { image }
      : key ? { image }
        : { label, image, addedBy: currentMechanic, time: new Date().toISOString() };
    firebase.database().ref('mapPinTypes/' + id).update(stripUndefined(patch))
      .catch(() => window.alert("That didn't save. Try again."));
    if (!key) { setSelectedPinType(id); cacheSet('selectedPinType', id); setShowPinTypePicker(false); }
    setPinTypeEdit(null);
  };
  const deleteMapPin = async (pinId) => {
    await deleteOneMapPin(pinId);
  };
  const setMapPinPublic = async (pinId, isPublic) => {
    await patchOneMapPin(pinId, { isPublic });
  };
  // Employees can delete their own; admin and foreman can delete anyone's.
  const canManagePin = (pin) => pin.addedBy === currentMechanic || isAdmin || isForeman;
  // A pin is visible if it's an always-public type, has been made public,
  // or belongs to the person looking at it.
  // A pin someone sent you is only ever visible to the person it was sent to, and only until it expires.
  const shareLive = (x) => !x.expiresAt || x.expiresAt > Date.now();
  const canSeePin = (pin) => (pin.sharedBy ? pin.addedBy === currentMechanic && shareLive(pin) : (pinTypeDef(pin.type).alwaysPublic || pin.isPublic || pin.addedBy === currentMechanic));

  const saveOneMapLine = async (line) => {
    const next = [...mapLines, line];
    setMapLines(next);
    cacheSet('mapLines', next);
    await queueWrite('mapLines', { kind: 'save', entry: line });
  };
  const deleteOneMapLine = async (lineId) => {
    const next = mapLines.filter((l) => l.id !== lineId);
    setMapLines(next);
    cacheSet('mapLines', next);
    await queueWrite('mapLines', { kind: 'delete', entryId: lineId });
  };
  const patchOneMapLine = async (lineId, patch) => {
    const next = mapLines.map((l) => (l.id === lineId ? { ...l, ...patch } : l));
    setMapLines(next);
    cacheSet('mapLines', next);
    await queueWrite('mapLines', { kind: 'patch', entryId: lineId, patch });
  };
  const addMapLine = async (mapId, points, type, note, isPublicChoice, color, strokeWidth) => {
    const entry = {
      id: uid(),
      mapId, points, type,
      length: lineLength(points),
      note: note.trim(),
      addedBy: currentMechanic,
      isPublic: LINE_TYPES[type].alwaysPublic || !!isPublicChoice,
      time: new Date().toISOString(),
      color: color || null,
      strokeWidth: strokeWidth || 3,
    };
    await saveOneMapLine(entry);
  };
  const deleteMapLine = async (lineId) => {
    await deleteOneMapLine(lineId);
  };
  const setMapLinePublic = async (lineId, isPublic) => {
    await patchOneMapLine(lineId, { isPublic });
  };
  const canManageLine = (line) => line.addedBy === currentMechanic || isAdmin || isForeman;
  const canSeeLine = (line) => (line.sharedBy ? line.addedBy === currentMechanic && shareLive(line) : (LINE_TYPES[line.type].alwaysPublic || line.isPublic || line.addedBy === currentMechanic));

  // Send a pin or line to one employee: they get their own private copy (it carries who sent it
  // and when it expires), plus a notification. Opening the app shows it to them (see below).
  const shareExpiry = () => Date.now() + SHARE_DAYS * 24 * 60 * 60 * 1000;
  const shareMapPin = async (pin, toName) => {
    const { id: _oldId, ...rest } = pin;
    await saveOneMapPin({ ...rest, id: uid(), addedBy: toName, isPublic: false, sharedBy: currentMechanic, sharedAt: new Date().toISOString(), expiresAt: shareExpiry(), shareSeen: false });
    notifyPeople([toName], `📍 ${currentMechanic} sent you a pin`, 'Open Harder to see it on the map.');
  };
  const shareMapLine = async (line, toName) => {
    const { id: _oldId, ...rest } = line;
    await saveOneMapLine({ ...rest, id: uid(), addedBy: toName, isPublic: false, sharedBy: currentMechanic, sharedAt: new Date().toISOString(), expiresAt: shareExpiry(), shareSeen: false });
    notifyPeople([toName], `〰️ ${currentMechanic} sent you a line`, 'Open Harder to see it on the map.');
  };
  const shareNames = mechanics.filter((m) => m && m !== currentMechanic);

  // Sent things: clear out expired ones (either side's app can do it), and pop up anything new for me.
  const cleanedShares = useRef(new Set());
  useEffect(() => {
    if (!currentMechanic) return;
    const now = Date.now();
    mapPins.forEach((p) => {
      if (p.sharedBy && p.expiresAt && p.expiresAt < now && (p.addedBy === currentMechanic || p.sharedBy === currentMechanic) && !cleanedShares.current.has(p.id)) {
        cleanedShares.current.add(p.id);
        deleteOneMapPin(p.id);
      }
    });
    mapLines.forEach((l) => {
      if (l.sharedBy && l.expiresAt && l.expiresAt < now && (l.addedBy === currentMechanic || l.sharedBy === currentMechanic) && !cleanedShares.current.has(l.id)) {
        cleanedShares.current.add(l.id);
        deleteOneMapLine(l.id);
      }
    });
  }, [mapPins, mapLines, currentMechanic]);
  useEffect(() => {
    if (!currentMechanic || window.__viewAs) return;
    const isNew = (x) => x.sharedBy && x.addedBy === currentMechanic && !x.shareSeen && shareLive(x);
    const pin = mapPins.find(isNew);
    const line = pin ? null : mapLines.find(isNew);
    const item = pin || line;
    if (!item) return;
    const what = pin ? 'pin' : 'line';
    showShareArrived(item, what, () => {
      if (pin) patchOneMapPin(item.id, { shareSeen: true }); else patchOneMapLine(item.id, { shareSeen: true });
      setSelectedMapId(item.mapId);
      setScreen('maps');
      if (pin) setViewingPinId(item.id); else setViewingLineId(item.id);
    }, () => {
      if (pin) patchOneMapPin(item.id, { shareSeen: true }); else patchOneMapLine(item.id, { shareSeen: true });
    });
  }, [mapPins, mapLines, currentMechanic]);

  const saveOneMachineTrack = async (track) => {
    const next = [...machineTracks, track];
    setMachineTracks(next);
    cacheSet('machineTracks', next);
    await queueWrite('machineTracks', { kind: 'save', entry: track });
  };
  const patchOneMachineTrack = async (trackId, patch) => {
    const next = machineTracks.map((t) => (t.id === trackId ? { ...t, ...patch } : t));
    setMachineTracks(next);
    cacheSet('machineTracks', next);
    await queueWrite('machineTracks', { kind: 'patch', entryId: trackId, patch });
  };

  // Starts a track session the moment someone clocks into one of the five
  // production machine types (see TRACK_ELIGIBLE_TYPES) — called only from
  // startProductionShift, gated by machine type there. Driver logs (winch
  // trucks) never call this; a truck is a vehicle, not a "working a block"
  // activity, even though it still shows a live icon on the Highway Map.
  const startMachineTrack = async (sourceType, shiftId, machine, employee) => {
    if (!machine) return; // nothing assigned — nothing to track
    const entry = {
      id: shiftId, // same id as the shift, so any device can find this track again (see closeOpenTrackForShift)
      sourceType, // currently always 'productionShift'
      shiftId,
      machine,
      employee,
      startedAt: new Date().toISOString(),
      endedAt: null,
      points: [], // [{lat, lng, time}] — populated by pollSamsaraLocation once it's implemented
    };
    await saveOneMachineTrack(entry);
  };
  const endMachineTrack = async (sourceType, shiftId) => {
    const endedAt = new Date().toISOString();
    const track = machineTracks.find((t) => t.sourceType === sourceType && t.shiftId === shiftId && !t.endedAt);
    if (track) {
      await patchOneMachineTrack(track.id, { endedAt });
      return;
    }
    // Only admins keep the track list loaded, so on everyone else's device the
    // track usually isn't in memory — close it by its shift id instead.
    await closeOpenTrackForShift(shiftId, endedAt);
  };
  // The polling interval below is created once and keeps running across
  // renders, so it must read the LATEST tracks from a ref. Reading the
  // machineTracks captured when the interval started meant each new point
  // was appended to an old copy of the list and overwrote the newer points,
  // leaving trails with only a couple of far-apart points.
  const machineTracksRef = useRef(machineTracks);
  machineTracksRef.current = machineTracks;
  const appendTrackPoint = async (trackId, lat, lng) => {
    const track = machineTracksRef.current.find((t) => t.id === trackId);
    if (!track) return;
    const pts = track.points || [];
    const last = pts[pts.length - 1];
    // Skip if the machine hasn't moved (keeps parked machines from bloating the trail)
    if (last && haversineMeters(last.lat, last.lng, lat, lng) < 4) return;
    const updated = [...pts, { lat, lng, time: new Date().toISOString() }];
    // Keep the ref current right away so the next poll builds on this point
    machineTracksRef.current = machineTracksRef.current.map((t) => (t.id === trackId ? { ...t, points: updated } : t));
    await patchOneMachineTrack(trackId, { points: updated });
  };

  // Calls our Cloud Run backend (never Samsara directly — the token can't
  // live in client-side code), which proxies a read-only request to
  // Samsara for every vehicle's current position in one call. Cached for a
  // few seconds so several open tracks polling around the same moment
  // share one Samsara call instead of one each.
  const samsaraCacheRef = useRef({ time: 0, positions: null });
  const fetchAllSamsaraPositions = async () => {
    if (isLowData()) return []; // low data mode: no Samsara calls
    const cache = samsaraCacheRef.current;
    if (cache.positions && Date.now() - cache.time < 4000) return cache.positions;
    try {
      const res = await fetch(CLOUD_FUNCTION_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: APP_SECRET, mode: 'samsaraLocations' }),
      });
      if (!res.ok) return cache.positions || [];
      const data = await res.json();
      const positions = data.positions || [];
      samsaraCacheRef.current = { time: Date.now(), positions };
      return positions;
    } catch (e) {
      return cache.positions || []; // offline or the call failed — just skip this cycle
    }
  };
  const pollSamsaraLocation = async (machine) => {
    const positions = await fetchAllSamsaraPositions();
    const match = positions.find((p) => p.name === machine);
    return match ? { lat: match.lat, lng: match.lng } : null;
  };

  // Machine tracks are recorded ONLY by the Cloud Run job (every 10 minutes, from
  // Samsara's full GPS history). The app used to also write its own points
  // here, but it saved its whole local copy of the list, which overwrote the
  // detailed points the server had recorded and brought back the straight
  // lines. The app now just displays tracks; it never writes track points.

  // Live fleet icons on the Highway Map (and any georeferenced internal
  // map, once it has reference points) show every machine's current
  // position regardless of who (if anyone) is clocked into it — this is
  // deliberately separate from the track-recording poll above, which only
  // runs for open shifts. Only polls while one of those screens is open.
  useEffect(() => {
    if (screen !== 'highwayMap' && screen !== 'maps') return;
    let cancelled = false;
    const poll = async () => {
      const positions = await fetchAllSamsaraPositions();
      if (!cancelled) setLiveFleetPositions(positions);
    };
    poll();
    const interval = setInterval(poll, 5000);
    return () => { cancelled = true; clearInterval(interval); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  // The device's own "you are here" position — a continuous watch (not a
  // one-shot request) so the dot actually tracks movement while either map
  // screen is open, same as the machine positions above. Silently does
  // nothing if location access isn't available or gets denied, rather than
  // interrupting the person with an error — the map still works fine
  // without it, this is just an extra layer on top.
  useEffect(() => {
    if (screen !== 'highwayMap' && screen !== 'maps') return;
    if (!navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => setMyLiveLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude, heading: pos.coords.heading, speed: pos.coords.speed }),
      () => {}, // denied or unavailable — just leave the marker off, no error shown
      { enableHighAccuracy: true, maximumAge: 0 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [screen]);

  // Personal tracking's own independent GPS watch — deliberately NOT tied
  // to the blue-dot watcher above, which only runs on the two map screens
  // to save battery when nobody's looking at a map. Once someone's
  // actively turned tracking on, that's an explicit choice to keep
  // recording regardless of which screen they're on — checking a work
  // order or clocking someone in shouldn't silently pause the walk.
  useEffect(() => {
    if (!personalTrackingOn) return;
    if (!navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setPersonalTrackPoints((prev) => {
          const last = prev[prev.length - 1];
          if (last && last.lat === point.lat && last.lng === point.lng) return prev;
          return [...prev, point];
        });
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 0 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [personalTrackingOn]);

  // Written to the device's own storage every time either changes — not
  // just when the walk is finished — so a walk in progress, and the fact
  // that tracking is even on, both survive the app being closed or killed
  // mid-walk rather than only existing in memory until then.
  useEffect(() => {
    cacheSet('personalTrackingOn', personalTrackingOn);
  }, [personalTrackingOn]);
  useEffect(() => {
    cacheSet('personalTrackPoints', personalTrackPoints);
  }, [personalTrackPoints]);

  const saveOneHighwayLocation = async (loc) => {
    const next = [...highwayLocations, loc];
    setHighwayLocations(next);
    cacheSet('highwayLocations', next);
    await queueWrite('highwayLocations', { kind: 'save', entry: loc });
  };
  const deleteOneHighwayLocation = async (locationId) => {
    const next = highwayLocations.filter((l) => l.id !== locationId);
    setHighwayLocations(next);
    cacheSet('highwayLocations', next);
    await queueWrite('highwayLocations', { kind: 'delete', entryId: locationId });
  };
  const addHighwayLocation = async (name, lat, lng) => {
    const entry = { id: uid(), name: name.trim(), lat, lng, addedBy: currentMechanic, time: new Date().toISOString() };
    await saveOneHighwayLocation(entry);
  };
  const deleteHighwayLocation = async (locationId) => {
    await deleteOneHighwayLocation(locationId);
  };

  const saveOneHighwayLine = async (line) => {
    const next = [...highwayLines, line];
    setHighwayLines(next);
    cacheSet('highwayLines', next);
    await queueWrite('highwayLines', { kind: 'save', entry: line });
  };
  const deleteOneHighwayLine = async (lineId) => {
    const next = highwayLines.filter((l) => l.id !== lineId);
    setHighwayLines(next);
    cacheSet('highwayLines', next);
    await queueWrite('highwayLines', { kind: 'delete', entryId: lineId });
  };
  const patchOneHighwayLine = async (lineId, patch) => {
    const next = highwayLines.map((l) => (l.id === lineId ? { ...l, ...patch } : l));
    setHighwayLines(next);
    cacheSet('highwayLines', next);
    await queueWrite('highwayLines', { kind: 'patch', entryId: lineId, patch });
  };
  const addHighwayLine = async (points, type, note, isPublicChoice, color, strokeWidth) => {
    const entry = {
      id: uid(),
      points, type,
      note: note.trim(),
      addedBy: currentMechanic,
      isPublic: LINE_TYPES[type].alwaysPublic || !!isPublicChoice,
      time: new Date().toISOString(),
      color: color || null,
      strokeWidth: strokeWidth || 3,
    };
    await saveOneHighwayLine(entry);
  };
  const deleteHighwayLine = async (lineId) => {
    await deleteOneHighwayLine(lineId);
  };
  const setHighwayLinePublic = async (lineId, isPublic) => {
    await patchOneHighwayLine(lineId, { isPublic });
  };
  const canManageHighwayLine = (line) => line.addedBy === currentMechanic || isAdmin || isForeman;
  const canSeeHighwayLine = (line) => LINE_TYPES[line.type].alwaysPublic || line.isPublic || line.addedBy === currentMechanic;


  // The most recent inspection that covered a given unit, used both for the
  // "block starting a log without one" check and the "24 hours has passed
  // mid-shift" warning — Alberta's rule is a strict rolling 24 hours from
  // the time recorded, not "once per calendar day".
  const latestInspectionFor = (unitName, driverName) => {
    const covering = preTripInspections.filter((insp) =>
      insp.driver === driverName && (insp.units || []).some((u) => u.unitName === unitName)
    );
    if (covering.length === 0) return null;
    return covering.sort((a, b) => b.time.localeCompare(a.time))[0];
  };
  const hasValidInspection = (unitName, driverName) => {
    const latest = latestInspectionFor(unitName, driverName);
    if (!latest) return false;
    return Date.now() - new Date(latest.time).getTime() < 24 * 60 * 60 * 1000;
  };
  // Hours left before the inspection actually expires — null if there's no
  // valid one at all. Used to nudge him to redo it at the start of a shift
  // rather than waiting to interrupt him mid-drive later.
  const hoursUntilInspectionExpires = (unitName, driverName) => {
    const latest = latestInspectionFor(unitName, driverName);
    if (!latest) return null;
    const elapsed = Date.now() - new Date(latest.time).getTime();
    const remaining = 24 * 60 * 60 * 1000 - elapsed;
    return remaining / 1000 / 60 / 60;
  };

  const submitPreTripInspection = async (unitsData, signature) => {
    const now = new Date().toISOString();
    const record = { id: uid(), driver: currentMechanic, time: now, units: unitsData, signature, signedAt: now };
    await saveOneInspection(record);
    // Remember any plate that was typed or changed so it comes up next time (and shows on the log).
    for (const u of unitsData) {
      const plate = (u.plate || '').trim().toUpperCase();
      if (plate && plate !== ((unitPlates || {})[slugForUnit(u.unitName || '')] || '')) {
        // Saved in the background: it goes straight to the server, so on a weak signal it must not hold up Submit.
        saveUnitPlate(u.unitName, plate).catch(() => { /* the inspection itself is already saved */ });
      }
    }

    // One work order per unit that had any deficiencies — every item found
    // on that unit, minor or major, goes into its own work order tagged to
    // that specific unit, exactly as needed for the paperwork.
    const newOrders = [];
    for (const u of unitsData) {
      const deficient = u.items.filter((item) => item.status === 'deficiency');
      if (deficient.length === 0) continue;
      if (!units.includes(u.unitName)) {
        await persistMeta(mechanics, [...units, u.unitName]);
      }
      const lines = deficient.map((item) => `${item.severity === 'major' ? '🔴 MAJOR' : '🟡 Minor'} — ${item.label}${item.note ? ': ' + item.note : ''}`);
      const description = await buildLocalizedField(`⚠ Pre-trip deficiencies (${fmtDate(now)}):\n${lines.join('\n')}`, lang, 3000);
      newOrders.push({
        id: uid(),
        unit: u.unitName,
        description,
        workedOnBy: [],
        hours: '',
        dueDate: '',
        dateCreated: localDateStr(),
        status: 'Open',
        notes: [],
        createdBy: currentMechanic,
        media: deficient.flatMap((item) => item.photos || []),
      });
    }
    if (newOrders.length > 0) {
      await bulkSaveOrders(newOrders);
    }
  };

  const openDriverLog = driverLogs.find((l) => l.driver === currentMechanic && !l.end);

  // Flags — never overrides — a mismatch between a winch driver's actual
  // paid hours for the day and what their HOS log book shows as on-duty
  // time. Paid hours always come straight from the real clock-in/out, no
  // exceptions, even on a day where they also worked a different job
  // before or after driving. This only warns if the log book shows MORE
  // on-duty time than what's on the timesheet — the concerning direction,
  // since that could mean on-duty time went unpaid. The timesheet
  // legitimately exceeding the log book is normal and expected whenever
  // other work happened that same day, so that direction is never flagged.
  const checkLogBookMismatch = async (driverName, dateStr, logForDay) => {
    const dayEntries = timesheets.filter((t) => t.mechanic === driverName && t.date === dateStr);
    if (dayEntries.length === 0) return; // nothing on the timesheet yet for this day to compare against
    if (!logForDay) {
      await Promise.all(dayEntries.map((e) => patchOneTimesheetEntry(e.id, { logBookMismatchHours: null })));
      return;
    }
    const totals = computeDutyDurations(logForDay.statusChanges, logForDay.end);
    const onDutyHours = Math.round((totals.driving + totals.onDuty) * 2) / 2;
    const paidHours = dayEntries.reduce((sum, e) => sum + entryHours(e), 0);
    const mismatch = onDutyHours > paidHours ? Math.round((onDutyHours - paidHours) * 2) / 2 : null;
    // Flag on just the first entry for the day — the warning is about the
    // day as a whole, not any one specific clock-in/out within it.
    await patchOneTimesheetEntry(dayEntries[0].id, { logBookMismatchHours: mismatch });
  };

  // Taps are ignored while a status change is still waiting on the phone's
  // location (a few seconds at most), so two quick taps can't overwrite each other.
  const driverLogBusyRef = useRef(false);
  const myHomeTerminal = (driverHomeTerminals || {})[slugForMechanic(currentMechanic)] || DEFAULT_HOME_TERMINAL;
  // Changing either one also updates the log that's open right now; closed logs keep what they had.
  const saveMyHomeTerminal = async (value) => {
    const v = (value || '').trim();
    try {
      await saveDriverHomeTerminal(currentMechanic, v);
      if (openDriverLog) await patchOneDriverLog(openDriverLog.id, { homeTerminal: v || DEFAULT_HOME_TERMINAL });
    } catch (e) { alert("Couldn't save — check your signal and try again."); }
  };
  const savePlateForUnit = async (unitName, value) => {
    const v = (value || '').trim().toUpperCase();
    if (!unitName) return;
    try {
      await saveUnitPlate(unitName, v);
      if (openDriverLog && (openDriverLog.unit || '') === unitName) await patchOneDriverLog(openDriverLog.id, { plate: v });
    } catch (e) { alert("Couldn't save — check your signal and try again."); }
  };
  // Where a log entry happened: the TRUCK's own Samsara GPS first (matched by
  // unit number, and only if its last GPS reading is under 24 hours old — a parked truck
  // reports rarely, but it also hasn't moved).
  // If Samsara has nothing for that truck, fall back to the driver's phone.
  const getLogLocation = async (unitName) => {
    if (unitName) {
      try {
        const positions = await Promise.race([fetchAllSamsaraPositions(), new Promise((r) => setTimeout(() => r([]), 5000))]);
        const want = String(unitName).trim().toLowerCase();
        const m = (positions || []).find((p) => String(p.name || '').trim().toLowerCase() === want);
        const age = m && m.time ? Date.now() - new Date(m.time).getTime() : Infinity;
        if (m && typeof m.lat === 'number' && typeof m.lng === 'number' && age < 24 * 3600 * 1000) {
          return await addPlaceName({ lat: Math.round(m.lat * 1e5) / 1e5, lng: Math.round(m.lng * 1e5) / 1e5, src: 'samsara' });
        }
      } catch (e) { /* fall through to the phone */ }
    }
    return getPhoneLocation();
  };
  const startDriverLog = async (odometerStart, unit) => {
    if (driverLogBusyRef.current) return;
    driverLogBusyRef.current = true;
    try {
    // One log per day: if he already closed a log that started today, reopen it
    // instead of starting a second one.
    const todayStr = localDateStr(new Date());
    const earlier = (driverLogs || [])
      .filter((l) => l.driver === currentMechanic && l.end && localDateStr(new Date(l.start)) === todayStr)
      .sort((a, b) => new Date(b.start) - new Date(a.start))[0];
    if (earlier) {
      if (!confirm("You already have a log for today. Continue it?\n\nYour Off Duty at the end will be changed to On Duty, and you'll sign again when you finish for good.")) return;
      const loc2 = await getLogLocation(unit || earlier.unit);
      const changes = [...(earlier.statusChanges || [])].sort((a, b) => new Date(a.time) - new Date(b.time));
      const closeIdx = changes.length - 1;
      const closing = changes[closeIdx];
      let nextChanges;
      if (closing && closing.status === 'off' && closeIdx > 0) {
        const before = changes[closeIdx - 1];
        if (before.status === 'onDuty') nextChanges = changes.slice(0, closeIdx); // that On Duty just keeps running
        else nextChanges = [...changes.slice(0, closeIdx), { ...closing, status: 'onDuty', note: 'Continuing shift', ...(loc2 ? { loc: loc2 } : {}) }];
      } else {
        nextChanges = [...changes, { id: uid(), status: 'onDuty', time: earlier.end, note: 'Continuing shift', ...(loc2 ? { loc: loc2 } : {}) }];
      }
      const patch = { end: null, odometerEnd: '', signature: null, signedAt: null, statusChanges: nextChanges };
      if (unit && unit !== earlier.unit) { patch.unit = unit; patch.plate = (unitPlates || {})[slugForUnit(unit)] || ''; }
      await patchOneDriverLog(earlier.id, patch);
      await checkLogBookMismatch(currentMechanic, todayStr, { ...earlier, ...patch });
      return;
    }
    const loc = await getLogLocation(unit);
    const now = new Date().toISOString();
    const entry = {
      id: uid(),
      driver: currentMechanic,
      unit: unit || '',
      plate: (unitPlates || {})[slugForUnit(unit || '')] || '',
      homeTerminal: myHomeTerminal,
      start: now,
      end: null,
      odometerStart: odometerStart || '',
      odometerEnd: '',
      statusChanges: [{ id: uid(), status: 'off', time: now, note: 'Starting shift', ...(loc ? { loc } : {}) }],
      signature: null,
      signedAt: null,
    };
    await saveOneDriverLog(entry);
    await checkLogBookMismatch(currentMechanic, localDateStr(new Date(now)), entry);
    } finally { driverLogBusyRef.current = false; }
  };

  const addDriverStatusChange = async (status, note) => {
    if (!openDriverLog) return;
    if (driverLogBusyRef.current) return;
    driverLogBusyRef.current = true;
    try {
    // Driving entries don't carry a location — every other status does.
    const loc = status === 'driving' ? null : await getLogLocation(openDriverLog.unit);
    const change = { id: uid(), status, time: new Date().toISOString(), note: note || '', ...(loc ? { loc } : {}) };
    const nextChanges = [...(openDriverLog.statusChanges || []), change];
    await patchOneDriverLog(openDriverLog.id, { statusChanges: nextChanges });
    await checkLogBookMismatch(currentMechanic, localDateStr(new Date(openDriverLog.start)), { ...openDriverLog, statusChanges: nextChanges });
    } finally { driverLogBusyRef.current = false; }
  };

  const endDriverLog = async (odometerEnd, signature, endIso) => {
    if (!openDriverLog) return;
    // endIso lets the driver back-date the close when they forgot to end
    // their log — validated so it can't land before the log's last entry
    // or in the future.
    if (endIso) {
      const lastChange = (openDriverLog.statusChanges || []).reduce((mx, c) => Math.max(mx, new Date(c.time).getTime()), new Date(openDriverLog.start).getTime());
      const endMs = new Date(endIso).getTime();
      if (isNaN(endMs) || endMs < lastChange) { alert("The finish time can't be before your last log entry (" + fmtDate(new Date(lastChange).toISOString()) + ' ' + fmtTime(new Date(lastChange).toISOString()) + ').'); return false; }
      if (endMs > Date.now() + 60000) { alert("That time hasn't happened yet."); return false; }
    }
    if (driverLogBusyRef.current) return false;
    driverLogBusyRef.current = true;
    try {
    const now = endIso || new Date().toISOString();
    // Only stamp where the phone is if the log is closing right now (or within
    // 10 minutes of now) — a back-dated close would show the wrong place.
    const closingNow = !endIso || Math.abs(Date.now() - new Date(endIso).getTime()) < 10 * 60 * 1000;
    const loc = closingNow ? await getLogLocation(openDriverLog.unit) : null;
    const finalStatus = { id: uid(), status: 'off', time: now, note: 'Ending shift', ...(loc ? { loc } : {}) };
    const nextChanges = [...(openDriverLog.statusChanges || []), finalStatus];
    await patchOneDriverLog(openDriverLog.id, {
      end: now,
      odometerEnd: odometerEnd || '',
      signature,
      signedAt: new Date().toISOString(),
      statusChanges: nextChanges,
    });
    await checkLogBookMismatch(currentMechanic, localDateStr(new Date(openDriverLog.start)), { ...openDriverLog, end: now, statusChanges: nextChanges });
    return true;
    } finally { driverLogBusyRef.current = false; }
  };

  // Fills in any of the last 14 calendar days that have no log at all, as a
  // full day of Off Duty, all signed with the same one signature — for
  // catching up after a stretch with no driving, so the required 14 days
  // on hand are never actually missing entries.
  const backfillOffDutyDriverLogs = async (dates, signature) => {
    const now = new Date().toISOString();
    const entries = dates.map((dateStr) => {
      const dayStart = new Date(dateStr + 'T00:00:00');
      return {
        id: uid(),
        driver: currentMechanic,
        start: dayStart.toISOString(),
        end: new Date(dayStart.getTime() + 24 * 60 * 60 * 1000 - 1000).toISOString(),
        odometerStart: '',
        odometerEnd: '',
        statusChanges: [{ id: uid(), status: 'off', time: dayStart.toISOString(), note: 'Off duty — did not drive' }],
        signature,
        signedAt: now,
      };
    });
    await bulkSaveDriverLogs(entries);
    await Promise.all(entries.map((e) => checkLogBookMismatch(currentMechanic, localDateStr(new Date(e.start)), e)));
  };

  // Admin-side editing — always available, even on an approved log, per
  // how this was specifically asked for (unlike Timesheets, where approval
  // is closer to a soft lock).
  const updateDriverLog = async (logId, patch) => {
    flagDriverLogDayChanged(logId);
    await patchOneDriverLog(logId, patch);
    const log = driverLogs.find((l) => l.id === logId);
    if (log) await checkLogBookMismatch(log.driver, localDateStr(new Date(log.start)), { ...log, ...patch });
  };
  // Admin closes someone's forgotten-open log at the real finish time.
  const adminCloseDriverLog = async (log, endIso) => {
    const lastChange = (log.statusChanges || []).reduce((mx, c) => Math.max(mx, new Date(c.time).getTime()), new Date(log.start).getTime());
    const endMs = new Date(endIso).getTime();
    if (isNaN(endMs)) { alert('Pick a valid date and time.'); return false; }
    if (endMs > Date.now() + 60000) { alert("That time hasn't happened yet."); return false; }
    if (endMs <= new Date(log.start).getTime()) { alert("That's before the log even started."); return false; }
    let kept = log.statusChanges || [];
    if (endMs < lastChange) {
      const later = kept.filter((c) => new Date(c.time).getTime() > endMs);
      const lines = later.map((c) => '• ' + fmtDate(c.time) + ' ' + fmtTime(c.time) + ' — ' + (DUTY_STATUS_LABELS[c.status] || c.status)).join('\n');
      if (!confirm('The log has ' + later.length + ' entr' + (later.length === 1 ? 'y' : 'ies') + ' after that time:\n' + lines + '\n\nClose the log there and remove ' + (later.length === 1 ? 'it' : 'them') + '?')) return false;
      kept = kept.filter((c) => new Date(c.time).getTime() <= endMs);
    }
    const finalStatus = { id: uid(), status: 'off', time: endIso, note: 'Closed by admin' };
    await updateDriverLog(log.id, { end: endIso, statusChanges: [...kept, finalStatus] });
    setEditingDriverLogId(null);
    return true;
  };
  // Splits a log that ran too long into two: everything BEFORE the chosen
  // entry stays in this log (closed at its last entry), and the chosen entry
  // and everything after moves to a brand-new log that starts Off Duty at
  // the beginning of that entry's day.
  const adminSplitDriverLog = async (log, changeId) => {
    const sorted = [...(log.statusChanges || [])].sort((a, b) => new Date(a.time) - new Date(b.time));
    const idx = sorted.findIndex((c) => c.id === changeId);
    if (idx < 1) { alert("There has to be at least one entry before the split point."); return false; }
    const before = sorted.slice(0, idx);
    const after = sorted.slice(idx);
    const lastBefore = before[before.length - 1];
    const endA = new Date(lastBefore.time);
    const splitAt = new Date(after[0].time);
    const dayStart = new Date(splitAt); dayStart.setHours(0, 0, 0, 0);
    const startB = new Date(Math.max(dayStart.getTime(), endA.getTime()));
    const label = (c) => fmtDate(c.time) + ' ' + fmtTime(c.time);
    if (!confirm('Split this log?\n\nLog 1: ' + fmtDate(log.start) + ' → closes at ' + label(lastBefore) + ' (' + before.length + ' entries)\nLog 2: starts ' + label({ time: startB.toISOString() }) + ' Off Duty, then ' + after.length + ' entries from ' + label(after[0]) + (log.end ? '' : ' (still open)') + '\n\nContinue?')) return false;
    const changesA = lastBefore.status === 'off' ? before : [...before, { id: uid(), status: 'off', time: endA.toISOString(), note: 'Closed — log split' }];
    const logB = {
      id: uid(),
      driver: log.driver,
      unit: log.unit || '',
      start: startB.toISOString(),
      end: log.end || null,
      odometerStart: '',
      odometerEnd: log.end ? (log.odometerEnd || '') : '',
      statusChanges: [{ id: uid(), status: 'off', time: startB.toISOString(), note: 'Off duty — carried over' }, ...after],
      signature: log.end ? (log.signature || null) : null,
      signedAt: log.end ? (log.signedAt || null) : null,
    };
    const patchA = { end: endA.toISOString(), statusChanges: changesA, odometerEnd: '' };
    const next = [...driverLogs.map((l) => (l.id === log.id ? { ...l, ...patchA } : l)), logB];
    setDriverLogs(next);
    cacheSet('driverLogs', next);
    await queueWrite('driverLogs', { kind: 'patch', entryId: log.id, patch: patchA });
    await queueWrite('driverLogs', { kind: 'save', entry: logB });
    setEditingDriverLogId(null);
    return true;
  };
  // One-time clean-up for OLD logs that were closed with no ending odometer
  // (new logs now get theirs from Samsara). For each such log, take the START
  // odometer of the next log — same truck if the log has one on record, else the
  // same driver — and use it as this log's end. Never touches a log that already
  // has an ending odometer, and skips anything that would make the end lower
  // than the start. Filled-in values are flagged so they read as "from next
  // log's start" rather than as something recorded at the time.
  const missingEndOdometerFixes = () => {
    const num = (v) => { const n = parseFloat(v); return isNaN(n) ? null : n; };
    const sorted = driverLogs.slice().sort((a, b) => new Date(a.start) - new Date(b.start));
    const fixes = [];
    sorted.forEach((log) => {
      if (new Date(log.start) >= END_ODOMETER_FILL_CUTOFF) return; // only OLD logs — newer ones get theirs from Samsara
      if (!log.end || (log.odometerEnd !== undefined && log.odometerEnd !== null && String(log.odometerEnd).trim() !== '')) return;
      const startOdo = num(log.odometerStart);
      const later = sorted.filter((o) => o.id !== log.id && new Date(o.start) > new Date(log.start) && num(o.odometerStart) != null);
      const sameTruck = log.unit ? later.find((o) => o.unit === log.unit) : null;
      const next = sameTruck || later.find((o) => o.driver === log.driver);
      if (!next) return;
      const endOdo = num(next.odometerStart);
      if (startOdo != null && endOdo < startOdo) return;
      fixes.push({ log, endOdo, next, basis: sameTruck ? 'same truck' : 'same driver' });
    });
    return fixes;
  };
  // Runs by itself (admin sessions only) once the live logs have loaded: fills the
  // old blanks in one go, no buttons. Safe to repeat — a log that has been filled
  // no longer counts as missing, so a second run finds nothing to change.
  useEffect(() => {
    if (!isAdmin || !driverLogsLive || !isOnline) return;
    const fixes = missingEndOdometerFixes();
    if (fixes.length === 0) return;
    const patchById = {};
    fixes.forEach((f) => { patchById[f.log.id] = { odometerEnd: String(f.endOdo), odometerEndFromNextLog: true }; });
    const next = driverLogs.map((l) => (patchById[l.id] ? { ...l, ...patchById[l.id] } : l));
    setDriverLogs(next);
    cacheSet('driverLogs', next);
    Object.keys(patchById).forEach((id) => { queueWrite('driverLogs', { kind: 'patch', entryId: id, patch: patchById[id] }); });
  }, [isAdmin, driverLogsLive, isOnline, driverLogs.length]);
  const deleteDriverLog = async (logId) => {
    const log = driverLogs.find((l) => l.id === logId);
    flagDriverLogDayChanged(logId);
    await deleteOneDriverLog(logId);
    setEditingDriverLogId(null);
    if (log) await checkLogBookMismatch(log.driver, localDateStr(new Date(log.start)), null);
  };
  // Removes every log on file for a driver entirely — for cleaning up
  // test data, or someone who's genuinely gone and shouldn't keep
  // showing up in the Log Book. Documents are shared company-wide (they
  // belong to the truck, not the individual), so this only ever touches
  // logs, never documents.
  const removeDriverEntirely = async (driverName) => {
    const logsToRemove = driverLogs.filter((l) => l.driver === driverName);
    await Promise.all(logsToRemove.map((l) => deleteOneDriverLog(l.id)));
  };
  // For a status change that was genuinely missed in the moment — a real
  // break he took but forgot to log — admin needs to backfill it with
  // whatever time it actually happened, not "now".
  const addMissedStatusChange = async (logId, status, time, note) => {
    const change = { id: uid(), status, time: new Date(time).toISOString(), note: note || '' };
    const log = driverLogs.find((l) => l.id === logId);
    if (!log) return;
    flagDriverLogDayChanged(logId);
    const nextChanges = [...(log.statusChanges || []), change].sort((a, b) => new Date(a.time) - new Date(b.time));
    await patchOneDriverLog(logId, { statusChanges: nextChanges });
    await checkLogBookMismatch(log.driver, localDateStr(new Date(log.start)), { ...log, statusChanges: nextChanges });
  };
  const updateDriverStatusChange = async (logId, changeId, patch) => {
    const log = driverLogs.find((l) => l.id === logId);
    if (!log) return;
    flagDriverLogDayChanged(logId);
    // The closing Off Duty ("Ending shift") and the log's end are one moment —
    // moving one moves the other, so the log can't end on a different day than its last entry.
    const oldSorted = [...(log.statusChanges || [])].sort((a, b) => new Date(a.time) - new Date(b.time));
    const lastOld = oldSorted[oldSorted.length - 1];
    const wasClosing = !!(log.end && lastOld && lastOld.id === changeId && oldSorted.length > 1 && (lastOld.note === 'Ending shift' || Math.abs(new Date(lastOld.time) - new Date(log.end)) <= 60000));
    const nextChanges = (log.statusChanges || [])
      .map((c) => (c.id === changeId ? { ...c, ...patch } : c))
      .sort((a, b) => new Date(a.time) - new Date(b.time));
    const logPatch = { statusChanges: nextChanges };
    if (wasClosing && patch.time && nextChanges[nextChanges.length - 1].id === changeId) logPatch.end = new Date(patch.time).toISOString();
    await patchOneDriverLog(logId, logPatch);
    await checkLogBookMismatch(log.driver, localDateStr(new Date(log.start)), { ...log, ...logPatch });
  };
  const removeDriverStatusChange = async (logId, changeId) => {
    const log = driverLogs.find((l) => l.id === logId);
    if (!log) return;
    flagDriverLogDayChanged(logId);
    const nextChanges = (log.statusChanges || []).filter((c) => c.id !== changeId);
    await patchOneDriverLog(logId, { statusChanges: nextChanges });
    await checkLogBookMismatch(log.driver, localDateStr(new Date(log.start)), { ...log, statusChanges: nextChanges });
  };

  // ---- Camp iPad: sign-out bar and automatic sign-out ----
  // 2 minutes with no touch signs the person out; once they've clocked in or
  // out it drops to 20 seconds, so the tablet is free for the next person.
  const campClockKey = currentMechanic ? [productionShifts.some((x) => x.employee === currentMechanic && !x.end), !!openDriverLog, timesheets.filter((e) => e.mechanic === currentMechanic && !e.clockOut).length].join('|') : '';
  const campStateRef = useRef({ user: null, key: '', since: 0, quick: false });
  useEffect(() => {
    const st = campStateRef.current;
    if (st.user !== currentMechanic) { campStateRef.current = { user: currentMechanic, key: campClockKey, since: Date.now(), quick: false }; return; }
    if (st.key !== campClockKey) {
      st.key = campClockKey;
      if (Date.now() - st.since > 1500) st.quick = true; // a real clock in / out, not data still loading
    }
  }, [currentMechanic, campClockKey]);
  useEffect(() => {
    if (!currentMechanic || !isCampIpad() || window.__viewAs) return undefined;
    let last = Date.now();
    let leaving = false;
    const signOutNow = async () => {
      if (leaving) return;
      leaving = true;
      try { localStorage.removeItem('sessionMechanic'); localStorage.removeItem('sessionLastActive'); } catch (e) { /* ignore */ }
      try { await firebase.auth().signOut(); } catch (e) { /* ignore */ }
      window.location.reload(); // clean slate for the next person
    };
    const bar = document.createElement('div');
    bar.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99999;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 16px calc(10px + env(safe-area-inset-bottom));background:#1B1F19;border-top:2px solid #7FA37F;color:#E8E6DF;font-family:Inter,-apple-system,BlinkMacSystemFont,sans-serif;font-size:14px;';
    const label = document.createElement('span');
    const btn = document.createElement('button');
    btn.textContent = 'Done — sign out';
    btn.style.cssText = 'flex-shrink:0;font-family:inherit;background:#7FA37F;color:#1B1F19;font-weight:700;border:none;border-radius:10px;padding:12px 18px;font-size:15px;text-transform:uppercase;letter-spacing:0.04em;';
    btn.addEventListener('click', (e) => { e.stopPropagation(); signOutNow(); });
    bar.appendChild(label); bar.appendChild(btn);
    document.body.appendChild(bar);
    const prevPad = document.body.style.paddingBottom;
    document.body.style.paddingBottom = '70px';
    const touch = () => { last = Date.now(); };
    const evs = ['pointerdown', 'keydown', 'touchstart', 'scroll', 'input'];
    evs.forEach((ev) => document.addEventListener(ev, touch, true));
    const tick = () => {
      const limit = campStateRef.current.quick ? 20 : 120;
      const left = Math.ceil(limit - (Date.now() - last) / 1000);
      const quick = campStateRef.current.quick;
      label.textContent = '🏕️ ' + currentMechanic + (left <= 30
        ? (quick ? ' — saved. Signing out in ' : ' — signing out in ') + Math.max(left, 0) + 's (touch the screen to stay)'
        : ' — signed in on the camp iPad');
      if (left <= 0) signOutNow();
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => {
      clearInterval(timer);
      evs.forEach((ev) => document.removeEventListener(ev, touch, true));
      bar.remove();
      document.body.style.paddingBottom = prevPad;
    };
  }, [currentMechanic]);

  // No board access: any work order screen goes to the person's own time clock.
  useEffect(() => {
    if (!accessKnown || (window.__viewAs && viewAsExample)) return;
    if (!['dashboard', 'units', 'unit', 'order', 'machines'].includes(screen) || hasBoardAccess(currentMechanic)) return;
    setScreen(usesShiftScreen(jobTypeFor(currentMechanic)) ? 'shift' : 'timeclock');
  }, [screen, currentMechanic, boardAccess, admins, accessKnown, canBoard]);

  // Camp iPad is timesheets only: anything else (maps, work orders, safety...) bounces
  // back to the person's own time screen.
  useEffect(() => {
    if (!isLowData() || !currentMechanic || window.__viewAs) return;
    const campHome = usesShiftScreen(jobTypeFor(currentMechanic)) ? 'shift' : 'timeclock';
    const allowed = ['login', 'shift', 'timeclock', 'myTimesheets'];
    if (isAdmin) allowed.push('settings');
    if (!allowed.includes(screen)) setScreen(campHome);
  }, [screen, currentMechanic, admins]);

  // A driver edited a log: the log needs approving again, and so does that person's timesheet
  // for the same day (the two are checked against each other).
  const flagDriverLogDayChanged = (logId) => {
    if (isAdmin || isSafety || window.__viewAs) return;
    const log = driverLogs.find((l) => l.id === logId);
    if (!log || !log.start) return;
    const date = log.start.slice(0, 10);
    flagItemChanged('log', logId, date, 'Log edited');
    timesheets.filter((t) => t.mechanic === log.driver && t.date === date).forEach((t) => flagItemChanged('ts', t.id, date, 'Driver log edited'));
    productionShifts.filter((sh) => sh.employee === log.driver && sh.end && sh.start && localDateFromIso(sh.start) === date).forEach((sh) => flagItemChanged('prod', sh.id, date, 'Driver log edited'));
  };

  const persistBlocks = async (next) => {
    setBlocks(next);
    cacheSet('blocks', next);
    await queueWrite('blocks', { kind: 'setWhole', value: next });
  };
  const persistProductionSettings = async (next) => {
    setProductionSettings(next);
    cacheSet('productionSettings', next);
    await queueWrite('productionSettings', { kind: 'setWhole', value: next });
  };

  const openProductionShift = productionShifts.find((s) => s.employee === currentMechanic && !s.end);
  const checkingShift = shiftCheck.name === currentMechanic && !shiftCheck.done;

  // Machine hours start/stop come from Samsara automatically — at clock-in
  // (start) and clock-out (stop). Only for machine types that actually have
  // the hours fields on the shift screen. Anything the operator types
  // themselves always wins: typing clears the "auto" flag, and an auto value
  // is never written over a hand-entered one.
  const usesMachineHours = (machine) => {
    const t = machineType(machine, unitTypes);
    return !!t && t !== 'crawler' && t !== 'grader' && t !== 'winch' && t !== 'fuel';
  };
  // Always-current view of the shift list for background updates that
  // finish after the screen has moved on (a stale copy would clobber edits).
  const productionShiftsRef = useRef([]);
  productionShiftsRef.current = productionShifts;
  // Asks the backend for Samsara's reading right now (so start/stop aren't
  // up to 15 minutes behind the periodic poll). Falls back to the last
  // saved reading if there's no signal or the backend can't be reached.
  const fetchFreshEngineHours = async (unit, timeoutMs = 4000) => {
    const cached = samsaraHoursFor(unit);
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      const res = await fetch(CLOUD_FUNCTION_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: APP_SECRET, mode: 'engineHoursNow' }),
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (!res.ok) return cached;
      const data = await res.json();
      const h = data && data.hours ? data.hours[slugForUnit(unit)] : undefined;
      return typeof h === 'number' ? h : cached;
    } catch (e) {
      return cached;
    }
  };

  // Never create a second open shift: look for one on this phone, in unsent changes, and (quickly)
  // on the server before clocking in. Quick switches (Switch Machine / Switch Block) skip this.
  const startingProdRef = useRef(false);
  const findExistingOpenProduction = async (name) => {
    const poolOf = (extra) => {
      let pending = [];
      try { pending = loadPendingWrites().filter((op) => op.collection === 'productionShifts' && op.kind === 'save' && op.entry).map((op) => op.entry); } catch (e) { /* ignore */ }
      const known = new Set(productionShifts.map((x) => x.id));
      return applyPendingWrites('productionShifts', [...productionShifts, ...pending.filter((e) => !known.has(e.id)), ...(extra || [])]).filter((x) => x && x.employee === name);
    };
    const hit = (list) => list.filter((x) => !x.end).sort((a, b) => new Date(b.start) - new Date(a.start))[0] || null;
    const local = hit(poolOf());
    if (local) return local;
    if (navigator.onLine === false) return null;
    try {
      const fetched = await fetchPersonRecords('productionShiftRecords', 'employee', name, 2500);
      if (fetched.length) setProductionShifts((prev) => { const n = mergeFetchedRecords(prev, fetched, 'productionShifts', 'end'); if (n !== prev) cacheSet('productionShifts', n); return n; });
      return hit(applyPendingWrites('productionShifts', fetched).filter((x) => x.employee === name));
    } catch (e) {
      return null; // the server didn't answer in time — carry on, never block a clock-in on a weak signal
    }
  };
  const startProductionShift = async (machineOverride, link) => {
    if (link && link.groupId) return startProductionShiftInner(machineOverride, link);
    if (startingProdRef.current) return undefined;
    startingProdRef.current = true;
    try {
      const existing = await findExistingOpenProduction(currentMechanic);
      if (existing) {
        alert(`You're already clocked in since ${fmtDate(existing.start)} ${fmtTime(existing.start)} — nothing new was created.`);
        return undefined;
      }
      return await startProductionShiftInner(machineOverride, link);
    } finally {
      startingProdRef.current = false;
    }
  };
  const startProductionShiftInner = async (machineOverride, link) => {
    const entry = {
      id: uid(),
      employee: currentMechanic,
      employeeRole: roleFor(currentMechanic),
      machine: machineOverride || assignedUnitFor(currentMechanic),
      block: (link && link.block) || '',
      start: new Date().toISOString(),
      end: null,
      startHours: '',
      endHours: '',
      spruce: '',
      aspen: '',
      trees: '',
      loadCount: '',
      topPileCount: '',
      fuelLog: {},
      extraTasks: [],
      notes: '',
      downtimeLog: [],
    };
    // Quick switch: this stretch belongs to the same day's timesheet as the one it follows.
    if (link && link.groupId) { entry.groupId = link.groupId; entry.switchedFrom = link.switchedFrom || ''; if (link.switchedFromBlock) entry.switchedFromBlock = link.switchedFromBlock; }
    // Start hours: the last saved Samsara reading goes in right away (so
    // clocking in is never slowed down), then a fresh reading replaces it a
    // moment later — unless the operator has already typed their own.
    if (usesMachineHours(entry.machine)) {
      const cachedStart = samsaraHoursFor(entry.machine);
      if (cachedStart !== '') {
        entry.startHours = String(cachedStart);
        entry.startHoursAuto = true;
      }
    }
    await saveOneProductionShift(entry);
    if (usesMachineHours(entry.machine)) {
      (async () => {
        const fresh = await fetchFreshEngineHours(entry.machine, 25000);
        if (fresh === '') return;
        const live = productionShiftsRef.current.find((x) => x.id === entry.id);
        if (!live || live.end) return;
        const untouched = live.startHoursAuto || live.startHours === '' || live.startHours == null;
        if (!untouched || String(live.startHours) === String(fresh)) return;
        const patch = { startHours: String(fresh), startHoursAuto: true };
        setProductionShifts((prev) => prev.map((x) => (x.id === entry.id ? { ...x, ...patch } : x)));
        await queueWrite('productionShifts', { kind: 'patch', entryId: entry.id, patch });
      })();
    }
    if (TRACK_ELIGIBLE_TYPES.includes(machineType(entry.machine, unitTypes))) {
      await startMachineTrack('productionShift', entry.id, entry.machine, currentMechanic);
    }
  };

  const patchOpenProductionShift = async (patch) => {
    if (!openProductionShift) return;
    await patchOneProductionShift(openProductionShift.id, patch);
  };

  // Today's stretches of one shift (machine and block switches share a groupId).
  const dayStretches = (shift) => (!shift ? [] : [shift, ...productionShifts.filter((x) => shift.groupId && x.groupId === shift.groupId && x.id !== shift.id && x.employee === shift.employee)]);
  const needsExtraAnswer = (shift) => dayStretches(shift).some((x) => EXTRA_ASK_TYPES.includes(machineType(x.machine, unitTypes)));
  const dayExtraTasks = (shift) => dayStretches(shift).flatMap((x) => x.extraTasks || []);
  const attemptProductionClockOut = async () => {
    if (!openProductionShift) return;
    const shiftType = machineType(openProductionShift.machine, unitTypes);
    if (shiftType === 'grader') {
      const worked = Math.max(0, (Date.now() - new Date(openProductionShift.start)) / 3600000 - shiftBreakHours(openProductionShift, new Date().toISOString()));
      const bad = graderMismatch(openProductionShift.graderBlocks || [], worked);
      if (bad) { alert(bad); return; }
    } else if (shiftType !== 'fuel' && shiftType !== 'winch' && !openProductionShift.block) {
      alert('Select or add a block number before clocking out.');
      return;
    }
    // Clock-out is held until the production numbers are in. A typed 0 counts.
    const blank = blankProductionFields(openProductionShift, unitTypes);
    if (blank.length) { alert(productionNumbersMessage(blank)); return; }
    if (!(await checkClockInMatchesLog(openProductionShift))) return;
    setShowProductionClockOutReview(true);
  };
  // WT1: the clock-in has to be within 15 minutes of when the driver log shows the day starting.
  // Blocks the clock-out and offers a one-tap fix. Clock-out time isn't compared.
  const checkClockInMatchesLog = async (shift) => {
    const logIso = winchLogMismatch(shift, driverLogs);
    if (!logIso) return true;
    const ok = window.confirm(`Your clock-in (${fmtTime(shift.start)}) doesn't match your driver log (${fmtTime(logIso)}). They have to be within ${LOG_MATCH_MINUTES} minutes of each other.\n\nPress OK to change your clock-in to ${fmtTime(logIso)}, then clock out again. Or press Cancel and fix your driver log.`);
    if (ok) await patchOneProductionShift(shift.id, { start: logIso });
    return false;
  };

  // Stop hours at clock-out, unless the operator typed their own. Clocking
  // out is never held up waiting on the network (on weak signal that wait
  // used to time out and leave the stop hours blank): the last saved Samsara
  // reading goes in right away, and a fresh reading replaces it a moment
  // later — retrying once if the first try fails.
  const autoEndHoursPatch = async (shift) => {
    if (!shift || !usesMachineHours(shift.machine)) return {};
    const typed = shift.endHours !== '' && shift.endHours != null && !shift.endHoursAuto;
    if (typed) return {};
    const h = samsaraHoursFor(shift.machine);
    return h === '' ? {} : { endHours: String(h), endHoursAuto: true };
  };
  const refreshEndHoursInBackground = (shiftId, machine) => {
    if (!usesMachineHours(machine)) return;
    const attempt = async (retriesLeft) => {
      const live0 = productionShiftsRef.current.find((x) => x.id === shiftId);
      if (live0 && live0.endHours !== '' && live0.endHours != null && !live0.endHoursAuto) return; // operator typed their own
      const fresh = await fetchFreshEngineHours(machine, 25000);
      const live = productionShiftsRef.current.find((x) => x.id === shiftId);
      if (!live) return;
      const untouched = live.endHoursAuto || live.endHours === '' || live.endHours == null;
      if (!untouched) return;
      if (fresh === '') {
        if (retriesLeft > 0) setTimeout(() => attempt(retriesLeft - 1), 15000);
        return;
      }
      if (String(live.endHours) === String(fresh)) return;
      const patch = { endHours: String(fresh), endHoursAuto: true };
      setProductionShifts((prev) => prev.map((x) => (x.id === shiftId ? { ...x, ...patch } : x)));
      await queueWrite('productionShifts', { kind: 'patch', entryId: shiftId, patch });
    };
    attempt(2);
  };

  const confirmProductionClockOut = async (signatureDataUrl, endOverride, extraFields) => {
    const endIso = endOverride || new Date().toISOString();
    const signedIso = new Date().toISOString();
    // A back-dated clock-out ("forgot to clock out yesterday") can't use
    // today's reading — hours stay as typed in that case.
    const hoursPatch = endOverride ? {} : await autoEndHoursPatch(openProductionShift);
    await patchOpenProductionShift({ ...shiftCapPatch(openProductionShift, endIso, productionShifts), signature: signatureDataUrl, signedAt: signedIso, ...hoursPatch, ...(extraFields || {}) });
    // Earlier stretches of the same day (quick switches) get this same signature, so the whole day is signed.
    if (openProductionShift && openProductionShift.groupId) {
      const gid = openProductionShift.groupId;
      const earlier = productionShifts.filter((x) => x.groupId === gid && x.id !== openProductionShift.id && x.employee === openProductionShift.employee && !x.signature);
      for (const x of earlier) await patchOneProductionShift(x.id, { signature: signatureDataUrl, signedAt: signedIso });
    }
    if (!endOverride && openProductionShift) refreshEndHoursInBackground(openProductionShift.id, openProductionShift.machine);
    if (openProductionShift && TRACK_ELIGIBLE_TYPES.includes(machineType(openProductionShift.machine, unitTypes))) {
      await endMachineTrack('productionShift', openProductionShift.id);
    }
    setShowProductionClockOutReview(false);
    setTodaysJobChoice(null);
  };

  // Switching to a unit of the same machine type (e.g. one buncher to
  // another) just relabels the current shift — same kind of work, no
  // reason to split the numbers. A genuinely different kind of machine
  // finalizes the current shift (through the normal review/signature
  // step, so nothing about that machine's numbers gets skipped) and opens
  // a fresh one, so each machine's production stays cleanly separated
  // instead of one shift's tallies mixing work from two different jobs.
  // QUICK SWITCH (used by the Switch Machine button): ends this machine's stretch and starts the next
  // one at once — no signature, no review. All of a day's stretches share a groupId so they read as one
  // timesheet, while each keeps its own machine, block, hours, tallies and GPS track. The operator signs
  // once at final clock-out (confirmProductionClockOut copies that signature onto every stretch).
  const quickSwitchMachine = async (newMachine) => {
    const cur = openProductionShift;
    setShowSwitchMachine(false);
    if (!cur || !newMachine || newMachine === cur.machine) return;
    const switchIso = new Date().toISOString();
    const groupId = cur.groupId || cur.id;
    const hoursPatch = await autoEndHoursPatch(cur);
    await patchOneProductionShift(cur.id, { ...shiftCapPatch(cur, switchIso, productionShifts), groupId, switchedTo: newMachine, ...hoursPatch });
    refreshEndHoursInBackground(cur.id, cur.machine);
    if (TRACK_ELIGIBLE_TYPES.includes(machineType(cur.machine, unitTypes))) {
      await endMachineTrack('productionShift', cur.id);
    }
    setTodaysJobChoice(newMachine);
    // Each machine picks its own block (machines can be in completely different places), so it starts blank.
    await startProductionShift(newMachine, { groupId, block: '', switchedFrom: cur.machine });
  };
  // SWITCH BLOCK: same machine, new block. Ends this block's stretch (machine hours, counts so far stay with
  // it) and starts a new stretch on the same day's timesheet with its own hours, trees, loads and piles.
  const quickSwitchBlock = async (newBlockRaw) => {
    const cur = openProductionShift;
    const newBlock = (newBlockRaw || '').trim();
    setShowSwitchBlock(false);
    setNewSwitchBlockText('');
    if (!cur || !newBlock || newBlock === cur.block) return;
    if (!cur.block) { alert('Pick this block first, then switch to the next one.'); return; }
    const switchIso = new Date().toISOString();
    const groupId = cur.groupId || cur.id;
    const hoursPatch = await autoEndHoursPatch(cur);
    await patchOneProductionShift(cur.id, { ...shiftCapPatch(cur, switchIso, productionShifts), groupId, switchedToBlock: newBlock, ...hoursPatch });
    refreshEndHoursInBackground(cur.id, cur.machine);
    if (TRACK_ELIGIBLE_TYPES.includes(machineType(cur.machine, unitTypes))) {
      await endMachineTrack('productionShift', cur.id);
    }
    if (!(blocks || []).includes(newBlock)) { try { await addBlock(newBlock); } catch (e) { /* the block still saves on the shift */ } }
    await startProductionShift(cur.machine, { groupId, block: newBlock, switchedFromBlock: cur.block, switchedFrom: '' });
  };
  const requestMachineSwitch = (newMachine) => {
    if (!openProductionShift || !newMachine || newMachine === openProductionShift.machine) {
      setShowSwitchMachine(false);
      return;
    }
    const currentType = machineType(openProductionShift.machine, unitTypes);
    const newType = machineType(newMachine, unitTypes);
    setShowSwitchMachine(false);
    if (currentType === newType) {
      const relabel = { machine: newMachine };
      if (openProductionShift.startHoursAuto || !openProductionShift.startHours) {
        const h = usesMachineHours(newMachine) ? samsaraHoursFor(newMachine) : '';
        relabel.startHours = h === '' ? '' : String(h);
        relabel.startHoursAuto = h !== '';
      }
      patchOpenProductionShift(relabel);
      return;
    }
    const shiftType = currentType;
    if (shiftType !== 'fuel' && shiftType !== 'winch' && !openProductionShift.block) {
      alert('Select or add a block number for the current machine before switching — that finalizes its numbers first.');
      return;
    }
    setPendingSwitchMachine(newMachine);
    setShowProductionClockOutReview(true);
  };
  const confirmMachineSwitch = async (signatureDataUrl) => {
    const newMachine = pendingSwitchMachine;
    const switchIso = new Date().toISOString();
    const hoursPatch = await autoEndHoursPatch(openProductionShift);
    await patchOpenProductionShift({ ...shiftCapPatch(openProductionShift, switchIso, productionShifts), signature: signatureDataUrl, signedAt: switchIso, ...hoursPatch });
    if (openProductionShift) refreshEndHoursInBackground(openProductionShift.id, openProductionShift.machine);
    if (openProductionShift && TRACK_ELIGIBLE_TYPES.includes(machineType(openProductionShift.machine, unitTypes))) {
      await endMachineTrack('productionShift', openProductionShift.id);
    }
    setShowProductionClockOutReview(false);
    setPendingSwitchMachine(null);
    setTodaysJobChoice(newMachine);
    await startProductionShift(newMachine);
  };

  const addExtraTask = async (desc, hours) => {
    if (!openProductionShift || !desc.trim() || !parseFloat(hours)) return;
    const next = [...(openProductionShift.extraTasks || []), { id: uid(), desc: desc.trim(), hours: parseFloat(hours) }];
    await patchOpenProductionShift({ extraTasks: next });
  };
  const editExtraTask = async (task) => {
    if (!openProductionShift) return;
    await patchOpenProductionShift({ extraTasks: (openProductionShift.extraTasks || []).map((t) => (t.id === task.id ? task : t)) });
  };

  const removeExtraTask = async (taskId) => {
    if (!openProductionShift) return;
    await patchOpenProductionShift({ extraTasks: (openProductionShift.extraTasks || []).filter((t) => t.id !== taskId) });
  };

  const [downtimeActionPending, setDowntimeActionPending] = useState(false);

  // Machine hours straight from Samsara (what the backend last polled into
  // samsaraDiagnostics) — blank if that unit has no reading yet, so a work
  // order never gets a made-up number.
  const samsaraHoursFor = (unit) => {
    const d = samsaraDiagnostics[slugForUnit(unit)];
    const h = d && d.hours != null ? parseFloat(d.hours) : NaN;
    return isNaN(h) ? '' : Math.round(h * 10) / 10;
  };
  // Everyone on the mechanic side except the person reporting.
  const mechanicsToNotify = () => mechanics.filter((m) => m && m !== currentMechanic && jobTypeFor(m) === 'mechanic');
  // Same note shape (and Spanish->English handling) as addNote.
  const buildNote = async (text, type) => {
    const note = { id: uid(), author: currentMechanic, text, ts: new Date().toISOString(), type: type || 'note' };
    if (lang === 'es') {
      const translated = await translateText(text);
      if (translated) {
        note.originalText = text;
        note.originalLang = 'es';
        note.text = translated;
      }
    }
    return note;
  };

  const startDowntime = async (reason) => {
    if (!openProductionShift || !reason.trim()) return;
    setDowntimeActionPending(true);
    try {
      const orderId = uid();
      const entry = { id: uid(), reason: reason.trim(), start: new Date().toISOString(), end: null, orderId };
      await patchOpenProductionShift({ downtimeLog: [...(openProductionShift.downtimeLog || []), entry] });
      // Also creates a real Open work order on the board, tagged to the
      // machine, so it doesn't just sit as a log entry nobody sees.
      if (!units.includes(openProductionShift.machine)) {
        await persistMeta(mechanics, [...units, openProductionShift.machine]);
      }
      const order = {
        id: orderId,
        unit: openProductionShift.machine,
        description: await buildLocalizedField('⚠ Downtime: ' + reason.trim(), lang),
        workedOnBy: [],
        hours: samsaraHoursFor(openProductionShift.machine),
        dueDate: '',
        dateCreated: localDateStr(),
        status: 'Open',
        notes: [],
        createdBy: currentMechanic,
        media: [],
        downtime: true,
      };
      await saveOneOrder(order);
      const shortReason = reason.trim().length > 120 ? reason.trim().slice(0, 117) + '…' : reason.trim();
      notifyPeople(mechanicsToNotify(), `⚠ Machine down — ${openProductionShift.machine}`, `${currentMechanic}: ${shortReason}`);
    } finally {
      setDowntimeActionPending(false);
    }
  };
  // Closes out whichever downtime entry is still open (no end time yet) —
  // same "one active thing at a time" shape as startLunch/endLunch.
  // fixInfo = { fixed: true, whatFixed, fixedBy: [names] } closes the work
  // order that was opened when downtime was reported (status Done, who
  // fixed it, a note saying what was fixed, and current Samsara machine
  // hours). { fixed: false } just ends the downtime and leaves the work
  // order open for the mechanics, with a note that the machine is running.
  const endDowntime = async (fixInfo) => {
    if (!openProductionShift) return;
    const log = openProductionShift.downtimeLog || [];
    const openIndex = log.findIndex((d) => !d.end);
    if (openIndex === -1) return;
    const fix = fixInfo && fixInfo.fixed ? fixInfo : { fixed: false };
    setDowntimeActionPending(true);
    try {
      const endIso = new Date().toISOString();
      const entry = log[openIndex];
      const machine = openProductionShift.machine;
      const nextLog = log.map((d, i) => (i === openIndex
        ? { ...d, end: endIso, fixed: fix.fixed, ...(fix.fixed ? { whatFixed: fix.whatFixed, fixedBy: fix.fixedBy } : {}) }
        : d));
      await patchOpenProductionShift({ downtimeLog: nextLog });

      const hrs = samsaraHoursFor(machine);
      const existing = entry.orderId ? await getOrder(entry.orderId) : null;
      if (fix.fixed) {
        const noteText = `Fixed: ${fix.whatFixed} — by ${fix.fixedBy.join(', ')}. Machine back up ${fmtTime(endIso)}.`;
        const note = await buildNote(noteText, 'fix');
        if (existing) {
          const crew = [...(existing.workedOnBy || [])];
          fix.fixedBy.forEach((n) => { if (!crew.includes(n)) crew.push(n); });
          await patchOneOrder(existing.id, {
            status: 'Done',
            hours: hrs !== '' ? hrs : (existing.hours || ''),
            workedOnBy: crew,
            notes: [...(existing.notes || []), note],
            completedAt: endIso,
          });
        } else {
          // Older downtime entries (before orders were linked) or an order
          // that isn't loaded on this phone — record a finished work order.
          await saveOneOrder({
            id: uid(),
            unit: machine,
            description: await buildLocalizedField('⚠ Downtime: ' + (entry.reason || ''), lang),
            workedOnBy: fix.fixedBy,
            hours: hrs,
            dueDate: '',
            dateCreated: localDateStr(new Date(entry.start)),
            status: 'Done',
            notes: [note],
            createdBy: currentMechanic,
            media: [],
            downtime: true,
            completedAt: endIso,
          });
        }
      } else if (existing) {
        const note = await buildNote(`Machine back up ${fmtTime(endIso)} — not marked fixed, still needs a mechanic to follow up.`, 'note');
        await patchOneOrder(existing.id, { notes: [...(existing.notes || []), note] });
      }
    } finally {
      setDowntimeActionPending(false);
    }
  };

  // Non-urgent problem an operator notices: opens an Open work order on the
  // board and pushes a notification to the mechanics. Does NOT start a
  // downtime clock or mark the machine down.
  const reportDeficiency = async (text, photos) => {
    if (!openProductionShift || !text.trim()) return;
    const machine = openProductionShift.machine;
    if (!units.includes(machine)) {
      await persistMeta(mechanics, [...units, machine]);
    }
    const now = new Date().toISOString();
    const order = {
      id: uid(),
      unit: machine,
      description: await buildLocalizedField('🔧 Deficiency: ' + text.trim(), lang),
      workedOnBy: [],
      hours: samsaraHoursFor(machine),
      dueDate: '',
      dateCreated: localDateStr(),
      status: 'Open',
      notes: [],
      createdBy: currentMechanic,
      media: (photos || []).map((dataUrl) => ({ id: uid(), dataUrl, author: currentMechanic, ts: now })),
      deficiency: true,
    };
    await saveOneOrder(order);
    const short = text.trim().length > 120 ? text.trim().slice(0, 117) + '…' : text.trim();
    notifyPeople(mechanicsToNotify(), `🔧 Deficiency — ${machine}`, `${currentMechanic}: ${short}`);
  };

  const addBlock = async (name) => {
    const trimmed = name.trim();
    if (!trimmed || blocks.includes(trimmed)) return;
    await persistBlocks([...blocks, trimmed]);
  };
  RECEIPT_ADMIN = admins.includes(currentMechanic) ? { list: receipts, who: currentMechanic } : { list: [], who: '' };
  MECHANIC_CREW = (mechanics || []).filter((m) => m && jobTypeFor(m) === 'mechanic').sort((a, b) => a.localeCompare(b));
  const updateProductionShift = async (id, patch) => {
    if (patch && !isAdmin && (patch.start !== undefined || patch.end !== undefined)) {
      const prev0 = productionShifts.find((x) => x.id === id);
      if (prev0 && shiftIsCapped(prev0.machine)) {
        const merged = { ...prev0, ...patch };
        const changed = String(merged.start) !== String(prev0.start) || String(merged.end) !== String(prev0.end);
        if (changed && shiftRawHours(merged) > SHIFT_MAX_HOURS) {
          alert(`Timesheets can't go over ${SHIFT_MAX_HOURS} hours. Check the start and end times.`);
          return;
        }
      }
    }
    if (patch && patch.downtimeLog) {
      const prevShift = productionShifts.find((x) => x.id === id) || {};
      const prevLog = prevShift.downtimeLog || [];
      const machine = prevShift.machine;
      const who = prevShift.employee || currentMechanic;
      const nextLog = [];
      for (const d0 of patch.downtimeLog) {
        let d = d0;
        if (!d.orderId && machine) {
          const oid = uid();
          d = { ...d, orderId: oid };
          const done = d.fixed === true && !!d.end;
          const notes0 = [];
          if (d.end) notes0.push(await buildNote(done ? `Fixed: ${d.whatFixed} — by ${(d.fixedBy || []).join(', ')}. Machine back up ${fmtTime(d.end)}.` : `Machine back up ${fmtTime(d.end)} — not marked fixed, still needs a mechanic to follow up.`, done ? 'fix' : 'note'));
          await saveOneOrder({
            id: oid, unit: machine,
            description: await buildLocalizedField('⚠ Downtime: ' + d.reason, lang),
            workedOnBy: done ? d.fixedBy : [], hours: '', dueDate: '',
            dateCreated: localDateFromIso(prevShift.start || prevShift.end) || localDateStr(),
            status: done ? 'Done' : 'Open', notes: notes0, createdBy: who, media: [], downtime: true,
            ...(done ? { completedAt: d.end } : {}),
          });
          const shortReason = d.reason.length > 120 ? d.reason.slice(0, 117) + '…' : d.reason;
          notifyPeople(mechanicsToNotify(), `⚠ Machine was down — ${machine}`, `${who}: ${shortReason}`);
        } else if (d.orderId) {
          const was = prevLog.find((x) => x.id === d.id);
          const o = await getOrder(d.orderId);
          const op = {};
          if (was && was.reason !== d.reason) op.description = await buildLocalizedField('⚠ Downtime: ' + d.reason, lang);
          if (o && d.fixed === true && d.end && o.status !== 'Done') {
            const crew = [...(o.workedOnBy || [])];
            (d.fixedBy || []).forEach((n) => { if (!crew.includes(n)) crew.push(n); });
            op.status = 'Done'; op.workedOnBy = crew; op.completedAt = d.end;
            op.notes = [...(o.notes || []), await buildNote(`Fixed: ${d.whatFixed} — by ${(d.fixedBy || []).join(', ')}. Machine back up ${fmtTime(d.end)}.`, 'fix')];
          }
          if (Object.keys(op).length) await patchOneOrder(d.orderId, op);
        }
        nextLog.push(d);
      }
      // A removed downtime takes its repair job with it, but only if nobody has touched that job yet.
      for (const was of prevLog) {
        if (was.orderId && !nextLog.some((x) => x.id === was.id)) {
          const o = await getOrder(was.orderId, true);
          if (o && o.status === 'Open' && !(o.notes || []).length && !(o.workedOnBy || []).length && !o.hours) await deleteOneOrder(o.id);
        }
      }
      patch = { ...patch, downtimeLog: nextLog };
    }
    await patchOneProductionShift(id, patch);
    setEditingShiftId(null);
  };
  const deleteProductionShift = async (id) => {
    await deleteOneProductionShift(id);
    setEditingShiftId(null);
  };

  // Someone being removed can't clock out any more, so their open shifts are closed here.
  // Asked straight from the database: an old open shift may not be loaded on this device.
  // Open 16 hours or less: ends now. Longer than that was forgotten: ends where it started
  // (no hours), so nobody gets paid for days. Either way it goes to approval and can be edited.
  const clockOutRemoved = async (name) => {
    const db = firebase.database();
    const now = new Date();
    const endFor = (start) => (now - new Date(start) <= 16 * 3600 * 1000 ? now.toISOString() : start);
    try {
      for (const [path, field, startKey, endKey] of [
        ['timesheetEntries', 'mechanic', 'clockIn', 'clockOut'],
        ['productionShiftRecords', 'employee', 'start', 'end'],
      ]) {
        const snap = await withTimeout(db.ref(path).orderByChild(field).equalTo(name).once('value'), 15000);
        for (const [id, rec] of Object.entries(snap.val() || {})) {
          if (!rec[startKey] || rec[endKey] || rec.dayType) continue;
          const end = endFor(rec[startKey]);
          const patch = { [endKey]: end };
          if (rec.lunchStart && !rec.lunchEnd) patch.lunchEnd = end === rec[startKey] ? rec.lunchStart : end;
          await withTimeout(db.ref(path + '/' + id).update(patch), 15000);
          if (path === 'productionShiftRecords') await closeOpenTrackForShift(id, end);
        }
      }
    } catch (e) {
      alert(name + " was removed, but their clock couldn't be checked. Look under Clocked In Now.");
    }
  };

  const removeMechanic = async (name) => {
    // Only an admin can remove another admin. Removing someone only takes them
    // off the roster and ends their access — timesheets, production shifts,
    // driver log books and work orders are never touched.
    if (!isAdmin && admins.includes(name)) return;
    const nextMechanics = mechanics.filter((m) => m !== name);
    await persistMeta(nextMechanics, units);
    const nextPins = { ...pins };
    delete nextPins[name];
    await persistPins(nextPins);
    if (admins.includes(name)) {
      const nextAdmins = admins.filter((a) => a !== name);
      setAdmins(nextAdmins);
      await saveAdmins(nextAdmins);
    }
    // Also clear their role/job/machine so a future same-name re-invite
    // (a genuine possibility over the years) starts fresh rather than
    // silently inheriting whatever access this person used to have.
    const slug = slugForMechanic(name);
    await firebase.database().ref('roles/' + slug).remove().catch(() => {});
    await firebase.database().ref('unitAssignments/' + slug).remove().catch(() => {});
    await firebase.database().ref('boardAccess/' + slug).remove().catch(() => {});
    setShowRemoveConfirm(null);
    await clockOutRemoved(name);
  };

  const removeAllExceptSelf = async () => {
    const keep = [currentMechanic];
    await persistMeta(keep, units);
    await persistPins({ [currentMechanic]: pins[currentMechanic] });
    await saveAdmins(admins.filter((a) => a === currentMechanic));
    setAdmins(admins.filter((a) => a === currentMechanic));
    // Same cleanup as removeMechanic, for everyone being removed here too.
    await Promise.all(
      mechanics.filter((m) => m !== currentMechanic).map(async (m) => {
        const slug = slugForMechanic(m);
        await firebase.database().ref('roles/' + slug).remove().catch(() => {});
        await firebase.database().ref('unitAssignments/' + slug).remove().catch(() => {});
        await firebase.database().ref('boardAccess/' + slug).remove().catch(() => {});
        await clockOutRemoved(m);
      })
    );
    setShowRemoveAllConfirm(false);
  };


  // Saves are retried once automatically (a weak signal in the shop can make
  // a single attempt fail), and if it still fails, the person is told
  // directly rather than the app silently pretending it worked.
  const persistTimesheets = async (next) => {
    const check = await safeToOverwrite('timesheets', next);
    if (!check.ok) {
      alert(`Save blocked to protect existing data — this device only has ${check.nextCount} entries loaded, but the server has ${check.serverCount}. Close and fully reopen the app to sync everything, then try again.`);
      return;
    }
    setTimesheets(next);
    try {
      await saveTimesheets(next);
    } catch (e) {
      try {
        await new Promise((r) => setTimeout(r, 1500));
        await saveTimesheets(next);
      } catch (e2) {
        alert(t('saveFailedWarning'));
      }
    }
  };

  // Per-record equivalents — each one only ever touches its own entry's
  // own node, so two people saving at the same moment can never collide.
  // No safeToOverwrite guard needed here: that check existed specifically
  // to catch a stale FULL ARRAY about to overwrite newer data written by
  // someone else, which simply can't happen when every write is scoped to
  // one entry's own id.
  const saveOneTimesheetEntry = async (entry) => {
    if (entry) flagItemChanged('ts', entry.id, entry.date, 'Changed');
    setTimesheets((prev) => {
      const next = prev.some((t) => t.id === entry.id) ? prev.map((t) => (t.id === entry.id ? entry : t)) : [...prev, entry];
      cacheSet('timesheets', next);
      return next;
    });
    await queueWrite('timesheets', { kind: 'save', entry });
  };
  const patchOneTimesheetEntry = async (entryId, patch) => {
    { const prevE = timesheets.find((t) => t.id === entryId); if (prevE) flagItemChanged('ts', entryId, prevE.date, 'Changed'); }
    setTimesheets((prev) => {
      const next = prev.map((t) => (t.id === entryId ? { ...t, ...patch } : t));
      cacheSet('timesheets', next);
      return next;
    });
    await queueWrite('timesheets', { kind: 'patch', entryId, patch });
  };
  const deleteOneTimesheetEntry = async (entryId) => {
    { const prevE = timesheets.find((t) => t.id === entryId); if (prevE) flagItemChanged('ts', entryId, prevE.date, 'Changed'); }
    setTimesheets((prev) => {
      const next = prev.filter((t) => t.id !== entryId);
      cacheSet('timesheets', next);
      return next;
    });
    await queueWrite('timesheets', { kind: 'delete', entryId });
  };

  const todayStr = () => localDateStr();

  // "Clocked in now" only ever shows a time (e.g. "since 9:28 AM"), which
  // silently assumes the shift started today. A shift that never got
  // clocked out — a missed clock-out, an interrupted machine switch, a
  // dropped connection — stays "open" forever, and its old start time
  // then reads like it's from today, sometimes even later than the
  // current time, which is exactly what "showing into the future" looks
  // like: it's not actually in the future, it's stale by a day or more.
  // Anything not from today gets its date spelled out and a flag, so a
  // leftover open shift is obvious instead of mistaken for a live one.
  const sinceLabel = (iso) => {
    if (!iso) return '';
    if (localDateFromIso(iso) === todayStr()) return `since ${fmtTime(iso)}`;
    return `⚠ open since ${fmtDate(iso)} ${fmtTime(iso)} — never clocked out`;
  };

  // The "open" entry for the current mechanic today: clocked in but not yet clocked out.
  // Find the mechanic's most recent still-open shift, regardless of what
  // calendar date it is right now — a shift that started before midnight and
  // gets clocked out after midnight must still be findable.
  const openEntry = timesheets
    .filter((t) => t.mechanic === currentMechanic && !t.clockOut)
    .sort((a, b) => new Date(b.clockIn) - new Date(a.clockIn))[0];

  // Remember that this person has a shift open, so a locked/closed phone keeps them signed in for 24 hours
  // (instead of the usual window) and a night shift never asks for the PIN again before clock-out.
  useEffect(() => {
    try {
      if (window.__viewAs || !currentMechanic) return;
      if (openEntry || openProductionShift) localStorage.setItem('sessionOpenShift', currentMechanic);
      else if (shiftCheck.done && localStorage.getItem('sessionOpenShift') === currentMechanic) localStorage.removeItem('sessionOpenShift');
    } catch (e) { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentMechanic, !!openEntry, !!openProductionShift, shiftCheck.done]);

  // Phone apps (Android and iPhone): keep the app alive in the background — Android's "foreground
  // service" (a small ongoing notification) / iPhone's background location — so unsent changes
  // keep trying to send with the screen locked and go out as soon as signal returns. It runs while a
  // shift is open AND while anything is still waiting to send (so a clock-out made with no signal
  // still gets sent), and shuts itself off the moment everything has been sent. Every location
  // update also tries to send what's waiting. Does nothing in a browser.
  const keepAlivePending = pendingWriteCount > 0;
  useEffect(() => {
    const cap = window.Capacitor;
    if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return undefined;
    const shiftOpen = !!(currentMechanic && (openEntry || openProductionShift));
    if (window.__viewAs || !(shiftOpen || keepAlivePending)) return undefined;
    let plugin = null;
    try { plugin = cap.registerPlugin('BackgroundGeolocation'); } catch (e) { return undefined; }
    const ka = window.__keepAlive || (window.__keepAlive = {});
    let watcherId = null;
    let cancelled = false;
    const stop = () => {
      if (watcherId) { plugin.removeWatcher({ id: watcherId }).catch(() => {}); watcherId = null; }
      ka.running = false;
    };
    plugin.addWatcher(
      {
        backgroundTitle: 'Harder Work Orders',
        backgroundMessage: keepAlivePending ? 'Sending your timecard…' : 'Your shift is open. Keeping it saved.',
        requestPermissions: true,
        stale: false,
        distanceFilter: keepAlivePending ? 0 : 100,
      },
      (location, error) => {
        if (error) { ka.error = String(error.code || error.message || 'error'); return; }
        ka.lastWake = Date.now();
        if (loadPendingWrites().length > 0) {
          flushPendingWrites().then(() => setPendingWriteCount(loadPendingWrites().length)).catch(() => {});
        }
      }
    ).then((id) => {
      if (cancelled) { plugin.removeWatcher({ id }).catch(() => {}); return; }
      watcherId = id; ka.running = true; ka.error = '';
    }).catch((e) => { ka.running = false; ka.error = String((e && e.message) || e); });
    // Safety valve: if something in the queue can never send, don't leave the location on forever.
    const cap24 = (!shiftOpen && keepAlivePending) ? setTimeout(stop, 24 * 3600 * 1000) : null;
    return () => {
      cancelled = true;
      if (cap24) clearTimeout(cap24);
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentMechanic, !!openEntry, !!openProductionShift, keepAlivePending]);

  // Prompt to clock in once per login, only if they haven't clocked in today.
  // It waits for the timesheets to arrive first: asking before then made it
  // pop up for people who were already clocked in.
  // Mechanics only — production employees already get a clear "Not clocked
  // in" prompt right on their own Shift screen, no need to duplicate it here.
  // Admins are skipped too — Joe opening the work order board to check on
  // things isn't him starting a shift, so it shouldn't nag him to clock in.
  const clockPromptDone = useRef(null);
  useEffect(() => {
    if (!currentMechanic) { clockPromptDone.current = null; return; }
    if (!timesheetsReady || clockPromptDone.current === currentMechanic) return;
    clockPromptDone.current = currentMechanic;
    const today = todayStr();
    const workedToday = timesheets.some((t) => t.mechanic === currentMechanic && t.clockIn && localDateFromIso(t.clockIn) === today);
    if (!workedToday && !existingClockInFor(currentMechanic) && jobTypeFor(currentMechanic) === 'mechanic' && !isAdmin) {
      setShowClockInPrompt(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentMechanic, timesheetsReady]);

  const [timeClockActionPending, setTimeClockActionPending] = useState(false);

  // These buttons react to live data from Firebase, and on a weak signal
  // there's a real window where the screen briefly reverts to the old state
  // before the write actually lands — a repeat tap in that window can hit
  // the wrong button entirely (e.g. lands on Clock Out instead of End
  // Break). Locking the button the instant it's tapped closes that window.
  // Has this person already clocked in — either an entry the app can see, or
  // one saved on this device that hasn't reached the server yet? A device
  // that lost its saved list (weak signal, full storage) used to forget the
  // clock-in it had just made and offer "Clock in" again, one new entry per tap.
  // Looks at still-open entries only, so clocking out and straight back in works.
  // (Double taps are stopped by timeClockActionPending.)
  const existingClockInFor = (name) => {
    let pending = [];
    try { pending = loadPendingWrites().filter((op) => op.collection === 'timesheets' && op.kind === 'save' && op.entry); } catch (e) {}
    const known = new Set(timesheets.map((t) => t.id));
    const pool = [...timesheets, ...pending.map((op) => op.entry).filter((e) => !known.has(e.id))].filter((t) => t && t.mechanic === name && t.clockIn);
    const hit = pool
      .filter((t) => !t.clockOut)
      .sort((a, b) => new Date(b.clockIn) - new Date(a.clockIn))[0];
    return hit || null;
  };

  const clockIn = async () => {
    if (timeClockActionPending) return;
    const already = existingClockInFor(currentMechanic);
    if (already) {
      alert(`You're already clocked in since ${fmtTime(already.clockIn)} — nothing new was created.`);
      return;
    }
    setTimeClockActionPending(true);
    const entry = {
      id: uid(),
      mechanic: currentMechanic,
      date: todayStr(),
      clockIn: new Date().toISOString(),
      lunchStart: null,
      lunchEnd: null,
      skippedLunch: false,
      clockOut: null,
      jobs: [],
    };
    try {
      // Quick check with the server too, in case this phone's saved copy is behind.
      if (navigator.onLine !== false) {
        try {
          const fetched = await fetchPersonRecords('timesheetEntries', 'mechanic', currentMechanic, 2500);
          const open = applyPendingWrites('timesheets', fetched).find((x) => x.mechanic === currentMechanic && !x.clockOut);
          if (open) {
            setTimesheets((prev) => { const n = mergeFetchedRecords(prev, fetched, 'timesheets', 'clockOut'); if (n !== prev) cacheSet('timesheets', n); return n; });
            alert(`You're already clocked in since ${fmtDate(open.clockIn)} ${fmtTime(open.clockIn)} — nothing new was created.`);
            return;
          }
        } catch (e) { /* server too slow — carry on */ }
      }
      await saveOneTimesheetEntry(entry);
    } finally {
      setTimeClockActionPending(false);
    }
  };

  // Tapping Clock In with more than one unit/job in the list opens a popup; picking one
  // sets today's job and clocks in on it. Cook/day-rate picks just switch screens (they
  // have their own punch buttons).
  const pickUnitToday = async (value) => {
    setUnitPicker(false);
    setTodaysJobChoice(value);
    const jt = jobTypeForValue(value);
    if (jt === 'mechanic') { setScreen('dashboard'); await clockIn(); }
    else if (jt === 'production') { setScreen('shift'); await startProductionShift(value); }
    else setScreen('shift');
  };
  const unitPickerNode = unitPicker ? (
    <UnitPickerOverlay options={altOptionsFor(currentMechanic)} onPick={pickUnitToday} onCancel={() => setUnitPicker(false)} />
  ) : null;
  // Cook clock in/out: no lunch, no signature, no jobs — just punches. A
  // cook can punch in and out several times in one day.
  const cookClockIn = async () => {
    if (timeClockActionPending || openEntry) return;
    setTimeClockActionPending(true);
    try {
      await saveOneTimesheetEntry({
        id: uid(),
        mechanic: currentMechanic,
        date: todayStr(),
        clockIn: new Date().toISOString(),
        lunchStart: null,
        lunchEnd: null,
        skippedLunch: true,
        clockOut: null,
        jobs: [],
        jobType: 'cook',
      });
    } finally {
      setTimeClockActionPending(false);
    }
  };
  // Day-rate cooks: one entry per day (half / 3/4 / full) with a note.
  const saveCookDay = async (dateStr, dayType, notes) => {
    if (timeClockActionPending) return;
    if (!dateStr) { setCookMsg('Pick the day first.'); return; }
    if (dateStr > todayStr()) { setCookMsg("That day hasn't happened yet."); return; }
    if (isDayLocked(dateStr)) { setCookMsg('That day is locked (more than 7 days ago) — ask admin to add it.'); return; }
    setTimeClockActionPending(true);
    try {
      const existing = timesheets.find((t) => t.mechanic === currentMechanic && t.date === dateStr && t.dayType);
      const fields = { date: dateStr, dayType, notes: (notes || '').trim(), clockIn: cookNoonIso(dateStr), clockOut: cookNoonIso(dateStr) };
      if (existing) await patchOneTimesheetEntry(existing.id, fields);
      else await saveOneTimesheetEntry({ id: uid(), mechanic: currentMechanic, lunchStart: null, lunchEnd: null, skippedLunch: true, jobs: [], jobType: 'cook', ...fields });
      setCookMsg('Saved: ' + (COOK_DAY_TYPES.find((d) => d.key === dayType) || {}).label + ' for ' + fmtDate(dateStr));
      setCookNotes(null);
    } finally {
      setTimeClockActionPending(false);
    }
  };
  const cookClockOut = async (endIso) => {
    if (timeClockActionPending || !openEntry) return;
    setTimeClockActionPending(true);
    try {
      await patchOneTimesheetEntry(openEntry.id, { clockOut: endIso || new Date().toISOString(), skippedLunch: true });
      setCookFixOut('');
    } finally {
      setTimeClockActionPending(false);
    }
  };

  const startLunch = async () => {
    if (!openEntry || timeClockActionPending) return;
    setTimeClockActionPending(true);
    try {
      await patchOneTimesheetEntry(openEntry.id, { lunchStart: new Date().toISOString() });
    } finally {
      setTimeClockActionPending(false);
    }
  };

  const endLunch = async () => {
    if (!openEntry || timeClockActionPending) return;
    setTimeClockActionPending(true);
    try {
      await patchOneTimesheetEntry(openEntry.id, { lunchEnd: new Date().toISOString() });
    } finally {
      setTimeClockActionPending(false);
    }
  };

  const [pendingClockOutSkippedLunch, setPendingClockOutSkippedLunch] = useState(null);

  const clockOut = async (skippedLunch, signatureDataUrl, clockOutOverride) => {
    if (!openEntry) return;
    await patchOneTimesheetEntry(openEntry.id, {
      clockOut: clockOutOverride || new Date().toISOString(),
      skippedLunch: !!skippedLunch,
      signature: signatureDataUrl || null,
      signedAt: signatureDataUrl ? new Date().toISOString() : null,
    });
    setLunchPrompt(false);
    setPendingClockOutSkippedLunch(null);
    setTodaysJobChoice(null);
  };

  const attemptClockOut = async () => {
    if (!openEntry) return;
    // Same stale-state risk seen elsewhere — if the app was just reopened
    // and hasn't finished syncing yet, local state could still show the
    // break as missing even though it was genuinely recorded. A fresh,
    // direct read avoids incorrectly prompting in that case. This now
    // reads just this one entry's own node instead of the whole
    // collection — a smaller, faster, and more precise check than before.
    let effectiveEntry = openEntry;
    try {
      const snap = await withTimeout(firebase.database().ref('timesheetEntries/' + openEntry.id).once('value'), 2500);
      const fresh = snap.val();
      if (fresh) effectiveEntry = fresh;
    } catch (e) {
      // offline or similar — fall back to local state rather than blocking clock-out entirely
    }
    const hasLunch = effectiveEntry.lunchStart && effectiveEntry.lunchEnd;
    if (!hasLunch && !effectiveEntry.skippedLunch) {
      setLunchPrompt(true);
      return;
    }
    setPendingClockOutSkippedLunch(effectiveEntry.skippedLunch || false);
  };

  const addTimesheetJob = async (entryId, unit, hours, desc) => {
    const trimmedUnit = unit.trim();
    const parsedHours = parseFloat(hours);
    if (!trimmedUnit || !parsedHours || parsedHours <= 0) return;
    const entry = timesheets.find((t) => t.id === entryId);
    const currentJobs = (entry && entry.jobs) || [];
    await patchOneTimesheetEntry(entryId, { jobs: [...currentJobs, { id: uid(), unit: trimmedUnit, hours: parsedHours, desc: (desc || '').trim() }] });
  };

  const removeTimesheetJob = async (entryId, jobId) => {
    const entry = timesheets.find((t) => t.id === entryId);
    const currentJobs = (entry && entry.jobs) || [];
    await patchOneTimesheetEntry(entryId, { jobs: currentJobs.filter((j) => j.id !== jobId) });
  };

  const updateTimesheetEntry = async (entryId, patch) => {
    await patchOneTimesheetEntry(entryId, patch);
  };

  const deleteTimesheetEntry = async (entryId) => {
    await deleteOneTimesheetEntry(entryId);
  };

  // Adds a whole missed day — for when clock in/out was forgotten entirely,
  // so there's no existing entry to edit. mechanicName lets an admin add a
  // day on behalf of anyone; a mechanic adding their own just passes their
  // own name.
  const addManualEntry = async (mechanicName, date, clockInLocal, clockOutLocal, lunchStartLocal, lunchEndLocal, jobs) => {
    const entry = {
      id: uid(),
      mechanic: mechanicName,
      date,
      clockIn: clockInLocal ? new Date(clockInLocal).toISOString() : null,
      clockOut: clockOutLocal ? new Date(clockOutLocal).toISOString() : null,
      lunchStart: lunchStartLocal ? new Date(lunchStartLocal).toISOString() : null,
      lunchEnd: lunchEndLocal ? new Date(lunchEndLocal).toISOString() : null,
      skippedLunch: !lunchStartLocal && !lunchEndLocal,
      jobs: Array.isArray(jobs) ? jobs : [],
    };
    await saveOneTimesheetEntry(entry);
  };

  const addManualProductionShift = async (employeeName, date, startLocal, endLocal, machine, block, numbers, downtimes, extraTasks, segments) => {
    // Downtime told after the fact: same record + repair job as the live
    // "Report downtime" button, just with the real start/end times.
    const downtimeLog = [];
    const downtimeOrders = [];
    for (const d of downtimes || []) {
      let endMs = new Date(d.to).getTime();
      const startMs = new Date(d.from).getTime();
      if (endMs <= startMs) endMs += 24 * 3600 * 1000; // ran past midnight
      const orderId = uid();
      const fixBits = d.fixed === true ? { fixed: true, whatFixed: d.whatFixed, fixedBy: d.fixedBy } : { fixed: false };
      downtimeLog.push({ id: uid(), reason: d.reason, start: new Date(startMs).toISOString(), end: new Date(endMs).toISOString(), orderId, ...fixBits });
      downtimeOrders.push({ orderId, reason: d.reason, endIso: new Date(endMs).toISOString(), ...fixBits });
    }
    const shift = {
      id: uid(),
      employee: employeeName,
      employeeRole: roleFor(employeeName),
      machine,
      block: block || null,
      start: startLocal ? new Date(startLocal).toISOString() : null,
      end: endLocal ? new Date(endLocal).toISOString() : null,
      extraTasks: Array.isArray(extraTasks) ? extraTasks : [],
      downtimeLog,
      ...numbers,
    };
    // More than one block that day: the first block's stretch ends when the next begins; each later block is
    // its own stretch (own times, tallies) on the same day's timesheet, like the Switch Block button.
    const segs = Array.isArray(segments) ? segments.filter((x) => x && x.block && x.startIso) : [];
    const extraShifts = [];
    if (segs.length) {
      shift.groupId = shift.id;
      shift.end = segs[0].startIso;
      shift.switchedToBlock = segs[0].block;
      segs.forEach((sg, i) => {
        extraShifts.push({
          id: uid(),
          employee: employeeName,
          employeeRole: roleFor(employeeName),
          machine,
          block: sg.block,
          start: sg.startIso,
          end: i + 1 < segs.length ? segs[i + 1].startIso : (endLocal ? new Date(endLocal).toISOString() : null),
          extraTasks: [],
          downtimeLog: [],
          groupId: shift.id,
          switchedFrom: '',
          switchedFromBlock: i === 0 ? block : segs[i - 1].block,
          ...(i + 1 < segs.length ? { switchedToBlock: segs[i + 1].block } : {}),
          ...(sg.numbers || {}),
        });
      });
    }
    await saveOneProductionShift(stripUndefined(shift));
    for (const x of extraShifts) await saveOneProductionShift(stripUndefined(x));
    if (downtimeOrders.length && machine) {
      if (!units.includes(machine)) await persistMeta(mechanics, [...units, machine]);
      for (const o of downtimeOrders) {
        const done = o.fixed === true;
        const note = await buildNote(done ? `Fixed: ${o.whatFixed} — by ${(o.fixedBy || []).join(', ')}. Machine back up ${fmtTime(o.endIso)}.` : `Machine back up ${fmtTime(o.endIso)} — not marked fixed, still needs a mechanic to follow up.`, done ? 'fix' : 'note');
        await saveOneOrder({
          id: o.orderId,
          unit: machine,
          description: await buildLocalizedField('⚠ Downtime: ' + o.reason, lang),
          workedOnBy: done ? o.fixedBy : [],
          hours: '',
          dueDate: '',
          dateCreated: date || localDateStr(),
          status: done ? 'Done' : 'Open',
          notes: [note],
          createdBy: employeeName,
          media: [],
          downtime: true,
          ...(done ? { completedAt: o.endIso } : {}),
        });
        const shortReason = o.reason.length > 120 ? o.reason.slice(0, 117) + '…' : o.reason;
        notifyPeople(mechanicsToNotify(), `⚠ Machine was down — ${machine}`, `${employeeName}: ${shortReason}`);
      }
    }
  };

  // Locked = a worker can no longer edit that day (older than 7 days, or in an old weekly-approved week).
  // Approving an item does not lock it.
  const isDayLocked = (dateStr) => isDayLockedForWorker(timesheetApprovals, dateStr);
  const writeItemApproval = (id, rec) => {
    setItemApprovals((prev) => ({ ...prev, [id]: rec }));
    return firebase.database().ref('itemApprovals/' + id).set(rec);
  };
  const approveItem = async (item) => {
    const rec = { kind: item.kind, approvedBy: currentMechanic, approvedAt: new Date().toISOString() };
    try { for (const id of (item.ids || [item.id])) await writeItemApproval(id, rec); } catch (e) { alert("Couldn't save — check your signal and try again."); }
  };
  const unapproveItem = async (item) => {
    const rec = { kind: item.kind, needsReapproval: true, changedBy: currentMechanic, changedAt: new Date().toISOString(), reason: 'Un-approved' };
    try { for (const id of (item.ids || [item.id])) await writeItemApproval(id, rec); } catch (e) { alert("Couldn't save — check your signal and try again."); }
  };
  // A worker (not admin / safety coordinator) changed something that was already approved: it goes back to
  // needing approval and shows a "changed" flag. Brand new items simply start out as needing approval.
  const flagItemChanged = (kind, id, dateStr, reason) => {
    if (!id || isAdmin || isSafety || window.__viewAs) return;
    const st = itemApprovalState({ id, kind, date: dateStr }, itemApprovals, timesheetApprovals, driverLogApprovals);
    if (st.status !== 'approved') return;
    const rec = { kind, needsReapproval: true, previouslyApprovedBy: st.by || '', changedBy: currentMechanic, changedAt: new Date().toISOString(), reason: reason || 'Changed' };
    writeItemApproval(id, rec).catch((e) => console.error('flag changed item failed', e));
  };
  const approvalItems = (isAdmin || isSafety)
    ? buildApprovalItems(timesheets, productionShifts, driverLogs, itemApprovals, timesheetApprovals, driverLogApprovals, unitTypes, isSafety)
    : [];
  const approvalPendingCount = approvalItems.filter((it) => it.state.status !== 'approved').length;
  const approvalChangedCount = approvalItems.filter((it) => it.state.status === 'changed').length;
  const approvalStateById = {};
  approvalItems.forEach((it) => { approvalStateById[it.id] = it.state; });
  const openApprovalsPage = (fromScreen) => { setApprovalsFrom(fromScreen || 'team'); setApprovalSelectedId(null); setScreen('approvals'); };

  // Always shows 2 decimals, even for whole numbers (9 -> "9.00") — unlike
  // fmtHoursDecimal, which strips trailing zeros for the app's own
  // on-screen displays. The bookkeeper's format keeps them, so this export
  // needs its own formatter to match exactly.
  const fmtHoursFixed2 = (h) => (h || 0).toFixed(2);
  const roundToHalf = (n) => Math.round(n * 2) / 2;
  // Seconds-precision time, for this export only — the shared fmtTime used
  // for on-screen display deliberately omits seconds since that's just
  // clutter there, but the bookkeeper's payroll record format includes it.
  const fmtTimeWithSeconds = (iso) => (iso ? new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true, timeZone: APP_TZ }) : '');

  // Export & Share always covers whole calendar month(s): the month of the
  // From date through the month of the To date (or just the month of
  // whichever is filled in, or the current month if neither is), so the file
  // always has every day for everyone and pastes straight into Excel.
  const exportTimesheetsFullMonth = (includeProduction) => {
    const today = todayStr();
    const a = tsFilterStart || tsFilterEnd || today;
    const b = tsFilterEnd || tsFilterStart || today;
    const [lo, hi] = a <= b ? [a, b] : [b, a];
    const rangeStart = lo.slice(0, 7) + '-01';
    const [hy, hm] = hi.split('-').map(Number);
    const rangeEnd = hi.slice(0, 7) + '-' + String(new Date(Date.UTC(hy, hm, 0)).getUTCDate()).padStart(2, '0');
    const entries = timesheets.filter((t) => (!tsFilterMechanic || t.mechanic === tsFilterMechanic) && t.date >= rangeStart && t.date <= rangeEnd);
    const prod = includeProduction
      ? productionShifts.filter((s) => {
          const d = localDateFromIso(s.start || s.end);
          return (!tsFilterMechanic || s.employee === tsFilterMechanic) && d >= rangeStart && d <= rangeEnd;
        })
      : [];
    return exportTimesheets(entries, prod, undefined, rangeStart, rangeEnd, { includeProduction, name: tsFilterMechanic || '', totalLabel: 'Month total:' });
  };
  // Export & Share: asks the backend for the SAME Excel file the automatic monthly
  // email sends (one tab per person, hours rounded to the nearest 0.5, every day
  // listed), for this date range, then hands it to the phone's share sheet.
  // Needs a connection — the file is built on the server so every export matches.
  const exportTimesheets = async (entries, productionEntries, filenamePrefix, rangeStart, rangeEnd, opts) => {
    opts = opts || {};
    if (!rangeStart || !rangeEnd) { alert('Pick a date range first.'); return; }
    try {
      const res = await fetch(CLOUD_FUNCTION_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          key: APP_SECRET,
          mode: 'exportTimesheets',
          startStr: rangeStart,
          endStr: rangeEnd,
          includeMechanics: true,
          includeProduction: opts.includeProduction !== false,
          name: opts.name || '',
          totalLabel: opts.totalLabel || 'Week total:',
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.base64) throw new Error(json.error || ('HTTP ' + res.status));
      const bin = atob(json.base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const filename = `${filenamePrefix ? filenamePrefix + '-' : ''}${json.filename}`;
      const file = new File([bytes], filename, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: 'Timesheets export',
            text: timesheetSettings.email ? `Timesheets for ${timesheetSettings.email}` : 'Timesheets export',
          });
          return;
        } catch (e) {
          if (e && e.name === 'AbortError') return; // cancelled the share sheet — don't also download
        }
      }
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      alert("Couldn't make the export — it needs a connection (" + (e.message || 'try again') + ").");
    }
  };
  // Old single-sheet CSV builder — no longer used by the Export buttons (kept
  // only so nothing else that might reference it breaks).
  const exportTimesheetsCsvLegacy = async (entries, productionEntries, filenamePrefix, rangeStart, rangeEnd) => {
    const rows = [];

    if (entries.length > 0) {
      const sorted = [...entries].sort((a, b) => (a.mechanic || '').localeCompare(b.mechanic || '') || (a.date || '').localeCompare(b.date || ''));
      const byMechanic = {};
      sorted.forEach((e) => {
        const name = e.mechanic || 'Unknown';
        if (!byMechanic[name]) byMechanic[name] = [];
        byMechanic[name].push(e);
      });

      const mechanicNames = Object.keys(byMechanic).sort();
      mechanicNames.forEach((name, mechanicIndex) => {
        if (mechanicIndex > 0) { rows.push([]); rows.push([]); }
        rows.push(['Mechanic', 'Date', 'Clock In', 'Clock Out', 'Break Start', 'Break End', 'Worked Through Break', 'Paid Hours', 'Jobs']);

        const entriesByDate = {};
        byMechanic[name].forEach((e) => {
          if (!entriesByDate[e.date]) entriesByDate[e.date] = [];
          entriesByDate[e.date].push(e);
        });
        // A day with more than one clock-in/out (e.g. left and came back
        // later) sorts oldest-first so the pairs read in the order they
        // actually happened, not whatever order they were saved in.
        Object.values(entriesByDate).forEach((list) => list.sort((a, b) => new Date(a.clockIn || 0) - new Date(b.clockIn || 0)));

        // Only fill in every day when an explicit range was actually
        // requested (the weekly export, or Export & Share with From/To
        // both set) — an open-ended "all time" export has no natural
        // range to fill in against, so it stays as just the days with
        // real entries, same as before.
        const dates = (rangeStart && rangeEnd)
          ? (() => {
              const list = [];
              let d = new Date(rangeStart + 'T00:00:00');
              const end = new Date(rangeEnd + 'T00:00:00');
              while (d <= end) {
                list.push(d.toISOString().slice(0, 10));
                d.setDate(d.getDate() + 1);
              }
              return list;
            })()
          : Object.keys(entriesByDate).sort();

        let regularTotal = 0;
        let overtimeTotal = 0;
        let cookDayTotal = 0;
        dates.forEach((dateStr) => {
          const dayEntries = entriesByDate[dateStr];
          if (!dayEntries || dayEntries.length === 0) {
            rows.push([name, dateStr, '', '', '', '', '', '', '']);
            return;
          }
          // Combined total for the day across every clock-in/out pair —
          // this is what the 10-hour overtime threshold applies to, not
          // any single pair on its own, so someone who left and came
          // back later the same day is measured against their whole day.
          const hours = dayEntries.reduce((sum, e) => sum + entryHours(e), 0);
          // Overtime is anything worked beyond 10 hours in that one day —
          // the only rule used here, confirmed directly against real
          // payroll totals rather than assumed.
          const dailyOvertime = Math.max(0, hours - 10);
          const dailyRegular = hours - dailyOvertime;
          regularTotal += dailyRegular;
          overtimeTotal += dailyOvertime;
          const jobsStr = dayEntries.flatMap((e) => cookDayInfo(e) ? [cookDayInfo(e).label + (e.notes ? ': ' + e.notes : '')] : (e.jobs || []).map((j) => `${j.unit}: ${j.hours}h${j.desc ? ' - ' + j.desc : ''}`)).join(' | ');
          cookDayTotal += dayEntries.reduce((sum, e) => sum + cookDaysOf(e), 0);
          const workedThroughBreak = dayEntries.some((e) => e.skippedLunch) ? 'Yes' : 'No';
          rows.push([
            name,
            dateStr,
            dayEntries.map((e) => fmtTimeWithSeconds(e.clockIn)).join(' / '),
            dayEntries.map((e) => fmtTimeWithSeconds(e.clockOut)).join(' / '),
            dayEntries.map((e) => fmtTimeWithSeconds(e.lunchStart)).filter(Boolean).join(' / '),
            dayEntries.map((e) => fmtTimeWithSeconds(e.lunchEnd)).filter(Boolean).join(' / '),
            workedThroughBreak,
            fmtHoursFixed2(hours),
            jobsStr,
          ]);
        });
        rows.push(['', '', '', '', '', '', 'Regular Hours (nearest 0.5):', fmtHoursFixed2(roundToHalf(regularTotal)), '']);
        rows.push(['', '', '', '', '', '', 'Overtime Hours (nearest 0.5):', fmtHoursFixed2(roundToHalf(overtimeTotal)), '']);
        rows.push(['', '', '', '', '', '', 'Total Hours (nearest 0.5):', fmtHoursFixed2(roundToHalf(regularTotal + overtimeTotal)), '']);
        if (cookDayTotal > 0) rows.push(['', '', '', '', '', '', 'Cook days (day rate):', String(cookDayTotal), '']);
      });
    }

    if (productionEntries && productionEntries.length > 0) {
      if (entries.length > 0) { rows.push([]); rows.push([]); }
      rows.push(['═══ PRODUCTION ═══']);
      rows.push(['Employee', 'Date', 'Machine', 'Block', 'Start', 'End', 'Paid Hours', 'Extra Hours (billing only)', 'Production', 'Downtime Reports', 'Downtime Duration', 'Downtime Detail']);
      const sortedProd = [...productionEntries].sort((a, b) => (a.employee || '').localeCompare(b.employee || '') || (a.end || '').localeCompare(b.end || ''));
      // With an explicit range, every production employee gets every day in
      // it (blank rows for days not worked), same as the regular section and
      // the emailed monthly report. Insert an empty placeholder shift for
      // each missing day so it flows through the same row builder below.
      let prodList = sortedProd;
      if (rangeStart && rangeEnd) {
        const days = [];
        const dEnd = new Date(rangeEnd + 'T00:00:00Z');
        for (let d = new Date(rangeStart + 'T00:00:00Z'); d <= dEnd; d.setUTCDate(d.getUTCDate() + 1)) days.push(d.toISOString().slice(0, 10));
        const byEmp = {};
        sortedProd.forEach((s) => { (byEmp[s.employee] = byEmp[s.employee] || []).push(s); });
        prodList = [];
        Object.keys(byEmp).sort((a, b) => (a || '').localeCompare(b || '')).forEach((emp) => {
          const byDay = {};
          byEmp[emp].forEach((s) => { const k = localDateFromIso(s.start || s.end); (byDay[k] = byDay[k] || []).push(s); });
          days.forEach((day) => {
            if (byDay[day]) byDay[day].sort((a, b) => (a.start || '').localeCompare(b.start || '')).forEach((s) => prodList.push(s));
            else prodList.push({ employee: emp, _blankDay: day });
          });
        });
      }
      let lastEmployee = null;
      // Running totals for the employee being listed — written as a Total row under their last day.
      let tot = null;
      const flushTotal = () => {
        if (!tot) return;
        const prodParts = [];
        if (tot.types.has('buncher')) prodParts.push(`${tot.trees} trees`);
        if (tot.types.has('skidder') || tot.types.has('processor')) { prodParts.push(`${tot.spruce} spruce`); prodParts.push(`${tot.aspen} aspen`); }
        if (tot.types.has('loader')) { prodParts.push(`${tot.loadCount} loads`); prodParts.push(`${tot.topPileCount} top piles`); }
        rows.push([`${tot.employee} TOTAL`, '', '', '', '', '', fmtHoursDecimal(tot.hours), tot.extra > 0 ? fmtHoursDecimal(tot.extra) : '', prodParts.join(', '), tot.downCount || '', tot.downHours > 0 ? fmtHoursDecimal(tot.downHours) : '', '']);
        tot = null;
      };
      prodList.forEach((s) => {
        if (s.employee !== lastEmployee) {
          flushTotal();
          if (lastEmployee !== null) rows.push([]);
          rows.push([`── ${s.employee} ──`]);
          tot = { employee: s.employee, hours: 0, extra: 0, trees: 0, spruce: 0, aspen: 0, loadCount: 0, topPileCount: 0, downCount: 0, downHours: 0, types: new Set() };
        }
        lastEmployee = s.employee;
        if (s._blankDay) { rows.push([s.employee, s._blankDay, '', '', '', '', '', '', '', '', '', '']); return; }
        // Shift hours round to the nearest half hour (same as mechanic entries); extra tasks and downtime below stay as entered.
        const hours = s.start && s.end ? Math.round(shiftRawHours(s) * 2) / 2 + shiftBankedInHours(s) : 0;
        const extraHours = (s.extraTasks || []).reduce((sum, t) => sum + (parseFloat(t.hours) || 0), 0);
        const downtimeLog = s.downtimeLog || [];
        const downtimeHours = downtimeLog.reduce((sum, d) => sum + (d.start && d.end ? (new Date(d.end) - new Date(d.start)) / 1000 / 60 / 60 : 0), 0);
        const downtimeDetail = downtimeLog
          .map((d) => `${fmtTime(d.start || d.time)} to ${d.end ? fmtTime(d.end) : 'ongoing'}: ${d.reason || d.note || ''}`)
          .join(' | ');
        const mType = machineType(s.machine, unitTypes);
        if (tot) {
          tot.hours += hours; tot.extra += extraHours; tot.downCount += downtimeLog.length; tot.downHours += downtimeHours;
          tot.trees += Number(s.trees) || 0; tot.spruce += Number(s.spruce) || 0; tot.aspen += Number(s.aspen) || 0;
          tot.loadCount += Number(s.loadCount) || 0; tot.topPileCount += Number(s.topPileCount) || 0;
          if (mType) tot.types.add(mType);
        }
        // A day with no counts shows 0, not blank.
        const prodText = mType === 'buncher' ? `${s.trees || 0} trees`
          : (mType === 'skidder' || mType === 'processor') ? `${s.spruce || 0} spruce, ${s.aspen || 0} aspen`
          : mType === 'loader' ? `${s.loadCount || 0} loads, ${s.topPileCount || 0} top piles`
          : (productionSummary(s, unitTypes) === '—' ? '' : productionSummary(s, unitTypes));
        rows.push([
          s.employee,
          localDateFromIso(s.start || s.end),
          s.machine,
          s.block || '',
          fmtTime(s.start),
          fmtTime(s.end),
          fmtHoursDecimal(hours),
          extraHours > 0 ? fmtHoursDecimal(extraHours) : '',
          prodText,
          downtimeLog.length || '',
          downtimeHours > 0 ? fmtHoursDecimal(downtimeHours) : '',
          downtimeDetail,
        ]);
      });
      flushTotal();
    }

    // The leading \uFEFF (byte-order mark) tells Excel the file is UTF-8, so
    // characters like — and ═ don't turn into "â€”" garbage.
    const csv = '\uFEFF' + rows.map((r) => r.map((cell) => `"${String(cell || '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const filename = `${filenamePrefix || 'timesheets'}-${todayStr()}.csv`;
    const file = new File([csv], filename, { type: 'text/csv;charset=utf-8' });

    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: 'Timesheets export',
          text: timesheetSettings.email ? `Timesheets for ${timesheetSettings.email}` : 'Timesheets export',
        });
        return;
      } catch (e) {
        // user cancelled the share sheet — fall through to download
      }
    }
    // Fallback: plain download if sharing isn't available on this device
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const addUnit = async (type) => {
    const name = newUnitName.trim();
    if (!name || units.includes(name)) return;
    await persistMeta(mechanics, [...units, name]);
    if (type) await firebase.database().ref('unitTypes/' + slugForUnit(name)).set(type).catch(() => alert("Couldn't save the type tag — check your signal and try again."));
    const plate = unitNeedsPlate(type) ? newUnitPlate.trim().toUpperCase() : '';
    if (plate) await saveUnitPlate(name, plate).catch(() => alert("Added the unit, but couldn't save its licence plate — set it again from the unit's card."));
    setNewUnitName('');
    setNewUnitPlate('');
    setShowAddUnit(false);
  };
  const setUnitType = async (name, type) => {
    if (type) {
      await firebase.database().ref('unitTypes/' + slugForUnit(name)).set(type).catch(() => alert("Couldn't save — check your signal and try again."));
    } else {
      await firebase.database().ref('unitTypes/' + slugForUnit(name)).remove().catch(() => alert("Couldn't save — check your signal and try again."));
    }
  };
  const renameUnit = async (oldName, newName) => {
    const trimmed = newName.trim();
    if (!trimmed || trimmed === oldName) return;
    if (units.includes(trimmed)) {
      alert('A unit with that number already exists.');
      return;
    }
    await persistMeta(mechanics, units.map((u) => (u === oldName ? trimmed : u)));
    // Read the current type straight from Firebase rather than trusting
    // local state, which could be a moment stale right at rename time —
    // and fall back to a case-insensitive search in case the old unit's
    // exact-case slug doesn't match what's actually stored (this is
    // exactly what silently lost the type tag before: slugForUnit is
    // case-sensitive, so "Hb1" and "HB1" are different keys).
    let oldType = null;
    try {
      const snap = await firebase.database().ref('unitTypes').once('value');
      const allTypes = snap.val() || {};
      const exactSlug = slugForUnit(oldName);
      oldType = allTypes[exactSlug] || null;
      if (!oldType) {
        const matchKey = Object.keys(allTypes).find((k) => k.toLowerCase() === exactSlug.toLowerCase());
        if (matchKey) oldType = allTypes[matchKey];
      }
    } catch (e) {
      oldType = unitTypes[slugForUnit(oldName)]; // fall back to local state if Firebase read itself fails
    }
    if (oldType) {
      await firebase.database().ref('unitTypes/' + slugForUnit(trimmed)).set(oldType).catch(() => alert("Renamed the unit, but couldn't carry over its type tag — set it again from the dropdown."));
      await firebase.database().ref('unitTypes/' + slugForUnit(oldName)).remove().catch(() => {});
    }
    // The licence plate belongs to the unit, so it follows the rename too.
    const oldPlate = (unitPlates || {})[slugForUnit(oldName)];
    if (oldPlate) {
      await saveUnitPlate(trimmed, oldPlate).catch(() => alert("Renamed the unit, but couldn't carry over its licence plate — set it again from the unit's card."));
      await saveUnitPlate(oldName, null).catch(() => {});
    }
    // Anyone currently assigned to this unit should follow the rename,
    // rather than being silently left pointing at a unit number that no
    // longer exists.
    const reassignments = {};
    Object.entries(unitAssignments).forEach(([slug, unit]) => {
      if (unit === oldName) reassignments[slug] = trimmed;
    });
    if (Object.keys(reassignments).length > 0) {
      await firebase.database().ref('unitAssignments').update(reassignments).catch(() => alert("Renamed the unit, but couldn't update everyone's assignment — check their assignment manually."));
    }
  };

  const createOrder = async (data, scanPhotoDataUrl) => {
    const unitName = (data.unit || activeUnit || '').trim();
    if (!unitName) return;
    if (!units.includes(unitName)) {
      await persistMeta(mechanics, [...units, unitName]);
    }
    const descriptionField = await buildLocalizedField(data.description, lang);
    const order = {
      id: uid(),
      unit: unitName,
      description: descriptionField,
      workedOnBy: [currentMechanic],
      hours: data.hours !== '' && data.hours != null ? data.hours : samsaraHoursFor(unitName),
      dueDate: data.dueDate,
      dateCreated: localDateStr(),
      status: 'Open',
      notes: [],
      createdBy: currentMechanic,
      onBoard: true, // new orders show up right away; older/queued ones need to be pulled out deliberately
      media: scanPhotoDataUrl ? [{ id: uid(), dataUrl: scanPhotoDataUrl, author: currentMechanic, ts: new Date().toISOString() }] : [],
    };
    await saveOneOrder(order);
    setShowAddOrder(false);
    setScanReviewData(null);
  };

  // Auto-creates a work order the moment a unit crosses the oil-change
  // interval, using whatever hours Samsara most recently reported and
  // that unit's baseline from oilChangeBaselines. A unit is skipped
  // entirely (never flagged) until it has BOTH a real Samsara hours
  // reading and a baseline set — no baseline means "never configured",
  // not "overdue by everything". Runs on every admin/foreman's phone
  // whenever the diagnostics data changes, guarded by an "already has an
  // open one" check so it doesn't double up — same tradeoff as the
  // other auto-created-orders logic elsewhere in this app: a same-instant
  // race across two admins' phones could in theory create two, but
  // that's rare and easy to spot/delete, versus needing a server-side
  // scheduler for this one thing.
  useEffect(() => {
    if ((!isAdmin && !isForeman) || !ordersLive) return;
    units.forEach((unit) => {
      const slug = slugForUnit(unit);
      const diag = samsaraDiagnostics[slug];
      const baseline = oilChangeBaselines[slug];
      if (!diag || diag.hours == null || baseline == null) return;
      if (!isOilChangeDue(diag.hours, baseline, productionSettings.oilChangeIntervalHours)) return;
      const alreadyOpen = orders.some((o) => o.unit === unit && o.oilChangeDue && o.status !== 'Done');
      if (alreadyOpen) return;
      // One order per unit per oil-change cycle: fixed id (so two phones writing at once overwrite
      // the same record instead of making two) plus an in-flight guard for this phone.
      const autoId = `oil-due-${slug}-${Math.round(baseline)}`;
      if (orders.some((o) => o.id === autoId)) return;
      if (oilAutoInFlight.current[autoId]) return;
      oilAutoInFlight.current[autoId] = true;
      (async () => {
        const hoursSince = Math.round(diag.hours - baseline);
        const descriptionField = await buildLocalizedField(
          `Oil change due — ${hoursSince} hours since last change (auto-generated from Samsara).`,
          lang
        );
        const order = {
          id: autoId,
          unit,
          description: descriptionField,
          workedOnBy: [],
          hours: diag.hours,
          dueDate: '',
          dateCreated: localDateStr(),
          status: 'Open',
          notes: [],
          createdBy: 'Samsara auto-alert',
          onBoard: true,
          media: [],
          oilChangeDue: true,
          autoGenerated: true,
        };
        if (await finishedOrderExists(autoId)) return;
        await saveOneOrder(order);
      })();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [samsaraDiagnostics, oilChangeBaselines, units.join(','), productionSettings.oilChangeIntervalHours]);

  // Same idea for genset / light tower units on the time-based reminder: once the number of days
  // is up, create the one oil change work order for this cycle (fixed id built from the last-change
  // date, so two phones writing at once overwrite each other instead of making two).
  useEffect(() => {
    if ((!isAdmin && !isForeman) || !ordersLive) return;
    units.forEach((unit) => {
      const timed = timedOilInfo(unit);
      if (!timed || !timed.overdue) return;
      if (orders.some((o) => o.unit === unit && o.oilChangeDue && o.status !== 'Done')) return;
      const autoId = `oil-due-${timed.slug}-${timed.date}`;
      if (orders.some((o) => o.id === autoId)) return;
      if (oilAutoInFlight.current[autoId]) return;
      oilAutoInFlight.current[autoId] = true;
      (async () => {
        if (await finishedOrderExists(autoId)) return;
        const descriptionField = await buildLocalizedField(
          `Oil change due — ${timed.daysSince} days since last change (time-based reminder, ${timed.days} days).`,
          lang
        );
        await saveOneOrder({
          id: autoId,
          unit,
          description: descriptionField,
          workedOnBy: [],
          hours: '',
          dueDate: '',
          dateCreated: localDateStr(),
          status: 'Open',
          notes: [],
          createdBy: 'Oil reminder',
          onBoard: true,
          media: [],
          oilChangeDue: true,
          autoGenerated: true,
        });
      })();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [oilReminders, oilChangeDates, samsaraDiagnostics, unitTypes, units.join(','), orders.length, ordersLive]);

  // Tidies up duplicate auto-generated oil change orders from before the one-per-cycle fix:
  // keeps the oldest open one per unit and removes the untouched extras.
  useEffect(() => {
    if (!isAdmin || !isOnline) return;
    const byUnit = {};
    orders.filter((o) => o.oilChangeDue && o.autoGenerated && o.status !== 'Done').forEach((o) => { (byUnit[o.unit] = byUnit[o.unit] || []).push(o); });
    Object.values(byUnit).forEach((list) => {
      if (list.length < 2) return;
      list.sort((a, b) => String(a.dateCreated || '').localeCompare(String(b.dateCreated || '')) || String(a.id).localeCompare(String(b.id)));
      list.slice(1).forEach((o) => {
        const untouched = (!o.notes || o.notes.length === 0) && (!o.media || o.media.length === 0) && (!o.workedOnBy || o.workedOnBy.length === 0) && o.status === 'Open';
        if (untouched) deleteOneOrder(o.id);
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin, isOnline, orders]);

  // Mechanic-initiated oil change work order (Oil Changes screen) — same shape
  // as the auto-generated one, so closing it records the new baseline the
  // same way (see updateOrder). Refuses to double up if one is already open.
  const createOilChangeOrder = async (unit, currentHours, baselineHours) => {
    if (orders.some((o) => o.unit === unit && o.oilChangeDue && o.status !== 'Done')) {
      alert(`There's already an open oil change work order for ${unit}.`);
      return;
    }
    const interval = productionSettings.oilChangeIntervalHours || DEFAULT_OIL_CHANGE_INTERVAL_HOURS;
    const hasBoth = currentHours != null && baselineHours != null;
    const text = hasBoth
      ? `Oil change — ${Math.round(currentHours - baselineHours)} hours since last change, ${Math.max(0, Math.round(interval - (currentHours - baselineHours)))} hrs left (requested by ${currentMechanic}).`
      : `Oil change requested by ${currentMechanic}.`;
    const descriptionField = await buildLocalizedField(text, lang);
    await saveOneOrder({
      id: uid(),
      unit,
      description: descriptionField,
      workedOnBy: [],
      hours: currentHours != null ? currentHours : '',
      dueDate: '',
      dateCreated: localDateStr(),
      status: 'Open',
      notes: [],
      createdBy: currentMechanic,
      onBoard: true,
      media: [],
      oilChangeDue: true,
    });
    alert(`Oil change work order created for ${unit} — it's on the board.`);
  };

  // Older orders saved before this feature existed have no onBoard field at
  // all — treated as already on the board so nothing already-visible
  // suddenly vanishes the moment this ships.
  const isOnBoard = (order) => order.onBoard !== false;

  const pullOntoBoard = async (orderId) => {
    await updateOrder(orderId, { onBoard: true });
  };

  const pullOffBoard = async (orderId) => {
    await updateOrder(orderId, { onBoard: false });
  };

  // Sends a photo of a receipt/invoice to the backend, which asks Claude to
  // read it, then opens the normal new-work-order form pre-filled with
  // whatever it found — nothing is ever saved without the person reviewing
  // and confirming it first.
  // "Scan a receipt": the photo of the receipt/invoice IS the work order. It is
  // saved straight away as a new work order with the photo attached — no form to
  // fill in. If the receipt can be read, its vendor/amount/date become the
  // description and a unit it mentions is used; otherwise (or with no signal)
  // the work order is still created with the photo alone. Everything can be
  // edited afterwards from the board.
  const RECEIPT_UNIT_NAME = 'Receipts / Invoices';
  const handleScanReceipt = async (file) => {
    setScanningReceipt(true);
    try {
      const compressed = await compressImage(file);
      let ex = {};
      try {
        const res = await fetch(CLOUD_FUNCTION_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: APP_SECRET, mode: 'scanReceipt', image: compressed.split(',')[1], mediaType: 'image/jpeg' }),
        });
        if (res.ok) ex = (await res.json()).extracted || {};
      } catch (e) { /* can't read it right now — the photo alone still becomes the work order */ }
      const descParts = [];
      if (ex.vendor) descParts.push(`Vendor: ${ex.vendor}`);
      if (ex.amount) descParts.push(`Amount: ${ex.amount}`);
      if (ex.date) descParts.push(`Date on receipt: ${ex.date}`);
      if (ex.description) descParts.push(ex.description);
      const description = descParts.length ? `Receipt/invoice — ${descParts.join(' · ')}` : `Receipt/invoice photo (scanned by ${currentMechanic})`;
      const unit = (ex.unit && units.includes(ex.unit)) ? ex.unit : (activeUnit && units.includes(activeUnit) ? activeUnit : RECEIPT_UNIT_NAME);
      await createOrder({ unit, description, hours: '', dueDate: '' }, compressed);
      alert(`Work order created from the receipt${unit === RECEIPT_UNIT_NAME ? ` under "${RECEIPT_UNIT_NAME}" — open it on the board to move it to a unit` : ` for ${unit}`}.`);
    } catch (e) {
      alert("Couldn't save that photo — try again.");
    } finally {
      setScanningReceipt(false);
    }
  };

  // Instead of pre-assigning who's "supposed" to work on something,
  // whoever actually opens and edits an order (including just checking
  // off a checklist item) gets automatically credited on it — every
  // checklist-related function already funnels through here, so this one
  // spot covers all of them.
  const withWorkedOnBy = (order) => {
    const existing = order.workedOnBy || [];
    if (existing.includes(currentMechanic)) return existing;
    return [...existing, currentMechanic];
  };

  const updateOrder = async (id, patch) => {
    const order = orders.find((o) => o.id === id);
    if (!order) return;
    await patchOneOrder(id, { ...patch, workedOnBy: withWorkedOnBy(order) });
    // Closing out an oil-change work order resets that unit's baseline to
    // whatever hours Samsara last reported, so the next one isn't due
    // again immediately. Only fires on the Open->Done transition, and
    // only if there's an actual hours reading to reset to.
    if (patch.status === 'Done' && order.status !== 'Done' && order.oilChangeDue) {
      const slug = slugForUnit(order.unit);
      const currentHours = samsaraDiagnostics[slug] && samsaraDiagnostics[slug].hours;
      if (currentHours != null && !isNaN(parseFloat(currentHours))) {
        await setOilChangeBaseline(order.unit, currentHours);
      } else if (TIMED_OIL_TYPES.includes(unitTypes[slug])) {
        // No Samsara hours (genset / light tower): closing the work order counts as the oil change
        // today, which also restarts the countdown if the time-based reminder is on.
        await saveOilChangeDate(slug, localDateStr()).catch(() => {});
      }
    }
  };

  const addNote = async (id, text, type) => {
    if (!text.trim()) return;
    const trimmed = text.trim();
    const note = { id: uid(), author: currentMechanic, text: trimmed, ts: new Date().toISOString(), type: type || 'note' };
    if (lang === 'es') {
      const translated = await translateText(trimmed);
      if (translated) {
        note.originalText = trimmed;
        note.originalLang = 'es';
        note.text = translated;
      }
    }
    const order = orders.find((o) => o.id === id);
    if (!order) return;
    await patchOneOrder(id, { notes: [...(order.notes || []), note], workedOnBy: withWorkedOnBy(order) });
  };

  const updateNote = async (orderId, noteId, text) => {
    if (!text.trim()) return;
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    await patchOneOrder(orderId, { notes: (order.notes || []).map((n) => (n.id === noteId ? { ...n, text: text.trim(), edited: true } : n)) });
    setEditingNoteId(null);
  };

  const deleteNote = async (orderId, noteId) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    await patchOneOrder(orderId, { notes: (order.notes || []).filter((n) => n.id !== noteId) });
  };

  const saveNotePdt = async (orderId, noteId, pdtText) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    await patchOneOrder(orderId, { notes: (order.notes || []).map((n) => (n.id === noteId ? { ...n, pdtText: pdtText.trim() || null } : n)) });
  };

  const addPhotos = async (id, dataUrls) => {
    const photos = dataUrls.map((dataUrl) => ({
      id: uid(),
      dataUrl,
      author: currentMechanic,
      ts: new Date().toISOString(),
    }));
    const order = orders.find((o) => o.id === id);
    if (!order) return;
    await patchOneOrder(id, { media: [...(order.media || []), ...photos], workedOnBy: withWorkedOnBy(order) });
  };

  const removePhoto = async (orderId, photoId) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    await patchOneOrder(orderId, { media: (order.media || []).filter((m) => m.id !== photoId) });
  };

  const deleteOrder = async (id) => {
    await deleteOneOrder(id);
    setScreen('unit');
    setConfirmDelete(false);
  };

  if (loading || !minLoadDone || (autoSignInPending && screen === 'login')) {
    return (
      <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="flex flex-col items-center justify-center font-display px-4">
        {FONT_STYLE}
        <PinModalOverlay
          pinModal={pinModal}
          pinInput={pinInput}
          setPinInput={setPinInput}
          pinError={pinError}
          onSubmit={submitPin}
          onCancel={cancelPinModal}
          onForgot={forgotPin}
          t={t}
        />
        <EmailPromptOverlay
          show={showEmailPrompt}
          onSave={async (email) => {
            await saveMechanicEmail(currentMechanic, email);
            setShowEmailPrompt(false);
          }}
          onSkip={() => setShowEmailPrompt(false)}
        />
        <PushPromptOverlay
          show={showPushPrompt}
          mechanic={currentMechanic}
          onEnable={async () => {
            await registerPushNotifications(currentMechanic);
            setShowPushPrompt(false);
          }}
          onSkip={() => setShowPushPrompt(false)}
        />
        <BiometricOfferOverlay
          mechanic={offerBiometric}
          onEnable={async () => {
            const name = offerBiometric;
            setOfferBiometric(null);
            try {
              await registerBiometric(name);
            } catch (e) {
              // ignore — user can enable it later from the board
            }
          }}
          onSkip={() => setOfferBiometric(null)}
        />
        <div className="mb-3"><HarderLogo /></div>
        <LoadingAnimation />
        {loadingTooLong ? (
          <div className="text-center px-6 mt-4">
            <p className="text-sm mb-1" style={{ color: COLORS.inkDim }}>This is taking longer than it should.</p>
            <p className="text-xs mb-4" style={{ color: COLORS.line }}>Check your signal, or try again below.</p>
            <button onClick={() => window.location.reload()} className="px-4 py-2 rounded-lg text-sm font-bold" style={{ background: COLORS.accent, color: COLORS.bg }}>Try again</button>
            <button onClick={() => setLoading(false)} className="px-4 py-2 rounded-lg text-sm font-bold ml-2" style={{ background: 'transparent', color: COLORS.ink, border: `1px solid ${COLORS.line}` }}>Open anyway</button>
          </div>
        ) : (
          <span className="text-sm uppercase tracking-widest mt-3" style={{ color: COLORS.inkDim }}>Loading</span>
        )}
      </div>
    );
  }

  // ---------- INCIDENT REPORT SIGNING LINK ----------
  // Takes priority over everything else, including the login-recovery
  // check below — whoever's here clicked a link to sign one specific
  // report and was never meant to see any other part of the app, logged
  // in or not.
  if (signTokenValue) {
    return <PublicSignScreen token={signTokenValue} />;
  }

  // ---------- LOGIN-RECOVERY LINK ----------
  // Takes priority over the normal login screen whenever a valid or
  // invalid token is present in the URL — someone arrived here from the
  // emailed link, not through the usual sign-in flow.
  if (loginTokenState) {
    return (
      <SetNewPinScreen
        state={loginTokenState}
        t={t}
        onDone={async (mechanic) => {
          localStorage.setItem('deviceMechanic', mechanic);
          addDeviceUser(mechanic);
          setCurrentMechanic(mechanic);
          // Same fresh-page-load risk as the PIN-setup flow — read their
          // real unit assignment directly rather than trusting local state
          // that may not have finished syncing yet. Retried once, since
          // falling back to that same local state on a single transient
          // failure would just reproduce the exact bug this is fixing.
          const readRealAssignment = async () => {
            const slug = slugForMechanic(mechanic);
            const [assignSnap, typesSnap] = await withTimeout(Promise.all([
              firebase.database().ref('unitAssignments/' + slug).once('value'),
              firebase.database().ref('unitTypes').once('value'),
            ]), 4000);
            return { realUnit: assignSnap.val() || '', realUnitTypes: typesSnap.val() || {} };
          };
          let landing;
          try {
            let result;
            try {
              result = await readRealAssignment();
            } catch (e) {
              await new Promise((r) => setTimeout(r, 1200));
              result = await readRealAssignment();
            }
            landing = usesShiftScreen(jobTypeForUnit(result.realUnit, result.realUnitTypes)) ? 'shift' : 'dashboard';
          } catch (e) {
            landing = landingScreenFor(mechanic); // both attempts failed (genuinely offline) — fall back to local state
          }
          setScreen(landing);
          setLoginTokenState(null);
        }}
      />
    );
  }

  // ---------- LOGIN ----------
  if (screen === 'login' || !currentMechanic) {
    return (
      <div style={{ color: COLORS.ink, minHeight: '100vh', position: 'relative', overflow: 'hidden' }} className="font-body p-6 flex flex-col items-center justify-center">
        {FONT_STYLE}
        <svg
          viewBox="0 0 400 200"
          preserveAspectRatio="xMidYMax slice"
          style={{ position: 'absolute', bottom: 0, left: 0, width: '100%', height: '35vh', opacity: 0.12, pointerEvents: 'none' }}
        >
          <path d="M40 200 L40 140 L20 140 L45 90 L28 90 L55 40 L82 90 L65 90 L90 140 L70 140 L70 200 Z" fill={COLORS.accent} />
          <path d="M130 200 L130 120 L105 120 L135 60 L114 60 L148 0 L182 60 L161 60 L191 120 L166 120 L166 200 Z" fill={COLORS.accent} />
          <path d="M250 200 L250 130 L228 130 L255 75 L238 75 L265 25 L292 75 L275 75 L302 130 L280 130 L280 200 Z" fill={COLORS.accent} />
          <path d="M345 200 L345 145 L327 145 L350 100 L335 100 L358 55 L381 100 L366 100 L389 145 L371 145 L371 200 Z" fill={COLORS.accent} />
        </svg>
        <OfflineBanner isOnline={isOnline} pendingCount={pendingWriteCount} />
        <LowVoltageBanner lowUnits={lowVoltageUnits} />
        <OilOverdueBanner overdueUnits={oilBannerUnits} />
        <PinModalOverlay
          pinModal={pinModal}
          pinInput={pinInput}
          setPinInput={setPinInput}
          pinError={pinError}
          onSubmit={submitPin}
          onCancel={cancelPinModal}
          onForgot={forgotPin}
          t={t}
        />
        <EmailPromptOverlay
          show={showEmailPrompt}
          onSave={async (email) => {
            await saveMechanicEmail(currentMechanic, email);
            setShowEmailPrompt(false);
          }}
          onSkip={() => setShowEmailPrompt(false)}
        />
        <PushPromptOverlay
          show={showPushPrompt}
          mechanic={currentMechanic}
          onEnable={async () => {
            await registerPushNotifications(currentMechanic);
            setShowPushPrompt(false);
          }}
          onSkip={() => setShowPushPrompt(false)}
        />
        <BiometricOfferOverlay
          mechanic={offerBiometric}
          onEnable={async () => {
            const name = offerBiometric;
            setOfferBiometric(null);
            try {
              await registerBiometric(name);
            } catch (e) {
              // ignore — user can enable it later from the board
            }
          }}
          onSkip={() => setOfferBiometric(null)}
        />
        <div className="max-w-md w-full" style={{ position: 'relative', zIndex: 1 }}>
          <div className="flex items-center justify-center gap-2 mb-4">
            {[
              { code: 'en', label: 'English' },
              { code: 'es', label: 'Español' },
              { code: 'pdt', label: 'Plautdietsch' },
            ].map((l) => (
              <button
                key={l.code}
                onClick={() => setLangPersist(l.code)}
                className="font-display text-xs uppercase tracking-wider font-semibold px-3 py-2 rounded-lg"
                style={{
                  color: lang === l.code ? '#1B1F19' : COLORS.ink,
                  background: lang === l.code ? COLORS.accent : COLORS.surface,
                  border: `2px solid ${COLORS.accent}`,
                }}
              >
                {l.label}
              </button>
            ))}
          </div>
          <div className="text-center mb-10">
            <h1 className="font-display text-4xl font-bold mb-2">Harder Contracting</h1>
            <p className="text-base" style={{ color: COLORS.inkDim }}>{t('pickYourName')}</p>
          </div>

          {mechanics.length > 0 && (() => {
            const rememberedName = localStorage.getItem('deviceMechanic');
            const rememberedStillExists = rememberedName && mechanics.includes(rememberedName);
            const camp = isCampIpad();
            const revealAll = showAllMechanics || !rememberedStillExists || camp;
            // Only people who've actually signed in on this exact device —
            // a shared shop tablet shouldn't show the entire company roster.
            // New people arrive via their own invite link, never through this
            // list. An existing employee on an unfamiliar device uses "Lost
            // access? Get a login link" below, not a way to browse everyone.
            const deviceUsers = getDeviceUsers().filter((m) => mechanics.includes(m));
            const namesToShow = (camp && campShowEveryone) || deviceUsers.length === 0 ? mechanics : deviceUsers;
            return (
              <div className="mb-8">
                {camp && (
                  <div className="rounded-lg p-3 mb-4 text-center" style={{ background: COLORS.surface, border: `2px solid ${COLORS.accent}` }}>
                    <p className="font-display font-bold uppercase tracking-wide" style={{ color: COLORS.accent }}>🏕️ Camp iPad</p>
                    <p className="text-xs mt-1" style={{ color: COLORS.inkDim }}>Tap your name and enter your PIN. Your clock keeps running after you sign out.</p>
                  </div>
                )}
                <p className="font-display text-xs uppercase tracking-wider mb-3 block" style={{ color: COLORS.inkDim }}>
                  {revealAll ? t('tapToSignIn') : t('welcomeBack')}
                </p>
                {revealAll ? (
                  <div className="grid grid-cols-2 gap-3">
                    {namesToShow.map((m) => (
                      <button
                        key={m}
                        onClick={() => handleMechanicTap(m)}
                        className="rounded-lg px-4 py-5 font-medium text-center focus:outline-none focus:ring-2 transition-all hover:scale-105 active:scale-95 relative"
                        style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}`, color: COLORS.ink }}
                      >
                        {m}
                        {!!localStorage.getItem('webauthn_cred_' + m) && (
                          <span className="absolute top-1.5 right-2 text-xs" title="Face ID / Touch ID available">🔓</span>
                        )}
                      </button>
                    ))}
                    {camp && deviceUsers.length > 0 && (
                      <button onClick={() => setCampShowEveryone((v) => !v)} className="col-span-2 text-center text-xs underline mt-1" style={{ color: COLORS.inkDim }}>
                        {campShowEveryone ? 'Show only people who use this iPad' : "Don't see your name? Show everyone"}
                      </button>
                    )}
                  </div>
                ) : (
                  <div>
                    <button
                      onClick={() => handleMechanicTap(rememberedName)}
                      className="w-full rounded-lg px-4 py-6 font-display font-bold text-xl text-center focus:outline-none focus:ring-2 transition-all hover:scale-105 active:scale-95 relative"
                      style={{ background: COLORS.surface, border: `2px solid ${COLORS.accent}`, color: COLORS.ink }}
                    >
                      {rememberedName}
                      {!!localStorage.getItem('webauthn_cred_' + rememberedName) && (
                        <span className="absolute top-2 right-3 text-sm" title="Face ID / Touch ID available">🔓</span>
                      )}
                    </button>
                    <button
                      onClick={() => setShowAllMechanics(true)}
                      className="w-full text-center text-xs underline mt-3"
                      style={{ color: COLORS.inkDim }}
                    >
                      {t('notYouSwitchUser')}
                    </button>
                  </div>
                )}
                <div className="h-px my-6" style={{ background: COLORS.line }} />
              </div>
            );
          })()}

          {inviteTokenState === 'invalid' && (
            <div className="rounded-lg p-5 shop-card" style={{ background: COLORS.surface, border: `2px dashed #E07A5F` }}>
              <p className="text-sm" style={{ color: '#E07A5F' }}>
                That invite link is invalid or has expired. Ask your admin to send you a fresh one.
              </p>
            </div>
          )}

          <div className="text-center mt-4">
            {!showLostAccess ? (
              <button
                onClick={() => setShowLostAccess(true)}
                className="text-xs underline"
                style={{ color: COLORS.inkDim }}
              >
                {t('lostAccess')} {t('getLoginLink')}
              </button>
            ) : lostAccessSubmitted ? (
              <p className="text-sm rounded-lg p-4" style={{ background: COLORS.surface, color: COLORS.inkDim, border: `1px solid ${COLORS.line}` }}>
                {t('lostAccessSubmitted')}
              </p>
            ) : (
              <div className="rounded-lg p-5 text-left" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
                <p className="font-display text-sm uppercase tracking-wide mb-2" style={{ color: COLORS.accent }}>{t('getLoginLink')}</p>
                <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>{t('lostAccessHelper')}</p>
                <input
                  type="email"
                  value={lostAccessEmail}
                  onChange={(e) => setLostAccessEmail(e.target.value)}
                  placeholder={t('lostAccessEmailPlaceholder')}
                  className="w-full rounded-lg px-4 py-2 text-base mb-3 focus:outline-none focus:ring-2"
                  style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                />
                <Btn onClick={requestLoginLink} disabled={lostAccessSubmitting || !lostAccessEmail.trim()}>
                  {lostAccessSubmitting ? '…' : t('sendLink')}
                </Btn>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ---------- ONBOARDING TRAINING GATE ----------
  // Blocks every other screen until whatever training an admin assigned
  // at invite time (see requiredTraining / the invite form's checklist)
  // is done — passed for a quiz course (WHMIS/TDG), watched for a
  // noQuiz job-hazard video. Sits after the login gate and before every
  // `screen === '...'` check below, so it applies no matter what screen
  // is set. The one exception is being mid-course on something that's
  // actually still pending — that needs the real 'safety' screen to
  // render underneath so the video/quiz player itself can show; this
  // gate reappears automatically once they finish or back out of it.
  const onboardingPending = pendingRequiredTrainingFor(currentMechanic);
  const inOnboardingCourse = selectedCourse && onboardingPending.includes(selectedCourse);
  if (onboardingPending.length > 0 && !inOnboardingCourse) {
    return (
      <div style={{ color: COLORS.ink, minHeight: '100vh' }} className="font-body p-6">
        {FONT_STYLE}
        <div className="max-w-md mx-auto pt-8">
          <p className="font-display text-xl font-bold mb-1">Welcome, {currentMechanic}</p>
          <p className="text-sm mb-6" style={{ color: COLORS.inkDim }}>Before you can get into the app, finish the training below — it only takes a few minutes.</p>
          <div className="space-y-2 mb-8">
            {onboardingPending.map(renderTrainingListItem)}
          </div>
          <button
            onClick={async () => {
              const keepSession = !!localStorage.getItem('webauthn_cred_' + currentMechanic);
              if (!keepSession) { await firebase.auth().signOut().catch(() => {}); }
              setCurrentMechanic(null);
              setScreen('login');
            }}
            className="text-xs uppercase tracking-wide"
            style={{ color: COLORS.inkDim }}
          >
            Log out
          </button>
        </div>
      </div>
    );
  }

  // ---------- DASHBOARD ----------
  if (screen === 'dashboard') {
    const q = searchQuery.trim().toLowerCase();
    const searchResults = q
      ? orders.filter((o) => {
          const haystack = [
            getLocalizedText(o.description, lang),
            o.unit,
            ...getAssignedMechanics(o),
            o.status,
            ...(o.notes || []).map((n) => n.text),
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          return haystack.includes(q);
        })
      : [];
    const openOrders = orders
      .filter((o) => o.status !== 'Done')
      .slice()
      .sort((a, b) => {
        if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
        if (a.dueDate) return -1;
        if (b.dueDate) return 1;
        return 0;
      });

    // Only orders someone has actually pulled onto the board show here —
    // everything else stays tucked away in the dropdown until picked, so
    // the board doesn't get cluttered with every open job at once.
    const visibleOpenOrders = openOrders.filter(isOnBoard);
    const queuedOrders = openOrders.filter((o) => !isOnBoard(o));

    // Queued orders, grouped by unit for the "pull onto board" dropdown —
    // sorted numerically so "C10" comes after "C2", not before it.
    const queuedByUnit = {};
    queuedOrders.forEach((o) => {
      const key = o.unit || 'No unit';
      if (!queuedByUnit[key]) queuedByUnit[key] = [];
      queuedByUnit[key].push(o);
    });
    const queuedUnitGroups = Object.keys(queuedByUnit).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    const renderOrderCard = (o) => {
      const isDone = o.status === 'Done';
      const isOilAlert = o.oilChangeDue && !isDone;
      return (
        <div
          key={o.id}
          onClick={() => { setActiveUnit(o.unit); setActiveOrderId(o.id); setScreen('order'); setConfirmDelete(false); }}
          role="button"
          tabIndex={0}
          style={{
            background: isDone ? COLORS.line : COLORS.manila,
            color: isDone ? COLORS.inkDim : COLORS.ink2,
            border: isOilAlert ? `2px solid ${COLORS.danger}` : 'none',
          }}
          className="relative rounded-lg p-5 pl-8 text-left w-full focus:outline-none focus:ring-2 transition-all hover:scale-102 active:scale-98 cursor-pointer"
        >
          <PunchHole bg={isDone ? COLORS.line : COLORS.manila} />
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <p className="font-mono text-xs mb-1 font-semibold" style={{ color: isDone ? COLORS.line : '#5B5342' }}>{o.unit}</p>
              {isOilAlert && (
                <p className="font-display text-xs uppercase font-bold tracking-wide mb-1" style={{ color: COLORS.danger }}>🛢️ Oil change due</p>
              )}
              <p className="font-body font-semibold text-base leading-snug mb-2">{getLocalizedText(o.description, lang) || t('noDescription')}</p>
              <div className="flex flex-wrap items-center gap-4 font-mono text-xs" style={{ color: isDone ? COLORS.line : '#5B5342', opacity: isDone ? 0.6 : 1 }}>
                {getAssignedMechanics(o).length > 0 && <span>👤 {getAssignedMechanics(o).join(', ')}</span>}
                {o.dueDate && <span>📅 {fmtDate(o.dueDate)}</span>}
              </div>
            </div>
            <div className="flex flex-col items-end gap-2">
              <StatusStamp status={o.status} small t={t} />
              {!isDone && (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); pullOffBoard(o.id); }}
                  title="Take off the board — waiting on parts, etc."
                  className="text-xs px-2 py-1 rounded-full focus:outline-none"
                  style={{ color: '#8A7F5E', background: 'rgba(0,0,0,0.08)' }}
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        </div>
      );
    };

    return (
      <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
        {FONT_STYLE}
        <FireworksOverlay show={showFireworks} />
        <OfflineBanner isOnline={isOnline} pendingCount={pendingWriteCount} />
        <LowVoltageBanner lowUnits={lowVoltageUnits} />
        <OilOverdueBanner overdueUnits={oilBannerUnits} />
        <PinModalOverlay
          pinModal={pinModal}
          pinInput={pinInput}
          setPinInput={setPinInput}
          pinError={pinError}
          onSubmit={submitPin}
          onCancel={cancelPinModal}
          onForgot={forgotPin}
          t={t}
        />
        <EmailPromptOverlay
          show={showEmailPrompt}
          onSave={async (email) => {
            await saveMechanicEmail(currentMechanic, email);
            setShowEmailPrompt(false);
          }}
          onSkip={() => setShowEmailPrompt(false)}
        />
        <PushPromptOverlay
          show={showPushPrompt}
          mechanic={currentMechanic}
          onEnable={async () => {
            await registerPushNotifications(currentMechanic);
            setShowPushPrompt(false);
          }}
          onSkip={() => setShowPushPrompt(false)}
        />
        <BiometricOfferOverlay
          mechanic={offerBiometric}
          onEnable={async () => {
            const name = offerBiometric;
            setOfferBiometric(null);
            try {
              await registerBiometric(name);
            } catch (e) {
              // ignore — user can enable it later from the board
            }
          }}
          onSkip={() => setOfferBiometric(null)}
        />
        <ClockInPromptOverlay
          show={showClockInPrompt}
          mechanic={currentMechanic}
          onClockIn={async () => {
            setShowClockInPrompt(false);
            await clockIn();
          }}
          onSkip={() => setShowClockInPrompt(false)}
          t={t}
        />
        <div className="max-w-5xl mx-auto">
          <div className="flex items-start justify-between mb-10">
            <div>
              <p className="font-display text-xs uppercase mb-2" style={{ color: COLORS.accent, letterSpacing: '0.3em' }}>Harder Contracting</p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold">{t('board')}</h1>
              {(isAdmin || isForeman || isSafety) && (
                <button
                  onClick={() => setScreen('admin')}
                  className="font-display text-xs uppercase tracking-wider mt-2 focus:outline-none hover:opacity-70 transition-opacity"
                  style={{ color: COLORS.inkDim }}
                >
                  Admin →
                </button>
              )}
            </div>
            <button
              onClick={() => setShowSidebar(true)}
              className="text-3xl leading-none px-3 py-2 rounded-lg transition-all hover:scale-105"
              style={{ color: COLORS.accent, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}
            >
              ☰
            </button>
          </div>

          {isSafety && (
            <TrainingMatrixAlertBanner
              trainingMatrix={trainingMatrix}
              onOpen={() => { setScreen('safety'); setTrainingMatrixExpanded(true); setEditingTrainingPersonId(null); }}
            />
          )}

          <SidebarMenu
            show={showSidebar}
            onClose={() => setShowSidebar(false)}
            mechanic={currentMechanic}
            isAdmin={isAdmin}
            isSafety={isSafety}
            isForeman={isForeman}
            showBanked={bankedMenuVisible(isAdmin, isSafety, productionShifts, currentMechanic)}
            isProduction={usesShiftScreen(jobTypeFor(currentMechanic))}
          onOpenBoard={(!admins.includes(currentMechanic) && hasBoardAccess(currentMechanic) && (todaysJobChoice === '__mechanic__' || altListFor(currentMechanic).includes('__mechanic__'))) ? () => setScreen('dashboard') : null}
            onNavigate={(s, adminSection) => { setScreen(s); if (adminSection) setExpandedAdmin(adminSection); }}
            onCheckUpdates={async () => {
              try {
                const regs = await navigator.serviceWorker.getRegistrations();
                await Promise.all(regs.map((r) => r.unregister()));
                const keys = await caches.keys();
                await Promise.all(keys.map((k) => caches.delete(k)));
              } catch (e) {
                // ignore — reload will still fetch fresh from network
              }
              window.location.reload(true);
            }}
            onLogout={async () => {
              const keepSession = !!localStorage.getItem('webauthn_cred_' + currentMechanic);
              if (!keepSession && !navigator.onLine) {
                const proceed = confirm("You're offline right now. Logging out means you won't be able to sign back in until you have signal again. Log out anyway?");
                if (!proceed) return;
              }
              if (!keepSession) { await firebase.auth().signOut().catch(() => {}); }
              setCurrentMechanic(null);
              setScreen('login');
              setShowClockInPrompt(false);
            }}
            t={t}
          />

          {(() => {
            const bannerJobType = jobTypeFor(currentMechanic);
            const isOpen = bannerJobType === 'mechanic' ? !!openEntry : !!openProductionShift;
            return (
              <button
                onClick={() => setScreen('shift')}
                className="w-full flex items-center justify-between rounded-2xl px-6 py-6 mb-8 transition-all hover:scale-102 active:scale-98 focus:outline-none focus:ring-2 shop-card"
                style={{
                  background: isOpen ? COLORS.accent : COLORS.surface,
                  border: `3px solid ${isOpen ? COLORS.accent : COLORS.line}`,
                }}
              >
                {bannerJobType === 'mechanic' ? (
                  <React.Fragment>
                    <div className="flex items-center gap-4">
                      <span style={{ fontSize: '2.5rem' }}>⏱️</span>
                      <div className="text-left">
                        <p className="font-display text-xl font-bold" style={{ color: openEntry ? '#1B1F19' : COLORS.ink }}>
                          {openEntry ? t('clockedIn') : t('timeClock')}
                        </p>
                        <p className="text-sm" style={{ color: openEntry ? '#1B1F19' : COLORS.inkDim, opacity: openEntry ? 0.75 : 1 }}>
                          {openEntry ? `${t('clockedInSince')} ${fmtTime(openEntry.clockIn)} — ${t('sinceTapToLog')}` : t('tapToClockIn')}
                        </p>
                      </div>
                    </div>
                    <span style={{ fontSize: '2rem', color: openEntry ? '#1B1F19' : COLORS.inkDim }}>→</span>
                  </React.Fragment>
                ) : (
                  <React.Fragment>
                    <div className="flex items-center gap-4">
                      <span style={{ fontSize: '2.5rem' }}>⏱️</span>
                      <div className="text-left">
                        <p className="font-display text-xl font-bold" style={{ color: openProductionShift ? '#1B1F19' : COLORS.ink }}>
                          {openProductionShift ? 'On shift' : 'Shift'}
                        </p>
                        <p className="text-sm" style={{ color: openProductionShift ? '#1B1F19' : COLORS.inkDim, opacity: openProductionShift ? 0.75 : 1 }}>
                          {openProductionShift ? `${openProductionShift.machine} — since ${fmtTime(openProductionShift.start)}` : 'Tap to clock in for the day'}
                        </p>
                      </div>
                    </div>
                    <span style={{ fontSize: '2rem', color: openProductionShift ? '#1B1F19' : COLORS.inkDim }}>→</span>
                  </React.Fragment>
                )}
              </button>
            );
          })()}

          <div className="relative mb-8">
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="w-full rounded-xl px-5 py-4 text-base focus:outline-none focus:ring-2"
              style={{ background: COLORS.surface, color: COLORS.ink, border: `2px solid ${COLORS.line}` }}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-lg"
                style={{ color: COLORS.inkDim }}
              >
                ✕
              </button>
            )}
          </div>

          {q ? (
            <div>
              <h2 className="font-display text-lg font-semibold uppercase tracking-wide mb-5">
                {searchResults.length} result{searchResults.length !== 1 ? 's' : ''} for "{searchQuery}"
              </h2>
              {searchResults.length === 0 ? (
                <div className="rounded-lg p-10 text-center" style={{ background: COLORS.surface, border: `2px dashed ${COLORS.line}` }}>
                  <p className="text-base" style={{ color: COLORS.inkDim }}>{t('noOrdersMatchSearch')}</p>
                </div>
              ) : (
                <div className="space-y-3">{searchResults.map(renderOrderCard)}</div>
              )}
              {!showDone && <div className="my-3"><Btn variant="ghost" onClick={() => setShowDone(true)}>Show finished jobs</Btn></div>}
            </div>
          ) : (
            <React.Fragment>
              <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
                <h2 className="font-display text-lg font-semibold uppercase tracking-wide">{t('openWorkOrders')}</h2>
                <div className="flex gap-2 flex-wrap">
                  <select
                    value=""
                    onChange={(e) => { if (e.target.value) pullOntoBoard(e.target.value); }}
                    disabled={queuedOrders.length === 0}
                    className="text-xs font-display uppercase tracking-wider font-semibold px-2 py-1.5 rounded-lg focus:outline-none focus:ring-2"
                    style={{ color: COLORS.accent, background: COLORS.surface, border: `1px solid ${COLORS.line}`, opacity: queuedOrders.length === 0 ? 0.5 : 1 }}
                  >
                    <option value="">
                      {queuedOrders.length === 0 ? 'Nothing queued' : `+ Pull a job onto the board (${queuedOrders.length} queued)`}
                    </option>
                    {queuedUnitGroups.map((unit) => (
                      <optgroup key={unit} label={unit}>
                        {queuedByUnit[unit].map((o) => (
                          <option key={o.id} value={o.id}>
                            {getLocalizedText(o.description, lang) || t('noDescription')}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <button
                    onClick={() => setScreen('machines')}
                    className="font-display text-xs uppercase tracking-wider font-semibold px-3 py-2 rounded-lg transition-all hover:scale-105"
                    style={{ color: COLORS.inkDim, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}
                  >
                    {t('viewByMachine')}
                  </button>
                  <label
                    className="font-display font-bold uppercase tracking-wide text-sm px-4 py-3 rounded-xl transition-all cursor-pointer text-center"
                    style={{ background: COLORS.surfaceRaised, color: COLORS.accent, border: `2px solid ${COLORS.accent}` }}
                  >
                    {scanningReceipt ? 'Reading photo…' : '📷 Scan a receipt'}
                    <input
                      type="file"
                      accept="image/*"
                     
                      className="hidden"
                      disabled={scanningReceipt}
                      onChange={(e) => {
                        const file = e.target.files && e.target.files[0];
                        if (file) handleScanReceipt(file);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  <Btn onClick={() => setShowAddOrder((s) => !s)}>{t('newWorkOrder')}</Btn>
                </div>
              </div>

              {showAddOrder && (
                <NewOrderForm
                  mechanics={mechanics}
                  units={units}
                  onCancel={() => { setShowAddOrder(false); setScanReviewData(null); }}
                  onSubmit={(data) => createOrder(data, scanReviewData ? scanReviewData.photoDataUrl : null)}
                  initialDescription={scanReviewData ? scanReviewData.description : ''}
                  initialUnit={scanReviewData ? scanReviewData.unit : ''}
                  scanBanner={!!scanReviewData}
                  samsaraHoursFor={samsaraHoursFor}
                  t={t}
                />
              )}

              {visibleOpenOrders.length === 0 ? (
                <div className="rounded-lg p-10 text-center" style={{ background: COLORS.surface, border: `2px dashed ${COLORS.line}` }}>
                  <p className="font-body text-base mb-2" style={{ color: COLORS.inkDim }}>
                    {queuedOrders.length > 0 ? 'Board is clear' : 'All caught up!'}
                  </p>
                  <p className="font-body text-sm" style={{ color: COLORS.line }}>
                    {queuedOrders.length > 0
                      ? `${queuedOrders.length} job${queuedOrders.length !== 1 ? 's' : ''} waiting in the dropdown above — pull one out when you're ready to start it.`
                      : t('noOpenOrders')}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {visibleOpenOrders.map(renderOrderCard)}
                </div>
              )}
            </React.Fragment>
          )}

          <p className="font-body text-xs mt-12 text-center" style={{ color: COLORS.line }}>All mechanics see the same board in real time</p>
        </div>
      </div>
    );
  }

  // "Add a missed day" for the signed-in person. Machine operators get the
  // production form (machine, block, numbers, downtime & deficiencies);
  // everyone else keeps the plain clock-in / clock-out form.
  const selfMissedDayProps = (onDone) => {
    if (jobTypeFor(currentMechanic) !== 'production') return {};
    return {
      groupedEmployeeOptions: [{ label: 'You', names: [currentMechanic] }],
      jobTypeFor,
      assignedUnitFor,
      unitTypesMap: unitTypes,
      unitOptions: groupedUnitOptions(),
      blocks,
      askExtra: true,
      onSubmitProduction: async (employeeName, date, startLocal, endLocal, machine, block, numbers, setError, downtimes, extraTasks, segments) => {
        if (!endLocal) { setError('Put in the time you finished too.'); return; }
        if (isDayLocked(date)) { setError("That day is locked (more than 7 days ago) — ask admin to add this one for you."); return; }
        let endFixed = endLocal;
        if (new Date(endLocal) <= new Date(startLocal)) { // finished after midnight
          const d = new Date(endLocal); d.setDate(d.getDate() + 1);
          endFixed = isoToLocalInput(d.toISOString());
        }
        if (new Date(endFixed) > new Date(Date.now() + 60000)) { setError("That finish time hasn't happened yet."); return; }
        const clash = productionShifts.some((x) => x.employee === currentMechanic && x.start && x.end && new Date(x.start) < new Date(endFixed) && new Date(x.end) > new Date(startLocal));
        if (clash) { setError('You already have a shift recorded during those hours.'); return; }
        await addManualProductionShift(currentMechanic, date, startLocal, endFixed, machine, block, numbers, downtimes, extraTasks, segments);
        onDone();
      },
    };
  };

  // ---------- MACHINES (grouped by unit) ----------
  if (screen === 'machines') {
    const counts = (unit) => {
      const list = orders.filter((o) => o.unit === unit);
      return {
        Open: list.filter((o) => o.status === 'Open').length,
        'In Progress': list.filter((o) => o.status === 'In Progress').length,
        Done: list.filter((o) => o.status === 'Done').length,
      };
    };
    return (
      <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
        {FONT_STYLE}
        <FireworksOverlay show={showFireworks} />
        <OfflineBanner isOnline={isOnline} pendingCount={pendingWriteCount} />
        <LowVoltageBanner lowUnits={lowVoltageUnits} />
        <OilOverdueBanner overdueUnits={oilBannerUnits} />
        <PinModalOverlay
          pinModal={pinModal}
          pinInput={pinInput}
          setPinInput={setPinInput}
          pinError={pinError}
          onSubmit={submitPin}
          onCancel={cancelPinModal}
          onForgot={forgotPin}
          t={t}
        />
        <EmailPromptOverlay
          show={showEmailPrompt}
          onSave={async (email) => {
            await saveMechanicEmail(currentMechanic, email);
            setShowEmailPrompt(false);
          }}
          onSkip={() => setShowEmailPrompt(false)}
        />
        <PushPromptOverlay
          show={showPushPrompt}
          mechanic={currentMechanic}
          onEnable={async () => {
            await registerPushNotifications(currentMechanic);
            setShowPushPrompt(false);
          }}
          onSkip={() => setShowPushPrompt(false)}
        />
        <BiometricOfferOverlay
          mechanic={offerBiometric}
          onEnable={async () => {
            const name = offerBiometric;
            setOfferBiometric(null);
            try {
              await registerBiometric(name);
            } catch (e) {
              // ignore
            }
          }}
          onSkip={() => setOfferBiometric(null)}
        />
        <div className="max-w-5xl mx-auto">
          <button onClick={() => setScreen(landingScreenFor(currentMechanic))} className="font-display text-xs uppercase tracking-wider mb-6 focus:outline-none hover:opacity-70 transition-opacity" style={{ color: COLORS.inkDim }}>
            {t('backToBoard')}
          </button>

          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-lg font-semibold uppercase tracking-wide">Your machines</h2>
            <Btn variant="ghost" onClick={() => setShowAddUnit((s) => !s)}>+ Add machine</Btn>
          </div>

          {!showDone && <div className="my-3"><Btn variant="ghost" onClick={() => setShowDone(true)}>Show finished jobs</Btn></div>}

          {showAddUnit && (
            <div className="flex flex-col sm:flex-row gap-2 mb-5">
              <input
                value={newUnitName}
                onChange={(e) => setNewUnitName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addUnit(newUnitTypeDraft)}
                placeholder="Unit number, e.g. UNIT-104"
                className="flex-1 rounded-sm px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2"
                style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
              />
              <select
                value={newUnitTypeDraft}
                onChange={(e) => setNewUnitTypeDraft(e.target.value)}
                className="rounded-sm px-3 py-2 text-sm focus:outline-none focus:ring-2"
                style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                title="Optional — tags it for Timesheets tracking"
              >
                <option value="">— Untagged —</option>
                {Object.entries(SUPPORT_TYPE_LABELS).map(([type, label]) => (
                  <option key={type} value={type}>{label}</option>
                ))}
                {Object.entries(MACHINE_TYPE_LABELS).map(([type, label]) => (
                  <option key={type} value={type}>{label}</option>
                ))}
              </select>
              <Btn onClick={() => addUnit(newUnitTypeDraft)}>Add</Btn>
            </div>
          )}

          {units.length === 0 ? (
            <div className="rounded-lg p-10 text-center" style={{ background: COLORS.surface, border: `2px dashed ${COLORS.line}` }}>
              <p className="font-body text-base mb-4" style={{ color: COLORS.inkDim }}>No machines added yet</p>
              <p className="font-body text-sm" style={{ color: COLORS.line }}>Tap "Add machine" above to get started</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {units.map((u) => {
                const c = counts(u);
                const totalJobs = c.Open + c['In Progress'] + c.Done;
                return (
                  <button
                    key={u}
                    onClick={() => { setActiveUnit(u); setScreen('unit'); }}
                    className="text-left rounded-lg p-5 focus:outline-none focus:ring-2 transition-all hover:scale-105 active:scale-95"
                    style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}` }}
                  >
                    <p className="font-mono text-xl font-semibold mb-4 truncate">{u}</p>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span style={{ color: COLORS.open }}>📋 {t('statusOpen')}</span>
                        <span className="font-semibold" style={{ color: COLORS.open }}>{c.Open}</span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span style={{ color: COLORS.progress }}>🔧 {t('statusInProgress')}</span>
                        <span className="font-semibold" style={{ color: COLORS.progress }}>{c['In Progress']}</span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span style={{ color: COLORS.done }}>✓ {t('statusDone')}</span>
                        <span className="font-semibold" style={{ color: COLORS.done }}>{showDone ? c.Done : '–'}</span>
                      </div>
                    </div>
                    {totalJobs > 0 && (
                      <div className="mt-3 pt-3 border-t" style={{ borderColor: COLORS.line }}>
                        <span className="text-xs font-display uppercase tracking-wide" style={{ color: COLORS.inkDim }}>
                          {totalJobs} job{totalJobs !== 1 ? 's' : ''} total
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }


  // ---------- TIME CLOCK ----------
  // ---------- SHIFT (unified — routes by job type) ----------
  if (screen === 'shift') {
    // People with alternates set (e.g. a mechanic who also drives the
    // winch truck) default straight to their normal, primary role — same
    // as everyone else, no extra step. A dropdown further down lets them
    // pick a different one for today on the rare day they need to.
    const effectiveJobType = todaysJobChoice ? jobTypeForValue(todaysJobChoice) : jobTypeFor(currentMechanic);
    const effectiveUnit = todaysJobChoice ? (todaysJobChoice === '__mechanic__' ? '' : todaysJobChoice) : assignedUnitFor(currentMechanic);

    if (showPreTripForm) {
      return (
        <PreTripInspectionForm
          driver={currentMechanic}
          truckUnitName={effectiveUnit}
          units={units}
          unitTypes={unitTypes}
          trailerOnly={preTripTrailerOnly}
          unitPlates={unitPlates}
          onCancel={() => { setShowPreTripForm(false); setPreTripTrailerOnly(false); }}
          onSubmit={async (unitsData, signature) => {
            await submitPreTripInspection(unitsData, signature);
            setShowPreTripForm(false);
            setPreTripTrailerOnly(false);
          }}
        />
      );
    }

    if (showInspectionMode) {
      return (
        <InspectionModeScreen
          driver={currentMechanic}
          allLogs={driverLogs}
          preTrips={preTripInspections}
          unitPlates={unitPlates}
          onExit={() => setShowInspectionMode(false)}
          documents={driverDocuments}
          renewalStatus={permitRenewalStatus}
        />
      );
    }

    // Mechanics get the exact same screen they've always had — this just
    // hands off to it, using the same redirect pattern already used
    // elsewhere in this file (e.g. Order Detail when an order isn't found).
    if (effectiveJobType === 'mechanic') {
      setScreen('timeclock');
      return null;
    }

    // Cooks: a plain clock in / clock out screen. Several punches a day are
    // fine; pay (day or half day) is worked out in Admin → Cook Pay, so no
    // dollar amounts are shown here.
    if (effectiveJobType === 'cook') {
      const today = todayStr();
      const myCookEntries = timesheets
        .filter((t) => t.mechanic === currentMechanic && t.clockIn)
        .sort((a, b) => new Date(b.clockIn) - new Date(a.clockIn));
      const todays = myCookEntries.filter((t) => localDateFromIso(t.clockIn) === today).slice().reverse();
      const todayMs = todays.reduce((sum, t) => sum + (t.clockOut ? Math.max(0, new Date(t.clockOut) - new Date(t.clockIn)) : 0), 0);
      const staleOpen = openEntry && localDateFromIso(openEntry.clockIn) !== today;
      const recentDays = [];
      myCookEntries.filter((t) => t.clockOut).forEach((t) => {
        const d = t.dayType ? t.date : localDateFromIso(t.clockIn);
        if (!t.dayType && d === today) return;
        let row = recentDays.find((r) => r.date === d);
        if (!row) { row = { date: d, ms: 0, punches: [] }; recentDays.push(row); }
        if (t.dayType) { row.dayInfo = cookDayInfo(t); row.notes = t.notes || ''; }
        else row.ms += Math.max(0, new Date(t.clockOut) - new Date(t.clockIn));
        row.punches.push(t);
      });
      recentDays.sort((x, y) => y.date.localeCompare(x.date));
      const cookExisting = myCookEntries.find((t) => t.dayType && t.date === cookDate) || null;
      const cookNotesShown = cookNotes !== null ? cookNotes : (cookExisting ? (cookExisting.notes || '') : '');
      return (
        <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
          {FONT_STYLE}
          <SidebarMenu
            show={showSidebar}
            onClose={() => setShowSidebar(false)}
            mechanic={currentMechanic}
            isProduction={true}
            isForeman={isForeman}
            showBanked={bankedMenuVisible(isAdmin, isSafety, productionShifts, currentMechanic)}
            isAdmin={isAdmin}
            isSafety={isSafety}
            onNavigate={(s, adminSection) => { setScreen(s); if (adminSection) setExpandedAdmin(adminSection); }}
            onCheckUpdates={async () => {
              try {
                const regs = await navigator.serviceWorker.getRegistrations();
                await Promise.all(regs.map((r) => r.unregister()));
                const keys = await caches.keys();
                await Promise.all(keys.map((k) => caches.delete(k)));
              } catch (e) {}
              window.location.reload(true);
            }}
            onLogout={async () => {
              const keepSession = !!localStorage.getItem('webauthn_cred_' + currentMechanic);
              if (!keepSession && !navigator.onLine) {
                const proceed = confirm("You're offline right now. Logging out means you won't be able to sign back in until you have signal again. Log out anyway?");
                if (!proceed) return;
              }
              if (!keepSession) { await firebase.auth().signOut().catch(() => {}); }
              setCurrentMechanic(null);
              setScreen('login');
            }}
            t={t}
          />
          <div className="max-w-lg mx-auto">
            <div className="flex items-center justify-between mb-8">
              <div>
                <p className="font-display text-xs uppercase mb-1" style={{ color: COLORS.accent, letterSpacing: '0.3em' }}>Harder Contracting</p>
                <h1 className="font-display text-2xl font-bold">🍳 Time Clock</h1>
              </div>
              <button onClick={() => setShowSidebar(true)} className="text-3xl leading-none px-3 py-2 rounded-lg" style={{ color: COLORS.accent, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>☰</button>
            </div>

            {staleOpen && (
              <div className="rounded-lg p-4 mb-5" style={{ background: COLORS.surface, border: `2px solid ${COLORS.accent}` }}>
                <p className="text-sm font-semibold mb-1">⚠ You never clocked out on {fmtDate(openEntry.clockIn)}</p>
                <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>You clocked in at {fmtTime(openEntry.clockIn)}. Enter when you actually finished, then clock in again if you're working now.</p>
                <input
                  type="datetime-local"
                  value={cookFixOut}
                  min={openEntry.clockIn ? localDateStr(new Date(openEntry.clockIn)) + 'T' + String(new Date(openEntry.clockIn).getHours()).padStart(2, '0') + ':' + String(new Date(openEntry.clockIn).getMinutes()).padStart(2, '0') : undefined}
                  onChange={(e) => setCookFixOut(e.target.value)}
                  className="w-full rounded-lg px-3 py-2 text-sm mb-3"
                  style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                />
                <Btn
                  onClick={() => {
                    const d = cookFixOut ? new Date(cookFixOut) : null;
                    if (!d || isNaN(d) || d < new Date(openEntry.clockIn) || d > new Date()) { alert('Pick a clock-out time after you clocked in and not in the future.'); return; }
                    cookClockOut(d.toISOString());
                  }}
                >Save clock-out</Btn>
              </div>
            )}

            <ReceiptCard employee={currentMechanic} receipts={receipts} saving={savingReceipt} onSubmit={submitReceipt} />
            {!openEntry ? (
              <div className="rounded-lg p-5 mb-5" style={{ background: COLORS.surface, border: `2px solid ${COLORS.accent}` }}>
                <label className="block mb-3">
                  <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>Day</span>
                  <input type="date" value={cookDate} max={todayStr()} onChange={(e) => { setCookDate(e.target.value); setCookNotes(null); setCookMsg(''); }} className="w-full rounded-lg px-3 py-2 text-sm font-mono" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
                </label>
                {cookExisting && <p className="text-xs mb-2" style={{ color: COLORS.accent }}>Already saved: {cookDayInfo(cookExisting).label}. Tap a button to change it.</p>}
                <label className="block mb-3">
                  <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>What work did you do? (optional)</span>
                  <textarea value={cookNotesShown} onChange={(e) => { setCookNotes(e.target.value); setCookMsg(''); }} rows={3} className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {COOK_DAY_TYPES.map((d) => (
                    <button key={d.key} type="button" disabled={timeClockActionPending} onClick={() => saveCookDay(cookDate, d.key, cookNotesShown)} className="rounded-lg py-4 text-sm font-semibold" style={{ background: cookExisting && cookExisting.dayType === d.key ? COLORS.accent : COLORS.surfaceRaised, color: cookExisting && cookExisting.dayType === d.key ? '#1B1F19' : COLORS.ink, border: `1px solid ${COLORS.line}`, opacity: timeClockActionPending ? 0.5 : 1 }}>{d.label}</button>
                  ))}
                </div>
                {cookMsg && <p className="text-sm mt-3" style={{ color: cookMsg.startsWith('Saved') ? COLORS.done : '#E07A5F' }}>{cookMsg}</p>}
              </div>
            ) : !staleOpen && (
              <div className="rounded-lg p-6 text-center mb-5" style={{ background: COLORS.surface, border: `2px solid ${COLORS.accent}` }}>
                <p className="text-xs uppercase tracking-wide" style={{ color: COLORS.inkDim }}>Old clock-in still open since</p>
                <p className="font-display text-2xl font-bold mb-5">{fmtTime(openEntry.clockIn)}</p>
                <Btn onClick={() => cookClockOut()} disabled={timeClockActionPending}>Clock Out</Btn>
              </div>
            )}

            {recentDays.length > 0 && (
              <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
                <p className="font-display font-semibold text-sm uppercase tracking-wide mb-2">Recent days</p>
                {recentDays.slice(0, 14).map((r) => (
                  <button key={r.date} type="button" onClick={() => { if (r.dayInfo) { setCookDate(r.date); setCookNotes(null); setCookMsg(''); window.scrollTo(0, 0); } }} className="w-full text-left py-1.5 text-sm" style={{ borderTop: `1px solid ${COLORS.line}` }}>
                    <span className="flex items-center justify-between">
                      <span>{new Date(r.date + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                      <span style={{ color: COLORS.inkDim }}>{r.dayInfo ? r.dayInfo.label : fmtHours(r.ms / 3600000)}</span>
                    </span>
                    {r.notes ? <span className="block text-xs" style={{ color: COLORS.inkDim }}>{r.notes}</span> : null}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      );
    }

    const activeType = openProductionShift ? machineType(openProductionShift.machine, unitTypes) : machineType(effectiveUnit, unitTypes);
    const myProductionShifts = productionShifts
      .filter((s) => s.employee === currentMechanic && s.end)
      .sort((a, b) => b.end.localeCompare(a.end))
      .slice(0, 10);

    return (
      <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
        {FONT_STYLE}
        <SidebarMenu
          show={showSidebar}
          onClose={() => setShowSidebar(false)}
          mechanic={currentMechanic}
          isProduction={usesShiftScreen(jobTypeFor(currentMechanic))}
          onOpenBoard={(!admins.includes(currentMechanic) && hasBoardAccess(currentMechanic) && (todaysJobChoice === '__mechanic__' || altListFor(currentMechanic).includes('__mechanic__'))) ? () => setScreen('dashboard') : null}
          isForeman={isForeman}
          showBanked={bankedMenuVisible(isAdmin, isSafety, productionShifts, currentMechanic)}
          isAdmin={isAdmin}
            isSafety={isSafety}
          onNavigate={(s, adminSection) => { setScreen(s); if (adminSection) setExpandedAdmin(adminSection); }}
          onCheckUpdates={async () => {
            try {
              const regs = await navigator.serviceWorker.getRegistrations();
              await Promise.all(regs.map((r) => r.unregister()));
              const keys = await caches.keys();
              await Promise.all(keys.map((k) => caches.delete(k)));
            } catch (e) {}
            window.location.reload(true);
          }}
          onLogout={async () => {
            const keepSession = !!localStorage.getItem('webauthn_cred_' + currentMechanic);
            if (!keepSession && !navigator.onLine) {
              const proceed = confirm("You're offline right now. Logging out means you won't be able to sign back in until you have signal again. Log out anyway?");
              if (!proceed) return;
            }
            if (!keepSession) { await firebase.auth().signOut().catch(() => {}); }
            setCurrentMechanic(null);
            setScreen('login');
          }}
          t={t}
        />
        <div className="max-w-lg mx-auto">
          <div className="flex items-center justify-between mb-8">
            <div>
              <p className="font-display text-xs uppercase mb-1" style={{ color: COLORS.accent, letterSpacing: '0.3em' }}>Harder Contracting</p>
              <h1 className="font-display text-2xl font-bold">Shift</h1>
            </div>
            <button onClick={() => setShowSidebar(true)} className="text-3xl leading-none px-3 py-2 rounded-lg" style={{ color: COLORS.accent, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>☰</button>
          </div>

          {isSafety && (
            <TrainingMatrixAlertBanner
              trainingMatrix={trainingMatrix}
              onOpen={() => { setScreen('safety'); setTrainingMatrixExpanded(true); setEditingTrainingPersonId(null); }}
            />
          )}

          <ReceiptCard employee={currentMechanic} receipts={receipts} saving={savingReceipt} onSubmit={submitReceipt} />
          <UnfinishedNumbersBanner
            shifts={productionShifts.filter((sh) => sh.employee === currentMechanic && sh.end && sh.start && !isDayLocked(localDateFromIso(sh.start)) && missingProductionFields(sh, unitTypes).length > 0)}
            unitTypes={unitTypes}
            onSave={patchOneProductionShift}
          />
          <BankedHoursCard
            shifts={productionShifts.filter((sh) => sh.employee === currentMechanic)}
            onAdd={(target, hrs) => patchOneProductionShift(target.id, { bankedIn: [...(target.bankedIn || []), { hours: hrs, at: new Date().toISOString() }] })}
          />
          {openProductionShift && hoursOpenSince(openProductionShift.start) > STALE_OPEN_HOURS && (
            <StaleShiftBox
              startIso={openProductionShift.start}
              title={'You never ended your shift on ' + fmtDate(openProductionShift.start)}
              shift={openProductionShift}
              extraAsk={needsExtraAnswer(openProductionShift) ? dayExtraTasks(openProductionShift) : null}
              onSave={async (iso, extraFields) => {
                const blank = blankProductionFields(openProductionShift, unitTypes);
                if (blank.length) { alert(productionNumbersMessage(blank)); return; }
                if (!(await checkClockInMatchesLog(openProductionShift))) return;
                if (shiftIsCapped(openProductionShift.machine) && shiftRawHours({ ...openProductionShift, end: iso }) > SHIFT_MAX_HOURS) {
                  alert(`That's more than ${SHIFT_MAX_HOURS} hours. Timesheets can't go over ${SHIFT_MAX_HOURS} hours, so enter the time you actually finished.`);
                  return;
                }
                await patchOneProductionShift(openProductionShift.id, { end: iso, ...extraFields });
                if (TRACK_ELIGIBLE_TYPES.includes(machineType(openProductionShift.machine, unitTypes))) await endMachineTrack('productionShift', openProductionShift.id);
              }}
            />
          )}
          {!openProductionShift ? (
            <div className="rounded-lg p-8 text-center" style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}` }}>
              <p className="text-base mb-5" style={{ color: COLORS.inkDim }}>{checkingShift ? 'Checking your shift…' : 'Not clocked in'}</p>
              <Btn onClick={() => (hasAltRole(currentMechanic) ? setUnitPicker(true) : startProductionShift(effectiveUnit || undefined))} disabled={checkingShift}>Clock In</Btn>
              {unitPickerNode}
            </div>
          ) : (
            <React.Fragment>
              <div className="rounded-lg p-4 mb-5 flex items-center justify-between" style={{ background: COLORS.surface, border: `2px solid ${COLORS.accent}` }}>
                <div>
                  <p className="text-xs uppercase tracking-wide" style={{ color: COLORS.inkDim }}>On shift since</p>
                  <p className="font-display text-lg font-bold">{fmtTime(openProductionShift.start)}</p>
                  {openProductionShift.lunchStart && openProductionShift.lunchEnd && (
                    <p className="text-xs font-mono" style={{ color: COLORS.inkDim }}>{t('breakLabel')}: {fmtTime(openProductionShift.lunchStart)} – {fmtTime(openProductionShift.lunchEnd)}</p>
                  )}
                </div>
                {!openProductionShift.lunchStart && (
                  <Btn variant="ghost" onClick={() => patchOpenProductionShift({ lunchStart: new Date().toISOString() })}>{t('startBreak')}</Btn>
                )}
              </div>
              {openProductionShift.lunchStart && !openProductionShift.lunchEnd && (
                <div className="rounded-lg p-4 mb-5 text-center" style={{ background: COLORS.surface, border: `2px solid ${COLORS.progress}` }}>
                  <p className="text-sm mb-3" style={{ color: COLORS.progress }}>{t('onBreakSince')} {fmtTime(openProductionShift.lunchStart)}</p>
                  <Btn onClick={() => patchOpenProductionShift({ lunchEnd: new Date().toISOString() })}>{t('endBreak')}</Btn>
                </div>
              )}
              {/* Report downtime lives right under the shift header so it's
                  reachable without scrolling past every field. */}
              <div className="mb-5 -mt-2">
                <DowntimeButton
                  activeDowntime={(openProductionShift.downtimeLog || []).find((d) => !d.end)}
                  onStart={startDowntime}
                  onEnd={endDowntime}
                  actionPending={downtimeActionPending}
                  crewOptions={mechanics.filter((m) => m && jobTypeFor(m) === 'mechanic').sort((a, b) => a.localeCompare(b))}
                  currentName={currentMechanic}
                />
                <DeficiencyButton onSubmit={reportDeficiency} />
              </div>

              <Section label="Machine">
                {roleFor(currentMechanic) === 'employee' ? (
                  <div className="rounded-lg px-4 py-2.5 text-base font-semibold" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}>
                    🚜 {openProductionShift.machine}
                  </div>
                ) : (
                  <Select value={openProductionShift.machine} onChange={(e) => patchOpenProductionShift({ machine: e.target.value })}>
                    {units.filter((u) => u && MACHINE_TYPE_LABELS[unitTypes[slugForUnit(u)]]).map((u) => <option key={u} value={u}>{u}</option>)}
                  </Select>
                )}
              </Section>

              {activeType === 'grader' && (() => {
                const rows = openProductionShift.graderBlocks || [];
                const setRows = (next) => patchOpenProductionShift(graderPatch(openProductionShift, next));
                const workedNow = Math.max(0, (Date.now() - new Date(openProductionShift.start)) / 3600000 - shiftBreakHours(openProductionShift, new Date().toISOString()));
                return (
                  <Section label="Blocks worked (billable)">
                    {rows.map((r) => (
                      <div key={r.id} className="flex gap-2 mb-2 items-center">
                        <Select value={r.block} onChange={(e) => setRows(rows.map((x) => (x.id === r.id ? { ...x, block: e.target.value } : x)))} className="flex-1">
                          <option value="" disabled>Select block…</option>
                          {blocks.map((b) => <option key={b} value={b}>{b}</option>)}
                          <option value={GRADER_CAMP}>{GRADER_CAMP}</option>
                        </Select>
                        <TextInput type="number" inputMode="decimal" placeholder="Hours" value={r.hours} onChange={(e) => setRows(rows.map((x) => (x.id === r.id ? { ...x, hours: e.target.value } : x)))} style={{ width: 84 }} />
                        <button type="button" onClick={() => setRows(rows.filter((x) => x.id !== r.id))} className="text-xl px-1" style={{ color: COLORS.inkDim }} aria-label="Remove block">✕</button>
                      </div>
                    ))}
                    <Btn variant="ghost" onClick={() => setRows([...rows, { id: uid(), block: '', hours: '' }])} className="w-full">+ Add a block</Btn>
                    <div className="flex gap-2 mt-2">
                      <TextInput value={newBlockText} onChange={(e) => setNewBlockText(e.target.value)} placeholder="Add new block, e.g. 40-A" className="flex-1" />
                      <Btn onClick={async () => { const nb = newBlockText.trim(); await addBlock(nb); setRows([...rows, { id: uid(), block: nb, hours: '' }]); setNewBlockText(''); }} disabled={!newBlockText.trim()}>Add</Btn>
                    </div>
                    <p className="text-xs mt-2" style={{ color: COLORS.inkDim }}>Blocks add up to {graderRowsTotal(rows).toFixed(2).replace(/\.?0+$/, '') || '0'} h. Shift so far: {workedNow.toFixed(2).replace(/\.?0+$/, '') || '0'} h. They have to match when you clock out.</p>
                  </Section>
                );
              })()}

              {activeType !== 'fuel' && activeType !== 'winch' && activeType !== 'grader' && (
                <Section label="Block number">
                  <div className="flex gap-2">
                    <Select value={openProductionShift.block} onChange={(e) => patchOpenProductionShift({ block: e.target.value })} className="flex-1">
                      <option value="" disabled>Select block…</option>
                      {blocks.map((b) => <option key={b} value={b}>{b}</option>)}
                    </Select>
                  </div>
                  <div className="flex gap-2 mt-2">
                    <TextInput value={newBlockText} onChange={(e) => setNewBlockText(e.target.value)} placeholder="Add new block, e.g. 40-A" className="flex-1" />
                    <Btn onClick={async () => { await addBlock(newBlockText); patchOpenProductionShift({ block: newBlockText.trim() }); setNewBlockText(''); }} disabled={!newBlockText.trim()}>Add</Btn>
                  </div>
                  <Btn variant="ghost" onClick={() => { if (openProductionShift.lunchStart && !openProductionShift.lunchEnd) { alert('End your break first.'); return; } if (!openProductionShift.block) { alert('Pick this block first, then switch to the next one.'); return; } setShowSwitchBlock(true); }} className="w-full mt-2">Switch Block</Btn>
                </Section>
              )}

              {activeType !== 'crawler' && activeType !== 'grader' && activeType !== 'winch' && activeType !== 'fuel' && (
                <Section label="Machine hours">
                  <div className="grid grid-cols-2 gap-3">
                    <TextInput type="number" inputMode="decimal" placeholder="Machine hours start" value={openProductionShift.startHours} onChange={(e) => patchOpenProductionShift({ startHours: e.target.value, startHoursAuto: false })} />
                    <TextInput type="number" inputMode="decimal" placeholder="Stop — fills in at clock-out" value={openProductionShift.endHours} onChange={(e) => patchOpenProductionShift({ endHours: e.target.value, endHoursAuto: false })} />
                  </div>
                </Section>
              )}

              {activeType === 'buncher' && (
                <Section label="Tree count (end of shift)">
                  <TextInput type="number" inputMode="numeric" placeholder="0" value={openProductionShift.trees} onChange={(e) => patchOpenProductionShift({ trees: e.target.value })} />
                </Section>
              )}
              {(activeType === 'skidder' || activeType === 'processor') && (
                <Section label="Production count (end of shift)">
                  <div className="grid grid-cols-2 gap-3">
                    <TextInput type="number" inputMode="numeric" placeholder="Spruce" value={openProductionShift.spruce} onChange={(e) => patchOpenProductionShift({ spruce: e.target.value })} />
                    <TextInput type="number" inputMode="numeric" placeholder="Aspen" value={openProductionShift.aspen} onChange={(e) => patchOpenProductionShift({ aspen: e.target.value })} />
                  </div>
                </Section>
              )}
              {activeType === 'loader' && (
                <Section label="Load count (end of shift)">
                  <div className="grid grid-cols-2 gap-3">
                    <TextInput type="number" inputMode="numeric" placeholder="Loads" value={openProductionShift.loadCount} onChange={(e) => patchOpenProductionShift({ loadCount: e.target.value })} />
                    <TextInput type="number" inputMode="numeric" placeholder="Top piles" value={openProductionShift.topPileCount} onChange={(e) => patchOpenProductionShift({ topPileCount: e.target.value })} />
                  </div>
                </Section>
              )}
              {activeType === 'fuel' && (
                <Section label="Fuel delivery log">
                  <div className="space-y-2">
                    {units.filter((u) => u && MACHINE_TYPE_LABELS[unitTypes[slugForUnit(u)]] && unitTypes[slugForUnit(u)] !== 'fuel').map((u) => (
                      <div key={u} className="rounded-lg p-3 flex items-center justify-between" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
                        <span className="text-sm">{u}</span>
                        <div className="flex items-center gap-2">
                          <input
                            type="number" inputMode="decimal" placeholder="0"
                            value={((openProductionShift.fuelLog || {})[u] || [''])[0] || ''}
                            onChange={(e) => patchOpenProductionShift({ fuelLog: { ...openProductionShift.fuelLog, [u]: [e.target.value] } })}
                            className="w-20 rounded-lg px-2 py-1.5 text-sm text-right font-mono focus:outline-none focus:ring-2"
                            style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                          />
                          <span className="text-xs" style={{ color: COLORS.inkDim }}>L</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </Section>
              )}

              {activeType !== 'grader' && <ExtraTasksEditor shift={openProductionShift} onAdd={addExtraTask} onRemove={removeExtraTask} onEdit={editExtraTask} />}

              <Section label="Notes">
                <textarea
                  value={openProductionShift.notes}
                  onChange={(e) => patchOpenProductionShift({ notes: e.target.value })}
                  placeholder="Anything else worth logging…"
                  rows={3}
                  className="w-full rounded-lg px-4 py-2.5 text-base focus:outline-none focus:ring-2 resize-none"
                  style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                />
              </Section>

              <div className="mt-6 flex gap-2" style={openProductionShift.lunchStart && !openProductionShift.lunchEnd ? { display: 'none' } : undefined}>
                {altOptionsFor(currentMechanic).length > 1 && (
                  <Btn variant="ghost" onClick={() => setShowSwitchMachine(true)} className="flex-1">🔄 Switch Machine</Btn>
                )}
                <Btn onClick={attemptProductionClockOut} className="flex-1">Clock Out</Btn>
              </div>
              {showSwitchBlock && (
                <div style={{ position: 'fixed', inset: 0, zIndex: 150, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'flex-end' }} onClick={() => setShowSwitchBlock(false)}>
                  <div className="w-full p-5" style={{ background: COLORS.bg, borderRadius: '16px 16px 0 0', border: `2px solid ${COLORS.line}`, borderBottom: 'none', maxHeight: '80vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
                    <h2 className="font-display text-lg font-bold mb-1">Switch block</h2>
                    <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>
                      Moving from block {openProductionShift.block}. Switches right away: this block keeps its own hours, trees, loads and piles, and the new block starts its own. Still one timesheet — you sign once when you clock out.</p>
                    <div className="space-y-2 mb-3">
                      {(blocks || []).filter((b) => b !== openProductionShift.block).map((b) => (
                        <button key={b} onClick={() => quickSwitchBlock(b)} className="w-full text-left rounded-lg p-3 font-display font-semibold" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}>{b}</button>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <TextInput value={newSwitchBlockText} onChange={(e) => setNewSwitchBlockText(e.target.value)} placeholder="Or a new block, e.g. 40-A" className="flex-1" />
                      <Btn onClick={() => quickSwitchBlock(newSwitchBlockText)} disabled={!newSwitchBlockText.trim()}>Switch</Btn>
                    </div>
                    <button onClick={() => setShowSwitchBlock(false)} className="text-xs underline mt-3 block" style={{ color: COLORS.inkDim }}>Cancel</button>
                  </div>
                </div>
              )}
              {showSwitchMachine && (
                <div style={{ position: 'fixed', inset: 0, zIndex: 150, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'flex-end' }} onClick={() => setShowSwitchMachine(false)}>
                  <div className="w-full p-5" style={{ background: COLORS.bg, borderRadius: '16px 16px 0 0', border: `2px solid ${COLORS.line}`, borderBottom: 'none' }} onClick={(e) => e.stopPropagation()}>
                    <h2 className="font-display text-lg font-bold mb-1">Switch machine</h2>
                    <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>
                      Switches right away and keeps everything on today's one timesheet. This machine's numbers and block stay with it, and the new machine starts its own. You sign once when you clock out.</p>
                    <div className="space-y-2">
                      {altOptionsFor(currentMechanic).filter((opt) => opt.value !== '__mechanic__' && opt.value !== openProductionShift.machine).map((opt) => (
                        <button
                          key={opt.value}
                          onClick={() => quickSwitchMachine(opt.value)}
                          className="w-full text-left rounded-lg p-3 font-display font-semibold"
                          style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <button onClick={() => setShowSwitchMachine(false)} className="text-xs underline mt-3 block" style={{ color: COLORS.inkDim }}>Cancel</button>
                  </div>
                </div>
              )}
            </React.Fragment>
          )}

          {activeType === 'winch' && (
            <DriverLogSection
              liveOdometer={(() => { const d = samsaraDiagnostics[slugForUnit(effectiveUnit)]; const k = d && d.odometerKm != null ? Math.round(parseFloat(d.odometerKm)) : NaN; return isNaN(k) ? null : k; })()}
              driver={currentMechanic}
              unitName={openDriverLog ? (openDriverLog.unit || effectiveUnit) : effectiveUnit}
              plate={openDriverLog && openDriverLog.plate != null ? openDriverLog.plate : ((unitPlates || {})[slugForUnit(openDriverLog ? (openDriverLog.unit || effectiveUnit) : effectiveUnit)] || '')}
              homeTerminal={openDriverLog && openDriverLog.homeTerminal ? openDriverLog.homeTerminal : myHomeTerminal}
              trailers={openDriverLog ? trailersForLog(openDriverLog, driverLogs, preTripInspections, unitPlates) : []}
              onSavePlate={savePlateForUnit}
              onSaveHome={saveMyHomeTerminal}
              openLog={openDriverLog}
              allLogs={driverLogs}
              onStart={(odo) => startDriverLog(odo, effectiveUnit)}
              onAddStatus={addDriverStatusChange}
              onEnd={endDriverLog}
              onUpdateStatusChange={updateDriverStatusChange}
              hasValidInspection={hasValidInspection(effectiveUnit, currentMechanic)}
              inspectionHoursRemaining={(() => {
                const latest = latestInspectionFor(effectiveUnit, currentMechanic);
                if (!latest) return null;
                const elapsedHrs = (Date.now() - new Date(latest.time).getTime()) / (1000 * 60 * 60);
                return 24 - elapsedHrs;
              })()}
              onOpenPreTrip={openPreTripForm}
              onOpenTrailerPreTrip={() => openPreTripForm(true)}
              onOpenInspectionMode={() => setShowInspectionMode(true)}
              isAdmin={isAdmin}
              documents={driverDocuments}
              onAddDocument={addDriverDocument}
              onDeleteDocument={deleteDriverDocument}
              onRenameDocument={renameDriverDocument}
              uploadingDocument={uploadingDriverDoc}
              renewalStatus={permitRenewalStatus}
            />
          )}

          {activeType === 'winch' && (
            <DriverRecentLogsSection
              driver={currentMechanic}
              allLogs={driverLogs}
              preTrips={preTripInspections}
              unitPlates={unitPlates}
              driverApprovals={driverLogApprovals}
              onSaveLog={updateDriverLog}
              onAddMissed={addMissedStatusChange}
              onUpdateChange={updateDriverStatusChange}
              onRemoveChange={removeDriverStatusChange}
              onBackfillOffDuty={backfillOffDutyDriverLogs}
            />
          )}

          <ProductionClockOutReviewOverlay
            askExtra={needsExtraAnswer(openProductionShift)}
            dayTasks={dayExtraTasks(openProductionShift)}
            show={showProductionClockOutReview}
            shift={openProductionShift}
            mechanic={currentMechanic}
            unitTypes={unitTypes}
            isSwitch={!!pendingSwitchMachine}
            onConfirm={pendingSwitchMachine ? confirmMachineSwitch : confirmProductionClockOut}
            onCancel={() => { setShowProductionClockOutReview(false); setPendingSwitchMachine(null); }}
          />

          {/* Camp iPad: enter a whole finished shift after the fact (no phone in the bush) */}
          {isCampIpad() && !openProductionShift && (showAddMissedDay ? (
            <AddMissedDayForm
              t={t}
              defaultMechanic={currentMechanic}
              {...selfMissedDayProps(() => { setShowAddMissedDay(false); campStateRef.current.quick = true; })}
              onSubmit={async (mechanicName, date, ci, co, ls, le, setError, jobs) => {
                if (isDayLocked(date)) { setError("That day is locked (more than 7 days ago) — ask admin to add this one for you."); return; }
                await addManualEntry(currentMechanic, date, ci, co, ls, le, jobs);
                setShowAddMissedDay(false);
                campStateRef.current.quick = true;
              }}
              onCancel={() => setShowAddMissedDay(false)}
            />
          ) : (
            <button
              onClick={() => setShowAddMissedDay(true)}
              className="w-full text-center text-sm font-display uppercase tracking-wide mb-6 py-3 rounded-lg"
              style={{ color: COLORS.accent, background: COLORS.surface, border: `2px dashed ${COLORS.accent}` }}
            >
              + Enter a shift I already finished
            </button>
          ))}

          <ProductionShiftHistory
            shifts={myProductionShifts}
            editingId={editingShiftId}
            onEdit={(id) => setEditingShiftId(id)}
            onCancelEdit={() => setEditingShiftId(null)}
            onSave={updateProductionShift}
            onDelete={deleteProductionShift}
            unitTypes={unitTypes}
            units={units}
            isAdmin={isAdmin}
            isLocked={(sh) => isDayLocked(localDateFromIso(sh.start || sh.end))}
          />
        </div>
      </div>
    );
  }

  if (screen === 'timeclock') {
    const myEntries = timesheets
      .filter((t) => t.mechanic === currentMechanic)
      .slice()
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.clockIn || '').localeCompare(a.clockIn || ''));
    const onLunch = openEntry && openEntry.lunchStart && !openEntry.lunchEnd;

    return (
      <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
        {FONT_STYLE}
        <OfflineBanner isOnline={isOnline} pendingCount={pendingWriteCount} />
        <LowVoltageBanner lowUnits={lowVoltageUnits} />
        <OilOverdueBanner overdueUnits={oilBannerUnits} />
        <SidebarMenu
          show={showSidebar}
          onClose={() => setShowSidebar(false)}
          mechanic={currentMechanic}
          isProduction={usesShiftScreen(jobTypeFor(currentMechanic))}
          onOpenBoard={(!admins.includes(currentMechanic) && hasBoardAccess(currentMechanic) && (todaysJobChoice === '__mechanic__' || altListFor(currentMechanic).includes('__mechanic__'))) ? () => setScreen('dashboard') : null}
          isForeman={isForeman}
          showBanked={bankedMenuVisible(isAdmin, isSafety, productionShifts, currentMechanic)}
          isAdmin={isAdmin}
            isSafety={isSafety}
          onNavigate={(s, adminSection) => { setScreen(s); if (adminSection) setExpandedAdmin(adminSection); }}
          onCheckUpdates={async () => {
            try {
              const regs = await navigator.serviceWorker.getRegistrations();
              await Promise.all(regs.map((r) => r.unregister()));
              const keys = await caches.keys();
              await Promise.all(keys.map((k) => caches.delete(k)));
            } catch (e) {}
            window.location.reload(true);
          }}
          onLogout={async () => {
            const keepSession = !!localStorage.getItem('webauthn_cred_' + currentMechanic);
            if (!keepSession && !navigator.onLine) {
              const proceed = confirm("You're offline right now. Logging out means you won't be able to sign back in until you have signal again. Log out anyway?");
              if (!proceed) return;
            }
            if (!keepSession) { await firebase.auth().signOut().catch(() => {}); }
            setCurrentMechanic(null);
            setScreen('login');
          }}
          t={t}
        />
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center justify-between mb-6">
            <button onClick={() => setScreen(landingScreenFor(currentMechanic))} className="font-display text-xs uppercase tracking-wider focus:outline-none hover:opacity-70 transition-opacity" style={{ color: COLORS.inkDim }}>
              {isAdmin ? '← Admin' : t('backToBoard')}
            </button>
            <button onClick={() => setShowSidebar(true)} className="text-2xl leading-none px-3 py-1.5 rounded-lg" style={{ color: COLORS.accent, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>☰</button>
          </div>
          <h1 className="font-display text-3xl font-bold mb-2">{t('timeClock')}</h1>
          <p className="text-sm mb-8" style={{ color: COLORS.inkDim }}>{currentMechanic}</p>

          <ReceiptCard employee={currentMechanic} receipts={receipts} saving={savingReceipt} onSubmit={submitReceipt} />
          {openEntry && hoursOpenSince(openEntry.clockIn) > STALE_OPEN_HOURS && (
            <StaleShiftBox
              startIso={openEntry.clockIn}
              title={'You never clocked out on ' + fmtDate(openEntry.clockIn)}
              onSave={async (iso) => { await patchOneTimesheetEntry(openEntry.id, { clockOut: iso }); }}
            />
          )}
          {/* Current status card */}
          <div className="rounded-lg p-6 mb-8 text-center" style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}` }}>
            {!openEntry ? (
              <React.Fragment>
                <p className="text-base mb-5" style={{ color: COLORS.inkDim }}>{checkingShift ? 'Checking your shift…' : t('notClockedIn')}</p>
                <Btn onClick={() => (hasAltRole(currentMechanic) ? setUnitPicker(true) : clockIn())} disabled={timeClockActionPending || checkingShift}>{timeClockActionPending ? '…' : t('clockIn')}</Btn>
                {unitPickerNode}
              </React.Fragment>
            ) : (
              <React.Fragment>
                <p className="font-mono text-sm mb-1" style={{ color: COLORS.inkDim }}>{t('clockedInAt')}</p>
                <p className="font-display text-2xl font-bold mb-5">{fmtTime(openEntry.clockIn)}</p>

                {onLunch ? (
                  <React.Fragment>
                    <p className="text-sm mb-4" style={{ color: COLORS.progress }}>{t('onBreakSince')} {fmtTime(openEntry.lunchStart)}</p>
                    <Btn onClick={endLunch} disabled={timeClockActionPending}>{timeClockActionPending ? '…' : t('endBreak')}</Btn>
                  </React.Fragment>
                ) : (
                  <div className="flex flex-col gap-3 items-center">
                    {openEntry.lunchStart && openEntry.lunchEnd && (
                      <p className="text-xs font-mono" style={{ color: COLORS.inkDim }}>
                        {t('breakLabel')}: {fmtTime(openEntry.lunchStart)} – {fmtTime(openEntry.lunchEnd)}
                      </p>
                    )}
                    <div className="flex gap-3">
                      {!openEntry.lunchStart && (
                        <Btn variant="ghost" onClick={startLunch} disabled={timeClockActionPending}>{timeClockActionPending ? '…' : t('startBreak')}</Btn>
                      )}
                      <Btn onClick={attemptClockOut} disabled={timeClockActionPending}>{t('clockOut')}</Btn>
                    </div>
                  </div>
                )}
              </React.Fragment>
            )}
          </div>

          {lunchPrompt && (
            <div className="fixed inset-0 z-50 p-6" style={{ background: 'rgba(0,0,0,0.75)', minHeight: '100vh' }}>
              <div className="w-full max-w-xs mx-auto my-8 rounded-2xl p-6 overflow-y-auto" style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}`, maxHeight: '85vh' }}>
                <p className="font-display text-lg font-bold mb-3 text-center">{t('noBreakLoggedToday')}</p>
                <p className="text-sm mb-5 text-center" style={{ color: COLORS.inkDim }}>
                  {t('goBackBreakReminder')}
                </p>
                <div className="flex flex-col gap-2">
                  <Btn variant="ghost" onClick={() => setLunchPrompt(false)}>{t('goBack')}</Btn>
                  <Btn variant="danger" onClick={() => { setLunchPrompt(false); setPendingClockOutSkippedLunch(true); }}>{t('workedStraightThrough')}</Btn>
                </div>
              </div>
            </div>
          )}

          <ClockOutReviewOverlay
            show={pendingClockOutSkippedLunch !== null}
            openEntry={openEntry}
            skippedLunch={pendingClockOutSkippedLunch}
            mechanic={currentMechanic}
            onConfirm={(signature, clockOutOverride) => clockOut(pendingClockOutSkippedLunch, signature, clockOutOverride)}
            onCancel={() => setPendingClockOutSkippedLunch(null)}
          />

          {/* Jobs worked on today */}
          {openEntry && (
            <div className="mb-8">
              <h2 className="font-display text-lg font-semibold uppercase tracking-wide mb-4">{t('whatDidYouWorkOn')}</h2>
              <TimesheetJobsEditor entry={openEntry} onAdd={addTimesheetJob} onRemove={removeTimesheetJob} />
            </div>
          )}

          {/* Add a missed day */}
          {showAddMissedDay ? (
            <AddMissedDayForm
              t={t}
              defaultMechanic={currentMechanic}
              {...selfMissedDayProps(() => setShowAddMissedDay(false))}
              onSubmit={async (mechanicName, date, ci, co, ls, le, setError) => {
                if (isDayLocked(date)) {
                  setError("That day is locked (more than 7 days ago) — ask admin to add this one for you.");
                  return;
                }
                await addManualEntry(mechanicName, date, ci, co, ls, le);
                setShowAddMissedDay(false);
              }}
              onCancel={() => setShowAddMissedDay(false)}
            />
          ) : (
            <button
              onClick={() => setShowAddMissedDay(true)}
              className="w-full text-center text-sm font-display uppercase tracking-wide mb-8 py-3 rounded-lg"
              style={{ color: COLORS.accent, background: COLORS.surface, border: `2px dashed ${COLORS.accent}` }}
            >
              + Add a missed day
            </button>
          )}

          {/* Past entries */}
          <div className="rounded-lg p-5 mb-8" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
            <h2 className="font-display text-sm font-bold uppercase tracking-wide mb-1">{t('checkMyHours')}</h2>
            <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>
              {t('checkMyHoursHelp')}
            </p>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <label className="block">
                <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>{t('from')}</span>
                <input
                  type="date"
                  value={mySummaryStart}
                  onChange={(e) => setMySummaryStart(e.target.value)}
                  className="w-full rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2"
                  style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                />
              </label>
              <label className="block">
                <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>{t('to')}</span>
                <input
                  type="date"
                  value={mySummaryEnd}
                  onChange={(e) => setMySummaryEnd(e.target.value)}
                  className="w-full rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2"
                  style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                />
              </label>
            </div>
            {mySummaryStart && mySummaryEnd ? (
              <p className="font-display text-xl font-bold" style={{ color: COLORS.accent }}>
                {fmtHoursDays(
                  myEntries
                    .filter((e) => e.date >= mySummaryStart && e.date <= mySummaryEnd)
                    .reduce((sum, e) => sum + entryHours(e), 0),
                  myEntries
                    .filter((e) => e.date >= mySummaryStart && e.date <= mySummaryEnd)
                    .reduce((sum, e) => sum + cookDaysOf(e), 0)
                )}
              </p>
            ) : (
              <p className="text-sm" style={{ color: COLORS.line }}>{t('pickBothDates')}</p>
            )}
          </div>

          <h2 className="font-display text-lg font-semibold uppercase tracking-wide mb-4">Your recent shifts</h2>
          {myEntries.length === 0 ? (
            <p className="text-sm" style={{ color: COLORS.line }}>No shifts logged yet.</p>
          ) : (
            <div className="space-y-3">
              {myEntries.map((entry) => (
                <TimesheetEntryCard
                  key={entry.id}
                  entry={entry}
                  locked={isDayLocked(entry.date)}
                  canEdit={isAdmin || !isDayLocked(entry.date)}
                  isEditing={editingEntryId === entry.id}
                  onEdit={() => setEditingEntryId(entry.id)}
                  onCancelEdit={() => setEditingEntryId(null)}
                  onSave={async (patch) => {
                    await updateTimesheetEntry(entry.id, patch);
                    setEditingEntryId(null);
                  }}
                  onDelete={() => deleteTimesheetEntry(entry.id)}
                  onAddJob={addTimesheetJob}
                  onRemoveJob={removeTimesheetJob}
                  isAdmin={isAdmin}
                  onConfirmHours={(val) => updateTimesheetEntry(entry.id, { hoursConfirmedGood: val })}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ---------- MY TIMESHEETS (everyone: see + fix your own timecards) ----------
  if (screen === 'prodChart' && isAdmin) {
    return <ProductionChartScreen shifts={productionShifts} unitTypes={unitTypes} onBack={() => setScreen(landingScreenFor(currentMechanic))} isOnline={isOnline} pendingCount={pendingWriteCount} />;
  }

  if (screen === 'bankedHours') {
    const wtShifts = productionShifts.filter((x) => shiftIsCapped(x.machine));
    const mineShifts = wtShifts.filter((x) => x.employee === currentMechanic);
    const myBalance = bankedBalanceFor(mineShifts);
    const byPerson = {};
    wtShifts.forEach((x) => { (byPerson[x.employee] = byPerson[x.employee] || []).push(x); });
    const people = Object.keys(byPerson)
      .map((name) => {
        const list = byPerson[name];
        const bal = bankedBalanceFor(list);
        const since = list.filter((x) => shiftBankedOutHours(x) > 0 && x.start).map((x) => x.start).sort()[0] || null;
        return { name, bal, since };
      })
      .sort((a, b) => b.bal - a.bal || a.name.localeCompare(b.name));
    return (
      <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
        {FONT_STYLE}
        <OfflineBanner isOnline={isOnline} pendingCount={pendingWriteCount} />
        <div className="max-w-3xl mx-auto">
          <button onClick={() => setScreen(landingScreenFor(currentMechanic))} className="font-display text-xs uppercase tracking-wider mb-6 focus:outline-none hover:opacity-70 transition-opacity" style={{ color: COLORS.inkDim }}>
            ← Back
          </button>
          <h1 className="font-display text-3xl font-bold mb-1">🏦 Banked hours</h1>
          <p className="text-xs mb-5" style={{ color: COLORS.inkDim }}>Timesheets on WT1 can't go over {SHIFT_MAX_HOURS} hours. Anything over is banked here, to be added to a day that has room.</p>
          {mineShifts.length > 0 && (
            myBalance > 0 ? (
              <BankedHoursCard
                shifts={mineShifts}
                onAdd={(target, hrs) => patchOneProductionShift(target.id, { bankedIn: [...(target.bankedIn || []), { hours: hrs, at: new Date().toISOString() }] })}
              />
            ) : (
              <div className="rounded-lg p-4 mb-5" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
                <p className="text-sm font-semibold">You have no banked hours.</p>
              </div>
            )
          )}
          {(isAdmin || isSafety) && (
            <React.Fragment>
              <p className="font-display text-xs uppercase tracking-wider mb-2" style={{ color: COLORS.inkDim }}>WT1 employees</p>
              {people.length === 0 ? (
                <p className="text-sm" style={{ color: COLORS.inkDim }}>No WT1 timesheets yet.</p>
              ) : (
                <div className="space-y-2">
                  {people.map((pp) => (
                    <div key={pp.name} className="flex items-center justify-between rounded-lg px-4 py-3" style={{ background: COLORS.surface, border: `1px solid ${pp.bal > 0 ? COLORS.accent : COLORS.line}` }}>
                      <div>
                        <p className="text-sm font-semibold">{pp.name}</p>
                        {pp.bal > 0 && pp.since && <p className="text-xs" style={{ color: COLORS.inkDim }}>Banking since {fmtDate(pp.since)}</p>}
                      </div>
                      <span className="font-bold" style={{ color: pp.bal > 0 ? COLORS.accent : COLORS.inkDim }}>{fmtHours(pp.bal)}</span>
                    </div>
                  ))}
                </div>
              )}
            </React.Fragment>
          )}
        </div>
      </div>
    );
  }

  if (screen === 'myTimesheets') {
    const today = todayStr();
    const myClockEntries = timesheets
      .filter((t) => t.mechanic === currentMechanic)
      .slice()
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.clockIn || '').localeCompare(a.clockIn || ''));
    const myShifts = productionShifts
      .filter((s) => s.employee === currentMechanic && s.end)
      .sort((a, b) => b.end.localeCompare(a.end))
      .slice(0, 60);
    const toLocalInput = (iso) => {
      const d = new Date(iso); const pad = (n) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };
    const staleEntry = openEntry && localDateFromIso(openEntry.clockIn) !== today ? openEntry : null;
    const staleShift = openProductionShift && localDateFromIso(openProductionShift.start) !== today ? openProductionShift : null;
    const closeStale = async (startIso, val, apply) => {
      if (!val) { alert('Pick the date and time you actually finished.'); return; }
      const endMs = new Date(val).getTime();
      if (isNaN(endMs) || endMs <= new Date(startIso).getTime()) { alert('The finish time has to be after you started.'); return; }
      if (endMs > Date.now() + 60000) { alert("That time hasn't happened yet."); return; }
      await apply(new Date(endMs).toISOString());
    };
    const fixBox = (title, startIso, val, setVal, apply) => (
      <div className="rounded-lg p-4 mb-5" style={{ background: COLORS.surface, border: `2px solid ${COLORS.accent}` }}>
        <p className="text-sm font-semibold mb-1">⚠ {title}</p>
        <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>You started on {fmtDate(startIso)} at {fmtTime(startIso)}. Enter when you actually finished.</p>
        <input
          type="datetime-local"
          value={val}
          min={toLocalInput(startIso)}
          max={toLocalInput(new Date().toISOString())}
          onChange={(e) => setVal(e.target.value)}
          className="w-full rounded-lg px-3 py-2 text-sm font-mono mb-3"
          style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
        />
        <Btn onClick={() => closeStale(startIso, val, apply)}>Save finish time</Btn>
      </div>
    );

    return (
      <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
        {FONT_STYLE}
        <OfflineBanner isOnline={isOnline} pendingCount={pendingWriteCount} />
        <div className="max-w-lg mx-auto">
          <button onClick={() => setScreen(landingScreenFor(currentMechanic))} className="font-display text-xs uppercase tracking-wider mb-6 focus:outline-none hover:opacity-70 transition-opacity" style={{ color: COLORS.inkDim }}>
            {t('backToBoard')}
          </button>
          <h1 className="font-display text-3xl font-bold mb-2">🗒️ My Timesheets</h1>
          <p className="text-xs mb-6" style={{ color: COLORS.inkDim }}>Your past shifts. Tap one to fix it. Shifts older than 7 days are locked.</p>

          {staleEntry && fixBox('You never clocked out on ' + fmtDate(staleEntry.clockIn), staleEntry.clockIn, fixOutEntryVal, setFixOutEntryVal, async (iso) => {
            await patchOneTimesheetEntry(staleEntry.id, { clockOut: iso });
            setFixOutEntryVal('');
          })}
          {staleShift && fixBox('You never ended your shift on ' + fmtDate(staleShift.start), staleShift.start, fixOutShiftVal, setFixOutShiftVal, async (iso) => {
            await patchOneProductionShift(staleShift.id, { end: iso });
            if (TRACK_ELIGIBLE_TYPES.includes(machineType(staleShift.machine, unitTypes))) await endMachineTrack('productionShift', staleShift.id);
            setFixOutShiftVal('');
          })}

          {showAddMissedDay ? (
            <AddMissedDayForm
              t={t}
              defaultMechanic={currentMechanic}
              {...selfMissedDayProps(() => setShowAddMissedDay(false))}
              onSubmit={async (mechanicName, date, ci, co, ls, le, setError) => {
                if (isDayLocked(date)) {
                  setError("That day is locked (more than 7 days ago) — ask admin to add this one for you.");
                  return;
                }
                await addManualEntry(mechanicName, date, ci, co, ls, le);
                setShowAddMissedDay(false);
              }}
              onCancel={() => setShowAddMissedDay(false)}
            />
          ) : (
            <button
              onClick={() => setShowAddMissedDay(true)}
              className="w-full text-center text-sm font-display uppercase tracking-wide mb-8 py-3 rounded-lg"
              style={{ color: COLORS.accent, background: COLORS.surface, border: `2px dashed ${COLORS.accent}` }}
            >
              + Add a missed day
            </button>
          )}

          {myClockEntries.length > 0 && (
            <React.Fragment>
              <h2 className="font-display text-lg font-semibold uppercase tracking-wide mb-3">Time clock</h2>
              <div className="space-y-3 mb-8">
                {myClockEntries.map((entry) => (
                  <TimesheetEntryCard
                    key={entry.id}
                    entry={entry}
                    locked={isDayLocked(entry.date)}
                    canEdit={isAdmin || !isDayLocked(entry.date)}
                    isEditing={editingEntryId === entry.id}
                    onEdit={() => setEditingEntryId(entry.id)}
                    onCancelEdit={() => setEditingEntryId(null)}
                    onSave={async (patch) => { await updateTimesheetEntry(entry.id, patch); setEditingEntryId(null); }}
                    onDelete={() => deleteTimesheetEntry(entry.id)}
                    onAddJob={addTimesheetJob}
                    onRemoveJob={removeTimesheetJob}
                    isAdmin={isAdmin}
                    onConfirmHours={(val) => updateTimesheetEntry(entry.id, { hoursConfirmedGood: val })}
                  />
                ))}
              </div>
            </React.Fragment>
          )}

          <ProductionShiftHistory
            shifts={myShifts}
            editingId={editingShiftId}
            onEdit={(id) => setEditingShiftId(id)}
            onCancelEdit={() => setEditingShiftId(null)}
            onSave={updateProductionShift}
            onDelete={deleteProductionShift}
            unitTypes={unitTypes}
            units={units}
            isAdmin={isAdmin}
            isLocked={(sh) => isDayLocked(localDateFromIso(sh.start || sh.end))}
          />

          {myClockEntries.length === 0 && myShifts.length === 0 && (
            <p className="text-sm" style={{ color: COLORS.line }}>No shifts logged yet.</p>
          )}
        </div>
      </div>
    );
  }

  // ---------- TIMESHEETS (admin only) ----------
  const olderButton = (seesEveryone && !isLowData()) ? (
    historyAll
      ? <p className="text-xs my-2" style={{ color: COLORS.inkDim }}>All history loaded.</p>
      : <div className="my-2"><Btn variant="ghost" onClick={() => setOlderWeeks(olderWeeks + 1)}>Load older (showing since {shiftStart.toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })})</Btn></div>
  ) : null;

  if (screen === 'approvals') {
    if (!isAdmin && !isSafety) {
      return (
        <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8 flex items-center justify-center">
          {FONT_STYLE}
          <div className="text-center">
            <p className="font-display text-lg font-bold mb-4">Admins only</p>
            <Btn onClick={() => setScreen(landingScreenFor(currentMechanic))}>Back to board</Btn>
          </div>
        </div>
      );
    }
    return (
      <React.Fragment>
      <ApprovalsPage
        items={approvalItems}
        selectedId={approvalSelectedId}
        onSelect={setApprovalSelectedId}
        showApproved={showApprovedItems}
        onToggleShowApproved={() => setShowApprovedItems((v) => !v)}
        onApprove={approveItem}
        onUnapprove={unapproveItem}
        onBack={() => setScreen(approvalsFrom || 'team')}
        renderEditor={(item) => {
          if (item.kind === 'ts') {
            return (
              <TimesheetEntryCard
                key={item.id}
                entry={item.raw}
                locked={false}
                canEdit={true}
                isEditing={true}
                onEdit={() => {}}
                onCancelEdit={() => {}}
                onSave={(patch) => updateTimesheetEntry(item.id, patch)}
                onDelete={() => deleteTimesheetEntry(item.id)}
                onAddJob={addTimesheetJob}
                onRemoveJob={removeTimesheetJob}
                isAdmin={isAdmin || isSafety}
                onConfirmHours={(val) => updateTimesheetEntry(item.id, { hoursConfirmedGood: val })}
              />
            );
          }
          if (item.kind === 'prod') {
            return (
              <div className="space-y-3">
                <DayReceipts name={item.raw.employee} date={localDateFromIso(item.raw.start || item.raw.end)} />
                {(item.raws || [item.raw]).map((sh) => (
                  <ProductionShiftEditCard
                    key={sh.id}
                    shift={sh}
                    unitTypes={unitTypes}
                    units={units}
                    onCancel={() => {}}
                    onSave={(patch) => updateProductionShift(sh.id, patch)}
                    onDelete={() => deleteProductionShift(sh.id)}
                    isAdmin={isAdmin || isSafety}
                  />
                ))}
              </div>
            );
          }
          return (
            <DriverLogEditCard
              key={item.id}
              log={item.raw}
              trailers={trailersForLog(item.raw, driverLogs, preTripInspections, unitPlates)}
              isWeekApproved={() => false}
              onCloseLog={adminCloseDriverLog}
              onSplitLog={adminSplitDriverLog}
              onSave={(patch) => updateDriverLog(item.id, patch)}
              onDelete={() => deleteDriverLog(item.id)}
              onAddMissed={(status, time, note) => addMissedStatusChange(item.id, status, time, note)}
              onUpdateChange={(changeId, patch) => updateDriverStatusChange(item.id, changeId, patch)}
              onRemoveChange={(changeId) => removeDriverStatusChange(item.id, changeId)}
              onCancel={() => {}}
              isAdmin={isAdmin || isSafety}
            />
          );
        }}
      />
      <div style={{ background: COLORS.bg }} className="px-5 pb-6">{olderButton}</div>
      </React.Fragment>
    );
  }

  if (screen === 'timesheets') {
    if (!isAdmin && !isSafety) {
      return (
        <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8 flex items-center justify-center">
          {FONT_STYLE}
          <div className="text-center">
            <p className="font-display text-lg font-bold mb-4">Admins only</p>
            <Btn onClick={() => setScreen(landingScreenFor(currentMechanic))}>Back to board</Btn>
          </div>
        </div>
      );
    }

    const filtered = timesheets.filter((t) => {
      if (tsFilterMechanic && t.mechanic !== tsFilterMechanic) return false;
      if (tsFilterStart && t.date < tsFilterStart) return false;
      if (tsFilterEnd && t.date > tsFilterEnd) return false;
      return true;
    });

    const totalsByMechanic = {};
    const daysByMechanic = {};
    filtered.forEach((e) => {
      totalsByMechanic[e.mechanic] = (totalsByMechanic[e.mechanic] || 0) + entryHours(e);
      if (cookDaysOf(e)) daysByMechanic[e.mechanic] = (daysByMechanic[e.mechanic] || 0) + cookDaysOf(e);
    });

    // Group shifts by mechanic (each person's shifts together, newest first)
    // instead of interleaving everyone by date.
    const groupedByMechanic = {};
    filtered.forEach((e) => {
      if (!groupedByMechanic[e.mechanic]) groupedByMechanic[e.mechanic] = [];
      groupedByMechanic[e.mechanic].push(e);
    });
    Object.values(groupedByMechanic).forEach((list) => list.sort((a, b) => (b.date || '').localeCompare(a.date || '')));
    const mechanicGroups = Object.keys(groupedByMechanic).sort((a, b) => a.localeCompare(b));

    const clockedInNow = timesheets.filter((t) => !t.clockOut && t.date === todayStr());
    const baseWeekStart = weekStartOf(todayStr());
    const viewedWeekStart = (() => {
      const d = new Date(baseWeekStart + 'T00:00:00');
      d.setDate(d.getDate() + tsWeekOffset * 7);
      return d.toISOString().slice(0, 10);
    })();
    const viewedWeekEnd = weekEndOf(viewedWeekStart);
    const weekEntries = timesheets.filter((t) => t.date >= viewedWeekStart && t.date <= viewedWeekEnd);
    const weekTotalsByMechanic = {};
    const weekDaysByMechanic = {};
    weekEntries.forEach((e) => {
      weekTotalsByMechanic[e.mechanic] = (weekTotalsByMechanic[e.mechanic] || 0) + entryHours(e);
      if (cookDaysOf(e)) weekDaysByMechanic[e.mechanic] = (weekDaysByMechanic[e.mechanic] || 0) + cookDaysOf(e);
    });
    const weekProductionShifts = productionShifts.filter((s) => s.end && s.start && localDateFromIso(s.start) >= viewedWeekStart && localDateFromIso(s.start) <= viewedWeekEnd);

    return (
      <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
        {FONT_STYLE}
        <OfflineBanner isOnline={isOnline} pendingCount={pendingWriteCount} />
        <LowVoltageBanner lowUnits={lowVoltageUnits} />
        <OilOverdueBanner overdueUnits={oilBannerUnits} />
        <div className="max-w-3xl mx-auto">
          <button onClick={() => setScreen(landingScreenFor(currentMechanic))} className="font-display text-xs uppercase tracking-wider mb-6 focus:outline-none hover:opacity-70 transition-opacity" style={{ color: COLORS.inkDim }}>
            {t('backToBoard')}
          </button>
          <div className="flex items-center justify-between mb-8">
            <h1 className="font-display text-3xl font-bold">Timesheets</h1>
            <button onClick={() => setShowTimesheetMigration(true)} className="text-xs underline" style={{ color: COLORS.inkDim }}>🔄 Data migration</button>
          </div>

          {/* Who's clocked in right now */}
          <div className="rounded-lg p-5 mb-8" style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}` }}>
            <h2 className="font-display text-sm font-bold uppercase tracking-wide mb-3">Clocked in right now</h2>
            {clockedInNow.length === 0 ? (
              <p className="text-sm" style={{ color: COLORS.line }}>Nobody's clocked in at the moment.</p>
            ) : (
              <div className="space-y-2">
                {clockedInNow.map((t) => (
                  <div key={t.id} className="flex items-center justify-between">
                    <span className="font-display font-semibold">🟢 {t.mechanic}</span>
                    <span className="font-mono text-sm" style={{ color: COLORS.inkDim }}>
                      {sinceLabel(t.clockIn)}{t.lunchStart && !t.lunchEnd ? ' (on break)' : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Weekly totals, overtime flag, and approval */}
          <div className="rounded-lg p-5 mb-8" style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}` }}>
            <div className="flex items-center justify-between mb-4">
              <button onClick={() => setTsWeekOffset(tsWeekOffset - 1)} className="text-lg px-2" style={{ color: COLORS.inkDim }}>←</button>
              <div className="text-center">
                <p className="font-display font-bold">{fmtWeekRange(viewedWeekStart)}</p>
              </div>
              <button
                onClick={() => setTsWeekOffset(Math.min(0, tsWeekOffset + 1))}
                disabled={tsWeekOffset >= 0}
                className="text-lg px-2"
                style={{ color: COLORS.inkDim, opacity: tsWeekOffset >= 0 ? 0.3 : 1 }}
              >
                →
              </button>
            </div>

            {Object.keys(weekTotalsByMechanic).length === 0 ? (
              <p className="text-sm text-center mb-4" style={{ color: COLORS.line }}>No shifts this week.</p>
            ) : (
              <div className="space-y-2 mb-4">
                {Object.entries(weekTotalsByMechanic).map(([name, hours]) => (
                  <div key={name} className="flex items-center justify-between py-1">
                    <span className="font-display font-semibold">{name}</span>
                    <span className="font-mono flex items-center gap-2">
                      <span style={{ color: COLORS.ink }}>{fmtHours(hours)}</span>
                    </span>
                  </div>
                ))}
              </div>
            )}

            <Btn onClick={() => openApprovalsPage(screen)}>✅ Review timesheets to approve{approvalPendingCount > 0 ? ` (${approvalPendingCount})` : ''}</Btn>
            <div className="flex gap-2 flex-wrap mt-3">
                <Btn variant="ghost" onClick={() => window.print()} disabled={weekEntries.length === 0 && weekProductionShifts.length === 0}>
                  🖨️ Print
                </Btn>
            </div>
            <PrintPortal>
              <WeekReviewTable
                entries={tsFilterMechanic ? weekEntries.filter((e) => e.mechanic === tsFilterMechanic) : weekEntries}
                productionEntries={tsFilterMechanic ? weekProductionShifts.filter((sh) => sh.employee === tsFilterMechanic) : weekProductionShifts}
                printMode
              />
            </PrintPortal>
            <p className="text-xs mt-3 no-print" style={{ color: COLORS.line }}>
              Approve timesheets one at a time on the review page. Workers can edit their own shifts for 7 days, then they lock. If a worker changes an approved timesheet, it goes back to needing approval.
            </p>
          </div>

          {/* Email settings */}
          <div className="rounded-lg p-5 mb-8" style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}` }}>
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
                <span className="text-xs" style={{ color: COLORS.line }}>Turn off to pause the weekly timesheet and backup emails without deleting the addresses above. The monthly summary isn't affected by this.</span>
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

          {/* Add a missed day (any employee) */}
          {showAddMissedDayAdmin ? (
            <AddMissedDayForm
              t={t}
              mechanics={mechanics}
              onSubmit={async (mechanicName, date, ci, co, ls, le, setError) => {
                await addManualEntry(mechanicName, date, ci, co, ls, le);
                setShowAddMissedDayAdmin(false);
              }}
              onCancel={() => setShowAddMissedDayAdmin(false)}
            />
          ) : (
            <button
              onClick={() => setShowAddMissedDayAdmin(true)}
              className="w-full text-center text-sm font-display uppercase tracking-wide mb-6 py-3 rounded-lg"
              style={{ color: COLORS.accent, background: COLORS.surface, border: `2px dashed ${COLORS.accent}` }}
            >
              + Add a missed day for an employee
            </button>
          )}

          {/* Filters */}
          <div className="rounded-lg p-5 mb-6" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
            <select
              value={tsFilterMechanic}
              onChange={(e) => setTsFilterMechanic(e.target.value)}
              className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2"
              style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
            >
              <option value="">Everyone</option>
              {mechanics.map((m) => <option key={m} value={m}>{m}</option>)}
              {/* Former employees (removed from the roster) still have their timesheets on file — keep them filterable. */}
              {Array.from(new Set([...timesheets.map((t) => t.mechanic), ...productionShifts.map((x) => x.employee)]))
                .filter((n) => n && !mechanics.includes(n))
                .sort((a, b) => a.localeCompare(b))
                .map((n) => <option key={n} value={n}>{n} (former)</option>)}
            </select>
            <div className="grid grid-cols-2 gap-3 mt-3">
                <label className="block">
                  <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>From</span>
                  <input
                    type="date"
                    value={tsFilterStart}
                    onChange={(e) => setTsFilterStart(e.target.value)}
                    className="w-full rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2"
                    style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                  />
                </label>
                <label className="block">
                  <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>To</span>
                  <input
                    type="date"
                    value={tsFilterEnd}
                    onChange={(e) => setTsFilterEnd(e.target.value)}
                    className="w-full rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2"
                    style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                  />
                </label>
              </div>
          </div>

          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold uppercase tracking-wide">Totals</h2>
            <Btn variant="ghost" onClick={() => exportTimesheetsFullMonth(false)}>📤 Export & Share (full month)</Btn>
          </div>
          {olderButton}

          {Object.keys(totalsByMechanic).length === 0 ? (
            <p className="text-sm mb-8" style={{ color: COLORS.line }}>No shifts in this range.</p>
          ) : (
            <div className="rounded-lg p-5 mb-8" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
              {Object.entries(totalsByMechanic).map(([name, hours]) => {
                // Same "undefined" data-integrity guard as the combined
                // admin totals below — an entry saved with no mechanic name
                // groups under the literal string "undefined" otherwise.
                const isMissing = !name || name === 'undefined';
                return (
                  <div key={name || '__missing__'} className="flex items-center justify-between py-2" style={{ borderBottom: `1px solid ${COLORS.line}` }}>
                    <span className="font-display font-semibold" style={isMissing ? { color: '#E07A5F' } : undefined}>{isMissing ? '⚠ (missing name — corrupted entry)' : name}</span>
                    <span className="font-mono">{fmtHours(hours)}</span>
                  </div>
                );
              })}
            </div>
          )}

          {tsFilterMechanic && (
          <React.Fragment>
          <h2 className="font-display text-lg font-semibold uppercase tracking-wide mb-4">All shifts</h2>
          <p className="text-xs mb-4" style={{ color: COLORS.line }}>As an admin, you can edit or delete anyone's shift here — including in approved weeks.</p>
          {filtered.length === 0 ? (
            <p className="text-sm" style={{ color: COLORS.line }}>Nothing to show yet.</p>
          ) : (
            <div className="space-y-6">
              {mechanicGroups.map((name) => (
                <div key={name}>
                  <p
                    className="font-display text-xs uppercase tracking-wide mb-2 pb-2 flex items-center justify-between"
                    style={{ color: COLORS.accent, borderBottom: `1px solid ${COLORS.line}` }}
                  >
                    <span>{name}</span>
                    <span>{fmtHoursDays(totalsByMechanic[name] || 0, daysByMechanic[name] || 0)} total</span>
                  </p>
                  <div className="space-y-3">
                    {groupedByMechanic[name].map((entry) => (
                      <TimesheetEntryCard
                        key={entry.id}
                        entry={entry}
                        locked={false}
                        canEdit={true}
                        isEditing={editingEntryId === entry.id}
                        onEdit={() => setEditingEntryId(entry.id)}
                        onCancelEdit={() => setEditingEntryId(null)}
                        onSave={async (patch) => {
                          await updateTimesheetEntry(entry.id, patch);
                          setEditingEntryId(null);
                        }}
                        onDelete={() => deleteTimesheetEntry(entry.id)}
                        onAddJob={addTimesheetJob}
                        onRemoveJob={removeTimesheetJob}
                        isAdmin={isAdmin}
                        onConfirmHours={(val) => updateTimesheetEntry(entry.id, { hoursConfirmedGood: val })}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          </React.Fragment>
          )}
        </div>

        {showTimesheetMigration && (
          <DataMigrationOverlay onClose={() => setShowTimesheetMigration(false)} />
        )}
      </div>
    );
  }

  // ---------- TEAM (admin only) ----------
  if (screen === 'timesheets' || screen === 'team') {
    setScreen('admin');
    return null;
  }

  // ---------- ADMIN (consolidated: team, payroll, production, billing) ----------
  if (screen === 'admin') {
    if (!isAdmin && !isForeman && !isSafety) {
      return (
        <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8 flex items-center justify-center">
          {FONT_STYLE}
          <div className="text-center">
            <p className="font-display text-lg font-bold mb-4">Admins only</p>
            <Btn onClick={() => setScreen(landingScreenFor(currentMechanic))}>Back to board</Btn>
          </div>
        </div>
      );
    }

    // The Safety Coordinator gets the same Admin screen as an admin. Not included: GPS machine tracks (those live on the Maps screen, still admin-only), changing roles, and removing employees.
    const adminAccess = isAdmin || isSafety;

    const filtered = timesheets.filter((t) => {
      if (tsFilterMechanic && t.mechanic !== tsFilterMechanic) return false;
      if (tsFilterStart && t.date < tsFilterStart) return false;
      if (tsFilterEnd && t.date > tsFilterEnd) return false;
      return true;
    });
    // Still-open shifts (clocked in, not yet out) used to be excluded here
    // entirely — that made an in-progress shift invisible in "All Shifts"
    // even though "Clocked In Now" showed the person as on the clock, which
    // looked like the shift (and its timesheet) simply didn't exist. Now an
    // open shift is bucketed by its start date instead of its (nonexistent)
    // end date, so it shows up right away and can be reviewed/edited —
    // e.g. to fix a bad start time — without waiting for it to be closed out.
    const filteredProduction = productionShifts.filter((s) => {
      const d = localDateFromIso(s.start || s.end);
      if (tsFilterMechanic && s.employee !== tsFilterMechanic) return false;
      if (tsFilterStart && d < tsFilterStart) return false;
      if (tsFilterEnd && d > tsFilterEnd) return false;
      return true;
    });
    const totalsByMechanic = {};
    const daysByMechanic = {};
    filtered.forEach((e) => { totalsByMechanic[e.mechanic] = (totalsByMechanic[e.mechanic] || 0) + entryHours(e); if (cookDaysOf(e)) daysByMechanic[e.mechanic] = (daysByMechanic[e.mechanic] || 0) + cookDaysOf(e); });
    const groupedByMechanic = {};
    filtered.forEach((e) => {
      if (!groupedByMechanic[e.mechanic]) groupedByMechanic[e.mechanic] = [];
      groupedByMechanic[e.mechanic].push(e);
    });
    Object.values(groupedByMechanic).forEach((list) => list.sort((a, b) => (b.date || '').localeCompare(a.date || '')));
    const mechanicGroups = Object.keys(groupedByMechanic).sort((a, b) => a.localeCompare(b));
    // Combined per-person timeline — mechanic timesheet entries and
    // production shifts merged together and sorted by date, so a
    // person's WT1 shift shows right alongside their mechanic entries
    // for the same day instead of in a separate section underneath.
    // Each item keeps its own real card (TimesheetEntryCard or
    // ProductionShiftCard/EditCard) — only the ordering is merged.
    const productionHoursByEmployee = {};
    filteredProduction.forEach((s) => {
      if (s.start && s.end) productionHoursByEmployee[s.employee] = (productionHoursByEmployee[s.employee] || 0) + shiftTotalHours(s);
    });
    const combinedNames = Array.from(new Set([...mechanicGroups, ...filteredProduction.map((s) => s.employee)])).sort((a, b) => a.localeCompare(b));
    const combinedByPerson = {};
    combinedNames.forEach((name) => {
      const mechItems = (groupedByMechanic[name] || []).map((e) => ({ kind: 'mechanic', sortDate: e.date || '', data: e }));
      const prodItems = filteredProduction.filter((s) => s.employee === name).map((s) => ({ kind: 'production', sortDate: localDateFromIso(s.start || s.end), data: s }));
      const sortedItems = [...mechItems, ...prodItems].sort((a, b) => (b.sortDate || '').localeCompare(a.sortDate || ''));
      // One timesheet per day: a day's production stretches collapse into a single item.
      const dayItems = [];
      const dayByDate = {};
      sortedItems.forEach((it) => {
        if (it.kind !== 'production') { dayItems.push(it); return; }
        if (dayByDate[it.sortDate]) { dayByDate[it.sortDate].shifts.push(it.data); return; }
        const grp = { kind: 'productionDay', sortDate: it.sortDate, shifts: [it.data], data: it.data };
        dayByDate[it.sortDate] = grp;
        dayItems.push(grp);
      });
      combinedByPerson[name] = dayItems;
    });
    const clockedInNow = timesheets.filter((t) => !t.clockOut && t.date === todayStr());

    const baseWeekStart = weekStartOf(todayStr());
    const viewedWeekStart = (() => {
      const d = new Date(baseWeekStart + 'T00:00:00');
      d.setDate(d.getDate() + tsWeekOffset * 7);
      return d.toISOString().slice(0, 10);
    })();
    const viewedWeekEnd = weekEndOf(viewedWeekStart);
    const weekEntries = timesheets.filter((t) => t.date >= viewedWeekStart && t.date <= viewedWeekEnd);
    const weekTotalsByMechanic = {};
    const weekDaysByMechanic = {};
    weekEntries.forEach((e) => { weekTotalsByMechanic[e.mechanic] = (weekTotalsByMechanic[e.mechanic] || 0) + entryHours(e); if (cookDaysOf(e)) weekDaysByMechanic[e.mechanic] = (weekDaysByMechanic[e.mechanic] || 0) + cookDaysOf(e); });

    const productionClockedInNow = productionShifts.filter((s) => !s.end);
    const recentProductionShifts = productionShifts.filter((s) => s.end).sort((a, b) => b.end.localeCompare(a.end)).slice(0, 20);

    // Combined weekly breakdown for Timesheets — everyone, grouped by job
    // the same way the Employees picker is, with hours plus whatever
    // production number fits their actual machine. Extra/billable hours are
    // tracked separately and never folded into the hours total, since
    // they're for billing only. Fuel deliveries don't show a "production"
    // number here at all — that's what the Fuel Log section is for.
    const weekProductionShifts = productionShifts.filter((s) => s.end && s.start && localDateFromIso(s.start) >= viewedWeekStart && localDateFromIso(s.start) <= viewedWeekEnd);
    const productionWeekByPerson = {};
    weekProductionShifts.forEach((s) => {
      if (!productionWeekByPerson[s.employee]) {
        productionWeekByPerson[s.employee] = { hours: 0, extraHours: 0, trees: 0, spruce: 0, aspen: 0, loadCount: 0, topPileCount: 0 };
      }
      const p = productionWeekByPerson[s.employee];
      p.hours += shiftTotalHours(s);
      p.extraHours += (s.extraTasks || []).reduce((sum, t) => sum + (parseFloat(t.hours) || 0), 0);
      p.trees += parseFloat(s.trees) || 0;
      p.spruce += parseFloat(s.spruce) || 0;
      p.aspen += parseFloat(s.aspen) || 0;
      p.loadCount += parseFloat(s.loadCount) || 0;
      p.topPileCount += parseFloat(s.topPileCount) || 0;
    });
    const weekGroups = groupedEmployees().map((group) => ({
      ...group,
      // Cooks are paid by the day and their days are saved as timesheet entries
      // (not production shifts), so a cook shows up if they have either.
      names: group.names.filter((n) => (group.label === 'Mechanics' ? weekTotalsByMechanic[n] !== undefined : group.label === 'Cooks' ? (weekTotalsByMechanic[n] !== undefined || !!productionWeekByPerson[n]) : productionWeekByPerson[n])),
    })).filter((group) => group.names.length > 0);
    // Safety net: a name might have real hours this week but not exactly
    // match anyone in the current roster (a rename, a spelling difference,
    // anything) — that must never mean the data silently vanishes from
    // view. Catch anything not already shown above and surface it plainly.
    const namesAlreadyShown = new Set(weekGroups.flatMap((g) => g.names));
    const orphanedMechanicNames = Object.keys(weekTotalsByMechanic).filter((n) => !namesAlreadyShown.has(n));
    const orphanedProductionNames = Object.keys(productionWeekByPerson).filter((n) => !namesAlreadyShown.has(n));
    if (orphanedMechanicNames.length > 0 || orphanedProductionNames.length > 0) {
      weekGroups.push({ label: "Needs attention — name doesn't match current roster", names: [...orphanedMechanicNames, ...orphanedProductionNames] });
    }

    // Fuel Log — a completely separate concern from Timesheets/payroll,
    // purely informational tracking of who delivered how much fuel to which
    // unit and when.
    const fuelDeliveries = [];
    productionShifts.forEach((s) => {
      if (machineType(s.machine, unitTypes) !== 'fuel' || !s.fuelLog) return;
      Object.entries(s.fuelLog).forEach(([receivingUnit, amounts]) => {
        const liters = (amounts || []).reduce((sum, v) => sum + (parseFloat(v) || 0), 0);
        if (liters > 0) {
          fuelDeliveries.push({ date: localDateFromIso(s.start || s.end), truck: s.machine, receivingUnit, liters });
        }
      });
    });
    const fuelByUnit = {};
    fuelDeliveries.forEach((d) => {
      if (!fuelByUnit[d.receivingUnit]) fuelByUnit[d.receivingUnit] = { total: 0, monthly: {} };
      fuelByUnit[d.receivingUnit].total += d.liters;
      const month = d.date.slice(0, 7);
      fuelByUnit[d.receivingUnit].monthly[month] = (fuelByUnit[d.receivingUnit].monthly[month] || 0) + d.liters;
    });
    const fuelGroups = [];
    Object.entries(MACHINE_TYPE_LABELS).forEach(([type, label]) => {
      const unitsOfType = units.filter((u) => u && unitTypes[slugForUnit(u)] === type && fuelByUnit[u]);
      if (unitsOfType.length > 0) fuelGroups.push({ label, units: unitsOfType });
    });
    const taggedFuelUnits = new Set(fuelGroups.flatMap((g) => g.units));
    const untrackedUnits = Object.keys(fuelByUnit).filter((u) => !taggedFuelUnits.has(u));
    if (untrackedUnits.length > 0) fuelGroups.push({ label: 'Other', units: untrackedUnits });

    // Log Book — grouped into one folder per driver, since there may be
    // more than one winch truck driver eventually. A driver's folder shows
    // up here as soon as they've ever logged anything, regardless of the
    // currently viewed week.
    const driverLogWeekStart = (() => {
      const d = new Date(weekStartOf(todayStr()) + 'T00:00:00');
      d.setDate(d.getDate() + driverLogWeekOffset * 7);
      return localDateStr(d);
    })();
    const driverLogWeekEnd = weekEndOf(driverLogWeekStart);
    const driverNames = [...new Set(driverLogs.map((l) => l.driver))].sort((a, b) => a.localeCompare(b));
    const driverLogsThisWeek = (name) => driverLogs
      .filter((l) => l.driver === name && l.start.slice(0, 10) >= driverLogWeekStart && l.start.slice(0, 10) <= driverLogWeekEnd)
      .sort((a, b) => b.start.localeCompare(a.start));

    // Pre-Trip inspections — grouped by unit rather than by driver, since
    // what matters here is a given vehicle's own inspection history, and a
    // unit might get inspected by more than one driver over time.
    const preTripUnitNames = [...new Set(preTripInspections.flatMap((insp) => (insp.units || []).map((u) => u.unitName)))].sort((a, b) => a.localeCompare(b));
    const preTripInspectionsForUnit = (unitName) => preTripInspections
      .filter((insp) => (insp.units || []).some((u) => u.unitName === unitName))
      .sort((a, b) => b.time.localeCompare(a.time));

    return (
      <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
        {FONT_STYLE}
        <OfflineBanner isOnline={isOnline} pendingCount={pendingWriteCount} />
        <LowVoltageBanner lowUnits={lowVoltageUnits} />
        {isSafety && <ChangedItemsBanner count={approvalChangedCount} onOpen={() => openApprovalsPage(screen)} />}
        {isSafety && <UnfinishedNumbersAdminBanner items={approvalItems} onOpen={() => openApprovalsPage(screen)} />}
        <OilOverdueBanner overdueUnits={oilBannerUnits} />
        <SidebarMenu
          show={showSidebar}
          onClose={() => setShowSidebar(false)}
          mechanic={currentMechanic}
          isAdmin={isAdmin}
            isSafety={isSafety}
          isForeman={isForeman}
          showBanked={bankedMenuVisible(isAdmin, isSafety, productionShifts, currentMechanic)}
          isProduction={usesShiftScreen(jobTypeFor(currentMechanic))}
          onOpenBoard={(!admins.includes(currentMechanic) && hasBoardAccess(currentMechanic) && (todaysJobChoice === '__mechanic__' || altListFor(currentMechanic).includes('__mechanic__'))) ? () => setScreen('dashboard') : null}
          onNavigate={(s, adminSection) => { setScreen(s); if (adminSection) setExpandedAdmin(adminSection); }}
          onCheckUpdates={async () => {
            try {
              const regs = await navigator.serviceWorker.getRegistrations();
              await Promise.all(regs.map((r) => r.unregister()));
              const keys = await caches.keys();
              await Promise.all(keys.map((k) => caches.delete(k)));
            } catch (e) {
              // ignore — reload will still fetch fresh from network
            }
            window.location.reload(true);
          }}
          onLogout={async () => {
            const keepSession = !!localStorage.getItem('webauthn_cred_' + currentMechanic);
            if (!keepSession && !navigator.onLine) {
              const proceed = confirm("You're offline right now. Logging out means you won't be able to sign back in until you have signal again. Log out anyway?");
              if (!proceed) return;
            }
            if (!keepSession) { await firebase.auth().signOut().catch(() => {}); }
            setCurrentMechanic(null);
            setScreen('login');
          }}
          t={t}
        />
        <div className="max-w-3xl mx-auto">
          {!isAdmin && (
            <button onClick={() => setScreen(landingScreenFor(currentMechanic))} className="font-display text-xs uppercase tracking-wider mb-6 focus:outline-none hover:opacity-70 transition-opacity" style={{ color: COLORS.inkDim }}>
              {t('backToBoard')}
            </button>
          )}
          <div className="flex items-center justify-between mb-2">
            <h1 className="font-display text-3xl font-bold">Admin</h1>
            <button
              onClick={() => setShowSidebar(true)}
              className="text-3xl leading-none px-3 py-2 rounded-lg transition-all hover:scale-105"
              style={{ color: COLORS.accent, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}
            >
              ☰
            </button>
          </div>

          {isSafety && (
            <TrainingMatrixAlertBanner
              trainingMatrix={trainingMatrix}
              onOpen={() => { setScreen('safety'); setTrainingMatrixExpanded(true); setEditingTrainingPersonId(null); }}
            />
          )}

          {adminAccess && (
          <button
            onClick={() => setScreen('pdtTranslations')}
            className="font-display text-xs uppercase tracking-wider font-semibold px-3 py-2 rounded-lg mb-6"
            style={{ color: COLORS.accent, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}
          >
            🌐 Plautdietsch Translations
          </button>
          )}

          {adminAccess && (
          <button
            onClick={() => setScreen('dashboard')}
            className="w-full flex items-center justify-between rounded-lg px-4 py-3.5 mb-3 font-display font-semibold text-sm uppercase tracking-wide"
            style={{ color: COLORS.ink, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}
          >
            <span>📋 Work Order Board</span>
            <span style={{ color: COLORS.inkDim }}>→</span>
          </button>
          )}

          {adminAccess && (
          <button
            onClick={() => setScreen('maps')}
            className="w-full flex items-center justify-between rounded-lg px-4 py-3.5 mb-3 font-display font-semibold text-sm uppercase tracking-wide"
            style={{ color: COLORS.ink, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}
          >
            <span>🗺️ Maps</span>
            <span style={{ color: COLORS.inkDim }}>→</span>
          </button>
          )}

          {adminAccess && (
          <button
            onClick={() => setScreen('highwayMap')}
            className="w-full flex items-center justify-between rounded-lg px-4 py-3.5 mb-3 font-display font-semibold text-sm uppercase tracking-wide"
            style={{ color: COLORS.ink, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}
          >
            <span>🛣️ Highway Map</span>
            <span style={{ color: COLORS.inkDim }}>→</span>
          </button>
          )}

          {(isAdmin || isSafety || isForeman) && (
          <button
            onClick={() => setScreen('safety')}
            className="w-full flex items-center justify-between rounded-lg px-4 py-3.5 mb-3 font-display font-semibold text-sm uppercase tracking-wide"
            style={{ color: COLORS.ink, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}
          >
            <span>🦺 Safety</span>
            <span style={{ color: COLORS.inkDim }}>→</span>
          </button>
          )}

          <AdminSection
            icon="👥"
            title="Employees & Invites"
            expanded={expandedAdmin === 'employees'}
            onToggle={() => setExpandedAdmin(expandedAdmin === 'employees' ? null : 'employees')}
          >
          {/* ---- Invite ---- */}
          {(isAdmin || isSafety) && (
          <div className="rounded-lg p-5 mb-6" style={{ background: COLORS.surface, border: `2px dashed ${COLORS.accent}` }}>
            <p className="font-display text-sm uppercase tracking-wide mb-2" style={{ color: COLORS.accent }}>+ Invite a new employee</p>
            <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>
              Accounts can only be created via an invite link — pick their role and job, then send them the link this generates.
            </p>
            <div className="flex gap-2 mb-2">
              <input
                value={inviteNameDraft}
                onChange={(e) => setInviteNameDraft(e.target.value)}
                placeholder="Their name"
                className="flex-1 rounded-lg px-4 py-2 text-base focus:outline-none focus:ring-2"
                style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
              />
            </div>
            <div className="mb-2">
              <input
                type="email"
                value={inviteEmailDraft}
                onChange={(e) => setInviteEmailDraft(e.target.value)}
                placeholder="Their email (optional — they'll be asked for it themselves after signing up)"
                className="w-full rounded-lg px-4 py-2 text-base focus:outline-none focus:ring-2"
                style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
              />
            </div>
            <div className="mb-2">
              <select
                value={inviteRoleDraft}
                onChange={(e) => setInviteRoleDraft(e.target.value)}
                className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2"
                style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
              >
                <option value="employee">Employee</option>
                <option value="foreman">Foreman</option>
                <option value="admin">Admin</option>
                <option value="safety">Safety Coordinator</option>
              </select>
            </div>
            <div className="mb-3">
              <select
                value={addingUnitAtInvite ? '__new__' : inviteUnitDraft}
                onChange={(e) => {
                  if (e.target.value === '__new__') {
                    setAddingUnitAtInvite(true);
                    setInviteUnitDraft('');
                  } else {
                    setAddingUnitAtInvite(false);
                    setInviteUnitDraft(e.target.value);
                  }
                }}
                className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2"
                style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
              >
                <option value="">— No unit · hourly (mechanic / foreman) —</option>
                <option value="__day__">👷 Day rate (foreman, no machine)</option>
                <option value="__cook__">🍳 Cook (no machine, day rate)</option>
                {groupedUnitOptions().map((group) => (
                  <optgroup key={group.label} label={group.label}>
                    {group.units.map((u) => <option key={u} value={u}>{u}</option>)}
                  </optgroup>
                ))}
                <option value="__new__">+ Add a new unit…</option>
              </select>
              {addingUnitAtInvite ? (
                <div className="mt-2 space-y-2">
                  <TextInput value={newInviteUnitName} onChange={(e) => setNewInviteUnitName(e.target.value)} placeholder="Unit number, e.g. UNIT-104" className="w-full" />
                  <select
                    value={newInviteUnitType}
                    onChange={(e) => setNewInviteUnitType(e.target.value)}
                    className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2"
                    style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                  >
                    <option value="">— Untagged —</option>
                    {Object.entries(SUPPORT_TYPE_LABELS).map(([type, label]) => (
                  <option key={type} value={type}>{label}</option>
                ))}
                    {Object.entries(MACHINE_TYPE_LABELS).map(([type, label]) => (
                      <option key={type} value={type}>{label}</option>
                    ))}
                  </select>
                </div>
              ) : (
                <p className="text-xs mt-1" style={{ color: COLORS.inkDim }}>Picking their unit is what makes them a mechanic or an operator — a Service Truck means mechanic, any machine means operator. Reassignable anytime below.</p>
              )}
            </div>
            <div className="mb-3">
              <p className="font-display text-xs uppercase tracking-wide mb-1" style={{ color: COLORS.accent }}>Required training before app access</p>
              <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Check anything this person must complete before they can use the app — they'll be walked through these right after setting their PIN, and locked out of everything else until they're done.</p>
              <div className="rounded-lg p-2 max-h-64 overflow-y-auto" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>
                <TrainingChecklist
                  selected={inviteTrainingDraft}
                  onToggle={(key) => setInviteTrainingDraft((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]))}
                />
              </div>
            </div>
            <Btn
              onClick={async () => {
                setGeneratingInvite(true);
                let unitToUse = inviteUnitDraft;
                if (addingUnitAtInvite && newInviteUnitName.trim()) {
                  const name = newInviteUnitName.trim();
                  if (!units.includes(name)) await persistMeta(mechanics, [...units, name]);
                  if (newInviteUnitType) await firebase.database().ref('unitTypes/' + slugForUnit(name)).set(newInviteUnitType).catch(() => alert("Couldn't save the type tag — check your signal and try again."));
                  unitToUse = name;
                  setInviteUnitDraft(name);
                  setAddingUnitAtInvite(false);
                  setNewInviteUnitName('');
                  setNewInviteUnitType('');
                }
                if (inviteEmailDraft.trim()) await saveMechanicEmail(inviteNameDraft, inviteEmailDraft);
                const link = await generateInvite(inviteNameDraft, unitToUse, inviteTrainingDraft);
                setGeneratedInviteLink(link);
                setInviteTrainingDraft([]);
                setGeneratingInvite(false);
              }}
              disabled={!inviteNameDraft.trim() || generatingInvite}
            >
              {generatingInvite ? '…' : 'Generate link'}
            </Btn>
            {generatedInviteLink && (
              <div className="rounded-lg p-3 mt-3" style={{ background: COLORS.surfaceRaised }}>
                <p className="text-xs mb-2 break-all font-mono" style={{ color: COLORS.ink }}>{generatedInviteLink}</p>
                <div className="flex gap-2 flex-wrap">
                  <button
                    onClick={() => {
                      const body = encodeURIComponent(`Harder Contracting — join the team: ${generatedInviteLink}`);
                      // iOS wants "sms:&body=", Android wants "sms:?body=" — the
                      // wrong separator silently fails to prefill the message on
                      // some phones, so this picks the one that matches the
                      // device actually being used to tap the button.
                      const isAndroid = /Android/i.test(navigator.userAgent);
                      window.location.href = `sms:${isAndroid ? '?' : '&'}body=${body}`;
                    }}
                    className="text-xs font-display uppercase tracking-wider font-semibold px-3 py-2 rounded-lg"
                    style={{ color: COLORS.accent, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}
                  >
                    📱 Text this link
                  </button>
                  <button
                    onClick={async () => {
                      if (navigator.share) {
                        navigator.share({ title: 'Harder Contracting — join the team', url: generatedInviteLink }).catch(() => {});
                      } else {
                        navigator.clipboard.writeText(generatedInviteLink).catch(() => {});
                      }
                    }}
                    className="text-xs font-display uppercase tracking-wider font-semibold px-3 py-2 rounded-lg"
                    style={{ color: COLORS.accent, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}
                  >
                    {navigator.share ? 'Share link' : 'Copy link'}
                  </button>
                  <button
                    onClick={() => { setGeneratedInviteLink(null); setInviteNameDraft(''); }}
                    className="text-xs underline"
                    style={{ color: COLORS.inkDim }}
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
          )}

          {/* ---- Employees: role + job + machine ---- */}

          {isAdmin && !boardAccess._on && (
            <div className="rounded-lg p-4 mb-4" style={{ background: COLORS.surface, border: `2px solid ${COLORS.accent}` }}>
              <p className="font-display font-bold text-sm uppercase tracking-wide mb-1">Who gets the work order board?</p>
              <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>Ticked people have it now. Untick anyone who shouldn't, then save. After that, new people start without it.</p>
              {mechanics.filter((m) => !admins.includes(m)).sort((a, b) => a.localeCompare(b)).map((m) => (
                <label key={m} className="flex items-center gap-3 py-1.5 text-sm">
                  <input type="checkbox" checked={m in boardDraft ? boardDraft[m] : boardByDefault(m)} onChange={(e) => setBoardDraft({ ...boardDraft, [m]: e.target.checked })} />
                  <span>{m}</span>
                </label>
              ))}
              <div className="mt-3">
                <Btn onClick={() => {
                  const next = { _on: true };
                  mechanics.forEach((m) => { next[slugForMechanic(m)] = admins.includes(m) || (m in boardDraft ? boardDraft[m] : boardByDefault(m)); });
                  firebase.database().ref('boardAccess').set(next).catch(boardSaveFailed);
                }}>Save</Btn>
              </div>
            </div>
          )}
          <label className="block mb-4">
            <select
              value={expandedEmployee || ''}
              onChange={(e) => setExpandedEmployee(e.target.value || null)}
              className="w-full rounded-lg px-4 py-3 text-base focus:outline-none focus:ring-2"
              style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
            >
              <option value="">Employees</option>
              {groupedEmployees().map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.names.map((m) => (
                    <option key={m} value={m}>
                      {m}{m === currentMechanic ? ' (you)' : ''} — {roleFor(m)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>

          {expandedEmployee && mechanics.includes(expandedEmployee) && (() => {
            const m = expandedEmployee;
            const isSelf = m === currentMechanic;
            const mIsAdmin = admins.includes(m);
            return (
              <div className="rounded-lg p-4 mb-8" style={{ background: COLORS.surface, border: `2px solid ${COLORS.accent}` }}>
                <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
                  <div className="flex items-center gap-2">
                    <p className="font-display font-bold text-lg">{m}</p>
                    {isSelf && <span className="text-xs" style={{ color: COLORS.inkDim }}>(you)</span>}
                  </div>
                  <div className="flex gap-2">
                    {isAdmin ? (
                      <select
                        value={roleFor(m)}
                        onChange={(e) => setRoleFor(m, e.target.value)}
                        disabled={isSelf}
                        title={isSelf ? 'Ask another admin to change your own access' : undefined}
                        className="text-xs rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2"
                        style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}`, opacity: isSelf ? 0.5 : 1 }}
                      >
                        <option value="employee">Employee</option>
                        <option value="foreman">Foreman</option>
                        <option value="admin">Admin</option>
                        <option value="safety">Safety Coordinator</option>
                      </select>
                    ) : (
                      <span className="text-xs uppercase tracking-wide px-2 py-1.5" style={{ color: COLORS.accent }}>{roleFor(m) === 'safety' ? 'Safety Coordinator' : roleFor(m)}</span>
                    )}
                    <span className="text-xs px-2 py-1.5" style={{ color: COLORS.inkDim }}>{jobTypeFor(m) === 'mechanic' ? '🔧 Mechanic' : jobTypeFor(m) === 'cook' ? (assignedUnitFor(m) === '__day__' ? '👷 Day rate' : '🍳 Cook') : '⏱️ Operator'}</span>
                  </div>
                </div>

                {isAdmin && boardAccess._on && (
                  <label className="flex items-center gap-3 mb-3 text-sm">
                    <input type="checkbox" checked={hasBoardAccess(m)} disabled={mIsAdmin} onChange={(e) => firebase.database().ref('boardAccess/' + slugForMechanic(m)).set(e.target.checked).catch(boardSaveFailed)} />
                    <span>Work order board{mIsAdmin ? ' (admins always have it)' : ''}</span>
                  </label>
                )}

                {adminAccess ? (
                  <select
                    value={assignedUnitFor(m)}
                    onChange={(e) => setAssignedUnit(m, e.target.value)}
                    className="text-xs rounded-lg px-2 py-1.5 w-full mb-3 focus:outline-none focus:ring-2"
                    style={{ background: COLORS.surfaceRaised, color: COLORS.inkDim, border: `1px solid ${COLORS.line}` }}
                  >
                    <option value="">— No unit · hourly (mechanic / foreman) —</option>
                    <option value="__day__">👷 Day rate (foreman, no machine)</option>
                    <option value="__cook__">🍳 Cook (no machine, day rate)</option>
                    {groupedUnitOptions().map((group) => (
                      <optgroup key={group.label} label={group.label}>
                        {group.units.map((u) => <option key={u} value={u}>{u}</option>)}
                      </optgroup>
                    ))}
                  </select>
                ) : (
                  <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>
                    {jobTypeFor(m) === 'cook' ? (assignedUnitFor(m) === '__day__' ? '👷 Day rate' : '🍳 Cook') : assignedUnitFor(m) ? `${jobTypeFor(m) === 'mechanic' ? '🚚' : '🚜'} ${assignedUnitFor(m)}` : 'No unit assigned'}
                  </p>
                )}

                {adminAccess && (
                  <div className="mb-3">
                    <span className="text-xs block mb-2" style={{ color: COLORS.inkDim }}>Alternate jobs (optional) — check any others this person regularly switches into</span>
                    <button
                      onClick={() => setAltJobsDropdownOpen(!altJobsDropdownOpen)}
                      className="w-full flex items-center justify-between rounded-lg px-3 py-2.5 text-sm"
                      style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                    >
                      <span>
                        {altListFor(m).length === 0
                          ? '— None selected —'
                          : altListFor(m).map((v) => (v === '__mechanic__' ? 'Mechanic' : v)).join(', ')}
                      </span>
                      <span style={{ color: COLORS.inkDim }}>{altJobsDropdownOpen ? '▲' : '▼'}</span>
                    </button>
                    {altJobsDropdownOpen && (
                      <div className="rounded-lg p-3 mt-1" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>
                        <label className="flex items-center gap-2 text-xs py-0.5">
                          <input
                            type="checkbox"
                            checked={altListFor(m).includes('__mechanic__')}
                            onChange={() => toggleAltAssignedUnit(m, '__mechanic__')}
                          />
                          Mechanic (no unit)
                        </label>
                        {groupedUnitOptions().map((group) => (
                          <div key={group.label}>
                            <p className="text-xs font-display uppercase tracking-wide mt-2 mb-1" style={{ color: COLORS.accent }}>{group.label}</p>
                            {group.units.map((u) => (
                              <label key={u} className="flex items-center gap-2 text-xs py-0.5">
                                <input
                                  type="checkbox"
                                  checked={altListFor(m).includes(u)}
                                  onChange={() => toggleAltAssignedUnit(m, u)}
                                />
                                {u}
                              </label>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {adminAccess && (
                  <EmployeeEmailEditor
                    key={m}
                    name={m}
                    currentEmail={mechanicEmails[slugForMechanic(m)] || ''}
                    onSave={(email) => saveMechanicEmail(m, email)}
                  />
                )}

                {(isAdmin || isSafety || isForeman) && pendingRequiredTrainingFor(m).length > 0 && (
                  <div className="rounded-lg p-2 mb-3" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>
                    <p className="text-xs font-semibold mb-1" style={{ color: COLORS.inkDim }}>🔒 Must finish before {m} can use the app:</p>
                    {pendingRequiredTrainingFor(m).map((ck) => (
                      <div key={ck} className="flex items-center justify-between gap-2 py-1">
                        <span className="text-sm">{((TRAINING_COURSES[ck] || EXTERNAL_TRAINING_COURSES[ck] || {}).label) || ck}</span>
                        <Btn variant="ghost" onClick={() => { if (window.confirm('Skip this course for now? ' + m + ' gets into the app right away. It stays on their list as a reminder until done.')) skipRequiredTraining(m, ck); }}>Skip for now</Btn>
                      </div>
                    ))}
                  </div>
                )}

                {(isAdmin || isSafety || isForeman) && (
                  <div className="mb-3">
                    <button
                      onClick={() => setEditingTrainingFor(editingTrainingFor === m ? null : m)}
                      className="text-xs font-display uppercase tracking-wider underline"
                      style={{ color: COLORS.inkDim }}
                    >
                      🎓 Assigned training: {(assignedTraining[slugForMechanic(m)] || []).length || 'None'}
                    </button>
                    {editingTrainingFor === m && (
                      <div className="rounded-lg p-2 mt-2 max-h-64 overflow-y-auto" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>
                        <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Doesn't lock them out of the app — just adds a reminder on their Safety page until each item is done.</p>
                        <TrainingChecklist
                          selected={assignedTraining[slugForMechanic(m)] || []}
                          onToggle={(key) => toggleAssignedTraining(m, key)}
                        />
                      </div>
                    )}
                  </div>
                )}

                {adminAccess && (isAdmin || !admins.includes(m)) && (showRemoveConfirm === m ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm" style={{ color: COLORS.inkDim }}>Remove {m}? Their timesheets, log books and past work orders all stay on record.</span>
                    <Btn variant="danger" onClick={() => removeMechanic(m)}>Yes, remove</Btn>
                    <Btn variant="ghost" onClick={() => setShowRemoveConfirm(null)}>Cancel</Btn>
                  </div>
                ) : (
                  <div className="flex gap-2 flex-wrap">
                    {!isSelf && (
                      <button
                        onClick={() => setShowRemoveConfirm(m)}
                        className="text-xs font-display uppercase tracking-wider font-semibold px-3 py-2 rounded-lg"
                        style={{ color: '#E07A5F', background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}
                      >
                        Remove from team
                      </button>
                    )}
                    {authMigrated[m] && (
                      <button
                        onClick={() => clearAuthMigration(m)}
                        className="text-xs font-display uppercase tracking-wider font-semibold px-3 py-2 rounded-lg"
                        style={{ color: COLORS.accent, background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}
                        title="Only works after you've also deleted their account in Firebase Console → Authentication"
                      >
                        Reset login
                      </button>
                    )}
                    {isSelf && (
                      <span className="text-xs" style={{ color: COLORS.line }}>Ask another admin to change your own access</span>
                    )}
                  </div>
                ))}
                <div className="mt-3 pt-3" style={{ borderTop: `1px solid ${COLORS.line}` }}>
                  <button
                    onClick={() => setEditingScheduleFor(editingScheduleFor === m ? null : m)}
                    className="text-xs font-display uppercase tracking-wider underline"
                    style={{ color: COLORS.inkDim }}
                  >
                    ⏰ Shift hours: {(mechanicSchedules[slugForMechanic(m)] || { start: '07:50', end: '17:50' }).start} – {(mechanicSchedules[slugForMechanic(m)] || { start: '07:50', end: '17:50' }).end}
                    {!mechanicSchedules[slugForMechanic(m)] && ' (default)'}
                  </button>
                  {editingScheduleFor === m && (
                    <MechanicScheduleEditor
                      mechanic={m}
                      schedule={mechanicSchedules[slugForMechanic(m)]}
                      onSave={async (start, end) => {
                        await saveMechanicSchedule(m, start, end);
                        setEditingScheduleFor(null);
                      }}
                      onResetDefault={async () => {
                        await clearMechanicSchedule(m);
                        setEditingScheduleFor(null);
                      }}
                      onCancel={() => setEditingScheduleFor(null)}
                    />
                  )}
                </div>
              </div>
            );
          })()}

          </AdminSection>

          <AdminSection
            icon="🟢"
            title="Clocked In Now"
            expanded={expandedAdmin === 'clocked'}
            onToggle={() => setExpandedAdmin(expandedAdmin === 'clocked' ? null : 'clocked')}
          >
          {/* ---- Clocked in right now (both job types) ---- */}
          <div className="rounded-lg p-5 mb-8" style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}` }}>
            {clockedInNow.length === 0 && productionClockedInNow.length === 0 ? (
              <p className="text-sm" style={{ color: COLORS.line }}>Nobody's clocked in at the moment.</p>
            ) : (
              <div className="space-y-2">
                {clockedInNow.map((t) => (
                  <div key={t.id} className="flex items-center justify-between">
                    <span className="font-display font-semibold">🟢 {t.mechanic}</span>
                    <span className="font-mono text-sm" style={{ color: COLORS.inkDim }}>
                      {sinceLabel(t.clockIn)}{t.lunchStart && !t.lunchEnd ? ' (on break)' : ''}
                    </span>
                  </div>
                ))}
                {productionClockedInNow.map((s) => (
                  <div key={s.id} className="flex items-center justify-between">
                    <span className="font-display font-semibold">🟢 {s.employee}</span>
                    <span className="font-mono text-sm" style={{ color: COLORS.inkDim }}>{s.machine} · {sinceLabel(s.start)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          </AdminSection>

          {(isAdmin || isSafety) && (
          <AdminSection
            icon="💰"
            title="Timesheets"
            expanded={expandedAdmin === 'payroll'}
            onToggle={() => setExpandedAdmin(expandedAdmin === 'payroll' ? null : 'payroll')}
          >
          <button onClick={() => setShowTimesheetMigration(true)} className="text-xs underline mb-4 block" style={{ color: COLORS.inkDim }}>🔄 Data migration</button>
          {/* ---- Combined weekly totals + approval, everyone, grouped by job ---- */}
          <div className="rounded-lg p-5 mb-8" style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}` }}>
            <div className="flex items-center justify-between mb-4">
              <button onClick={() => setTsWeekOffset(tsWeekOffset - 1)} className="text-lg px-2" style={{ color: COLORS.inkDim }}>←</button>
              <div className="text-center">
                <p className="font-display font-bold">{fmtWeekRange(viewedWeekStart)}</p>
              </div>
              <button
                onClick={() => setTsWeekOffset(Math.min(0, tsWeekOffset + 1))}
                disabled={tsWeekOffset >= 0}
                className="text-lg px-2"
                style={{ color: COLORS.inkDim, opacity: tsWeekOffset >= 0 ? 0.3 : 1 }}
              >
                →
              </button>
            </div>

            {weekGroups.length === 0 ? (
              <p className="text-sm text-center mb-4" style={{ color: COLORS.line }}>No shifts this week.</p>
            ) : (
              <div className="space-y-5 mb-4">
                {weekGroups.map((group) => (
                  <div key={group.label}>
                    <p className="font-display text-xs uppercase tracking-wide mb-2 pb-1" style={{ color: COLORS.accent, borderBottom: `1px solid ${COLORS.line}` }}>{group.label}</p>
                    <div className="space-y-2">
                      {group.names.map((name) => {
                        if (weekTotalsByMechanic[name] !== undefined) {
                          return (
                            <div key={name} className="flex items-center justify-between py-1">
                              <span className="font-display font-semibold">{name}</span>
                              <span className="font-mono" style={{ color: COLORS.ink }}>{fmtHoursDays(weekTotalsByMechanic[name] || 0, weekDaysByMechanic[name] || 0)}</span>
                            </div>
                          );
                        }
                        const p = productionWeekByPerson[name] || {};
                        const metricParts = [];
                        // Always show the numbers, with a 0 when there are none.
                        if (group.label === 'Buncher') metricParts.push(`${p.trees || 0} trees`);
                        if ((group.label === 'Skidder' || group.label === 'Processor')) {
                          metricParts.push(`${p.spruce || 0} spruce`);
                          metricParts.push(`${p.aspen || 0} aspen`);
                        }
                        if (group.label === 'Log Loader') {
                          metricParts.push(`${p.loadCount || 0} loads`);
                          metricParts.push(`${p.topPileCount || 0} top piles`);
                        }
                        return (
                          <div key={name} className="py-1">
                            <div className="flex items-center justify-between">
                              <span className="font-display font-semibold">{name}</span>
                              <span className="font-mono" style={{ color: COLORS.ink }}>{fmtHours(p.hours || 0)}</span>
                            </div>
                            <div className="flex items-center justify-between text-xs" style={{ color: COLORS.inkDim }}>
                              <span>{metricParts.length > 0 ? metricParts.join(', ') : '—'}</span>
                              {p.extraHours > 0 && <span>+ {fmtHours(p.extraHours)} extra (billing only)</span>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <Btn onClick={() => openApprovalsPage(screen)}>✅ Review timesheets to approve{approvalPendingCount > 0 ? ` (${approvalPendingCount})` : ''}</Btn>
            <div className="flex gap-2 flex-wrap mt-3">
                {adminAccess && (
                  <Btn variant="ghost" onClick={() => window.print()} disabled={weekEntries.length === 0 && weekProductionShifts.length === 0}>
                    🖨️ Print
                  </Btn>
                )}
            </div>
            {adminAccess && (<PrintPortal>
              <WeekReviewTable
                entries={tsFilterMechanic ? weekEntries.filter((e) => e.mechanic === tsFilterMechanic) : weekEntries}
                productionEntries={tsFilterMechanic ? weekProductionShifts.filter((sh) => sh.employee === tsFilterMechanic) : weekProductionShifts}
                printMode
              />
            </PrintPortal>)}
            <p className="text-xs mt-3 no-print" style={{ color: COLORS.line }}>
              Approve timesheets one at a time on the review page. Workers can edit their own shifts for 7 days, then they lock. If a worker changes an approved timesheet, it goes back to needing approval.
            </p>
          </div>

          {/* ---- Add a missed day (mechanic) ---- */}
          {showAddMissedDayAdmin ? (
            <AddMissedDayForm
              t={t}
              groupedEmployeeOptions={groupedEmployees()}
              jobTypeFor={jobTypeFor}
              assignedUnitFor={assignedUnitFor}
              unitTypesMap={unitTypes}
              unitOptions={groupedUnitOptions()}
              blocks={blocks}
              onSubmit={async (mechanicName, date, ci, co, ls, le, setError, jobs) => {
                await addManualEntry(mechanicName, date, ci, co, ls, le, jobs);
                setShowAddMissedDayAdmin(false);
              }}
              onSubmitProduction={async (employeeName, date, startLocal, endLocal, machine, block, numbers, setError, downtimes, extraTasks, segments) => {
                await addManualProductionShift(employeeName, date, startLocal, endLocal, machine, block, numbers, downtimes, extraTasks, segments);
                setShowAddMissedDayAdmin(false);
              }}
              onSubmitDay={async (employeeName, date, dayTypeKey, notes) => {
                const fields = { date, dayType: dayTypeKey, notes, clockIn: cookNoonIso(date), clockOut: cookNoonIso(date) };
                const existing = timesheets.find((x) => x.mechanic === employeeName && x.date === date && x.dayType);
                if (existing) await patchOneTimesheetEntry(existing.id, fields);
                else await saveOneTimesheetEntry({ id: uid(), mechanic: employeeName, lunchStart: null, lunchEnd: null, skippedLunch: true, jobs: [], jobType: 'cook', ...fields });
                setShowAddMissedDayAdmin(false);
              }}
              onCancel={() => setShowAddMissedDayAdmin(false)}
            />
          ) : (
            <button
              onClick={() => setShowAddMissedDayAdmin(true)}
              className="w-full text-center text-sm font-display uppercase tracking-wide mb-6 py-3 rounded-lg"
              style={{ color: COLORS.accent, background: COLORS.surface, border: `2px dashed ${COLORS.accent}` }}
            >
              + Add a missed day for an employee
            </button>
          )}

          {/* ---- Filters + totals + all shifts, everyone ---- */}
          <div className="rounded-lg p-5 mb-6" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
            <select
              value={tsFilterMechanic}
              onChange={(e) => setTsFilterMechanic(e.target.value)}
              className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2"
              style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
            >
              <option value="">Everyone</option>
              {groupedEmployees().map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.names.map((m) => <option key={m} value={m}>{m}</option>)}
                </optgroup>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3 mt-3">
                <label className="block">
                  <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>From</span>
                  <input type="date" value={tsFilterStart} onChange={(e) => setTsFilterStart(e.target.value)} className="w-full rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
                </label>
                <label className="block">
                  <span className="text-xs block mb-1" style={{ color: COLORS.inkDim }}>To</span>
                  <input type="date" value={tsFilterEnd} onChange={(e) => setTsFilterEnd(e.target.value)} className="w-full rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }} />
                </label>
              </div>
          </div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold uppercase tracking-wide">Totals</h2>
            <Btn variant="ghost" onClick={() => exportTimesheetsFullMonth(true)}>📤 Export & Share (full month)</Btn>
          </div>
          {olderButton}

          {Object.keys(totalsByMechanic).length === 0 && filteredProduction.length === 0 ? (
            <p className="text-sm mb-8" style={{ color: COLORS.line }}>No shifts in this range.</p>
          ) : (
            <div className="rounded-lg p-5 mb-8" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
              {/* One row per person, mechanic + production hours combined —
                  previously these were two separate un-merged lists, so
                  anyone with both mechanic and production shifts (or who'd
                  briefly been mis-typed as the wrong one) showed up twice
                  with two different partial totals instead of one real
                  total. A blank/missing name (a corrupted entry with no
                  mechanic/employee field saved) is called out explicitly
                  instead of silently showing as "undefined", so it's
                  obviously something to go track down rather than a real
                  person. */}
              {combinedNames.map((name) => {
                // Object keys are always strings, so a timesheet/shift saved
                // with no mechanic/employee name at all doesn't disappear —
                // it groups under the literal string "undefined" (from
                // JS coercing an undefined key), which is what showed up as
                // a bare "undefined" row here instead of a real person.
                const isMissing = !name || name === 'undefined';
                return (
                  <div key={name || '__missing__'} className="flex items-center justify-between py-2" style={{ borderBottom: `1px solid ${COLORS.line}` }}>
                    <span className="font-display font-semibold" style={isMissing ? { color: '#E07A5F' } : undefined}>{isMissing ? '⚠ (missing name — corrupted entry)' : name}</span>
                    <span className="font-mono">{fmtHoursDays((totalsByMechanic[name] || 0) + (productionHoursByEmployee[name] || 0), daysByMechanic[name] || 0)}</span>
                  </div>
                );
              })}
            </div>
          )}

          {tsFilterMechanic && (
            <React.Fragment>
              <h2 className="font-display text-lg font-semibold uppercase tracking-wide mb-4">All shifts</h2>
              <p className="text-xs mb-4" style={{ color: COLORS.line }}>As an admin, you can edit or delete anyone's shift here — including in approved weeks.</p>
              {filtered.length === 0 && filteredProduction.length === 0 ? (
                <p className="text-sm" style={{ color: COLORS.line }}>Nothing to show yet.</p>
              ) : (
                <div className="space-y-6 mb-8">
                  {combinedNames.map((name) => (
                    <div key={name}>
                      <p className="font-display text-xs uppercase tracking-wide mb-2 pb-2 flex items-center justify-between" style={{ color: COLORS.accent, borderBottom: `1px solid ${COLORS.line}` }}>
                        <span>{name}</span>
                        <span>{fmtHoursDays((totalsByMechanic[name] || 0) + (productionHoursByEmployee[name] || 0), daysByMechanic[name] || 0)} total</span>
                      </p>
                      <div className="space-y-3">
                        {combinedByPerson[name].map((item) => (
                          item.kind === 'mechanic' ? (
                            <TimesheetEntryCard
                              key={item.data.id}
                              entry={item.data}
                              locked={false}
                              canEdit={true}
                              isEditing={editingEntryId === item.data.id}
                              onEdit={() => setEditingEntryId(item.data.id)}
                              onCancelEdit={() => setEditingEntryId(null)}
                              onSave={async (patch) => { await updateTimesheetEntry(item.data.id, patch); setEditingEntryId(null); }}
                              onDelete={() => deleteTimesheetEntry(item.data.id)}
                              onAddJob={addTimesheetJob}
                              onRemoveJob={removeTimesheetJob}
                              isAdmin={adminAccess}
                              onConfirmHours={(val) => updateTimesheetEntry(item.data.id, { hoursConfirmedGood: val })}
                            />
                          ) : (
                            <ProductionDayBlock
                              key={'day-' + item.data.id}
                              shifts={item.shifts}
                              unitTypes={unitTypes}
                              units={units}
                              isAdmin={adminAccess}
                              editingShiftId={editingShiftId}
                              setEditingShiftId={setEditingShiftId}
                              updateProductionShift={updateProductionShift}
                              deleteProductionShift={deleteProductionShift}
                            />
                          )
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </React.Fragment>
          )}
          </AdminSection>
          )}

          {adminAccess && (
          <AdminSection
            icon="⛽"
            title="Fuel Log"
            expanded={expandedAdmin === 'fuel'}
            onToggle={() => setExpandedAdmin(expandedAdmin === 'fuel' ? null : 'fuel')}
          >
          <p className="text-xs mb-4" style={{ color: COLORS.inkDim }}>
            For your own tracking — this doesn't affect anyone's pay or production numbers.
          </p>
          {fuelGroups.length === 0 ? (
            <p className="text-sm" style={{ color: COLORS.inkDim }}>No fuel deliveries logged yet.</p>
          ) : (
            <div className="space-y-6">
              {fuelGroups.map((group) => (
                <div key={group.label}>
                  <p className="font-display text-xs uppercase tracking-wide mb-3 pb-1" style={{ color: COLORS.accent, borderBottom: `1px solid ${COLORS.line}` }}>{group.label}</p>
                  <div className="space-y-4">
                    {group.units.map((u) => (
                      <div key={u} className="rounded-lg p-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
                        <div className="flex items-center justify-between mb-3">
                          <span className="font-display font-semibold text-sm">{u}</span>
                          <span className="font-mono text-sm" style={{ color: COLORS.accent }}>{fuelByUnit[u].total.toFixed(0)} L total</span>
                        </div>
                        <MonthlyFuelChart monthTotals={fuelByUnit[u].monthly} />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          </AdminSection>
          )}

          {(isAdmin || isSafety) && (
          <AdminSection
            icon="📋"
            title="Log Book"
            expanded={expandedAdmin === 'driverLog'}
            onToggle={() => setExpandedAdmin(expandedAdmin === 'driverLog' ? null : 'driverLog')}
          >
          {(() => {
            const expiringDocs = driverDocuments
              .filter((d) => d.category === 'annual' && d.expiryDate)
              .map((d) => ({ ...d, renewal: permitRenewalStatus(d.expiryDate) }))
              .filter((d) => d.renewal)
              .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
            if (expiringDocs.length === 0) return null;
            return (
              <div className="rounded-lg p-3 mb-4" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>
                <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: COLORS.inkDim }}>Permits due for renewal</p>
                <div className="space-y-1">
                  {expiringDocs.map((d) => (
                    <div key={d.id} className="flex items-center justify-between text-sm">
                      <span>{d.title}</span>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded" style={{ background: d.renewal.color, color: '#1B1F19' }}>{d.renewal.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
          <div className="mb-4">
            <DriverDocumentsPanel
              driver={currentMechanic}
              documents={driverDocuments}
              canEdit={true}
              onAdd={addDriverDocument}
              onDelete={deleteDriverDocument}
              onRename={renameDriverDocument}
              uploading={uploadingDriverDoc}
              renewalStatus={permitRenewalStatus}
            />
          </div>
          {driverNames.length > 0 && (
            <div className="mb-4">
              <p className="font-display text-xs font-bold uppercase tracking-wide mb-2" style={{ color: COLORS.inkDim }}>Drivers</p>
              <div className="space-y-1">
                {driverNames.map((name) => (
                  <div key={name} className="flex items-center justify-between text-sm rounded-lg p-2" style={{ background: COLORS.surfaceRaised }}>
                    <span>{name}</span>
                    {/* Permanently deleting a log book is admin-only — removing an employee from the roster never touches their logs. */}
                    {isAdmin && (
                    <button
                      onClick={() => {
                        const count = driverLogs.filter((l) => l.driver === name).length;
                        const typed = prompt(`This permanently deletes ALL ${count} log${count !== 1 ? 's' : ''} for ${name}, from every week. It can't be undone.\n\nTo confirm, type their name exactly:\n${name}`);
                        if (typed === null) return;
                        if (typed.trim().toLowerCase() !== name.trim().toLowerCase()) { alert('Name did not match — nothing was deleted.'); return; }
                        removeDriverEntirely(name);
                      }}
                      className="text-xs underline"
                      style={{ color: '#E07A5F' }}
                    >
                      Remove driver
                    </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
          {driverNames.length === 0 ? (
            <p className="text-sm" style={{ color: COLORS.inkDim }}>No driver logs yet.</p>
          ) : (
            <React.Fragment>
              <div className="flex items-center justify-between mb-4">
                <button onClick={() => setDriverLogWeekOffset(driverLogWeekOffset - 1)} className="text-lg px-2" style={{ color: COLORS.inkDim }}>←</button>
                <div className="text-center">
                  <p className="font-display font-bold">{fmtWeekRange(driverLogWeekStart)}</p>
                </div>
                <button
                  onClick={() => setDriverLogWeekOffset(Math.min(0, driverLogWeekOffset + 1))}
                  disabled={driverLogWeekOffset >= 0}
                  className="text-lg px-2"
                  style={{ color: COLORS.inkDim, opacity: driverLogWeekOffset >= 0 ? 0.3 : 1 }}
                >
                  →
                </button>
              </div>

              <div className="space-y-3 mb-4">
                {driverNames.map((name) => {
                  const logsThisWeek = driverLogsThisWeek(name);
                  const isOpen = expandedDriverFolder === name;
                  return (
                    <div key={name} className="rounded-lg overflow-hidden" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
                      <button onClick={() => setExpandedDriverFolder(isOpen ? null : name)} className="w-full flex items-center justify-between p-4">
                        <span className="font-display font-semibold">📁 {name}</span>
                        <span className="text-xs" style={{ color: COLORS.inkDim }}>{logsThisWeek.length} log{logsThisWeek.length !== 1 ? 's' : ''} this week {isOpen ? '▲' : '▼'}</span>
                      </button>
                      {isOpen && (
                        <div className="p-4 pt-0">
                          <div className="mb-3"><EmailLogsPanel key={name} driver={name} allLogs={driverLogs} preTrips={preTripInspections} unitPlates={unitPlates} /></div>
                          {logsThisWeek.length === 0 ? (
                            <p className="text-sm" style={{ color: COLORS.inkDim }}>No logs this week.</p>
                          ) : (
                            <div className="space-y-2">
                              {logsThisWeek.map((l) => (
                                editingDriverLogId === l.id ? (
                                  <DriverLogEditCard
                                    key={l.id}
                                    log={l}
                                    trailers={trailersForLog(l, driverLogs, preTripInspections, unitPlates)}
                                    onCloseLog={adminCloseDriverLog}
                                    onSplitLog={adminSplitDriverLog}
                                    onSave={(patch) => { updateDriverLog(l.id, patch); setEditingDriverLogId(null); }}
                                    onDelete={() => deleteDriverLog(l.id)}
                                    onAddMissed={(status, time, note) => addMissedStatusChange(l.id, status, time, note)}
                                    onUpdateChange={(changeId, patch) => updateDriverStatusChange(l.id, changeId, patch)}
                                    onRemoveChange={(changeId) => removeDriverStatusChange(l.id, changeId)}
                                    onCancel={() => setEditingDriverLogId(null)}
                                    isAdmin={adminAccess}
                                  />
                                ) : (
                                  <button
                                    key={l.id}
                                    onClick={() => setEditingDriverLogId(l.id)}
                                    className="w-full text-left rounded-lg p-3"
                                    style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}
                                  >
                                    <div className="flex items-center justify-between mb-1">
                                      <span className="font-semibold text-sm">{fmtDate(l.start)}</span>
                                      <span className="underline text-xs" style={{ color: COLORS.accent }}>Edit</span>
                                    </div>
                                    <div className="flex items-center justify-between text-xs" style={{ color: COLORS.inkDim }}>
                                      <span>{driverDaySummaryLabel(l.statusChanges)}</span>
                                      <span>{l.end ? '✓ Closed' : 'Still open'}</span>
                                    </div>
                                    {l.signature && <p className="text-xs mt-1" style={{ color: COLORS.done }}>✓ Signed</p>}
                                    {approvalStateById[l.id] && <div className="mt-1"><ApprovalStatusChip state={approvalStateById[l.id]} /></div>}
                                  </button>
                                )
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <Btn onClick={() => openApprovalsPage(screen)}>✅ Review driver logs to approve{approvalPendingCount > 0 ? ` (${approvalPendingCount})` : ''}</Btn>
              <p className="text-xs mt-2" style={{ color: COLORS.line }}>Driver logs are approved on the same review page as timesheets, one at a time. Drivers can edit their own logs for 7 days, then they lock. If a driver changes an approved log, it goes back to needing approval.</p>
            </React.Fragment>
          )}
          </AdminSection>
          )}

          {(isAdmin || isSafety) && (
          <AdminSection
            icon="🔧"
            title="Pre-Trips"
            expanded={expandedAdmin === 'preTrips'}
            onToggle={() => setExpandedAdmin(expandedAdmin === 'preTrips' ? null : 'preTrips')}
          >
          {preTripUnitNames.length === 0 ? (
            <p className="text-sm" style={{ color: COLORS.inkDim }}>No pre-trip inspections yet.</p>
          ) : (
            <div className="space-y-3">
              {preTripUnitNames.map((unitName) => {
                const inspections = preTripInspectionsForUnit(unitName);
                const isOpen = expandedPreTripUnitFolder === unitName;
                return (
                  <div key={unitName} className="rounded-lg overflow-hidden" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
                    <button
                      onClick={() => setExpandedPreTripUnitFolder(isOpen ? null : unitName)}
                      className="w-full flex items-center justify-between p-4"
                    >
                      <span className="font-display font-semibold">📁 {unitName}</span>
                      <span className="text-xs" style={{ color: COLORS.inkDim }}>{inspections.length} inspection{inspections.length !== 1 ? 's' : ''} {isOpen ? '▲' : '▼'}</span>
                    </button>
                    {isOpen && (
                      <div className="p-4 pt-0 space-y-2">
                        {inspections.map((insp) => {
                          const deficiencyCount = (insp.units || []).reduce((sum, u) => sum + u.items.filter((i) => i.status === 'deficiency').length, 0);
                          const isExpanded = expandedPreTripId === insp.id;
                          return isExpanded ? (
                            <div key={insp.id}>
                              <button onClick={() => setExpandedPreTripId(null)} className="text-xs underline mb-2" style={{ color: COLORS.accent }}>← Back to list</button>
                              <PreTripInspectionDetail inspection={insp} onDelete={() => deletePreTripInspection(insp.id)} />
                            </div>
                          ) : (
                            <button
                              key={insp.id}
                              onClick={() => setExpandedPreTripId(insp.id)}
                              className="w-full text-left rounded-lg p-3"
                              style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-sm font-semibold">{fmtDate(insp.time)}</span>
                                <span className="text-xs" style={{ color: COLORS.inkDim }}>{insp.driver}</span>
                              </div>
                              <div className="flex items-center justify-between text-xs mt-1" style={{ color: deficiencyCount > 0 ? '#E07A5F' : COLORS.inkDim }}>
                                <span>{deficiencyCount > 0 ? `${deficiencyCount} issue${deficiencyCount > 1 ? 's' : ''} found` : 'No issues'}</span>
                                <span className="underline" style={{ color: COLORS.accent }}>View</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          </AdminSection>
          )}

          {adminAccess && (
          <AdminSection
            icon="💵"
            title="Extra-Task Billing"
            expanded={expandedAdmin === 'billing'}
            onToggle={() => setExpandedAdmin(expandedAdmin === 'billing' ? null : 'billing')}
          >
          {/* ---- Production billing email ---- */}
          <div className="rounded-lg p-5" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
            <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>Where the extra-tasks billing summary goes. It is sent automatically on the 1st and the 16th.</p>
            <ExtraTypesEditor types={productionSettings.extraTypes || []} onSave={(extraTypes) => persistProductionSettings({ ...productionSettings, extraTypes })} />
            <BillingEmailEditor value={productionSettings.billingEmail} onSave={(email) => persistProductionSettings({ ...productionSettings, billingEmail: email })} />
            <BillingSendNow billingEmail={productionSettings.billingEmail} />
          </div>
          </AdminSection>
          )}

          {adminAccess && (
          <AdminSection
            icon="🛢️"
            title="Oil Change & Voltage Alerts"
            expanded={expandedAdmin === 'oilVoltage'}
            onToggle={() => setExpandedAdmin(expandedAdmin === 'oilVoltage' ? null : 'oilVoltage')}
          >
          <div className="rounded-lg p-5 space-y-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
            <div>
              <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>
                Hours since a unit's last oil change before a red work order gets auto-created on the board.
                Set each unit's starting baseline from Unit Numbers.
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  value={productionSettings.oilChangeIntervalHours ?? DEFAULT_OIL_CHANGE_INTERVAL_HOURS}
                  onChange={(e) => persistProductionSettings({ ...productionSettings, oilChangeIntervalHours: parseFloat(e.target.value) || 0 })}
                  className="w-24 rounded-lg px-3 py-2 text-sm"
                  style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                />
                <span className="text-sm" style={{ color: COLORS.inkDim }}>hours</span>
              </div>
            </div>
            <div className="pt-3" style={{ borderTop: `1px solid ${COLORS.line}` }}>
              <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>
                Stay signed in: how many hours after someone's last use the app lets them straight back in without picking their name again. 0 = always ask. Logging out always ends it.
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  value={productionSettings.sessionHours ?? 12}
                  onChange={(e) => persistProductionSettings({ ...productionSettings, sessionHours: Math.max(0, parseFloat(e.target.value) || 0) })}
                  className="w-24 rounded-lg px-3 py-2 text-sm"
                  style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                />
                <span className="text-sm" style={{ color: COLORS.inkDim }}>hours</span>
              </div>
            </div>
            <div className="pt-3" style={{ borderTop: `1px solid ${COLORS.line}` }}>
              <p className="text-xs" style={{ color: COLORS.inkDim }}>
                Voltage cutoffs for the low-voltage banner — 24V machines vs. 12V trucks/pickups:
              </p>
              <p className="text-sm font-mono mt-1">Machines: below {LOW_VOLTAGE_CUTOFF_24V}V &nbsp;•&nbsp; Vehicles: below {LOW_VOLTAGE_CUTOFF_12V}V</p>
            </div>
          </div>
          </AdminSection>
          )}
        </div>

        {showTimesheetMigration && (
          <DataMigrationOverlay onClose={() => setShowTimesheetMigration(false)} />
        )}
      </div>
    );
  }

  // ---------- UNIT NUMBERS ---------- (moved out of the Admin accordion
  // to its own screen, reachable straight from the ☰ menu)
  if (screen === 'units') {
    return (
      <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
        {FONT_STYLE}
        <OfflineBanner isOnline={isOnline} pendingCount={pendingWriteCount} />
        <LowVoltageBanner lowUnits={lowVoltageUnits} />
        <OilOverdueBanner overdueUnits={oilBannerUnits} />
        <SidebarMenu
          show={showSidebar}
          onClose={() => setShowSidebar(false)}
          mechanic={currentMechanic}
          isAdmin={isAdmin}
            isSafety={isSafety}
          isForeman={isForeman}
          showBanked={bankedMenuVisible(isAdmin, isSafety, productionShifts, currentMechanic)}
          isProduction={usesShiftScreen(jobTypeFor(currentMechanic))}
          onOpenBoard={(!admins.includes(currentMechanic) && hasBoardAccess(currentMechanic) && (todaysJobChoice === '__mechanic__' || altListFor(currentMechanic).includes('__mechanic__'))) ? () => setScreen('dashboard') : null}
          onNavigate={(s, adminSection) => { setScreen(s); if (adminSection) setExpandedAdmin(adminSection); }}
          onCheckUpdates={async () => {
            try {
              const regs = await navigator.serviceWorker.getRegistrations();
              await Promise.all(regs.map((r) => r.unregister()));
              const keys = await caches.keys();
              await Promise.all(keys.map((k) => caches.delete(k)));
            } catch (e) {}
            window.location.reload(true);
          }}
          onLogout={async () => {
            const keepSession = !!localStorage.getItem('webauthn_cred_' + currentMechanic);
            if (!keepSession && !navigator.onLine) {
              const proceed = confirm("You're offline right now. Logging out means you won't be able to sign back in until you have signal again. Log out anyway?");
              if (!proceed) return;
            }
            if (!keepSession) { await firebase.auth().signOut().catch(() => {}); }
            setCurrentMechanic(null);
            setScreen('login');
          }}
          t={t}
        />
        <div className="max-w-lg mx-auto">
          <div className="flex items-center justify-between mb-6">
            <button onClick={() => setScreen('admin')} className="font-display text-xs uppercase tracking-wider focus:outline-none hover:opacity-70 transition-opacity" style={{ color: COLORS.inkDim }}>
              {t('backToBoard')}
            </button>
            <button
              onClick={() => setShowSidebar(true)}
              className="text-3xl leading-none px-3 py-2 rounded-lg transition-all hover:scale-105"
              style={{ color: COLORS.accent, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}
            >
              ☰
            </button>
          </div>
          <h1 className="font-display text-3xl font-bold mb-2">🔢 Unit Numbers</h1>
          <p className="text-xs mb-4" style={{ color: COLORS.inkDim }}>
            The same units used for work orders. Tagging a unit here is what decides who's a mechanic vs. an operator when you invite or reassign someone — untagged units still work fine for work orders, they just won't show up as pickable in Timesheets.
          </p>
          <div className="rounded-lg p-5" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
            {units.length === 0 ? (
              <p className="text-sm mb-3" style={{ color: COLORS.inkDim }}>No units added yet.</p>
            ) : (
              <div className="space-y-2 mb-3">
                {units.slice().sort((a, b) => a.localeCompare(b)).map((u) => (
                  <div key={u} className="rounded-lg px-3 py-2" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>
                    {editingUnitName === u ? (
                      <div className="flex items-center gap-2">
                        <TextInput
                          value={renamedUnitText}
                          onChange={(e) => setRenamedUnitText(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && renamedUnitText.trim() && renamedUnitText.trim() !== u && (async () => { await renameUnit(u, renamedUnitText); setEditingUnitName(null); })()}
                          className="flex-1 text-sm"
                          autoFocus
                        />
                        <button
                          onClick={async () => { await renameUnit(u, renamedUnitText); setEditingUnitName(null); }}
                          disabled={!renamedUnitText.trim() || renamedUnitText.trim() === u}
                          className="text-xs font-display uppercase tracking-wider font-semibold px-3 py-2 rounded-lg"
                          style={{ color: COLORS.accent, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}
                        >
                          Save
                        </button>
                        <button
                          onClick={() => setEditingUnitName(null)}
                          className="text-xs underline"
                          style={{ color: COLORS.inkDim }}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div>
                      <div className="flex items-center justify-between gap-2">
                        <button
                          onClick={() => { setEditingUnitName(u); setRenamedUnitText(u); }}
                          className="text-sm font-mono underline decoration-dotted text-left"
                          style={{ color: COLORS.ink }}
                          title="Tap to rename this unit"
                        >
                          {u}
                        </button>
                        <select
                          value={unitTypes[slugForUnit(u)] || ''}
                          onChange={(e) => setUnitType(u, e.target.value)}
                          className="text-xs rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2"
                          style={{ background: COLORS.surface, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                        >
                          <option value="">— Untagged —</option>
                          {Object.entries(SUPPORT_TYPE_LABELS).map(([type, label]) => (
                            <option key={type} value={type}>{label}</option>
                          ))}
                          {Object.entries(MACHINE_TYPE_LABELS).map(([type, label]) => (
                            <option key={type} value={type}>{label}</option>
                          ))}
                        </select>
                      </div>
                      {unitNeedsPlate(unitTypes[slugForUnit(u)]) && (
                      <div className="mt-2 pt-2" style={{ borderTop: `1px solid ${COLORS.line}` }}>
                        {editingPlateForUnit === u ? (
                          <div className="flex items-center gap-2">
                            <TextInput value={plateDraftText} onChange={(e) => setPlateDraftText(e.target.value)} placeholder="Licence plate" autoCapitalize="characters" className="flex-1 text-sm" autoFocus />
                            <Btn onClick={async () => { try { await saveUnitPlate(u, plateDraftText.trim().toUpperCase()); setEditingPlateForUnit(null); } catch (e) { alert("Couldn't save — check your signal and try again."); } }}>Save</Btn>
                            <Btn variant="ghost" onClick={() => setEditingPlateForUnit(null)}>Cancel</Btn>
                          </div>
                        ) : (
                          <button
                            onClick={() => { setEditingPlateForUnit(u); setPlateDraftText((unitPlates || {})[slugForUnit(u)] || ''); }}
                            className="text-xs font-display uppercase tracking-wider underline"
                            style={{ color: COLORS.inkDim }}
                          >
                            🪪 Licence plate: {(unitPlates || {})[slugForUnit(u)] || 'Not set'}
                          </button>
                        )}
                      </div>
                      )}
                      {unitTypes[slugForUnit(u)] && (() => {
                        const uSlug = slugForUnit(u);
                        const uType = unitTypes[uSlug];
                        const customUrl = unitIconOverrides[uSlug];
                        const fallbackImage = machineIconOverrides[uType] || MACHINE_ICON_IMAGES[uType];
                        const isUploading = uploadingUnitIconSlug === uSlug;
                        return (
                          <div className="flex items-center gap-2 mt-2 pt-2" style={{ borderTop: `1px solid ${COLORS.line}` }}>
                            <div className="flex items-center justify-center flex-shrink-0" style={{ width: 32, height: 32, background: COLORS.surface, borderRadius: 6, border: `1px solid ${COLORS.line}` }}>
                              {customUrl || fallbackImage ? (
                                <img src={customUrl || fallbackImage} alt={u} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                              ) : (
                                <span style={{ fontSize: '1rem' }}>{MACHINE_ICONS[uType] || '📍'}</span>
                              )}
                            </div>
                            <span className="text-xs flex-1" style={{ color: COLORS.inkDim }}>
                              {customUrl ? `Custom icon for ${u}` : 'Using the type default'}
                            </span>
                            <label
                              className="text-xs font-semibold px-2 py-1.5 rounded-lg whitespace-nowrap cursor-pointer flex-shrink-0"
                              style={{ background: COLORS.surface, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
                            >
                              {isUploading ? `Uploading… ${iconUploadPct}%` : 'Upload'}
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                disabled={isUploading}
                                onChange={(e) => {
                                  const input = e.target;
                                  const file = input.files && input.files[0];
                                  // Don't clear the picker until the photo has been copied
                                  // and sent — clearing it early made iOS drop the file.
                                  if (file) uploadUnitIcon(uSlug, file).finally(() => { try { input.value = ''; } catch (err) { /* ignore */ } });
                                  else input.value = '';
                                }}
                              />
                            </label>
                            {customUrl && (
                              <button onClick={() => resetUnitIcon(uSlug)} className="text-xs underline flex-shrink-0" style={{ color: COLORS.line }}>
                                Reset
                              </button>
                            )}
                          </div>
                        );
                      })()}
                      {VEHICLE_UNIT_TYPES.includes(unitTypes[slugForUnit(u)]) && (
                      <div className="mt-2 pt-2" style={{ borderTop: `1px solid ${COLORS.line}` }}>
                        <button
                          onClick={() => setEditingDriversForUnit(editingDriversForUnit === u ? null : u)}
                          className="text-xs font-display uppercase tracking-wider underline"
                          style={{ color: COLORS.inkDim }}
                        >
                          🚗 Assigned drivers: {(vehicleDriverAssignments[slugForUnit(u)] || []).length ? (vehicleDriverAssignments[slugForUnit(u)] || []).join(', ') : 'None'}
                        </button>
                        {editingDriversForUnit === u && (
                          <div className="rounded-lg p-2 mt-2 max-h-48 overflow-y-auto" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
                            <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Just a label for who normally drives this — no connection to timesheets or production.</p>
                            {mechanics.slice().sort((a, b) => a.localeCompare(b)).map((m) => (
                              <label key={m} className="flex items-center gap-2 text-sm py-1 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={(vehicleDriverAssignments[slugForUnit(u)] || []).includes(m)}
                                  onChange={() => toggleVehicleDriver(u, m)}
                                />
                                <span>{m}</span>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                      )}
                      {TIMED_OIL_TYPES.includes(unitTypes[slugForUnit(u)]) && !(samsaraDiagnostics[slugForUnit(u)] && samsaraDiagnostics[slugForUnit(u)].hours != null) ? (
                      <div className="mt-2 pt-2" style={{ borderTop: `1px solid ${COLORS.line}` }}>
                        <button
                          onClick={() => setEditingOilBaselineForUnit(editingOilBaselineForUnit === u ? null : u)}
                          className="text-xs font-display uppercase tracking-wider underline"
                          style={{ color: COLORS.inkDim }}
                        >
                          🛢️ Last oil change: {oilChangeDates[slugForUnit(u)] || 'Not set'}{oilReminders[slugForUnit(u)] && oilReminders[slugForUnit(u)].on ? ` · reminder ${oilReminders[slugForUnit(u)].days} days` : ' · reminder off'}
                        </button>
                        {editingOilBaselineForUnit === u && (
                          <div className="rounded-lg p-2 mt-2" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
                            <ManualOilEditor
                              currentDate={oilChangeDates[slugForUnit(u)]}
                              currentHours={oilManualHours[slugForUnit(u)]}
                              reminder={oilReminders[slugForUnit(u)]}
                              onSave={(v) => setManualOilChange(u, v)}
                            />
                          </div>
                        )}
                      </div>
                      ) : (
                      <div className="mt-2 pt-2" style={{ borderTop: `1px solid ${COLORS.line}` }}>
                        <button
                          onClick={() => setEditingOilBaselineForUnit(editingOilBaselineForUnit === u ? null : u)}
                          className="text-xs font-display uppercase tracking-wider underline"
                          style={{ color: COLORS.inkDim }}
                        >
                          🛢️ Oil change baseline: {oilChangeBaselines[slugForUnit(u)] != null ? `${oilChangeBaselines[slugForUnit(u)]} hrs` : 'Not set'}
                        </button>
                        {editingOilBaselineForUnit === u && (
                          <div className="rounded-lg p-2 mt-2" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
                            <OilBaselineEditor
                              currentBaseline={oilChangeBaselines[slugForUnit(u)]}
                              currentHours={samsaraDiagnostics[slugForUnit(u)] && samsaraDiagnostics[slugForUnit(u)].hours}
                              onSave={(hours) => setOilChangeBaseline(u, hours)}
                            />
                          </div>
                        )}
                      </div>
                      )}
                      {unitTypes[slugForUnit(u)] && (
                      <div className="mt-2 pt-2" style={{ borderTop: `1px solid ${COLORS.line}` }}>
                        <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
                          <span className="font-display uppercase tracking-wider" style={{ color: COLORS.inkDim }}>
                            🔋 Low-voltage monitoring{voltageMonitoringDisabled[slugForUnit(u)] ? ' — OFF' : ' — ON'}
                          </span>
                          <input
                            type="checkbox"
                            checked={!voltageMonitoringDisabled[slugForUnit(u)]}
                            onChange={() => toggleVoltageMonitoring(u)}
                          />
                        </label>
                        <p className="text-xs mt-1" style={{ color: COLORS.inkDim }}>
                          Turn off for units with a battery master switch — otherwise it flags low voltage every time it's just parked and switched off.
                        </p>
                      </div>
                      )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
            {showAddUnit ? (
              <div className="space-y-2">
                <TextInput value={newUnitName} onChange={(e) => setNewUnitName(e.target.value)} placeholder="Unit number, e.g. UNIT-104" className="w-full" />
                {unitNeedsPlate(newUnitTypeDraft) && <TextInput value={newUnitPlate} onChange={(e) => setNewUnitPlate(e.target.value)} placeholder="Licence plate (optional)" autoCapitalize="characters" className="w-full" />}
                <select
                  value={newUnitTypeDraft}
                  onChange={(e) => setNewUnitTypeDraft(e.target.value)}
                  className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2"
                  style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                >
                  <option value="">— Untagged —</option>
                  {Object.entries(SUPPORT_TYPE_LABELS).map(([type, label]) => (
                  <option key={type} value={type}>{label}</option>
                ))}
                  {Object.entries(MACHINE_TYPE_LABELS).map(([type, label]) => (
                    <option key={type} value={type}>{label}</option>
                  ))}
                </select>
                <div className="flex gap-2">
                  <Btn onClick={async () => { await addUnit(newUnitTypeDraft); setNewUnitTypeDraft(''); }} disabled={!newUnitName.trim()}>Add unit</Btn>
                  <Btn variant="ghost" onClick={() => { setShowAddUnit(false); setNewUnitName(''); setNewUnitPlate(''); setNewUnitTypeDraft(''); }}>Cancel</Btn>
                </div>
              </div>
            ) : (
              <Btn variant="ghost" onClick={() => setShowAddUnit(true)}>+ Add unit</Btn>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ---------- BLOCK NUMBERS ---------- (moved out of the Admin accordion
  // to its own screen, reachable straight from the ☰ menu)
  if (screen === 'blocks') {
    return (
      <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
        {FONT_STYLE}
        <OfflineBanner isOnline={isOnline} pendingCount={pendingWriteCount} />
        <LowVoltageBanner lowUnits={lowVoltageUnits} />
        <OilOverdueBanner overdueUnits={oilBannerUnits} />
        <SidebarMenu
          show={showSidebar}
          onClose={() => setShowSidebar(false)}
          mechanic={currentMechanic}
          isAdmin={isAdmin}
            isSafety={isSafety}
          isForeman={isForeman}
          showBanked={bankedMenuVisible(isAdmin, isSafety, productionShifts, currentMechanic)}
          isProduction={usesShiftScreen(jobTypeFor(currentMechanic))}
          onOpenBoard={(!admins.includes(currentMechanic) && hasBoardAccess(currentMechanic) && (todaysJobChoice === '__mechanic__' || altListFor(currentMechanic).includes('__mechanic__'))) ? () => setScreen('dashboard') : null}
          onNavigate={(s, adminSection) => { setScreen(s); if (adminSection) setExpandedAdmin(adminSection); }}
          onCheckUpdates={async () => {
            try {
              const regs = await navigator.serviceWorker.getRegistrations();
              await Promise.all(regs.map((r) => r.unregister()));
              const keys = await caches.keys();
              await Promise.all(keys.map((k) => caches.delete(k)));
            } catch (e) {}
            window.location.reload(true);
          }}
          onLogout={async () => {
            const keepSession = !!localStorage.getItem('webauthn_cred_' + currentMechanic);
            if (!keepSession && !navigator.onLine) {
              const proceed = confirm("You're offline right now. Logging out means you won't be able to sign back in until you have signal again. Log out anyway?");
              if (!proceed) return;
            }
            if (!keepSession) { await firebase.auth().signOut().catch(() => {}); }
            setCurrentMechanic(null);
            setScreen('login');
          }}
          t={t}
        />
        <div className="max-w-lg mx-auto">
          <div className="flex items-center justify-between mb-6">
            <button onClick={() => setScreen('admin')} className="font-display text-xs uppercase tracking-wider focus:outline-none hover:opacity-70 transition-opacity" style={{ color: COLORS.inkDim }}>
              {t('backToBoard')}
            </button>
            <button
              onClick={() => setShowSidebar(true)}
              className="text-3xl leading-none px-3 py-2 rounded-lg transition-all hover:scale-105"
              style={{ color: COLORS.accent, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}
            >
              ☰
            </button>
          </div>
          <h1 className="font-display text-3xl font-bold mb-4">📍 Block Numbers</h1>
          <div className="rounded-lg p-5" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
            {blocks.length === 0 ? (
              <p className="text-sm mb-3" style={{ color: COLORS.inkDim }}>No blocks added yet.</p>
            ) : (
              <div className="space-y-3 mb-3">
                {blocks.map((b) => {
                  const breakdown = blockProductionBreakdown(b, productionShifts, unitTypes);
                  return (
                    <div key={b} className="rounded-lg p-3" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-sm font-mono font-bold">{b}</span>
                        <button
                          onClick={() => persistBlocks(blocks.filter((x) => x !== b))}
                          className="text-xs"
                          style={{ color: COLORS.inkDim }}
                        >
                          Remove ×
                        </button>
                      </div>
                      {breakdown.length === 0 ? (
                        <p className="text-xs" style={{ color: COLORS.inkDim }}>No production logged in this block yet.</p>
                      ) : (
                        <div className="space-y-1.5">
                          {breakdown.map((row) => {
                            const parts = [];
                            if (row.type === 'buncher') parts.push(`${row.trees} trees`);
                            if (row.type === 'skidder' || row.type === 'processor') {
                              if (row.spruce) parts.push(`${row.spruce} spruce`);
                              if (row.aspen) parts.push(`${row.aspen} aspen`);
                              if (!row.spruce && !row.aspen) parts.push('0 spruce, 0 aspen');
                            }
                            if (row.type === 'loader') {
                              parts.push(`${row.loadCount || 0} loads`);
                            }
                            return (
                              <div key={row.type} className="flex items-center justify-between gap-2 text-xs">
                                <span style={{ color: COLORS.inkDim }}>
                                  {MACHINE_TYPE_LABELS[row.type]}
                                  <span style={{ opacity: 0.7 }}> ({[...row.machines].join(', ')})</span>
                                </span>
                                <span className="font-mono font-semibold">{parts.join(', ')}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            {addingBlock ? (
              <div className="flex gap-2">
                <TextInput value={newBlockText} onChange={(e) => setNewBlockText(e.target.value)} placeholder="e.g. 40-A" className="flex-1" />
                <Btn onClick={async () => { await addBlock(newBlockText); setNewBlockText(''); setAddingBlock(false); }} disabled={!newBlockText.trim()}>Add</Btn>
                <Btn variant="ghost" onClick={() => { setAddingBlock(false); setNewBlockText(''); }}>Cancel</Btn>
              </div>
            ) : (
              <Btn variant="ghost" onClick={() => setAddingBlock(true)}>+ Add block</Btn>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ---------- MAPS ----------
  if (screen === 'maps') {
    const publicMaps = [...maps, ...localMaps].filter((m) => m.isPublic);
    // Map picker folders: only folders that hold at least one public map.
    const pickerFolders = mapFolders.filter((f) => publicMaps.some((m) => m.folderId === f.id)).sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { numeric: true }));
    const pickerFolderIdSet = new Set(pickerFolders.map((f) => f.id));
    const pickerFolder = pickerFolderId ? pickerFolders.find((f) => f.id === pickerFolderId) || null : null;
    const pickerMaps = pickerFolder
      ? publicMaps.filter((m) => m.folderId === pickerFolder.id)
      : (pickerFolders.length ? publicMaps.filter((m) => !m.folderId || !pickerFolderIdSet.has(m.folderId)) : publicMaps);
    const defaultMap = publicMaps.find((m) => m.isDefault) || publicMaps[0] || null;
    const currentMap = (selectedMapId && publicMaps.find((m) => m.id === selectedMapId)) || defaultMap;

    const currentMapGeoreferenced = currentMap && isMapGeoreferenced(currentMap);
    const currentMapLivePositions = (currentMap && currentMapGeoreferenced)
      ? liveFleetPositions.map((p) => {
          const px = latLngToPixel(currentMap, p.lat, p.lng);
          if (!px || px.px < 0 || px.px > currentMap.imageWidth || px.py < 0 || px.py > currentMap.imageHeight) return null;
          return {
            name: p.name, px: px.px, py: px.py, time: p.time,
            icon: MACHINE_ICONS[machineType(p.name, unitTypes)] || '📍',
            iconImage: unitIconOverrides[slugForUnit(p.name)] || machineIconOverrides[machineType(p.name, unitTypes)] || MACHINE_ICON_IMAGES[machineType(p.name, unitTypes)] || null,
          };
        }).filter(Boolean)
      : [];
    setOperatorColorOrder(machineTracks.map((t) => t.employee));
    const currentMapLiveTrails = (currentMap && currentMapGeoreferenced && isAdmin)
      ? machineTracks
          .filter((tr) => ((!tr.endedAt && !hiddenOpenTrackIds.includes(tr.id)) || shownTrackIds.includes(tr.id)) && tr.points && tr.points.length > 1)
          .flatMap((tr) => {
            // Only draw the parts of the track that are on this map. A run of
            // off-map points ends the line; it never connects across the gap.
            const segs = [];
            let cur = [];
            const flush = () => { if (cur.length > 1) segs.push(cur); cur = []; };
            for (const p of tr.points) {
              const px = latLngToPixel(currentMap, p.lat, p.lng);
              const on = px && px.px >= 0 && px.px <= currentMap.imageWidth && px.py >= 0 && px.py <= currentMap.imageHeight;
              if (on) cur.push({ x: px.px, y: px.py }); else flush();
            }
            flush();
            return segs.map((pts) => ({ points: pts, color: colorForOperator(tr.employee), trackId: tr.id, employee: tr.employee }));
          })
      : [];

    // Orange "parked and idling" highlights: >30 min in one spot with no
    // downtime marked. Only for tracked unit types, admin view.
    const currentMapIdleStops = (currentMap && currentMapGeoreferenced && isAdmin)
      ? machineTracks
          .filter((tr) => ((!tr.endedAt && !hiddenOpenTrackIds.includes(tr.id)) || shownTrackIds.includes(tr.id)) && TRACK_ELIGIBLE_TYPES.includes(machineType(tr.machine, unitTypes)))
          .flatMap((tr) => {
            const shift = productionShifts.find((sh) => sh.id === tr.shiftId);
            return findIdleStops(tr, shift).map((st) => {
              const px = latLngToPixel(currentMap, st.lat, st.lng);
              if (!px || px.px < 0 || px.px > currentMap.imageWidth || px.py < 0 || px.py > currentMap.imageHeight) return null;
              return { ...st, px: px.px, py: px.py, machine: tr.machine, employee: tr.employee };
            }).filter(Boolean);
          })
      : [];

    const formatLineLength = (points) => {
      const real = realLineLength(currentMap, points, mapUnit);
      if (real !== null) return `${real.toFixed(0)} ${mapUnit === 'feet' ? 'ft' : 'm'}`;
      return `${lineLength(points).toFixed(0)} map units (calibrate this map for real measurements)`;
    };

    const formatAreaLabel = (points) => {
      if (!points || points.length < 3) return 'tap at least 3 corners';
      const m2 = realPolygonAreaM2(currentMap, points);
      if (m2 === null) return 'calibrate this map for real measurements';
      const perimeter = realLineLength(currentMap, [...points, points[0]], mapUnit);
      return `${formatArea(m2, areaUnit)}${perimeter !== null ? ` · edge ${perimeter.toFixed(0)} ${mapUnit === 'feet' ? 'ft' : 'm'}` : ''}`;
    };

    const currentMapMyPosition = (currentMap && currentMapGeoreferenced && myLiveLocation)
      ? (() => {
          const px = latLngToPixel(currentMap, myLiveLocation.lat, myLiveLocation.lng);
          if (!px || px.px < 0 || px.px > currentMap.imageWidth || px.py < 0 || px.py > currentMap.imageHeight) return null;
          // While walking, work out which way "forward" points on the picture itself.
          let angle = null;
          const h = myLiveLocation.heading;
          if (typeof h === 'number' && !isNaN(h) && myLiveLocation.speed > 0.7) {
            const r = h * Math.PI / 180;
            const ahead = latLngToPixel(currentMap, myLiveLocation.lat + 0.0001 * Math.cos(r),
              myLiveLocation.lng + 0.0001 * Math.sin(r) / Math.max(Math.cos(myLiveLocation.lat * Math.PI / 180), 0.1));
            if (ahead) angle = Math.atan2(ahead.px - px.px, -(ahead.py - px.py)) * 180 / Math.PI;
          }
          return { ...px, angle };
        })()
      : null;
    // Centering button: works while the user is on the map or within ~2 miles
    // of its edge; farther than that it's disabled. Distance off the map is
    // measured from the nearest edge point (the pixel is clamped to the image).
    const CENTER_MAX_OFF_MAP_M = 3219; // 2 miles
    let myCenterPoint = null;
    let myCenterTooFar = false;
    if (currentMap && currentMapGeoreferenced && myLiveLocation) {
      const rawPx = latLngToPixel(currentMap, myLiveLocation.lat, myLiveLocation.lng);
      if (rawPx) {
        const cx = Math.min(currentMap.imageWidth, Math.max(0, rawPx.px));
        const cy = Math.min(currentMap.imageHeight, Math.max(0, rawPx.py));
        let offM = 0;
        if (cx !== rawPx.px || cy !== rawPx.py) {
          const edge = pixelToLatLng(currentMap, cx, cy);
          if (edge) offM = haversineMeters(myLiveLocation.lat, myLiveLocation.lng, edge.lat, edge.lng);
        }
        if (offM > CENTER_MAX_OFF_MAP_M) myCenterTooFar = true;
        else myCenterPoint = rawPx;
      }
    }
    const centerDisabledReason = !myLiveLocation ? 'Waiting for GPS on this device' : myCenterTooFar ? "You're more than 2 miles off this map" : null;
    // Diagnostic only — tells the calibration/troubleshooting message below
    // *why* the dot is missing, without affecting whether it's drawn.
    const myPositionStatus = !currentMapGeoreferenced
      ? null
      : !myLiveLocation
      ? 'waiting for GPS on this device'
      : currentMapMyPosition
      ? 'ok'
      : 'computed position falls outside this map\'s calibrated area — recheck the two calibration points';

    // Live preview of the walk-in-progress, converted to this map's pixel
    // space just for display — the real conversion (and the actual save)
    // happens once in stopPersonalTrackingAndSave, using whatever map is
    // current at that moment.
    const personalTrackPreviewPoints = (personalTrackingOn && currentMap && currentMapGeoreferenced)
      ? personalTrackPoints.map((p) => latLngToPixel(currentMap, p.lat, p.lng)).filter((p) => p && p.px >= 0 && p.px <= currentMap.imageWidth && p.py >= 0 && p.py <= currentMap.imageHeight).map((p) => ({ x: p.px, y: p.py }))
      : [];

    const stopPersonalTrackingAndSave = () => {
      setPersonalTrackingOn(false);
      if (!currentMap || !currentMapGeoreferenced || personalTrackPoints.length < 2) {
        setPersonalTrackPoints([]);
        if (personalTrackPoints.length > 0 && (!currentMap || !currentMapGeoreferenced)) {
          alert("This map isn't calibrated, so the walk can't be placed on it — nothing was saved.");
        }
        return;
      }
      const pixelPoints = personalTrackPoints.map((p) => latLngToPixel(currentMap, p.lat, p.lng)).filter((p) => p && p.px >= 0 && p.px <= currentMap.imageWidth && p.py >= 0 && p.py <= currentMap.imageHeight);
      setPersonalTrackPoints([]);
      if (pixelPoints.length < 2) return;
      setLinePoints(pixelPoints);
      setPendingLineSubmit(true);
    };

    return (
      <div style={{ position: 'fixed', inset: 0, background: COLORS.bg, color: COLORS.ink }} className="font-body">
        {FONT_STYLE}

        {publicMaps.length === 0 ? (
          <div className="h-full flex items-center justify-center px-5" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
            <div className="rounded-lg p-8 text-center max-w-sm" style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}` }}>
              <p className="text-sm mb-3" style={{ color: COLORS.inkDim }}>No public maps yet.</p>
              {(isAdmin || isForeman) ? (
                <Btn onClick={() => setShowManageMaps(true)}>Add a map</Btn>
              ) : (
                <p className="text-xs" style={{ color: COLORS.inkDim }}>Ask an admin to add one.</p>
              )}
            </div>
          </div>
        ) : (
          <React.Fragment>
            {/* Full-screen map, filling the entire area behind the overlaid controls below */}
            <div style={{ position: 'absolute', inset: 0 }}>
              <GestureMapViewport
                ref={gestureMapViewportRef}
                key={currentMap.id}
                disablePan={pencilMode}
                tapPriorityMode={placingPin || measureMode || calibratingMap}
                followPoint={myCenterPoint}
                centerDisabled={!myCenterPoint}
                centerDisabledReason={centerDisabledReason}
                onCenterOnMe={currentMapGeoreferenced ? () => myCenterPoint && gestureMapViewportRef.current && gestureMapViewportRef.current.centerOnPoint(myCenterPoint.px, myCenterPoint.py) : null}
                findUnits={[...currentMapLivePositions].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))}
                onFindUnit={(name) => setViewingMachineName(name)}
                personalTracking={personalTrackingOn}
                onTogglePersonalTracking={() => (personalTrackingOn ? stopPersonalTrackingAndSave() : setPersonalTrackingOn(true))}
              >
                <MapCanvas
                  viewBoxWidth={currentMap.imageWidth}
                  viewBoxHeight={currentMap.imageHeight}
                  backgroundImageUrl={currentMapImageSrc}
                  terrainMap={isAdmin && currentMapGeoreferenced ? currentMap : null}
                  terrainLayers={mapTerrain}
                  onBackgroundError={reloadCurrentMapImage}
                  pinsToShow={mapPins.filter((p) => p.mapId === currentMap.id && canSeePin(p))}
                  linesToShow={mapLines.filter((l) => l.mapId === currentMap.id && canSeeLine(l))}
                  placingPin={placingPin}
                  measureMode={measureMode}
                  areaMode={measureMode && measureKind === 'area'}
                  pencilMode={pencilMode}
                  drawingPoints={personalTrackingOn && !measureMode && !pencilMode ? personalTrackPreviewPoints : linePoints}
                  trackingLine={personalTrackingOn}
                  calibrating={calibratingMap}
                  refPoints={currentMap.refPoints}
                  livePositions={currentMapLivePositions}
                  liveTrails={currentMapLiveTrails}
                  myPosition={currentMapMyPosition}
                  onMeasurePointMove={(i, x, y) => setLinePoints((pts) => pts.map((q, j) => (j === i ? { x, y } : q)))}
                  onMapTap={(x, y) => {
                    if (calibratingMap) {
                      setPendingCalibrationPixel({ px: x, py: y });
                    } else if (measureMode) {
                      setLinePoints((pts) => [...pts, { x, y }]);
                    } else {
                      setPendingPinPosition({ x, y });
                      setPlacingPin(false);
                    }
                  }}
                  drawingStrokes={pencilStrokes}
                  onFreehandStart={() => setPencilStrokes((strokes) => [...strokes, []])}
                  onFreehandPoint={(x, y) => {
                    setPencilStrokes((strokes) => {
                      if (strokes.length === 0) return [[{ x, y }]];
                      const cur = strokes[strokes.length - 1];
                      const last = cur[cur.length - 1];
                      // Skip points that are too close to the last one kept —
                      // pointermove fires far more often than needed for a
                      // smooth line, and keeping every event would balloon
                      // a single stroke into hundreds of stored points.
                      if (last && Math.hypot(x - last.x, y - last.y) < 4) return strokes;
                      return [...strokes.slice(0, -1), [...cur, { x, y }]];
                    });
                  }}
                  onFreehandCancel={() => setPencilStrokes((strokes) => (strokes.length ? strokes.slice(0, -1) : strokes))}
                  onFreehandEnd={() => {
                    // Lifting your finger just ends that stroke — the drawing stays
                    // open until you tap Done. A lone tap (under 2 points) is dropped.
                    setPencilStrokes((strokes) => (strokes.length && strokes[strokes.length - 1].length < 2 ? strokes.slice(0, -1) : strokes));
                  }}
                  onPinTap={(pinId) => setViewingPinId(pinId)}
                  onLineTap={(lineId) => setViewingLineId(lineId)}
                  onLiveTap={(name) => setViewingMachineName(name)}
                  onTrailTap={isAdmin ? (id) => setViewingTrackId(id) : null}
                  idleStops={currentMapIdleStops}
                  onIdleTap={(st) => setViewingIdleStop(st)}
                />
              </GestureMapViewport>
            </div>

            {/* Overlaid controls, floating on top of the map — pointerEvents
                'none' on this outer wrapper lets pan/zoom gestures pass
                straight through in any gap between controls, while 'auto' on
                the inner content makes the actual buttons/text tappable. */}
            <div style={{ position: 'absolute', top: 0, left: 0, zIndex: 10, paddingTop: 'env(safe-area-inset-top)', pointerEvents: 'none' }}>
              <div className="px-4 pt-3" style={{ pointerEvents: 'auto' }}>
                <button
                  onClick={() => setScreen(landingScreenFor(currentMechanic))}
                  className="font-display text-xs uppercase tracking-wider font-semibold px-3 py-1.5 rounded-lg focus:outline-none"
                  style={{ color: COLORS.ink, background: 'rgba(27,31,25,0.85)', border: `1px solid ${COLORS.line}` }}
                >
                  {t('backToBoard')}
                </button>
                {isAdmin && currentMapGeoreferenced && (
                  <div className="mt-2">
                    <button
                      onClick={() => setMapTerrainOpen((o) => !o)}
                      className="font-display text-xs uppercase tracking-wider font-semibold px-3 py-1.5 rounded-lg focus:outline-none"
                      style={{ color: COLORS.ink, background: Object.values(mapTerrain).some(Boolean) ? 'rgba(127,163,126,0.9)' : 'rgba(27,31,25,0.85)', border: `1px solid ${COLORS.line}` }}
                    >🗻 Terrain</button>
                    {mapTerrainOpen && (
                      <div className="mt-1 rounded-lg px-3 py-2" style={{ background: 'rgba(27,31,25,0.92)', border: `1px solid ${COLORS.line}`, minWidth: 190 }}>
                        {Object.keys(TERRAIN_LAYERS).map((k) => (
                          <label key={k} className="flex items-center gap-2 text-sm py-1">
                            <input type="checkbox" checked={!!mapTerrain[k]} onChange={(e) => setMapTerrain((tt) => ({ ...tt, [k]: e.target.checked }))} />
                            {TERRAIN_LAYERS[k].label}
                          </label>
                        ))}
                        {mapTerrain.slope && (
                          <div className="mt-1 pt-1 text-xs" style={{ borderTop: `1px solid ${COLORS.line}` }}>
                            {TERRAIN_SLOPE_LEGEND.map(([c, tx]) => (
                              <div key={tx} className="flex items-center gap-2"><span style={{ width: 14, height: 10, background: c, display: 'inline-block', borderRadius: 2 }} />{tx}</div>
                            ))}
                          </div>
                        )}
                        <div className="mt-1 text-xs" style={{ color: COLORS.inkDim }}>Only La Crete, Slave Lake, Big Lakes and Wabasca.</div>
                      </div>
                    )}
                  </div>
                )}
                {currentMapLiveTrails.length > 0 && (
                  <div className="mt-2 rounded-lg px-2 py-1.5 inline-block" style={{ background: 'rgba(27,31,25,0.85)', border: `1px solid ${COLORS.line}` }}>
                    {[...new Set(currentMapLiveTrails.map((tr) => tr.employee))].map((emp) => (
                      <div key={emp} className="flex items-center gap-2 text-xs py-0.5">
                        <span style={{ display: 'inline-block', width: 18, height: 5, borderRadius: 3, background: colorForOperator(emp), border: '1px solid rgba(0,0,0,0.6)' }} />
                        <span>{emp}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Everything else lives down here now, out of the way of the
                map itself — left side, so it doesn't collide with the
                compass/center-on-me/track-me buttons on the bottom right. */}
            <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 10, paddingBottom: 'env(safe-area-inset-bottom)', pointerEvents: 'none' }}>
              <div className="px-4 pb-3 map-bottom-controls" style={{ pointerEvents: 'none' }}>
                {/* Only the actual buttons/labels take taps — the empty space between them must pass taps through to the record/center buttons underneath. */}
                <style>{'.map-bottom-controls button, .map-bottom-controls p, .map-bottom-controls input, .map-bottom-controls a { pointer-events: auto; }'}</style>
                {placingPin && (
                  <p className="text-xs mb-2 text-center rounded-lg py-1.5 px-2" style={{ color: COLORS.accent, background: 'rgba(27,31,25,0.85)' }}>Tap anywhere on the map to place your pin</p>
                )}
                {calibratingMap && (
                  <p className="text-xs mb-2 text-center rounded-lg py-1.5 px-2" style={{ color: COLORS.accent, background: 'rgba(27,31,25,0.85)' }}>
                    Tap a spot you know the real coordinates of — point {calibrationPointIndex + 1} of 2. Pick two points far apart for the best accuracy.
                  </p>
                )}
                {measureMode && measureKind === 'area' && (
                  <div className="mb-2 rounded-lg py-1.5 px-2" style={{ background: 'rgba(27,31,25,0.85)' }}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs" style={{ color: COLORS.accent }}>
                        {linePoints.length === 0
                          ? 'Tap each corner of the area'
                          : `${linePoints.length} point${linePoints.length === 1 ? '' : 's'} · ${formatAreaLabel(linePoints)}`}
                      </p>
                      <div className="flex gap-3">
                        {linePoints.length > 0 && (
                          <button onClick={() => setLinePoints((pts) => pts.slice(0, -1))} className="text-xs underline" style={{ color: COLORS.inkDim }}>Undo point</button>
                        )}
                        {linePoints.length > 0 && (
                          <button onClick={() => setLinePoints([])} className="text-xs underline" style={{ color: COLORS.inkDim }}>Clear</button>
                        )}
                        <button onClick={() => { setMeasureMode(false); setLinePoints([]); }} className="text-xs font-semibold underline" style={{ color: COLORS.accent }}>Done</button>
                      </div>
                    </div>
                    <div className="flex gap-1.5 mt-1.5">
                      {AREA_UNITS.map((u) => (
                        <button
                          key={u.key}
                          onClick={() => setAreaUnitPref(u.key)}
                          className="flex-1 rounded-md py-1 text-xs font-semibold"
                          style={{ background: areaUnit === u.key ? COLORS.accent : COLORS.surfaceRaised, color: areaUnit === u.key ? COLORS.ink2 : COLORS.ink, border: `1px solid ${COLORS.line}` }}
                        >
                          {u.short}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {measureMode && measureKind !== 'area' && (
                  <div className="flex items-center justify-between mb-2 gap-2 rounded-lg py-1.5 px-2" style={{ background: 'rgba(27,31,25,0.85)' }}>
                    <p className="text-xs" style={{ color: COLORS.accent }}>
                      {linePoints.length === 0
                        ? 'Tap the map to start the line'
                        : `${linePoints.length} point${linePoints.length === 1 ? '' : 's'} · ${formatLineLength(linePoints)}`}
                    </p>
                    <div className="flex gap-2">
                      {linePoints.length > 0 && (
                        <button
                          onClick={() => setLinePoints((pts) => pts.slice(0, -1))}
                          className="text-xs underline"
                          style={{ color: COLORS.inkDim }}
                        >
                          Undo point
                        </button>
                      )}
                      {linePoints.length >= 2 && (
                        <button
                          onClick={() => setPendingLineSubmit(true)}
                          className="text-xs font-semibold underline"
                          style={{ color: COLORS.accent }}
                        >
                          Done
                        </button>
                      )}
                    </div>
                  </div>
                )}
                {pencilMode && pencilStrokes.length > 0 && (
                  <div className="flex items-center justify-end gap-4 mb-1 rounded-lg py-1.5 px-3" style={{ background: 'rgba(27,31,25,0.85)' }}>
                    <button onClick={() => setPencilStrokes((st) => st.slice(0, -1))} className="text-xs underline" style={{ color: COLORS.inkDim }}>Undo stroke</button>
                    <button onClick={() => setPencilStrokes([])} className="text-xs underline" style={{ color: COLORS.inkDim }}>Clear</button>
                    <button onClick={() => { if (pencilStrokes.some((st) => st.length >= 2)) setPendingLineSubmit(true); }} className="text-sm font-semibold underline" style={{ color: COLORS.accent }}>Done</button>
                  </div>
                )}
                {pencilMode && (
                  <p className="text-xs mb-2 text-center rounded-lg py-1.5 px-2" style={{ color: COLORS.accent, background: 'rgba(27,31,25,0.85)' }}>
                    {pencilStrokes.length === 0 ? 'Press and drag to draw — lift as often as you like, tap Done when finished' : `${pencilStrokes.length} stroke${pencilStrokes.length === 1 ? '' : 's'} · ${formatLineLength(pencilStrokes.flat())}`}
                  </p>
                )}
                {myPositionStatus && myPositionStatus !== 'ok' && (
                  <p className="text-xs mb-2 rounded-lg py-1.5 px-2" style={{ color: COLORS.warn || '#c17a2f', background: 'rgba(27,31,25,0.85)' }}>{myPositionStatus}</p>
                )}

                <button
                  onClick={() => setShowMapPicker(true)}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 mb-2 max-w-full"
                  style={{ background: 'rgba(27,31,25,0.85)', border: `1px solid ${COLORS.line}` }}
                >
                  <span className="font-display font-bold text-base truncate">🗺️ <MapTitle name={currentMap.name} /></span>
                  {publicMaps.length > 1 && <span style={{ color: COLORS.inkDim }}>▾</span>}
                </button>

                <div className="flex gap-2">
                  {/* Single pin button — tap arms placement using the currently
                      selected type; a long-press (500ms) opens the type picker
                      instead of arming placement, so switching types doesn't
                      require dropping a pin of the wrong kind first. */}
                  <button
                    onPointerDown={() => {
                      pinLongPressFiredRef.current = false;
                      pinLongPressTimerRef.current = setTimeout(() => {
                        pinLongPressFiredRef.current = true;
                        setShowPinTypePicker(true);
                      }, 500);
                    }}
                    onPointerUp={() => {
                      if (pinLongPressTimerRef.current) clearTimeout(pinLongPressTimerRef.current);
                      if (pinLongPressFiredRef.current) return; // long-press already handled it
                      setMeasureMode(false);
                      setPencilMode(false);
                      setLinePoints([]);
                      setPlacingPin((v) => !v);
                    }}
                    onPointerLeave={() => { if (pinLongPressTimerRef.current) clearTimeout(pinLongPressTimerRef.current); }}
                    className="text-xs font-semibold px-3 py-1.5 rounded-lg whitespace-nowrap flex items-center gap-1.5"
                    style={{ background: placingPin ? COLORS.accent : 'rgba(27,31,25,0.85)', color: placingPin ? COLORS.ink2 : COLORS.ink, border: `1px solid ${COLORS.line}` }}
                  >
                    {placingPin ? (
                      'Cancel'
                    ) : (
                      <React.Fragment>
                        <PinIcon def={pinTypeDef(selectedPinType)} />
                        Drop a pin
                      </React.Fragment>
                    )}
                  </button>
                  <button
                    onClick={() => setShowMapToolsMenu(true)}
                    className="text-xs font-semibold px-3 py-1.5 rounded-lg whitespace-nowrap"
                    style={{ background: 'rgba(27,31,25,0.85)', color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                  >
                    ⋯ Tools
                  </button>
                </div>
              </div>
            </div>


            {showMapPicker && (
              <div style={{ position: 'fixed', inset: 0, zIndex: 150, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'flex-end' }} onClick={() => { setShowMapPicker(false); setPickerFolderId(null); }}>
                <div
                  className="w-full p-5"
                  style={{ background: COLORS.bg, borderRadius: '16px 16px 0 0', maxHeight: '75vh', overflowY: 'auto', border: `2px solid ${COLORS.line}`, borderBottom: 'none' }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between mb-4">
                    {pickerFolder ? (
                      <div className="flex items-center gap-2">
                        <button onClick={() => setPickerFolderId(null)} className="text-2xl leading-none px-1" style={{ color: COLORS.accent }} title="Close folder">✕</button>
                        <h2 className="font-display text-lg font-bold">📁 {pickerFolder.name}</h2>
                      </div>
                    ) : (
                      <h2 className="font-display text-lg font-bold">Choose a map</h2>
                    )}
                    <button onClick={() => { setShowMapPicker(false); setPickerFolderId(null); }} className="text-2xl" style={{ color: COLORS.inkDim }}>{pickerFolder ? '' : '✕'}</button>
                  </div>
                  <input
                    type="search"
                    value={mapQuery}
                    onChange={(e) => setMapQuery(e.target.value)}
                    placeholder="Search block number or map name"
                    className="w-full rounded-lg p-3 mb-3"
                    style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                  />
                  {!mapQuery.trim() && !pickerFolder && pickerFolders.length > 0 && (
                    <div className="grid gap-3 pb-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))' }}>
                      {pickerFolders.map((f) => (
                        <FolderTile key={f.id} name={f.name} count={publicMaps.filter((m) => m.folderId === f.id).length} onOpen={() => setPickerFolderId(f.id)} />
                      ))}
                    </div>
                  )}
                  <div className="space-y-2">
                    {(mapQuery.trim() ? publicMaps.filter((m) => (m.name || '').toLowerCase().includes(mapQuery.trim().toLowerCase())) : pickerMaps).map((m) => (
                      <button
                        key={m.id}
                        onClick={() => { setSelectedMapId(m.id); setShowMapPicker(false); setPickerFolderId(null); setMapQuery(''); }}
                        className="w-full text-left rounded-lg p-3 flex items-center justify-between"
                        style={{
                          background: currentMap.id === m.id ? COLORS.accent : COLORS.surfaceRaised,
                          color: currentMap.id === m.id ? COLORS.ink2 : COLORS.ink,
                          border: `1px solid ${COLORS.line}`,
                        }}
                      >
                        <span className="font-display font-semibold"><MapTitle name={m.name} plain={currentMap.id === m.id} /></span>
                        <span className="flex items-center gap-2">
                          {m.isDefault && <span className="text-xs">default</span>}
                          {(() => {
                            const sel = currentMap.id === m.id;
                            let label = null; let bg = 'transparent'; let fg = COLORS.inkDim;
                            if (!isMapGeoreferenced(m)) { label = 'No GPS data'; }
                            else if (!myLiveLocation) { label = 'Waiting for GPS'; }
                            else {
                              const p = latLngToPixel(m, myLiveLocation.lat, myLiveLocation.lng);
                              const on = p && p.px >= 0 && p.px <= m.imageWidth && p.py >= 0 && p.py <= m.imageHeight;
                              if (on) { label = '📍 You are on this map'; bg = '#2e7d32'; fg = '#fff'; }
                              else { label = 'Not on this map'; bg = sel ? 'rgba(0,0,0,0.25)' : 'rgba(128,128,128,0.25)'; fg = sel ? COLORS.ink2 : COLORS.inkDim; }
                            }
                            return <span className="text-xs font-semibold" style={{ background: bg, color: fg, borderRadius: 999, padding: '2px 8px', whiteSpace: 'nowrap' }}>{label}</span>;
                          })()}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {showPinTypePicker && (
              <PinTypePicker
                selected={selectedPinType}
                onChoose={(key) => { setSelectedPinType(key); cacheSet('selectedPinType', key); }}
                onClose={() => setShowPinTypePicker(false)}
                canEditIcon={canEditPinIcon}
                onEdit={(key) => setPinTypeEdit({ key })}
              />
            )}
            {pinTypeEdit && (
              <PinTypeEditor typeKey={pinTypeEdit.key} onSave={savePinType} onClose={() => setPinTypeEdit(null)} />
            )}

            {showMapToolsMenu && (
              <div style={{ position: 'fixed', inset: 0, zIndex: 150, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'flex-end' }} onClick={() => setShowMapToolsMenu(false)}>
                <div
                  className="w-full p-5"
                  style={{ background: COLORS.bg, borderRadius: '16px 16px 0 0', border: `2px solid ${COLORS.line}`, borderBottom: 'none' }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-display text-lg font-bold">Tools</h2>
                    <button onClick={() => setShowMapToolsMenu(false)} className="text-2xl" style={{ color: COLORS.inkDim }}>✕</button>
                  </div>
                  <div className="space-y-2">
                    {currentMap.imageUrl && (
                      <button
                        onClick={() => {
                          setShowMapToolsMenu(false);
                          if (currentMapGeoreferenced) {
                            shareGeoreferencedMap(currentMap);
                          } else {
                            shareCurrentMapImage(currentMap);
                          }
                        }}
                        className="w-full text-left rounded-lg p-3 font-display font-semibold flex items-center gap-2"
                        style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                      >
                        📤 Share this map
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setShowMapToolsMenu(false);
                        setPlacingPin(false);
                        setPencilMode(false);
                        setLinePoints([]);
                        setPencilStrokes([]);
                        const stop = measureMode && measureKind === 'line';
                        setMeasureKind('line');
                        setMeasureMode(!stop);
                      }}
                      className="w-full text-left rounded-lg p-3 font-display font-semibold flex items-center gap-2"
                      style={{ background: measureMode && measureKind === 'line' ? COLORS.accent : COLORS.surfaceRaised, color: measureMode && measureKind === 'line' ? COLORS.ink2 : COLORS.ink, border: `1px solid ${COLORS.line}` }}
                    >
                      📏 {measureMode && measureKind === 'line' ? 'Stop measuring' : 'Draw & Measure'}
                    </button>
                    <button
                      onClick={() => {
                        setShowMapToolsMenu(false);
                        setPlacingPin(false);
                        setPencilMode(false);
                        setLinePoints([]);
                        setPencilStrokes([]);
                        const stop = measureMode && measureKind === 'area';
                        setMeasureKind('area');
                        setMeasureMode(!stop);
                      }}
                      className="w-full text-left rounded-lg p-3 font-display font-semibold flex items-center gap-2"
                      style={{ background: measureMode && measureKind === 'area' ? COLORS.accent : COLORS.surfaceRaised, color: measureMode && measureKind === 'area' ? COLORS.ink2 : COLORS.ink, border: `1px solid ${COLORS.line}` }}
                    >
                      📐 {measureMode && measureKind === 'area' ? 'Stop measuring area' : 'Measure area'}
                    </button>
                    <button
                      onClick={() => {
                        setShowMapToolsMenu(false);
                        setPlacingPin(false);
                        setMeasureMode(false);
                        setLinePoints([]);
                        setPencilStrokes([]);
                        setPencilMode(!pencilMode);
                      }}
                      className="w-full text-left rounded-lg p-3 font-display font-semibold flex items-center gap-2"
                      style={{ background: pencilMode ? COLORS.accent : COLORS.surfaceRaised, color: pencilMode ? COLORS.ink2 : COLORS.ink, border: `1px solid ${COLORS.line}` }}
                    >
                      ✏️ {pencilMode ? 'Stop drawing' : 'Pencil'}
                    </button>
                    {(isAdmin || isForeman) && currentMap.imageUrl && (
                      <button
                        onClick={() => {
                          setShowMapToolsMenu(false);
                          if (calibratingMap) {
                            setCalibratingMap(false);
                            setCalibrationPointIndex(0);
                            setPendingCalibrationPixel(null);
                          } else {
                            setPlacingPin(false);
                            setMeasureMode(false);
                            setPencilMode(false);
                            setLinePoints([]);
                            // Resume at whichever point isn't set yet, so
                            // returning later to place the second point
                            // (after actually walking/driving to that
                            // spot) doesn't overwrite the first one.
                            const existingPoints = currentMap.refPoints || [];
                            const firstMissingIndex = existingPoints[0] ? 1 : 0;
                            setCalibrationPointIndex(firstMissingIndex);
                            setCalibratingMap(true);
                          }
                        }}
                        className="w-full text-left rounded-lg p-3 font-display font-semibold flex items-center gap-2"
                        style={{ background: calibratingMap ? COLORS.accent : COLORS.surfaceRaised, color: calibratingMap ? COLORS.ink2 : COLORS.ink, border: `1px solid ${COLORS.line}` }}
                      >
                        {calibratingMap ? 'Stop calibrating' : ((currentMap.refPoints || [])[0] ? '📍 Set second calibration point' : '📍 Calibrate this map')}
                      </button>
                    )}
                    {(isAdmin || isForeman) && (currentMap.refPoints || []).some(Boolean) && !calibratingMap && (
                      <button
                        onClick={() => {
                          if (confirm(`Reset calibration on "${currentMap.name}"? Both reference points will be cleared, and pins/lines will stop showing real-world positions until it's calibrated again.`)) {
                            setShowMapToolsMenu(false);
                            clearMapRefPoints(currentMap.id);
                          }
                        }}
                        className="w-full text-left rounded-lg p-3 font-display font-semibold flex items-center gap-2"
                        style={{ background: COLORS.surfaceRaised, color: '#E07A5F', border: `1px solid ${COLORS.line}` }}
                      >
                        ↺ Reset calibration
                      </button>
                    )}
                    <button
                      onClick={() => { setShowMapToolsMenu(false); setShowMapSettings(true); }}
                      className="w-full text-left rounded-lg p-3 font-display font-semibold flex items-center gap-2"
                      style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                    >
                      ⚙️ Map settings
                    </button>
                    {isAdmin && (
                      <button
                        onClick={() => { setShowMapToolsMenu(false); setShowMachineTracksPanel(true); }}
                        className="w-full text-left rounded-lg p-3 font-display font-semibold flex items-center gap-2"
                        style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                      >
                        🛰️ Machine tracks
                      </button>
                    )}
                    {(isAdmin || isForeman) && (
                      <button
                        onClick={() => { setShowMapToolsMenu(false); setShowManageMaps(true); }}
                        className="w-full text-left rounded-lg p-3 font-display font-semibold flex items-center gap-2"
                        style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                      >
                        🗂️ Manage maps
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </React.Fragment>
        )}

        {viewingIdleStop && isAdmin && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 150, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'flex-end' }} onClick={() => setViewingIdleStop(null)}>
            <div className="w-full p-5" style={{ background: COLORS.bg, borderRadius: '16px 16px 0 0', border: `2px solid #F59E0B`, borderBottom: 'none' }} onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-2">
                <h2 className="font-display text-lg font-bold">🟠 Parked, no downtime marked</h2>
                <button onClick={() => setViewingIdleStop(null)} className="text-2xl" style={{ color: COLORS.inkDim }}>✕</button>
              </div>
              <p className="text-sm mb-1"><span className="font-semibold">{viewingIdleStop.machine}</span> — {viewingIdleStop.employee}</p>
              <p className="text-sm" style={{ color: COLORS.inkDim }}>
                Sat in one spot about {viewingIdleStop.minutes} min ({fmtDate(new Date(viewingIdleStop.startMs).toISOString())}, {fmtTime(new Date(viewingIdleStop.startMs).toISOString())} – {fmtTime(new Date(viewingIdleStop.endMs).toISOString())}) during an open shift with no downtime reported.
              </p>
            </div>
          </div>
        )}

        {viewingTrackId && isAdmin && (() => {
          const track = machineTracks.find((t) => t.id === viewingTrackId);
          if (!track) return null;
          return <TrackProductionDetail track={track} shifts={productionShifts} unitTypes={unitTypes} onClose={() => setViewingTrackId(null)} />;
        })()}

        {showMachineTracksPanel && isAdmin && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'flex-end' }} onClick={() => setShowMachineTracksPanel(false)}>
            <div
              className="w-full p-5"
              style={{ background: COLORS.bg, borderRadius: '16px 16px 0 0', maxHeight: '75vh', overflowY: 'auto', border: `2px solid ${COLORS.line}`, borderBottom: 'none' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-lg font-bold">🛰️ Machine Tracks</h2>
                <button onClick={() => setShowMachineTracksPanel(false)} className="text-2xl" style={{ color: COLORS.inkDim }}>✕</button>
              </div>
              {!tracksOn ? (
                <div>
                  <p className="text-sm mb-3" style={{ color: COLORS.inkDim }}>Tracks are still being recorded in the background, but they are not downloaded to this phone. Turn them on only when you need to look at them.</p>
                  <button onClick={() => setTracksOn(true)} className="w-full rounded-lg py-3 text-sm font-semibold" style={{ background: COLORS.accent, color: COLORS.bg }}>📥 Download and show tracks</button>
                </div>
              ) : (
              <React.Fragment>
              <div className="flex items-center justify-between mb-3 gap-2">
                <p className="text-xs" style={{ color: COLORS.inkDim }}>{showOlderTracks ? 'Showing the 40 newest tracks.' : 'Showing tracks from the last 12 hours.'}{showOlderTracks && olderStatus ? ' ' + olderStatus : ''} Tracks still open show on the map by default. Use Hide / Show on any track.</p>
                {(shownTrackIds.length > 0 || machineTracks.some((t) => !t.endedAt && !hiddenOpenTrackIds.includes(t.id))) && (
                  <button onClick={() => { setShownTrackIds([]); setHiddenOpenTrackIds(machineTracks.filter((t) => !t.endedAt).map((t) => t.id)); }} className="text-xs underline whitespace-nowrap" style={{ color: COLORS.accent }}>Hide all</button>
                )}
              </div>
              <div className="space-y-2">
                {[...machineTracks].filter((t) => t && t.startedAt).sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, 40).map((track) => (
                  <div key={track.id} className="rounded-lg p-3 text-xs" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{track.machine || '(no unit)'} — {track.employee}</span>
                      <span style={{ color: track.endedAt ? COLORS.line : COLORS.accent }}>{track.endedAt ? 'Closed' : '● Open'}</span>
                    </div>
                    <p style={{ color: COLORS.inkDim }}>
                      {fmtDate(track.startedAt)} {fmtTime(track.startedAt)} → {track.endedAt ? fmtTime(track.endedAt) : 'now'} · {(track.points || []).length} point{(track.points || []).length === 1 ? '' : 's'} recorded
                    </p>
                    {(track.points || []).length > 1 && (() => {
                      const isShown = track.endedAt ? shownTrackIds.includes(track.id) : !hiddenOpenTrackIds.includes(track.id);
                      return (
                        <button
                          onClick={() => {
                            if (track.endedAt) setShownTrackIds((ids) => (ids.includes(track.id) ? ids.filter((i) => i !== track.id) : [...ids, track.id]));
                            else setHiddenOpenTrackIds((ids) => (ids.includes(track.id) ? ids.filter((i) => i !== track.id) : [...ids, track.id]));
                          }}
                          className="text-xs underline mt-1"
                          style={{ color: COLORS.accent }}
                        >
                          {isShown ? '🙈 Hide from map' : '🗺️ Show on map'}
                        </button>
                      );
                    })()}
                  </div>
                ))}
              </div>
              {machineTracks.length === 0 && (
                <p className="text-xs mt-2" style={{ color: COLORS.inkDim }}>
                  {showOlderTracks ? 'No tracks found.' : 'No tracks in the last 12 hours.'}
                </p>
              )}
              <button
                onClick={() => setShowOlderTracks((v) => !v)}
                className="w-full rounded-lg py-3 mt-3 text-sm font-semibold"
                style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
              >
                {showOlderTracks ? '⏱️ Back to the last 12 hours' : '🕘 Load older tracks'}
              </button>
              {showOlderTracks && (
                <button
                  onClick={async () => { await trackArchiveClear(); archivedIdsRef.current = new Set(); setOlderReload((n) => n + 1); }}
                  className="w-full rounded-lg py-2 mt-2 text-xs"
                  style={{ background: 'transparent', color: COLORS.inkDim, border: `1px solid ${COLORS.line}` }}
                >
                  ↻ Re-download older tracks from the server
                </button>
              )}
              <button
                onClick={() => { setTracksOn(false); setShowOlderTracks(false); setShownTrackIds([]); }}
                className="w-full rounded-lg py-2 mt-3 text-xs"
                style={{ background: 'transparent', color: COLORS.inkDim, border: `1px solid ${COLORS.line}` }}
              >
                Turn tracks off (stop downloading)
              </button>
              </React.Fragment>
              )}
            </div>
          </div>
        )}

        {showMapSettings && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 150, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'flex-end' }} onClick={() => setShowMapSettings(false)}>
            <div
              className="w-full p-5"
              style={{ background: COLORS.bg, borderRadius: '16px 16px 0 0', border: `2px solid ${COLORS.line}`, borderBottom: 'none' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-lg font-bold">⚙️ Map settings</h2>
                <button onClick={() => setShowMapSettings(false)} className="text-2xl" style={{ color: COLORS.inkDim }}>✕</button>
              </div>
              <p className="text-xs font-semibold mb-2" style={{ color: COLORS.inkDim }}>Measurement unit</p>
              <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>
                Applies to Draw & Measure and Pencil lengths, for everyone — real distances only show once a map is calibrated.
              </p>
              <div className="flex gap-2">
                {[{ key: 'feet', label: 'Feet' }, { key: 'meters', label: 'Meters' }].map((opt) => (
                  <button
                    key={opt.key}
                    onClick={() => setMapUnitPref(opt.key)}
                    className="flex-1 rounded-lg py-3 text-sm font-semibold"
                    style={{ background: mapUnit === opt.key ? COLORS.accent : COLORS.surfaceRaised, color: mapUnit === opt.key ? '#fff' : COLORS.ink, border: `1px solid ${COLORS.line}` }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <p className="text-xs font-semibold mt-4 mb-2" style={{ color: COLORS.inkDim }}>Area unit (this device)</p>
              <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>Used by Measure area. You can also switch it while measuring.</p>
              <div className="flex gap-2 flex-wrap">
                {AREA_UNITS.map((u) => (
                  <button
                    key={u.key}
                    onClick={() => setAreaUnitPref(u.key)}
                    className="rounded-lg py-2 px-3 text-sm font-semibold"
                    style={{ background: areaUnit === u.key ? COLORS.accent : COLORS.surfaceRaised, color: areaUnit === u.key ? '#fff' : COLORS.ink, border: `1px solid ${COLORS.line}` }}
                  >
                    {u.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {showManageMaps && (isAdmin || isForeman) && (
          <ManageMapsOverlay
            maps={maps}
            onAdd={addMap}
            onTogglePublic={setMapPublic}
            onSetDefault={setMapAsDefault}
            onDelete={deleteMap}
            onUploadPdf={uploadMapPdf}
            uploadingMapId={uploadingMapPdf}
            onSharePdf={shareMapPdf}
            localMaps={localMaps}
            onAddLocalMap={addLocalMapFromFile}
            onDeleteLocalMap={deleteLocalMap}
            onShareLocalMap={shareLocalMapWithCrew}
            onRename={(id, name) => patchOneMap(id, { name })}
            mapFolders={mapFolders}
            onAddFolder={addMapFolder}
            onRenameFolder={renameMapFolder}
            onDeleteFolder={deleteMapFolder}
            onMoveMap={moveMapToFolder}
            addingLocalMap={addingLocalMap}
            onClose={() => setShowManageMaps(false)}
          />
        )}

        {pendingCalibrationPixel && currentMap && (
          <RefPointForm
            pointIndex={calibrationPointIndex}
            onCancel={() => setPendingCalibrationPixel(null)}
            onSubmit={async (lat, lng) => {
              await setMapRefPoint(currentMap.id, calibrationPointIndex, { px: pendingCalibrationPixel.px, py: pendingCalibrationPixel.py, lat, lng });
              setPendingCalibrationPixel(null);
              if (calibrationPointIndex === 0) {
                setCalibrationPointIndex(1);
              } else {
                setCalibratingMap(false);
                setCalibrationPointIndex(0);
              }
            }}
          />
        )}

        {viewingMachineName && currentMap && (() => {
          const pos = currentMapLivePositions.find((p) => p.name === viewingMachineName);
          if (!pos) return null;
          const activeTrack = productionShifts.find((sh) => !sh.end && sh.machine === viewingMachineName && TRACK_ELIGIBLE_TYPES.includes(machineType(sh.machine, unitTypes)));
          return (
            <MachineMarkerDetail
              position={{ ...pos, employee: activeTrack ? activeTrack.employee : null }}
              assignedDrivers={VEHICLE_UNIT_TYPES.includes(unitTypes[slugForUnit(viewingMachineName)]) ? (vehicleDriverAssignments[slugForUnit(viewingMachineName)] || []) : null}
              diagnostics={samsaraDiagnostics[slugForUnit(viewingMachineName)]}
              isVehicle={is12VoltUnit(viewingMachineName)}
              voltageMuted={!!voltageMonitoringDisabled[slugForUnit(viewingMachineName)]}
              onClose={() => setViewingMachineName(null)}
            />
          );
        })()}

        {pendingPinPosition && currentMap && (
          <MapPinForm
            type={selectedPinType}
            canChoosePublic={isAdmin || isForeman}
            onCancel={() => setPendingPinPosition(null)}
            onSubmit={async (type, note, isPublicChoice) => {
              await addMapPin(currentMap.id, pendingPinPosition.x, pendingPinPosition.y, type, note, isPublicChoice);
              setPendingPinPosition(null);
            }}
          />
        )}

        {pendingLineSubmit && currentMap && (
          <MapLineForm
            canChoosePublic={isAdmin || isForeman}
            onCancel={() => { setPendingLineSubmit(false); }}
            onSubmit={async (type, note, isPublicChoice, color, strokeWidth) => {
              if (pencilMode) {
                // Each separate stroke is saved as its own line, all with the same type/note/colour.
                for (const stroke of pencilStrokes.filter((st) => st.length >= 2)) {
                  await addMapLine(currentMap.id, stroke, type, note, isPublicChoice, color, strokeWidth);
                }
              } else {
                await addMapLine(currentMap.id, linePoints, type, note, isPublicChoice, color, strokeWidth);
              }
              setPendingLineSubmit(false);
              setMeasureMode(false);
              setPencilMode(false);
              setLinePoints([]);
              setPencilStrokes([]);
            }}
          />
        )}

        {viewingPinId && (() => {
          const pin = mapPins.find((p) => p.id === viewingPinId);
          if (!pin) return null;
          return (
            <MapPinDetail
              pin={pin}
              canManage={canManagePin(pin)}
              canTogglePublic={isAdmin || isForeman}
              shareNames={shareNames}
              onShare={(to) => shareMapPin(pin, to)}
              onDelete={async () => { await deleteMapPin(pin.id); setViewingPinId(null); }}
              onSetPublic={async (isPublic) => { await setMapPinPublic(pin.id, isPublic); }}
              onClose={() => setViewingPinId(null)}
            />
          );
        })()}

        {viewingLineId && (() => {
          const line = mapLines.find((l) => l.id === viewingLineId);
          if (!line) return null;
          return (
            <MapLineDetail
              line={line}
              map={currentMap}
              unit={mapUnit}
              canManage={canManageLine(line)}
              canTogglePublic={isAdmin || isForeman}
              shareNames={shareNames}
              onShare={(to) => shareMapLine(line, to)}
              onDelete={async () => { await deleteMapLine(line.id); setViewingLineId(null); }}
              onSetPublic={async (isPublic) => { await setMapLinePublic(line.id, isPublic); }}
              onClose={() => setViewingLineId(null)}
            />
          );
        })()}
      </div>
    );
  }

  if (screen === 'highwayMap') {
    const stopHighwayTrackingAndSave = () => {
      setPersonalTrackingOn(false);
      if (personalTrackPoints.length < 2) {
        setPersonalTrackPoints([]);
        return;
      }
      setHighwayPendingLineSubmit(true);
      // personalTrackPoints stays populated until the save form actually
      // submits or cancels — that's what addHighwayLine below reads from.
    };

    return (
      <div
        style={{
          position: 'fixed', inset: 0, background: COLORS.bg, color: COLORS.ink,
          display: 'flex', flexDirection: 'column',
          paddingTop: 'env(safe-area-inset-top)',
          paddingBottom: 'env(safe-area-inset-bottom)',
          paddingLeft: 'env(safe-area-inset-left)',
          paddingRight: 'env(safe-area-inset-right)',
        }}
        className="font-body"
      >
        {FONT_STYLE}
        <div className="px-4 pt-3 pb-2 flex-shrink-0">
          <button onClick={() => setScreen(landingScreenFor(currentMechanic))} className="font-display text-xs uppercase tracking-wider mb-2 focus:outline-none hover:opacity-70 transition-opacity" style={{ color: COLORS.inkDim }}>
            {t('backToBoard')}
          </button>
          <div className="flex items-center justify-between">
            <h1 className="font-display text-xl font-bold">🛣️ Highway Map</h1>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  if (directionsDestination) { setDirectionsDestination(null); setRouteInfo(null); setPickingDestination(false); return; }
                  setPickingDestination(!pickingDestination);
                }}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg whitespace-nowrap"
                style={{ background: (pickingDestination || directionsDestination) ? COLORS.accent : COLORS.surfaceRaised, color: (pickingDestination || directionsDestination) ? COLORS.ink2 : COLORS.ink, border: `1px solid ${COLORS.line}` }}
              >
                {directionsDestination ? '✕ Clear directions' : (pickingDestination ? 'Cancel' : '🧭 Directions')}
              </button>
              {(isAdmin || isForeman) && (
                <button
                  onClick={() => setPlacingHighwayPin(!placingHighwayPin)}
                  className="text-xs font-semibold px-3 py-1.5 rounded-lg whitespace-nowrap"
                  style={{ background: placingHighwayPin ? COLORS.accent : COLORS.surfaceRaised, color: placingHighwayPin ? COLORS.ink2 : COLORS.ink, border: `1px solid ${COLORS.line}` }}
                >
                  {placingHighwayPin ? 'Cancel' : '📍 Add location'}
                </button>
              )}
            </div>
          </div>
          {placingHighwayPin && (
            <p className="text-xs mt-1 text-center" style={{ color: COLORS.accent }}>Tap the map to place a location</p>
          )}
          {pickingDestination && (
            <p className="text-xs mt-1 text-center" style={{ color: COLORS.accent }}>Tap the map, or tap a known location, to get directions there</p>
          )}
          {routeInfo && routeInfo.error && (
            <p className="text-xs mt-1 text-center" style={{ color: '#E07A5F' }}>{routeInfo.error}</p>
          )}
          {routeInfo && !routeInfo.error && (
            <>
              <p className="text-xs mt-1 text-center" style={{ color: COLORS.accent }}>🧭 {routeInfo.distance} · about {routeInfo.duration}</p>
              {routeInfo.note && <p className="text-xs text-center" style={{ color: COLORS.inkDim }}>{routeInfo.note}</p>}
            </>
          )}
        </div>

        <div className="flex-1 min-h-0" style={{ position: 'relative' }}>
          <HighwayMap
            ref={highwayMapRef}
            canUseTerrain={isAdmin}
            knownLocations={highwayLocations}
            machinePositions={machinePositions}
            openTracks={[]}
            following={highwayFollowing}
            onFollowStop={() => setHighwayFollowing(false)}
            placingPin={placingHighwayPin}
            myLocation={myLiveLocation}
            savedLines={highwayLines.filter(canSeeHighwayLine)}
            liveTrackPoints={personalTrackingOn ? personalTrackPoints : []}
            pickingDestination={pickingDestination}
            onPickDestination={(lat, lng) => { setDirectionsDestination({ lat, lng }); setPickingDestination(false); setRouteInfo(null); }}
            directionsDestination={directionsDestination}
            onRouteCalculated={setRouteInfo}
            onMapClick={(lat, lng) => { setPendingHighwayPosition({ lat, lng }); setPlacingHighwayPin(false); }}
            onLocationTap={(id) => {
              if (pickingDestination) {
                const loc = highwayLocations.find((l) => l.id === id);
                if (loc) { setDirectionsDestination({ lat: loc.lat, lng: loc.lng }); setPickingDestination(false); setRouteInfo(null); }
                return;
              }
              setViewingMachineName(null); setViewingHighwayLocationId(id);
            }}
            onMachineTap={(name) => { setViewingHighwayLocationId(null); setViewingMachineName(name); }}
            onLineTap={(id) => setViewingHighwayLineId(id)}
          />
          <FindUnitDropdown
            units={[...machinePositions].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))}
            style={{ top: 10, right: 60 }}
            onPick={(u) => {
              if (highwayMapRef.current) highwayMapRef.current.centerOnLatLng(u.lat, u.lng);
              setViewingHighwayLocationId(null);
              setViewingMachineName(u.name);
            }}
          />
          {myLiveLocation && (
            <button
              onClick={() => { setHighwayFollowing(true); highwayMapRef.current && highwayMapRef.current.centerOnMe(); }}
              title={highwayFollowing ? 'Following your location' : 'Center on me'}
              aria-label="Center on my location"
              style={{
                position: 'absolute', bottom: 10, right: 10, width: 44, height: 44, borderRadius: 10,
                background: 'rgba(250,250,252,0.95)', border: 'none', padding: 0,
                display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 5,
                boxShadow: '0 1px 6px rgba(0,0,0,0.35)',
              }}
            >
              {/* iPhone Maps-style location arrow, same as the internal maps */}
              <svg width="24" height="24" viewBox="0 0 24 24" style={{ display: 'block' }}>
                <path d="M3.5 11.2 L20.5 3.5 L12.8 20.5 L11 13 Z" fill={highwayFollowing ? '#0a84ff' : 'none'} stroke="#0a84ff" strokeWidth="2" strokeLinejoin="round" />
              </svg>
            </button>
          )}
          <button
            onClick={() => (personalTrackingOn ? stopHighwayTrackingAndSave() : setPersonalTrackingOn(true))}
            title={personalTrackingOn ? 'Stop tracking me' : 'Track me'}
            style={{
              position: 'absolute', bottom: 62, right: 12, width: 40, height: 40, borderRadius: '50%',
              background: personalTrackingOn ? COLORS.accent : 'rgba(255,255,255,0.92)',
              color: personalTrackingOn ? '#fff' : '#333',
              border: `2px solid ${personalTrackingOn ? COLORS.accent : '#333'}`,
              display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 5,
              boxShadow: '0 1px 4px rgba(0,0,0,0.35)', fontSize: 18,
            }}
          >
            {personalTrackingOn ? '⏹️' : '🚶'}
          </button>
        </div>

        {highwayPendingLineSubmit && (
          <MapLineForm
            canChoosePublic={isAdmin || isForeman}
            onCancel={() => { setHighwayPendingLineSubmit(false); setPersonalTrackPoints([]); }}
            onSubmit={async (type, note, isPublicChoice, color, strokeWidth) => {
              await addHighwayLine(personalTrackPoints, type, note, isPublicChoice, color, strokeWidth);
              setHighwayPendingLineSubmit(false);
              setPersonalTrackPoints([]);
            }}
          />
        )}

        {viewingHighwayLineId && (() => {
          const line = highwayLines.find((l) => l.id === viewingHighwayLineId);
          if (!line) return null;
          return (
            <MapLineDetail
              line={line}
              map={null}
              unit={mapUnit}
              canManage={canManageHighwayLine(line)}
              canTogglePublic={isAdmin || isForeman}
              onDelete={async () => { await deleteHighwayLine(line.id); setViewingHighwayLineId(null); }}
              onSetPublic={async (isPublic) => { await setHighwayLinePublic(line.id, isPublic); }}
              onClose={() => setViewingHighwayLineId(null)}
            />
          );
        })()}

        {machinePositions.length === 0 && (
          <p className="px-4 py-2 flex-shrink-0 text-xs text-center" style={{ color: COLORS.line }}>
            No live machine positions yet — this fills in automatically once Samsara is connected.
          </p>
        )}

        {pendingHighwayPosition && (
          <HighwayLocationForm
            onCancel={() => setPendingHighwayPosition(null)}
            onSubmit={async (name) => {
              await addHighwayLocation(name, pendingHighwayPosition.lat, pendingHighwayPosition.lng);
              setPendingHighwayPosition(null);
            }}
          />
        )}

        {viewingHighwayLocationId && (() => {
          const loc = highwayLocations.find((l) => l.id === viewingHighwayLocationId);
          if (!loc) return null;
          return (
            <HighwayLocationDetail
              location={loc}
              canManage={isAdmin || isForeman}
              onDelete={async () => { await deleteHighwayLocation(loc.id); setViewingHighwayLocationId(null); }}
              onClose={() => setViewingHighwayLocationId(null)}
            />
          );
        })()}

        {viewingMachineName && (() => {
          const pos = machinePositions.find((p) => p.name === viewingMachineName);
          if (!pos) return null;
          // A machine's marker doesn't know on its own who (if anyone) is
          // driving it — that's cross-referenced here against whichever
          // shift, if any, currently has this exact machine name assigned.
          const activeTrack = productionShifts.find((sh) => !sh.end && sh.machine === viewingMachineName && TRACK_ELIGIBLE_TYPES.includes(machineType(sh.machine, unitTypes)));
          return (
            <MachineMarkerDetail
              position={{ ...pos, employee: activeTrack ? activeTrack.employee : null }}
              assignedDrivers={VEHICLE_UNIT_TYPES.includes(unitTypes[slugForUnit(viewingMachineName)]) ? (vehicleDriverAssignments[slugForUnit(viewingMachineName)] || []) : null}
              diagnostics={samsaraDiagnostics[slugForUnit(viewingMachineName)]}
              isVehicle={is12VoltUnit(viewingMachineName)}
              voltageMuted={!!voltageMonitoringDisabled[slugForUnit(viewingMachineName)]}
              onClose={() => setViewingMachineName(null)}
            />
          );
        })()}
      </div>
    );
  }

  // ---------- CHECKLIST TEMPLATES ----------
  if (screen === 'settings') {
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

  if (screen === 'pdtTranslations') {
    if (!isAdmin && !isSafety) {
      return (
        <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8 flex items-center justify-center">
          <div className="text-center">
            <p className="text-lg mb-4">Admins only.</p>
            <button onClick={() => setScreen(landingScreenFor(currentMechanic))} className="font-display text-sm underline" style={{ color: COLORS.accent }}>{t('backToBoard')}</button>
          </div>
        </div>
      );
    }
    return (
      <PdtTranslationsScreen
        customPdtStrings={customPdtStrings}
        customPdtJokes={customPdtJokes}
        onSaveStrings={persistCustomPdtStrings}
        onSaveJokes={persistCustomPdtJokes}
        onBack={() => setScreen(landingScreenFor(currentMechanic))}
        t={t}
      />
    );
  }

  if (screen === 'safety') {
    return (
      <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
        {FONT_STYLE}
        <OfflineBanner isOnline={isOnline} pendingCount={pendingWriteCount} />
        <LowVoltageBanner lowUnits={lowVoltageUnits} />
        <OilOverdueBanner overdueUnits={oilBannerUnits} />
        <div className="max-w-3xl mx-auto">
          <button onClick={() => setScreen(landingScreenFor(currentMechanic))} className="font-display text-xs uppercase tracking-wider mb-6 focus:outline-none hover:opacity-70 transition-opacity" style={{ color: COLORS.inkDim }}>
            {t('backToBoard')}
          </button>
          <div className="mb-8">
            <h1 className="font-display text-3xl font-bold">Safety</h1>
            <p className="text-sm mt-1" style={{ color: COLORS.inkDim }}>Safety manuals, SDS sheets, and meeting minutes</p>
          </div>

          {(() => {
            const myPendingNearMiss = nearMissRequests.find((r) => r.forMechanic === currentMechanic && !r.completed);
            if (fillingNearMissRequestId !== undefined) {
              return (
                <div className="mb-8">
                  <NewNearMissForm
                    defaultReporter={currentMechanic}
                    submitting={submittingNearMiss}
                    onCancel={() => setFillingNearMissRequestId(undefined)}
                    onSubmit={async (record) => {
                      setSubmittingNearMiss(true);
                      await submitNearMissReport(record, fillingNearMissRequestId);
                      setSubmittingNearMiss(false);
                      setFillingNearMissRequestId(undefined);
                    }}
                  />
                </div>
              );
            }
            if (myPendingNearMiss) {
              return (
                <div className="rounded-lg p-4 mb-8" style={{ background: '#E07A5F22', border: '1px solid #E07A5F' }}>
                  <p className="text-sm font-semibold mb-2" style={{ color: '#E07A5F' }}>🦺 You've been asked to file a Near Miss report.</p>
                  <Btn onClick={() => setFillingNearMissRequestId(myPendingNearMiss.id)}>Fill it out</Btn>
                </div>
              );
            }
            return null;
          })()}

          {(() => {
            const unsigned = trainingRecords.filter((r) => r.mechanic === currentMechanic && r.passed && !r.noQuiz && !r.employeeSignature && TRAINING_COURSES[r.courseKey]);
            if (!unsigned.length) return null;
            const rec = unsigned[0];
            return (
              <div className="rounded-lg p-4 mb-8" style={{ background: COLORS.accent + '22', border: `1px solid ${COLORS.accent}` }}>
                <p className="text-sm font-semibold mb-1" style={{ color: COLORS.accent }}>✍️ Sign your certificate{unsigned.length > 1 ? 's' : ''} — {TRAINING_COURSES[rec.courseKey].label}</p>
                <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>You passed, but the certificate isn't signed yet. Sign below{unsigned.length > 1 ? ` (${unsigned.length} waiting)` : ''}; your supervisor then countersigns to issue it.</p>
                <SignaturePad key={rec.id} onChange={setCertSignatureDraft} />
                <Btn className="mt-2" disabled={!certSignatureDraft} onClick={async () => { await signTrainingCertAsEmployee(rec.id, certSignatureDraft); setCertSignatureDraft(null); }}>Sign certificate</Btn>
              </div>
            );
          })()}

          {(() => {
            const myAssignedPending = pendingAssignedTrainingFor(currentMechanic);
            if (!myAssignedPending.length) return null;
            return (
              <div className="rounded-lg p-4 mb-8" style={{ background: COLORS.progress + '22', border: `1px solid ${COLORS.progress}` }}>
                <p className="text-sm font-semibold mb-3" style={{ color: COLORS.progress }}>
                  🎓 You have {myAssignedPending.length} training item{myAssignedPending.length > 1 ? 's' : ''} assigned — no rush, but please complete {myAssignedPending.length > 1 ? 'them' : 'it'} when you can.
                </p>
                <div className="space-y-2">
                  {myAssignedPending.map(renderTrainingListItem)}
                </div>
              </div>
            );
          })()}

          {(() => {
            const sections = {};

            (() => {
            const visibleCategories = SAFETY_CATEGORIES.filter((category) => (isAdmin || isSafety || isForeman) || !ADMIN_ONLY_SAFETY_CATEGORIES.includes(category));
            const foldered = FOLDERED_SAFETY_CATEGORIES.filter((c) => visibleCategories.includes(c));
            const standalone = visibleCategories.filter((c) => !FOLDERED_SAFETY_CATEGORIES.includes(c));
            const renderCategory = (category) => {
              const docs = safetyDocs.filter((d) => d.category === category);
              return (
                <AdminSection
                  key={category}
                  icon={safetyCategoryIcon(category)}
                  title={`${category} (${docs.length})`}
                  expanded={expandedSafetyCategory === category}
                  onToggle={() => setExpandedSafetyCategory((c) => (c === category ? null : category))}
                >
                  {EXTERNAL_SAFETY_LINKS[category] && (
                    <a
                      href={category === 'Woodlands Training' ? woodlandsUrl : EXTERNAL_SAFETY_LINKS[category].url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full flex items-center justify-between gap-3 rounded-lg px-3 py-3 mb-3"
                      style={{ background: COLORS.surface, color: COLORS.accent, border: `1px solid ${COLORS.accent}`, textDecoration: 'none' }}
                    >
                      <span className="text-sm font-semibold">🔗 {EXTERNAL_SAFETY_LINKS[category].label}</span>
                      <span>→</span>
                    </a>
                  )}
                  {category === 'Woodlands Training' && (isAdmin || isSafety) && (
                    <div className="mb-3">
                      {editingWoodlandsUrl ? (
                        <div className="rounded-lg p-3" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
                          <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Paste the new Woodlands Training course link. Everyone's "Open Course" and "Open Woodlands Training Course" buttons use it right away.</p>
                          <input
                            type="url"
                            value={woodlandsUrlDraft}
                            onChange={(e) => setWoodlandsUrlDraft(e.target.value)}
                            placeholder="https://…"
                            className="w-full px-3 py-2 rounded-lg text-sm mb-2"
                            style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                          />
                          <div className="flex gap-2">
                            <Btn onClick={async () => { if (await saveWoodlandsUrl(woodlandsUrlDraft)) setEditingWoodlandsUrl(false); }}>Save link</Btn>
                            <Btn variant="ghost" onClick={() => setEditingWoodlandsUrl(false)}>Cancel</Btn>
                          </div>
                          {woodlandsUrlSetting && (
                            <button
                              onClick={async () => { if (confirm('Go back to the built-in link?')) { if (await saveWoodlandsUrl('')) setEditingWoodlandsUrl(false); } }}
                              className="text-xs mt-2"
                              style={{ color: COLORS.inkDim }}
                            >
                              Reset to default link
                            </button>
                          )}
                        </div>
                      ) : (
                        <button
                          onClick={() => { setWoodlandsUrlDraft(woodlandsUrl); setEditingWoodlandsUrl(true); }}
                          className="text-xs"
                          style={{ color: COLORS.accent }}
                        >
                          ✏️ Change course link
                        </button>
                      )}
                    </div>
                  )}
                  {docs.length === 0 ? (
                    <p className="text-sm mb-3" style={{ color: COLORS.inkDim }}>No documents yet.</p>
                  ) : (
                    <div className="space-y-2 mb-3">
                      {docs.map((doc) => (
                        <div key={doc.id} className="flex items-center justify-between gap-3 rounded-lg px-3 py-3" style={{ background: COLORS.surfaceRaised }}>
                          <button
                            onClick={() => openSafetyDoc(doc)}
                            disabled={openingSafetyDocId === doc.id}
                            className="flex items-center gap-2 min-w-0 flex-1 text-left"
                            style={{ color: COLORS.ink }}
                          >
                            <span style={{ fontSize: '1.1rem' }}>{safetyCategoryIcon(category)}</span>
                            <span className="text-sm font-semibold truncate">
                              {openingSafetyDocId === doc.id ? 'Opening…' : doc.title}
                            </span>
                          </button>
                          <button
                            onClick={() => handleSafetyDocAction(doc, 'print')}
                            disabled={safetyDocActionBusy === doc.id}
                            className="text-sm flex-shrink-0"
                            style={{ color: COLORS.inkDim }}
                            title="Print"
                          >
                            🖨️
                          </button>
                          <button
                            onClick={() => handleSafetyDocAction(doc, 'send')}
                            disabled={safetyDocActionBusy === doc.id}
                            className="text-sm flex-shrink-0"
                            style={{ color: COLORS.inkDim }}
                            title="Send"
                          >
                            📤
                          </button>
                          {(isAdmin || isSafety) && (
                            <button
                              onClick={() => { if (confirm(`Remove "${doc.title}"?`)) deleteSafetyDoc(doc.id); }}
                              className="text-xs flex-shrink-0"
                              style={{ color: '#E07A5F' }}
                            >
                              🗑️
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {(isAdmin || isSafety) && (
                    showAddSafetyDoc === category ? (
                      <SafetyDocUploadForm
                        uploading={uploadingSafetyDoc}
                        onCancel={() => setShowAddSafetyDoc(null)}
                        onSubmit={(title, file) => addSafetyDoc(category, title, file)}
                      />
                    ) : showScanSafetyDoc === category ? (
                      <ScanDocumentForm
                        scanning={uploadingSafetyDoc}
                        onCancel={() => setShowScanSafetyDoc(null)}
                        onSubmit={async (title, file) => { await addSafetyDoc(category, title, file); setShowScanSafetyDoc(null); }}
                      />
                    ) : (
                      <div className="flex gap-2">
                        <button
                          onClick={() => setShowAddSafetyDoc(category)}
                          className="text-xs font-semibold px-3 py-2 rounded-lg"
                          style={{ background: COLORS.surface, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
                        >
                          + Add Document
                        </button>
                        {category === 'Safety Manual' && (
                          <button
                            onClick={() => setShowScanSafetyDoc(category)}
                            className="text-xs font-semibold px-3 py-2 rounded-lg"
                            style={{ background: COLORS.surface, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
                          >
                            📷 Scan Pages
                          </button>
                        )}
                      </div>
                    )
                  )}
                </AdminSection>
              );
            };
            const folderedDocCount = foldered.reduce((n, c) => n + safetyDocs.filter((d) => d.category === c).length, 0);
            const orderedFoldered = effectiveCategoryOrder(safetyCategoryOrder, foldered);
            sections.documents = (
              <AdminSection
                icon="📁"
                title={`Documents (${folderedDocCount})`}
                expanded={documentsFolderExpanded}
                onToggle={() => setDocumentsFolderExpanded((x) => !x)}
              >
                {documentsFolderExpanded && (
                  <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Press and hold a category's ⠿ handle, then drag to reorder.</p>
                )}
                <LongPressReorderList
                  entries={orderedFoldered.map((c) => ({ key: c }))}
                  disabled={!!expandedSafetyCategory}
                  onReorder={(newOrder) => saveSafetyCategoryOrder(newOrder)}
                  renderItem={(entry) => renderCategory(entry.key)}
                />
              </AdminSection>
            );
            // Each standalone category (outside the Documents folder —
            // currently just Woodlands Training) gets its own top-level
            // entry too, so it reorders independently instead of being
            // stuck moving together with the Documents folder.
            standalone.forEach((category) => { sections['standalone:' + category] = renderCategory(category); });
          })();

          sections.emergencyContacts = (
          <AdminSection
            icon="🚨"
            title="Emergency Response Numbers"
            expanded={emergencyContactsExpanded}
            onToggle={() => setEmergencyContactsExpanded((x) => !x)}
          >
            {(isAdmin || isSafety) && (
              <div className="flex justify-end mb-2">
                <button
                  onClick={() => setEmergencyContactsEditMode((x) => !x)}
                  className="text-xs font-display uppercase tracking-wider underline"
                  style={{ color: COLORS.inkDim }}
                >
                  {emergencyContactsEditMode ? 'Done editing' : '✏️ Edit list'}
                </button>
              </div>
            )}
            {!emergencyContacts.length && !emergencyContactsEditMode && (
              <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Nothing on file yet.{(isAdmin || isSafety) ? ' Tap "Edit list" to add numbers.' : ''}</p>
            )}
            {emergencyContactsEditMode && (
              <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Press and hold a row's ⠿ handle to drag it. Headers group the numbers below them — add one for Ambulance, RCMP, Mill, etc.</p>
            )}
            <LongPressReorderList
              entries={emergencyContacts.map((item) => ({ key: item.id }))}
              disabled={!emergencyContactsEditMode}
              onReorder={reorderEmergencyContacts}
              renderItem={(entry) => {
                const item = emergencyContacts.find((i) => i.id === entry.key);
                if (!item) return null;
                if (item.type === 'header') {
                  return emergencyContactsEditMode ? (
                    <div className="flex items-center gap-2 mt-3 mb-1">
                      <input
                        defaultValue={item.text}
                        onBlur={(e) => updateEmergencyItem(item.id, { text: e.target.value })}
                        className="flex-1 text-xs font-display uppercase tracking-wide px-2 py-1 rounded"
                        style={{ background: COLORS.surfaceRaised, color: COLORS.accent, border: `1px solid ${COLORS.line}` }}
                      />
                      <button onClick={() => removeEmergencyItem(item.id)} className="text-xs px-2" style={{ color: '#E07A5F' }}>✕</button>
                    </div>
                  ) : (
                    <p className="text-xs font-display uppercase tracking-wide mt-3 mb-1" style={{ color: COLORS.accent }}>{item.text}</p>
                  );
                }
                return emergencyContactsEditMode ? (
                  <div className="flex items-center gap-2 mb-1">
                    <input
                      defaultValue={item.name}
                      placeholder="Name / role"
                      onBlur={(e) => updateEmergencyItem(item.id, { name: e.target.value })}
                      className="flex-1 text-sm px-2 py-2 rounded-lg"
                      style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}
                    />
                    <input
                      defaultValue={item.phone}
                      placeholder="Phone"
                      onBlur={(e) => updateEmergencyItem(item.id, { phone: e.target.value })}
                      className="w-32 text-sm px-2 py-2 rounded-lg"
                      style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}
                    />
                    <button onClick={() => removeEmergencyItem(item.id)} className="text-xs px-2" style={{ color: '#E07A5F' }}>✕</button>
                  </div>
                ) : (
                  <a
                    href={`tel:${(item.phone || '').replace(/[^0-9+]/g, '')}`}
                    className="flex items-center justify-between rounded-lg px-3 py-2 mb-1"
                    style={{ background: COLORS.surfaceRaised, textDecoration: 'none' }}
                  >
                    <span className="text-sm">{item.name || 'Untitled'}</span>
                    <span className="text-sm font-bold" style={{ color: COLORS.accent }}>{item.phone} 📞</span>
                  </a>
                );
              }}
            />
            {emergencyContactsEditMode && (
              <div className="flex gap-2 mt-3">
                <Btn onClick={addEmergencyHeader}>+ Header</Btn>
                <Btn onClick={addEmergencyContactRow}>+ Number</Btn>
              </div>
            )}
          </AdminSection>
          );

          sections.jobHazards = (
          <AdminSection
            icon="⚠️"
            title={`Job Hazards${selectedJobHazard ? ' — ' + JOB_HAZARDS[selectedJobHazard].label : ''}`}
            expanded={jobHazardsExpanded}
            onToggle={() => setJobHazardsExpanded((x) => !x)}
          >
            {!selectedJobHazard ? (
              <div className="space-y-2">
                <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Task-by-task hazard breakdown from the job hazard analysis manual. Tasks marked ⚠️ have a full Safe Work Procedure on file — ask your supervisor to see it.</p>
                {Object.keys(JOB_HAZARDS).map((key) => (
                  <button
                    key={key}
                    onClick={() => setSelectedJobHazard(key)}
                    className="w-full flex items-center justify-between gap-3 rounded-lg px-3 py-3 text-left"
                    style={{ background: COLORS.surfaceRaised }}
                  >
                    <span className="text-sm font-semibold">{JOB_HAZARDS[key].label}</span>
                    <span className="text-xs" style={{ color: COLORS.inkDim }}>{JOB_HAZARDS[key].tasks.length} tasks →</span>
                  </button>
                ))}
              </div>
            ) : (
              <div>
                <button
                  onClick={() => setSelectedJobHazard(null)}
                  className="text-xs uppercase tracking-wide mb-3"
                  style={{ color: COLORS.inkDim }}
                >
                  ← Back to Job Hazards
                </button>
                {JOB_HAZARDS[selectedJobHazard].note && (
                  <p className="text-xs mb-3 italic" style={{ color: COLORS.inkDim }}>{JOB_HAZARDS[selectedJobHazard].note}</p>
                )}
                {JOB_HAZARD_COURSE_KEY[selectedJobHazard] && (
                  <button
                    onClick={() => {
                      const courseKey = JOB_HAZARD_COURSE_KEY[selectedJobHazard];
                      setSelectedJobHazard(null);
                      setJobHazardsExpanded(false);
                      setTrainingExpanded(true);
                      setSelectedCourse(courseKey);
                      setQuizAnswers({});
                      setQuizResult(null);
                      setVideoSlideIndex(0);
                      startQuizSession(courseKey);
                      setCourseStage('video');
                      playTrainingSlide(courseKey, 0);
                    }}
                    className="w-full text-left rounded-lg px-3 py-3 mb-3 font-display text-sm font-bold uppercase tracking-wide"
                    style={{ background: COLORS.accent, color: '#1B1F19' }}
                  >
                    ▶ Watch the Orientation Video
                  </button>
                )}
                <div className="space-y-3">
                  {JOB_HAZARDS[selectedJobHazard].tasks.map((t, i) => (
                    <div key={i} className="rounded-lg px-3 py-3" style={{ background: COLORS.surfaceRaised }}>
                      <p className="text-sm font-semibold mb-1.5">{t.critical && <span title="Critical task — Safe Work Procedure on file">⚠️ </span>}{t.task}</p>
                      <ul className="text-xs space-y-0.5" style={{ color: COLORS.inkDim }}>
                        {t.hazards.map((h, j) => (
                          <li key={j}>• {h}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </AdminSection>
          );

          sections.training = (
          <AdminSection
            icon="🎓"
            title={`Training Courses${selectedCourse ? ' — ' + TRAINING_COURSES[selectedCourse].label : ''}`}
            expanded={trainingExpanded}
            onToggle={() => setTrainingExpanded((x) => !x)}
          >
            {!selectedCourse ? (
              <div className="space-y-2">
                <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Read through each course, then pass the quiz ({Object.values(TRAINING_COURSES)[0].passScore}%+) to record your completion. Job hazard videos are watch-only — no quiz.</p>
                {Object.keys(TRAINING_COURSES).map((key) => {
                  const course = TRAINING_COURSES[key];
                  const myAttempts = trainingRecords.filter((r) => r.courseKey === key && r.mechanic === currentMechanic).sort((a, b) => b.completedAt - a.completedAt);
                  const passed = myAttempts.find((r) => r.passed);
                  return (
                    <button
                      key={key}
                      onClick={() => {
                        setSelectedCourse(key);
                        setQuizAnswers({});
                        setQuizResult(null);
                        setVideoSlideIndex(0);
                        startQuizSession(key);
                        // Courses with a video (WHMIS and TDG both, now)
                        // go straight into it — no separate text-reading
                        // screen at all. A future course with no video
                        // yet would fall back to the read-then-quiz
                        // screen here.
                        if (COURSE_VIDEO_CHECKPOINTS[key]) {
                          setCourseStage('video');
                          // Started directly inside this click handler —
                          // not deferred — so it's a genuine user gesture
                          // as far as the browser's audio policy is
                          // concerned. See playTrainingSlide's comment.
                          playTrainingSlide(key, 0);
                        } else {
                          setCourseStage('modules');
                        }
                      }}
                      className="w-full flex items-center justify-between gap-3 rounded-lg px-3 py-3 text-left"
                      style={{ background: COLORS.surfaceRaised }}
                    >
                      <span>
                        <span className="text-sm font-semibold block">{course.label}</span>
                        <span className="text-xs" style={{ color: COLORS.inkDim }}>{course.subtitle}</span>
                      </span>
                      <span className="text-xs font-bold flex-shrink-0" style={{ color: course.noQuiz ? COLORS.accent : passed ? '#6B9080' : myAttempts.length ? '#E07A5F' : COLORS.inkDim }}>
                        {course.noQuiz ? (isTrainingCourseComplete(key, currentMechanic) ? '✓ Watched' : '🎬 Watch') : passed ? '✓ Passed' : myAttempts.length ? 'Not passed yet' : 'Not started'}
                      </span>
                    </button>
                  );
                })}
                {!!Object.keys(EXTERNAL_TRAINING_COURSES).length && (
                  <p className="text-xs font-semibold uppercase tracking-wide mt-3 mb-1" style={{ color: COLORS.inkDim }}>External training (watch-only)</p>
                )}
                {Object.keys(EXTERNAL_TRAINING_COURSES).map((key) => renderTrainingListItem(key))}
              </div>
            ) : (
              <div>
                <button
                  onClick={() => { setSelectedCourse(null); setCourseStage('modules'); setQuizAnswers({}); setQuizResult(null); }}
                  className="text-xs uppercase tracking-wide mb-3"
                  style={{ color: COLORS.inkDim }}
                >
                  ← Back to Training
                </button>

                {courseStage === 'modules' && (
                  <div>
                    <div className="space-y-3 mb-4">
                      {TRAINING_COURSES[selectedCourse].modules.map((m, i) => (
                        <div key={i} className="rounded-lg px-3 py-3" style={{ background: COLORS.surfaceRaised }}>
                          <p className="text-sm font-semibold mb-1.5">{i + 1}. {m.title}</p>
                          <div className="text-xs space-y-1.5" style={{ color: COLORS.inkDim }}>
                            {m.content.map((p, j) => <p key={j}>{p}</p>)}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2 flex-wrap">
                      {COURSE_VIDEO_CHECKPOINTS[selectedCourse] && (
                        <Btn
                          variant="ghost"
                          onClick={() => { setVideoSlideIndex(0); setQuizAnswers({}); autoplayedSlideRef.current = -1; setCourseStage('video'); }}
                        >
                          ▶ Watch as a Video Instead
                        </Btn>
                      )}
                      {TRAINING_COURSES[selectedCourse].videoUrl && (
                        <a
                          href={TRAINING_COURSES[selectedCourse].videoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-display uppercase tracking-wider font-semibold px-4 py-2.5 rounded-lg inline-flex items-center"
                          style={{ color: COLORS.accent, background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}`, textDecoration: 'none' }}
                        >
                          ▶ Open Video ↗
                        </a>
                      )}
                      <Btn onClick={() => { startQuizSession(selectedCourse); setCourseStage('quiz'); setQuizAnswers({}); }}>Take the Quiz</Btn>
                    </div>
                  </div>
                )}

                {courseStage === 'video' && (() => {
                  const course = TRAINING_COURSES[selectedCourse];
                  const checkpointQuestions = sessionCheckpointQuestions || {}; // { moduleIndex: [question, ...] } drawn fresh for this attempt
                  const checkpoints = COURSE_VIDEO_CHECKPOINTS[selectedCourse] || {};
                  // Flatten modules into a single slide sequence: one title
                  // slide + one slide per paragraph, per module, with that
                  // module's checkpoint question(s) inserted right after —
                  // built fresh each render rather than stored in state
                  // since it's a pure function of the course data. `qi` on
                  // a quiz slide is a SLOT index within that module (0, 1,
                  // 2...), not a global question number — the actual
                  // question for that slot comes from checkpointQuestions.
                  const slides = [];
                  course.modules.forEach((m, mi) => {
                    const illustrationMap = SLIDE_ILLUSTRATION_BY_COURSE[selectedCourse] || {};
                    const pictogramMap = SLIDE_PICTOGRAMS_BY_COURSE[selectedCourse] || {};
                    slides.push({ type: 'title', moduleIndex: mi, title: m.title, illustration: illustrationMap[`title-${mi}`] || 'thumbsup', audioId: `${selectedCourse}-${mi}-title` });
                    m.content.forEach((text, pi) => slides.push({ type: 'text', moduleIndex: mi, title: m.title, text, pictograms: pictogramMap[`${mi}-${pi}`], illustration: illustrationMap[`${mi}-${pi}`] || 'book', audioId: `${selectedCourse}-${mi}-${pi}` }));
                    (checkpoints[mi] || []).forEach((qi) => slides.push({ type: 'quiz', qi, moduleIndex: mi, illustration: 'question', audioId: `${selectedCourse}-quiz-${qi}` }));
                  });
                  const slide = slides[videoSlideIndex];
                  // Answers are keyed by "moduleIndex-slot" rather than
                  // plain slot number — two different modules both have a
                  // "slot 0", so a bare number would collide between them.
                  const answerKey = slide.type === 'quiz' ? `${slide.moduleIndex}-${slide.qi}` : null;
                  const isLastSlide = videoSlideIndex === slides.length - 1;
                  const canAdvance = slide.type !== 'quiz' || quizAnswers[answerKey] !== undefined;

                  const goNext = async () => {
                    stopTrainingSpeech();
                    if (isLastSlide) {
                      // Watch-only course (see the `noQuiz` flag) — no
                      // quiz to score, but still record that it was
                      // watched (see markVideoWatched) so it can satisfy
                      // required training and show as watched in the
                      // course list, then head back to the course list
                      // instead of routing through the result screen.
                      if (course.noQuiz) {
                        await markVideoWatched(selectedCourse);
                        setSelectedCourse(null);
                        setCourseStage('modules');
                        return;
                      }
                      // Flatten every module's drawn questions into one
                      // list, scored against the same moduleIndex-slot
                      // answer keys used on screen.
                      const allQuestions = [];
                      Object.keys(checkpointQuestions).forEach((mi) => {
                        checkpointQuestions[mi].forEach((q, qi) => allQuestions.push({ key: `${mi}-${qi}`, q }));
                      });
                      const numCorrect = allQuestions.reduce((sum, { key, q }) => sum + (quizAnswers[key] === q.correct ? 1 : 0), 0);
                      const scorePercent = allQuestions.length ? Math.round((numCorrect / allQuestions.length) * 100) : 0;
                      const passed = scorePercent >= course.passScore;
                      const full = await submitTrainingQuiz(selectedCourse, scorePercent, passed, quizAnswers);
                      setQuizResult({ scorePercent, passed, recordId: full.id });
                      setCourseStage('result');
                      return;
                    }
                    // A manual Next tap is itself a fresh user gesture, so
                    // starting the next slide's narration right here (via
                    // playTrainingSlide, which also picks the chain back
                    // up automatically from there) is always safe.
                    setVideoSlideIndex(videoSlideIndex + 1);
                    playTrainingSlide(selectedCourse, videoSlideIndex + 1);
                  };

                  const courseBackgrounds = MODULE_BACKGROUND_BY_COURSE[selectedCourse] || MODULE_BACKGROUND;
                  const bg = courseBackgrounds[slide.moduleIndex] || courseBackgrounds[0];

                  return (
                    <div
                      style={{
                        position: 'fixed', inset: 0, zIndex: 9000,
                        background: `linear-gradient(160deg, ${bg.color} 0%, ${bg.colorDark} 100%)`,
                        display: 'flex', flexDirection: 'column', overflow: 'hidden',
                      }}
                    >
                      {/* Cartoon worker, full color — a different prop per
                          slide (see WHMIS_SLIDE_ILLUSTRATION) rather than
                          one faint icon shared across a whole module — for
                          WHMIS/TDG. Job-hazard courses (see `course.icon`)
                          instead show one consistent equipment/role icon
                          throughout, badge-style, in the same spot — the
                          real uploaded unit-type icon when there's a
                          matching machine type (see JOB_ROLE_TO_MACHINE_TYPE),
                          otherwise the line-art JobRoleIcon glyph. */}
                      <div className="flex justify-center pt-2" style={{ position: 'relative' }}>
                        {course.icon ? (
                          <CourseRoleIcon
                            roleKey={course.icon}
                            machineIcon={(() => {
                              const mType = JOB_ROLE_TO_MACHINE_TYPE[course.icon];
                              return mType ? (machineIconOverrides[mType] || MACHINE_ICON_IMAGES[mType] || null) : null;
                            })()}
                            size={168}
                            color={bg.color}
                          />
                        ) : slide.illustration === 'mixExplosion' ? (
                          <MixExplosionScene size={168} />
                        ) : slide.illustration === 'placardMismatch' ? (
                          <PlacardMismatchScene size={168} />
                        ) : (
                          <WorkerFigure propKey={slide.illustration} vestColor={bg.color} size={168} />
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 flex-wrap px-4 pt-1" style={{ position: 'relative' }}>
                        <button onClick={() => { stopTrainingSpeech(); setSelectedCourse(null); setCourseStage('modules'); }} className="text-xs uppercase tracking-wide" style={{ color: '#ffffffcc' }}>
                          ← Exit
                        </button>
                        <p className="text-xs uppercase tracking-wide" style={{ color: '#ffffffcc' }}>
                          {slide.moduleIndex !== undefined ? `Module ${slide.moduleIndex + 1} of ${course.modules.length}` : 'Checkpoint'} · {videoSlideIndex + 1}/{slides.length}
                        </p>
                        <button onClick={() => setVideoCaptionsOn((x) => !x)} className="text-xs underline" style={{ color: '#ffffffcc' }}>
                          {videoCaptionsOn ? 'Hide captions' : 'Show captions'}
                        </button>
                      </div>

                      {audioDebugMsg && (
                        <div className="mx-4 mt-2 rounded-lg p-3 text-xs" style={{ position: 'relative', background: '#E07A5Fdd', color: '#fff' }}>
                          ⚠️ {audioDebugMsg}
                        </div>
                      )}

                      <div className="flex-1 flex flex-col items-center justify-center px-6 text-center" style={{ position: 'relative', minHeight: 0 }}>
                        {slide.type === 'title' && (
                          <p className="font-display font-bold" style={{ color: '#fff', fontSize: 'clamp(1.5rem, 6vw, 2.75rem)', textShadow: '0 2px 12px #00000088' }}>{slide.title}</p>
                        )}
                        {slide.type === 'text' && (
                          <div style={{ maxWidth: 560 }}>
                            <p className="text-xs uppercase tracking-widest mb-3" style={{ color: bg.color, background: '#fff', display: 'inline-block', padding: '2px 10px', borderRadius: 999 }}>{slide.title}</p>
                            {slide.pictograms && (
                              <div className="flex flex-wrap gap-2 justify-center mb-4">
                                {slide.pictograms.map((sym, si) => (
                                  selectedCourse === 'tdg' ? (
                                    <TdgPlacard key={sym + '-' + si} classNum={sym} size={slide.pictograms.length > 4 ? 56 : 78} animateClass="pictogram-enter pictogram-pulse" />
                                  ) : (
                                    <WhmisPictogram key={sym + si} symbol={sym} size={slide.pictograms.length > 4 ? 56 : 78} animateClass="pictogram-enter pictogram-pulse" />
                                  )
                                ))}
                              </div>
                            )}
                            {videoCaptionsOn && <p style={{ color: '#fff', fontSize: 'clamp(1rem, 3.2vw, 1.4rem)', lineHeight: 1.4, textShadow: '0 1px 8px #00000099' }}>{slide.text}</p>}
                          </div>
                        )}
                        {slide.type === 'quiz' && (() => {
                          const q = (checkpointQuestions[slide.moduleIndex] || [])[slide.qi];
                          if (!q) return null;
                          return (
                            <div className="text-left w-full" style={{ maxWidth: 480 }}>
                              <p className="text-xs uppercase tracking-widest mb-2 text-center" style={{ color: bg.color, background: '#fff', display: 'inline-block', padding: '2px 10px', borderRadius: 999 }}>Quick check</p>
                              <p className="text-lg font-semibold mb-4 text-center" style={{ color: '#fff', textShadow: '0 1px 8px #00000099' }}>{q.q}</p>
                              <div className="space-y-2">
                                {q.options.map((opt, oi) => (
                                  <button
                                    key={oi}
                                    onClick={() => setQuizAnswers((prev) => ({ ...prev, [answerKey]: oi }))}
                                    className="w-full text-left text-sm rounded-lg px-4 py-3"
                                    style={{
                                      background: quizAnswers[answerKey] === oi ? bg.color : '#ffffffee',
                                      border: `2px solid ${quizAnswers[answerKey] === oi ? '#fff' : 'transparent'}`,
                                      color: quizAnswers[answerKey] === oi ? '#fff' : '#1B1F19',
                                      fontWeight: quizAnswers[answerKey] === oi ? 600 : 500,
                                    }}
                                  >
                                    {opt}
                                  </button>
                                ))}
                              </div>
                            </div>
                          );
                        })()}
                      </div>

                      <div className="flex gap-2 flex-wrap px-4 pb-6" style={{ position: 'relative' }}>
                        {slide.type !== 'quiz' && (
                          <button
                            onClick={videoSpeaking ? pauseTrainingSpeech : videoPaused ? resumeTrainingSpeech : () => playTrainingSlide(selectedCourse, videoSlideIndex)}
                            className="font-display font-bold uppercase tracking-wide text-base px-6 py-3.5 rounded-xl active:scale-95"
                            style={{ background: 'transparent', color: '#fff', border: '2.5px solid #ffffffaa' }}
                          >
                            {videoSpeaking ? '⏸ Pause' : videoPaused ? '▶ Resume' : '🔁 Replay'}
                          </button>
                        )}
                        <Btn onClick={goNext} disabled={!canAdvance}>{isLastSlide ? (course.noQuiz ? 'Finish' : 'Finish & See Results') : 'Next →'}</Btn>
                      </div>
                    </div>
                  );
                })()}

                {courseStage === 'quiz' && (() => {
                  const quiz = sessionQuiz || TRAINING_COURSES[selectedCourse].quiz;
                  const order = sessionQuizOrder || quiz.map((_, i) => i);
                  return (
                    <div>
                      <div className="space-y-4 mb-4">
                        {order.map((qi, displayIdx) => {
                          const q = quiz[qi];
                          return (
                            <div key={qi} className="rounded-lg px-3 py-3" style={{ background: COLORS.surfaceRaised }}>
                              <p className="text-sm font-semibold mb-2">{displayIdx + 1}. {q.q}</p>
                              <div className="space-y-1.5">
                                {q.options.map((opt, oi) => (
                                  <button
                                    key={oi}
                                    onClick={() => setQuizAnswers((prev) => ({ ...prev, [qi]: oi }))}
                                    className="w-full text-left text-xs rounded-lg px-3 py-2"
                                    style={{
                                      background: quizAnswers[qi] === oi ? COLORS.accent + '33' : COLORS.bg,
                                      border: `1px solid ${quizAnswers[qi] === oi ? COLORS.accent : COLORS.line}`,
                                      color: COLORS.ink,
                                    }}
                                  >
                                    {opt}
                                  </button>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <Btn
                        disabled={Object.keys(quizAnswers).length < quiz.length}
                        onClick={async () => {
                          const numCorrect = quiz.reduce((sum, q, qi) => sum + (quizAnswers[qi] === q.correct ? 1 : 0), 0);
                          const scorePercent = Math.round((numCorrect / quiz.length) * 100);
                          const passed = scorePercent >= TRAINING_COURSES[selectedCourse].passScore;
                          const full = await submitTrainingQuiz(selectedCourse, scorePercent, passed, quizAnswers);
                          setQuizResult({ scorePercent, passed, recordId: full.id });
                          setCourseStage('result');
                        }}
                      >
                        Submit Quiz
                      </Btn>
                    </div>
                  );
                })()}

                {courseStage === 'result' && quizResult && (
                  <div>
                    <div
                      className="rounded-lg p-4 mb-4 text-center"
                      style={{ background: quizResult.passed ? '#6B908022' : '#E07A5F22', border: `1px solid ${quizResult.passed ? '#6B9080' : '#E07A5F'}` }}
                    >
                      <p className="text-2xl font-bold mb-1" style={{ color: quizResult.passed ? '#6B9080' : '#E07A5F' }}>{quizResult.scorePercent}%</p>
                      <p className="text-sm font-semibold" style={{ color: quizResult.passed ? '#6B9080' : '#E07A5F' }}>
                        {quizResult.passed ? '✓ Passed' : `Not passed — need ${TRAINING_COURSES[selectedCourse].passScore}%+`}
                      </p>
                    </div>

                    {quizResult.passed && (() => {
                      const record = trainingRecords.find((r) => r.id === quizResult.recordId);
                      if (!record) return null;
                      if (!record.employeeSignature) {
                        return (
                          <div className="mb-4">
                            <p className="text-sm font-semibold mb-1" style={{ color: COLORS.accent }}>✍️ Last step — sign your certificate</p>
                            <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Sign below to request your Certificate of Training. Your supervisor still needs to countersign before it's officially issued.</p>
                            <SignaturePad onChange={setCertSignatureDraft} />
                            <Btn
                              className="mt-2"
                              disabled={!certSignatureDraft}
                              onClick={async () => { await signTrainingCertAsEmployee(record.id, certSignatureDraft); setCertSignatureDraft(null); }}
                            >
                              Sign & Request Certificate
                            </Btn>
                          </div>
                        );
                      }
                      return (
                        <div className="mb-4">
                          <CertificateOfTraining record={record} course={TRAINING_COURSES[selectedCourse]} />
                          {!record.employerSignature && (
                            <p className="text-xs mt-2 italic" style={{ color: COLORS.inkDim }}>Waiting on your supervisor to countersign — check back, or ask a Safety Coordinator/Admin to countersign it from this same screen.</p>
                          )}
                          {record.employerSignature && (
                            <div>
                              <Btn variant="ghost" className="mt-2" onClick={() => window.print()}>🖨️ Print Certificate</Btn>
                              <PrintPortal>
                                <div style={{ padding: 24 }}>
                                  <CertificateOfTraining record={record} course={TRAINING_COURSES[selectedCourse]} />
                                </div>
                              </PrintPortal>
                            </div>
                          )}
                          {(isAdmin || isSafety) && !record.employerSignature && (
                            <div className="mt-3 no-print">
                              <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Countersign as employer to issue this certificate:</p>
                              <SignaturePad onChange={setCertSignatureDraft} />
                              <Btn
                                className="mt-2"
                                disabled={!certSignatureDraft}
                                onClick={async () => { await signTrainingCertAsEmployer(record.id, currentMechanic, certSignatureDraft); setCertSignatureDraft(null); }}
                              >
                                Countersign & Issue Certificate
                              </Btn>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    <div className="flex gap-2 no-print">
                      <Btn
                        onClick={() => {
                          setQuizAnswers({});
                          setQuizResult(null);
                          setCertSignatureDraft(null);
                          startQuizSession(selectedCourse);
                          if (COURSE_VIDEO_CHECKPOINTS[selectedCourse]) {
                            setVideoSlideIndex(0);
                            setCourseStage('video');
                            playTrainingSlide(selectedCourse, 0);
                          } else {
                            setCourseStage('quiz');
                          }
                        }}
                      >
                        Retake {COURSE_VIDEO_CHECKPOINTS[selectedCourse] ? 'Video' : 'Quiz'}
                      </Btn>
                      <Btn variant="ghost" onClick={() => {
                        const rec = quizResult.passed && trainingRecords.find((r) => r.id === quizResult.recordId);
                        if (rec && !rec.employeeSignature && !window.confirm("You haven't signed your certificate yet. Leave without signing? You can still sign it later from the Safety page.")) return;
                        setSelectedCourse(null); setCourseStage('modules'); setQuizAnswers({}); setQuizResult(null); setCertSignatureDraft(null);
                      }}>Back to Training</Btn>
                    </div>
                  </div>
                )}
              </div>

            )}
          </AdminSection>
          );

          sections.trainingMatrix = (isAdmin || isSafety || isForeman) ? (
            <AdminSection
              icon="🎓"
              title="Training Matrix"
              expanded={trainingMatrixExpanded}
              onToggle={() => setTrainingMatrixExpanded((x) => !x)}
            >
              {editingTrainingPersonId ? (
                <TrainingPersonForm
                  canSignCerts={isAdmin || isSafety}
                  onSignEmployee={(recordId, dataUrl) => signTrainingCertAsEmployee(recordId, dataUrl)}
                  onSignEmployer={(recordId, dataUrl) => signTrainingCertAsEmployer(recordId, currentMechanic, dataUrl)}
                  assignedCourseKeys={(() => {
                    const person = editingTrainingPersonId === 'new' ? null : trainingMatrix.find((p) => p.id === editingTrainingPersonId);
                    const emp = person && mechanics.find((m) => sameTrainingPerson(m, person.name));
                    if (!emp) return [];
                    const slug = slugForMechanic(emp);
                    return [...new Set([...(requiredTraining[slug] || []), ...(assignedTraining[slug] || [])])];
                  })()}
                  courseCerts={(() => {
                    const person = editingTrainingPersonId === 'new' ? null : trainingMatrix.find((p) => p.id === editingTrainingPersonId);
                    const emp = person && mechanics.find((m) => sameTrainingPerson(m, person.name));
                    const certs = {};
                    if (!emp) return certs;
                    const slug = slugForMechanic(emp);
                    Object.keys(TRAINING_COURSES).forEach((ck) => {
                      const course = TRAINING_COURSES[ck];
                      if (course.noQuiz) {
                        const ms = videoWatched[slug] && videoWatched[slug][ck];
                        if (ms) certs[ck] = { course, record: { mechanic: emp, noQuiz: true, certIssuedAt: ms } };
                        return;
                      }
                      const passed = trainingRecords.filter((r) => r.courseKey === ck && r.mechanic === emp && r.passed);
                      if (passed.length === 0) return;
                      const best = passed.slice().sort((a, b) => (b.employerSignature ? 1 : 0) - (a.employerSignature ? 1 : 0) || (b.completedAt || 0) - (a.completedAt || 0))[0];
                      certs[ck] = { course, record: best };
                    });
                    return certs;
                  })()}
                  initial={editingTrainingPersonId === 'new' ? null : trainingMatrix.find((p) => p.id === editingTrainingPersonId)}
                  submitting={submittingTrainingPerson}
                  onCancel={() => setEditingTrainingPersonId(null)}
                  onDelete={async (id) => { await deleteTrainingPerson(id); setEditingTrainingPersonId(null); }}
                  onSubmit={async (person) => {
                    setSubmittingTrainingPerson(true);
                    await saveTrainingPerson(person);
                    setSubmittingTrainingPerson(false);
                    setEditingTrainingPersonId(null);
                  }}
                />
              ) : (
                <div>
                  {(isAdmin || isSafety) && (
                  <div className="flex gap-2 mb-4">
                    <button
                      onClick={() => setEditingTrainingPersonId('new')}
                      className="text-xs font-semibold px-3 py-2 rounded-lg"
                      style={{ background: COLORS.surface, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
                    >
                      + Add Person
                    </button>
                    <button
                      onClick={() => {
                        const name = (window.prompt('New header name (e.g. Fallers):') || '').trim();
                        if (!name) return;
                        if (matrixHeaders.some((h) => h.toLowerCase() === name.toLowerCase())) { alert('That header already exists.'); return; }
                        saveMetaEntry(META_MATRIX_HEADERS, [...matrixHeaders, name]);
                      }}
                      className="text-xs font-semibold px-3 py-2 rounded-lg"
                      style={{ background: COLORS.surface, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
                    >
                      + Add Header
                    </button>
                    {trainingMatrix.length === 0 && (
                      <button
                        disabled={importingTrainingMatrix}
                        onClick={async () => {
                          if (!confirm(`Import ${TRAINING_MATRIX_IMPORT_SEED.length} people from the training matrix PDF? Only run this once.`)) return;
                          setImportingTrainingMatrix(true);
                          for (const person of TRAINING_MATRIX_IMPORT_SEED) {
                            await saveTrainingPerson({ ...person, id: uid(), createdBy: currentMechanic, createdAt: Date.now() });
                          }
                          setImportingTrainingMatrix(false);
                        }}
                        className="text-xs font-semibold px-3 py-2 rounded-lg"
                        style={{ background: COLORS.surface, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
                      >
                        {importingTrainingMatrix ? `Importing… (${TRAINING_MATRIX_IMPORT_SEED.length})` : `📥 Import ${TRAINING_MATRIX_IMPORT_SEED.length} From PDF`}
                      </button>
                    )}
                  </div>
                  )}

                  {matrixDrag && (
                    <div
                      style={{ position: 'fixed', left: matrixDrag.x, top: matrixDrag.y, transform: 'translate(-50%, -140%)', zIndex: 70, pointerEvents: 'none', background: COLORS.accent, color: '#1B1F19', padding: '10px 16px', borderRadius: 12, fontWeight: 700, boxShadow: '0 6px 18px rgba(0,0,0,0.5)' }}
                    >
                      {matrixDrag.name}
                    </div>
                  )}
                  {[...matrixHeaders, ...new Set(trainingMatrix.map((p) => p.category).filter((c) => c && !matrixHeaders.includes(c)))].map((cat, catIdx, catList) => {
                    const people = trainingMatrix.filter((p) => (p.category || matrixHeaders[0]) === cat);
                    const canEditHeaders = isAdmin || isSafety;
                    if (people.length === 0 && !matrixDrag && !canEditHeaders) return null;
                    const dropHere = matrixDrag && matrixDrag.overCat === cat;
                    return (
                      <div
                        key={cat}
                        data-matrix-cat={cat}
                        className="mb-4 rounded-lg"
                        style={dropHere ? { outline: `2px dashed ${COLORS.accent}`, outlineOffset: 4, background: `${COLORS.accent}1A` } : (matrixDrag ? { outline: `1px dashed ${COLORS.line}`, outlineOffset: 4 } : undefined)}
                      >
                        <div className="flex items-center gap-2 mb-2">
                          <p className="font-display text-sm font-bold uppercase tracking-wide flex-1" style={{ color: COLORS.accent }}>{cat}</p>
                          {canEditHeaders && !matrixDrag && (
                            <React.Fragment>
                              <button type="button" aria-label="Move header up" disabled={catIdx === 0} onClick={() => { const l = [...catList]; [l[catIdx - 1], l[catIdx]] = [l[catIdx], l[catIdx - 1]]; saveMetaEntry(META_MATRIX_HEADERS, l); }} className="text-xs px-1" style={{ color: COLORS.inkDim, opacity: catIdx === 0 ? 0.3 : 1 }}>▲</button>
                              <button type="button" aria-label="Move header down" disabled={catIdx === catList.length - 1} onClick={() => { const l = [...catList]; [l[catIdx + 1], l[catIdx]] = [l[catIdx], l[catIdx + 1]]; saveMetaEntry(META_MATRIX_HEADERS, l); }} className="text-xs px-1" style={{ color: COLORS.inkDim, opacity: catIdx === catList.length - 1 ? 0.3 : 1 }}>▼</button>
                              <button type="button" aria-label="Rename header" onClick={async () => {
                                const nn = (window.prompt('Rename header:', cat) || '').trim();
                                if (!nn || nn === cat) return;
                                if (catList.some((h) => h.toLowerCase() === nn.toLowerCase())) { alert('That header already exists.'); return; }
                                await saveMetaEntry(META_MATRIX_HEADERS, catList.map((h) => (h === cat ? nn : h)));
                                for (const person of people) { await saveTrainingPerson({ ...person, category: nn }); }
                              }} className="text-xs px-1" style={{ color: COLORS.inkDim }}>✏️</button>
                              <button type="button" aria-label="Delete header" onClick={() => {
                                if (people.length > 0) { alert('Move the people out of this header first (hold a name and drag it to another header).'); return; }
                                if (confirm(`Delete the header "${cat}"?`)) saveMetaEntry(META_MATRIX_HEADERS, catList.filter((h) => h !== cat));
                              }} className="text-xs px-1" style={{ color: '#E07A5F' }}>🗑️</button>
                            </React.Fragment>
                          )}
                        </div>
                        {people.length === 0 && <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>{matrixDrag ? 'Drop here' : 'No one under this header yet'}</p>}
                        <div className="space-y-2">
                          {people.map((p) => {
                            const status = trainingPersonStatus(p);
                            const statusLabel = status === 'expired' ? 'Expired' : status === 'expiringSoon' ? 'Due Soon' : '';
                            const canEdit = isAdmin || isSafety;
                            return (
                              <div
                                key={p.id}
                                className="w-full flex items-center justify-between gap-3 rounded-lg px-3 py-3"
                                style={{ background: COLORS.surfaceRaised, opacity: matrixDrag && matrixDrag.id === p.id ? 0.35 : 1 }}
                              >
                                <button
                                  type="button"
                                  disabled={!canEdit}
                                  onClick={() => { if (matrixSuppressClickRef.current) return; if (canEdit) setEditingTrainingPersonId(p.id); }}
                                  onPointerDown={(e) => matrixPress(e, p)}
                                  onContextMenu={(e) => e.preventDefault()}
                                  className="flex-1 text-left text-sm"
                                  style={{ color: COLORS.ink, background: 'transparent', WebkitUserSelect: 'none', userSelect: 'none', WebkitTouchCallout: 'none' }}
                                >
                                  {p.name}{p.role ? ` — ${p.role}` : ''}
                                </button>
                                {statusLabel && (
                                  <span className="text-xs font-bold flex-shrink-0" style={{ color: TRAINING_STATUS_COLORS[status] }}>
                                    {statusLabel}
                                  </span>
                                )}
                                {canEdit && (
                                  <button
                                    type="button"
                                    onClick={() => { if (confirm(`Remove ${p.name} from the training matrix? Their training dates will be deleted from the matrix.`)) deleteTrainingPerson(p.id); }}
                                    className="text-sm flex-shrink-0 px-1"
                                    style={{ color: '#E07A5F' }}
                                    aria-label={`Remove ${p.name}`}
                                  >
                                    🗑️
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}

                  {trainingMatrix.length === 0 && (
                    <p className="text-sm" style={{ color: COLORS.inkDim }}>No one on the training matrix yet.</p>
                  )}
                </div>
              )}
            </AdminSection>
          ) : null;

          sections.inspections = (isAdmin || isSafety || isForeman) ? (
            <AdminSection
              icon="🧰"
              title={`Inspections${safetyInspectionType ? ' — ' + SAFETY_INSPECTION_TYPES.find((t) => t.key === safetyInspectionType).label : ''}`}
              expanded={inspectionsExpanded}
              onToggle={() => setInspectionsExpanded((x) => !x)}
            >
              {safetyInspectionType && !viewingSafetyInspectionId && !editingFuelTankUnit && !newYardInspectionOpen && !newVehicleInspectionOpen && !newEquipmentInspectionOpen && (
                <InspectionSendPanel type={safetyInspectionType} records={safetyInspections} orders={inspectionChecklistOrder} />
              )}
              {!safetyInspectionType ? (
                <div className="space-y-2">
                  {SAFETY_INSPECTION_TYPES.map((type) => {
                    const count = safetyInspections.filter((r) => r.type === type.key).length;
                    const hasForm = type.key === 'yard' || type.key === 'vehicle' || type.key === 'fuelTank' || type.key === 'equipment';
                    const dueSoon = type.key === 'fuelTank' ? fuelTankDueSoonUnits.length : 0;
                    const flaggedOpenCount = safetyInspections.filter((r) => r.type === type.key && !r.reviewedBy && inspectionRecordNeedsAttention(r)).length;
                    return (
                      <button
                        key={type.key}
                        onClick={() => hasForm && setSafetyInspectionType(type.key)}
                        disabled={!hasForm}
                        className="w-full flex items-center justify-between gap-3 rounded-lg px-3 py-3 text-left"
                        style={flaggedOpenCount > 0
                          ? { background: '#E07A5F22', border: '1px solid #E07A5F', opacity: hasForm ? 1 : 0.5 }
                          : { background: COLORS.surfaceRaised, opacity: hasForm ? 1 : 0.5 }}
                      >
                        <span className="text-sm font-semibold">
                          {flaggedOpenCount > 0 && <span style={{ marginRight: 6 }}>⚠️</span>}
                          {type.label}
                        </span>
                        <span className="text-xs font-bold" style={{ color: flaggedOpenCount > 0 || dueSoon > 0 ? '#E07A5F' : COLORS.inkDim }}>
                          {!hasForm ? 'Form coming soon' : flaggedOpenCount > 0 ? `${flaggedOpenCount} need${flaggedOpenCount === 1 ? 's' : ''} attention` : dueSoon > 0 ? `${dueSoon} due soon` : `${count} on file`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : safetyInspectionType === 'yard' ? (
                <div>
                  <button
                    onClick={() => { setSafetyInspectionType(null); setSafetyInspectionSite(null); setNewYardInspectionOpen(false); setViewingSafetyInspectionId(null); }}
                    className="text-xs uppercase tracking-wide mb-3"
                    style={{ color: COLORS.inkDim }}
                  >
                    ← Back to Inspections
                  </button>

                  {viewingSafetyInspectionId ? (
                    <YardInspectionDetail
                      record={safetyInspections.find((r) => r.id === viewingSafetyInspectionId)}
                      isAdmin={isAdmin || isSafety}
                      onBack={() => setViewingSafetyInspectionId(null)}
                      onReview={(reviewerName) => reviewSafetyInspection(viewingSafetyInspectionId, { reviewedBy: reviewerName })}
                      onUpdateItem={(key, value) => updateSafetyInspectionItem(viewingSafetyInspectionId, key, value)}
                      onDelete={async () => { await deleteSafetyInspection(viewingSafetyInspectionId); setViewingSafetyInspectionId(null); }}
                      sectionOrders={inspectionChecklistOrder.yard}
                    />
                  ) : newYardInspectionOpen ? (
                    <NewYardInspectionForm
                      knownSites={[...new Set(safetyInspections.filter((r) => r.type === 'yard').map((r) => r.site))].sort((a, b) => a.localeCompare(b))}
                      defaultInspector={currentMechanic}
                      submitting={submittingSafetyInspection}
                      onCancel={() => setNewYardInspectionOpen(false)}
                      onSubmit={async (record) => {
                        setSubmittingSafetyInspection(true);
                        await submitSafetyInspection({ type: 'yard', ...record });
                        setSubmittingSafetyInspection(false);
                        setNewYardInspectionOpen(false);
                      }}
                      sectionOrders={inspectionChecklistOrder.yard}
                    />
                  ) : (
                    <div>
                      {(isAdmin || isSafety) && (
                      <div className="flex gap-2 mb-4">
                        <button
                          onClick={() => setNewYardInspectionOpen(true)}
                          className="text-xs font-semibold px-3 py-2 rounded-lg"
                          style={{ background: COLORS.surface, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
                        >
                          + New Inspection
                        </button>
                        <button
                          onClick={() => setChecklistItemsExpanded((x) => !x)}
                          className="text-xs font-semibold px-3 py-2 rounded-lg"
                          style={{ background: COLORS.surface, color: COLORS.inkDim, border: `1px solid ${COLORS.line}` }}
                        >
                          📋 Checklist Items {checklistItemsExpanded ? '▲' : '▼'}
                        </button>
                      </div>
                      )}

                      {checklistItemsExpanded && (
                        <YardChecklistItemsPanel yardOrder={inspectionChecklistOrder.yard} />
                      )}

                      {[...new Set(safetyInspections.filter((r) => r.type === 'yard').map((r) => r.site))]
                        .sort((a, b) => a.localeCompare(b))
                        .map((siteName) => {
                          const records = safetyInspections
                            .filter((r) => r.type === 'yard' && r.site === siteName)
                            .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
                          const folderFlagged = records.some((r) => !r.reviewedBy && inspectionRecordNeedsAttention(r));
                          return (
                            <div key={siteName} className="mb-4">
                              <div className="flex items-center gap-2 mb-2">
                                <p className="font-display text-sm font-bold uppercase tracking-wide" style={{ color: folderFlagged ? '#E07A5F' : COLORS.accent }}>
                                  {siteName} ({records.length})
                                </p>
                                {folderFlagged && (
                                  <span className="text-xs font-bold px-2 py-0.5 rounded-full" style={{ background: '#E07A5F', color: '#1B1F19' }}>
                                    ⚠️ Needs attention
                                  </span>
                                )}
                              </div>
                              <div className="space-y-2">
                                {records.map((r) => {
                                  const flagged = !r.reviewedBy && inspectionRecordNeedsAttention(r);
                                  const followedUp = r.reviewedBy && inspectionRecordNeedsAttention(r);
                                  return (
                                    <button
                                      key={r.id}
                                      onClick={() => setViewingSafetyInspectionId(r.id)}
                                      className="w-full flex items-center justify-between gap-3 rounded-lg px-3 py-3 text-left"
                                      style={flagged ? { background: '#E07A5F22', border: '1px solid #E07A5F' } : followedUp ? { background: '#6FAE7222', border: '1px solid #6FAE72' } : { background: COLORS.surfaceRaised }}
                                    >
                                      <span className="text-sm">{r.date} · {r.inspectedBy}</span>
                                      <span className="text-xs font-bold" style={{ color: flagged ? '#E07A5F' : followedUp ? COLORS.done : r.reviewedBy ? COLORS.accent : COLORS.inkDim }}>
                                        {flagged ? '⚠️ Needs attention' : followedUp ? '✅ Followed up' : r.reviewedBy ? 'Reviewed' : 'Needs review'}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}

                      {safetyInspections.filter((r) => r.type === 'yard').length === 0 && (
                        <p className="text-sm" style={{ color: COLORS.inkDim }}>No yard inspections on file yet.</p>
                      )}
                    </div>
                  )}
                </div>
              ) : safetyInspectionType === 'vehicle' ? (
                <div>
                  <button
                    onClick={() => { setSafetyInspectionType(null); setNewVehicleInspectionOpen(false); setViewingSafetyInspectionId(null); }}
                    className="text-xs uppercase tracking-wide mb-3"
                    style={{ color: COLORS.inkDim }}
                  >
                    ← Back to Inspections
                  </button>

                  {viewingSafetyInspectionId ? (
                    <VehicleInspectionDetail
                      record={safetyInspections.find((r) => r.id === viewingSafetyInspectionId)}
                      isAdmin={isAdmin || isSafety}
                      onBack={() => setViewingSafetyInspectionId(null)}
                      onReview={(extra) => reviewSafetyInspection(viewingSafetyInspectionId, extra)}
                      onUpdateItem={(key, value) => updateSafetyInspectionItem(viewingSafetyInspectionId, key, value)}
                      onDelete={async () => { await deleteSafetyInspection(viewingSafetyInspectionId); setViewingSafetyInspectionId(null); }}
                      itemOrder={inspectionChecklistOrder.vehicle}
                    />
                  ) : newVehicleInspectionOpen ? (
                    <NewVehicleInspectionForm
                      knownUnits={[...new Set([...safetyInspections.filter((r) => r.type === 'vehicle').map((r) => r.unit), ...campUnits])].filter((u) => unitKindOf(u, campUnits) === unitTabs.vehicle).sort((a, b) => a.localeCompare(b))}
                      defaultInspector={currentMechanic}
                      submitting={submittingSafetyInspection}
                      onCancel={() => setNewVehicleInspectionOpen(false)}
                      onSubmit={async (record) => {
                        setSubmittingSafetyInspection(true);
                        await submitSafetyInspection({ type: 'vehicle', ...record });
                        setSubmittingSafetyInspection(false);
                        setNewVehicleInspectionOpen(false);
                      }}
                      itemOrder={inspectionChecklistOrder.vehicle}
                    />
                  ) : (
                    <div>
                      {(isAdmin || isSafety) && (
                      <div className="flex gap-2 mb-4">
                        <button
                          onClick={() => setNewVehicleInspectionOpen(true)}
                          className="text-xs font-semibold px-3 py-2 rounded-lg"
                          style={{ background: COLORS.surface, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
                        >
                          + New Inspection
                        </button>
                        <button
                          onClick={() => setChecklistItemsExpanded((x) => !x)}
                          className="text-xs font-semibold px-3 py-2 rounded-lg"
                          style={{ background: COLORS.surface, color: COLORS.inkDim, border: `1px solid ${COLORS.line}` }}
                        >
                          📋 Checklist Items {checklistItemsExpanded ? '▲' : '▼'}
                        </button>
                      </div>
                      )}

                      {checklistItemsExpanded && (
                        <ChecklistItemsPanel title="Vehicle" items={VEHICLE_INSPECTION_ITEMS} order={inspectionChecklistOrder.vehicle} checklistType="vehicle" />
                      )}

                      <UnitKindTabs value={unitTabs.vehicle} onChange={(k) => setUnitTab('vehicle', k)} />
                      {unitTabs.vehicle === 'camp' && (
                        <CampUnitsManager campUnits={campUnits} canEdit={isAdmin || isSafety} onChange={(list) => saveMetaEntry(META_CAMP_UNITS, list)} />
                      )}
                      {[...new Set([...safetyInspections.filter((r) => r.type === 'vehicle').map((r) => r.unit), ...campUnits])]
                        .filter((u) => unitKindOf(u, campUnits) === unitTabs.vehicle)
                        .sort((a, b) => a.localeCompare(b))
                        .map((unitName) => {
                          const records = safetyInspections
                            .filter((r) => r.type === 'vehicle' && r.unit === unitName)
                            .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
                          const folderFlagged = records.some((r) => !r.reviewedBy && inspectionRecordNeedsAttention(r));
                          return (
                            <div key={unitName} className="mb-4">
                              <div className="flex items-center gap-2 mb-2">
                                <p className="font-display text-sm font-bold uppercase tracking-wide" style={{ color: folderFlagged ? '#E07A5F' : COLORS.accent }}>
                                  Unit {unitName} ({records.length})
                                </p>
                                {(isAdmin || isSafety) && (
                                  <button onClick={() => deleteInspectionUnit('vehicle', unitName)} className="text-xs ml-auto" style={{ color: COLORS.inkDim }}>Remove unit</button>
                                )}
                                {folderFlagged && (
                                  <span className="text-xs font-bold px-2 py-0.5 rounded-full" style={{ background: '#E07A5F', color: '#1B1F19' }}>
                                    ⚠️ Needs attention
                                  </span>
                                )}
                              </div>
                              <div className="space-y-2">
                                {records.map((r) => {
                                  const flagged = !r.reviewedBy && inspectionRecordNeedsAttention(r);
                                  const followedUp = r.reviewedBy && inspectionRecordNeedsAttention(r);
                                  return (
                                    <button
                                      key={r.id}
                                      onClick={() => setViewingSafetyInspectionId(r.id)}
                                      className="w-full flex items-center justify-between gap-3 rounded-lg px-3 py-3 text-left"
                                      style={flagged ? { background: '#E07A5F22', border: '1px solid #E07A5F' } : followedUp ? { background: '#6FAE7222', border: '1px solid #6FAE72' } : { background: COLORS.surfaceRaised }}
                                    >
                                      <span className="text-sm">{r.date} · {r.inspectedBy}</span>
                                      <span className="text-xs font-bold" style={{ color: flagged ? '#E07A5F' : followedUp ? COLORS.done : r.reviewedBy ? COLORS.accent : COLORS.inkDim }}>
                                        {flagged ? '⚠️ Needs attention' : followedUp ? '✅ Followed up' : r.reviewedBy ? 'Followed up' : 'Open'}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}

                      {safetyInspections.filter((r) => r.type === 'vehicle' && unitKindOf(r.unit, campUnits) === unitTabs.vehicle).length === 0 && unitTabs.vehicle !== 'camp' && (
                        <p className="text-sm" style={{ color: COLORS.inkDim }}>No vehicle inspections on file yet.</p>
                      )}
                    </div>
                  )}
                </div>
              ) : safetyInspectionType === 'equipment' ? (
                <div>
                  <button
                    onClick={() => { setSafetyInspectionType(null); setNewEquipmentInspectionOpen(false); setViewingSafetyInspectionId(null); }}
                    className="text-xs uppercase tracking-wide mb-3"
                    style={{ color: COLORS.inkDim }}
                  >
                    ← Back to Inspections
                  </button>

                  {viewingSafetyInspectionId ? (
                    <EquipmentInspectionDetail
                      record={safetyInspections.find((r) => r.id === viewingSafetyInspectionId)}
                      isAdmin={isAdmin || isSafety}
                      onBack={() => setViewingSafetyInspectionId(null)}
                      onReview={(extra) => reviewSafetyInspection(viewingSafetyInspectionId, extra)}
                      onUpdateItem={(key, value) => updateSafetyInspectionItem(viewingSafetyInspectionId, key, value)}
                      onDelete={async () => { await deleteSafetyInspection(viewingSafetyInspectionId); setViewingSafetyInspectionId(null); }}
                      itemOrder={inspectionChecklistOrder.equipment}
                    />
                  ) : newEquipmentInspectionOpen ? (
                    <NewEquipmentInspectionForm
                      knownUnits={
                        [...new Map([
                          ...safetyInspections
                            .filter((r) => r.type === 'equipment')
                            .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
                            .map((r) => [r.unit, { unit: r.unit, machine: r.machine }]),
                          ...campUnits.map((u) => [u, { unit: u, machine: '' }]),
                        ]).values()].filter((k) => unitKindOf(k.unit, campUnits) === unitTabs.equipment)
                      }
                      defaultInspector={currentMechanic}
                      submitting={submittingSafetyInspection}
                      onCancel={() => setNewEquipmentInspectionOpen(false)}
                      onSubmit={async (record) => {
                        setSubmittingSafetyInspection(true);
                        await submitSafetyInspection({ type: 'equipment', ...record });
                        setSubmittingSafetyInspection(false);
                        setNewEquipmentInspectionOpen(false);
                      }}
                      itemOrder={inspectionChecklistOrder.equipment}
                    />
                  ) : (
                    <div>
                      {(isAdmin || isSafety) && (
                      <div className="flex gap-2 mb-4">
                        <button
                          onClick={() => setNewEquipmentInspectionOpen(true)}
                          className="text-xs font-semibold px-3 py-2 rounded-lg"
                          style={{ background: COLORS.surface, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
                        >
                          + New Inspection
                        </button>
                        <button
                          onClick={() => setChecklistItemsExpanded((x) => !x)}
                          className="text-xs font-semibold px-3 py-2 rounded-lg"
                          style={{ background: COLORS.surface, color: COLORS.inkDim, border: `1px solid ${COLORS.line}` }}
                        >
                          📋 Checklist Items {checklistItemsExpanded ? '▲' : '▼'}
                        </button>
                      </div>
                      )}

                      {checklistItemsExpanded && (
                        <ChecklistItemsPanel title="Equipment" items={EQUIPMENT_INSPECTION_ITEMS} order={inspectionChecklistOrder.equipment} checklistType="equipment" />
                      )}

                      <UnitKindTabs value={unitTabs.equipment} onChange={(k) => setUnitTab('equipment', k)} />
                      {unitTabs.equipment === 'camp' && (
                        <CampUnitsManager campUnits={campUnits} canEdit={isAdmin || isSafety} onChange={(list) => saveMetaEntry(META_CAMP_UNITS, list)} />
                      )}
                      {[...new Set([...safetyInspections.filter((r) => r.type === 'equipment').map((r) => r.unit), ...campUnits])]
                        .filter((u) => unitKindOf(u, campUnits) === unitTabs.equipment)
                        .sort((a, b) => a.localeCompare(b))
                        .map((unitName) => {
                          const records = safetyInspections
                            .filter((r) => r.type === 'equipment' && r.unit === unitName)
                            .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
                          const folderFlagged = records.some((r) => !r.reviewedBy && inspectionRecordNeedsAttention(r));
                          return (
                            <div key={unitName} className="mb-4">
                              <div className="flex items-center gap-2 mb-2">
                                <p className="font-display text-sm font-bold uppercase tracking-wide" style={{ color: folderFlagged ? '#E07A5F' : COLORS.accent }}>
                                  Unit {unitName} ({records.length})
                                </p>
                                {(isAdmin || isSafety) && (
                                  <button onClick={() => deleteInspectionUnit('equipment', unitName)} className="text-xs ml-auto" style={{ color: COLORS.inkDim }}>Remove unit</button>
                                )}
                                {folderFlagged && (
                                  <span className="text-xs font-bold px-2 py-0.5 rounded-full" style={{ background: '#E07A5F', color: '#1B1F19' }}>
                                    ⚠️ Needs attention
                                  </span>
                                )}
                              </div>
                              <div className="space-y-2">
                                {records.map((r) => {
                                  const flagged = !r.reviewedBy && inspectionRecordNeedsAttention(r);
                                  const followedUp = r.reviewedBy && inspectionRecordNeedsAttention(r);
                                  return (
                                    <button
                                      key={r.id}
                                      onClick={() => setViewingSafetyInspectionId(r.id)}
                                      className="w-full flex items-center justify-between gap-3 rounded-lg px-3 py-3 text-left"
                                      style={flagged ? { background: '#E07A5F22', border: '1px solid #E07A5F' } : followedUp ? { background: '#6FAE7222', border: '1px solid #6FAE72' } : { background: COLORS.surfaceRaised }}
                                    >
                                      <span className="text-sm">{r.date} · {r.machine} · {r.inspectedBy}</span>
                                      <span className="text-xs font-bold" style={{ color: flagged ? '#E07A5F' : followedUp ? COLORS.done : r.reviewedBy ? COLORS.accent : COLORS.inkDim }}>
                                        {flagged ? '⚠️ Needs attention' : followedUp ? '✅ Followed up' : r.reviewedBy ? 'Followed up' : 'Open'}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}

                      {safetyInspections.filter((r) => r.type === 'equipment' && unitKindOf(r.unit, campUnits) === unitTabs.equipment).length === 0 && unitTabs.equipment !== 'camp' && (
                        <p className="text-sm" style={{ color: COLORS.inkDim }}>No equipment inspections on file yet.</p>
                      )}
                    </div>
                  )}
                </div>
              ) : safetyInspectionType === 'fuelTank' ? (
                <div>
                  <button
                    onClick={() => { setSafetyInspectionType(null); setEditingFuelTankUnit(null); setAddingFuelTankUnit(false); }}
                    className="text-xs uppercase tracking-wide mb-3"
                    style={{ color: COLORS.inkDim }}
                  >
                    ← Back to Inspections
                  </button>

                  {(isAdmin || isSafety) && (
                    <button
                      onClick={toggleFuelTankReminders}
                      className="text-xs font-semibold px-3 py-2 rounded-lg mb-3"
                      style={fuelTankRemindersPaused
                        ? { background: COLORS.surface, color: COLORS.inkDim, border: `1px solid ${COLORS.line}` }
                        : { background: COLORS.surface, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
                    >
                      {fuelTankRemindersPaused ? '🔕 Reminders paused — tap to resume' : '🔔 Reminders on — tap to pause for the season'}
                    </button>
                  )}

                  {fuelTankDueSoonUnits.length > 0 && (
                    <div className="rounded-lg p-3 mb-4" style={{ background: '#E07A5F22', border: '1px solid #E07A5F' }}>
                      <p className="text-xs font-semibold" style={{ color: '#E07A5F' }}>
                        Due soon or overdue: {fuelTankDueSoonUnits.join(', ')}
                      </p>
                    </div>
                  )}

                  {editingFuelTankUnit ? (() => {
                    const unitRecords = safetyInspections.filter((r) => r.type === 'fuelTank' && r.unit === editingFuelTankUnit);
                    const existingForMonth = unitRecords.find((r) => r.month === fuelTankMonth);
                    const mostRecentPrior = unitRecords.slice().sort((a, b) => (b.dateOfInspection || '').localeCompare(a.dateOfInspection || ''))[0];
                    const isCampTank = String(editingFuelTankUnit).startsWith('Camp: ');
                    const campDefaults = isCampTank ? campTanks.find((t) => campTankKey(t.name) === editingFuelTankUnit) : null;
                    const myInitials = String(currentMechanic || '').split(/\s+/).filter(Boolean).map((w) => w[0].toUpperCase()).join('');
                    const FormComp = isCampTank ? CampTankForm : FuelTankUnitForm;
                    return (
                      <FormComp
                        tankDefaults={campDefaults}
                        unit={editingFuelTankUnit}
                        month={fuelTankMonth}
                        priorRecord={mostRecentPrior}
                        existingRecord={existingForMonth}
                        defaultInitials={myInitials}
                        submitting={submittingSafetyInspection}
                        onCancel={() => setEditingFuelTankUnit(null)}
                        onSubmit={async (fields) => {
                          setSubmittingSafetyInspection(true);
                          if (existingForMonth) {
                            const updated = { ...existingForMonth, ...fields };
                            const next = safetyInspections.map((r) => (r.id === existingForMonth.id ? updated : r));
                            setSafetyInspections(next);
                            cacheSet('safetyInspections', next);
                            await queueWrite('safetyInspections', { kind: 'save', entry: updated });
                          } else {
                            await submitSafetyInspection({ type: 'fuelTank', unit: editingFuelTankUnit, month: fuelTankMonth, ...fields });
                          }
                          setSubmittingSafetyInspection(false);
                          setEditingFuelTankUnit(null);
                        }}
                      />
                    );
                  })() : (
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <button
                          onClick={() => { const [y, m] = fuelTankMonth.split('-').map(Number); const d = new Date(y, m - 2, 1); setFuelTankMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`); }}
                          className="text-lg px-3" style={{ color: COLORS.accent }}
                        >‹</button>
                        <p className="font-display text-sm font-bold">
                          {(() => { const [y, m] = fuelTankMonth.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' }); })()}
                        </p>
                        <button
                          onClick={() => { const [y, m] = fuelTankMonth.split('-').map(Number); const d = new Date(y, m, 1); setFuelTankMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`); }}
                          className="text-lg px-3" style={{ color: COLORS.accent }}
                        >›</button>
                      </div>

                      <UnitKindTabs value={unitTabs.fuelTank} onChange={(k) => setUnitTab('fuelTank', k)} />
                      {unitTabs.fuelTank === 'camp' ? (
                        <CampTankSection
                          tanks={campTanks}
                          month={fuelTankMonth}
                          records={safetyInspections}
                          canEdit={isAdmin || isSafety}
                          dueKeys={fuelTankDueSoonUnits}
                          onOpen={(name) => setEditingFuelTankUnit(campTankKey(name))}
                          onChangeTanks={(list) => saveMetaEntry(META_CAMP_TANKS, list)}
                        />
                      ) : (
                      <React.Fragment>
                      <div className="space-y-2 mb-4">
                        {fuelTankLedgerUnits.filter((u) => unitKindOf(u, campUnits) === unitTabs.fuelTank).map((unit) => {
                          const record = safetyInspections.find((r) => r.type === 'fuelTank' && r.unit === unit && r.month === fuelTankMonth);
                          const isDueSoon = fuelTankDueSoonUnits.includes(unit);
                          return (
                            <div key={unit} className="flex items-stretch gap-2">
                              <button
                                onClick={() => setEditingFuelTankUnit(unit)}
                                className="flex-1 flex items-center justify-between gap-3 rounded-lg px-3 py-3 text-left"
                                style={{ background: COLORS.surfaceRaised }}
                              >
                                <span className="text-sm font-semibold">{unit}</span>
                                <span className="text-xs font-bold" style={{ color: record ? COLORS.accent : isDueSoon ? '#E07A5F' : COLORS.inkDim }}>
                                  {record ? 'Filled' : isDueSoon ? 'Due soon' : 'Not filled'}
                                </span>
                              </button>
                              {(isAdmin || isSafety) && (
                                <button onClick={() => removeFuelTankUnit(unit)} className="px-2 text-sm" style={{ color: COLORS.inkDim }} aria-label={`Remove ${unit}`}>✕</button>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Subcontractors — their pickups and equipment, same monthly ledger, grouped by company */}
                      <div className="mb-4 rounded-lg" style={{ border: `1px solid ${COLORS.line}` }}>
                        <button
                          onClick={() => setFuelTankSubsOpen((x) => !x)}
                          className="w-full flex items-center justify-between gap-3 px-3 py-3 text-left"
                        >
                          <span className="text-sm font-semibold">🚛 Subcontractors{fuelTankSubcontractors.length ? ` (${fuelTankSubcontractors.length})` : ''}</span>
                          <span className="text-xs font-bold" style={{ color: COLORS.accent }}>
                            {fuelTankSubUnitKeys.some((k) => fuelTankDueSoonUnits.includes(k)) && !fuelTankSubsOpen ? <span style={{ color: '#E07A5F' }}>Due soon · </span> : null}
                            {fuelTankSubsOpen ? '▲' : '▼'}
                          </span>
                        </button>
                        {fuelTankSubsOpen && (
                          <div className="px-3 pb-3 space-y-4">
                            {fuelTankSubcontractors.length === 0 && (
                              <p className="text-xs" style={{ color: COLORS.inkDim }}>No subcontractors added yet.</p>
                            )}
                            {fuelTankSubcontractors.map((c) => (
                              <div key={c.name}>
                                <div className="flex items-center justify-between mb-2">
                                  <p className="text-xs uppercase tracking-wider font-bold" style={{ color: COLORS.accent }}>{c.name}</p>
                                  {(isAdmin || isSafety) && (
                                    <button onClick={() => removeSubcontractor(c.name)} className="text-xs" style={{ color: COLORS.inkDim }}>Remove company</button>
                                  )}
                                </div>
                                <div className="space-y-2">
                                  {(c.units || []).map((u) => {
                                    const key = subUnitKey(c.name, u);
                                    const record = safetyInspections.find((r) => r.type === 'fuelTank' && r.unit === key && r.month === fuelTankMonth);
                                    const isDueSoon = fuelTankDueSoonUnits.includes(key);
                                    return (
                                      <div key={key} className="flex items-stretch gap-2">
                                        <button
                                          onClick={() => setEditingFuelTankUnit(key)}
                                          className="flex-1 flex items-center justify-between gap-3 rounded-lg px-3 py-3 text-left"
                                          style={{ background: COLORS.surfaceRaised }}
                                        >
                                          <span className="text-sm font-semibold">{u}</span>
                                          <span className="text-xs font-bold" style={{ color: record ? COLORS.accent : isDueSoon ? '#E07A5F' : COLORS.inkDim }}>
                                            {record ? 'Filled' : isDueSoon ? 'Due soon' : 'Not filled'}
                                          </span>
                                        </button>
                                        {(isAdmin || isSafety) && (
                                          <button onClick={() => removeSubcontractorUnit(c.name, u)} className="px-2 text-sm" style={{ color: COLORS.inkDim }} aria-label={`Remove ${u}`}>✕</button>
                                        )}
                                      </div>
                                    );
                                  })}
                                  {(c.units || []).length === 0 && <p className="text-xs" style={{ color: COLORS.inkDim }}>No pickups or equipment added yet.</p>}
                                </div>
                                {(isAdmin || isSafety) && (
                                  addingSubUnitFor === c.name ? (
                                    <div className="flex gap-2 mt-2">
                                      <input
                                        type="text"
                                        placeholder="Pickup or equipment # / plate"
                                        value={newSubUnitName}
                                        onChange={(e) => setNewSubUnitName(e.target.value)}
                                        className="flex-1 px-3 py-2 rounded-lg text-sm"
                                        style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                                      />
                                      <Btn onClick={async () => { await addSubcontractorUnit(c.name, newSubUnitName); setNewSubUnitName(''); setAddingSubUnitFor(null); }} disabled={!newSubUnitName.trim()}>Add</Btn>
                                      <Btn variant="ghost" onClick={() => { setAddingSubUnitFor(null); setNewSubUnitName(''); }}>Cancel</Btn>
                                    </div>
                                  ) : (
                                    <button
                                      onClick={() => { setAddingSubUnitFor(c.name); setNewSubUnitName(''); }}
                                      className="mt-2 text-xs font-semibold px-3 py-2 rounded-lg"
                                      style={{ background: COLORS.surface, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
                                    >
                                      + Add pickup / equipment
                                    </button>
                                  )
                                )}
                              </div>
                            ))}
                            {(isAdmin || isSafety) && (
                              addingSubcontractor ? (
                                <div className="flex gap-2">
                                  <input
                                    type="text"
                                    placeholder="Subcontractor company name"
                                    value={newSubcontractorName}
                                    onChange={(e) => setNewSubcontractorName(e.target.value)}
                                    className="flex-1 px-3 py-2 rounded-lg text-sm"
                                    style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                                  />
                                  <Btn onClick={async () => { await addSubcontractor(newSubcontractorName); setNewSubcontractorName(''); setAddingSubcontractor(false); }} disabled={!newSubcontractorName.trim()}>Add</Btn>
                                  <Btn variant="ghost" onClick={() => { setAddingSubcontractor(false); setNewSubcontractorName(''); }}>Cancel</Btn>
                                </div>
                              ) : (
                                <button
                                  onClick={() => setAddingSubcontractor(true)}
                                  className="text-xs font-semibold px-3 py-2 rounded-lg"
                                  style={{ background: COLORS.surface, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
                                >
                                  + Add Subcontractor
                                </button>
                              )
                            )}
                          </div>
                        )}
                      </div>

                      {(isAdmin || isSafety) && (
                        addingFuelTankUnit ? (
                          <div className="flex gap-2">
                            <input
                              type="text"
                              placeholder="Unit or plate # (e.g. CRF3433)"
                              value={newFuelTankUnitName}
                              onChange={(e) => setNewFuelTankUnitName(e.target.value)}
                              className="flex-1 px-3 py-2 rounded-lg text-sm"
                              style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                            />
                            <Btn
                              onClick={async () => { await addFuelTankExtraUnit(newFuelTankUnitName); setNewFuelTankUnitName(''); setAddingFuelTankUnit(false); }}
                              disabled={!newFuelTankUnitName.trim()}
                            >
                              Add
                            </Btn>
                            <Btn variant="ghost" onClick={() => { setAddingFuelTankUnit(false); setNewFuelTankUnitName(''); }}>Cancel</Btn>
                          </div>
                        ) : (
                          <button
                            onClick={() => setAddingFuelTankUnit(true)}
                            className="text-xs font-semibold px-3 py-2 rounded-lg"
                            style={{ background: COLORS.surface, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
                          >
                            + Add Unit
                          </button>
                        )
                      )}
                      </React.Fragment>
                      )}
                    </div>
                  )}
                </div>
              ) : null}
            </AdminSection>
          ) : null;

          sections.workerOrientation = (isAdmin || isSafety || isForeman) ? (
            <AdminSection
              icon="🪪"
              title={`Worker Orientation${workerOrientationType ? ' — ' + (workerOrientationType === 'employeeOrientation' ? 'Employee Orientation' : 'Operator Training') : ''}`}
              expanded={workerOrientationExpanded}
              onToggle={() => setWorkerOrientationExpanded((x) => !x)}
            >
              {!workerOrientationType ? (
                <div className="space-y-2">
                  {[
                    { key: 'employeeOrientation', label: 'Employee Orientation' },
                    { key: 'operatorTraining', label: 'Operator Training' },
                  ].map((type) => {
                    const count = workerOrientations.filter((r) => r.type === type.key).length;
                    return (
                      <button
                        key={type.key}
                        onClick={() => setWorkerOrientationType(type.key)}
                        className="w-full flex items-center justify-between gap-3 rounded-lg px-3 py-3 text-left"
                        style={{ background: COLORS.surfaceRaised }}
                      >
                        <span className="text-sm font-semibold">{type.label}</span>
                        <span className="text-xs font-bold" style={{ color: COLORS.inkDim }}>{count} on file</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div>
                  <button
                    onClick={() => { setWorkerOrientationType(null); setNewWorkerOrientationOpen(false); setViewingWorkerOrientationId(null); }}
                    className="text-xs uppercase tracking-wide mb-3"
                    style={{ color: COLORS.inkDim }}
                  >
                    ← Back to Worker Orientation
                  </button>

                  {viewingWorkerOrientationId ? (
                    workerOrientationType === 'employeeOrientation' ? (
                      <EmployeeOrientationDetail
                        record={workerOrientations.find((r) => r.id === viewingWorkerOrientationId)}
                        isAdmin={isAdmin || isSafety}
                        onBack={() => setViewingWorkerOrientationId(null)}
                        onDelete={async () => { await deleteWorkerOrientation(viewingWorkerOrientationId); setViewingWorkerOrientationId(null); }}
                      />
                    ) : (
                      <OperatorTrainingDetail
                        record={workerOrientations.find((r) => r.id === viewingWorkerOrientationId)}
                        isAdmin={isAdmin || isSafety}
                        onBack={() => setViewingWorkerOrientationId(null)}
                        onDelete={async () => { await deleteWorkerOrientation(viewingWorkerOrientationId); setViewingWorkerOrientationId(null); }}
                      />
                    )
                  ) : newWorkerOrientationOpen ? (
                    workerOrientationType === 'employeeOrientation' ? (
                      <NewEmployeeOrientationForm
                        defaultCoordinator={currentMechanic}
                        submitting={submittingWorkerOrientation}
                        onCancel={() => setNewWorkerOrientationOpen(false)}
                        onSubmit={async (record) => {
                          setSubmittingWorkerOrientation(true);
                          await submitWorkerOrientation({ type: 'employeeOrientation', ...record });
                          setSubmittingWorkerOrientation(false);
                          setNewWorkerOrientationOpen(false);
                        }}
                      />
                    ) : (
                      <NewOperatorTrainingForm
                        defaultInstructor={currentMechanic}
                        submitting={submittingWorkerOrientation}
                        onCancel={() => setNewWorkerOrientationOpen(false)}
                        onSubmit={async (record) => {
                          setSubmittingWorkerOrientation(true);
                          await submitWorkerOrientation({ type: 'operatorTraining', ...record });
                          setSubmittingWorkerOrientation(false);
                          setNewWorkerOrientationOpen(false);
                        }}
                      />
                    )
                  ) : (
                    <div>
                      {(isAdmin || isSafety) && (
                      <button
                        onClick={() => setNewWorkerOrientationOpen(true)}
                        className="text-xs font-semibold px-3 py-2 rounded-lg mb-4"
                        style={{ background: COLORS.surface, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
                      >
                        + New Record
                      </button>
                      )}

                      {[...new Set(workerOrientations.filter((r) => r.type === workerOrientationType).map((r) => r.employeeName))]
                        .sort((a, b) => a.localeCompare(b))
                        .map((name) => {
                          const records = workerOrientations
                            .filter((r) => r.type === workerOrientationType && r.employeeName === name)
                            .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
                          return (
                            <div key={name} className="mb-4">
                              <p className="font-display text-sm font-bold uppercase tracking-wide mb-2" style={{ color: COLORS.accent }}>
                                {name} ({records.length})
                              </p>
                              <div className="space-y-2">
                                {records.map((r) => (
                                  <button
                                    key={r.id}
                                    onClick={() => setViewingWorkerOrientationId(r.id)}
                                    className="w-full flex items-center justify-between gap-3 rounded-lg px-3 py-3 text-left"
                                    style={{ background: COLORS.surfaceRaised }}
                                  >
                                    <span className="text-sm">
                                      {fmtDate(r.date)}{workerOrientationType === 'operatorTraining' && r.equipmentDescription ? ` · ${r.equipmentDescription}` : ''}
                                    </span>
                                    <span className="text-xs" style={{ color: COLORS.accent }}>View →</span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          );
                        })}

                      {workerOrientations.filter((r) => r.type === workerOrientationType).length === 0 && (
                        <p className="text-sm" style={{ color: COLORS.inkDim }}>
                          No {workerOrientationType === 'employeeOrientation' ? 'employee orientation' : 'operator training'} records on file yet.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </AdminSection>
          ) : null;

          sections.incidentReporting = (
          <AdminSection
            icon="🚨"
            title="Incident Reporting"
            expanded={incidentReportingExpanded}
            onToggle={() => setIncidentReportingExpanded((x) => !x)}
          >
            {!(isAdmin || isSafety || isForeman) ? (
              // Regular employees: just a quick "what happened" form and a
              // read-only list of their own past reports — no investigation
              // fields, no other employees' reports, nothing to manage.
              // Foremen get the full investigation tools below (same as
              // Admin/Safety) — they're the ones who sometimes have to run
              // an incident report, even though the rest of the Safety page
              // is read-only for them.
              reportingQuickIncident ? (
                <NewNearMissForm
                  title="Report an Incident"
                  subtitle="A quick report of what happened — the safety coordinator will follow up from here."
                  submitLabel="Submit Report"
                  defaultReporter={currentMechanic}
                  submitting={submittingQuickIncident}
                  onCancel={() => setReportingQuickIncident(false)}
                  onSubmit={async (record) => {
                    setSubmittingQuickIncident(true);
                    await submitIncidentReport({ formType: 'quick', ...record });
                    setSubmittingQuickIncident(false);
                    setReportingQuickIncident(false);
                  }}
                />
              ) : (
                <div>
                  <button
                    onClick={() => setReportingQuickIncident(true)}
                    className="text-xs font-semibold px-3 py-2 rounded-lg mb-4"
                    style={{ background: COLORS.surface, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
                  >
                    🚨 Report an Incident
                  </button>
                  <div className="space-y-2">
                    {incidentReports
                      .filter((r) => r.createdBy === currentMechanic)
                      .sort((a, b) => (b.dateOfOccurrence || '').localeCompare(a.dateOfOccurrence || ''))
                      .map((r) => (
                        <div key={r.id} className="w-full flex items-center justify-between gap-3 rounded-lg px-3 py-3" style={{ background: COLORS.surfaceRaised }}>
                          <span className="text-sm">{r.dateOfOccurrence} · {r.exactLocation}</span>
                          <span className="text-xs font-bold" style={{ color: r.status === 'closed' ? COLORS.accent : COLORS.inkDim }}>
                            {r.status === 'closed' ? 'Followed up' : 'Submitted'}
                          </span>
                        </div>
                      ))}
                  </div>
                  {incidentReports.filter((r) => r.createdBy === currentMechanic).length === 0 && (
                    <p className="text-sm" style={{ color: COLORS.inkDim }}>You haven't reported anything.</p>
                  )}
                </div>
              )
            ) : viewingIncidentReportId ? (
              <IncidentReportDetail
                record={incidentReports.find((r) => r.id === viewingIncidentReportId)}
                isAdmin={isAdmin || isSafety || isForeman}
                actionBusy={incidentReportActionBusy}
                onBack={() => setViewingIncidentReportId(null)}
                onAddSignature={addIncidentReportSignature}
                onSetStatus={setIncidentReportStatus}
                onFollowUp={followUpIncidentReport}
                onAction={handleIncidentReportAction}
                onCreateSignLink={createIncidentSignRequest}
                onDelete={async () => { await deleteIncidentReport(viewingIncidentReportId); setViewingIncidentReportId(null); }}
              />
            ) : newIncidentReportOpen ? (
              <NewIncidentReportForm
                defaultReporter={currentMechanic}
                submitting={submittingIncidentReport}
                onCancel={() => setNewIncidentReportOpen(false)}
                onSubmit={async (record) => {
                  setSubmittingIncidentReport(true);
                  const saved = await submitIncidentReport(record);
                  setSubmittingIncidentReport(false);
                  setNewIncidentReportOpen(false);
                  setViewingIncidentReportId(saved.id);
                }}
              />
            ) : (
              <div>
                <div className="flex gap-2 mb-2 flex-wrap">
                  <button
                    onClick={() => setNewIncidentReportOpen(true)}
                    className="text-xs font-semibold px-3 py-2 rounded-lg"
                    style={{ background: COLORS.surface, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
                  >
                    + Full Investigation Report
                  </button>
                  <button
                    onClick={() => setShowRequestNearMiss(true)}
                    className="text-xs font-semibold px-3 py-2 rounded-lg"
                    style={{ background: COLORS.surface, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
                  >
                    📨 Request Near Miss Report
                  </button>
                </div>

                {showRequestNearMiss && (
                  <div className="rounded-lg p-3 mb-4" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>
                    <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>They'll see a prompt to fill out a quick Near Miss report next time they open Safety — no need for them to have Incident Reporting access.</p>
                    <select
                      value={requestNearMissTarget}
                      onChange={(e) => setRequestNearMissTarget(e.target.value)}
                      className="w-full mb-2 px-3 py-2 rounded-lg text-sm"
                      style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                    >
                      <option value="">Select a person…</option>
                      {mechanics.map((m) => <option key={m} value={m}>{m}</option>)}
                    </select>
                    <div className="flex gap-2">
                      <Btn
                        disabled={!requestNearMissTarget || sendingNearMissRequest}
                        onClick={async () => {
                          setSendingNearMissRequest(true);
                          await sendNearMissRequest(requestNearMissTarget);
                          setSendingNearMissRequest(false);
                          setShowRequestNearMiss(false);
                          setRequestNearMissTarget('');
                        }}
                      >
                        {sendingNearMissRequest ? 'Sending…' : 'Send Request'}
                      </Btn>
                      <Btn variant="ghost" disabled={sendingNearMissRequest} onClick={() => { setShowRequestNearMiss(false); setRequestNearMissTarget(''); }}>Cancel</Btn>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  {incidentReports
                    .sort((a, b) => (b.dateOfOccurrence || '').localeCompare(a.dateOfOccurrence || ''))
                    .map((r) => {
                      const sig = incidentSignersStatus(r);
                      // Employee-submitted (quick or near-miss) and still open —
                      // hasn't been triaged into a full investigation or closed
                      // out yet, so it needs the safety coordinator's eyes on it.
                      const needsAttention = (r.formType === 'quick' || r.formType === 'nearMiss') && r.status !== 'closed';
                      return (
                        <button
                          key={r.id}
                          onClick={() => setViewingIncidentReportId(r.id)}
                          className="w-full flex items-center justify-between gap-3 rounded-lg px-3 py-3 text-left"
                          style={needsAttention ? { background: '#E07A5F22', border: '1px solid #E07A5F' } : { background: COLORS.surfaceRaised }}
                        >
                          <span className="text-sm">
                            {needsAttention && <span style={{ marginRight: 6 }}>⚠️</span>}
                            {r.dateOfOccurrence} · {r.exactLocation} · {(r.incidentTypes || []).join(', ')}
                          </span>
                          <span className="flex items-center gap-2 flex-shrink-0 ml-2">
                            <span className="text-xs font-bold" style={{ color: sig.complete ? COLORS.accent : COLORS.inkDim }}>
                              {sig.complete ? '✅' : `${sig.signedCount}/${sig.total} signed`}
                            </span>
                            <span className="text-xs font-bold" style={{ color: needsAttention ? '#E07A5F' : r.status === 'closed' ? COLORS.accent : COLORS.inkDim }}>
                              {needsAttention ? '⚠️ Needs attention' : r.status === 'closed' ? 'Closed' : 'Open'}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                </div>

                {incidentReports.length === 0 && (
                  <p className="text-sm" style={{ color: COLORS.inkDim }}>No reports on file yet.</p>
                )}
              </div>
            )}
          </AdminSection>
          );

          const orderKeys = Object.keys(sections).filter((k) => sections[k] !== null && sections[k] !== undefined);
          const orderedKeys = effectiveCategoryOrder(safetyAccordionOrder, orderKeys);
          const anyExpanded = documentsFolderExpanded || jobHazardsExpanded || trainingExpanded || trainingMatrixExpanded
            || inspectionsExpanded || workerOrientationExpanded || incidentReportingExpanded
            || !!expandedSafetyCategory || !!selectedJobHazard || !!selectedCourse;
          return (
            <div className="mb-2">
              {!anyExpanded && (
                <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Press and hold a section's ⠿ handle, then drag to reorder.</p>
              )}
              <LongPressReorderList
                entries={orderedKeys.map((k) => ({ key: k }))}
                disabled={anyExpanded}
                onReorder={(newOrder) => saveSafetyAccordionOrder(newOrder)}
                renderItem={(entry) => sections[entry.key]}
              />
            </div>
          );
        })()}
        </div>
      </div>
    );
  }

  // Read-only "what does each employee see" page. Only for DIAGNOSTICS_OWNER; nothing here writes anything.
  if (screen === 'diagnostics') {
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

  if (screen === 'oilChanges') {
    const interval = productionSettings.oilChangeIntervalHours || DEFAULT_OIL_CHANGE_INTERVAL_HOURS;
    const SOON = Math.max(10, Math.round(interval * 0.1)); // "due soon" = within 10% of the interval (min 10 hrs)
    const num = (v) => { const n = parseFloat(v); return isNaN(n) ? null : n; };
    const fmtH = (n) => (n == null ? '—' : (Math.round(n * 10) / 10).toLocaleString('en-CA', { minimumFractionDigits: 0, maximumFractionDigits: 1 }));
    const rows = (units || []).filter(Boolean).map((u) => {
      const slug = slugForUnit(u);
      const diag = samsaraDiagnostics[slug];
      // A genset has no Samsara unit, so it can't have hours — only the date of its last oil change.
      if (unitTypes[slug] === 'genset' || (unitTypes[slug] === 'lightTower' && !(diag && diag.hours != null))) {
        const d = oilChangeDates[slug] || '';
        const days = d ? Math.max(0, wholeDaysBetween(d, localDateStr())) : null;
        const timed = timedOilInfo(u);
        const status = timed ? (timed.overdue ? 'overdue' : timed.soon ? 'soon' : 'ok') : 'manual';
        return { unit: u, slug, manual: true, date: d, days, timed, cur: null, base: null, since: null, left: null, status, hasOpenOrder: orders.some((o) => o.unit === u && o.oilChangeDue && o.status !== 'Done'), updatedAt: null };
      }
      const cur = num(diag && diag.hours);
      const base = num(oilChangeBaselines[slug]);
      const since = cur != null && base != null ? cur - base : null;
      const left = since != null ? interval - since : null;
      let status = 'nodata';
      if (cur != null && base != null) status = left <= 0 ? 'overdue' : left <= SOON ? 'soon' : 'ok';
      else if (cur != null && base == null) status = 'nobase';
      const hasOpenOrder = orders.some((o) => o.unit === u && o.oilChangeDue && o.status !== 'Done');
      return { unit: u, slug, cur, base, since, left, status, hasOpenOrder, updatedAt: diag && diag.updatedAt };
    });
    const order = { overdue: 0, soon: 1, ok: 2, manual: 3, nobase: 3, nodata: 4 };
    rows.sort((a, b) => order[a.status] - order[b.status] || (a.left ?? 0) - (b.left ?? 0) || String(a.unit).localeCompare(String(b.unit), undefined, { numeric: true }));
    const statusStyle = {
      overdue: { color: '#E07A5F', label: 'OVERDUE' },
      soon: { color: '#E0B04F', label: 'DUE SOON' },
      ok: { color: COLORS.done, label: 'OK' },
      nobase: { color: COLORS.inkDim, label: 'SET LAST CHANGE' },
      manual: { color: COLORS.inkDim, label: 'DATE ONLY' },
      nodata: { color: COLORS.inkDim, label: 'NO HOURS' },
    };
    const counts = rows.reduce((acc, r) => { acc[r.status] = (acc[r.status] || 0) + 1; return acc; }, {});
    const visibleRows = rows.filter((r) => r.status !== 'nodata' || showOilNoData);
    return (
      <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
        {FONT_STYLE}
        <OfflineBanner isOnline={isOnline} pendingCount={pendingWriteCount} />
        <div className="max-w-3xl mx-auto">
          <button onClick={() => setScreen(landingScreenFor(currentMechanic))} className="font-display text-xs uppercase tracking-wider mb-6 focus:outline-none hover:opacity-70 transition-opacity" style={{ color: COLORS.inkDim }}>
            ← Back
          </button>
          <h1 className="font-display text-3xl font-bold mb-1">🛢️ Oil Changes</h1>
          <p className="text-xs mb-4" style={{ color: COLORS.inkDim }}>Change interval: {interval} hrs. Current hours come from Samsara; "last change" is the hours recorded at the unit's last oil change.</p>

          <div className="grid grid-cols-3 gap-2 mb-5" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)' }}>
            {[['overdue', 'Overdue'], ['soon', 'Due soon'], ['ok', 'OK']].map(([k, label]) => (
              <div key={k} className="rounded-lg p-3 text-center" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
                <p className="font-display text-2xl font-bold" style={{ color: statusStyle[k].color }}>{counts[k] || 0}</p>
                <p className="text-xs" style={{ color: COLORS.inkDim }}>{label}</p>
              </div>
            ))}
          </div>

          <div className="grid items-end gap-2 px-3 pb-1 text-xs uppercase tracking-wide" style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr 1fr 1fr', color: COLORS.inkDim }}>
            <span>Unit</span><span className="text-right">Last change</span><span className="text-right">Current</span><span className="text-right">Due in</span>
          </div>
          <div className="space-y-2">
            {visibleRows.map((r) => {
              const st = statusStyle[r.status];
              const open = oilExpandedUnit === r.unit;
              return (
                <div key={r.unit} className="rounded-lg" style={{ background: COLORS.surface, border: `1px solid ${r.status === 'overdue' ? st.color : COLORS.line}`, borderLeft: `5px solid ${st.color}` }}>
                  <button onClick={() => setOilExpandedUnit(open ? null : r.unit)} className="w-full grid items-center gap-2 px-3 py-3 text-left" style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr 1fr 1fr' }}>
                    <span>
                      <span className="font-display font-bold block">{r.unit}</span>
                      <span className="text-xs font-semibold" style={{ color: st.color }}>{st.label}</span>
                    </span>
                    <span className="text-right font-mono text-sm">{r.manual ? (r.date || '—') : fmtH(r.base)}</span>
                    <span className="text-right font-mono text-sm">{r.manual ? '—' : fmtH(r.cur)}</span>
                    <span className="text-right font-mono text-sm font-bold" style={{ color: st.color }}>
                      {r.manual ? (r.timed ? (r.timed.daysLeft <= 0 ? `${-r.timed.daysLeft} d over` : `${r.timed.daysLeft} d`) : (r.days == null ? 'set date' : `${r.days} d ago`)) : r.left == null ? '—' : r.left <= 0 ? `${fmtH(-r.left)} over` : `${fmtH(r.left)} h`}
                    </span>
                  </button>
                  {!open && r.status === 'soon' && (
                    <div className="px-3 pb-3">
                      {r.hasOpenOrder
                        ? <p className="text-xs font-semibold" style={{ color: COLORS.inkDim }}>✓ Work order already open — see the board</p>
                        : <Btn onClick={() => { if (window.confirm(`Create an oil change work order for ${r.unit}?`)) createOilChangeOrder(r.unit, r.cur, r.base); }}>🛢️ Create oil change work order</Btn>}
                    </div>
                  )}
                  {open && (
                    <div className="px-3 pb-3">
                      {r.hasOpenOrder
                        ? <p className="text-xs font-semibold mb-2" style={{ color: COLORS.inkDim }}>✓ Oil change work order already open — see the board</p>
                        : <Btn className="mb-3" onClick={() => { if (window.confirm(`Create an oil change work order for ${r.unit}?`)) createOilChangeOrder(r.unit, r.cur, r.base); }}>🛢️ Create oil change work order</Btn>}
                      {r.manual && (
                        <div className="mb-1">
                          <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>
                            No Samsara hours, so this is tracked by date.{r.days != null ? ` Last oil change was ${r.days} day${r.days === 1 ? '' : 's'} ago${oilManualHours[r.slug] != null ? ` (at ${oilManualHours[r.slug]} hrs)` : ''}.` : ''}
                            {r.timed ? ` Reminder is on: due ${r.timed.days} days after each change.` : ' Time-based reminder is off.'}
                          </p>
                          <ManualOilEditor
                            key={`${r.slug}-${r.date}-${oilReminders[r.slug] ? oilReminders[r.slug].days : 'off'}`}
                            currentDate={r.date}
                            currentHours={oilManualHours[r.slug]}
                            reminder={oilReminders[r.slug]}
                            onSave={(v) => setManualOilChange(r.unit, v)}
                          />
                        </div>
                      )}
                      {!r.manual && (<>
                      <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>
                        {r.since != null ? `${fmtH(r.since)} hrs since last change` : 'Not enough data to work out hours since the last change.'}
                        {r.updatedAt ? ` · Samsara reading ${new Date(r.updatedAt).toLocaleString('en-CA', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: APP_TZ })}` : ''}
                      </p>
                      <OilBaselineEditor currentBaseline={r.base} currentHours={r.cur} onSave={(hours) => setOilChangeBaseline(r.unit, hours)} />
                      {r.cur != null && (
                        <Btn variant="ghost" className="mt-2" onClick={() => { if (window.confirm(`Record that ${r.unit} just had its oil changed at ${fmtH(r.cur)} hrs?`)) setOilChangeBaseline(r.unit, r.cur); }}>
                          Oil changed just now — use {fmtH(r.cur)} hrs
                        </Btn>
                      )}
                      </>)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {(counts.nodata || 0) > 0 && (
            <button onClick={() => setShowOilNoData((v) => !v)} className="text-xs underline mt-4" style={{ color: COLORS.inkDim }}>
              {showOilNoData ? 'Hide' : 'Show'} {counts.nodata} unit{counts.nodata === 1 ? '' : 's'} with no Samsara hours
            </button>
          )}
        </div>
      </div>
    );
  }

  if (screen === 'checklists') {
    return (
      <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
        {FONT_STYLE}
        <FireworksOverlay show={showFireworks} />
        <OfflineBanner isOnline={isOnline} pendingCount={pendingWriteCount} />
        <LowVoltageBanner lowUnits={lowVoltageUnits} />
        <OilOverdueBanner overdueUnits={oilBannerUnits} />
        <PinModalOverlay
          pinModal={pinModal}
          pinInput={pinInput}
          setPinInput={setPinInput}
          pinError={pinError}
          onSubmit={submitPin}
          onCancel={cancelPinModal}
          onForgot={forgotPin}
          t={t}
        />
        <EmailPromptOverlay
          show={showEmailPrompt}
          onSave={async (email) => {
            await saveMechanicEmail(currentMechanic, email);
            setShowEmailPrompt(false);
          }}
          onSkip={() => setShowEmailPrompt(false)}
        />
        <PushPromptOverlay
          show={showPushPrompt}
          mechanic={currentMechanic}
          onEnable={async () => {
            await registerPushNotifications(currentMechanic);
            setShowPushPrompt(false);
          }}
          onSkip={() => setShowPushPrompt(false)}
        />
        <BiometricOfferOverlay
          mechanic={offerBiometric}
          onEnable={async () => {
            const name = offerBiometric;
            setOfferBiometric(null);
            try {
              await registerBiometric(name);
            } catch (e) {
              // ignore — user can enable it later from the board
            }
          }}
          onSkip={() => setOfferBiometric(null)}
        />
        <div className="max-w-3xl mx-auto">
          <button onClick={() => setScreen(landingScreenFor(currentMechanic))} className="font-display text-xs uppercase tracking-wider mb-6 focus:outline-none hover:opacity-70 transition-opacity" style={{ color: COLORS.inkDim }}>
            {t('backToBoard')}
          </button>
          <div className="flex items-center justify-between mb-8">
            <h1 className="font-display text-3xl font-bold">{t('checklists')}</h1>
            <Btn onClick={() => setShowNewTemplate((s) => !s)}>{t('newChecklist')}</Btn>
          </div>

          {showNewTemplate && (
            <NewTemplateForm onCancel={() => setShowNewTemplate(false)} onSubmit={addTemplate} t={t} />
          )}

          {templates.length === 0 ? (
            <div className="rounded-lg p-10 text-center" style={{ background: COLORS.surface, border: `2px dashed ${COLORS.line}` }}>
              <p className="text-base mb-2" style={{ color: COLORS.inkDim }}>{t('noCustomChecklistsYet')}</p>
              <p className="text-sm" style={{ color: COLORS.line }}>{t('tapNewChecklistHelper')}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {templates.map((tpl) => {
                const isDefault = ['buncher-b4', 'excavator-ex1', 'crawler', 'processor', 'skidder'].includes(tpl.id);
                if (editingTemplateId === tpl.id) {
                  return (
                    <NewTemplateForm
                      key={tpl.id}
                      isEdit
                      initialName={tpl.name}
                      initialItemsText={tpl.items.join('\n')}
                      onCancel={() => setEditingTemplateId(null)}
                      onSubmit={(name, itemsText) => updateTemplate(tpl.id, name, itemsText)}
                      t={t}
                    />
                  );
                }
                return (
                  <div key={tpl.id} className="rounded-lg p-5" style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}` }}>
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex-1">
                        <p className="font-display font-bold text-lg">{getLocalizedName(tpl.name, tpl.nameOrigLang, tpl.nameTranslations, lang)}</p>
                        <p className="text-sm" style={{ color: COLORS.line }}>{tpl.items.length} {t('steps')}</p>
                      </div>
                      <div className="flex gap-3">
                        <button
                          onClick={() => setEditingTemplateId(tpl.id)}
                          className="text-xs font-display uppercase tracking-wider hover:opacity-70"
                          style={{ color: COLORS.accent }}
                        >
                          {t('edit')}
                        </button>
                        <button
                          onClick={() => setPdtEditingTemplateId(pdtEditingTemplateId === tpl.id ? null : tpl.id)}
                          className="text-xs font-display uppercase tracking-wider hover:opacity-70"
                          style={{ color: COLORS.inkDim }}
                        >
                          🌐
                        </button>
                        {!isDefault && (
                          <button 
                            onClick={() => setConfirmDeleteTemplate(confirmDeleteTemplate === tpl.id ? null : tpl.id)} 
                            className="text-xs font-display uppercase tracking-wider hover:opacity-70"
                            style={{ color: '#D6604A' }}
                          >
                            {confirmDeleteTemplate === tpl.id ? t('closeX') : t('delete')}
                          </button>
                        )}
                      </div>
                    </div>
                    {pdtEditingTemplateId === tpl.id && (
                      <PdtChecklistForm
                        name={tpl.name}
                        items={tpl.items}
                        nameTranslations={tpl.nameTranslations}
                        itemTranslations={tpl.itemTranslations}
                        onSave={async (namePdt, itemPdts) => {
                          await updateTemplatePdt(tpl.id, namePdt, itemPdts);
                          setPdtEditingTemplateId(null);
                        }}
                        onCancel={() => setPdtEditingTemplateId(null)}
                      />
                    )}
                    <p className="text-sm mb-3" style={{ color: COLORS.inkDim }}>
                      {tpl.items.slice(0, 3).map((it, idx) => getLocalizedChecklistText(it, tpl.nameOrigLang, tpl.itemTranslations, lang, idx)).join(' • ')}
                      {tpl.items.length > 3 ? ' • …' : ''}
                    </p>
                    {confirmDeleteTemplate === tpl.id && !isDefault && (
                      <div className="mt-3 pt-3 border-t" style={{ borderColor: COLORS.line }}>
                        <p className="text-sm mb-3" style={{ color: COLORS.inkDim }}>{t('areYouSureUndo')}</p>
                        <Btn variant="danger" onClick={() => deleteTemplate(tpl.id)}>{t('yesDeleteChecklist')}</Btn>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ---------- UNIT VIEW ----------
  if (screen === 'unit') {
    const unitOrders = orders.filter((o) => o.unit === activeUnit).sort((a, b) => (a.status === 'Done') - (b.status === 'Done'));
    return (
      <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
        {FONT_STYLE}
        <FireworksOverlay show={showFireworks} />
        <OfflineBanner isOnline={isOnline} pendingCount={pendingWriteCount} />
        <LowVoltageBanner lowUnits={lowVoltageUnits} />
        <OilOverdueBanner overdueUnits={oilBannerUnits} />
        <PinModalOverlay
          pinModal={pinModal}
          pinInput={pinInput}
          setPinInput={setPinInput}
          pinError={pinError}
          onSubmit={submitPin}
          onCancel={cancelPinModal}
          onForgot={forgotPin}
          t={t}
        />
        <EmailPromptOverlay
          show={showEmailPrompt}
          onSave={async (email) => {
            await saveMechanicEmail(currentMechanic, email);
            setShowEmailPrompt(false);
          }}
          onSkip={() => setShowEmailPrompt(false)}
        />
        <PushPromptOverlay
          show={showPushPrompt}
          mechanic={currentMechanic}
          onEnable={async () => {
            await registerPushNotifications(currentMechanic);
            setShowPushPrompt(false);
          }}
          onSkip={() => setShowPushPrompt(false)}
        />
        <BiometricOfferOverlay
          mechanic={offerBiometric}
          onEnable={async () => {
            const name = offerBiometric;
            setOfferBiometric(null);
            try {
              await registerBiometric(name);
            } catch (e) {
              // ignore — user can enable it later from the board
            }
          }}
          onSkip={() => setOfferBiometric(null)}
        />
        <div className="max-w-3xl mx-auto">
          <button onClick={() => setScreen(landingScreenFor(currentMechanic))} className="font-display text-xs uppercase tracking-wider mb-6 focus:outline-none hover:opacity-70 transition-opacity" style={{ color: COLORS.inkDim }}>
            {t('backToBoard')}
          </button>
          <div className="flex items-center justify-between mb-8">
            <h1 className="font-mono text-3xl font-bold">{activeUnit}</h1>
            <Btn onClick={() => setShowAddOrder((s) => !s)}>{t('newWorkOrder')}</Btn>
          </div>

          {showAddOrder && (
            <NewOrderForm
              mechanics={mechanics}
              units={units}
              lockUnit={activeUnit}
              onCancel={() => setShowAddOrder(false)}
              onSubmit={createOrder}
              samsaraHoursFor={samsaraHoursFor}
              t={t}
            />
          )}

          {!showDone && <div className="my-3"><Btn variant="ghost" onClick={() => setShowDone(true)}>Show finished jobs</Btn></div>}

          {unitOrders.length === 0 ? (
            <div className="rounded-lg p-10 text-center mt-6" style={{ background: COLORS.surface, border: `2px dashed ${COLORS.line}` }}>
              <p className="text-base mb-2" style={{ color: COLORS.inkDim }}>{t('allCaughtUp')}</p>
              <p className="text-sm" style={{ color: COLORS.line }}>{t('noOrdersYetTapCreate')}</p>
            </div>
          ) : (
            <div className="mt-6 space-y-3">
              {unitOrders.map((o) => {
                const isDone = o.status === 'Done';
                return (
                  <button
                    key={o.id}
                    onClick={() => { setActiveOrderId(o.id); setScreen('order'); setConfirmDelete(false); }}
                    style={{ background: isDone ? COLORS.line : COLORS.manila, color: isDone ? COLORS.inkDim : COLORS.ink2 }}
                    className="relative rounded-lg p-5 pl-8 text-left w-full focus:outline-none focus:ring-2 transition-all hover:scale-102 active:scale-98"
                  >
                    <PunchHole bg={isDone ? COLORS.line : COLORS.manila} />
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="font-body font-semibold text-base leading-snug mb-2">{getLocalizedText(o.description, lang) || t('noDescription')}</p>
                        <div className="flex flex-wrap items-center gap-4 font-mono text-xs" style={{ color: isDone ? COLORS.line : '#5B5342', opacity: isDone ? 0.6 : 1 }}>
                          {getAssignedMechanics(o).length > 0 && <span>👤 {getAssignedMechanics(o).join(', ')}</span>}
                          {o.hours && o.hours !== '' && <span>⏱️ {o.hours}h</span>}
                          {o.dueDate && <span>📅 {fmtDate(o.dueDate)}</span>}
                        </div>
                        {o.checklist && (
                          <div className="mt-2 text-xs font-semibold" style={{ color: isDone ? COLORS.line : COLORS.accent }}>
                            ✓ {o.checklist.items.filter((i) => i.checked).length}/{o.checklist.items.length} checklist items done
                          </div>
                        )}
                      </div>
                      <StatusStamp status={o.status} small t={t} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ---------- ORDER DETAIL ----------
  if (screen === 'order') {
    const order = orders.find((o) => o.id === activeOrderId);
    if (!order) {
      setScreen('unit');
      return null;
    }
    return (
      <div style={{ background: COLORS.bg, color: COLORS.ink, minHeight: '100vh' }} className="font-body p-5 sm:p-8">
        {FONT_STYLE}
        <FireworksOverlay show={showFireworks} />
        <OfflineBanner isOnline={isOnline} pendingCount={pendingWriteCount} />
        <LowVoltageBanner lowUnits={lowVoltageUnits} />
        <OilOverdueBanner overdueUnits={oilBannerUnits} />
        <PinModalOverlay
          pinModal={pinModal}
          pinInput={pinInput}
          setPinInput={setPinInput}
          pinError={pinError}
          onSubmit={submitPin}
          onCancel={cancelPinModal}
          onForgot={forgotPin}
          t={t}
        />
        <EmailPromptOverlay
          show={showEmailPrompt}
          onSave={async (email) => {
            await saveMechanicEmail(currentMechanic, email);
            setShowEmailPrompt(false);
          }}
          onSkip={() => setShowEmailPrompt(false)}
        />
        <PushPromptOverlay
          show={showPushPrompt}
          mechanic={currentMechanic}
          onEnable={async () => {
            await registerPushNotifications(currentMechanic);
            setShowPushPrompt(false);
          }}
          onSkip={() => setShowPushPrompt(false)}
        />
        <BiometricOfferOverlay
          mechanic={offerBiometric}
          onEnable={async () => {
            const name = offerBiometric;
            setOfferBiometric(null);
            try {
              await registerBiometric(name);
            } catch (e) {
              // ignore — user can enable it later from the board
            }
          }}
          onSkip={() => setOfferBiometric(null)}
        />
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center justify-between mb-6 no-print">
            <button onClick={() => setScreen('unit')} className="font-display text-xs uppercase tracking-wider focus:outline-none hover:opacity-70 transition-opacity" style={{ color: COLORS.inkDim }}>
              {t('backTo')} {activeUnit}
            </button>
            {isAdmin && (
              <button
                onClick={() => window.print()}
                className="font-display text-xs uppercase tracking-wider font-semibold px-3 py-2 rounded-lg transition-all hover:scale-105"
                style={{ color: COLORS.accent, background: COLORS.surface, border: `1px solid ${COLORS.line}` }}
              >
                {t('print')}
              </button>
            )}
          </div>

          {isAdmin && (
            <PrintPortal>
              <PrintableWorkOrder order={order} activeUnit={activeUnit} t={t} lang={lang} getAssignedMechanics={getAssignedMechanics} getChecklists={getChecklists} />
            </PrintPortal>
          )}

          <div style={{ background: COLORS.manila, color: COLORS.ink2 }} className="relative rounded-lg p-7 pl-10 shadow-lg">
            <PunchHole />
            <div className="flex items-start justify-between mb-4 gap-3">
              <p className="font-mono text-xs" style={{ color: '#5B5342' }}>
                {activeUnit} · opened {fmtDate(order.dateCreated)} by {order.createdBy}
              </p>
              <StatusStamp status={order.status} t={t} />
            </div>

            <label className="block mb-4">
              <div className="flex items-center justify-between mb-1">
                <span className="font-display text-xs uppercase tracking-wider" style={{ color: '#6B6250' }}>{t('issueDescription')}</span>
                <button
                  type="button"
                  onClick={() => setPdtEditingDescription((s) => !s)}
                  className="text-xs"
                  style={{ color: COLORS.inkDim }}
                >
                  🌐
                </button>
              </div>
              <textarea
                value={getLocalizedText(order.description, lang)}
                onChange={(e) => {
                  const val = e.target.value;
                  const current = typeof order.description === 'string'
                    ? { text: order.description, origLang: 'en', translations: {} }
                    : order.description || { text: '', origLang: lang, translations: {} };
                  const nextDescription = current.origLang === lang
                    ? { ...current, text: val }
                    : { ...current, translations: { ...current.translations, [lang]: val } };
                  updateOrder(order.id, { description: nextDescription });
                }}
                rows={3}
                className="w-full rounded-sm px-3 py-2 text-sm font-body focus:outline-none focus:ring-2"
                style={{ background: '#EFE3C4', color: COLORS.ink2, border: `1px solid ${COLORS.manilaDark}` }}
              />
              {typeof order.description === 'object' && order.description.origLang !== lang && !order.description.translations[lang] && (
                <p className="text-xs mt-1" style={{ color: COLORS.accent }}>{t('noTranslationYet')}</p>
              )}
              {pdtEditingDescription && (
                <PdtChecklistForm
                  name={getLocalizedText(order.description, 'en')}
                  items={[]}
                  nameTranslations={typeof order.description === 'object' ? order.description.translations : {}}
                  itemTranslations={[]}
                  onSave={async (namePdt) => {
                    const current = typeof order.description === 'string'
                      ? { text: order.description, origLang: 'en', translations: {} }
                      : order.description || { text: '', origLang: 'en', translations: {} };
                    const translations = { ...current.translations };
                    if (namePdt.trim()) translations.pdt = namePdt.trim(); else delete translations.pdt;
                    await updateOrder(order.id, { description: { ...current, translations } });
                    setPdtEditingDescription(false);
                  }}
                  onCancel={() => setPdtEditingDescription(false)}
                />
              )}
            </label>

            <div className="mb-4">
              <span className="font-display text-xs uppercase tracking-wider block mb-2" style={{ color: '#6B6250' }}>Worked on by</span>
              {getAssignedMechanics(order).length > 0 ? (
                <p className="text-sm" style={{ color: COLORS.ink2 }}>
                  {getAssignedMechanics(order).join(', ')}
                </p>
              ) : (
                <p className="text-sm" style={{ color: '#6B6250' }}>Nobody yet — this fills in automatically as people open and work on this job.</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 mb-4">
              <label className="block">
                <span className="font-display text-xs uppercase tracking-wider block mb-1" style={{ color: '#6B6250' }}>{t('machineHours')}</span>
                <input
                  type="number"
                  value={order.hours || ''}
                  onChange={(e) => updateOrder(order.id, { hours: e.target.value })}
                  className="w-full rounded-sm px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2"
                  style={{ background: '#EFE3C4', color: COLORS.ink2, border: `1px solid ${COLORS.manilaDark}` }}
                />
              </label>
            </div>

            <label className="block mb-5">
              <span className="font-display text-xs uppercase tracking-wider block mb-1" style={{ color: '#6B6250' }}>{t('dueDate')}</span>
              <input
                type="date"
                value={order.dueDate || ''}
                onChange={(e) => updateOrder(order.id, { dueDate: e.target.value })}
                className="w-full sm:w-1/2 rounded-sm px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2"
                style={{ background: '#EFE3C4', color: COLORS.ink2, border: `1px solid ${COLORS.manilaDark}` }}
              />
            </label>

            <div className="mb-2">
              <span className="font-display text-xs uppercase tracking-wider block mb-2" style={{ color: '#6B6250' }}>{t('status')}</span>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => updateOrder(order.id, { status: 'Open' })}
                  className="font-display text-xs uppercase font-semibold tracking-wide px-3 py-1.5 rounded-sm focus:outline-none focus:ring-2"
                  style={{
                    border: `2px solid ${statusColor('Open')}`,
                    color: order.status === 'Open' ? COLORS.ink2 : statusColor('Open'),
                    background: order.status === 'Open' ? statusColor('Open') : 'transparent',
                  }}
                >
                  {t('statusOpen')}
                </button>
                <button
                  onClick={() => {
                    updateOrder(order.id, { status: 'Done' });
                    if (order.status !== 'Done') {
                      setShowFireworks(true);
                      setTimeout(() => setShowFireworks(false), 2600);
                    }
                  }}
                  className="font-display text-base uppercase font-bold tracking-wide px-6 py-3 rounded-lg focus:outline-none focus:ring-2 transition-all hover:scale-105"
                  style={{
                    border: `3px solid ${statusColor('Done')}`,
                    color: order.status === 'Done' ? '#1B1F19' : statusColor('Done'),
                    background: order.status === 'Done' ? statusColor('Done') : 'transparent',
                    boxShadow: order.status === 'Done' ? `0 2px 12px ${statusColor('Done')}66` : 'none',
                  }}
                >
                  ✓ {t('statusDone')}
                </button>
              </div>
            </div>
          </div>

          <div className="mt-8">
            <h3 className="font-display text-lg font-bold mb-4">Checklists</h3>

            {getChecklists(order).length > 0 && (
              <div className="space-y-4 mb-4">
                {getChecklists(order).map((c) => (
                  editingOrderChecklistId === c.id ? (
                    <OrderChecklistEditForm
                      key={c.id}
                      checklist={c}
                      onCancel={() => setEditingOrderChecklistId(null)}
                      onSave={(name, itemsText) => updateOrderChecklist(order.id, c.id, name, itemsText)}
                    />
                  ) : (
                  <div key={c.id} className="rounded-lg p-5" style={{ background: COLORS.surface, border: `2px solid ${COLORS.line}` }}>
                    <div className="flex items-center justify-between mb-4 pb-4" style={{ borderBottomColor: COLORS.line, borderBottomWidth: '1px' }}>
                      <p className="font-display font-semibold" style={{ color: COLORS.accent }}>
                        {getLocalizedName(c.templateName, c.nameOrigLang, c.nameTranslations, lang)}
                      </p>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-sm font-bold" style={{ color: COLORS.accent }}>
                          {c.items.filter((i) => i.checked).length}/{c.items.length}
                        </span>
                        <button
                          onClick={() => setEditingOrderChecklistId(c.id)}
                          className="text-xs font-display uppercase tracking-wider hover:opacity-70"
                          style={{ color: COLORS.accent }}
                        >
                          {t('edit')}
                        </button>
                        <button
                          onClick={() => setPdtEditingChecklistId(pdtEditingChecklistId === c.id ? null : c.id)}
                          className="text-xs font-display uppercase tracking-wider hover:opacity-70"
                          style={{ color: COLORS.inkDim }}
                        >
                          🌐
                        </button>
                        <button
                          onClick={() => detachChecklist(order.id, c.id)}
                          className="text-xs font-display uppercase tracking-wider hover:opacity-70"
                          style={{ color: '#D6604A' }}
                        >
                          {t('remove')}
                        </button>
                      </div>
                    </div>
                    {pdtEditingChecklistId === c.id && (
                      <PdtChecklistForm
                        name={c.templateName}
                        items={c.items.map((it) => it.text)}
                        nameTranslations={c.nameTranslations}
                        itemTranslations={c.itemTranslations}
                        onSave={async (namePdt, itemPdts) => {
                          await updateChecklistPdt(order.id, c.id, namePdt, itemPdts);
                          setPdtEditingChecklistId(null);
                        }}
                        onCancel={() => setPdtEditingChecklistId(null)}
                      />
                    )}
                    <div className="space-y-3">
                      {c.items.map((it, idx) => (
                        <div key={it.id}>
                          <label className="flex items-start gap-3 cursor-pointer group">
                            <input
                              type="checkbox"
                              checked={it.checked}
                              onChange={() => toggleChecklistItem(order.id, c.id, it.id)}
                              className="mt-1 w-5 h-5 rounded focus:outline-none focus:ring-2 cursor-pointer"
                              style={{ accentColor: COLORS.accent }}
                            />
                            <div className="flex-1">
                              <span className="text-base" style={{ color: it.checked ? COLORS.line : COLORS.ink, textDecoration: it.checked ? 'line-through' : 'none' }}>
                                {getLocalizedChecklistText(it.text, c.nameOrigLang, c.itemTranslations, lang, idx)}
                              </span>
                              {it.checked && it.checkedBy && (
                                <span className="block font-mono text-xs mt-1" style={{ color: COLORS.line }}>
                                  ✓ {it.checkedBy} on {new Date(it.checkedAt).toLocaleDateString(undefined, { timeZone: APP_TZ })}
                                </span>
                              )}
                            </div>
                          </label>
                          <input
                            type="text"
                            defaultValue={it.note || ''}
                            onBlur={(e) => {
                              if (e.target.value !== (it.note || '')) setChecklistItemNote(order.id, c.id, it.id, e.target.value);
                            }}
                            placeholder={t('checklistNotePlaceholder')}
                            className="w-full text-sm px-2 py-1 rounded mt-1"
                            style={{ marginLeft: '2rem', width: 'calc(100% - 2rem)', background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                          />
                          <ChecklistItemVoiceNote
                            url={it.noteAudioUrl}
                            onRecorded={(blob) => uploadChecklistItemVoiceNote(order.id, c.id, it.id, blob)}
                            onRemove={() => setChecklistItemVoiceNote(order.id, c.id, it.id, null)}
                            t={t}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                  )
                ))}
              </div>
            )}

            <div className="rounded-lg p-5" style={{ background: COLORS.surface, border: `2px dashed ${COLORS.line}` }}>
              {templates.length > 0 && !showAdHocChecklist && (
                <div className="mb-4">
                  <p className="text-sm mb-3" style={{ color: COLORS.inkDim }}>
                    {getChecklists(order).length > 0 ? t('addAnotherChecklist') : t('pickChecklist')}
                  </p>
                  <div className="flex gap-2">
                    <select
                      value={attachTemplateId}
                      onChange={(e) => setAttachTemplateId(e.target.value)}
                      className="flex-1 rounded-lg px-4 py-2 text-base focus:outline-none focus:ring-2"
                      style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
                    >
                      <option value="">{t('selectChecklistDots')}</option>
                      {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                    <Btn disabled={!attachTemplateId} onClick={() => attachChecklist(order.id, attachTemplateId)}>{t('add')}</Btn>
                  </div>
                </div>
              )}

              {!showAdHocChecklist ? (
                <button
                  onClick={() => setShowAdHocChecklist(true)}
                  className="text-sm underline"
                  style={{ color: COLORS.accent }}
                >
                  {t('createChecklistForJob')}
                </button>
              ) : (
                <AdHocChecklistForm
                  onCancel={() => setShowAdHocChecklist(false)}
                  onSubmit={async (name, itemsText, saveAsTemplate) => {
                    await createAdHocChecklist(order.id, name, itemsText, saveAsTemplate);
                    setShowAdHocChecklist(false);
                  }}
                />
              )}
            </div>
          </div>

          <PhotosSection
            order={order}
            onAdd={(dataUrls) => addPhotos(order.id, dataUrls)}
            onRemove={(photoId) => removePhoto(order.id, photoId)}
            t={t}
          />

          <div className="mt-8">
            <h3 className="font-display text-lg font-bold mb-4">{t('notesUpdates')}</h3>
            <div className="space-y-3 mb-5">
              {(order.notes || []).length === 0 && (
                <p className="text-sm text-center py-4" style={{ color: COLORS.line }}>{t('noNotesYet')}</p>
              )}
              {(order.notes || []).slice().reverse().map((n) => (
                <NoteCard
                  key={n.id}
                  note={n}
                  isEditing={editingNoteId === n.id}
                  canEdit={n.author === currentMechanic || isAdmin}
                  onEdit={() => setEditingNoteId(n.id)}
                  onCancel={() => setEditingNoteId(null)}
                  onSave={(text) => updateNote(order.id, n.id, text)}
                  onDelete={() => deleteNote(order.id, n.id)}
                  onSavePdt={(pdtText) => saveNotePdt(order.id, n.id, pdtText)}
                  lang={lang}
                />
              ))}
            </div>
            <NoteForm onSubmit={(text, type) => addNote(order.id, text, type)} t={t} />
          </div>

          <div className="mt-8 flex justify-end">
            {order.status === 'Done' ? (
              <span className="text-xs" style={{ color: COLORS.inkDim }}>Completed work orders can't be deleted — that keeps the record intact.</span>
            ) : !confirmDelete ? (
              <Btn variant="danger" onClick={() => setConfirmDelete(true)}>{t('deleteWorkOrder')}</Btn>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-sm" style={{ color: COLORS.inkDim }}>{t('deleteForGood')}</span>
                <Btn variant="danger" onClick={() => deleteOrder(order.id)}>{t('yesDelete')}</Btn>
                <Btn variant="ghost" onClick={() => setConfirmDelete(false)}>Cancel</Btn>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return null;
}

