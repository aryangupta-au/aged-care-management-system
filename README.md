![Aged Care Roster banner](assets/banner.svg)

# Aged Care Management System

An **aged care management system** for an Australian residential aged care
home: residents, staff, a weekly roster with live shift-overlap warnings,
per-resident care notes, and an incident log. It runs three ways from the
same codebase — as a dependency-free static demo in the browser, as a
Node.js API server, and as a full Docker stack with PostgreSQL — with a
typed TypeScript frontend layer on top.

> **Sample data only.** Every resident, staff member and event in the demo
> is fictional and clearly labelled as such. This is a portfolio/learning
> project and is **not** suitable for real resident or health
> information. There is no authentication yet, so do not expose the API
> server publicly.

## Overview

Aged care homes juggle a lot of moving parts: who lives where, what level
of care each resident needs, who is rostered on, what was observed on the
last shift, and which incidents still need follow-up. This system brings
those five jobs into one small, fast, mobile-friendly interface, backed by
a JSON API, a PostgreSQL schema and CI — while keeping the original
zero-dependency demo working exactly as before.

## Screenshots

Clean UI mockups of the main screens (the live app uses the same layout,
colours and sample data):

![Dashboard mockup](assets/screenshot-dashboard.svg)

![Weekly roster mockup](assets/screenshot-roster.svg)

## Features

- **Dashboard** — headline stats (residents, staff on today, open
  incidents, shifts and rostered hours this week), who is on shift today,
  open incidents, residents by care level and wing, latest care notes,
  and a banner if any roster conflicts exist.
- **Residents** — searchable list with wing and care-level filters;
  add / edit / delete; a detail view with profile (age, mobility,
  allergies, GP, admission date, care summary), that resident's
  incidents, and their care notes.
- **Staff** — list with role filter and search (Registered Nurse, Enrolled
  Nurse, Personal Care Worker, Lifestyle Assistant, Physiotherapist, Care
  Manager), employment type, qualifications, contact details, "on today"
  indicator; add / edit / delete.
- **Rosters / shifts** — Monday–Sunday weekly view with previous / next /
  this-week navigation, add / edit / delete shifts, and **overlap conflict
  detection**: the shift form warns live if the same staff member already
  has an overlapping shift, and conflicting shifts are highlighted on the
  roster. Back-to-back handovers (one shift ends exactly as the next
  starts) correctly do *not* count as conflicts. The API enforces the
  same rule with HTTP 409, and the database with an exclusion constraint.
- **Care notes** — per-resident notes with author, category (mobility,
  nutrition, medication, behaviour, social/lifestyle, clinical, general)
  and timestamp; add and delete from the resident's page.
- **Incident log** — severity (Low / Medium / High / Critical), status
  (Open / In Progress / Resolved), resident or facility-wide, description
  and action taken; filter by status/severity; one-click resolve/reopen.
- **Persistence (demo)** — the browser app saves to `localStorage` under a
  versioned key and reloads on refresh. First run seeds fictional sample
  data (dates generated relative to today, so the dashboard always makes
  sense). Corrupt or outdated stored data safely re-seeds instead of
  crashing. A "Reset sample data" button restores the demo.
- **Export & print** — download the full dataset as JSON; print a clean,
  print-stylesheet version of the weekly roster.
- **Responsive & accessible** — works on phones (stacked cards, scrollable
  tab bar), keyboard-dismissible modal (Esc), visible focus states,
  labelled form controls and ARIA live regions for toasts and warnings.
- **Safe rendering** — all user-entered text is HTML-escaped before it is
  rendered, so stored markup cannot execute.

## Stack and architecture

![Architecture diagram](assets/architecture.svg)

| Layer | Technology | Where |
| --- | --- | --- |
| Demo web app | HTML5, CSS3, vanilla JavaScript (ES2022 modules), `localStorage` | `index.html`, `css/`, `js/` |
| Typed frontend | TypeScript (strict) — domain types, pure components, typed API client | `src/` |
| API server | Node.js built-in `http` only — zero runtime dependencies | `server/` |
| Database | PostgreSQL 16 schema, migration and fictional seed | `db/` |
| Containers | Docker + Docker Compose (app + PostgreSQL, healthchecks) | `Dockerfile`, `docker-compose.yml` |
| CI | GitHub Actions — typecheck, tests, Docker build + smoke test | `.github/workflows/ci.yml` |
| Tests | Node built-in test runner (`node --test`) | `tests/` |

```text
index.html, css/, js/       Static demo app (unchanged, still works alone)
src/
  types.ts                  Resident, StaffMember, Shift, CareNote,
                            Incident and friends — one shared vocabulary
  components/
    Dashboard.ts            Typed stats + dashboard rendering
    RosterBoard.ts          Typed Monday–Sunday roster board
    ResidentCard.ts         Typed resident card/list, HTML escaping
  api/client.ts             Typed fetch client for the API below
server/
  index.js                  HTTP server: API routes + static demo files
  store.js                  In-memory store seeded with fictional data
                            (replaceable with a PostgreSQL-backed store)
  validation.js             Field whitelisting + validation, reusing the
                            browser app's validators from js/utils.js
db/
  schema.sql                PostgreSQL schema snapshot (6 tables)
  seed.sql                  Fictional sample data, labelled as demo
  migrations/001_initial.sql  Migration that creates the schema
tests/
  utils.test.js             Unit tests for the pure logic
  api.test.js               Real HTTP tests against the API server
assets/                     Banner, architecture diagram, UI mockups (SVG)
```

Design choices:

- **One set of rules, enforced at every layer.** Shift-overlap detection,
  validation and cascading deletes are defined once in `js/utils.js` /
  `js/store.js`, reused by the API, mirrored in the TypeScript components,
  and repeated as CHECK / foreign-key / exclusion constraints in
  PostgreSQL — so the layers cannot quietly disagree.
- **Views are pure functions** — `(state, ui) → HTML string` in both the
  JavaScript views and the TypeScript components. They never touch the
  DOM, which keeps rendering predictable and unit-testable.
- **Zero runtime dependencies.** The demo, the API and the tests run on
  browser/Node built-ins alone. TypeScript is the only dev dependency,
  used for `npm run typecheck` and the optional `npm run build`.
- **Honest persistence story.** The browser demo persists to
  `localStorage`; the API currently serves from an in-memory store seeded
  with the same fictional data (it resets on restart). PostgreSQL is
  provisioned by Docker Compose with the schema and seed applied, ready
  for `server/store.js` to be swapped for a database-backed
  implementation — the route handlers only call the store's methods, so
  the HTTP surface will not change. Until that swap and authentication
  land, this is a demo, not a system of record.

## Setup / run

### 1. Static demo only (no install)

Because the app uses ES modules, serve it over HTTP rather than opening
the file directly:

```bash
git clone <this-repo>
cd aged-care-management-system
python3 -m http.server 8000     # or: npm run start:static
# then open http://localhost:8000
```

Any static server works (`npx serve .`, VS Code Live Server, GitHub
Pages, etc.). There is nothing to install and no build step.

### 2. Full stack locally (app + API, no Docker)

Requires Node.js 18 or newer. No `npm install` is needed to run — the
server uses Node built-ins only:

```bash
npm start                       # node server/index.js, PORT env optional
# App:  http://localhost:3000
# API:  http://localhost:3000/api/health
```

### 3. Full stack with Docker (app + PostgreSQL)

```bash
cp .env.example .env            # optional; demo defaults work as-is
docker compose up --build
# App:        http://localhost:3000
# API health: http://localhost:3000/api/health
# PostgreSQL: localhost:5432 (schema + fictional seed applied on first start)
```

### TypeScript

```bash
npm install                     # installs TypeScript (dev dependency)
npm run typecheck               # tsc --noEmit, strict mode
npm run build                   # optional: emit JS + declarations to dist/
```

### Database on its own

Against any PostgreSQL 16 database:

```bash
psql "$DATABASE_URL" -f db/migrations/001_initial.sql
psql "$DATABASE_URL" -f db/seed.sql        # fictional demo data, optional
```

## API

All responses are JSON. Errors use one envelope:
`{ "error": { "code": "...", "message": "...", "details": ["..."] } }`
with 400 for validation failures, 404 for unknown records/routes, 405 for
wrong methods, and 409 for roster overlaps.

| Method | Route | Description |
| --- | --- | --- |
| GET | `/api/health` | Service status and record counts |
| GET | `/api/residents` | List residents (`?search`, `?wing`, `?careLevel`) |
| GET | `/api/staff` | List staff (`?search`, `?role`) |
| GET | `/api/shifts` | List shifts (`?staffId`, `?date`, `?from`, `?to`) |
| GET | `/api/incidents` | List incidents (`?status`, `?severity`, `?residentId`) |
| GET | `/api/care-notes` | List care notes (`?residentId`), newest first |
| POST | `/api/<resource>` | Create a record (201; server assigns the id) |
| GET | `/api/<resource>/:id` | Fetch one record |
| PUT / PATCH | `/api/<resource>/:id` | Partial update |
| DELETE | `/api/<resource>/:id` | Delete (204; cascading rules apply) |

`<resource>` is one of `residents`, `staff`, `shifts`, `incidents`,
`care-notes`. Example:

```bash
curl -s http://localhost:3000/api/residents?wing=Wing%20A
curl -s -X POST http://localhost:3000/api/care-notes \
  -H 'content-type: application/json' \
  -d '{"residentId":"res-01","author":"Demo","category":"Mobility","text":"Walked to the dining room (demo note)."}'
```

Deleting a resident also deletes their care notes and unlinks (but keeps)
their incidents for audit history; deleting a staff member deletes their
shifts — the same rules in the app, the API and the database foreign keys.

## Data model

One record shape is shared by the browser state, the TypeScript types, the
API and (with snake_case columns) the PostgreSQL tables `residents`,
`staff`, `shifts`, `care_notes`, `incidents` and `users`:

```jsonc
{
  "residents": [{
    "id": "res-01", "firstName": "Margaret", "lastName": "Ellis",
    "dob": "1938-04-12", "wing": "Wing A", "room": "A-04",
    "careLevel": "High",            // Low | Medium | High | Complex
    "mobility": "Wheelchair, 1-person assist",
    "allergies": "Penicillin", "gp": "Dr Sample (demo)",
    "admissionDate": "2023-08-14", "notes": "Care summary…"
  }],
  "staff": [{
    "id": "staff-01", "name": "Priya Sharma (demo)",
    "role": "Registered Nurse", "employmentType": "Full-time",
    "email": "priya.demo@example.invalid", "phone": "0400 000 001",
    "qualifications": "BN, AHPRA (demo record)"
  }],
  "shifts": [{
    "id": "shift-01", "staffId": "staff-01", "date": "2026-12-21",
    "start": "07:00", "end": "15:30", "wing": "Wing A", "notes": ""
  }],
  "careNotes": [{
    "id": "note-01", "residentId": "res-01",
    "author": "Priya Sharma (demo)", "category": "Mobility",
    "createdAt": "2026-12-21T10:15", "text": "…"
  }],
  "incidents": [{
    "id": "inc-01", "residentId": "res-05",   // null = facility-wide
    "date": "2026-12-20", "type": "Fall — no injury",
    "severity": "Medium",                    // Low|Medium|High|Critical
    "status": "Open",                        // Open|In Progress|Resolved
    "reportedBy": "Mia Thompson (demo)",
    "description": "…", "actionTaken": "…"
  }]
}
```

The `users` table (email, password hash, role, optional staff link) is
ready for a future authenticated deployment. No user is seeded — there is
deliberately no default login.

## Testing

```bash
npm test            # node --test: unit tests + real HTTP API tests
npm run typecheck   # strict TypeScript check of src/
```

The suite (Node's built-in runner, no test dependencies) covers:

- shift-overlap detection, including the back-to-back handover edge case,
  different staff/day, and editing with `excludeId`;
- dashboard statistics for a fixed date (staff on today, open incidents,
  shifts/hours this week, care-level and wing breakdowns);
- resident/staff/incident filtering and search;
- week/date helpers (Monday-start weeks, age calculation);
- validation, HTML escaping, and seed-data coherence (no seeded
  conflicts, someone rostered every day);
- store behaviour: upsert, cascading deletes, corrupt-storage recovery;
- the API over real HTTP: health, CRUD for every resource, list filters,
  validation 400s, unknown-route 404s, wrong-method 405s, roster-overlap
  409s (with back-to-back handovers allowed), referential checks, and
  cascading deletes.

GitHub Actions runs the typecheck and tests on Node 20 and 22, then builds
the Docker image and smoke-tests its health endpoint.

## Roadmap

- Swap `server/store.js` for a PostgreSQL-backed store using the schema in
  `db/`, so API data persists across restarts
- Authentication and roles on the `users` table, with proper privacy and
  health-information safeguards before any real-world use
- Wire the browser app to the API via `src/api/client.ts` (today it uses
  `localStorage`, so the static demo keeps working anywhere)
- Overnight shifts (end time after midnight) and recurring shift patterns
- Staff availability, leave requests and award/penalty-rate hour summaries
- Medication chart and handover report views
- JSON import (export already exists) and CSV export of the roster
- Charts for incident trends and care-level mix over time

## What I learned

- **Separating pure logic pays off immediately.** Keeping overlap
  detection, stats and filtering in a DOM-free module meant the trickiest
  rules (especially "back-to-back is not a conflict") could be tested in
  Node in milliseconds — and then reused unchanged by the API server.
- **Types are documentation that cannot drift.** Writing the TypeScript
  interfaces forced every record shape to be stated once, and the API and
  SQL schema were checked against them.
- **Enforce rules at the lowest layer you control.** The overlap rule now
  exists in the UI, the API (409) and PostgreSQL (exclusion constraint);
  the database copy is the one that can never be bypassed.
- **Dates are the hardest part of small apps.** Using local
  `YYYY-MM-DD` strings and a Monday-start week helper avoided the classic
  UTC-midnight off-by-one bugs, and generating seed dates relative to
  today keeps the demo meaningful whenever it is opened.
- **Escape everything.** Rendering with template strings is fast to write,
  but every interpolated value must go through an escaping helper.

## Author

Built by **Aryan Gupta** as part of a software development portfolio
focused on practical tools for Australian health and aged care settings.
