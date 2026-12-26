// Extracted from App — renders the maps screen.
// App still owns every piece of state; values arrive through the ctx prop.
function MapsScreen({ ctx }) {
  const { maps, localMaps, mapFolders, pickerFolderId, selectedMapId, liveFleetPositions, unitTypes, unitIconOverrides, machineIconOverrides, machineTracks, isAdmin, hiddenOpenTrackIds, shownTrackIds, productionShifts, mapUnit, areaUnit, myLiveLocation, personalTrackingOn, personalTrackPoints, setPersonalTrackingOn, setPersonalTrackPoints, setLinePoints, setPendingLineSubmit, isForeman, setShowManageMaps, gestureMapViewportRef, pencilMode, placingPin, measureMode, calibratingMap, setViewingMachineName, currentMapImageSrc, mapTerrain, reloadCurrentMapImage, mapPins, canSeePin, mapLines, canSeeLine, measureKind, linePoints, setPendingCalibrationPixel, setPendingPinPosition, setPlacingPin, pencilStrokes, setPencilStrokes, setViewingPinId, setViewingLineId, setViewingTrackId, setViewingIdleStop, setScreen, landingScreenFor, currentMechanic, t, setMapTerrainOpen, mapTerrainOpen, setMapTerrain, calibrationPointIndex, setMeasureMode, setAreaUnitPref, setShowMapPicker, pinLongPressFiredRef, pinLongPressTimerRef, setShowPinTypePicker, setPencilMode, selectedPinType, setShowMapToolsMenu, showMapPicker, setPickerFolderId, mapQuery, setMapQuery, setSelectedMapId, showPinTypePicker, setSelectedPinType, canEditPinIcon, setPinTypeEdit, pinTypeEdit, savePinType, showMapToolsMenu, shareGeoreferencedMap, shareCurrentMapImage, setMeasureKind, setCalibratingMap, setCalibrationPointIndex, clearMapRefPoints, setShowMapSettings, setShowMachineTracksPanel, viewingIdleStop, viewingTrackId, showMachineTracksPanel, tracksOn, setTracksOn, showOlderTracks, olderStatus, setShownTrackIds, setHiddenOpenTrackIds, setShowOlderTracks, archivedIdsRef, setOlderReload, showMapSettings, setMapUnitPref, showManageMaps, addMap, setMapPublic, setMapAsDefault, deleteMap, uploadMapPdf, uploadingMapPdf, shareMapPdf, addLocalMapFromFile, deleteLocalMap, shareLocalMapWithCrew, patchOneMap, addMapFolder, renameMapFolder, deleteMapFolder, moveMapToFolder, addingLocalMap, pendingCalibrationPixel, setMapRefPoint, viewingMachineName, VEHICLE_UNIT_TYPES, vehicleDriverAssignments, samsaraDiagnostics, is12VoltUnit, voltageMonitoringDisabled, pendingPinPosition, addMapPin, pendingLineSubmit, addMapLine, viewingPinId, canManagePin, shareNames, shareMapPin, deleteMapPin, setMapPinPublic, viewingLineId, canManageLine, shareMapLine, deleteMapLine, setMapLinePublic } = ctx;
const publicMaps = [...maps, ...localMaps].filter((m) => m.isPublic);
    refreshBlockColours(publicMaps.map((m) => m.name));   // every block on the list keeps its own colour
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
