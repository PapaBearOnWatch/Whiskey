# Whiskey Desktop — Test Plan and Results

Product: Whiskey 1.0.0 (Windows 11, Electron 43.7.11), Golden Age Digital Security
Build tested: `release\Whiskey Setup 1.0.0.exe` (SHA-256 `E68E0A5951740E2498C338924A576F551F3296846FE2437A1A2C81793F4BF341`) and the matching `release\win-unpacked\Whiskey.exe`
Run date: 2026-10-16

Results below are from commands run during this session. "Not tested" means exactly that; it is not a pass.

## 1. How to re-run

| Suite | Command | Needs |
|---|---|---|
| Backend behaviour | `corepack pnpm test:backend` | Research service listening on 3002 (`node whiskey-backend/index.js`) |
| Network/SSRF protection | `corepack pnpm test:security` | Nothing running |
| Draft prompt safety | `corepack pnpm test:draft` | Nothing running |
| Desktop lifecycle | `corepack pnpm test:desktop -- release/win-unpacked/Whiskey.exe` | Ports 3001/3002 free, built app |

Caution: `test:backend` contacts live approved websites and re-collects records, which can alter one record in `whiskey-backend/research-cache.json`. Back up that file first and restore it afterwards. During this session one CISA record changed this way and was restored from backup.

The desktop suite uses throwaway `--user-data-dir` folders and hashes the real data file and the project seed before and after.

## 2. Automated results

### 2.1 Backend and security (existing suites)

| Suite | Expected | Actual |
|---|---|---|
| `test:backend` | 10 of 10 pass | 10 of 10 pass |
| `test:security` | 20 of 20 pass | 20 of 20 pass |
| `test:draft` | 5 of 5 pass | 5 of 5 pass |

### 2.2 Desktop lifecycle, persistence, failure and isolation (`tests/desktop-lifecycle.mjs`)

| ID | Test | Expected | Actual | Result |
|---|---|---|---|---|
| D1 | Cold start, empty user data | Both services healthy; window titled "Whiskey"; cache seeded identically from the bundled seed; `/api/sources` returns 200 | Healthy; title "Whiskey - Golden Age Digital Security"; seeded cache hash equals seed; `/api/sources` 200 | PASS |
| D2 | Normal close | Process exits; ports 3001 and 3002 released | Exited cleanly; ports freed | PASS |
| D3 | Draft persists across restart | Saved draft identical after quit and relaunch | Save returned 200; draft and status identical after restart | PASS |
| D4 | Existing data never overwritten | Pre-existing cache byte-identical and served instead of the seed | Unchanged; 1 record served (not the seed's) | PASS |
| D5 | Corrupt data preserved | Error dialog; no working window; file untouched | Only an "Error" window seen; file unchanged | PASS |
| D6 | Port 3002 already taken | Error dialog; no working window; other program keeps port | Only an "Error" window seen; port still held by the other program | PASS |
| D7 | Second launch | Second process exits; first stays healthy | Second exited; first running and healthy | PASS |
| D8 | Renderer isolation | No `require` or `process`; only `getStatus` bridged and frozen; strict CSP served and enforced; outside navigation and popups blocked | Matched: origin `whiskey://app`; bridge `["getStatus"]`; CSP `script-src 'self'`; injected inline script did not run; navigation to an outside site was blocked and the popup call returned null | PASS |
| D9 | CORS for unlisted origin | No allow header for an unlisted origin; allowed for `whiskey://app` | Unlisted: `null` (no permission); app: `whiskey://app` | PASS |
| D10 | Status bridge in the packaged app | `getStatus()` resolves from the app window; services ready; version equals `package.json` | `appVersion=1.0.0` (package.json 1.0.0); research ready; generation ready; ollama ready | PASS |

Result: 10 of 10 pass on the final build. Real user data hash and project seed hash were unchanged by the run.

Findings while building this suite:
- **Bug found and fixed (D10).** In the packaged app the Settings page could not read the app version or Ollama status. The status handler compared `new URL(...).origin` to `whiskey://app`, but Node reports `"null"` as the origin for custom schemes, so every packaged request was rejected ("Status access is only available to the Whiskey app window"). Development mode was unaffected because it loads over `http://`. The handler in `desktop/main.mjs` now checks protocol and host, and accepts the Vite dev origin only when the app is not packaged. D10 failed against the unfixed build with exactly that error and passes after the fix.
- D5/D6 first failed because the test assumed the app stays open for 9 seconds. Timeline sampling showed the "Error" dialog appears about 0.7 s after launch and the app exits at roughly 4 s. A manual run earlier in the session had the dialog still open at 8 s, so how long the dialog stays is not deterministic and I did not establish why. The tests assert the part that matters (error shown, no working window, nothing damaged), not a duration.
- D8 first failed because DevTools `Runtime.evaluate` bypasses CSP eval limits, so an `eval` probe proved nothing. The check now reads the served header and tests an injected inline script.

## 3. Installer and package results (manual, scripted)

| ID | Test | Expected | Actual | Result |
|---|---|---|---|---|
| I1 | Package contents | App code, 128/256 px icons and new UI present; no tests, source maps, zips or master image; seed cache outside the archive | 896 archive entries (re-checked on the final build: 0 test, map, zip, master-image or seed-cache entries); only `cheerio`, `ipaddr.js`, `undici` and their dependencies in `node_modules`; seed in `resources/bootstrap`; new UI strings found in the bundle | PASS |
| I2 | Silent install to a temp folder | Exit 0; app and uninstaller present | Exit 0; both present (re-run on the final build) | PASS |
| I3 | Shortcuts and registry | Desktop and Start Menu shortcuts to the installed exe; Apps entry | Both shortcuts target `Whiskey.exe` with its icon; "Whiskey 1.0.0", publisher "Golden Age Digital Security" | PASS |
| I4 | Run installed copy | Services healthy; correct window title; clean shutdown | Health 200 on 3002 and 3001; title correct; zero processes and no listeners after close | PASS |
| I5 | Uninstall | App, shortcuts, Apps entry removed; user data kept | Exit 0; all removed; `%APPDATA%\Whiskey` kept and hash unchanged (re-run on the final build) | PASS |
| I6 | Icon embedded in exe | Mascot icon in `Whiskey.exe` | Extracted 32 px icon shows the mascot | PASS |
| I7 | Master image | Unchanged | SHA-256 identical before and after generation and rebuilds | PASS |

## 4. UI results (manual, driven through DevTools against the running app)

| ID | Page | Expected | Actual | Result |
|---|---|---|---|---|
| U1 | Dashboard | Real counts, live service status, recent stories | Rendered with counts from loaded records and service status (screenshot reviewed) | PASS |
| U2 | Article Reader | Shows selected article's stored data | Showed title, source, statuses, summary and stored text | PASS |
| U3 | Search Archive | Stored records only; states it does not contact websites | Rendered; reported 145 stored records | PASS (empty-query state only; no search term was typed) |
| U4 | Completed Articles | Approved drafts only | Rendered the empty state ("No drafts have been approved yet") | PASS (empty state only) |
| U5 | Approved Sources | Loaded from the backend, with per-source counts | Table from `/api/sources` with counts (CISA 39, FTC 13, AARP 19, FBI 62, ...) | PASS |
| U6 | Settings (installed app) | Version, health, diagnostics, no secrets | Version 1.0.0, both services online, Ollama "Ready", model `gemma4:e2b`, data folder, 145 stored records, last health check time. The first check of the installed app showed "Not available outside the desktop app" (the bug in section 2.2); after the fix the version row reads 1.0.0 | PASS |

## 5. Not tested

- Installer wizard pages. Only silent mode was run, so the "choose install directory" page is unverified.
- A clean machine or a second Windows user. All installs were on this machine.
- Code signing. The executable and installer are not signed (`Get-AuthenticodeSignature` reports `NotSigned`), so SmartScreen will likely warn.
- Ollama offline and model-missing paths. The Settings page maps those states to labels, but I did not stop Ollama to observe them.
- Creating a draft end to end from the new Reader page. Drafting logic is unchanged and covered by the draft suite, but the new button path was not exercised.
- Search Archive with an actual search term and Completed Articles with an approved draft present.
- The taskbar and title-bar icon of the running window (the exe and shortcut icons were checked).
- The Windows service-banner path with a service stopped while the UI is open.
- `package-lock.json` still contains unrelated churn from an early npm attempt; pnpm's lockfile is the canonical one.

## 6. Constraints re-checked

| Requirement | Evidence |
|---|---|
| Existing routes, port 3002 and security preserved | Backend 10/10 and security 20/20; one route added (`GET /api/sources`) |
| Context isolation, restricted preload, no Node in renderer | D8 |
| No overwrite or reset of user data | D3, D4, D5; hashes unchanged after every run |
| No auto-publishing | No code path publishes; UI states human review is required (Settings, Completed Articles) |
| Honest signing status | Unsigned, stated above |
