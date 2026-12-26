// Extracted from App — renders the pdtTranslations screen.
// App still owns every piece of state; values arrive through the ctx prop.
function PdtTranslationsAppScreen({ ctx }) {
  const { isAdmin, isSafety, setScreen, landingScreenFor, currentMechanic, t, customPdtStrings, customPdtJokes, persistCustomPdtStrings, persistCustomPdtJokes } = ctx;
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
