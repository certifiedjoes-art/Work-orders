// Wraps the map SVG with two-finger pinch-zoom and rotate, plus one-finger
// pan whenever no drawing tool is active (so it doesn't fight with the
// pencil tool's own single-finger dragging). A compass badge in the
// corner counter-rotates to always point at true north regardless of the
// current view rotation — tap it to snap back to north-up.
//
// Important: this only changes how the map LOOKS. It's a CSS transform
// applied around the SVG, not a change to the SVG's own coordinate
// system — every tap still converts to the correct underlying map
// position via getScreenCTM, which accounts for CSS transforms
// automatically. Pins, lines, and calibration are all completely
// unaffected by rotating or zooming the view.
// Maximum pinch-zoom (was 5x, which wasn't nearly enough to see detail).
const MAP_MAX_SCALE = 40;
const GestureMapViewport = React.forwardRef(function GestureMapViewport({ children, disablePan, tapPriorityMode, onCenterOnMe, centerDisabled, centerDisabledReason, followPoint, findUnits, onFindUnit, personalTracking, onTogglePersonalTracking }, ref) {
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [scale, setScale] = useState(1);
  // Once the recenter button is tapped, keep the map centered on the user's
  // position as it updates, until they drag or pinch the map themselves.
  const [following, setFollowing] = useState(false);
  const [rotation, setRotation] = useState(0); // degrees
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const pointers = useRef(new Map()); // pointerId -> {x, y}
  const gestureStart = useRef(null); // {dist, angle, scale, rotation} when a 2-finger gesture began
  const panStart = useRef(null); // {x, y, panX, panY} when a 1-finger pan began
  // In tapPriorityMode, a 1-finger touch might be a precise tap (place a
  // pin/calibration point/measure vertex) or might be someone trying to
  // navigate to a spot that's off-screen — this tracks whether the
  // current touch has moved enough to count as the latter yet.
  const dragEngaged = useRef(false);
  const containerRef = useRef(null);

  const pointerArray = () => Array.from(pointers.current.values());

  const handlePointerDown = (e) => {
    if (e.pointerType === 'pen') return; // Apple Pencil only draws, it never pans or zooms the map
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      setFollowing(false);
      const [p1, p2] = pointerArray();
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const angle = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;
      // Remember which point of the map sits under the midpoint between the
      // fingers, so the zoom/rotate can pivot around THAT point instead of the
      // map's center (which is what made pinching slide the map sideways).
      const rect = containerRef.current.getBoundingClientRect();
      const mx = (p1.x + p2.x) / 2 - (rect.left + rect.width / 2) - pan.x;
      const my = (p1.y + p2.y) / 2 - (rect.top + rect.height / 2) - pan.y;
      const rad = (rotation * Math.PI) / 180;
      const qx = (mx * Math.cos(rad) + my * Math.sin(rad)) / scale;
      const qy = (-mx * Math.sin(rad) + my * Math.cos(rad)) / scale;
      gestureStart.current = { dist, angle, scale, rotation, qx, qy };
      panStart.current = null;
    } else if (pointers.current.size === 1 && !disablePan) {
      const p = pointerArray()[0];
      panStart.current = { x: p.x, y: p.y, panX: pan.x, panY: pan.y };
      dragEngaged.current = !tapPriorityMode;
    }
  };
  const handlePointerMove = (e) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.current.size === 2 && gestureStart.current) {
      const [p1, p2] = pointerArray();
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const angle = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;
      const newScale = Math.min(MAP_MAX_SCALE, Math.max(0.5, gestureStart.current.scale * (dist / gestureStart.current.dist)));
      const newRotation = gestureStart.current.rotation + (angle - gestureStart.current.angle);
      // Keep the pinched map point glued under the fingers' current midpoint
      // (this also lets a two-finger drag pan the map).
      const rect = containerRef.current.getBoundingClientRect();
      const midX = (p1.x + p2.x) / 2 - (rect.left + rect.width / 2);
      const midY = (p1.y + p2.y) / 2 - (rect.top + rect.height / 2);
      const rad = (newRotation * Math.PI) / 180;
      const { qx, qy } = gestureStart.current;
      setScale(newScale);
      setRotation(newRotation);
      setPan({
        x: midX - newScale * (qx * Math.cos(rad) - qy * Math.sin(rad)),
        y: midY - newScale * (qx * Math.sin(rad) + qy * Math.cos(rad)),
      });
    } else if (pointers.current.size === 1 && panStart.current && !disablePan) {
      const p = pointerArray()[0];
      if (!dragEngaged.current) {
        const moved = Math.hypot(p.x - panStart.current.x, p.y - panStart.current.y);
        if (moved < 10) return; // still within tap tolerance — a real tap handler elsewhere gets this on release
        dragEngaged.current = true;
      }
      if (following) setFollowing(false);
      setPan({ x: panStart.current.panX + (p.x - panStart.current.x), y: panStart.current.panY + (p.y - panStart.current.y) });
    }
  };
  const handlePointerUp = (e) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) gestureStart.current = null;
    if (pointers.current.size === 1 && !disablePan) {
      const p = pointerArray()[0];
      panStart.current = { x: p.x, y: p.y, panX: pan.x, panY: pan.y }; // fresh baseline so dropping to 1 finger doesn't jump
      dragEngaged.current = !tapPriorityMode;
    } else if (pointers.current.size === 0) {
      panStart.current = null;
      dragEngaged.current = false;
    }
  };

  const resetView = () => { setFollowing(false); setScale(1); setRotation(0); setPan({ x: 0, y: 0 }); };
  const isAdjusted = scale !== 1 || rotation !== 0 || pan.x !== 0 || pan.y !== 0;

  // Brings a point in the inner SVG's own viewBox coordinates to the
  // center of the visible viewport, regardless of the current pan, zoom,
  // or rotation. Works by asking the SVG's own current screen transform
  // (getScreenCTM) where that point sits on screen RIGHT NOW — which
  // already reflects every transform in the chain, including this
  // component's own CSS pan/rotate/scale — then nudging pan by exactly
  // the screen-pixel gap between that and the container's actual center.
  // Since pan is applied as the outermost, untransformed translate in the
  // CSS chain, that screen-pixel gap can be added directly with no need
  // to account for the current rotation or zoom separately.
  const centerOnPoint = (px, py) => {
      const container = containerRef.current;
      if (!container) return;
      const svg = container.querySelector('svg');
      if (!svg) return;
      // Worked out directly from the map's own layout (its viewBox, its
      // on-screen size, and this component's current zoom/rotation) instead
      // of asking the browser where the point sits on screen right now —
      // Safari on iPhone/iPad doesn't reliably include CSS transforms in
      // that answer, which is what made the recenter button do nothing.
      const vb = svg.viewBox && svg.viewBox.baseVal;
      const W = svg.clientWidth;
      const H = svg.clientHeight;
      if (!vb || !vb.width || !vb.height || !W || !H) return;
      const fit = Math.min(W / vb.width, H / vb.height); // preserveAspectRatio="meet"
      const lx = (W - vb.width * fit) / 2 + (px - vb.x) * fit - W / 2; // offset from the map's centre
      const ly = (H - vb.height * fit) / 2 + (py - vb.y) * fit - H / 2;
      const rad = (rotation * Math.PI) / 180;
      const sx = scale * (lx * Math.cos(rad) - ly * Math.sin(rad));
      const sy = scale * (lx * Math.sin(rad) + ly * Math.cos(rad));
      setPan({ x: -sx, y: -sy });
  };
  useImperativeHandle(ref, () => ({ centerOnPoint }));

  // While following, re-center each time the user's position changes.
  const followPx = followPoint ? followPoint.px : null;
  const followPy = followPoint ? followPoint.py : null;
  useEffect(() => {
    if (following && followPx != null && followPy != null) centerOnPoint(followPx, followPy);
  }, [following, followPx, followPy]);
  useEffect(() => { if (following && centerDisabled) setFollowing(false); }, [following, centerDisabled]);

  return (
    <div
      ref={containerRef}
      style={{ position: 'relative', overflow: 'hidden', touchAction: 'none', height: '100%' }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <div style={{ height: '100%', transform: `translate(${pan.x}px, ${pan.y}px) rotate(${rotation}deg) scale(${scale})`, transformOrigin: 'center center' }}>
        {children}
      </div>
      <button
        onClick={resetView}
        title="Tap to reset to north-up"
        style={{
          position: 'absolute', top: 'calc(max(env(safe-area-inset-top, 0px), 44px) + 10px)', right: 10, width: 40, height: 40, borderRadius: '50%',
          background: 'rgba(255,255,255,0.92)', border: `2px solid ${isAdjusted ? COLORS.accent : '#333'}`,
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 5, touchAction: 'none',
          boxShadow: '0 1px 4px rgba(0,0,0,0.35)',
        }}
      >
        <div style={{ transform: `rotate(${-rotation}deg)`, fontWeight: 'bold', fontSize: 13, color: COLORS.accent, lineHeight: 1 }}>N</div>
      </button>
      {onCenterOnMe && (
        <button
          onClick={() => { if (centerDisabled) return; setFollowing(true); onCenterOnMe(); }}
          disabled={!!centerDisabled}
          title={centerDisabled ? (centerDisabledReason || 'Location unavailable') : (following ? 'Following your location' : 'Center on me')}
          aria-label="Center on my location"
          style={{
            position: 'absolute', bottom: 10, right: 10, width: 44, height: 44, borderRadius: 10,
            background: 'rgba(250,250,252,0.95)', border: 'none', padding: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 5, touchAction: 'none',
            boxShadow: '0 1px 6px rgba(0,0,0,0.35)', opacity: centerDisabled ? 0.45 : 1,
          }}
        >
          {/* iPhone Maps-style location arrow: outline = idle, filled = following */}
          <svg width="24" height="24" viewBox="0 0 24 24" style={{ display: 'block' }}>
            <path
              d="M3.5 11.2 L20.5 3.5 L12.8 20.5 L11 13 Z"
              fill={following ? '#0a84ff' : 'none'}
              stroke={centerDisabled ? '#8e8e93' : '#0a84ff'}
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      )}
      {findUnits && findUnits.length > 0 && (
        <div style={{ position: 'absolute', top: 'calc(max(env(safe-area-inset-top, 0px), 44px) + 10px)', right: 60, zIndex: 6, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', maxWidth: 'calc(100% - 130px)' }}>
          <button
            onClick={() => setFindOpen((o) => !o)}
            style={{
              height: 40, padding: '0 12px', borderRadius: 10, background: 'rgba(255,255,255,0.95)',
              border: `2px solid ${findOpen ? COLORS.accent : '#333'}`, boxShadow: '0 1px 4px rgba(0,0,0,0.35)',
              fontWeight: 600, fontSize: 14, color: '#222', display: 'flex', alignItems: 'center', gap: 6, touchAction: 'none',
            }}
          >
            🔍 Find unit {findOpen ? '▴' : '▾'}
          </button>
          {findOpen && (
            <div style={{ marginTop: 6, width: 220, background: '#fff', border: '2px solid #333', borderRadius: 10, boxShadow: '0 2px 8px rgba(0,0,0,0.4)', overflow: 'hidden' }}>
              <input
                type="text"
                value={findQuery}
                onChange={(e) => setFindQuery(e.target.value)}
                placeholder="Type a unit number…"
                style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', fontSize: 16, border: 'none', borderBottom: '1px solid #ccc', outline: 'none', color: '#222' }}
              />
              <div style={{ maxHeight: 220, overflowY: 'auto', touchAction: 'pan-y' }}>
                {findUnits
                  .filter((u) => u.name.toLowerCase().includes(findQuery.trim().toLowerCase()))
                  .map((u) => (
                    <button
                      key={u.name}
                      onClick={() => { setFollowing(false); centerOnPoint(u.px, u.py); onFindUnit && onFindUnit(u.name); setFindOpen(false); setFindQuery(''); }}
                      style={{ display: 'block', width: '100%', textAlign: 'left', padding: '10px 12px', fontSize: 15, background: '#fff', color: '#222', border: 'none', borderBottom: '1px solid #eee' }}
                    >
                      {u.name}
                    </button>
                  ))}
                {findUnits.filter((u) => u.name.toLowerCase().includes(findQuery.trim().toLowerCase())).length === 0 && (
                  <div style={{ padding: '10px 12px', fontSize: 14, color: '#777' }}>No matching unit on this map</div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
      {onTogglePersonalTracking && (
        <button
          onClick={onTogglePersonalTracking}
          title={personalTracking ? 'Stop recording' : 'Record my track'}
          aria-label={personalTracking ? 'Stop recording' : 'Record my track'}
          style={{
            position: 'absolute', bottom: 58, right: 10, width: 44, height: 44, borderRadius: '50%',
            background: '#fff', border: personalTracking ? '3px solid #d62828' : '3px solid #fff',
            display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 5, touchAction: 'none',
            boxShadow: '0 1px 5px rgba(0,0,0,0.45)', padding: 0,
          }}
        >
          {personalTracking
            ? <span style={{ width: 16, height: 16, borderRadius: 3, background: '#d62828', display: 'block' }} />
            : <span style={{ width: 20, height: 20, borderRadius: '50%', background: '#d62828', display: 'block' }} />}
        </button>
      )}
    </div>
  );
});

// The actual interactive map surface — terrain (or a real uploaded map
// image), every visible line, every visible pin, and (once a map is
// georeferenced) live machine positions and their trails, all on top.
// Four input modes, mutually exclusive:
// - placingPin: tap anywhere to report the spot, for dropping a pin
// - measureMode: tap to add one vertex at a time (for Draw & Measure)
// - pencilMode: press and drag for a true freehand stroke, like a pencil
// - calibrating: tap to report a spot for georeferencing (see MapCanvas's
//   caller, which asks for that spot's real lat/lng afterward)
// Outside all four, tapping an existing pin or line reports which one was
// tapped. Uses the SVG's own coordinate transform (getScreenCTM) rather
// than plain click-position math, since that's what reliably survives the
// page being scaled to fit the screen.
function MapCanvas({
  viewBoxWidth, viewBoxHeight, backgroundImageUrl, onBackgroundError,
  pinsToShow, linesToShow, placingPin, measureMode, areaMode, pencilMode, drawingPoints, drawingStrokes, trackingLine,
  calibrating, refPoints, livePositions, liveTrails, myPosition, terrainMap, terrainLayers,
  onMapTap, onMeasurePointMove, onFreehandStart, onFreehandPoint, onFreehandEnd, onFreehandCancel, onPinTap, onLineTap, onLiveTap, onTrailTap, idleStops, onIdleTap,

}) {
  const svgRef = useRef(null);
  const isDrawingStroke = useRef(false);
  const [terrainUrl, setTerrainUrl] = useState(null);
  const terrainKey = terrainMap && terrainLayers && Object.keys(terrainLayers).filter((k) => terrainLayers[k]).join(',');
  useEffect(() => {
    let dead = false; let made = null;
    setTerrainUrl(null);
    if (!terrainKey || !terrainMap) return undefined;
    buildTerrainOverlay(terrainMap, terrainLayers).then((u) => { made = u; if (dead) { if (u) URL.revokeObjectURL(u); } else setTerrainUrl(u); }).catch(() => {});
    return () => { dead = true; if (made) URL.revokeObjectURL(made); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terrainKey, terrainMap && terrainMap.id]);
  const tapMode = placingPin || measureMode || calibrating;
  const anyDrawMode = tapMode || pencilMode;
  const vbWidth = viewBoxWidth || MAP_VIEWBOX.width;
  const vbHeight = viewBoxHeight || MAP_VIEWBOX.height;

  const toLocal = (clientX, clientY) => {
    const svg = svgRef.current;
    if (!svg) return null;
    // Worked out from the map's own layout plus the zoom/rotate/pan wrapper's
    // transform, because Safari on iPhone/iPad doesn't reliably include CSS
    // transforms in getScreenCTM — taps landed in the wrong spot whenever the
    // map was zoomed, panned or rotated, so drawn marks ended up off-screen.
    try {
      const wrap = svg.parentElement;
      const vb = svg.viewBox && svg.viewBox.baseVal;
      const W = svg.clientWidth;
      const H = svg.clientHeight;
      if (wrap && vb && vb.width && vb.height && W && H) {
        const tf = window.getComputedStyle(wrap).transform;
        let a = 1, b = 0;
        if (tf && tf !== 'none') {
          const m = new DOMMatrix(tf);
          a = m.a; b = m.b;
        }
        const sc = Math.hypot(a, b) || 1;
        const th = Math.atan2(b, a);
        const r = wrap.getBoundingClientRect();
        const dx = clientX - (r.left + r.width / 2);
        const dy = clientY - (r.top + r.height / 2);
        const ox = (dx * Math.cos(-th) - dy * Math.sin(-th)) / sc; // offset from the map's centre, in unrotated/unscaled pixels
        const oy = (dx * Math.sin(-th) + dy * Math.cos(-th)) / sc;
        const fit = Math.min(W / vb.width, H / vb.height); // preserveAspectRatio="meet"
        const x = vb.x + (ox + W / 2 - (W - vb.width * fit) / 2) / fit;
        const y = vb.y + (oy + H / 2 - (H - vb.height * fit) / 2) / fit;
        if (isFinite(x) && isFinite(y)) return { x: Math.round(x), y: Math.round(y) };
      }
    } catch (e) { /* fall back to the browser's own transform below */ }
    const screenCTM = svg.getScreenCTM();
    if (!screenCTM) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const local = pt.matrixTransform(screenCTM.inverse());
    return { x: Math.round(local.x), y: Math.round(local.y) };
  };

  // Touch-and-hold a measuring dot, then drag to move it. Holding first
  // (about a third of a second) keeps a normal tap or a map pan from
  // nudging a corner by accident.
  const [grabbedDot, setGrabbedDot] = useState(null);
  const dotHold = useRef({ timer: null, idx: null, id: null, x: 0, y: 0, moving: false });
  const clearDotHold = () => {
    if (dotHold.current.timer) clearTimeout(dotHold.current.timer);
    dotHold.current = { timer: null, idx: null, id: null, x: 0, y: 0, moving: false };
    setGrabbedDot(null);
  };
  const dotDown = (e, idx) => {
    e.stopPropagation();
    const target = e.currentTarget;
    const id = e.pointerId;
    clearDotHold();
    dotHold.current = { timer: null, idx, id, x: e.clientX, y: e.clientY, moving: false };
    dotHold.current.timer = setTimeout(() => {
      dotHold.current.moving = true;
      setGrabbedDot(idx);
      try { target.setPointerCapture(id); } catch (err) { /* ignore */ }
      if (navigator.vibrate) navigator.vibrate(15);
    }, 350);
  };
  const dotMove = (e) => {
    const h = dotHold.current;
    if (h.id !== e.pointerId) return;
    if (!h.moving) {
      // Finger moved before the hold finished: that's a pan, not a grab.
      if (Math.hypot(e.clientX - h.x, e.clientY - h.y) > 10) clearDotHold();
      return;
    }
    e.stopPropagation();
    const local = toLocal(e.clientX, e.clientY);
    if (local && onMeasurePointMove) onMeasurePointMove(h.idx, local.x, local.y);
  };
  const dotUp = (e) => {
    if (dotHold.current.id !== e.pointerId) return;
    clearDotHold();
  };

  const handleClick = (e) => {
    if (!tapMode) return;
    const local = toLocal(e.clientX, e.clientY);
    if (local) onMapTap(local.x, local.y);
  };

  // Freehand pencil — pointer events cover touch, mouse, and stylus with
  // one code path. Pointer capture keeps receiving move events even if the
  // finger drifts off the SVG mid-stroke, so the line doesn't cut out.
  // Pencil rules: the Apple Pencil (or one finger) draws. Two fingers down
  // means pinch / rotate / pan the map, so the stroke in progress is thrown
  // away and drawing pauses until all fingers lift. A palm resting on the
  // screen while the Pencil is down is ignored.
  const touchIds = useRef(new Set());
  const penDown = useRef(false);
  const blockDraw = useRef(false);
  const strokePointer = useRef(null);
  const cancelStroke = () => {
    if (isDrawingStroke.current) {
      isDrawingStroke.current = false;
      strokePointer.current = null;
      if (onFreehandCancel) onFreehandCancel();
    }
  };
  const handlePointerDown = (e) => {
    if (!pencilMode) return;
    if (e.pointerType === 'pen') {
      penDown.current = true;
      cancelStroke(); // a finger stroke that started just before the Pencil landed
    } else {
      touchIds.current.add(e.pointerId);
      if (penDown.current) return; // palm
      if (touchIds.current.size >= 2) { blockDraw.current = true; cancelStroke(); return; }
      if (blockDraw.current) return;
    }
    const local = toLocal(e.clientX, e.clientY);
    if (!local) return;
    isDrawingStroke.current = true;
    strokePointer.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (onFreehandStart) onFreehandStart();
    onFreehandPoint(local.x, local.y);
  };
  const handlePointerMove = (e) => {
    if (!pencilMode || !isDrawingStroke.current || e.pointerId !== strokePointer.current) return;
    const local = toLocal(e.clientX, e.clientY);
    if (local) onFreehandPoint(local.x, local.y);
  };
  const handlePointerUp = (e) => {
    if (e.pointerType === 'pen') penDown.current = false;
    else touchIds.current.delete(e.pointerId);
    if (touchIds.current.size === 0) blockDraw.current = false;
    if (!pencilMode || !isDrawingStroke.current || e.pointerId !== strokePointer.current) return;
    isDrawingStroke.current = false;
    strokePointer.current = null;
    onFreehandEnd();
  };

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${vbWidth} ${vbHeight}`}
      preserveAspectRatio="xMidYMid meet"
      style={{ width: '100%', height: '100%', display: 'block', background: COLORS.surface, cursor: anyDrawMode ? 'crosshair' : 'default', touchAction: pencilMode ? 'none' : 'manipulation' }}
      onClick={handleClick}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {backgroundImageUrl ? (
        <image href={backgroundImageUrl} x="0" y="0" width={vbWidth} height={vbHeight} preserveAspectRatio="none" onError={onBackgroundError} />
      ) : (
        <PlaceholderTerrainContent />
      )}
      {terrainUrl && <image href={terrainUrl} x="0" y="0" width={vbWidth} height={vbHeight} preserveAspectRatio="none" style={{ pointerEvents: 'none' }} />}

      {(liveTrails || []).map((trail, i) => (
        <React.Fragment key={i}>
        {/* Wide invisible line on top so a track is easy to tap with a finger */}
        {onTrailTap && trail.trackId && (
          <polyline
            points={trail.points.map((p) => `${p.x},${p.y}`).join(' ')}
            fill="none"
            stroke="transparent"
            strokeWidth="16"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ pointerEvents: anyDrawMode ? 'none' : 'stroke', cursor: 'pointer' }}
            onClick={(e) => { e.stopPropagation(); onTrailTap(trail.trackId); }}
          />
        )}
        <polyline
          points={trail.points.map((p) => `${p.x},${p.y}`).join(' ')}
          fill="none"
          stroke="rgba(0,0,0,0.55)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ pointerEvents: 'none' }}
        />
        <polyline
          points={trail.points.map((p) => `${p.x},${p.y}`).join(' ')}
          fill="none"
          stroke={trail.color}
          strokeWidth="3.5"
          strokeOpacity="0.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ pointerEvents: 'none' }}
        />
        </React.Fragment>
      ))}

      {(idleStops || []).map((st, i) => (
        <g
          key={`idle-${i}`}
          transform={`translate(${st.px}, ${st.py})`}
          onClick={(e) => { e.stopPropagation(); if (!anyDrawMode && onIdleTap) onIdleTap(st); }}
          style={{ cursor: anyDrawMode ? 'crosshair' : 'pointer' }}
        >
          <circle r="11" fill="rgba(245,158,11,0.3)" stroke="#F59E0B" strokeWidth="2" opacity="0.8" />
          <text textAnchor="middle" y="3" fontSize="8" fontWeight="bold" fill="#7A4A00">{st.minutes}m</text>
        </g>
      ))}

      {(linesToShow || []).map((line) => {
        const def = LINE_TYPES[line.type];
        const pointsAttr = line.points.map((p) => `${p.x},${p.y}`).join(' ');
        const strokeColor = line.color || def.color;
        const strokeW = line.strokeWidth || 3;
        return (
          <g key={line.id}>
            {/* Wide invisible stroke, just to make a thin line easy to tap on a phone */}
            <polyline
              points={pointsAttr}
              fill="none"
              stroke="transparent"
              strokeWidth={Math.max(16, strokeW + 12)}
              style={{ pointerEvents: anyDrawMode ? 'none' : 'stroke', cursor: 'pointer' }}
              onClick={(e) => { e.stopPropagation(); if (!anyDrawMode) onLineTap(line.id); }}
            />
            <polyline points={pointsAttr} fill="none" stroke={strokeColor} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" style={{ pointerEvents: 'none' }} />
          </g>
        );
      })}

      {pencilMode && (drawingStrokes || []).map((stroke, i) => stroke.length > 0 && (
        <polyline key={'ps' + i} points={stroke.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={COLORS.accent} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ pointerEvents: 'none' }} />
      ))}

      {(measureMode || pencilMode || trackingLine) && drawingPoints && drawingPoints.length > 0 && (
        <g style={{ pointerEvents: 'none' }}>
          {measureMode && areaMode && drawingPoints.length >= 3 && (
            <polygon
              points={drawingPoints.map((p) => `${p.x},${p.y}`).join(' ')}
              fill={COLORS.accent}
              fillOpacity="0.22"
              stroke={COLORS.accent}
              strokeWidth="2"
              strokeDasharray="6 4"
              strokeLinejoin="round"
            />
          )}
          <polyline
            points={drawingPoints.map((p) => `${p.x},${p.y}`).join(' ')}
            fill="none"
            stroke={COLORS.accent}
            strokeWidth="3"
            strokeDasharray={measureMode ? '6 4' : 'none'}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}
      {measureMode && drawingPoints && drawingPoints.map((p, i) => (
        <g key={'md' + i}>
          <circle cx={p.x} cy={p.y} r={grabbedDot === i ? 7 : 4} fill={COLORS.accent} stroke="#fff" strokeWidth="1.5" style={{ pointerEvents: 'none' }} />
          {/* Bigger invisible circle so a fingertip can catch the dot */}
          <circle
            cx={p.x} cy={p.y} r="16" fill="transparent"
            style={{ pointerEvents: 'all', touchAction: 'none', cursor: 'grab' }}
            onPointerDown={(e) => dotDown(e, i)}
            onPointerMove={dotMove}
            onPointerUp={dotUp}
            onPointerCancel={dotUp}
            onClick={(e) => e.stopPropagation()}
          />
        </g>
      ))}

      {calibrating && (refPoints || []).map((p, i) => (
        <g key={i} transform={`translate(${p.px}, ${p.py})`} style={{ pointerEvents: 'none' }}>
          <circle r="7" fill={COLORS.accent} stroke="#fff" strokeWidth="2" />
          <text textAnchor="middle" y="4" fontSize="10" fontWeight="bold" fill="#fff">{i + 1}</text>
        </g>
      ))}

      {(livePositions || []).map((pos) => (
        <g key={pos.name} transform={`translate(${pos.px}, ${pos.py})`} onClick={(e) => { e.stopPropagation(); if (!anyDrawMode && onLiveTap) onLiveTap(pos.name); }} style={{ cursor: anyDrawMode ? 'crosshair' : 'pointer' }}>
          {/* Unseen larger circle so the small icon is still easy to tap */}
          <circle r="13" fill="transparent" />
          <g opacity="0.7">
          <circle r="7" fill="#fff" stroke={COLORS.accent} strokeWidth="1.25" />
          {pos.iconImage ? (
            <image href={pos.iconImage} x="-6" y="-6" width="12" height="12" preserveAspectRatio="xMidYMid meet" />
          ) : (
            <text textAnchor="middle" y="3" fontSize="8">{pos.icon}</text>
          )}
          </g>
        </g>
      ))}

      {(pinsToShow || []).map((pin) => {
        const def = pinTypeDef(pin.type);
        return (
          <g
            key={pin.id}
            transform={`translate(${pin.x}, ${pin.y})`}
            onClick={(e) => { e.stopPropagation(); if (!anyDrawMode) onPinTap(pin.id); }}
            style={{ cursor: anyDrawMode ? 'crosshair' : 'pointer' }}
          >
            {/* Unseen larger circle so the small pin is still easy to tap */}
            <circle r="13" fill="transparent" />
            <g opacity="0.7">
              {!def.image && <circle r="7" fill={def.color} stroke="#fff" strokeWidth="1.25" />}
              {def.image
                ? <image href={def.image} x="-9" y="-9" width="18" height="18" />
                : def.drawn
                ? <path d={RUTS_PATH} transform="scale(0.64)" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
                : <text textAnchor="middle" y="3" fontSize="8">{def.icon}</text>}
            </g>
          </g>
        );
      })}

      {myPosition && (
        <g style={{ pointerEvents: 'none', transform: `translate(${myPosition.px}px, ${myPosition.py}px)`, transition: 'transform 1s linear' }}>
          {myPosition.angle === null || myPosition.angle === undefined ? (
            <>
              <circle r="9" fill="#4285F4" fillOpacity="0.25" />
              <circle r="6" fill="#4285F4" stroke="#fff" strokeWidth="2" />
            </>
          ) : (
            <g style={{ transform: `rotate(${myPosition.angle}deg)`, transition: 'transform 0.4s ease-out' }}>
              <path d="M0,-11 L8,9 L0,4.5 L-8,9 Z" fill="#4285F4" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
            </g>
          )}
        </g>
      )}
    </svg>
  );
}

// Shown right after tapping a spot on the map in placement mode — pick a
// type, add an optional note, and (only for Other, only for admin/foreman)
// choose whether to make it public immediately.
function MapPinForm({ type, canChoosePublic, onSubmit, onCancel }) {
  const [note, setNote] = useState('');
  const [isPublicChoice, setIsPublicChoice] = useState(false);
  const def = pinTypeDef(type);

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 150, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'flex-end' }}>
      <div className="w-full p-5" style={{ background: COLORS.bg, borderRadius: '16px 16px 0 0', border: `2px solid ${COLORS.line}`, borderBottom: 'none' }}>
        <h2 className="font-display text-lg font-bold mb-3 flex items-center gap-2">
          <span className="rounded-lg px-3 py-1.5 text-sm flex items-center gap-2" style={{ background: def.color, color: '#fff' }}>
            <PinIcon def={def} />{def.label}
          </span>
        </h2>
        {!def.alwaysPublic && (
          <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Only you will see this pin{canChoosePublic ? ' unless you make it public below.' : '.'}</p>
        )}
        <TextInput value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" className="w-full mb-3" />
        {!def.alwaysPublic && canChoosePublic && (
          <label className="flex items-center gap-2 text-sm mb-3">
            <input type="checkbox" checked={isPublicChoice} onChange={(e) => setIsPublicChoice(e.target.checked)} />
            Make this pin public — everyone will see it
          </label>
        )}
        <div className="flex gap-2">
          <Btn onClick={() => onSubmit(type, note, isPublicChoice)}>Drop pin</Btn>
          <Btn variant="ghost" onClick={onCancel}>Cancel</Btn>
        </div>
      </div>
    </div>
  );
}

// Shown on a long-press of the pin button — pick which type the NEXT pin
// dropped will use, without arming placement mode. Reusing this same grid
// pattern rather than the old inline one inside MapPinForm, since the type
// choice now happens ahead of time instead of at drop time.
function PinTypePicker({ selected, onChoose, onClose, canEditIcon, onEdit }) {
  // Tap picks a type; press and hold changes its icon.
  const timer = useRef(null);
  const held = useRef(false);
  const stop = () => { if (timer.current) clearTimeout(timer.current); };
  const start = (key) => {
    held.current = false;
    stop();
    if (!canEditIcon(key)) return;
    timer.current = setTimeout(() => { held.current = true; onEdit(key); }, 500);
  };
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 150, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'flex-end' }} onClick={onClose}>
      <div className="w-full p-5" style={{ background: COLORS.bg, borderRadius: '16px 16px 0 0', border: `2px solid ${COLORS.line}`, borderBottom: 'none' }} onClick={(e) => e.stopPropagation()}>
        <h2 className="font-display text-lg font-bold mb-1">Pin type</h2>
        <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>Press and hold a pin to change its icon.</p>
        <div className="grid grid-cols-2 gap-2" style={{ maxHeight: '55vh', overflowY: 'auto' }}>
          {Object.entries(PIN_TYPES).map(([key, def]) => (
            <button
              key={key}
              onClick={() => { if (held.current) { held.current = false; return; } onChoose(key); onClose(); }}
              onPointerDown={() => start(key)}
              onPointerUp={stop}
              onPointerLeave={stop}
              onPointerCancel={stop}
              onContextMenu={(e) => e.preventDefault()}
              className="rounded-lg px-3 py-3 text-sm font-semibold flex items-center justify-center gap-2"
              style={{ WebkitUserSelect: 'none', userSelect: 'none', WebkitTouchCallout: 'none', background: selected === key ? def.color : COLORS.surfaceRaised, color: selected === key ? '#fff' : COLORS.ink, border: `1px solid ${COLORS.line}` }}
            >
              <PinIcon def={def} />{def.label}
            </button>
          ))}
          <button onClick={() => onEdit(null)} className="rounded-lg px-3 py-3 text-sm font-semibold" style={{ color: COLORS.accent, border: `1px dashed ${COLORS.line}` }}>+ New pin type</button>
        </div>
      </div>
    </div>
  );
}

// "Send this pin/line to an employee" — they get a private copy and a notification.
function ShareWithEmployee({ names, what, onShare }) {
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState('');
  const [sent, setSent] = useState('');
  const [busy, setBusy] = useState(false);
  if (!onShare || !names || names.length === 0) return null;
  if (sent) return <p className="text-xs mb-3" style={{ color: COLORS.accent }}>✓ Sent to {sent}. It clears off their map after {SHARE_DAYS} days.</p>;
  if (!open) {
    return <button onClick={() => setOpen(true)} className="text-xs underline mb-3 block" style={{ color: COLORS.accent }}>📤 Send this {what} to an employee</button>;
  }
  return (
    <div className="rounded-lg p-3 mb-3" style={{ background: COLORS.surfaceRaised }}>
      <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Only they will see it on their map. It clears after {SHARE_DAYS} days.</p>
      <select value={to} onChange={(e) => setTo(e.target.value)} className="w-full rounded-lg px-3 py-2 text-sm mb-2" style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}>
        <option value="">Pick an employee…</option>
        {names.map((n) => <option key={n} value={n}>{n}</option>)}
      </select>
      <div className="flex gap-2">
        <Btn onClick={async () => { if (!to || busy) return; setBusy(true); try { await onShare(to); setSent(to); } catch (e) { window.alert("Couldn't send that. Check your signal and try again."); } setBusy(false); }}>{busy ? 'Sending…' : 'Send'}</Btn>
        <Btn variant="ghost" onClick={() => setOpen(false)}>Cancel</Btn>
      </div>
    </div>
  );
}

// Shown when tapping an existing pin — view its details, and if allowed,
// delete it or (for Other pins, admin/foreman only) flip its visibility.
function MapPinDetail({ pin, canManage, canTogglePublic, shareNames, onShare, onDelete, onSetPublic, onClose }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const def = pinTypeDef(pin.type);

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 150, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'flex-end' }}>
      <div className="w-full p-5" style={{ background: COLORS.bg, borderRadius: '16px 16px 0 0', border: `2px solid ${COLORS.line}`, borderBottom: 'none' }}>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-lg font-bold flex items-center gap-2"><PinIcon def={def} />{def.label}</h2>
          <button onClick={onClose} className="text-2xl" style={{ color: COLORS.inkDim }}>✕</button>
        </div>
        {pin.note && <p className="text-sm mb-3">{pin.note}</p>}
        <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>
          {pin.addedBy} · {fmtDate(pin.time)} · {def.alwaysPublic ? 'Public' : (pin.isPublic ? 'Public' : 'Private')}
        </p>

        {canTogglePublic && !def.alwaysPublic && (
          <button onClick={() => onSetPublic(!pin.isPublic)} className="text-xs underline mb-3 block" style={{ color: COLORS.accent }}>
            {pin.isPublic ? 'Make private' : 'Make public'}
          </button>
        )}

        <ShareWithEmployee names={shareNames} what="pin" onShare={onShare} />

        {canManage && (
          confirmDelete ? (
            <div className="rounded-lg p-3" style={{ background: COLORS.surfaceRaised }}>
              <p className="text-sm mb-2" style={{ color: COLORS.inkDim }}>Delete this pin? This can't be undone.</p>
              <div className="flex gap-2">
                <Btn variant="danger" onClick={onDelete}>Yes, delete it</Btn>
                <Btn variant="ghost" onClick={() => setConfirmDelete(false)}>Cancel</Btn>
              </div>
            </div>
          ) : (
            <button onClick={() => setConfirmDelete(true)} className="text-xs underline" style={{ color: '#E07A5F' }}>Delete this pin</button>
          )
        )}
      </div>
    </div>
  );
}


// Shown after finishing a line (tapping "Done" while drawing) — pick a
// type, add an optional note, and (only for Other, only for admin/foreman)
// choose whether to make it public immediately. Mirrors MapPinForm.
function MapLineForm({ canChoosePublic, onSubmit, onCancel }) {
  const [type, setType] = useState('road');
  const [note, setNote] = useState('');
  const [isPublicChoice, setIsPublicChoice] = useState(false);
  const [customColor, setCustomColor] = useState(null); // null = use the type's own color
  const [strokeWidth, setStrokeWidth] = useState(3);
  const effectiveColor = customColor || LINE_TYPES[type].color;

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 150, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'flex-end' }}>
      <div className="w-full p-5" style={{ background: COLORS.bg, borderRadius: '16px 16px 0 0', border: `2px solid ${COLORS.line}`, borderBottom: 'none', maxHeight: '85vh', overflowY: 'auto' }}>
        <h2 className="font-display text-lg font-bold mb-3">Save this line</h2>
        <div className="grid grid-cols-2 gap-2 mb-3">
          {Object.entries(LINE_TYPES).map(([key, def]) => (
            <button
              key={key}
              onClick={() => setType(key)}
              className="rounded-lg px-3 py-3 text-sm font-semibold flex items-center justify-center gap-2"
              style={{ background: type === key ? def.color : COLORS.surfaceRaised, color: type === key ? '#fff' : COLORS.ink, border: `1px solid ${COLORS.line}` }}
            >
              <span style={{ display: 'inline-block', width: 16, height: 3, background: type === key ? '#fff' : def.color, borderRadius: 2 }} />
              {def.label}
            </button>
          ))}
        </div>

        <p className="text-xs font-semibold mb-1" style={{ color: COLORS.inkDim }}>Color</p>
        <div className="flex items-center gap-2 mb-3">
          <label className="rounded-lg overflow-hidden flex-shrink-0" style={{ width: 36, height: 36, border: `1px solid ${COLORS.line}` }}>
            <input
              type="color"
              value={effectiveColor}
              onChange={(e) => setCustomColor(e.target.value)}
              style={{ width: 48, height: 48, transform: 'translate(-6px, -6px)', border: 'none', padding: 0, cursor: 'pointer' }}
            />
          </label>
          <p className="text-xs flex-1" style={{ color: COLORS.inkDim }}>
            {customColor ? 'Custom color' : `Using ${LINE_TYPES[type].label}'s color — tap the swatch to override`}
          </p>
          {customColor && (
            <button onClick={() => setCustomColor(null)} className="text-xs underline flex-shrink-0" style={{ color: COLORS.accent }}>Reset</button>
          )}
        </div>

        <p className="text-xs font-semibold mb-1" style={{ color: COLORS.inkDim }}>Thickness</p>
        <div className="flex gap-2 mb-3">
          {[{ label: 'Thin', w: 2 }, { label: 'Medium', w: 3 }, { label: 'Thick', w: 6 }].map((opt) => (
            <button
              key={opt.w}
              onClick={() => setStrokeWidth(opt.w)}
              className="flex-1 rounded-lg py-2 flex flex-col items-center justify-center gap-1.5"
              style={{ background: strokeWidth === opt.w ? COLORS.accent : COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}
            >
              <span style={{ display: 'block', width: 28, height: opt.w, background: strokeWidth === opt.w ? '#fff' : effectiveColor, borderRadius: 3 }} />
              <span className="text-xs font-semibold" style={{ color: strokeWidth === opt.w ? '#fff' : COLORS.ink }}>{opt.label}</span>
            </button>
          ))}
        </div>

        {!LINE_TYPES[type].alwaysPublic && (
          <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Only you will see this line{canChoosePublic ? ' unless you make it public below.' : '.'}</p>
        )}
        <TextInput value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" className="w-full mb-3" />
        {!LINE_TYPES[type].alwaysPublic && canChoosePublic && (
          <label className="flex items-center gap-2 text-sm mb-3">
            <input type="checkbox" checked={isPublicChoice} onChange={(e) => setIsPublicChoice(e.target.checked)} />
            Make this line public — everyone will see it
          </label>
        )}
        <div className="flex gap-2">
          <Btn onClick={() => onSubmit(type, note, isPublicChoice, customColor, strokeWidth)}>Save line</Btn>
          <Btn variant="ghost" onClick={onCancel}>Cancel</Btn>
        </div>
      </div>
    </div>
  );
}

// Shown when tapping an existing line — view its details, and if allowed,
// delete it or (for Other lines, admin/foreman only) flip its visibility.
// Mirrors MapPinDetail.
function MapLineDetail({ line, map, unit, canManage, canTogglePublic, shareNames, onShare, onDelete, onSetPublic, onClose }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const def = LINE_TYPES[line.type];
  const isLatLngLine = line.points && line.points.length > 0 && typeof line.points[0].lat === 'number';
  const realLen = isLatLngLine ? haversineLineLength(line.points, unit) : realLineLength(map, line.points, unit);

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 150, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'flex-end' }}>
      <div className="w-full p-5" style={{ background: COLORS.bg, borderRadius: '16px 16px 0 0', border: `2px solid ${COLORS.line}`, borderBottom: 'none' }}>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <span style={{ display: 'inline-block', width: 20, height: Math.max(4, line.strokeWidth || 3), background: line.color || def.color, borderRadius: 2 }} />
            {def.label}
          </h2>
          <button onClick={onClose} className="text-2xl" style={{ color: COLORS.inkDim }}>✕</button>
        </div>
        {line.note && <p className="text-sm mb-3">{line.note}</p>}
        <p className="text-xs mb-1" style={{ color: COLORS.accent }}>
          📏 {realLen !== null
            ? `${realLen.toFixed(0)} ${unit === 'feet' ? 'ft' : 'm'}`
            : `${(typeof line.length === 'number' ? line.length : lineLength(line.points)).toFixed(0)} map units (calibrate this map for real measurements)`}
        </p>
        <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>
          {line.addedBy} · {fmtDate(line.time)} · {def.alwaysPublic ? 'Public' : (line.isPublic ? 'Public' : 'Private')}
        </p>

        {canTogglePublic && !def.alwaysPublic && (
          <button onClick={() => onSetPublic(!line.isPublic)} className="text-xs underline mb-3 block" style={{ color: COLORS.accent }}>
            {line.isPublic ? 'Make private' : 'Make public'}
          </button>
        )}

        <ShareWithEmployee names={shareNames} what="line" onShare={onShare} />

        {canManage && (
          confirmDelete ? (
            <div className="rounded-lg p-3" style={{ background: COLORS.surfaceRaised }}>
              <p className="text-sm mb-2" style={{ color: COLORS.inkDim }}>Delete this line? This can't be undone.</p>
              <div className="flex gap-2">
                <Btn variant="danger" onClick={onDelete}>Yes, delete it</Btn>
                <Btn variant="ghost" onClick={() => setConfirmDelete(false)}>Cancel</Btn>
              </div>
            </div>
          ) : (
            <button onClick={() => setConfirmDelete(true)} className="text-xs underline" style={{ color: '#E07A5F' }}>Delete this line</button>
          )
        )}
      </div>
    </div>
  );
}


// Admin/foreman-only — add a new map, toggle any map public/private, pick
// which public map is the default, and delete a map. Real file upload
// comes in a later stage; this manages the metadata/visibility layer.
// Google Maps JS API key — safe to embed client-side (unlike the Samsara
// token), since Google Maps keys are designed for this and get restricted
// by HTTP referrer in the Cloud Console rather than by keeping them
// secret. Leave blank until one exists; the screen shows a friendly
// placeholder instead of trying to load anything broken.
const GOOGLE_MAPS_API_KEY = 'AIzaSyDQfkvpeYVkJEVAsC4KxRzWIAIKHQp3JiQ';
// Optional custom Map ID from Cloud Console, for styling control. Advanced
// Markers work fine with the default 'DEMO_MAP_ID' for now.
const GOOGLE_MAPS_MAP_ID = 'DEMO_MAP_ID';

// Small "Find unit" dropdown (search box + list) used on the Highway Map.
// units: [{name, lat, lng}]. Calls onPick(unit) when one is chosen.
function FindUnitDropdown({ units, onPick, style }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  if (!units || units.length === 0) return null;
  const q = query.trim().toLowerCase();
  const filtered = units.filter((u) => u.name.toLowerCase().includes(q));
  return (
    <div style={{ position: 'absolute', zIndex: 6, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', ...style }}>
      <button
        onClick={() => setOpen((o) => !o)}
        style={{
          height: 40, padding: '0 12px', borderRadius: 10, background: 'rgba(255,255,255,0.95)',
          border: `2px solid ${open ? COLORS.accent : '#333'}`, boxShadow: '0 1px 4px rgba(0,0,0,0.35)',
          fontWeight: 600, fontSize: 14, color: '#222', display: 'flex', alignItems: 'center', gap: 6,
        }}
      >
        🔍 Find unit {open ? '▴' : '▾'}
      </button>
      {open && (
        <div style={{ marginTop: 6, width: 220, background: '#fff', border: '2px solid #333', borderRadius: 10, boxShadow: '0 2px 8px rgba(0,0,0,0.4)', overflow: 'hidden' }}>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a unit number…"
            style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', fontSize: 16, border: 'none', borderBottom: '1px solid #ccc', outline: 'none', color: '#222' }}
          />
          <div style={{ maxHeight: 220, overflowY: 'auto' }}>
            {filtered.map((u) => (
              <button
                key={u.name}
                onClick={() => { onPick(u); setOpen(false); setQuery(''); }}
                style={{ display: 'block', width: '100%', textAlign: 'left', padding: '10px 12px', fontSize: 15, background: '#fff', color: '#222', border: 'none', borderBottom: '1px solid #eee' }}
              >
                {u.name}
              </button>
            ))}
            {filtered.length === 0 && <div style={{ padding: '10px 12px', fontSize: 14, color: '#777' }}>No matching unit</div>}
          </div>
        </div>
      )}
    </div>
  );
}

// Real interactive Google Maps view — admin-managed known site pins (mill,
// cutblocks, fuel depot, etc.) plus live machine position markers, icon
// chosen per machine type via MACHINE_ICONS. Loads the Maps JS API script
// itself, once, the first time this screen is visited.

// ---- Terrain overlays (shaded hills, slope colours, contour lines) ----
// Tiles live in /terrain/<region>/<layer>/z/x/y.png; made from NRCan elevation data.
const TERRAIN_REGIONS = [
  { id: 'lacrete', bounds: [-117.5, 57.95, -116.3, 58.55] },
  { id: 'slwab', bounds: [-115.7, 54.9, -113.2, 56.35] },
];
const TERRAIN_LAYERS = {
  hillshade: { label: 'Shaded hills', min: 8, max: 12 },
  slope: { label: 'Slope colours', min: 8, max: 12 },
  contours: { label: 'Contour lines', min: 10, max: 13 },
};
function terrainTileUrl(layer, z, x, y) {
  const L = TERRAIN_LAYERS[layer];
  const n = Math.pow(2, z);
  const lon = (x + 0.5) / n * 360 - 180;
  const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + 0.5) / n))) * 180 / Math.PI;
  const r = TERRAIN_REGIONS.find((q) => lon >= q.bounds[0] && lon <= q.bounds[2] && lat >= q.bounds[1] && lat <= q.bounds[3]);
  if (!r) return null;
  return 'terrain/' + r.id + '/' + layer + '/' + z + '/' + x + '/' + y + '.png';
}
// A Google Maps tile layer that also stretches the last real zoom level when you zoom in further.
function makeTerrainMapType(layer) {
  const L = TERRAIN_LAYERS[layer];
  return {
    tileSize: new google.maps.Size(256, 256),
    getTile: (c, z, doc) => {
      const el = doc.createElement('div');
      el.style.width = '256px'; el.style.height = '256px'; el.style.overflow = 'hidden'; el.style.position = 'relative';
      if (z < L.min) return el;
      const dz = Math.max(0, z - L.max);
      if (dz > 4) return el;
      const f = 1 << dz;
      const px = c.x >> dz, py = c.y >> dz;
      const url = terrainTileUrl(layer, z - dz, px, py);
      if (!url) return el;
      const img = doc.createElement('img');
      img.src = url;
      img.style.position = 'absolute';
      img.style.width = (256 * f) + 'px'; img.style.height = (256 * f) + 'px';
      img.style.left = (-(c.x - (px << dz)) * 256) + 'px';
      img.style.top = (-(c.y - (py << dz)) * 256) + 'px';
      img.style.imageRendering = dz > 0 ? 'auto' : 'auto';
      img.onerror = () => { img.remove(); };
      el.appendChild(img);
      return el;
    },
    releaseTile: () => {},
    name: layer,
  };
}

// Paints the terrain tiles onto a picture the same size as a calibrated PDF map,
// so shaded hills / slope colours / contours line up with the map. Returns a blob URL.
async function buildTerrainOverlay(map, layers) {
  const W = map.imageWidth, H = map.imageHeight;
  const sc = Math.min(1, 2200 / Math.max(W, H));
  const ow = Math.max(2, Math.round(W * sc)), oh = Math.max(2, Math.round(H * sc));
  const STEP = 16;
  const gx = Math.ceil(ow / STEP) + 1, gy = Math.ceil(oh / STEP) + 1;
  const lat = new Float64Array(gx * gy), lng = new Float64Array(gx * gy);
  for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) {
    const g = pixelToLatLng(map, (i * STEP) / sc, (j * STEP) / sc);
    if (!g) return null;
    lat[j * gx + i] = g.lat; lng[j * gx + i] = g.lng;
  }
  // Ground size of one output pixel, to pick the tile zoom.
  const cLat = lat[Math.floor(gy / 2) * gx + Math.floor(gx / 2)];
  const mPerPx = haversineMeters(lat[0], lng[0], lat[gx - 1], lng[gx - 1]) / Math.max(1, Math.min((gx - 1) * STEP, ow));
  const zWanted = Math.round(Math.log2(156543.03 * Math.cos(cLat * Math.PI / 180) / Math.max(0.5, mPerPx)));
  const out = new Uint8ClampedArray(ow * oh * 4);
  const order = ['hillshade', 'slope', 'contours'].filter((k) => layers[k]);
  for (const k of order) {
    const L = TERRAIN_LAYERS[k];
    const z = Math.max(L.min, Math.min(L.max, zWanted));
    const n = Math.pow(2, z);
    const need = new Map();
    const merc = (la, lo) => ({ x: (lo + 180) / 360 * n, y: (1 - Math.asinh(Math.tan(la * Math.PI / 180)) / Math.PI) / 2 * n });
    for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) {
      const m = merc(lat[j * gx + i], lng[j * gx + i]);
      for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) {
        const tx = Math.floor(m.x) + dx, ty = Math.floor(m.y) + dy;
        const key = tx + '/' + ty;
        if (!need.has(key)) { const u = terrainTileUrl(k, z, tx, ty); if (u) need.set(key, u); }
      }
    }
    const tiles = new Map();
    const keys = [...need.keys()];
    let qi = 0;
    const worker = async () => {
      while (qi < keys.length) {
        const key = keys[qi++];
        try {
          const img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = need.get(key); });
          const c = document.createElement('canvas'); c.width = 256; c.height = 256;
          const cx = c.getContext('2d'); cx.drawImage(img, 0, 0);
          tiles.set(key, cx.getImageData(0, 0, 256, 256).data);
        } catch (e) { /* tile not there: leave transparent */ }
      }
    };
    await Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]);
    if (tiles.size === 0) continue;
    for (let oy = 0; oy < oh; oy++) {
      const fj = oy / STEP, j0 = Math.min(gy - 2, Math.floor(fj)), tj = fj - j0;
      for (let ox = 0; ox < ow; ox++) {
        const fi = ox / STEP, i0 = Math.min(gx - 2, Math.floor(fi)), ti = fi - i0;
        const a = j0 * gx + i0, b = a + 1, c2 = a + gx, d = c2 + 1;
        const la = (lat[a] * (1 - ti) + lat[b] * ti) * (1 - tj) + (lat[c2] * (1 - ti) + lat[d] * ti) * tj;
        const lo = (lng[a] * (1 - ti) + lng[b] * ti) * (1 - tj) + (lng[c2] * (1 - ti) + lng[d] * ti) * tj;
        const mx = (lo + 180) / 360 * n, my = (1 - Math.asinh(Math.tan(la * Math.PI / 180)) / Math.PI) / 2 * n;
        const tx = Math.floor(mx), ty = Math.floor(my);
        const px = (mx - tx) * 256 - 0.5, py = (my - ty) * 256 - 0.5;
        const x0 = Math.floor(px), y0 = Math.floor(py), fx = px - x0, fy = py - y0;
        let r = 0, g = 0, bl = 0, al = 0;
        for (let q = 0; q < 4; q++) {
          const xx = x0 + (q & 1), yy = y0 + (q >> 1);
          const w = ((q & 1) ? fx : 1 - fx) * ((q >> 1) ? fy : 1 - fy);
          let ttx = tx, tty = ty, ix = xx, iy = yy;
          if (ix < 0) { ttx--; ix += 256; } else if (ix > 255) { ttx++; ix -= 256; }
          if (iy < 0) { tty--; iy += 256; } else if (iy > 255) { tty++; iy -= 256; }
          const data = tiles.get(ttx + '/' + tty);
          if (!data) continue;
          const o = (iy * 256 + ix) * 4, pa = data[o + 3] / 255 * w;
          r += data[o] * pa; g += data[o + 1] * pa; bl += data[o + 2] * pa; al += pa;
        }
        if (al <= 0.003) continue;
        const sr = r / al, sg = g / al, sb = bl / al;
        const o2 = (oy * ow + ox) * 4, da = out[o2 + 3] / 255;
        const oa = al + da * (1 - al);
        out[o2] = (sr * al + out[o2] * da * (1 - al)) / oa;
        out[o2 + 1] = (sg * al + out[o2 + 1] * da * (1 - al)) / oa;
        out[o2 + 2] = (sb * al + out[o2 + 2] * da * (1 - al)) / oa;
        out[o2 + 3] = oa * 255;
      }
    }
  }
  const cv = document.createElement('canvas'); cv.width = ow; cv.height = oh;
  cv.getContext('2d').putImageData(new ImageData(out, ow, oh), 0, 0);
  return await new Promise((res) => cv.toBlob((b) => res(b ? URL.createObjectURL(b) : null), 'image/png'));
}
const TERRAIN_SLOPE_LEGEND = [['#FFEB3B', '5–10°'], ['#FF9800', '10–15°'], ['#E53935', '15–25°'], ['#7B1FA2', 'over 25°']];

const HighwayMap = React.forwardRef(function HighwayMap({ canUseTerrain, knownLocations, machinePositions, openTracks, placingPin, myLocation, savedLines, liveTrackPoints, pickingDestination, onPickDestination, directionsDestination, onRouteCalculated, onMapClick, onLocationTap, onMachineTap, onLineTap, following, onFollowStop }, ref) {
  const onFollowStopRef = useRef(onFollowStop);
  useEffect(() => { onFollowStopRef.current = onFollowStop; }, [onFollowStop]);
  const mapDivRef = useRef(null);
  const mapObjRef = useRef(null);
  const markersRef = useRef([]);
  const myLocationMarkerRef = useRef(null);
  const polylinesRef = useRef([]);
  const savedLinesRef = useRef([]);
  const liveTrackRef = useRef(null);
  const directionsServiceRef = useRef(null);
  const directionsRendererRef = useRef(null);
  const [apiReady, setApiReady] = useState(!!(window.google && window.google.maps && window.google.maps.marker));
  const [loadFailed, setLoadFailed] = useState(false);
  // Admin only, and always starts switched off, so nothing downloads unless asked for.
  const [terrainOn, setTerrainOn] = useState({});
  const [terrainOpen, setTerrainOpen] = useState(false);
  const terrainTypesRef = useRef({});
  useEffect(() => {
    if (!apiReady || !mapObjRef.current) return;
    const order = ['hillshade', 'slope', 'contours'];
    const list = mapObjRef.current.overlayMapTypes;
    list.clear();
    order.forEach((k) => {
      if (!terrainOn[k]) return;
      if (!terrainTypesRef.current[k]) terrainTypesRef.current[k] = makeTerrainMapType(k);
      list.push(terrainTypesRef.current[k]);
    });
  }, [terrainOn, apiReady]);

  // Land grid + landowners. Admin only (uses the same flag as Terrain). Alberta quarter sections come from the
  // Government of Alberta (Open Government Licence); owners are typed in by hand and saved at landowners/{key}.
  const [landOn, setLandOn] = useState(false);
  const [landOwners, setLandOwners] = useState({});
  const [landShapes, setLandShapes] = useState([]);
  const [landNote, setLandNote] = useState('');
  const [landEdit, setLandEdit] = useState(null);
  const landCacheRef = useRef({});
  const landFetchedRef = useRef(null);
  const landPolysRef = useRef([]);
  const landLabelsRef = useRef([]);
  useEffect(() => {
    if (!canUseTerrain || !landOn) return;
    const ref = firebase.database().ref('landowners');
    const cb = ref.on('value', (snap) => setLandOwners(snap.val() || {}));
    return () => ref.off('value', cb);
  }, [canUseTerrain, landOn]);
  useEffect(() => {
    if (!canUseTerrain || !landOn || !apiReady || !mapObjRef.current) return;
    const map = mapObjRef.current;
    let timer = null;
    let dead = false;
    const SERVICE = 'https://geospatial.alberta.ca/titan/rest/services/ags_apps/ags_apps_alberta_township_system/MapServer/2/query';
    const ringOf = (arr) => (arr || []).filter((c) => c && c.length >= 2).map((c) => ({ lat: c[1], lng: c[0] }));
    const fetchLand = async () => {
      const b = map.getBounds();
      if (!b) return;
      const ne = b.getNorthEast(), sw = b.getSouthWest();
      const s0 = sw.lat(), w0 = sw.lng(), n0 = ne.lat(), e0 = ne.lng();
      if (n0 - s0 > 0.12) { setLandNote('Zoom in to see the land grid'); return; }
      setLandNote('');
      const f = landFetchedRef.current;
      if (f && s0 > f[0] && w0 > f[1] && n0 < f[2] && e0 < f[3]) return;
      const padLat = (n0 - s0) * 0.75, padLng = (e0 - w0) * 0.75;
      const params = new URLSearchParams({
        f: 'geojson', where: '1=1', geometry: [w0 - padLng, s0 - padLat, e0 + padLng, n0 + padLat].join(','),
        geometryType: 'esriGeometryEnvelope', inSR: '4326', outSR: '4326', spatialRel: 'esriSpatialRelIntersects',
        outFields: 'TWP,RGE,M,SEC,QS,RA', returnGeometry: 'true', resultRecordCount: '1000',
      });
      let data = null;
      try { const r = await fetch(SERVICE + '?' + params.toString()); data = await r.json(); } catch (e) { data = null; }
      if (dead) return;
      if (!data || !Array.isArray(data.features)) { setLandNote("Couldn't load the land grid. Check your signal."); return; }
      const cache = landCacheRef.current;
      if (Object.keys(cache).length > 1500) landCacheRef.current = {};
      let added = false;
      data.features.forEach((ft) => {
        const p = ft.properties || {};
        const g = ft.geometry || {};
        const qs = String(p.QS || '').trim();
        const ra = String(p.RA || '').trim();
        if (!qs || (ra && ra !== '0')) return;
        const sec = parseInt(p.SEC, 10), twp = parseInt(p.TWP, 10), rge = parseInt(p.RGE, 10), mer = parseInt(p.M, 10);
        if ([sec, twp, rge, mer].some((n) => isNaN(n))) return;
        const key = `${qs}-${sec}-${twp}-${rge}-W${mer}`;
        if (landCacheRef.current[key]) return;
        let rings = [];
        if (g.type === 'Polygon') rings = [ringOf(g.coordinates && g.coordinates[0])];
        else if (g.type === 'MultiPolygon') rings = (g.coordinates || []).map((poly) => ringOf(poly && poly[0]));
        rings = rings.filter((r) => r.length > 2);
        if (!rings.length) return;
        landCacheRef.current[key] = { key, label: `${qs} ${sec}-${twp}-${rge}-W${mer}`, rings };
        added = true;
      });
      landFetchedRef.current = [s0 - padLat * 0.5, w0 - padLng * 0.5, n0 + padLat * 0.5, e0 + padLng * 0.5];
      if (added) setLandShapes(Object.values(landCacheRef.current));
      if (!data.features.length) setLandNote('No land grid here');
    };
    const queue = () => { clearTimeout(timer); timer = setTimeout(fetchLand, 400); };
    const l = map.addListener('idle', queue);
    queue();
    return () => { dead = true; clearTimeout(timer); google.maps.event.removeListener(l); };
  }, [canUseTerrain, landOn, apiReady]);
  useEffect(() => {
    landPolysRef.current.forEach((pg) => pg.setMap(null));
    landPolysRef.current = [];
    landLabelsRef.current.forEach((m) => { m.map = null; });
    landLabelsRef.current = [];
    if (!canUseTerrain || !landOn || !apiReady || !mapObjRef.current) return;
    const open = (shape) => { const o = landOwners[shape.key] || {}; setLandEdit({ key: shape.key, label: shape.label, name: o.name || '', phone: o.phone || '', notes: o.notes || '' }); };
    landShapes.forEach((shape) => {
      const owner = landOwners[shape.key];
      shape.rings.forEach((ring) => {
        const pg = new google.maps.Polygon({
          map: mapObjRef.current, paths: ring, strokeColor: '#ffffff', strokeOpacity: 0.75, strokeWeight: 1,
          fillColor: owner ? '#D6A833' : '#ffffff', fillOpacity: owner ? 0.27 : 0.03, clickable: true,
        });
        pg.addListener('click', () => open(shape));
        landPolysRef.current.push(pg);
      });
      if (owner && owner.name) {
        const ring = shape.rings[0];
        const lat = ring.reduce((a, c) => a + c.lat, 0) / ring.length;
        const lng = ring.reduce((a, c) => a + c.lng, 0) / ring.length;
        const el = document.createElement('div');
        el.textContent = owner.name;
        el.style.cssText = 'background:rgba(0,0,0,.65);color:#fff;font-size:11px;font-weight:600;padding:2px 6px;border-radius:6px;white-space:nowrap;max-width:140px;overflow:hidden;text-overflow:ellipsis';
        const m = new google.maps.marker.AdvancedMarkerElement({ map: mapObjRef.current, position: { lat, lng }, content: el, title: owner.name });
        m.addListener('click', () => open(shape));
        landLabelsRef.current.push(m);
      }
    });
  }, [landShapes, landOwners, landOn, apiReady, canUseTerrain]);
  const saveLandOwner = async () => {
    if (!landEdit) return;
    const v = { name: landEdit.name.trim(), phone: landEdit.phone.trim(), notes: landEdit.notes.trim() };
    const ref = firebase.database().ref('landowners/' + landEdit.key);
    try { await (v.name || v.phone || v.notes ? ref.set(v) : ref.remove()); setLandEdit(null); }
    catch (e) { alert("Couldn't save that. Check your signal and try again."); }
  };

  // Refs for the callback props, so the map's click listener (attached
  // once) always reads the latest values instead of closing over stale
  // ones from whichever render first attached it.
  const placingPinRef = useRef(placingPin);
  useEffect(() => { placingPinRef.current = placingPin; }, [placingPin]);
  const onMapClickRef = useRef(onMapClick);
  useEffect(() => { onMapClickRef.current = onMapClick; }, [onMapClick]);
  const onLocationTapRef = useRef(onLocationTap);
  useEffect(() => { onLocationTapRef.current = onLocationTap; }, [onLocationTap]);
  const onMachineTapRef = useRef(onMachineTap);
  useEffect(() => { onMachineTapRef.current = onMachineTap; }, [onMachineTap]);
  const pickingDestinationRef = useRef(pickingDestination);
  useEffect(() => { pickingDestinationRef.current = pickingDestination; }, [pickingDestination]);
  const onPickDestinationRef = useRef(onPickDestination);
  useEffect(() => { onPickDestinationRef.current = onPickDestination; }, [onPickDestination]);

  useEffect(() => {
    if (apiReady || !GOOGLE_MAPS_API_KEY) return;
    if (document.getElementById('gmaps-script')) return; // already injected by an earlier visit to this screen
    const script = document.createElement('script');
    script.id = 'gmaps-script';
    script.crossOrigin = 'anonymous';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}&libraries=marker&v=weekly&callback=__onGoogleMapsReady`;
    script.async = true;
    window.__onGoogleMapsReady = () => setApiReady(true);
    script.onerror = () => setLoadFailed(true);
    document.head.appendChild(script);
  }, [apiReady]);

  useEffect(() => {
    if (!apiReady || !mapDivRef.current || mapObjRef.current) return;
    // Centers on the first known location if there is one, otherwise a
    // wide, zoomed-out default so an empty map doesn't look broken.
    const center = knownLocations.length > 0
      ? { lat: knownLocations[0].lat, lng: knownLocations[0].lng }
      : { lat: 55.0, lng: -115.0 };
    mapObjRef.current = new google.maps.Map(mapDivRef.current, {
      center,
      zoom: knownLocations.length > 0 ? 10 : 6,
      mapId: GOOGLE_MAPS_MAP_ID,
    });
    // A drag by the user ends follow mode (programmatic panTo doesn't fire this).
    mapObjRef.current.addListener('dragstart', () => { if (onFollowStopRef.current) onFollowStopRef.current(); });
    mapObjRef.current.addListener('click', (e) => {
      if (pickingDestinationRef.current) { onPickDestinationRef.current(e.latLng.lat(), e.latLng.lng()); return; }
      if (placingPinRef.current) onMapClickRef.current(e.latLng.lat(), e.latLng.lng());
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiReady]);

  useEffect(() => {
    if (!apiReady || !mapObjRef.current) return;
    markersRef.current.forEach((m) => { m.map = null; });
    markersRef.current = [];
    const { AdvancedMarkerElement, PinElement } = google.maps.marker;

    knownLocations.forEach((loc) => {
      const pin = new PinElement({ background: '#7FA37E', borderColor: '#1B1F19', glyphColor: '#1B1F19', scale: 0.7 });
      pin.element.style.opacity = '0.75';
      const marker = new AdvancedMarkerElement({
        map: mapObjRef.current,
        position: { lat: loc.lat, lng: loc.lng },
        title: loc.name,
        content: pin.element,
      });
      marker.addListener('click', () => onLocationTapRef.current(loc.id));
      markersRef.current.push(marker);
    });

    // Live fleet icons — every machine Samsara reports a position for,
    // shown all the time regardless of whether anyone's currently clocked
    // into it. Tapping reports the machine name; the parent looks up
    // whether it's currently on an open shift to show who's driving it.
    machinePositions.forEach((pos) => {
      let content;
      if (pos.iconImage) {
        content = document.createElement('div');
        content.style.width = '24px';
        content.style.lineHeight = '0';
        content.style.filter = 'drop-shadow(0 1px 2px rgba(0,0,0,0.7))';
        const img = document.createElement('img');
        img.src = pos.iconImage;
        img.style.width = '100%';
        img.style.display = 'block';
        content.appendChild(img);
      } else if (pos.iconSvg) {
        content = document.createElement('div');
        content.style.width = '22px';
        content.style.height = '22px';
        content.style.borderRadius = '50%';
        content.style.background = '#fff';
        content.style.border = '1px solid #fff';
        content.style.boxShadow = '0 1px 3px rgba(0,0,0,0.6)';
        content.style.display = 'flex';
        content.style.alignItems = 'center';
        content.style.justifyContent = 'center';
        content.style.padding = '2px';
        content.style.boxSizing = 'border-box';
        content.innerHTML = pos.iconSvg;
      } else {
        content = document.createElement('div');
        content.style.fontSize = '18px';
        content.style.lineHeight = '1';
        content.style.filter = 'drop-shadow(0 1px 2px rgba(0,0,0,0.6))';
        content.textContent = pos.icon;
      }
      content.style.opacity = '0.75';
      // Unseen padding so the small icon is still easy to tap. No padding
      // underneath, so the icon stays anchored on the same spot.
      const hitArea = document.createElement('div');
      hitArea.style.padding = '8px 8px 0';
      hitArea.appendChild(content);
      const marker = new AdvancedMarkerElement({
        map: mapObjRef.current,
        position: { lat: pos.lat, lng: pos.lng },
        title: pos.name,
        content: hitArea,
      });
      marker.addListener('click', () => onMachineTapRef.current(pos.name));
      markersRef.current.push(marker);
    });
  }, [apiReady, knownLocations, machinePositions]);

  // Kept as its own effect, separate from the machine-marker rebuild
  // above, since this updates on its own schedule (whenever the device's
  // GPS reports a new position) rather than every 30s machine poll.
  // Updates the existing marker's position in place rather than
  // destroying and recreating it — GPS watchPosition can fire quite
  // often (roughly once a second isn't unusual, even from small jitter
  // while stationary), and tearing the marker down each time made it
  // flicker rapidly enough to look like it wasn't there at all.
  useEffect(() => {
    if (!apiReady || !mapObjRef.current) return;
    if (!myLocation) {
      if (myLocationMarkerRef.current) {
        myLocationMarkerRef.current.map = null;
        myLocationMarkerRef.current = null;
      }
      return;
    }
    // While you're moving the dot turns into a blue arrow pointing the way you're going.
    const styleMe = (content) => {
      const moving = myLocation.speed != null && myLocation.speed > 0.7 && myLocation.heading != null && !isNaN(myLocation.heading);
      if (moving) {
        content.style.background = 'transparent';
        content.style.border = 'none';
        content.style.boxShadow = 'none';
        content.style.borderRadius = '0';
        content.style.width = '28px';
        content.style.height = '28px';
        content.style.transform = 'rotate(' + myLocation.heading + 'deg)';
        content.innerHTML = '<svg width="28" height="28" viewBox="-14 -14 28 28"><path d="M0,-11 L8,10 L0,5 L-8,10 Z" fill="#4285F4" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>';
      } else {
        content.innerHTML = '';
        content.style.transform = '';
        content.style.width = '20px';
        content.style.height = '20px';
        content.style.borderRadius = '50%';
        content.style.background = '#4285F4';
        content.style.border = '3px solid #fff';
        content.style.boxShadow = '0 0 0 1px rgba(66,133,244,0.5), 0 1px 4px rgba(0,0,0,0.4)';
      }
    };
    if (myLocationMarkerRef.current) {
      myLocationMarkerRef.current.position = { lat: myLocation.lat, lng: myLocation.lng };
      if (myLocationMarkerRef.current.content) styleMe(myLocationMarkerRef.current.content);
      return;
    }
    const { AdvancedMarkerElement } = google.maps.marker;
    const content = document.createElement('div');
    styleMe(content);
    myLocationMarkerRef.current = new AdvancedMarkerElement({
      map: mapObjRef.current,
      position: { lat: myLocation.lat, lng: myLocation.lng },
      title: 'You are here',
      content,
      zIndex: 1000, // always on top of machine icons
    });
  }, [apiReady, myLocation]);

  // While following, keep the map centered on this device's position.
  useEffect(() => {
    if (!following || !apiReady || !mapObjRef.current || !myLocation) return;
    mapObjRef.current.panTo({ lat: myLocation.lat, lng: myLocation.lng });
  }, [following, apiReady, myLocation]);

  useImperativeHandle(ref, () => ({
    centerOnLatLng: (lat, lng) => {
      if (!mapObjRef.current) return;
      mapObjRef.current.panTo({ lat, lng });
      mapObjRef.current.setZoom(Math.max(mapObjRef.current.getZoom(), 15));
    },
    centerOnMe: () => {
      if (!mapObjRef.current || !myLocation) return;
      mapObjRef.current.panTo({ lat: myLocation.lat, lng: myLocation.lng });
      mapObjRef.current.setZoom(Math.max(mapObjRef.current.getZoom(), 15));
    },
  }));

  // Track trails — one colored polyline per currently-open shift, in that
  // operator's color. Separate effect from markers since these come from
  // a different data source (machineTracks, not the live Samsara poll)
  // and update on their own schedule.
  useEffect(() => {
    if (!apiReady || !mapObjRef.current) return;
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    (openTracks || []).forEach((track) => {
      if (!track.points || track.points.length < 2) return;
      const polyline = new google.maps.Polyline({
        path: track.points.map((p) => ({ lat: p.lat, lng: p.lng })),
        strokeColor: colorForOperator(track.employee),
        strokeOpacity: 0.9,
        strokeWeight: 4,
        map: mapObjRef.current,
      });
      polylinesRef.current.push(polyline);
    });
  }, [apiReady, openTracks]);

  // Saved lines — permanent, same idea as track trails above but these
  // don't disappear when a shift ends, and are tappable to view/delete,
  // same as lines on the internal calibrated maps.
  useEffect(() => {
    if (!apiReady || !mapObjRef.current) return;
    savedLinesRef.current.forEach((p) => p.setMap(null));
    savedLinesRef.current = [];

    (savedLines || []).forEach((line) => {
      if (!line.points || line.points.length < 2) return;
      const polyline = new google.maps.Polyline({
        path: line.points.map((p) => ({ lat: p.lat, lng: p.lng })),
        strokeColor: line.color || LINE_TYPES[line.type].color,
        strokeOpacity: 0.9,
        strokeWeight: line.strokeWidth || 4,
        map: mapObjRef.current,
      });
      if (onLineTap) polyline.addListener('click', () => onLineTap(line.id));
      savedLinesRef.current.push(polyline);
    });
  }, [apiReady, savedLines]);

  // The walk-in-progress, visible immediately as it's recorded rather
  // than only appearing once stopped and saved. Updates the existing
  // polyline's path directly instead of tearing it down and rebuilding it
  // every time a point comes in — same reasoning as the "you are here"
  // marker elsewhere: this can update quite often now, and recreating the
  // whole thing each time would be wasteful and could flicker.
  useEffect(() => {
    if (!apiReady || !mapObjRef.current) return;
    const points = liveTrackPoints || [];
    if (points.length < 2) {
      if (liveTrackRef.current) { liveTrackRef.current.setMap(null); liveTrackRef.current = null; }
      return;
    }
    const path = points.map((p) => ({ lat: p.lat, lng: p.lng }));
    if (liveTrackRef.current) {
      liveTrackRef.current.setPath(path);
    } else {
      liveTrackRef.current = new google.maps.Polyline({
        path,
        strokeColor: '#4285F4',
        strokeOpacity: 0.9,
        strokeWeight: 4,
        map: mapObjRef.current,
      });
    }
  }, [apiReady, liveTrackPoints]);

  // Directions — recalculated any time the destination changes OR this
  // device's own position updates, so the route stays current as you
  // actually move rather than freezing at wherever you were the moment
  // you picked the destination. The renderer is created once and reused;
  // giving it a new route just replaces what it's showing.
  useEffect(() => {
    if (!apiReady || !mapObjRef.current) return;
    if (!directionsDestination) {
      if (directionsRendererRef.current) directionsRendererRef.current.setMap(null);
      return;
    }
    if (!myLocation) {
      if (onRouteCalculated) onRouteCalculated({ error: "Can't get directions without knowing where you are right now — check location permissions." });
      return;
    }
    if (!directionsServiceRef.current) directionsServiceRef.current = new google.maps.DirectionsService();
    if (!directionsRendererRef.current) {
      directionsRendererRef.current = new google.maps.DirectionsRenderer({ suppressMarkers: false });
    }
    directionsRendererRef.current.setMap(mapObjRef.current);

    const tryRoute = (travelMode, isRetry) => {
      directionsServiceRef.current.route(
        {
          origin: { lat: myLocation.lat, lng: myLocation.lng },
          destination: { lat: directionsDestination.lat, lng: directionsDestination.lng },
          travelMode,
        },
        (result, status) => {
          if (status === 'OK') {
            directionsRendererRef.current.setDirections(result);
            const leg = result.routes[0].legs[0];
            if (onRouteCalculated) {
              onRouteCalculated({
                distance: leg.distance.text,
                duration: leg.duration.text,
                note: isRetry ? 'No mapped road route — showing a walking-distance path instead as a rough guide.' : null,
              });
            }
          } else if (!isRetry) {
            // Driving directions need an actual mapped road the whole
            // way, which private logging roads and cutlines often
            // aren't. Walking mode is far more permissive about what
            // counts as a passable route, so it's worth trying before
            // giving up entirely.
            tryRoute(google.maps.TravelMode.WALKING, true);
          } else if (onRouteCalculated) {
            onRouteCalculated({ error: `Couldn't find any route there (Google says: ${status}) — that spot likely isn't on any road Google has mapped at all.` });
          }
        }
      );
    };
    tryRoute(google.maps.TravelMode.DRIVING, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiReady, directionsDestination, myLocation]);

  if (!GOOGLE_MAPS_API_KEY) {
    return (
      <div className="text-center flex flex-col items-center justify-center" style={{ background: COLORS.surface, width: '100%', height: '100%' }}>
        <p className="text-sm mb-1" style={{ color: COLORS.inkDim }}>No Google Maps API key configured yet.</p>
        <p className="text-xs" style={{ color: COLORS.line }}>Add one to GOOGLE_MAPS_API_KEY to enable this screen.</p>
      </div>
    );
  }
  if (loadFailed) {
    return (
      <div className="text-center flex items-center justify-center" style={{ background: COLORS.surface, width: '100%', height: '100%' }}>
        <p className="text-sm" style={{ color: COLORS.inkDim }}>Couldn't load Google Maps — check your signal and try again.</p>
      </div>
    );
  }
  const anyTerrain = Object.keys(TERRAIN_LAYERS).some((k) => terrainOn[k]);
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div ref={mapDivRef} style={{ width: '100%', height: '100%' }} />
      {canUseTerrain && <div style={{ position: 'absolute', left: 112, bottom: 28, zIndex: 5 }}>
        <button onClick={() => { setLandOn((o) => !o); setLandNote(''); }}
          style={{ background: landOn ? '#34C759' : COLORS.surface, color: landOn ? '#000' : COLORS.ink, border: '1px solid ' + COLORS.line, borderRadius: 10, padding: '8px 12px', fontSize: 13, fontWeight: 600 }}>
          {landOn ? 'Land ✓' : 'Land'}
        </button>
      </div>}
      {canUseTerrain && landOn && landNote && (
        <div style={{ position: 'absolute', top: 8, left: '50%', transform: 'translateX(-50%)', zIndex: 5, background: 'rgba(0,0,0,.7)', color: '#fff', fontSize: 12, padding: '4px 10px', borderRadius: 8 }}>{landNote}</div>
      )}
      {canUseTerrain && landEdit && (
        <div style={{ position: 'absolute', inset: 0, zIndex: 20, background: 'rgba(0,0,0,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ background: COLORS.surface, color: COLORS.ink, border: '1px solid ' + COLORS.line, borderRadius: 12, padding: 16, width: '100%', maxWidth: 360 }}>
            <p className="font-display font-bold" style={{ fontSize: 16 }}>Landowner</p>
            <p style={{ fontSize: 14, fontWeight: 700, marginTop: 4 }}>{landEdit.label}</p>
            <p style={{ fontSize: 11, color: COLORS.inkDim, marginBottom: 8 }}>Quarter section grid from the Government of Alberta. Owners are typed in by hand and only admins see them.</p>
            {[['name', 'Name'], ['phone', 'Phone'], ['notes', 'Notes (gates, permission, who to call)']].map(([k, label]) => (
              <input key={k} value={landEdit[k]} placeholder={label} onChange={(e) => setLandEdit((d) => ({ ...d, [k]: e.target.value }))}
                style={{ width: '100%', marginBottom: 8, padding: '8px 10px', borderRadius: 8, border: '1px solid ' + COLORS.line, background: COLORS.bg, color: COLORS.ink, fontSize: 14 }} />
            ))}
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button onClick={() => setLandEdit(null)} style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid ' + COLORS.line, color: COLORS.ink }}>Cancel</button>
              <button onClick={saveLandOwner} style={{ padding: '8px 14px', borderRadius: 8, background: COLORS.accent, color: '#1B1F19', fontWeight: 700 }}>Save</button>
            </div>
          </div>
        </div>
      )}
      {canUseTerrain && <div style={{ position: 'absolute', left: 8, bottom: 28, zIndex: 5 }}>
        <button onClick={() => setTerrainOpen((o) => !o)}
          style={{ background: anyTerrain ? COLORS.accent : COLORS.surface, color: anyTerrain ? '#1B1F19' : COLORS.ink, border: '1px solid ' + COLORS.line, borderRadius: 10, padding: '8px 12px', fontSize: 13, fontWeight: 600 }}>
          🗻 Terrain
        </button>
        {terrainOpen && (
          <div style={{ marginTop: 6, background: COLORS.surface, color: COLORS.ink, border: '1px solid ' + COLORS.line, borderRadius: 10, padding: 10, minWidth: 190 }}>
            {Object.keys(TERRAIN_LAYERS).map((k) => (
              <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 0', fontSize: 14 }}>
                <input type="checkbox" checked={!!terrainOn[k]} onChange={(e) => setTerrainOn((t) => ({ ...t, [k]: e.target.checked }))} />
                {TERRAIN_LAYERS[k].label}
              </label>
            ))}
            {terrainOn.slope && (
              <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px solid ' + COLORS.line, fontSize: 12 }}>
                {TERRAIN_SLOPE_LEGEND.map(([c, t]) => (
                  <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ width: 14, height: 10, background: c, display: 'inline-block', borderRadius: 2 }} />{t}</div>
                ))}
              </div>
            )}
            <div style={{ marginTop: 6, fontSize: 11, color: COLORS.inkDim }}>Covers La Crete, Slave Lake, Big Lakes and Wabasca.</div>
          </div>
        )}
      </div>}
    </div>
  );
});

// Shown right after tapping a spot on the map during calibration — asks
// for that exact spot's real lat/lng, either typed in from a known
// coordinate or grabbed live if the admin happens to be standing there
// with their phone.
function RefPointForm({ pointIndex, onSubmit, onCancel }) {
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [lngIsWest, setLngIsWest] = useState(true); // Alberta operations only ever need West (negative) — this just saves having to type the sign, which the iPhone's decimal keypad can't do anyway
  const [locating, setLocating] = useState(false);

  const useMyLocation = () => {
    if (!navigator.geolocation) { alert('Location is not available on this device.'); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(String(pos.coords.latitude));
        setLng(String(Math.abs(pos.coords.longitude)));
        setLngIsWest(pos.coords.longitude < 0);
        setLocating(false);
      },
      () => { alert("Couldn't get your location — check location permissions and try again."); setLocating(false); },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const latNum = parseFloat(lat);
  const lngMagnitude = parseFloat(lng);
  const lngNum = isNaN(lngMagnitude) ? NaN : (lngIsWest ? -lngMagnitude : lngMagnitude);
  const valid = !isNaN(latNum) && !isNaN(lngNum);

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 150, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'flex-end' }}>
      <div className="w-full p-5" style={{ background: COLORS.bg, borderRadius: '16px 16px 0 0', border: `2px solid ${COLORS.line}`, borderBottom: 'none' }}>
        <h2 className="font-display text-lg font-bold mb-1">Reference point {pointIndex + 1} of 2</h2>
        <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>What's the real latitude/longitude of the exact spot you just tapped?</p>
        <button onClick={useMyLocation} disabled={locating} className="text-xs underline mb-3 block" style={{ color: COLORS.accent }}>
          {locating ? 'Finding your location…' : '📍 Use my current location (if you\'re standing there)'}
        </button>
        <TextInput value={lat} onChange={(e) => setLat(e.target.value)} placeholder="Latitude (e.g. 58.2357)" className="w-full mb-2" inputMode="decimal" />
        <div className="flex gap-2 mb-1">
          <TextInput value={lng} onChange={(e) => setLng(e.target.value)} placeholder="Longitude (e.g. 116.3521)" className="flex-1" inputMode="decimal" />
          <button
            onClick={() => setLngIsWest((w) => !w)}
            className="rounded-lg px-4 text-sm font-semibold flex-shrink-0"
            style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
          >
            {lngIsWest ? 'West' : 'East'}
          </button>
        </div>
        <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>
          Type the number without a minus sign — tap "West"/"East" to flip it instead, since the keypad has no minus key. Leave it on West for anywhere in Alberta.
        </p>
        <div className="flex gap-2">
          <Btn onClick={() => valid && onSubmit(latNum, lngNum)} disabled={!valid}>Save point {pointIndex + 1}</Btn>
          <Btn variant="ghost" onClick={onCancel}>Cancel</Btn>
        </div>
      </div>
    </div>
  );
}

// Shown after tapping the map in "Add location" mode — just a name, since
// unlike the internal terrain map there's no type/visibility to pick.
function HighwayLocationForm({ onSubmit, onCancel }) {
  const [name, setName] = useState('');
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 150, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'flex-end' }}>
      <div className="w-full p-5" style={{ background: COLORS.bg, borderRadius: '16px 16px 0 0', border: `2px solid ${COLORS.line}`, borderBottom: 'none' }}>
        <h2 className="font-display text-lg font-bold mb-3">Name this location</h2>
        <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Mill yard, Block 12 access" className="w-full mb-3" autoFocus />
        <div className="flex gap-2">
          <Btn onClick={() => name.trim() && onSubmit(name)} disabled={!name.trim()}>Save location</Btn>
          <Btn variant="ghost" onClick={onCancel}>Cancel</Btn>
        </div>
      </div>
    </div>
  );
}

// Shown when tapping a known-location pin.
function HighwayLocationDetail({ location, canManage, onDelete, onClose }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${location.lat},${location.lng}`;
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 150, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'flex-end' }}>
      <div className="w-full p-5" style={{ background: COLORS.bg, borderRadius: '16px 16px 0 0', border: `2px solid ${COLORS.line}`, borderBottom: 'none' }}>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-lg font-bold">📍 {location.name}</h2>
          <button onClick={onClose} className="text-2xl" style={{ color: COLORS.inkDim }}>✕</button>
        </div>
        <a href={directionsUrl} target="_blank" rel="noopener noreferrer" className="block mb-3">
          <Btn>🧭 Get Directions</Btn>
        </a>
        {canManage && (
          confirmDelete ? (
            <div className="rounded-lg p-3" style={{ background: COLORS.surfaceRaised }}>
              <p className="text-sm mb-2" style={{ color: COLORS.inkDim }}>Delete this location? This can't be undone.</p>
              <div className="flex gap-2">
                <Btn variant="danger" onClick={onDelete}>Yes, delete it</Btn>
                <Btn variant="ghost" onClick={() => setConfirmDelete(false)}>Cancel</Btn>
              </div>
            </div>
          ) : (
            <button onClick={() => setConfirmDelete(true)} className="text-xs underline" style={{ color: '#E07A5F' }}>Delete this location</button>
          )
        )}
      </div>
    </div>
  );
}

// Shown when tapping a live machine marker — read-only, nothing to manage
// here since it's generated automatically from the shift/track lifecycle.
function MachineMarkerDetail({ position, assignedDrivers, diagnostics, isVehicle, voltageMuted, onClose }) {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 150, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'flex-end' }}>
      <div className="w-full p-5" style={{ background: COLORS.bg, borderRadius: '16px 16px 0 0', border: `2px solid ${COLORS.line}`, borderBottom: 'none' }}>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            {position.iconImage ? (
              <img src={position.iconImage} alt="" style={{ width: 48 }} />
            ) : position.iconSvg ? (
              <span
                style={{ width: 28, height: 28, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                dangerouslySetInnerHTML={{ __html: position.iconSvg }}
              />
            ) : (
              <span>{position.icon}</span>
            )}
            {position.name}
          </h2>
          <button onClick={onClose} className="text-2xl" style={{ color: COLORS.inkDim }}>✕</button>
        </div>
        {position.employee ? (
          <p className="text-sm mb-1 flex items-center gap-2">
            <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', background: colorForOperator(position.employee) }} />
            {position.employee}
          </p>
        ) : (
          <p className="text-sm mb-1" style={{ color: COLORS.inkDim }}>No one currently clocked in on this machine.</p>
        )}
        <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>Last updated {fmtTime(position.time)}</p>
        {diagnostics && (diagnostics.hours != null || diagnostics.voltage != null) && (
          <div className="flex gap-4 mb-3 pt-3" style={{ borderTop: `1px solid ${COLORS.line}` }}>
            {diagnostics.hours != null && (
              <div>
                <p className="text-xs font-display uppercase tracking-wide" style={{ color: COLORS.inkDim }}>Engine hours</p>
                <p className="text-sm font-mono font-semibold">{diagnostics.hours}</p>
              </div>
            )}
            {diagnostics.voltage != null && (
              <div>
                <p className="text-xs font-display uppercase tracking-wide" style={{ color: COLORS.inkDim }}>Battery voltage</p>
                <p className="text-sm font-mono font-semibold" style={{ color: !voltageMuted && isLowVoltage(diagnostics.voltage, isVehicle) ? COLORS.danger : COLORS.ink2 }}>
                  {diagnostics.voltage}V {!voltageMuted && isLowVoltage(diagnostics.voltage, isVehicle) ? '⚠️ Low' : ''}
                  {voltageMuted ? ' (monitoring off)' : ''}
                </p>
              </div>
            )}
          </div>
        )}
        {assignedDrivers != null && (
          <div className="pt-3" style={{ borderTop: `1px solid ${COLORS.line}` }}>
            <p className="text-xs font-display uppercase tracking-wide mb-1" style={{ color: COLORS.inkDim }}>Assigned driver{assignedDrivers.length !== 1 ? 's' : ''}</p>
            {assignedDrivers.length ? (
              <p className="text-sm">{assignedDrivers.join(', ')}</p>
            ) : (
              <p className="text-sm" style={{ color: COLORS.inkDim }}>No one assigned — set this from Unit Numbers.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// Bottom sheet shown when a machine track is tapped on the map: the
// production numbers for that machine on the track's day (every shift that
// machine worked that day, not just the one tapped).
function TrackProductionDetail({ track, shifts, unitTypes, onClose }) {
  const dayKey = localDateStr(new Date(track.startedAt));
  const dayShifts = shifts
    .filter((sh) => sh.machine === track.machine && sh.start && localDateStr(new Date(sh.start)) === dayKey)
    .sort((a, b) => a.start.localeCompare(b.start));
  const type = machineType(track.machine, unitTypes);
  const row = (label, value) => (
    <div className="flex justify-between text-sm py-1" style={{ borderBottom: `1px solid ${COLORS.line}` }}>
      <span style={{ color: COLORS.inkDim }}>{label}</span><span className="font-semibold text-right">{value}</span>
    </div>
  );
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 150, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'flex-end' }} onClick={onClose}>
      <div className="w-full p-5" style={{ background: COLORS.bg, borderRadius: '16px 16px 0 0', maxHeight: '75vh', overflowY: 'auto', border: `2px solid ${COLORS.line}`, borderBottom: 'none' }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-1">
          <h2 className="font-display text-lg font-bold">{track.machine || '(no unit)'}</h2>
          <button onClick={onClose} className="text-2xl" style={{ color: COLORS.inkDim }}>✕</button>
        </div>
        <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>{fmtDate(track.startedAt)} · {(track.points || []).length} track points</p>
        {dayShifts.length === 0 && <p className="text-sm" style={{ color: COLORS.inkDim }}>No production shift found for this machine on this day.</p>}
        {dayShifts.map((sh) => {
          const hrs = sh.start && sh.end ? shiftTotalHours(sh) : null;
          const downMin = (sh.downtimeLog || []).reduce((sum, d) => {
            const st = d.start || d.time; const en = d.end;
            return st && en ? sum + (new Date(en) - new Date(st)) / 60000 : sum;
          }, 0);
          return (
            <div key={sh.id} className="rounded-lg p-3 mb-3" style={{ background: COLORS.surface, border: `1px solid ${sh.id === track.shiftId ? COLORS.accent : COLORS.line}` }}>
              <p className="font-semibold text-sm mb-1">{sh.employee}{sh.id === track.shiftId ? ' (this track)' : ''}</p>
              {row('Shift', `${fmtTime(sh.start)} – ${sh.end ? fmtTime(sh.end) : 'still on'}${hrs !== null ? ` (${fmtHours(hrs)})` : ''}`)}
              {sh.block && row('Block', sh.block)}
              {(sh.startHours || sh.endHours) && row('Machine hours', `${sh.startHours || '—'} → ${sh.endHours || '—'}`)}
              {type === 'buncher' && sh.trees && row('Tree count', sh.trees)}
              {(type === 'skidder' || type === 'processor') && (sh.spruce || sh.aspen) && row('Production', `${sh.spruce || 0} spruce, ${sh.aspen || 0} aspen`)}
              {type === 'loader' && (sh.loadCount || sh.topPileCount) && row('Loads', `${sh.loadCount || 0} loads, ${sh.topPileCount || 0} top piles`)}
              {downMin > 0 && row('Downtime', `${Math.round(downMin)} min`)}
              {sh.notes && <p className="text-xs mt-2" style={{ color: COLORS.inkDim }}>{sh.notes}</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// iOS Files-style folder: big blue folder, name underneath, item count.
function FolderIcon({ size = 72 }) {
  return (
    <svg width={size} height={size * 0.8} viewBox="0 0 80 64" aria-hidden="true">
      <path d="M6 12a6 6 0 0 1 6-6h17l7 7h32a6 6 0 0 1 6 6v33a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6z" fill="#2E86DE" />
      <rect x="4" y="19" width="72" height="39" rx="6" fill="#5BB8FA" />
      <rect x="4" y="19" width="72" height="5" rx="2.5" fill="#8CD0FC" opacity="0.7" />
    </svg>
  );
}
// A mill map's name starts with its 4-digit block number: show it big, bold and in its own colour.
// 20 bold colours that are easy to tell apart (the most different ones are handed out first). Every block on
// the list has its own colour, kept on this device; when a block leaves the list its colour is handed back.
const BLOCK_COLOURS = ['#FF3B30', '#0A84FF', '#FFC400', '#2EB82E', '#FF8A00', '#B040F0', '#00D0E8', '#FF5FA8', '#A0693C', '#B4E600',
  '#4B4BE0', '#9E1B32', '#5FE0A0', '#E01FD0', '#6C8EAD', '#FFB38A', '#0B7A4B', '#8A8A00', '#9AA0A6', '#00A3A3'];
let BLOCK_COLOUR_INDEX = (() => { try { return JSON.parse(localStorage.getItem('blockColourIndex') || '{}') || {}; } catch (e) { return {}; } })();
function blockHeadOf(name) { const m = /^(\d{4})/.exec(name || ''); return m ? m[1] : null; }
function refreshBlockColours(names) {
  const heads = [...new Set((names || []).map(blockHeadOf).filter(Boolean))].sort();
  const next = {};
  heads.forEach((h) => { if (BLOCK_COLOUR_INDEX[h] != null) next[h] = BLOCK_COLOUR_INDEX[h]; });
  const used = new Set(Object.values(next));
  heads.forEach((h) => {
    if (next[h] != null) return;
    let i = 0;
    while (used.has(i)) i++;                       // lowest colour nobody is using
    if (i >= BLOCK_COLOURS.length) {                // more blocks than colours: reuse the least-used colour
      const counts = {}; Object.values(next).forEach((v) => { counts[v] = (counts[v] || 0) + 1; });
      i = BLOCK_COLOURS.map((_, k) => k).sort((x, y) => (counts[x] || 0) - (counts[y] || 0))[0];
    }
    next[h] = i; used.add(i);
  });
  if (JSON.stringify(next) !== JSON.stringify(BLOCK_COLOUR_INDEX)) {
    BLOCK_COLOUR_INDEX = next;
    try { localStorage.setItem('blockColourIndex', JSON.stringify(next)); } catch (e) { /* colours still work this visit */ }
  }
}
function MapTitle({ name, plain }) {
  const m = /^(\d{4})(.*)$/s.exec(name || '');
  if (!m) return <>{name}</>;
  const idx = BLOCK_COLOUR_INDEX[m[1]];
  const colour = BLOCK_COLOURS[(idx == null ? parseInt(m[1], 10) % BLOCK_COLOURS.length : idx) % BLOCK_COLOURS.length];
  return <><span style={{ fontSize: '1.3em', fontWeight: 800, color: plain ? 'inherit' : colour, marginRight: 2 }}>{m[1]}</span>{m[2]}</>;
}

function FolderTile({ name, count, onOpen, children }) {
  return (
    <div className="flex flex-col items-center text-center" style={{ minWidth: 0 }}>
      <button onClick={onOpen} className="flex flex-col items-center w-full" style={{ background: 'none', border: 'none', padding: 0 }}>
        <FolderIcon />
        <span className="text-sm font-semibold mt-1 w-full" style={{ color: COLORS.ink, overflowWrap: 'anywhere', lineHeight: 1.2 }}>{name}</span>
        <span className="text-xs" style={{ color: COLORS.inkDim }}>{count} {count === 1 ? 'map' : 'maps'}</span>
      </button>
      {children}
    </div>
  );
}

function ManageMapsOverlay({ maps, onAdd, onTogglePublic, onSetDefault, onDelete, onUploadPdf, uploadingMapId, onSharePdf, localMaps, onAddLocalMap, onDeleteLocalMap, onShareLocalMap, onRename, mapFolders = [], onAddFolder, onRenameFolder, onDeleteFolder, onMoveMap, addingLocalMap, onClose }) {
  const [renamingId, setRenamingId] = useState(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [openFolderId, setOpenFolderId] = useState(null); // which folder's page is open (null = the folder list)
  const [renamingFolderId, setRenamingFolderId] = useState(null);
  const [renameFolderValue, setRenameFolderValue] = useState('');
  const [confirmDeleteFolderId, setConfirmDeleteFolderId] = useState(null);
  const sortedFolders = [...mapFolders].sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { numeric: true }));
  const folderIds = new Set(sortedFolders.map((f) => f.id));
  const activeFolder = openFolderId ? sortedFolders.find((f) => f.id === openFolderId) || null : null;
  const groupedMaps = [
    ...sortedFolders.map((f) => ({ key: f.id, folder: f, maps: maps.filter((m) => m.folderId === f.id) })),
    { key: '_unfiled', folder: null, maps: maps.filter((m) => !m.folderId || !folderIds.has(m.folderId)) },
  ];
  const [renameValue, setRenameValue] = useState('');
  // Shared name row: shows the name with a Rename link, or an inline editor.
  const renderNameRow = (m, extra) => (
    renamingId === m.id ? (
      <div className="flex gap-2 mb-2 items-center">
        <TextInput value={renameValue} onChange={(e) => setRenameValue(e.target.value)} className="flex-1" />
        <Btn onClick={() => { if (renameValue.trim()) onRename(m.id, renameValue.trim()); setRenamingId(null); }} disabled={!renameValue.trim()}>Save</Btn>
        <Btn variant="ghost" onClick={() => setRenamingId(null)}>Cancel</Btn>
      </div>
    ) : (
      <div className="flex items-center justify-between mb-2 gap-2">
        <span className="text-sm font-semibold">{m.name}{m.isDefault ? ' ⭐' : ''} <button onClick={() => { setRenamingId(m.id); setRenameValue(m.name || ''); }} className="text-xs underline ml-1" style={{ color: COLORS.accent, fontWeight: 400 }}>✏️ Rename</button></span>
        {extra}
      </div>
    )
  );
  const [sharingLocalId, setSharingLocalId] = useState(null);
  const [newMapName, setNewMapName] = useState('');
  const [newMapPublic, setNewMapPublic] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [confirmDeleteLocalId, setConfirmDeleteLocalId] = useState(null);

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'flex-end' }}>
      <div className="w-full p-5" style={{ background: COLORS.bg, borderRadius: '16px 16px 0 0', maxHeight: '85vh', overflowY: 'auto', border: `2px solid ${COLORS.line}`, borderBottom: 'none' }}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-bold">Manage maps</h2>
          <button onClick={onClose} className="text-2xl" style={{ color: COLORS.inkDim }}>✕</button>
        </div>
        {!activeFolder && <p className="text-xs mb-4" style={{ color: COLORS.inkDim }}>New maps are public by default (you can turn that off when adding one). Pick one public map as the default everyone lands on.</p>}

        {!activeFolder && <div className="mb-4">
          <div className="flex gap-2">
            <TextInput value={newFolderName} onChange={(e) => setNewFolderName(e.target.value)} placeholder="New folder (e.g. a job or year)" className="flex-1" />
            <Btn onClick={() => { onAddFolder(newFolderName); setNewFolderName(''); }} disabled={!newFolderName.trim()}>📁 Add folder</Btn>
          </div>
          <p className="text-xs mt-1" style={{ color: COLORS.inkDim }}>Folders show on every iPad's Field Map too. Use "Folder" on each map to move it in.</p>
        </div>}

        {activeFolder && (
          <div className="flex items-center gap-2 mb-3 pb-3" style={{ borderBottom: `1px solid ${COLORS.line}` }}>
            <button onClick={() => setOpenFolderId(null)} className="text-xl leading-none px-2" style={{ color: COLORS.accent }} title="Close folder">✕</button>
            <span className="font-display text-base font-bold flex-1">📁 {activeFolder.name}</span>
          </div>
        )}

        <div className="space-y-2 mb-4">
          {!activeFolder && sortedFolders.length > 0 && (
            <React.Fragment>
              {renamingFolderId && (
                <div className="flex gap-2 items-center mb-2">
                  <TextInput value={renameFolderValue} onChange={(e) => setRenameFolderValue(e.target.value)} className="flex-1" />
                  <Btn onClick={() => { if (renameFolderValue.trim()) onRenameFolder(renamingFolderId, renameFolderValue); setRenamingFolderId(null); }} disabled={!renameFolderValue.trim()}>Save</Btn>
                  <Btn variant="ghost" onClick={() => setRenamingFolderId(null)}>Cancel</Btn>
                </div>
              )}
              {confirmDeleteFolderId && (
                <div className="flex gap-2 items-center flex-wrap mb-2 text-xs" style={{ color: COLORS.inkDim }}>
                  <span>Delete this folder? Its maps are kept (they become Unfiled).</span>
                  <Btn variant="danger" onClick={() => { onDeleteFolder(confirmDeleteFolderId); setConfirmDeleteFolderId(null); }}>Delete folder</Btn>
                  <Btn variant="ghost" onClick={() => setConfirmDeleteFolderId(null)}>Cancel</Btn>
                </div>
              )}
              <div className="grid gap-3 pb-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))' }}>
                {groupedMaps.filter((g) => g.folder).map((g) => (
                  <FolderTile key={g.key} name={g.folder.name} count={g.maps.length} onOpen={() => setOpenFolderId(g.folder.id)}>
                    <span className="flex gap-3 mt-1">
                      <button onClick={() => { setRenamingFolderId(g.folder.id); setRenameFolderValue(g.folder.name); }} className="text-xs underline" style={{ color: COLORS.accent }}>Rename</button>
                      <button onClick={() => setConfirmDeleteFolderId(g.folder.id)} className="text-xs underline" style={{ color: '#E07A5F' }}>Delete</button>
                    </span>
                  </FolderTile>
                ))}
              </div>
            </React.Fragment>
          )}
          {groupedMaps.map((g) => (
            <React.Fragment key={g.key}>
              {g.folder ? null : (!activeFolder && sortedFolders.length > 0 && g.maps.length > 0 && (
                <div className="pt-2"><span className="text-sm font-bold" style={{ color: COLORS.inkDim }}>Unfiled <span className="text-xs" style={{ fontWeight: 400 }}>({g.maps.length})</span></span></div>
              ))}
              {(g.folder ? (activeFolder && activeFolder.id === g.folder.id) : !activeFolder) && g.maps.map((m) => (
            <div key={m.id} className="rounded-lg p-3" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
              {renderNameRow(m, <span className="text-xs" style={{ color: m.isPublic ? COLORS.done : COLORS.inkDim }}>{m.isPublic ? 'Public' : 'Private'}</span>)}
              {sortedFolders.length > 0 && (
                <label className="flex items-center gap-2 text-xs mb-2" style={{ color: COLORS.inkDim }}>
                  Folder
                  <select value={m.folderId && folderIds.has(m.folderId) ? m.folderId : ''} onChange={(e) => onMoveMap(m.id, e.target.value)}
                    className="rounded px-2 py-1 text-xs" style={{ background: COLORS.surfaceRaised, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}>
                    <option value="">Unfiled</option>
                    {sortedFolders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                  </select>
                </label>
              )}
              <p className="text-xs mb-2" style={{ color: m.imageUrl ? COLORS.accent : COLORS.line }}>
                {m.imageUrl
                  ? (m.geoCorners
                      ? '🛰️ Real map, georeferenced automatically from the PDF'
                      : (isMapGeoreferenced(m) ? '🗺️ Real map, georeferenced manually' : '🗺️ Real map — not georeferenced yet, use "📍 Calibrate" on the map screen'))
                  : '⬜ Placeholder terrain (no map uploaded)'}
              </p>
              <div className="flex gap-2 flex-wrap items-center">
                <Btn variant="ghost" onClick={() => onTogglePublic(m.id, !m.isPublic)}>{m.isPublic ? 'Make private' : 'Make public'}</Btn>
                {m.isPublic && !m.isDefault && <Btn variant="ghost" onClick={() => onSetDefault(m.id)}>Set as default</Btn>}
                <label className="text-xs underline cursor-pointer" style={{ color: COLORS.accent }}>
                  {uploadingMapId === m.id ? 'Processing…' : (m.imageUrl ? 'Replace PDF' : 'Upload PDF map')}
                  <input
                    type="file"
                    accept="application/pdf"
                    className="hidden"
                    disabled={uploadingMapId === m.id}
                    onChange={(e) => { if (e.target.files[0]) onUploadPdf(m.id, e.target.files[0]); e.target.value = ''; }}
                  />
                </label>
                {m.imageUrl && (
                  <button onClick={() => onSharePdf(m.id, m.name)} className="text-xs underline" style={{ color: COLORS.accent }}>
                    📤 Share PDF (to Field Map app)
                  </button>
                )}
                {confirmDeleteId === m.id ? (
                  <React.Fragment>
                    <Btn variant="danger" onClick={() => { onDelete(m.id); setConfirmDeleteId(null); }}>Confirm delete</Btn>
                    <Btn variant="ghost" onClick={() => setConfirmDeleteId(null)}>Cancel</Btn>
                  </React.Fragment>
                ) : (
                  <button onClick={() => setConfirmDeleteId(m.id)} className="text-xs underline" style={{ color: '#E07A5F' }}>Delete</button>
                )}
              </div>
            </div>
              ))}
            </React.Fragment>
          ))}
        </div>

        {!activeFolder && (
        <React.Fragment>
        <div className="mb-6">
          <div className="flex gap-2 mb-2">
            <TextInput value={newMapName} onChange={(e) => setNewMapName(e.target.value)} placeholder="New map name" className="flex-1" />
            <Btn onClick={() => { onAdd(newMapName, newMapPublic); setNewMapName(''); }} disabled={!newMapName.trim()}>Add</Btn>
          </div>
          <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: COLORS.inkDim }}>
            <input type="checkbox" checked={newMapPublic} onChange={(e) => setNewMapPublic(e.target.checked)} />
            Public — the crew can see it right away (turn off to keep it private)
          </label>
        </div>

        <div className="h-px my-4" style={{ background: COLORS.line }} />

        <h3 className="font-display text-sm font-bold mb-1">📁 Maps loaded from Files</h3>
        <p className="text-xs mb-4" style={{ color: COLORS.inkDim }}>
          AirDropped or emailed (saved to Files) straight onto this iPad — no internet needed, ever. These only exist on this device, not shared with the rest of the crew.
        </p>

        {localMaps.length > 0 && (
          <div className="space-y-2 mb-4">
            {localMaps.map((m) => (
              <div key={m.id} className="rounded-lg p-3" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
                {renderNameRow(m, <span className="text-xs" style={{ color: COLORS.accent }}>This device only</span>)}
                <p className="text-xs mb-2" style={{ color: COLORS.accent }}>
                  {m.geoCorners ? '🛰️ Georeferenced automatically from the PDF' : '🗺️ Not georeferenced yet — use "📍 Calibrate" on the map screen'}
                </p>
                <div className="flex gap-2 flex-wrap items-center">
                  <Btn
                    variant="ghost"
                    disabled={sharingLocalId === m.id}
                    onClick={async () => { setSharingLocalId(m.id); await onShareLocalMap(m.id); setSharingLocalId(null); }}
                  >
                    {sharingLocalId === m.id ? 'Uploading…' : '🌐 Make public (share with crew)'}
                  </Btn>
                  {confirmDeleteLocalId === m.id ? (
                    <React.Fragment>
                      <Btn variant="danger" onClick={() => { onDeleteLocalMap(m.id); setConfirmDeleteLocalId(null); }}>Confirm delete</Btn>
                      <Btn variant="ghost" onClick={() => setConfirmDeleteLocalId(null)}>Cancel</Btn>
                    </React.Fragment>
                  ) : (
                    <button onClick={() => setConfirmDeleteLocalId(m.id)} className="text-xs underline" style={{ color: '#E07A5F' }}>Delete</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <label
          className="block text-center rounded-lg py-3 cursor-pointer font-display font-semibold uppercase tracking-wide text-sm"
          style={{ background: COLORS.surfaceRaised, border: `2px dashed ${COLORS.line}`, color: COLORS.accent }}
        >
          {addingLocalMap ? 'Processing…' : '📁 Add map from Files'}
          <input
            type="file"
            accept="application/pdf"
            className="hidden"
            disabled={addingLocalMap}
            onChange={(e) => { if (e.target.files[0]) onAddLocalMap(e.target.files[0]); e.target.value = ''; }}
          />
        </label>
        </React.Fragment>
        )}
      </div>
    </div>
  );
}

// The Diagnostics page (what each employee sees) is for this one person only.
