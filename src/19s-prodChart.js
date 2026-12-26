// Extracted from App — renders the prodChart screen.
// App still owns every piece of state; values arrive through the ctx prop.
function ProdChartScreen({ ctx }) {
  const { productionShifts, unitTypes, setScreen, landingScreenFor, currentMechanic, isOnline, pendingWriteCount } = ctx;
return <ProductionChartScreen shifts={productionShifts} unitTypes={unitTypes} onBack={() => setScreen(landingScreenFor(currentMechanic))} isOnline={isOnline} pendingCount={pendingWriteCount} />;
}
