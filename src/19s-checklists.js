// Extracted from App — renders the checklists screen.
// App still owns every piece of state; values arrive through the ctx prop.
function ChecklistsScreen({ ctx }) {
  const { showFireworks, isOnline, pendingWriteCount, lowVoltageUnits, oilBannerUnits, pinModal, pinInput, setPinInput, pinError, submitPin, cancelPinModal, forgotPin, t, showEmailPrompt, currentMechanic, setShowEmailPrompt, showPushPrompt, setShowPushPrompt, offerBiometric, setOfferBiometric, setScreen, landingScreenFor, setShowNewTemplate, showNewTemplate, addTemplate, templates, editingTemplateId, setEditingTemplateId, updateTemplate, lang, setPdtEditingTemplateId, pdtEditingTemplateId, setConfirmDeleteTemplate, confirmDeleteTemplate, updateTemplatePdt, deleteTemplate } = ctx;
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
