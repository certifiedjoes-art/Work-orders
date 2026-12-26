// Extracted from App — renders the order screen.
// App still owns every piece of state; values arrive through the ctx prop.
function OrderScreen({ ctx }) {
  const { orders, activeOrderId, setScreen, showFireworks, isOnline, pendingWriteCount, lowVoltageUnits, oilBannerUnits, pinModal, pinInput, setPinInput, pinError, submitPin, cancelPinModal, forgotPin, t, showEmailPrompt, currentMechanic, setShowEmailPrompt, showPushPrompt, setShowPushPrompt, offerBiometric, setOfferBiometric, activeUnit, isAdmin, lang, getAssignedMechanics, getChecklists, setPdtEditingDescription, updateOrder, pdtEditingDescription, setShowFireworks, editingOrderChecklistId, setEditingOrderChecklistId, updateOrderChecklist, setPdtEditingChecklistId, pdtEditingChecklistId, detachChecklist, updateChecklistPdt, toggleChecklistItem, setChecklistItemNote, uploadChecklistItemVoiceNote, setChecklistItemVoiceNote, templates, showAdHocChecklist, attachTemplateId, setAttachTemplateId, attachChecklist, setShowAdHocChecklist, createAdHocChecklist, addPhotos, removePhoto, editingNoteId, setEditingNoteId, updateNote, deleteNote, saveNotePdt, addNote, confirmDelete, setConfirmDelete, deleteOrder } = ctx;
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
