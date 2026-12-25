# Source restructuring roadmap

Where the one-big-HTML-file clean-up is heading. Phases 1–3 are done and
committed; 4–6 are planned work. Each phase keeps the app releasable on its
own: small commits, verified renders, cache bumped only when index.html
changes for real.

## Done

- **Phase 1 — file split** (`1ee24ba`): the 34,400-line Babel block in
  index-source.html became 23 numbered files in `src/`, concatenated in
  order by build.js, which also injects the whole-program try/catch.
  Verified byte-identical build output.
- **Phase 2 — App decomposed** (`f6f5619`…`379c424`): every screen's JSX
  moved out of App (15.5k lines → ~7.5k) into `src/19s-*.js` components
  that receive App-scope values via a `ctx` prop (names computed with
  Babel scope analysis, nothing guessed). App keeps all state and
  navigation. Twenty-two screens extracted, one commit each. The extractor
  lives in `tools/extract-screen.cjs` (see tools/README.md).
- **Phase 3 — media folders** (`68d45b0`): the 178 narration mp3s moved
  from the repo root into `media/orientation`, `media/tdg`,
  `media/whmis` (filenames unchanged). Clip URLs come from one mapper,
  `mediaUrlFor` in `src/03-safety-content.js`; future clips land in
  `media/` itself, never the root. Cache at v528.

## Planned

### Phase 4 — finish decomposing App: state, subscriptions, handlers

App is now ~7.5k lines of state, Firebase subscriptions, effects and
handlers that the screens consume. Carve it up in small verified steps:

1. **Custom hooks, one domain per commit.** The `.on('value')`
   subscriptions and effect bundles in 19-app.js become hook files, e.g.
   `src/19h-*.js` (orders, meta/roster, tickets, production settings,
   machine tracks + Samsara, geo/keep-alive/tracking, offline write queue).
   Hook call order must stay identical (rules of hooks) — hooks are called
   from the same spots in App, the code just moves.
2. **Handlers to a services module.** The `persistXxx`/action helpers move
   to `src/19a-actions.js`, taking the state bundle as arguments.
3. **Remainders.** The loading-screen branch, What's-new popup logic and
   dashboard helper functions become their own components/util files.

End state: App ≈ 1.5–2.5k lines of wiring. Highest-touch phase — verify
after every commit (see "How changes are verified" below).

### Phase 5 — repo hygiene (no behavior changes)

- Reconcile the stale copies `cloud-function-index.js` and
  `cloud-function-index (4).js` against `cloud-run-index.js` (read-only
  diff first; keep one canonical file).
- Delete or archive old artifacts: `harder-work-order-app (4).zip`
  (August-era), `work-orders-deploy.zip` (which never included the audio);
  move release notes (`SUMMARY-FOR-NEXT-CHAT.md` lives inside the zips) to
  `docs/releases.md`.
- Drop `babel.min.js` (3 MB in-browser compiler) if nothing references it
  — the build strips the CDN tag from the compiled output; verify by grep
  before deleting.
- Fold the verification tooling (jsdom harness + mock renderer, currently
  at /tmp/opencode) into `tools/` so future sessions inherit the same
  verification path.

### Phase 6 — optional: real ES modules

Convert `src/*.js` to `import`/`export` and bundle with esbuild (still one
index.html output, same deploy story). Payoff: broken references and
circular dependencies become build-time errors instead of on-phone
crashes. Do it after phase 4 — without hoisting doing the wiring, the
conversion is nearly mechanical.

## How changes are verified

- `npm run build` keeps its guards (classic React runtime, no `require`).
- A jsdom harness loads the compiled index.html with stubbed
  Firebase/browser APIs, logs in as an admin and a mechanic via real
  clicks, and sweeps every sidebar screen; renders are diffed against
  pre-refactor baselines (screens must render identically, down to text
  lengths).
- Extracted screens are additionally mock-rendered standalone — a missed
  ctx name throws immediately.
- Phase 3 added a clip-check: every file under media/ must map, via the
  bundle's own `mediaUrlFor`, to exactly the path on disk.
