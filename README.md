# Pivot Log

Irrigation records and water scheduling for JA Minor Family Farms (81 pivots, 90 irrigated fields).
A web app that installs to a phone's home screen from a link and works with no signal.

## What's in the first version (PRD v3 must-haves)

1. **Turn on**: a pivot dial with one Start button. Defaults to now, one lap and end gun on; direction and percent timer remember the last run. Shows lap time, inches per lap and when it should be back around. Started earlier, a stop spot in degrees, or keep going are under "more".
2. **Turn off**: the same pivot dial with one Stop button, showing how far the arm has gone, hours and inches so far. "Made it around" is guessed from the lap time and must be answered before it saves. **Log a past run** for missed entries.
3. **Lap reminder** an hour before and when a pivot should be around (in-app, plus a system notification if allowed). Lap time is learned from "made it around" until the dealer chart value is on the pivot profile.
4. **Today is a job list** (2027 layout): Check first, Turn on, Running, Coming up, Hold, each pivot with its own Turn on or Turn off button. Long runs are flagged "Still running?" under Check first. The office can switch Today to the **Board**: every pivot in one table with soil water, the last 7 days of runs and rain, season water applied, last run and what to do; it opens on the Board on a computer.
5. **Offline**: everything is saved on the phone (IndexedDB) and sent when there's signal. Entries are never edited; undo adds a correction entry.
6. **Import**: field list or crop plan (Excel/CSV), boundaries (zipped shapefile, KML, KMZ, GeoJSON), the pivot info sheet ("Fill in" tab, blank template included), weather. Preview counts first; blank cells never erase.
7. **AgSense weekly CSV** (Pivot Summary for one week). Pivots whose unit always reads dry count their walking hours as wet. A week can't be imported twice. The fallback once the AgSense API runs nightly (step 10 below).
8. **Water balance** for every field, ported from `model/water_balance.py` (a test checks it matches day by day): status, days until water is needed, this week's water.
9. **Field screen**: action line ("Turn on today", "Hold until Thursday"), growth stage by days after planting with a tip, soil water and season-to-date charts (rain, need, applied), last runs, and "show me why" on every number.
10. **Map** of every field and pivot circle on Sentinel-2 imagery, colored by soil water, 7-day rain or crop, filter by farm.
11. **Reports**: season water by field, weekly applied vs recommended, run records, water use by source, irrigated acres and crops, pivot health. Filter, pick columns, group with subtotals, save. Export Excel (with a Notes sheet), CSV, and PDF by printing.
12. **Probe readings** (CSV) shown on the field's soil water chart; a gap of more than 15 points from the model is flagged.

**Spanish**: the EN | ES button on Today and on sign-in switches that phone's crew screens to Spanish (`src/i18n.ts`).

**Sign-in**: the office adds people with a 4-digit PIN in Settings (the first person added runs the office). The app then asks "Who's logging?" and every entry carries that name. Works with no signal. Only office and manager roles can import. Email-link sign-in for the office comes with the hosted database.

**Demo**: Import > "Load the JA Minor 2026 demo" loads the real 2026 fields, boundaries, soils, radar rain, ET and imagery, as of July 16.

## How it's built

| Piece | Choice |
|---|---|
| App | React + TypeScript, built with Vite. Installable offline web app (service worker). |
| On the phone | IndexedDB (Dexie). Everything works offline; entries queue until there's signal. |
| Hosted database | Supabase (Postgres) in the farm's own account. Schema: `supabase/migrations/0001_init.sql`. Optional until the account exists. |
| Model | `src/model/waterBalance.ts` |

## Run it

```
npm install
npm run dev        # http://localhost:5173
npm test           # water balance parity, runs, imports, reports
npm run build      # installable app in dist/ (host on any static host)
npm run build:preview   # one-file preview in dist-preview/
```

To connect the hosted database:
1. Supabase: turn off new sign-ups, add the office email(s) and one shared crew login under Authentication > Users.
2. GitHub repo secrets `SUPABASE_PROJECT_REF`, `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, then run the **Database** workflow (Actions tab). It builds the tables from `supabase/migrations`.
3. Netlify: connect this repo; set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in its environment variables (`netlify.toml` has the build).
4. In the app, Settings > Farm account: the office signs in by email link first (that login becomes the office); crew phones sign in with the crew login. Office devices send the master lists; every device sends entries and receives everyone's.
5. Nightly rain: add repo secret `SUPABASE_SERVICE_KEY` (Supabase > Project Settings > API Keys > secret key). The **Nightly** workflow then writes NOAA MRMS radar rain for every pivot with a location (`jobs/nightly_rain.py`) and an estimated FAO-56 ETo from NOAA GHCN Plains readings (`jobs/nightly_eto.py`, same method as the 2026 model) each morning; run it by hand with a start date to backfill. Office-entered rain and station ETo are never overwritten.
6. Lap reminders on locked phones: signed in as the office, Settings > Connections > Lap reminders > Make reminder keys. Add the two keys plus `SUPABASE_SERVICE_KEY` to Netlify's environment variables and redeploy. `netlify/functions/reminders.mts` then runs every minute and pushes due reminders (`supabase/migrations/0002_reminders.sql`) to every phone that turned them on. iPhones need the app on the Home Screen.
7. Sprinkler chart reader: add `ANTHROPIC_API_KEY` (console.anthropic.com > API Keys) to Netlify's environment variables. Signed in as the office, a pivot's page then has **Read the sprinkler chart**: photos or the PDF go to `netlify/functions/read-chart.mts`, which reads them with Claude and returns the pivot info values for the office to check; ticked values save as source "dealer chart". A few cents per chart.
8. Inviting people by email: uses the same `SUPABASE_SERVICE_KEY` in Netlify. Settings > Users > Invite someone. Crew get a 4-digit PIN; office and viewers get an email invite (`netlify/functions/users.mts`), and removing someone deletes their email sign-in. Viewers can read everything but the database refuses their entries (`supabase/migrations/0003_viewers.sql`).
9. Clients: Settings > Clients adds or renames a client. The app shows one client's farms, fields and pivots at a time (the name at the top of each screen switches), and imports go to the client being shown. Farms from before clients existed sit under "Main client" until it is renamed. On a person, tick the clients they can see. Migration `0004_clients.sql` adds the server table; the Database workflow applies it on merge.
10. AgSense pivots, automatically: once AgSense issues the API keys, add repo secrets `AGSENSE_USERNAME` and `AGSENSE_PASSWORD` (a read-only WagNet login), `AGSENSE_APID`, `AGSENSE_KEY` and `AGSENSE_IV`. The **Nightly** workflow then reads the last 7 days of readings for every AgSense unit matched to a pivot (by the serial on the pivot, or its AgSense name) and saves each finished run as an AgSense run entry with start, stop, direction, percent timer and angles (`jobs/nightly_agsense.py`, read-only). Pivots marked "AgSense reads dry" count moving as wet. Weeks already brought in from the CSV import are skipped, so stop the weekly CSV once this is on. Until the secrets are set the step skips itself. Its tests: `python3 -m unittest discover -s jobs`.

`npm test` also runs the migration on an in-memory Postgres and checks who may write what.

`scripts/build_demo_data.py /mnt/project-files` rebuilds the demo file and the model test fixture from the project files.

## Not yet

Server side: UGA station ET pull (waiting on UGA's download link; until then the nightly job estimates ETo). Imagery for farms outside the demo image. Everything on the PRD's "Later" list, including texting. Spanish covers the crew screens (Today, Turn on / Turn off, sign-in, tab bar); office screens are English only.
