// Extracted from App — renders the safety screen.
// App still owns every piece of state; values arrive through the ctx prop.
function SafetyScreen({ ctx }) {
  const { isOnline, pendingWriteCount, lowVoltageUnits, oilBannerUnits, setScreen, landingScreenFor, currentMechanic, t, nearMissRequests, fillingNearMissRequestId, submittingNearMiss, setFillingNearMissRequestId, setSubmittingNearMiss, submitNearMissReport, trainingRecords, setCertSignatureDraft, certSignatureDraft, signTrainingCertAsEmployee, pendingAssignedTrainingFor, renderTrainingListItem, isAdmin, isSafety, isForeman, safetyDocs, expandedSafetyCategory, setExpandedSafetyCategory, woodlandsUrl, editingWoodlandsUrl, woodlandsUrlDraft, setWoodlandsUrlDraft, saveWoodlandsUrl, setEditingWoodlandsUrl, woodlandsUrlSetting, openSafetyDoc, openingSafetyDocId, handleSafetyDocAction, safetyDocActionBusy, deleteSafetyDoc, showAddSafetyDoc, uploadingSafetyDoc, setShowAddSafetyDoc, addSafetyDoc, showScanSafetyDoc, setShowScanSafetyDoc, safetyCategoryOrder, documentsFolderExpanded, setDocumentsFolderExpanded, emergencyContactsExpanded, setEmergencyContactsExpanded, setEmergencyContactsEditMode, emergencyContactsEditMode, emergencyContacts, reorderEmergencyContacts, updateEmergencyItem, removeEmergencyItem, addEmergencyHeader, addEmergencyContactRow, selectedJobHazard, jobHazardsExpanded, setJobHazardsExpanded, setSelectedJobHazard, setTrainingExpanded, setSelectedCourse, setQuizAnswers, setQuizResult, setVideoSlideIndex, startQuizSession, setCourseStage, playTrainingSlide, selectedCourse, trainingExpanded, isTrainingCourseComplete, courseStage, autoplayedSlideRef, sessionCheckpointQuestions, videoSlideIndex, quizAnswers, stopTrainingSpeech, markVideoWatched, submitTrainingQuiz, machineIconOverrides, setVideoCaptionsOn, videoCaptionsOn, audioDebugMsg, videoSpeaking, pauseTrainingSpeech, videoPaused, resumeTrainingSpeech, sessionQuiz, sessionQuizOrder, quizResult, signTrainingCertAsEmployer, trainingMatrixExpanded, setTrainingMatrixExpanded, editingTrainingPersonId, trainingMatrix, mechanics, requiredTraining, assignedTraining, videoWatched, submittingTrainingPerson, setEditingTrainingPersonId, deleteTrainingPerson, setSubmittingTrainingPerson, saveTrainingPerson, matrixHeaders, saveMetaEntry, importingTrainingMatrix, setImportingTrainingMatrix, matrixDrag, matrixSuppressClickRef, matrixPress, safetyInspectionType, inspectionsExpanded, setInspectionsExpanded, viewingSafetyInspectionId, editingFuelTankUnit, newYardInspectionOpen, newVehicleInspectionOpen, newEquipmentInspectionOpen, safetyInspections, inspectionChecklistOrder, fuelTankDueSoonUnits, setSafetyInspectionType, setSafetyInspectionSite, setNewYardInspectionOpen, setViewingSafetyInspectionId, reviewSafetyInspection, updateSafetyInspectionItem, deleteSafetyInspection, submittingSafetyInspection, setSubmittingSafetyInspection, submitSafetyInspection, setChecklistItemsExpanded, checklistItemsExpanded, setNewVehicleInspectionOpen, campUnits, unitTabs, setUnitTab, deleteInspectionUnit, setNewEquipmentInspectionOpen, setEditingFuelTankUnit, setAddingFuelTankUnit, toggleFuelTankReminders, fuelTankRemindersPaused, fuelTankMonth, campTanks, setSafetyInspections, setFuelTankMonth, fuelTankLedgerUnits, removeFuelTankUnit, setFuelTankSubsOpen, fuelTankSubcontractors, fuelTankSubUnitKeys, fuelTankSubsOpen, removeSubcontractor, subUnitKey, removeSubcontractorUnit, addingSubUnitFor, newSubUnitName, setNewSubUnitName, addSubcontractorUnit, setAddingSubUnitFor, addingSubcontractor, newSubcontractorName, setNewSubcontractorName, addSubcontractor, setAddingSubcontractor, addingFuelTankUnit, newFuelTankUnitName, setNewFuelTankUnitName, addFuelTankExtraUnit, workerOrientationType, workerOrientationExpanded, setWorkerOrientationExpanded, workerOrientations, setWorkerOrientationType, setNewWorkerOrientationOpen, setViewingWorkerOrientationId, viewingWorkerOrientationId, deleteWorkerOrientation, newWorkerOrientationOpen, submittingWorkerOrientation, setSubmittingWorkerOrientation, submitWorkerOrientation, incidentReportingExpanded, setIncidentReportingExpanded, reportingQuickIncident, submittingQuickIncident, setReportingQuickIncident, setSubmittingQuickIncident, submitIncidentReport, incidentReports, viewingIncidentReportId, incidentReportActionBusy, setViewingIncidentReportId, addIncidentReportSignature, setIncidentReportStatus, followUpIncidentReport, handleIncidentReportAction, createIncidentSignRequest, deleteIncidentReport, newIncidentReportOpen, submittingIncidentReport, setNewIncidentReportOpen, setSubmittingIncidentReport, setShowRequestNearMiss, showRequestNearMiss, requestNearMissTarget, setRequestNearMissTarget, sendingNearMissRequest, setSendingNearMissRequest, sendNearMissRequest, safetyAccordionOrder } = ctx;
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
