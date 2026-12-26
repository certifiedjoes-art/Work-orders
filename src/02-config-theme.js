const COLORS = {
  bg: '#1B1F19',
  surface: '#242A22',
  surfaceRaised: '#2E362C',
  ink: '#F0EFE6',
  inkDim: '#9BAA95',
  line: '#3A4436',
  accent: '#7FA37E',
  accentDim: '#5C7D5D',
  open: '#8B9A86',
  progress: '#E3A23C',
  done: '#6FAE72',
  manila: '#D9D4B4',
  manilaDark: '#C6C09E',
  ink2: '#262B21',
  danger: '#E07A5F',
};

// Oil-change-due detection is a fixed hours-since-last-change interval,
// the same number for every unit (Joe chose a single global number over
// per-machine-type intervals). Admin can change this in Unit Numbers ->
// Oil Change Settings; per-unit "hours at last oil change" baselines
// live in Firebase at oilChangeBaselines/{slug}.
const DEFAULT_OIL_CHANGE_INTERVAL_HOURS = 250;

// Low-voltage banner cutoffs — machines run 24V systems, trucks/pickups
// run 12V, so the same raw voltage number means something different on
// each. VEHICLE_UNIT_TYPES (defined further down) is the 12V group;
// everything else with a voltage reading is treated as 24V.
const LOW_VOLTAGE_CUTOFF_24V = 20;
const LOW_VOLTAGE_CUTOFF_12V = 9;

const STATUSES = ['Open', 'In Progress', 'Done'];

// Safety document library categories, in display order. Everyone (crew
// included) can view every one of these — monthly equipment inspections
// and incident/near-miss reports are handled elsewhere and are NOT part
// of this open library.
const SAFETY_CATEGORIES = ['Office Administration', 'Driver Orientation', 'Safety Manual', 'OHS Manual', 'SDS Sheets', 'Safety Meeting Minutes', 'Committee Meeting Minutes', 'Woodlands Training'];
// These two are admin/safety-only in the document library — regular
// employees don't need HR intake forms or the driver sign-off packet,
// just the general safety references below.
const ADMIN_ONLY_SAFETY_CATEGORIES = ['Office Administration', 'Driver Orientation'];
// A category can also just point at an outside course instead of (or
// alongside) uploaded documents — shown as a link-out button at the top
// of that category's section.
const EXTERNAL_SAFETY_LINKS = {
  'Woodlands Training': { label: 'Open Woodlands Training Course', url: 'https://coolenforestry.floralms.com/content/448/info/VANDERWELL_WOODLANDS_ORIENTATION_26-27' },
};
// Everything except Woodlands Training gets grouped under one "📁
// Documents" folder in the Safety page, rather than each being its own
// top-level accordion item — Woodlands stays outside the folder, on its
// own, since it's the one crews actually need to get to quickly (the
// training course link), not just a reference doc to dig for.
const FOLDERED_SAFETY_CATEGORIES = SAFETY_CATEGORIES.filter((c) => c !== 'Woodlands Training');
// Per-category icon in the document library — everything defaults to a
// plain document page, Woodlands Training gets a tree to stand out from
// the rest and reflect what it actually is.
const safetyCategoryIcon = (category) => (category === 'Woodlands Training' ? '🌲' : '📄');

// Production machine types. Top-level (not inside App) because the shift edit card's
// fuelled-machine list needs it as well; it could never load while this lived in App.
const MACHINE_TYPE_LABELS = {
  buncher: 'Buncher', processor: 'Processor', skidder: 'Skidder', loader: 'Log Loader',
  crawler: 'Crawler', grader: 'Grader', winch: 'Winch Truck', fuel: 'Fuel Truck', excavator: 'Excavator',
};
