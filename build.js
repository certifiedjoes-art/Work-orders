// Compiles the app source into index.html (what the site runs).
//
// The editable source lives in the numbered files under src/. Load order
// matters: earlier files define the globals (React hooks, translations,
// colours, helpers) that later files use, so ADD NEW FILES to the list in
// the right position, not just anywhere. Files can reference each other in
// any direction at call time (function declarations are hoisted across the
// whole script), but top-level `const`s must be initialized before any
// top-level code that reads them — that's what the ordering guarantees.
//
// The whole program runs inside a try/catch (see WRAP_HEAD / WRAP_TAIL
// below) so a crash shows the real error instead of a masked "Script error."
//
// Usage: npm install   (once)   then   npm run build
// Optional: node build.js <source.html> <output.html>
const babel = require('@babel/core');
const fs = require('fs');
const path = require('path');

const src = process.argv[2] || path.join(__dirname, 'index-source.html');
const out = process.argv[3] || path.join(__dirname, 'index.html');

// Load order — do not sort or reorder without a real reason; keep files
// numbered to match this list.
const SRC_FILES = [
  '00-runtime.js',
  '01-i18n.js',
  '02-config-theme.js',
  '03-safety-content.js',
  '04-ui-primitives.js',
  '05-maps.js',
  '06-app-services.js',
  '07-idb.js',
  '08-shared-utils.js',
  '09-approvals-tickets.js',
  '10-camp-fuel.js',
  '11-stores-queue.js',
  '12-shift-ui.js',
  '13-pretrips-logs.js',
  '14-driver-logs.js',
  '15-safety-courses.js',
  '16-inspection-pdf.js',
  '17-incident-forms.js',
  '18-printables-admin.js',
  '19-app.js',
  '19s-login.js',
  '19s-prodChart.js',
  '19s-shift.js',
  '19s-admin.js',
  '19s-safety.js',
  '19s-maps.js',
  '19s-highwayMap.js',
  '19s-units.js',
  '19s-settings.js',
  '19s-dashboard.js',
  '19s-order.js',
  '19s-unit.js',
  '19s-blocks.js',
  '19s-checklists.js',
  '19s-oilChanges.js',
  '19s-diagnostics.js',
  '19s-pdtTranslations.js',
  '19s-timesheets.js',
  '19s-myTimesheets.js',
  '19s-bankedHours.js',
  '19s-timeclock.js',
  '19s-machines.js',
  '20-timesheet-cards.js',
  '21-order-forms.js',
  '22-boot.js',
];

// Opens the whole program in a try/catch; must match the wrapper the app
// has always used (same comments, same showFatalError contract with the
// plain <script> error overlay in the <head>).
const WRAP_HEAD = `\
// Wraps the entire app in a real try/catch — unlike the global error
// listener up top, a local catch always has the genuine error object
// with its full message and stack trace, completely unaffected by the
// "Script error." masking that can happen with dynamically-evaluated
// code (which is inherently how Babel Standalone runs this whole
// script), regardless of any crossorigin attribute on any script tag.
try {`;

// Closes the wrapper: any uncaught error anywhere in the program lands
// here and gets handed to the error overlay in the <head>.
const WRAP_TAIL = `\
} catch (__fatalErr) {
  // This is the real error, always — not the masked "Script error."
  // the global listener would otherwise report for this exact case.
  showFatalError((__fatalErr && __fatalErr.stack) ? __fatalErr.stack : String(__fatalErr));
}`;

let html = fs.readFileSync(src, 'utf8');

const a = html.indexOf('<script type="text/babel"');
if (a < 0) throw new Error('Could not find the <script type="text/babel"> block in ' + src);
const openTagEnd = html.indexOf('>', a) + 1;
const b = html.indexOf('</script>', openTagEnd);
if (b < 0) throw new Error('Could not find the closing </script> of the Babel block');

// Concatenate the src files in order.
const code = SRC_FILES.map((f) => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8'))
  .map((t) => t.replace(/\n$/, ''))
  .join('\n');

// MUST be the classic runtime. The automatic runtime emits require("react/jsx-dev-runtime"),
// which crashes the browser on load ("Something went wrong loading the app").
const program = WRAP_HEAD + '\n' + code + '\n' + WRAP_TAIL;
const res = babel.transformSync(program, {
  presets: [[require.resolve('@babel/preset-react'), { runtime: 'classic' }]],
  compact: true,
  comments: false,
  sourceType: 'script',
});

html = html.slice(0, a) + '<script>\n' + res.code + '\n' + html.slice(b);
// The compiled copy gets its React compiled ahead of time — no in-browser
// Babel needed, drop the CDN script tag.
html = html.replace(/<script crossorigin src="https:\/\/cdn\.jsdelivr\.net\/npm\/@babel\/standalone[^\n]*<\/script>\n/, '');

if (html.includes('require(') || html.includes('jsx-dev-runtime')) {
  throw new Error('Build check failed: output contains require( or jsx-dev-runtime. Do not publish it.');
}
fs.writeFileSync(out, html);
console.log('Built ' + out + ' (' + html.length + ' bytes). Checks passed.');
