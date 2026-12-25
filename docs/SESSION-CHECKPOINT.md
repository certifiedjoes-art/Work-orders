# Session checkpoint — restructuring work-to-date & handoff

Written at the end of the Dec 25 2026 restructuring sessions so a fresh agent
session can pick up with full context. Committed alongside the work it
describes; update it (new dated file or an edit) whenever a phase lands.

The companion file `docs/ROADMAP.md` tracks the phase plan; this file is the
practical handoff: what was done, how it was verified, what's next, and the
gotchas learned the hard way.

---

## 1. What this project is (30 seconds)

Harder Contracting's field app ("Harder Field Map"): work orders, timesheets,
production shifts, driver logs, approvals, maps, safety training. One React
web app compiled into a single `index.html` (Babel classic runtime, no
bundler), Firebase Realtime DB + Auth + FCM behind it, hosted on GitHub
Pages (`certifiedjoes-art.github.io/Work-orders/`). Offline-first: service
worker caching, localStorage/indexedDB caches, and an offline-safe write
queue. A cloud job (`cloud-run-index.js`, single Cloud Function
`weeklyBackupAndEmail`) does email/backup/translation/receipt-reading/Samsara
lookups. The app already contains Capacitor-native touchpoints (see §6).

## 2. Repo state at handoff

- Branch `main`, worktree **clean**. ~20 local commits **not pushed** — the
  user pushes deliberately (push = release to crews because GitHub Pages
  deploys immediately).
- Latest commits, newest first:
  - `6cd25e1` docs/ROADMAP.md
  - `68d45b0` Phase 3: media/ folders (178 mp3s)
  - `7aa08d2` tools/extract-screen.cjs + cache v527, README src/ notes
  - `379c424` … `f03cfcc` Phase 2 screen extractions (login, prodChart,
    shift, admin, safety, maps, highwayMap, units, settings, dashboard,
    order, unit, blocks, checklists, oilChanges, diagnostics,
    pdtTranslations, timesheets, myTimesheets, bankedHours, timeclock,
    machines) — one commit per screen, bisectable
  - `1ee24ba` Phase 1: src/ file split (23 numbered files, build.js
    concatenates; byte-identical build proven)
- `sw.js` `CACHE_NAME` = `harder-work-orders-v528`. Bump on any future
  release that changes `index.html`.
- Deploy story unchanged: GitHub Pages serves repo root; `index.html` never
  hand-edited; `media/` ships as part of the site (audio requested at play
  time, cached by the SW after first play).

## 3. Source layout after the restructuring

```
src/
  00-runtime.js … 18-printables-admin.js   globals → data → ui → storage
                                           → features (load order matters)
  19-app.js        App — state (~450 hooks), Firebase subscriptions,
                   effects, handlers, boot wiring; ~7.5k lines
  19s-*.js         22 extracted screens as components taking { ctx }
                   (App builds the ctx object per branch; Babel-derived
                   name lists — see tools extract-screen.cjs)
  20-…, 21-…, 22-boot.js    top-level components, AppRoot, ErrorBoundary,
                            createRoot render
media/            orientation/ tdg/ whmis/  — 178 narration mp3s; URLs built
                  solely by mediaUrlFor() in 03-safety-content.js
tools/            extract-screen.cjs + README (how to extract the next screen)
docs/             ROADMAP.md (phase plan), SESSION-CHECKPOINT (this file)
```

`index-source.html` is the HTML shell only; its Babel block holds a
placeholder (opening it in a browser says "run npm run build"). build.js
also injects the whole-program `try { … } catch { showFatalError }` wrapper.

## 4. Build & verify — exact commands

**Node:** this machine has NO system node. A portable Node 22 lives at
`/tmp/opencode/node-v22.24.0-linux-x64/bin` (volatile — re-download from
nodejs.org if missing, see §7). Prefix PATH for everything below.

```bash
export PATH=/tmp/opencode/node-v22.24.0-linux-x64/bin:$PATH
npm install            # once (node_modules exists; package-lock.json committed)
npm run build          # compiles src/ → index.html; refuses require( / jsx-dev-runtime
```

**Verification harness** (not in the repo; lives in `/tmp/opencode/harness`,
`harness.cjs` + deps in its own `node_modules/` — react 18.3.1,
react-dom 18.3.1, jsdom 24.1.3):

```bash
cd /tmp/opencode/harness
node harness.cjs                     # logs in as Sam Tester (mechanic)
LOGIN=Joe node harness.cjs           # logs in as Joe (admin); sweeps all screens
EXTRA='{"machines":["View by machine"],"timeclock":["Time Clock"]}' \
  SWEEP_ITEMS='[]' node harness.cjs  # non-menu screens via nested clicks
```

It stubs Firebase (object-tree `DB` + query chain), geolocation, indexedDB,
canvas, Google Maps etc., seeds `localStorage` (`loadingScreenShownAt`,
`deviceUsers`, `cache_*`), enters PIN `770817` through the real PIN pad
(auto-submits at 6 digits), then clicks through the sidebar. Compares
per-screen bodyText lengths against saved baselines
(`baseline-sam.txt`, `baseline-joe.txt`).

**Regenerating baselines from an older commit** (if /tmp is wiped):
checkout the target commit to a temp dir or worktree, run the harness once
per user, save the `grep -E '  - '` output as `baseline-<user>.txt`. A
no-op refactor must produce diff-empty sweeps (Sam + Joe).

**Mock render of extracted screens** (`/tmp/opencode/mock.cjs` +
`check-media.cjs`): renders each `src/19s-*.js` standalone with heuristic
ctx mocks (catches missed ctx names); `check-media.cjs` asserts
`mediaUrlFor(id)` matches every file under media/, running *inside* the
bundle's try-block scope (append before the final `}catch(__fatalErr){`).

## 5. The next phases (details in docs/ROADMAP.md, brief here)

1. **Phase 4 — finish decomposing App** (`19-app.js`, ~7.5k lines):
   - Extract useEffect/Firebase subscription bundles into custom hooks,
     one domain commit each (`19h-*.js`): meta/roster, orders, tickets,
     production/timesheet settings, machine tracks + Samsara,
     geo/keep-alive/tracking, offline write queue. Keep hook call order
     identical — hooks called from the same positions; only code moves.
   - Then handlers (`persistXxx`) → `19a-actions.js` receiving the state
     bundle as arguments.
   - Then remainders: loading-screen branch, What's-new logic, dashboard
     helper fns → components/utils.
   - End state: App ≈ 1.5–2.5k lines of wiring. Verify every commit
     (build + mock + Sam/Joe sweeps diff-empty + EXTRA where relevant).
2. **Phase 5 — hygiene:** reconcile `cloud-function-index.js` /
   `cloud-function-index (4).js` vs `cloud-run-index.js` (keep one
   canonical); delete/archive `harder-work-order-app (4).zip` +
   `work-orders-deploy.zip` after rescuing `SUMMARY-FOR-NEXT-CHAT.md`
   → `docs/releases.md`; drop `babel.min.js` if truly unreferenced (grep
   first); fold the /tmp harness into `tools/`.
3. **Phase 6 — optional ESM:** `import`/`export` + esbuild bundling to the
   same single-file output; catches broken refs at build time.
4. **Native track (N0–N5)** — see §6.

## 6. Native track — plan + what the code already does

Evidence found (Dec 25): the web app already branches on
`window.Capacitor.isNativePlatform()`:

- `src/06-app-services.js` — `NATIVE_MIRROR_KEYS` + `nativePrefs()`: mirrors
  `cache_mechanics/cache_units/deviceMechanic/deviceUsers` into the
  Capacitor `Preferences` plugin (sign-in survives WebView storage wipes).
- `src/19-app.js` (~5944) — `BackgroundGeolocation` plugin watcher as the
  shift/keep-alive timer (`addWatcher`/`removeWatcher` — matches
  `@capacitor-community/background-geolocation`).
- `cloud-run-index.js` — `canPush()` prefers `info.native` over the web
  `token`; someone (or something) already registers native FCM tokens —
  wording says "the iPhone app (native)".

Plan N0–N5: **N0** inventory the existing shell (which repo? TestFlight?
who builds? how does it register the `native` token — that DB shape is the
contract). **N1** Android shell first (no Apple paywall): Capacitor project,
`@capacitor/android` + `Preferences` + `@capacitor-community/background-geolocation`
+ `@capacitor-firebase/messaging`; sync script copies build output (`index.html`,
`media/`, icons) into `webDir`; sideloadable APK. **N2** iOS shell: Xcode
signing ($99/yr), push entitlement + APNs key in Firebase (cloud job's
`admin.messaging().send()` needs no changes), TestFlight. **N3** deep links
(universal/app links; GitHub Pages can host the association files; unify the
`merge-test` temp login URL), biometric app-gate, share sheet. **N4** bundle
`media/` (and optionally `terrain/`, 74 MB) into the shell; consider skipping
SW registration when `isNativePlatform()` (assets on-device already).
**N5** rollout (TestFlight/sideload → tech leads → crews), store listings
last. Full rationale: see the chat that produced this checkpoint.

## 7. Environment & toolchain notes (the gotchas)

- **Node**: none on system. `/tmp/opencode/node-v22.24.0-linux-x64/bin/node`
  (Node 22.24.0, npm 10) is used for everything; if missing, download
  `node-v22.*-linux-x64.tar.xz` from nodejs.org into `/tmp/opencode`.
  README says Node 20.19+ for the build (Babel 8).
- **Harness deps** are in `/tmp/opencode/harness/node_modules`; the repo
  `node_modules` holds only @babel/core + @babel/preset-react. To require
  Babel's parser from a script outside the repo dir, set
  `NODE_PATH=/home/sam/Documents/Forgejo/Work-orders/node_modules`.
  `/tmp` may persist for days but is not durable — scripts can be rebuilt
  from the chat history; treat §4 as the recipe.
- **The whole program runs inside one `try { … }`** (injected by build.js).
  Consequences: top-level `const`s are block-scoped — external scripts
  can't read them off the sandbox object; run probes by *appending code
  just before the final `}catch(__fatalErr){`*. Function declarations are
  hoisted and readable as sandbox globals; `const`/`class` are not.
- **Screen extraction** (tools/extract-screen.cjs): Babel parses 19-app.js;
  ctx names = identifiers resolving to App's function scope; aborts if a
  block has top-level hooks (would break hook order) or is already a stub.
  Component names must not collide with any existing global (Babel: last
  function declaration wins — bit us once: `PdtTranslationsScreen`).
- **jsdom quirks** (harness): the app uses div-based buttons in places, so
  the EXTRA click finder matches the deepest element with matching text,
  not only `<button>`s; PIN pad auto-submits at 6 digits (setup flow asks
  twice); Firebase `.ref()` stubs need the `orderByKey().startAt()`
  chain; the maps screen has no back button (escape via canvas tap);
  the loading screen has a 5s minimum — seed `loadingScreenShownAt` in
  localStorage to skip it; deviceUsers must be seeded for the login crew
  list; mechanics come from `meta` (`meta.mechanics` string array) —
  `DB.admins` determines Joe's admin/diagnostics menu items.
- **`setScreen('timeclock')` is called during render** for mechanics on the
  shift screen — pre-existing app behavior, works, don't "fix" casually.
- **Releases**: bump `CACHE_NAME` when index.html changes; commit
  index.html + sw.js together; the user pushes (publishes). Camp iPads
  freeze their cache on purpose (low-data mode) until an admin taps
  update — that's designed behavior; don't break it.

## 8. Open questions (blocked on the user / future sessions)

- Native track: existing shell location & push-token contract; distribution
  model (BYO phones vs company iPads); Apple Developer account; bundle
  terrain into native apps or not; `native/` folder vs separate repo.
- `work-orders-deploy.zip` (6 files, no audio): is any host still built from
  it? If yes, its packaging must add `media/` (phase 3 made it stale).
- Push of the ~20 pending commits: the user decides when (bump v528 rides
  along; renders verified identical).

## 9. If you only read one section before starting

Build with the portable node, NEVER edit `index.html` or `index-source.html`
by hand, keep commits one-extraction-each, and run the harness sweeps after
every change comparing against baselines. If a sweep reports a THROW, the
change is wrong — bisect with git, not with optimism.
