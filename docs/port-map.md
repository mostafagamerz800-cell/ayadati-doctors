# Port map: what exists only in the minified bundle

Written 28 Dec 2026. The source lives in the private repo `mostafagamerz800-cell/ayadati-clinic-app`,
branch `main`, last push 2026-12-25T18:55Z (its tip: `35b7df0`). Everything below was made by editing
`assets/app-<hash>.js` in this repo after that point, so a rebuild from the source as it stands drops all of it.

Each row: what changed, the commit here that made it, and where it would land in the source.

| Change | Commit here | Source home |
|---|---|---|
| Asset split: the 1.4 MB inline module and the inline stylesheet become hashed files; index.html 2.00 MB -> 0.58 MB | `e1fc643` | `index.html`, `vite.config.ts` (build output shape) |
| Deploy loop: content-hashed bundle name, fresh service-worker shell cache, one reload when a new worker takes control, capped at one per session | `29df817`, `cf62dab`, `82c8d3b`, `e8c9b2c` | `index.html` (SW registration), `scripts/build-pilot.mjs`, new `scripts/build_bundle.py` equivalent |
| Admin stop/activate: patch only changed fields with an updateMask; the real on/off field is `clinics/{id}.status`; no adminAuditId on the clinic | `fa79e3f`, `bd2099a`, `7d2205a` | `src/components/AdminPortal.tsx`, `src/lib/pilotBackend.ts` |
| Subscription screen: mask the InstaPay number, drop the reveal toggle and the duplicate stop/activate button | `3fe2a54`, `cc72081`, `1b4d820`, `4cd4da3` | `src/components/BillingPage.tsx` |
| Patient reschedule: change an appointment to another open slot, doctor-scoped lock, history in the same commit, session token on the reminder/slot/booking reads | `a21aaf4`, `7515f25` (rules: `d2d0af4`, published revision 92,474 chars sha `25b7e741…`) | `src/App.tsx`, `src/components/BookingStepper.tsx`; rules in `firestore.rules` |
| Multi-clinic: add a second clinic, switcher between the clinics a doctor owns, member row then pointer in two writes | `ddfa1cf`, `b2c273e`, `3fb4bb8` (design: `f33de3b`) | `src/components/AuthScreen.tsx`, `src/components/PilotApp.tsx`, `src/lib/pilotBackend.ts` |
| Accounting total across the clinics a doctor owns: the screen's own FN exposed as `window.__ayaAccFn`, per-clinic `runQuery`, total row anchored to a laid-out container | `23138e8`, `d6b4e32`, `1ee5171` | `src/components/BillingPage.tsx`, `src/lib/pilotBackend.ts` |
| Trim pass: all 21 inline style blocks into the hashed CSS asset in document order (cold load 710,579 -> 706,508 gzip) | `3437800` | `index.html` |
| Directory filter: a doctor card is dropped when `clinics/{clinicId}` is missing (one get per rendered card) | `caa0e32` | `src/components/PublicDirectory.tsx`, `src/lib/pilotBackend.ts` (`vD`) |
| Clinic name removed: the form no longer asks for it, it is filled from the doctor's name, every display shows the doctor's name, existing clinics migrated | (this pass) | `src/components/MvpClinicFlow.tsx`, `src/components/ClinicRequestScreen.tsx`, `src/components/PublicDirectory.tsx`, `src/components/BookingStepper.tsx` |

Rules: the deployed ruleset is ahead of `firestore.rules` in the source (reschedule clause, the directory
read clause). Both are kept here under `docs/rules/` with their hashes.

The one thing the source has that the bundle does not: nothing user-visible found so far; its `dist-real/assets/app.js`
(1,259,725 bytes, sha `1a0eddbea85f`) is simply an older build of the same app.
