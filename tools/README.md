# App source tools

## extract-screen.cjs

Pulls one screen out of `src/19-app.js` (App) into its own component file
under `src/` and registers the file in `build.js`.

- How it works: parses 19-app.js with Babel, finds the
  `if (screen === '<key>') { ... }` block inside App, moves the body
  verbatim to `src/19s-<key>.js` as `function <Name>Screen({ ctx }) {...}`,
  and replaces the block with `return <Name>Screen ctx={{ ... }} />;`.
  The ctx prop carries exactly the App-scope names the screen reads
  (computed with Babel scope analysis, so nothing is missed or guessed).
- App keeps owning all state; screens are presentational given that ctx.

Usage:

    node tools/extract-screen.cjs <screenKey>         # extract
    node tools/extract-screen.cjs <screenKey> --dry   # print plan only

screenKey is the value compared against `screen ===`, e.g. `machines`,
`maps`, `timeclock`. Run `npm run build` afterwards to compile.

Extraction history so far (all verified live — same renders as before):
machines, timeclock, bankedHours, myTimesheets, timesheets, pdtTranslations,
diagnostics, oilChanges, checklists, blocks, unit, order, dashboard,
settings, units, highwayMap, maps, safety, admin, shift, prodChart, login.
