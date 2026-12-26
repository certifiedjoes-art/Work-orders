function AdminSection({ icon, title, expanded, onToggle, children }) {
  return (
    <div className="mb-3 rounded-lg" style={{ border: `1px solid ${COLORS.line}` }}>
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 py-3.5 font-display font-semibold text-sm uppercase tracking-wide rounded-t-lg"
        style={{ background: expanded ? COLORS.surfaceRaised : COLORS.surface, color: COLORS.ink, borderRadius: expanded ? undefined : '0.5rem' }}
      >
        <span className="flex items-center gap-2"><span style={{ fontSize: '1.1rem' }}>{icon}</span>{title}</span>
        <span style={{ color: COLORS.accent, display: 'inline-block', transform: expanded ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }}>▾</span>
      </button>
      {expanded && (
        <div className="p-4" style={{ background: COLORS.bg }}>
          {children}
        </div>
      )}
    </div>
  );
}

// Printable Certificate of Training — meets TDG Regulations Section 6.3
// content requirements (employer name/address, employee name, expiry date
// prefixed "Expires on", and the aspects/topics trained on) and doubles as
// a WHMIS completion certificate for consistency. Requires signatures from
// both the employee and the employer (or an employee acting on the
// employer's behalf) per Section 6.3(3) before it's considered issued.
// Simplified WHMIS hazard pictograms for the narrated video — own line-art
// interpretations (not traced from the official GHS/WHMIS artwork), built
// as inline SVG so the video stays fully self-contained and works offline.
// Diamond frame (white fill, red border) matches the real pictogram shape;
// the icon inside is a simplified version of each hazard class's symbol.
// Pulled out to module scope (rather than declared inside
// WhmisPictogram) so TdgPlacard can also borrow the icons that overlap
// between the two courses (flame, gasCylinder, corrosion,
// skullCrossbones, flameOverCircle) instead of redrawing them.
const WHMIS_PICTOGRAM_ICONS = {
    flame: (
      <path d="M12 2c-.3 2.8-2.2 4.1-3.4 5.8-1.3 1.8-2 3.5-2 5A5.4 5.4 0 0012 18.2a5.4 5.4 0 005.4-5.4c0-1.6-.7-2.7-1.5-3.7.1.9-.1 1.7-.6 2.3-.1-2.3-1.2-3.6-2.1-4.8C12.5 5.2 12.2 3.6 12 2zm0 4.8c.5.9.9 1.7.9 2.8a2.1 2.1 0 01-4.2 0c0-.5.1-1 .4-1.5-.1.9.2 1.7.9 2.1-.3-1.3.4-2.4 2-3.4z" fill="#111" />
    ),
    flameOverCircle: (
      <g fill="#111">
        <circle cx="12" cy="16.5" r="4.3" fill="none" stroke="#111" strokeWidth="1.4" />
        <path d="M12 2.8c-.3 2.3-1.8 3.4-2.8 4.8-1 1.4-1.6 2.8-1.6 4a4.4 4.4 0 008.8 0c0-1.3-.6-2.2-1.2-3 .1.7-.1 1.4-.5 1.9-.1-1.9-1-2.9-1.7-3.9.3-1 .1-2.3 0-3.8zm0 3.9c.4.7.7 1.4.7 2.3a1.7 1.7 0 01-3.4 0c0-.4.1-.8.3-1.2-.1.7.2 1.3.7 1.7-.2-1.1.3-2 1.7-2.8z" />
      </g>
    ),
    explodingBomb: (
      <g fill="none" stroke="#111" strokeWidth="1.5" strokeLinecap="round">
        <circle cx="10.5" cy="14.5" r="4" fill="#111" stroke="none" />
        <path d="M9 11l-1.5-2M12.5 10l.5-2.5M15.5 11.5l2-1.5M16.5 15l2.5.5M8 8l-1.5-1M14 7.5L14.5 5M18 8.5l1.8-1.3" />
      </g>
    ),
    gasCylinder: (
      <g fill="none" stroke="#111" strokeWidth="1.6" strokeLinejoin="round">
        <rect x="8.5" y="6.5" width="7" height="13.5" rx="2.5" />
        <rect x="10.3" y="3.3" width="3.4" height="2.2" rx="0.6" />
        <path d="M9.5 6.5V4.8" strokeWidth="1.2" />
        <path d="M14.5 6.5V4.8" strokeWidth="1.2" />
      </g>
    ),
    corrosion: (
      <g fill="none" stroke="#111" strokeWidth="1.3" strokeLinecap="round">
        <path d="M7.5 2.5l-.4 4.5a1.4 1.4 0 002.8 0l-.4-4.5z" fill="#111" transform="rotate(-18 7.5 4.5)" />
        <path d="M7 8.3c.3 1.3-.6 2-1.3 3.2" transform="rotate(-18 7 8)" />
        <path d="M3 20c0-2.6 1.7-4.4 4.3-4.4S11.6 17.4 11.6 20" />
        <path d="M16.5 3l-.35 4a1.2 1.2 0 002.4 0l-.35-4z" fill="#111" />
        <path d="M16.1 8.2c.25 1.1-.5 1.7-1 2.7" />
        <path d="M13.5 20c0-2.2 1.4-3.7 3.5-3.7s3.5 1.5 3.5 3.7" />
      </g>
    ),
    skullCrossbones: (
      <g fill="none" stroke="#111" strokeWidth="1.2">
        <path d="M12 4.2c-2.7 0-4.6 2-4.6 4.5 0 1.7.8 2.7 1.6 3.5.4.4.5.7.5 1.2v.9h5v-.9c0-.5.1-.8.5-1.2.8-.8 1.6-1.8 1.6-3.5 0-2.5-1.9-4.5-4.6-4.5z" fill="#111" stroke="none" />
        <circle cx="10.1" cy="8.7" r="1" fill="#fff" stroke="none" />
        <circle cx="13.9" cy="8.7" r="1" fill="#fff" stroke="none" />
        <path d="M10.7 12.3h2.6" stroke="#fff" strokeWidth="0.9" />
        <path d="M11 14.3v2.3M13 14.3v2.3" stroke="#111" strokeWidth="1.1" />
        <path d="M5.5 15.8l13 5.4M18.5 15.8l-13 5.4" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="5.5" cy="15.8" r="0.9" fill="#111" stroke="none" />
        <circle cx="18.5" cy="15.8" r="0.9" fill="#111" stroke="none" />
        <circle cx="18.5" cy="21.2" r="0.9" fill="#111" stroke="none" />
        <circle cx="5.5" cy="21.2" r="0.9" fill="#111" stroke="none" />
      </g>
    ),
    healthHazard: (
      <g fill="none" stroke="#111" strokeWidth="1.3" strokeLinejoin="round">
        <circle cx="12" cy="6" r="2.6" fill="#111" stroke="none" />
        <path d="M6 19c0-3.6 2.7-6.2 6-6.2s6 2.6 6 6.2" fill="#111" stroke="none" />
        <path d="M12 9.5v3.3M9.8 13.8l1.5 1.5-1 3M14.2 13.8l-1.5 1.5 1 3" stroke="#fff" strokeWidth="1" />
      </g>
    ),
    exclamation: (
      <g fill="#111">
        <rect x="10.8" y="3" width="2.4" height="10.5" rx="1.1" />
        <circle cx="12" cy="18.5" r="1.6" />
      </g>
    ),
    biohazard: (
      <g fill="#111">
        <circle cx="12" cy="12" r="1.6" />
        <g>
          <path d="M12 12 A4.2 4.2 0 1 1 8.4 9.9 A2.6 2.6 0 1 0 11 12z" />
          <path d="M12 12 A4.2 4.2 0 1 1 14.4 15.9 A2.6 2.6 0 1 0 13 12z" transform="rotate(120 12 12)" />
          <path d="M12 12 A4.2 4.2 0 1 1 14.4 15.9 A2.6 2.6 0 1 0 13 12z" transform="rotate(240 12 12)" />
        </g>
      </g>
    ),
};
function WhmisPictogram({ symbol, size = 84, animateClass = '' }) {
  const icons = WHMIS_PICTOGRAM_ICONS;
  // Eight of the nine WHMIS pictograms use the red "diamond" (a square
  // rotated 45°) border. Biohazardous Infectious Materials is the one
  // exception — it's the only WHMIS pictogram with a round black border
  // instead, per CCOHS. Easy to miss if you're not checking against the
  // real standard, so it gets its own frame here rather than reusing the
  // diamond for all nine.
  if (symbol === 'biohazard') {
    return (
      <div className={animateClass} style={{ width: size, height: size, display: 'inline-block' }}>
        <div style={{ width: '100%', height: '100%', borderRadius: '50%', background: '#fff', border: '4px solid #111', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ width: '68%', height: '68%' }}>
            <svg viewBox="0 0 24 24" width="100%" height="100%">{icons.biohazard}</svg>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className={animateClass} style={{ width: size, height: size, display: 'inline-block' }}>
      <div style={{ width: '100%', height: '100%', transform: 'rotate(45deg)', background: '#fff', border: '4px solid #C8102E', borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <div style={{ transform: 'rotate(-45deg)', width: '66%', height: '66%' }}>
          <svg viewBox="0 0 24 24" width="100%" height="100%">{icons[symbol]}</svg>
        </div>
      </div>
    </div>
  );
}
// TDG's equivalent of WhmisPictogram — the 9 dangerous-goods class
// placards. Unlike WHMIS_PICTOGRAM_ICONS above (hand-drawn line art),
// these are the actual official reference images for each class,
// straight from CCOHS's "Transportation of Dangerous Goods (TDG) - 9
// Classes" OSH Answers fact sheet (a Government-of-Canada-affiliated
// source, same table Transport Canada itself points to) rather than a
// redrawn approximation — this is the one place in the course where
// showing crews the real thing, not a simplified stand-in, actually
// matters (they need to recognize the placard on the truck next to
// them, not a cartoon of it). A few of these (2, 6, 9) show more than
// one placard side by side because CCOHS's source image does — that's
// the division/sub-class detail mentioned earlier, left in rather than
// cropped out.
const TDG_PLACARD_IMAGES = {
  1: { src: 'https://www.ccohs.ca/images/oshanswers/class-1-explosives.gif', alt: 'Class 1 — Explosives placard' },
  2: { src: 'https://www.ccohs.ca/images/oshanswers/class-2-gases.png', alt: 'Class 2 — Gases placards (flammable, non-flammable/non-toxic, toxic, oxidizing)' },
  3: { src: 'https://www.ccohs.ca/images/oshanswers/class-3-flammable-liquids.gif', alt: 'Class 3 — Flammable Liquids placard' },
  4: { src: 'https://www.ccohs.ca/images/oshanswers/class-4-substances.gif', alt: 'Class 4 — Flammable Solids placard' },
  5: { src: 'https://www.ccohs.ca/images/oshanswers/class-5-oxidizing-substances.gif', alt: 'Class 5 — Oxidizing Substances placard' },
  6: { src: 'https://www.ccohs.ca/images/oshanswers/class-6-toxic-infectious-substances.gif', alt: 'Class 6 — Toxic and Infectious Substances placards' },
  7: { src: 'https://www.ccohs.ca/images/oshanswers/class-7-radioactive-materials.gif', alt: 'Class 7 — Radioactive Materials placard' },
  8: { src: 'https://www.ccohs.ca/images/oshanswers/class-8-corrosive-substances.gif', alt: 'Class 8 — Corrosive Substances placard' },
  9: { src: 'https://www.ccohs.ca/images/oshanswers/class-9-miscellaneous-products.gif', alt: 'Class 9 — Miscellaneous Products placards' },
};
function TdgPlacard({ classNum, size = 84, animateClass = '' }) {
  const img = TDG_PLACARD_IMAGES[classNum] || TDG_PLACARD_IMAGES[9];
  return (
    <div
      className={animateClass}
      style={{
        width: size, height: size, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        background: '#fff', borderRadius: 10, padding: 6, boxSizing: 'border-box', position: 'relative',
        boxShadow: '0 2px 8px #00000022',
      }}
    >
      {/* faint class number sits behind the image so something still
          reads even if the image fails to load (e.g. no signal) */}
      <span style={{ position: 'absolute', fontWeight: 800, fontSize: size * 0.32, color: '#e2e2e2' }}>{classNum}</span>
      <img
        src={img.src}
        alt={img.alt}
        loading="lazy"
        style={{ position: 'relative', maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
        onError={(e) => { e.currentTarget.style.display = 'none'; }}
      />
    </div>
  );
}
// Which pictogram(s) to show alongside each WHMIS module/paragraph slide in
// the video — keyed by "moduleIndex-paragraphIndex" (0-based, matching the
// order in TRAINING_COURSES.whmis.modules). Only the pictogram module and
// the couple of paragraphs elsewhere that name a specific symbol get one;
// everything else shows no icon.
const WHMIS_SLIDE_PICTOGRAMS = {
  '3-0': ['flame', 'flameOverCircle', 'explodingBomb', 'gasCylinder', 'corrosion', 'skullCrossbones', 'healthHazard', 'exclamation', 'biohazard'],
  '3-1': ['flame', 'corrosion', 'gasCylinder'],
};
// TDG's version of the same idea — module 1 (the 9 classes) shows the
// relevant placard numbers; module 3 (safety marks) shows the one placard
// crews will actually see day to day (diesel, Class 3).
const TDG_SLIDE_PICTOGRAMS = {
  '1-0': [1, 2, 3, 4],
  '1-1': [5, 6, 7, 8, 9],
  '1-2': [3],
  '3-0': [3],
};
// Course-keyed lookup so buildCourseSlides can pull the right pictogram
// set no matter which course it's flattening, instead of hardcoding
// WHMIS's constant — see also SLIDE_ILLUSTRATION_BY_COURSE below.
const SLIDE_PICTOGRAMS_BY_COURSE = {
  whmis: WHMIS_SLIDE_PICTOGRAMS,
  tdg: TDG_SLIDE_PICTOGRAMS,
};
// Accent color pair per WHMIS module — vivid, saturated colors picked
// from the standard safety-signage palette (blue = informational, green =
// safe/procedural, amber/orange = caution/warning, red = danger) rather
// than muted tones, so the full-screen video reads as vibrant rather than
// flat. color is the lighter/primary shade (also used for the worker's
// vest and quiz highlight color); colorDark is the gradient's bottom
// shade — both fully opaque, no transparency, so the video is its own
// solid screen rather than a tint over the page behind it.
const MODULE_BACKGROUND = [
  { color: '#0072CE', colorDark: '#003E7E' }, // 0: What is WHMIS — safety blue (informational)
  { color: '#00A651', colorDark: '#00642F' }, // 1: Rights & responsibilities — safety green
  { color: '#F2A900', colorDark: '#B37D00' }, // 2: Labels — safety amber/caution
  { color: '#FF6A13', colorDark: '#CC540F' }, // 3: Pictograms — safety orange/warning
  { color: '#0057B8', colorDark: '#00305F' }, // 4: SDS — a second, deeper safety blue
  { color: '#4CAF50', colorDark: '#2E7D32' }, // 5: Safe handling / PPE — a second, brighter green
  { color: '#E4002B', colorDark: '#A3001F' }, // 6: Spills / emergency — safety red/danger
];
// TDG's own module→color mapping — same 7-color safety-signage palette
// as WHMIS above (kept identical so the two courses read as one visual
// family) but re-ordered to fit TDG's own module themes rather than
// reusing WHMIS's order by coincidence of position.
const TDG_MODULE_BACKGROUND = [
  { color: '#0072CE', colorDark: '#003E7E' }, // 0: What is TDG — safety blue (informational)
  { color: '#FF6A13', colorDark: '#CC540F' }, // 1: The 9 classes — safety orange/warning
  { color: '#F2A900', colorDark: '#B37D00' }, // 2: Shipping documents — safety amber (paperwork/procedure)
  { color: '#0057B8', colorDark: '#00305F' }, // 3: Placards & labels — a second, deeper safety blue (official signage)
  { color: '#4CAF50', colorDark: '#2E7D32' }, // 4: Handling at Harder Contracting — safety green (procedural)
  { color: '#E4002B', colorDark: '#A3001F' }, // 5: Emergency response — safety red/danger
  { color: '#00A651', colorDark: '#00642F' }, // 6: Training & certification — a second safety green
];
// Job-hazard course module colors, cycled task-by-task. Same
// safety-signage palette family as WHMIS/TDG above (kept visually
// consistent across all three course types), extended to 13 colors —
// the most tasks any single role has (Crawler Operator) — and shared by
// every job-hazard course rather than one array per role, since they're
// all the same task-count-varies-by-role shape and don't need bespoke
// per-role coloring the way WHMIS/TDG's fixed 7-module structure does.
const JOB_HAZARD_MODULE_BACKGROUND = [
  { color: '#0072CE', colorDark: '#003E7E' },
  { color: '#F2A900', colorDark: '#B37D00' },
  { color: '#009688', colorDark: '#00695C' },
  { color: '#FF6A13', colorDark: '#CC540F' },
  { color: '#0057B8', colorDark: '#00305F' },
  { color: '#E4002B', colorDark: '#A3001F' },
  { color: '#8A6AB0', colorDark: '#5C4680' },
  { color: '#4CAF50', colorDark: '#2E7D32' },
  { color: '#00A651', colorDark: '#00642F' },
  { color: '#3E7CB1', colorDark: '#26516F' },
  { color: '#C2185B', colorDark: '#870E42' },
  { color: '#8A6A3A', colorDark: '#5C4526' },
  { color: '#33404D', colorDark: '#1F262E' },
  { color: '#607D8B', colorDark: '#37474F' },
  { color: '#D9822B', colorDark: '#A35F17' },
  { color: '#5C6BC0', colorDark: '#3949AB' },
  { color: '#8D6E63', colorDark: '#5D4037' },
  { color: '#26A69A', colorDark: '#00897B' },
];
const MODULE_BACKGROUND_BY_COURSE = {
  whmis: MODULE_BACKGROUND,
  tdg: TDG_MODULE_BACKGROUND,
  // Every orientation video shares the same palette above.
  ...Object.keys(ORIENTATION_AUTO_COURSES).reduce((acc, k) => { acc[k] = JOB_HAZARD_MODULE_BACKGROUND; return acc; }, {}),
};

// Small full-color prop icons — what the cartoon worker below is shown
// holding/gesturing toward on each slide. Kept in their own object so a
// single WorkerFigure component can carry any of them without needing a
// bespoke full scene per slide.
const WORKER_PROPS = {
  tag: (
    <g>
      <path d="M2 -14h20a4 4 0 014 4v14a4 4 0 01-1.2 2.8L4 24 -8 6.8A4 4 0 01-9.2 4L2 -14z" fill="#F2C230" stroke="#1B1F19" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="14" cy="-6" r="2.6" fill="#1B1F19" />
    </g>
  ),
  handshake: (
    <g stroke="#1B1F19" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M-16 0l10-6 6 3 8-5 8 5-4 7-8 4-6-3-8 4z" fill="#F2C230" />
      <path d="M-6 -6l6 3 8 -5" fill="none" />
    </g>
  ),
  clipboard: (
    <g stroke="#1B1F19" strokeWidth="1.6" strokeLinejoin="round">
      <rect x="-12" y="-18" width="24" height="32" rx="3" fill="#fff" />
      <rect x="-6" y="-21" width="12" height="6" rx="2" fill="#E8703A" />
      <path d="M-7 -6h14M-7 1h14M-7 8h9" stroke="#7A8570" strokeWidth="1.6" />
    </g>
  ),
  chart: (
    <g stroke="#1B1F19" strokeWidth="1.6" strokeLinejoin="round">
      <rect x="-14" y="-16" width="28" height="20" rx="2" fill="#fff" />
      <rect x="10" y="4" width="2.4" height="20" fill="#8A6A3A" stroke="none" />
      <rect x="-2" y="9" width="18" height="12" fill="#8A6A3A" stroke="none" />
      <rect x="-8" y="-11" width="7" height="7" rx="1" fill="#E8703A" transform="rotate(45 -4.5 -7.5)" />
      <rect x="2" y="-11" width="7" height="7" rx="1" fill="#F2C230" transform="rotate(45 5.5 -7.5)" />
    </g>
  ),
  ppe: (
    <g stroke="#1B1F19" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M-14 -8a8 5 0 0116 0v3a8 5 0 01-16 0z" fill="#3E7CB1" />
      <path d="M-6 -8a8 5 0 0116 0" fill="none" />
      <path d="M-2 -8h4" stroke="#fff" strokeWidth="1.2" />
      <path d="M-4 6c-4 0-6 3-6 7s3 6 6 4l2-5v-4z M4 6c4 0 6 3 6 7s-3 6-6 4l-2-5v-4z" fill="#F2C230" />
    </g>
  ),
  storage: (
    <g stroke="#1B1F19" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M-14 -18h28" strokeWidth="2.4" />
      <path d="M-14 4h28" strokeWidth="2.4" />
      <rect x="-9" y="-15" width="9" height="12" rx="1" fill="#E8703A" />
      <rect x="2" y="-13" width="8" height="10" rx="1" fill="#F2C230" />
      <rect x="-6" y="7" width="10" height="10" rx="1" fill="#3E7CB1" />
    </g>
  ),
  spill: (
    <g stroke="#1B1F19" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M-16 14c-2 6 2 10 16 10s18-4 16-10c-3-7-30-7-32 0z" fill="#8A6AB0" />
      <path d="M8 -18L18 4H-2L8 -18z" fill="#F2C230" />
      <path d="M8 -11v7M8 -1v2" stroke="#1B1F19" strokeWidth="1.8" strokeLinecap="round" />
    </g>
  ),
  firstaid: (
    <g stroke="#1B1F19" strokeWidth="1.6" strokeLinejoin="round">
      <rect x="-14" y="-14" width="28" height="24" rx="4" fill="#fff" />
      <rect x="-14" y="-14" width="28" height="7" rx="2" fill="#E8703A" stroke="none" />
      <path d="M-3 -3h6M0 -6v6" stroke="#E8703A" strokeWidth="2.4" strokeLinecap="round" />
    </g>
  ),
  thumbsup: (
    <g stroke="#1B1F19" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M-4 -4v18h-10V4z" fill="#F2C230" />
      <path d="M-4 -4l3-10a3 3 0 016 1l-1 9h9a3 3 0 013 4l-4 12a4 4 0 01-4 3H-4z" fill="#E8B08A" />
    </g>
  ),
  book: (
    <g stroke="#1B1F19" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M-14 -12c5-3 10-3 14 0v20c-4-3-9-3-14 0z" fill="#3E7CB1" />
      <path d="M0 -12c5-3 10-3 14 0v20c-4-3-9-3-14 0z" fill="#5C9668" />
    </g>
  ),
  mask: (
    <g stroke="#1B1F19" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M-13 -2a13 10 0 0126 0c0 7-6 12-13 12s-13-5-13-12z" fill="#fff" />
      <circle cx="-5" cy="-2" r="4.5" fill="#8A97A6" />
      <circle cx="5" cy="-2" r="4.5" fill="#8A97A6" />
      <path d="M-13 -2h-6M13 -2h6" strokeWidth="2" />
    </g>
  ),
  toolbox: (
    <g stroke="#1B1F19" strokeWidth="1.6" strokeLinejoin="round">
      <rect x="-15" y="-4" width="30" height="18" rx="3" fill="#E8703A" />
      <path d="M-8 -4v-6a4 4 0 014-4h8a4 4 0 014 4v6" fill="none" />
      <rect x="-15" y="3" width="30" height="4" fill="#1B1F19" stroke="none" opacity="0.25" />
    </g>
  ),
  question: (
    <g stroke="#1B1F19" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="0" cy="-2" r="16" fill="#F2C230" stroke="none" />
      <path d="M-5 -8a5 5 0 019 3c0 3-4 4-4 8" fill="none" />
      <circle cx="0" cy="9" r="1.6" fill="#1B1F19" stroke="none" />
    </g>
  ),
  // TDG-specific props, added alongside the WHMIS set above so
  // WorkerFigure can carry either course's icons interchangeably.
  placard: (
    <g stroke="#1B1F19" strokeWidth="1.6" strokeLinejoin="round">
      <rect x="-9" y="-9" width="18" height="18" rx="2" fill="#E4002B" stroke="#fff" strokeWidth="1.4" transform="rotate(45)" />
      <path d="M0 -6c-2 3-4 4-4 7a4 4 0 008 0c0-2-1-3-2-4 .1 1-.1 2-.6 2.6-.1-2-1-3-1.4-5.6z" fill="#fff" stroke="none" />
    </g>
  ),
  truck: (
    <g stroke="#1B1F19" strokeWidth="1.6" strokeLinejoin="round">
      <rect x="-16" y="-6" width="20" height="14" rx="2" fill="#3E7CB1" />
      <path d="M4 -6h8l7 8v6h-15z" fill="#8A97A6" />
      <circle cx="-9" cy="10" r="4" fill="#1B1F19" stroke="none" />
      <circle cx="8" cy="10" r="4" fill="#1B1F19" stroke="none" />
      <circle cx="-9" cy="10" r="1.5" fill="#fff" stroke="none" />
      <circle cx="8" cy="10" r="1.5" fill="#fff" stroke="none" />
    </g>
  ),
  folder: (
    <g stroke="#1B1F19" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M-14 -10h11l3 4h14v20h-28z" fill="#F2C230" />
      <path d="M-14 -6h28" stroke="#1B1F19" strokeWidth="1.2" opacity="0.35" />
    </g>
  ),
  radio: (
    <g stroke="#1B1F19" strokeWidth="1.6" strokeLinejoin="round">
      <rect x="-8" y="-6" width="16" height="24" rx="3" fill="#33404D" />
      <rect x="-2" y="-16" width="4" height="10" rx="1.5" fill="#8A97A6" />
      <circle cx="0" cy="2" r="2.4" fill="#E8703A" stroke="none" />
      <rect x="-5" y="8" width="10" height="6" rx="1" fill="#8A97A6" stroke="none" />
    </g>
  ),
  // Job-hazard-course-specific props, added alongside the WHMIS/TDG sets
  // above so a forestry/heavy-equipment course can carry icons that
  // don't come up in a chemical-handling or road-transport context.
  machine: (
    <g stroke="#1B1F19" strokeWidth="1.6" strokeLinejoin="round">
      <rect x="-14" y="-6" width="16" height="14" rx="2" fill="#F2C230" />
      <path d="M2 -2l14 -10 4 2 -10 12z" fill="#8A97A6" />
      <rect x="-16" y="8" width="24" height="6" rx="2" fill="#1B1F19" opacity="0.55" stroke="none" />
      <circle cx="-11" cy="14" r="3" fill="#1B1F19" stroke="none" />
      <circle cx="3" cy="14" r="3" fill="#1B1F19" stroke="none" />
    </g>
  ),
  flame: (
    <g strokeLinejoin="round">
      <path d="M0 -18c6 8 10 14 6 22a8 8 0 01-16 0c-2-5 0-8 3-11 0 4 2 6 4 6-1-6 1-12 3-17z" fill="#E8703A" stroke="#1B1F19" strokeWidth="1.6" />
      <path d="M0 -4c2 3 3 6 1 9a3 3 0 01-6 0c-1-2 0-4 1-5 0 2 1 3 2 3-.5-3 .5-5 2-7z" fill="#F2C230" stroke="none" />
    </g>
  ),
  snowflake: (
    <g stroke="#3E7CB1" strokeWidth="2" strokeLinecap="round">
      <path d="M0 -16v32M-14 -8l28 16M14 -8l-28 16" />
      <path d="M0 -16l-4 4M0 -16l4 4M0 16l-4-4M0 16l4-4M-14 -8l5 1M-14 -8l1 5M14 -8l-5 1M14 -8l-1 5M-14 8l5-1M-14 8l1-5M14 8l-5-1M14 8l-1-5" strokeWidth="1.6" />
    </g>
  ),
};
// A friendly cartoon worker — hard hat, safety vest, one arm gesturing
// toward whichever prop icon fits the slide (see WORKER_PROPS above and
// WHMIS_SLIDE_ILLUSTRATION below). One consistent character makes a much
// better base for genuine per-slide variety than trying to hand-draw a
// fully unique scene for every single slide — the prop is what changes,
// so every slide still looks different, but the figure stays coherent
// and recognizable throughout the video.
function WorkerFigure({ propKey, vestColor = '#E8703A', size = 260 }) {
  return (
    <svg viewBox="-60 -90 120 190" width={size} height={size * 190 / 120} style={{ overflow: 'visible' }}>
      {/* legs */}
      <path d="M-10 40v30a4 4 0 004 4h4l1-34z M10 40v30a4 4 0 01-4 4h-4l-1-34z" fill="#33404D" stroke="#1B1F19" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M-13 70h9l1 6h-11z M13 70h-9l-1 6h11z" fill="#20242A" stroke="#1B1F19" strokeWidth="1.6" strokeLinejoin="round" />
      {/* torso + vest */}
      <path d="M-16 -2c0-10 7-16 16-16s16 6 16 16v30a6 6 0 01-6 6h-20a6 6 0 01-6-6z" fill={vestColor} stroke="#1B1F19" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M-3 -16v52M3 -16v52" stroke="#F2C230" strokeWidth="2.2" opacity="0.9" />
      {/* left arm (static, resting) */}
      <path d="M-16 -4c-6 2-9 8-8 16" fill="none" stroke="#E8B08A" strokeWidth="7" strokeLinecap="round" />
      {/* head + hard hat */}
      <circle cx="0" cy="-30" r="12" fill="#E8B08A" stroke="#1B1F19" strokeWidth="1.6" />
      <path d="M-13 -34a13 10 0 0126 0z" fill="#F2C230" stroke="#1B1F19" strokeWidth="1.6" strokeLinejoin="round" />
      <rect x="-15" y="-35" width="30" height="4" rx="2" fill="#D9A61E" stroke="#1B1F19" strokeWidth="1.2" />
      {/* right arm, raised toward the prop */}
      <path d="M15 0c8-2 14-10 15-22" fill="none" stroke="#E8B08A" strokeWidth="7" strokeLinecap="round" />
      <g transform="translate(30, -26) scale(0.85)">{WORKER_PROPS[propKey] || WORKER_PROPS.question}</g>
    </svg>
  );
}
// One consistent equipment/role icon per job-hazard course (see
// `course.icon` in TRAINING_COURSES), shown in the same spot the cartoon
// WorkerFigure occupies on WHMIS/TDG slides — a white badge circle with
// a bold line-art glyph, same visual family as a road/safety sign icon
// rather than a full illustrated scene. One glyph per JOB_HAZARDS role
// key; `default` covers any role that doesn't have one yet.
const JOB_ROLE_GLYPHS = {
  buncherOperator: (
    <>
      <rect x="-30" y="-6" width="34" height="26" rx="4" />
      <path d="M4 -6l24 -18" />
      <circle cx="30" cy="-26" r="10" />
      <path d="M22 -26h16M30 -34v16M24.3 -31.7l11.4 11.4M35.7 -31.7l-11.4 11.4" />
      <circle cx="-18" cy="26" r="7" /><circle cx="4" cy="26" r="7" />
    </>
  ),
  crawlerOperator: (
    <>
      <rect x="-22" y="-10" width="30" height="22" rx="4" />
      <rect x="-40" y="-6" width="14" height="26" rx="2" />
      <rect x="-40" y="22" width="72" height="8" rx="4" />
    </>
  ),
  processorOperator: (
    <>
      <rect x="-30" y="-6" width="30" height="24" rx="4" />
      <path d="M0 -6l22 -14" />
      <rect x="18" y="-30" width="22" height="14" rx="3" />
      <path d="M22 -23h14" />
      <circle cx="-18" cy="26" r="7" /><circle cx="2" cy="26" r="7" />
    </>
  ),
  excavatorOperator: (
    <>
      <rect x="-30" y="-8" width="30" height="22" rx="4" />
      <path d="M-4 -8l20 -20 14 6 -14 20z" />
      <path d="M14 -2c4 4 4 10 0 14l-10 4 2-12z" />
      <circle cx="-18" cy="20" r="7" /><circle cx="2" cy="20" r="7" />
    </>
  ),
  graderOperator: (
    <>
      <rect x="-24" y="-14" width="30" height="18" rx="3" />
      <path d="M-40 18h68" />
      <path d="M-30 18v-6M28 18v-6" />
      <circle cx="-30" cy="26" r="6" /><circle cx="28" cy="26" r="6" />
    </>
  ),
  logLoaderOperator: (
    <>
      <rect x="-30" y="-6" width="30" height="24" rx="4" />
      <path d="M0 -6l22 -16" />
      <path d="M18 -26c-6 2-8 8-6 14M26 -26c6 2 8 8 6 14" />
      <ellipse cx="22" cy="-8" rx="12" ry="5" />
      <circle cx="-18" cy="26" r="7" /><circle cx="2" cy="26" r="7" />
    </>
  ),
  skidderOperator: (
    <>
      <rect x="-32" y="-10" width="28" height="20" rx="4" />
      <path d="M-4 10c6 6 6 14 0 18" />
      <ellipse cx="14" cy="30" rx="16" ry="5" />
      <circle cx="-24" cy="18" r="7" /><circle cx="-4" cy="18" r="7" />
    </>
  ),
  logTruckDriver: (
    <>
      <rect x="-38" y="-4" width="16" height="18" rx="2" />
      <path d="M-22 -4h6l6 8v10h-12z" />
      <rect x="-6" y="-10" width="42" height="14" rx="2" />
      <circle cx="4" cy="-3" r="4" /><circle cx="16" cy="-3" r="4" /><circle cx="28" cy="-3" r="4" />
      <circle cx="-30" cy="18" r="6" /><circle cx="20" cy="18" r="6" />
    </>
  ),
  lowBedding: (
    <>
      <rect x="-38" y="-4" width="16" height="18" rx="2" />
      <path d="M-22 -4h6l6 8v10h-12z" />
      <rect x="-6" y="10" width="46" height="6" rx="2" />
      <rect x="4" y="-2" width="22" height="12" rx="2" />
      <circle cx="-30" cy="18" r="6" /><circle cx="30" cy="18" r="6" />
    </>
  ),
  cook: (
    <>
      <path d="M-16 10h32v10a4 4 0 01-4 4h-24a4 4 0 01-4-4z" />
      <path d="M-14 10c-6 -4 -6 -14 2 -16 1 -6 8 -8 12 -3 4 -5 12 -2 11 5 8 1 8 12 1 14z" />
    </>
  ),
  campAttendantChainsawOperator: (
    <>
      <rect x="-8" y="-6" width="20" height="16" rx="4" />
      <path d="M12 -2h26" />
      <path d="M12 -10h26v4h-26z" />
      <path d="M14 -10v-4M20 -10v-4M26 -10v-4M32 -10v-4" />
      <path d="M-8 2c-8 2 -12 8 -12 14" />
    </>
  ),
  mechanic: (
    <path d="M-22 -6a10 10 0 0114-9l-7 7 4 4 7-7a10 10 0 01-9 14L-22 22l-9-9z" />
  ),
  managerSupervisor: (
    <>
      <rect x="-18" y="-22" width="36" height="46" rx="4" />
      <rect x="-8" y="-26" width="16" height="8" rx="2" />
      <path d="M-10 -4l6 6 14-14" />
    </>
  ),
  safetyAdmin: (
    <>
      <path d="M0 -26l22 8v14c0 14-10 24-22 30-12-6-22-16-22-30v-14z" />
      <path d="M-10 0l7 7 15-15" />
    </>
  ),
  default: (
    <path d="M0 -22a22 22 0 100 44 22 22 0 000-44zM0 -8v10M0 10v2" />
  ),
};
function JobRoleIcon({ roleKey, size = 168, color = '#1B1F19' }) {
  const glyph = JOB_ROLE_GLYPHS[roleKey] || JOB_ROLE_GLYPHS.default;
  return (
    <div style={{ width: size, height: size, borderRadius: '50%', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 18px #00000033', flexShrink: 0 }}>
      <svg viewBox="-50 -50 100 100" width={size * 0.62} height={size * 0.62} style={{ overflow: 'visible' }}>
        <g fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
          {glyph}
        </g>
      </svg>
    </div>
  );
}
// A course's `icon` field is a JOB_HAZARDS role key (e.g. 'buncherOperator').
// Where that role has a matching Unit Numbers machine type (buncher,
// processor, skidder, loader, crawler, grader), the course badge shows the
// real uploaded icon for that machine type instead of the generic line-art
// glyph — same photo already used for that unit type on the map. Roles
// with no equipment counterpart (cook, mechanic, manager, etc.) keep the
// JobRoleIcon glyph.
const JOB_ROLE_TO_MACHINE_TYPE = {
  buncherOperator: 'buncher',
  processorOperator: 'processor',
  skidderOperator: 'skidder',
  logLoaderOperator: 'loader',
  crawlerOperator: 'crawler',
  graderOperator: 'grader',
};
function CourseRoleIcon({ roleKey, machineIcon, size = 168, color = '#1B1F19' }) {
  if (machineIcon) {
    return (
      <div style={{ width: size, height: size, borderRadius: '50%', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 18px #00000033', flexShrink: 0, overflow: 'hidden' }}>
        <img src={machineIcon} alt="" style={{ width: '82%', height: '82%', objectFit: 'contain' }} />
      </div>
    );
  }
  return <JobRoleIcon roleKey={roleKey} size={size} color={color} />;
}
// A small looping animated scene — a stick figure pouring one chemical
// A small looping animated scene — a stick figure pouring two chemicals
// together right in his own hands, then a jagged comic-style burst
// balloons up over him with the warning printed inside the burst itself
// — for the one slide that specifically warns against mixing chemicals.
// Distinct from the static WorkerFigure+prop treatment everywhere else
// on purpose: this is the one moment in the course where seeing the
// consequence play out matters more than a held pose. Runs on its own
// internal timer, looping continuously while the slide is on screen —
// same "just plays in the background" idea as the pictogram animations.
// MIX_BURST_PATH is a 14-point jagged star (comic "BANG" cloud shape,
// not a fluffy cloud), generated once outside the component since it's
// just a fixed shape scaled up via CSS.
const MIX_BURST_PATH = 'M 0,-34 L 4,-17.5 L 14.8,-30.6 L 11.2,-14.1 L 26.6,-21.2 L 16.2,-7.8 L 33.1,-7.6 L 18,0 L 33.1,7.6 L 16.2,7.8 L 26.6,21.2 L 11.2,14.1 L 14.8,30.6 L 4,17.5 L 0,34 L -4,17.5 L -14.8,30.6 L -11.2,14.1 L -26.6,21.2 L -16.2,7.8 L -33.1,7.6 L -18,0 L -33.1,-7.6 L -16.2,-7.8 L -26.6,-21.2 L -11.2,-14.1 L -14.8,-30.6 L -4,-17.5 Z';
function MixExplosionScene({ size = 200 }) {
  const [phase, setPhase] = useState('mixing'); // 'mixing' -> 'burst' (balloons up and holds with text) -> back to 'mixing'
  useEffect(() => {
    const delay = phase === 'mixing' ? 2600 : 2800;
    const t = setTimeout(() => setPhase((p) => (p === 'mixing' ? 'burst' : 'mixing')), delay);
    return () => clearTimeout(t);
  }, [phase]);

  return (
    <div style={{ position: 'relative', width: size, height: size * 190 / 120 }}>
      <svg viewBox="-60 -90 120 190" width="100%" height="100%" style={{ overflow: 'visible' }}>
        {/* stick figure, hands together at chest height pouring one
            container into the other. Fades back during the burst so the
            warning reads clearly on top of him. */}
        <g style={{ transition: 'opacity 0.3s ease', opacity: phase === 'burst' ? 0.2 : 1 }}>
          <circle cx="0" cy="-58" r="9" fill="#E8B08A" stroke="#1B1F19" strokeWidth="1.6" />
          <path d="M-9 -61a9 7 0 0118 0z" fill="#F2C230" stroke="#1B1F19" strokeWidth="1.4" strokeLinejoin="round" />
          <line x1="0" y1="-49" x2="0" y2="20" stroke="#1B1F19" strokeWidth="3" strokeLinecap="round" />
          <line x1="0" y1="20" x2="-10" y2="38" stroke="#1B1F19" strokeWidth="3" strokeLinecap="round" />
          <line x1="0" y1="20" x2="10" y2="38" stroke="#1B1F19" strokeWidth="3" strokeLinecap="round" />
          {/* left arm + container, held steady */}
          <line x1="0" y1="-40" x2="-8" y2="-14" stroke="#1B1F19" strokeWidth="3" strokeLinecap="round" />
          <path d="M-13 -20h10l-1 9a4 4 0 01-8 0z" fill="#fff" stroke="#1B1F19" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M-12 -14h8" stroke="#5C9668" strokeWidth="3" />
          {/* right arm, tipping its container into the left one */}
          <g className={phase === 'mixing' ? 'mix-pour-arm' : ''} style={{ transformBox: 'fill-box', transformOrigin: '6px -14px' }}>
            <line x1="0" y1="-40" x2="8" y2="-14" stroke="#1B1F19" strokeWidth="3" strokeLinecap="round" />
            <path d="M4 -24l9 -3 3 2 -6 11a3.5 3.5 0 01-6-2z" fill="#8A6AB0" stroke="#1B1F19" strokeWidth="1.2" strokeLinejoin="round" />
          </g>
        </g>

        {/* burst — jagged comic "bang" shape, balloons up from between his
            hands to hover over him, with the warning printed inside it */}
        {phase === 'burst' && (
          <g transform="translate(0,-24)" className="mix-burst-pop">
            <path d={MIX_BURST_PATH} fill="#FF6A13" stroke="#E4002B" strokeWidth="2.5" strokeLinejoin="round" transform="scale(1.9)" />
          </g>
        )}
      </svg>

      {phase === 'burst' && (
        <div
          className="mix-burst-text"
          style={{
            position: 'absolute', top: '30%', left: '50%', transform: 'translate(-50%, -50%)',
            color: '#fff', fontWeight: 800, fontSize: 13, lineHeight: 1.15, textAlign: 'center',
            width: '68%', textShadow: '0 1px 3px #00000066',
          }}
        >
          DON'T<br />DO THAT
        </div>
      )}
    </div>
  );
}
// TDG's equivalent looping cautionary scene — same pop/text mechanism as
// MixExplosionScene above (a held pose that periodically interrupts
// itself with a comic burst + printed warning), but built around TDG's
// own content instead of WHMIS's: a placard on a trailer that flips
// blank partway through the loop, landing on "PLACARD MUST MATCH LOAD"
// (module 3's point about never leaving up a placard for a load that's
// no longer on board). Reuses MIX_BURST_PATH/mix-burst-pop/mix-burst-text
// so the burst itself looks identical between courses — only the scene
// leading into it differs.
function PlacardMismatchScene({ size = 200 }) {
  const [phase, setPhase] = useState('flip'); // 'flip' -> 'burst' -> back to 'flip'
  useEffect(() => {
    const delay = phase === 'flip' ? 2600 : 2800;
    const t = setTimeout(() => setPhase((p) => (p === 'flip' ? 'burst' : 'flip')), delay);
    return () => clearTimeout(t);
  }, [phase]);

  return (
    <div style={{ position: 'relative', width: size, height: size * 190 / 120 }}>
      <svg viewBox="-60 -90 120 190" width="100%" height="100%" style={{ overflow: 'visible' }}>
        {/* simple trailer silhouette with a placard on its side, the
            whole scene fading back during the burst so the warning
            reads clearly on top, same as MixExplosionScene's figure. */}
        <g style={{ transition: 'opacity 0.3s ease', opacity: phase === 'burst' ? 0.2 : 1 }} transform="translate(0, -10)">
          <rect x="-34" y="-14" width="52" height="30" rx="3" fill="#3E7CB1" stroke="#1B1F19" strokeWidth="2" strokeLinejoin="round" />
          <path d="M18 -14h12l10 11v19h-22z" fill="#8A97A6" stroke="#1B1F19" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="-22" cy="20" r="7" fill="#1B1F19" stroke="none" />
          <circle cx="8" cy="20" r="7" fill="#1B1F19" stroke="none" />
          <circle cx="-22" cy="20" r="2.4" fill="#fff" stroke="none" />
          <circle cx="8" cy="20" r="2.4" fill="#fff" stroke="none" />
          {/* the placard — flips to blank white and back, on its own
              timer tied to the 'flip' phase via the placard-flip-el
              CSS animation rather than the outer phase toggle, so it
              keeps cycling smoothly through both phases. */}
          <g transform="translate(-8, 0)">
            <rect x="-9" y="-9" width="18" height="18" rx="2" fill="#E4002B" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" transform="rotate(45)" className="placard-flip-el" />
          </g>
        </g>

        {phase === 'burst' && (
          <g transform="translate(0,-24)" className="mix-burst-pop">
            <path d={MIX_BURST_PATH} fill="#FF6A13" stroke="#E4002B" strokeWidth="2.5" strokeLinejoin="round" transform="scale(1.9)" />
          </g>
        )}
      </svg>

      {phase === 'burst' && (
        <div
          className="mix-burst-text"
          style={{
            position: 'absolute', top: '30%', left: '50%', transform: 'translate(-50%, -50%)',
            color: '#fff', fontWeight: 800, fontSize: 12, lineHeight: 1.15, textAlign: 'center',
            width: '72%', textShadow: '0 1px 3px #00000066',
          }}
        >
          PLACARD MUST<br />MATCH LOAD
        </div>
      )}
    </div>
  );
}
// Which prop the worker holds on each slide — keyed the same way as
// WHMIS_SLIDE_PICTOGRAMS ("moduleIndex-paragraphIndex"), plus a
// "title-N" key for each module's title slide. Every entry here is
// deliberately different from its neighbors so consecutive slides in the
// same module still look distinct, not just different between modules.
const WHMIS_SLIDE_ILLUSTRATION = {
  'title-0': 'thumbsup', '0-0': 'storage', '0-1': 'clipboard', '0-2': 'chart',
  'title-1': 'handshake', '1-0': 'book', '1-1': 'tag', '1-2': 'clipboard', '1-3': 'ppe',
  'title-2': 'tag', '2-0': 'clipboard', '2-1': 'storage', '2-2': 'spill',
  'title-3': 'chart', '3-0': 'chart', '3-1': 'toolbox', '3-2': 'book',
  'title-4': 'clipboard', '4-0': 'storage', '4-1': 'book', '4-2': 'firstaid',
  'title-5': 'ppe', '5-0': 'ppe', '5-1': 'storage', '5-2': 'mixExplosion',
  'title-6': 'firstaid', '6-0': 'firstaid', '6-1': 'spill', '6-2': 'thumbsup',
};
// TDG's version of the same map — same "title-N" / "moduleIndex-
// paragraphIndex" keying, own set of props (placard, truck, folder,
// radio) mixed in alongside the WHMIS-shared ones (clipboard, storage,
// toolbox, question, book...) wherever they genuinely fit TDG content.
const TDG_SLIDE_ILLUSTRATION = {
  'title-0': 'truck', '0-0': 'placard', '0-1': 'truck', '0-2': 'question',
  'title-1': 'clipboard', '1-0': 'chart', '1-1': 'truck', '1-2': 'placard',
  'title-2': 'folder', '2-0': 'folder', '2-1': 'clipboard', '2-2': 'truck',
  'title-3': 'placard', '3-0': 'placard', '3-1': 'placardMismatch', '3-2': 'tag',
  'title-4': 'truck', '4-0': 'truck', '4-1': 'storage', '4-2': 'spill',
  'title-5': 'radio', '5-0': 'spill', '5-1': 'folder', '5-2': 'radio',
  'title-6': 'book', '6-0': 'book', '6-1': 'clipboard', '6-2': 'question',
};
// Course-keyed lookup mirroring SLIDE_PICTOGRAMS_BY_COURSE above, so the
// video slide-builders (buildCourseSlides and the inline copy in the
// video render) pull the right illustration map for whichever course is
// actually playing instead of hardcoding WHMIS's constant. Job-hazard
// courses don't use this — they show one consistent JobRoleIcon per
// course instead (see `course.icon` and the video render block) rather
// than a per-slide prop.
const SLIDE_ILLUSTRATION_BY_COURSE = {
  whmis: WHMIS_SLIDE_ILLUSTRATION,
  tdg: TDG_SLIDE_ILLUSTRATION,
};

// Set this to the company logo as a data URL (data:image/png;base64,...) to
// replace the built-in emblem on certificates.
const COMPANY_LOGO_DATA_URL = null;
function CompanyLogo({ size = 84 }) {
  if (COMPANY_LOGO_DATA_URL) return <img src={COMPANY_LOGO_DATA_URL} alt="Harder Contracting" style={{ height: size, width: 'auto', display: 'block', margin: '0 auto' }} />;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{ display: 'block', margin: '0 auto' }} role="img" aria-label="Harder Contracting">
      <circle cx="50" cy="50" r="47" fill="#2F4A2A" stroke="#B08D3C" strokeWidth="3" />
      <circle cx="50" cy="50" r="41" fill="none" stroke="#B08D3C" strokeWidth="1" />
      <path d="M50 11 L60 27 H55 L64 40 H57 L66 52 H34 L43 40 H36 L45 27 H40 Z" fill="#FAF7EE" />
      <rect x="47.5" y="52" width="5" height="7" fill="#FAF7EE" />
      <text x="50" y="80" textAnchor="middle" fontSize="13" fontWeight="bold" fill="#E8D9A8" style={{ fontFamily: 'Georgia, "Times New Roman", serif', letterSpacing: 1 }}>HARDER</text>
    </svg>
  );
}

function CertificateOfTraining({ record, course }) {
  const GOLD = '#B08D3C';
  const GREEN = '#2F4A2A';
  const INK = '#1B1F19';
  const serif = 'Georgia, "Times New Roman", serif';
  const fmtLong = (d) => d.toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' });
  const issuedDate = record.certIssuedAt ? new Date(record.certIssuedAt) : null;
  const expiresDate = record.certExpiresOn ? new Date(record.certExpiresOn + 'T00:00:00') : null;
  const certNo = record.id ? String(record.id).slice(-8).toUpperCase() : '';
  const sigBlock = (label, sig, signedName) => (
    <div style={{ textAlign: 'center' }}>
      <div style={{ height: 56, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
        {sig ? <img src={sig.dataUrl} alt={label} style={{ maxHeight: 54, maxWidth: '100%' }} /> : <span style={{ fontSize: 11, fontStyle: 'italic', color: '#777' }}>{label === 'Employee' ? 'Awaiting signature' : 'Awaiting countersignature'}</span>}
      </div>
      <div style={{ borderTop: `1px solid ${INK}`, marginTop: 4, paddingTop: 3 }}>
        <p style={{ fontSize: 11, fontWeight: 'bold', letterSpacing: 1, textTransform: 'uppercase' }}>{label} signature</p>
        {signedName && <p style={{ fontSize: 11 }}>{signedName}</p>}
        {sig && sig.signedAt && <p style={{ fontSize: 10, color: '#555' }}>{fmtLong(new Date(sig.signedAt))}</p>}
      </div>
    </div>
  );
  return (
    <div style={{ background: '#FAF7EE', color: INK, border: `3px double ${GOLD}`, padding: 6, borderRadius: 4, fontFamily: serif }}>
      <div style={{ border: `1px solid ${GREEN}`, padding: '22px 18px', textAlign: 'center' }}>
        <CompanyLogo />
        <p style={{ fontSize: 15, fontWeight: 'bold', letterSpacing: 3, textTransform: 'uppercase', color: GREEN, marginTop: 8 }}>{TRAINING_EMPLOYER.name}</p>
        <p style={{ fontSize: 11, color: '#555', marginTop: 2 }}>{TRAINING_EMPLOYER.address}</p>
        <div style={{ height: 1, background: GOLD, margin: '14px auto', width: '60%' }} />
        <p style={{ fontSize: 22, fontWeight: 'bold', letterSpacing: 4, textTransform: 'uppercase', color: GREEN }}>Certificate of Training</p>
        <p style={{ fontSize: 12, fontStyle: 'italic', color: '#555', marginTop: 12 }}>This certifies that</p>
        <p style={{ fontSize: 26, fontWeight: 'bold', margin: '4px 0 2px', borderBottom: `1px solid ${GOLD}`, display: 'inline-block', padding: '0 14px 2px' }}>{record.mechanic}</p>
        <p style={{ fontSize: 12, fontStyle: 'italic', color: '#555', marginTop: 10 }}>{record.noQuiz ? 'has watched in full' : 'has successfully completed and passed'}</p>
        <p style={{ fontSize: 19, fontWeight: 'bold', margin: '4px 0 12px' }}>{course.label}</p>
        <p style={{ fontSize: 11, color: '#444', lineHeight: 1.5, textAlign: 'left' }}><strong>Trained in:</strong> {course.modules.map((m) => m.title).join('; ')}</p>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 22, flexWrap: 'wrap', margin: '14px 0 4px', fontSize: 12 }}>
          {!record.noQuiz && <div><p style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: 1, color: '#777' }}>Score</p><p style={{ fontWeight: 'bold' }}>{record.scorePercent}%</p></div>}
          <div><p style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: 1, color: '#777' }}>{record.noQuiz ? 'Completed' : 'Date issued'}</p><p style={{ fontWeight: 'bold' }}>{issuedDate ? fmtLong(issuedDate) : 'Pending'}</p></div>
          {!record.noQuiz && <div><p style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: 1, color: '#777' }}>Valid until</p><p style={{ fontWeight: 'bold' }}>{expiresDate ? fmtLong(expiresDate) : 'Pending'}</p></div>}
        </div>

        {record.noQuiz ? (
          <p style={{ fontSize: 11, fontStyle: 'italic', color: '#666', marginTop: 14 }}>Completion recorded automatically by the Harder Contracting app.</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22, marginTop: 18 }}>
            {sigBlock('Employee', record.employeeSignature, record.mechanic)}
            {sigBlock('Employer', record.employerSignature, record.employerSignature && record.employerSignature.name)}
          </div>
        )}
        {certNo && <p style={{ fontSize: 9, color: '#888', marginTop: 14, letterSpacing: 1 }}>CERTIFICATE NO. {certNo}</p>}
      </div>
    </div>
  );
}

function TrainingMatrixAlertBanner({ trainingMatrix, onOpen }) {
  const flagged = trainingMatrix.filter((p) => {
    const s = trainingPersonStatus(p);
    return s === 'expired' || s === 'expiringSoon';
  });
  if (flagged.length === 0) return null;
  const expiredCount = flagged.filter((p) => trainingPersonStatus(p) === 'expired').length;
  return (
    <button
      onClick={onOpen}
      className="w-full text-left rounded-lg p-3 mb-6"
      style={{ background: '#E07A5F22', border: '1px solid #E07A5F' }}
    >
      <p className="text-sm font-bold" style={{ color: '#E07A5F' }}>
        🎓 Training Matrix — {flagged.length} {flagged.length === 1 ? 'person needs' : 'people need'} attention
        {expiredCount > 0 ? ` (${expiredCount} expired)` : ''}
      </p>
      <p className="text-xs mt-0.5" style={{ color: COLORS.inkDim }}>Tap to review</p>
    </button>
  );
}

function SafetyDocUploadForm({ uploading, onCancel, onSubmit }) {
  const [title, setTitle] = useState('');
  const [file, setFile] = useState(null);
  return (
    <div className="rounded-lg p-3 mt-2" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <input
        type="text"
        placeholder="Document title (e.g. Safety Manual 2026)"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        disabled={uploading}
        className="w-full mb-2 px-3 py-2 rounded-lg text-sm"
        style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
      />
      <label
        className="inline-block text-xs font-semibold px-3 py-2 rounded-lg mb-2 cursor-pointer"
        style={{ background: COLORS.surfaceRaised, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
      >
        {file ? file.name : 'Choose File'}
        <input
          type="file"
          accept=".pdf,.doc,.docx,image/*"
          className="hidden"
          disabled={uploading}
          onChange={(e) => setFile((e.target.files && e.target.files[0]) || null)}
        />
      </label>
      <div className="flex gap-2 mt-2">
        <Btn onClick={() => onSubmit(title, file)} disabled={uploading || !title.trim() || !file}>
          {uploading ? 'Uploading…' : 'Upload'}
        </Btn>
        <Btn variant="ghost" onClick={onCancel} disabled={uploading}>Cancel</Btn>
      </div>
    </div>
  );
}

// Scan-in flow — takes one or more camera photos and combines them into a
// single multi-page PDF, so scanning a whole page or a whole stapled
// handout works the same way as scanning just one sheet. Each tap of
// "Take Photo" captures one page; they build up in order until "Save".
function ScanDocumentForm({ scanning, onCancel, onSubmit }) {
  const [title, setTitle] = useState('');
  const [pages, setPages] = useState([]); // [{id, blob, previewUrl}]
  const [building, setBuilding] = useState(false);
  const fileInputRef = useRef(null);

  const addPage = (file) => {
    if (!file) return;
    setPages((prev) => [...prev, { id: uid(), blob: file, previewUrl: URL.createObjectURL(file) }]);
  };
  const removePage = (id) => {
    setPages((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  };

  const handleSave = async () => {
    setBuilding(true);
    try {
      const pdfBytes = await buildPdfFromImages(pages);
      const file = new File([pdfBytes], `${title.trim()}.pdf`, { type: 'application/pdf' });
      await onSubmit(title, file);
    } catch (e) {
      alert("Couldn't build the PDF — " + (e.message || 'try again.'));
    }
    setBuilding(false);
  };

  const busy = scanning || building;

  return (
    <div className="rounded-lg p-3" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <input
        type="text"
        placeholder="Document title (e.g. Safety Manual 2026)"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        disabled={busy}
        className="w-full mb-2 px-3 py-2 rounded-lg text-sm"
        style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
      />

      {pages.length > 0 && (
        <div className="flex gap-2 mb-2 overflow-x-auto">
          {pages.map((p, i) => (
            <div key={p.id} className="relative flex-shrink-0">
              <img src={p.previewUrl} alt={`Page ${i + 1}`} className="rounded" style={{ width: 64, height: 84, objectFit: 'cover', border: `1px solid ${COLORS.line}` }} />
              <button
                type="button"
                onClick={() => removePage(p.id)}
                disabled={busy}
                className="absolute -top-1 -right-1 rounded-full text-xs w-5 h-5 flex items-center justify-center"
                style={{ background: '#E07A5F', color: '#1B1F19' }}
              >
                ✕
              </button>
              <p className="text-xs text-center mt-0.5" style={{ color: COLORS.inkDim }}>{i + 1}</p>
            </div>
          ))}
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
       
        className="hidden"
        onChange={(e) => { addPage(e.target.files && e.target.files[0]); e.target.value = ''; }}
      />
      <button
        type="button"
        onClick={() => fileInputRef.current && fileInputRef.current.click()}
        disabled={busy}
        className="text-xs font-semibold px-3 py-2 rounded-lg mb-3"
        style={{ background: COLORS.surfaceRaised, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
      >
        📷 {pages.length === 0 ? 'Take Photo' : 'Add Another Page'}
      </button>

      <div className="flex gap-2">
        <Btn onClick={handleSave} disabled={busy || !title.trim() || pages.length === 0}>
          {building ? 'Building PDF…' : scanning ? 'Uploading…' : `Save ${pages.length > 0 ? `(${pages.length} page${pages.length === 1 ? '' : 's'})` : ''}`}
        </Btn>
        <Btn variant="ghost" onClick={onCancel} disabled={busy}>Cancel</Btn>
      </div>
    </div>
  );
}

// One item row on a digitized inspection form — mirrors the paper form's
// OK / Req. Att. columns as two toggle buttons. A note box only appears
// once "Req. Att." is picked, same as how the paper form leaves that space
// blank until something's actually flagged.
// allowNA adds a third "N/A" button (used by Equipment inspections;
// Yard keeps the original two-way OK / Req. Att. shape the paper form
// used, so it stays false there).
function InspectionItemRow({ label, value, onChange, readOnly, allowNA, followedUp }) {
  const status = value && value.status;
  const note = (value && value.note) || '';
  // Same green "Followed up" swap the record list already does once
  // reviewedBy is set — a flagged item shouldn't go on reading as
  // outstanding forever just because that's how it was recorded at
  // inspection time.
  const showFollowedUp = readOnly && followedUp && status === 'reqAtt';
  if (readOnly) {
    return (
      <div className="py-2 border-b" style={{ borderColor: COLORS.line }}>
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm flex-1">{label}</span>
          <span
            className="text-xs font-bold px-2 py-1 rounded flex-shrink-0"
            style={showFollowedUp
              ? { background: '#6FAE7233', color: '#6FAE72' }
              : status === 'reqAtt'
              ? { background: '#E07A5F33', color: '#E07A5F' }
              : status === 'na'
              ? { background: COLORS.inkDim + '33', color: COLORS.inkDim }
              : { background: COLORS.accent + '33', color: COLORS.accent }}
          >
            {showFollowedUp ? '✅ Followed up' : status === 'reqAtt' ? 'Req. Att.' : status === 'na' ? 'N/A' : status === 'ok' ? 'OK' : '—'}
          </span>
        </div>
        {status === 'reqAtt' && note && (
          <p className="text-xs mt-1" style={{ color: COLORS.inkDim }}>{note}</p>
        )}
      </div>
    );
  }
  return (
    <div className="py-2 border-b" style={{ borderColor: COLORS.line }}>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm flex-1">{label}</span>
        <div className="flex gap-1 flex-shrink-0">
          <button
            type="button"
            onClick={() => onChange({ status: 'ok', note: '' })}
            className="text-xs font-bold px-2 py-1 rounded"
            style={status === 'ok' ? { background: COLORS.accent, color: COLORS.bg } : { background: COLORS.surface, color: COLORS.inkDim, border: `1px solid ${COLORS.line}` }}
          >
            OK
          </button>
          {allowNA && (
            <button
              type="button"
              onClick={() => onChange({ status: 'na', note: '' })}
              className="text-xs font-bold px-2 py-1 rounded"
              style={status === 'na' ? { background: COLORS.inkDim, color: COLORS.bg } : { background: COLORS.surface, color: COLORS.inkDim, border: `1px solid ${COLORS.line}` }}
            >
              N/A
            </button>
          )}
          <button
            type="button"
            onClick={() => onChange({ status: 'reqAtt', note })}
            className="text-xs font-bold px-2 py-1 rounded"
            style={status === 'reqAtt' ? { background: '#E07A5F', color: '#1B1F19' } : { background: COLORS.surface, color: COLORS.inkDim, border: `1px solid ${COLORS.line}` }}
          >
            Req. Att.
          </button>
        </div>
      </div>
      {status === 'reqAtt' && (
        <textarea
          placeholder="What needs attention?"
          value={note}
          onChange={(e) => onChange({ status: 'reqAtt', note: e.target.value })}
          rows={2}
          className="w-full mt-2 px-3 py-2 rounded-lg text-sm"
          style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
        />
      )}
    </div>
  );
}

// Generic long-press-to-drag reorder list — used by the "Organize"
// checklist screens below. Press and hold ~450ms on a row (without
// moving, or it's read as the start of a scroll instead) to pick it up,
// then drag up/down; the list reorders live underneath your finger, iOS-
// Reminders-style. Lifts a finger/mouse-up to drop, which is also when
// onReorder(newKeyOrder) fires — nothing is saved until you actually
// drop it somewhere. Works with both touch (phone) and mouse (desktop),
// since this runs on whatever device is signed in as admin/safety.
function LongPressReorderList({ entries, onReorder, renderItem, disabled }) {
  const [order, setOrder] = useState(() => entries.map((e) => e.key));
  const [draggingKey, setDraggingKey] = useState(null);
  const rowRefs = useRef({});
  const longPressTimer = useRef(null);
  const startY = useRef(0);
  const movedBeforePress = useRef(false);

  useEffect(() => {
    if (!draggingKey) setOrder(entries.map((e) => e.key));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries]);

  const entryMap = {};
  entries.forEach((e) => { entryMap[e.key] = e; });
  const orderedEntries = order.map((k) => entryMap[k]).filter(Boolean);

  const clearTimer = () => { if (longPressTimer.current) { clearTimeout(longPressTimer.current); longPressTimer.current = null; } };

  const handleDown = (key, clientY) => {
    if (disabled) return;
    movedBeforePress.current = false;
    startY.current = clientY;
    clearTimer();
    longPressTimer.current = setTimeout(() => {
      if (!movedBeforePress.current) setDraggingKey(key);
    }, 450);
  };
  const handleMove = (clientY, evt) => {
    if (disabled) return;
    if (!draggingKey) {
      if (Math.abs(clientY - startY.current) > 10) { movedBeforePress.current = true; clearTimer(); }
      return;
    }
    if (evt && evt.cancelable) evt.preventDefault(); // stop page scroll while actively dragging
    const currentIndex = order.indexOf(draggingKey);
    let targetIndex = currentIndex;
    order.forEach((k, i) => {
      const el = rowRefs.current[k];
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (clientY > rect.top + rect.height / 2) targetIndex = i;
    });
    if (targetIndex !== currentIndex) {
      setOrder((prev) => {
        const next = [...prev];
        const [moved] = next.splice(currentIndex, 1);
        next.splice(targetIndex, 0, moved);
        return next;
      });
    }
  };
  const handleUp = () => {
    clearTimer();
    if (draggingKey) { setDraggingKey(null); onReorder(order); }
  };

  return (
    <div>
      {orderedEntries.map((entry) => (
        <div
          key={entry.key}
          ref={(el) => { rowRefs.current[entry.key] = el; }}
          style={{
            display: 'flex',
            alignItems: 'stretch',
            gap: 4,
            position: 'relative',
            opacity: draggingKey === entry.key ? 0.6 : 1,
            transform: draggingKey === entry.key ? 'scale(1.01)' : 'none',
            boxShadow: draggingKey === entry.key ? '0 4px 14px #00000055' : 'none',
            zIndex: draggingKey === entry.key ? 10 : 'auto',
            transition: draggingKey === entry.key ? 'none' : 'transform 0.15s ease',
          }}
        >
          {!disabled && (
            // A dedicated drag handle, not the whole row — only THIS
            // needs touch-action:none (set from the start; iOS won't
            // hand scroll control back once it's picked a gesture, see
            // above), so scrolling through the rest of the row/list
            // works normally everywhere else without needing a separate
            // "reorder mode" toggle. Since the handle carries no click
            // behavior of its own, there's also nothing for a
            // long-press-then-release to misfire into afterward — the
            // old onClickCapture suppression this replaced was only
            // needed because the drag listeners used to sit on the same
            // element as the row's own onClick (e.g. an accordion
            // header).
            <div
              onTouchStart={(e) => handleDown(entry.key, e.touches[0].clientY)}
              onTouchMove={(e) => handleMove(e.touches[0].clientY, e)}
              onTouchEnd={handleUp}
              onMouseDown={(e) => handleDown(entry.key, e.clientY)}
              onMouseMove={(e) => draggingKey && handleMove(e.clientY, e)}
              onMouseUp={handleUp}
              onMouseLeave={() => draggingKey === entry.key && handleUp()}
              style={{
                touchAction: 'none',
                userSelect: 'none',
                WebkitUserSelect: 'none',
                WebkitTouchCallout: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 30,
                flexShrink: 0,
                cursor: 'grab',
                color: '#9098A3',
                fontSize: 18,
                letterSpacing: -2,
              }}
            >
              ⠿
            </div>
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            {renderItem(entry, draggingKey === entry.key)}
          </div>
        </div>
      ))}
    </div>
  );
}
// One reorderable row for the "Organize Checklist" screens — a drag
// handle plus the item's label, nothing else (no OK/Req.Att. buttons;
// this screen is purely about display order, never about answering).
function OrganizeChecklistRow({ label, dragging }) {
  return (
    <div
      className="flex items-center px-3 py-3 mb-1.5 rounded-lg"
      style={{
        background: dragging ? COLORS.surfaceRaised : COLORS.surface, border: `1px solid ${COLORS.line}`,
        userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none',
      }}
    >
      <span className="text-sm flex-1">{label}</span>
    </div>
  );
}
// Collapsible "Checklist Items" panel — used inline for Vehicle and
// Equipment, whose items aren't grouped into sections. Sits right in the
// normal Inspections view (no separate screen, no button to leave and
// come back from); press and hold an item to drag it, saves to Firebase
// the moment it's dropped, no separate Save step.
function ChecklistItemsPanel({ title, items, order, checklistType }) {
  const effOrder = effectiveItemOrder(order, items.length);
  const entries = effOrder.map((canonicalIdx) => ({ key: String(canonicalIdx), label: items[canonicalIdx], canonicalIdx }));
  return (
    <div className="rounded-lg p-3 mb-4" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>
      <p className="text-xs mb-2" style={{ color: COLORS.inkDim }}>Press and hold an item's ⠿ handle, then drag it up or down to reorder.</p>
      <LongPressReorderList
        entries={entries}
        renderItem={(entry, dragging) => <OrganizeChecklistRow label={entry.label} dragging={dragging} />}
        onReorder={(newKeyOrder) => saveInspectionItemOrder(checklistType, newKeyOrder.map((k) => parseInt(k, 10)))}
      />
    </div>
  );
}
// Sectioned version — used inline for Yard, whose items are grouped
// under section headers on the paper form. Items can be dragged up/down
// within their own section (matching the paper form's layout); moving an
// item to a different section isn't supported here, since the sections
// themselves are meaningful groupings, not just visual ones.
function YardChecklistItemsPanel({ yardOrder }) {
  return (
    <div className="rounded-lg p-3 mb-4" style={{ background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}` }}>
      <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>Press and hold an item's ⠿ handle, then drag it up or down within its section to reorder.</p>
      {YARD_INSPECTION_SECTIONS.map((section, sIdx) => {
        const effOrder = effectiveItemOrder((yardOrder && yardOrder[sIdx]) || null, section.items.length);
        const entries = effOrder.map((canonicalIdx) => ({ key: String(canonicalIdx), label: section.items[canonicalIdx], canonicalIdx }));
        return (
          <div key={section.name} className="mb-3">
            <p className="font-display text-xs font-bold uppercase tracking-wide mb-1" style={{ color: COLORS.accent }}>{section.name}</p>
            <LongPressReorderList
              entries={entries}
              renderItem={(entry, dragging) => <OrganizeChecklistRow label={entry.label} dragging={dragging} />}
              onReorder={(newKeyOrder) => saveYardInspectionItemOrder(sIdx, newKeyOrder.map((k) => parseInt(k, 10)))}
            />
          </div>
        );
      })}
    </div>
  );
}


// Inspection Form". A blank items object means every item defaults to
// unanswered; submission is blocked until every item has a status, so an
// inspection can't accidentally go in half-filled.
function NewYardInspectionForm({ knownSites, defaultInspector, submitting, onCancel, onSubmit, sectionOrders }) {
  const [site, setSite] = useState(knownSites[0] || '');
  const [addingNewSite, setAddingNewSite] = useState(knownSites.length === 0);
  const [newSiteName, setNewSiteName] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [inspectedBy, setInspectedBy] = useState(defaultInspector);
  const [items, setItems] = useState({});
  const [signature, setSignature] = useState('');

  const effectiveSite = addingNewSite ? newSiteName.trim() : site;
  const totalItems = YARD_INSPECTION_SECTIONS.reduce((n, s) => n + s.items.length, 0);
  const answeredItems = Object.values(items).filter((v) => v && v.status).length;
  const canSubmit = effectiveSite && inspectedBy.trim() && signature.trim() && answeredItems === totalItems && !submitting;

  return (
    <div className="rounded-lg p-4" style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}` }}>
      <p className="font-display text-lg font-bold mb-3">New Yard Inspection</p>

      <label className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: COLORS.inkDim }}>Site</label>
      {!addingNewSite ? (
        <div className="flex gap-2 mb-3">
          <select
            value={site}
            onChange={(e) => setSite(e.target.value)}
            className="flex-1 px-3 py-2 rounded-lg text-sm"
            style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
          >
            {knownSites.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <button
            type="button"
            onClick={() => { setAddingNewSite(true); setNewSiteName(''); }}
            className="text-xs font-semibold px-3 py-2 rounded-lg flex-shrink-0"
            style={{ background: COLORS.surfaceRaised, color: COLORS.accent, border: `1px solid ${COLORS.accent}` }}
          >
            + New Site
          </button>
        </div>
      ) : (
        <div className="flex gap-2 mb-3">
          <input
            type="text"
            placeholder="Site name (e.g. Camp 1, Shop Yard)"
            value={newSiteName}
            onChange={(e) => setNewSiteName(e.target.value)}
            className="flex-1 px-3 py-2 rounded-lg text-sm"
            style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
          />
          {knownSites.length > 0 && (
            <button
              type="button"
              onClick={() => setAddingNewSite(false)}
              className="text-xs font-semibold px-3 py-2 rounded-lg flex-shrink-0"
              style={{ background: COLORS.surfaceRaised, color: COLORS.inkDim, border: `1px solid ${COLORS.line}` }}
            >
              Pick Existing
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 mb-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: COLORS.inkDim }}>Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full px-3 py-2 rounded-lg text-sm"
            style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: COLORS.inkDim }}>Inspected By</label>
          <input
            type="text"
            value={inspectedBy}
            onChange={(e) => setInspectedBy(e.target.value)}
            className="w-full px-3 py-2 rounded-lg text-sm"
            style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}` }}
          />
        </div>
      </div>

      {YARD_INSPECTION_SECTIONS.map((section, sIdx) => (
        <div key={section.name} className="mb-4">
          <p className="font-display text-sm font-bold uppercase tracking-wide mb-1" style={{ color: COLORS.accent }}>{section.name}</p>
          {effectiveItemOrder((sectionOrders && sectionOrders[sIdx]) || null, section.items.length).map((iIdx) => {
            const key = `${sIdx}-${iIdx}`;
            return (
              <InspectionItemRow
                key={key}
                label={section.items[iIdx]}
                value={items[key]}
                onChange={(v) => setItems((prev) => ({ ...prev, [key]: v }))}
              />
            );
          })}
        </div>
      ))}

      <p className="text-xs mb-3" style={{ color: COLORS.inkDim }}>{answeredItems} / {totalItems} items answered</p>

      <label className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: COLORS.inkDim }}>Signature</label>
      <input
        type="text"
        placeholder="Type your name to sign"
        value={signature}
        onChange={(e) => setSignature(e.target.value)}
        className="w-full mb-4 px-3 py-2 rounded-lg text-sm"
        style={{ background: COLORS.bg, color: COLORS.ink, border: `1px solid ${COLORS.line}`, fontFamily: 'cursive' }}
      />

      <div className="flex gap-2">
        <Btn
          onClick={() => onSubmit({ site: effectiveSite, date, inspectedBy: inspectedBy.trim(), items, signature: signature.trim(), signedAt: Date.now() })}
          disabled={!canSubmit}
        >
          {submitting ? 'Submitting…' : 'Submit Inspection'}
        </Btn>
        <Btn variant="ghost" onClick={onCancel} disabled={submitting}>Cancel</Btn>
      </div>
    </div>
  );
}

