// Extracted from App — renders the login screen.
// App still owns every piece of state; values arrive through the ctx prop.
function LoginScreen({ ctx }) {
  const { pinModal, pinInput, setPinInput, pinError, submitPin, cancelPinModal, forgotPin, t, showEmailPrompt, currentMechanic, setShowEmailPrompt, showPushPrompt, setShowPushPrompt, offerBiometric, setOfferBiometric, loadingTooLong, setLoading } = ctx;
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
