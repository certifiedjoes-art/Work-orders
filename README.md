# Harder Contracting work order app

Work orders, timesheets, production shifts, driver logs and approvals for the crew. A set of numbered React source files plus a Firebase database, hosted on GitHub Pages.

Live site: https://certifiedjoes-art.github.io/Work-orders/

## Files that matter

- `src/` — the app: numbered files that build.js concatenates top to bottom. This is where you edit. `19-app.js` is App (state, subscriptions, handlers, login) — it hands each screen to a component in a `19s-*.js` file via a `ctx` prop. To pull another screen out of App, see `tools/README.md`.
- `index-source.html` — the HTML shell (service-worker boot, styles, error overlay). The app block inside it is filled in by the build; don't put code there.
- `index.html` — the compiled copy the site actually runs. Never edit by hand; generate it with the build.
- `*.mp3` in the repo root — exact copies of the clips in `media/`. The iPhone and Android apps load narration from the root (`Work-orders/<clip>.mp3`), so do not delete them until both apps are updated to use `media/`.
- `sw.js` — service worker. Raise the number in `CACHE_NAME` on every release so phones fetch the new copy.
- `build.js`, `package.json` — the build. `build.js` lists the `src/` files in load order: earlier files define the globals (React hooks, translations, colours, helpers) that later ones use, so when you add a file, add it to that list in the right position and number it to match.
- `cloud-run-index.js` — the server job (emailed reports, backups, translation, receipt reading, Samsara lookups). Runs on Google Cloud Run; keys are environment variables there, not in this code.

## Making a change

1. Edit the numbered file(s) under `src/` you need. New file? Create it and add it to the `SRC_FILES` list in `build.js` (numbered to match the list).
2. Raise `CACHE_NAME` in `sw.js`.
3. Build (needs Node 20.19 or newer):
   ```
   npm install     # once
   npm run build
   ```
   The build refuses to finish if the output contains `require(` or `jsx-dev-runtime`. That means the wrong React runtime was used and the app would crash on load. Keep `runtime: 'classic'` in `build.js`.
4. Open `index.html` and try it on a phone.
5. Commit the `src/` files you changed, `index.html` and `sw.js`, then push to `main`. The site updates in a minute or two; crews may need to close and reopen the app.

## Where things live

- Database and logins: Firebase project `harder-contracting` (Realtime Database).
- Report email: Resend, sending from reports@hardercontracting.ca.
- Machine location and hours: Samsara. Translation: Google Translate. Receipt photo reading: Anthropic API.
- Camp iPads run a cached older copy on purpose; they update from a button in the app.

Release notes and how each feature works are in `SUMMARY-FOR-NEXT-CHAT.md`, included in each release zip.
