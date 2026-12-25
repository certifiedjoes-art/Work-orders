// Extracted from App — renders the highwayMap screen.
// App still owns every piece of state; values arrive through the ctx prop.
function HighwayMapScreen({ ctx }) {
  const { setPersonalTrackingOn, personalTrackPoints, setPersonalTrackPoints, setHighwayPendingLineSubmit, setScreen, landingScreenFor, currentMechanic, t, directionsDestination, setDirectionsDestination, setRouteInfo, setPickingDestination, pickingDestination, isAdmin, isForeman, setPlacingHighwayPin, placingHighwayPin, routeInfo, highwayMapRef, highwayLocations, machinePositions, highwayFollowing, setHighwayFollowing, myLiveLocation, highwayLines, canSeeHighwayLine, personalTrackingOn, setPendingHighwayPosition, setViewingMachineName, setViewingHighwayLocationId, setViewingHighwayLineId, highwayPendingLineSubmit, addHighwayLine, viewingHighwayLineId, mapUnit, canManageHighwayLine, deleteHighwayLine, setHighwayLinePublic, pendingHighwayPosition, addHighwayLocation, viewingHighwayLocationId, deleteHighwayLocation, viewingMachineName, productionShifts, unitTypes, VEHICLE_UNIT_TYPES, vehicleDriverAssignments, samsaraDiagnostics, is12VoltUnit, voltageMonitoringDisabled } = ctx;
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
