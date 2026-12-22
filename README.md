![Aged Care Roster banner](assets/banner.svg)

# Aged Care Roster

A dependency-free **aged care management web app** built with vanilla
JavaScript: residents, staff, a weekly roster with live shift-overlap
warnings, per-resident care notes, and an incident log — all persisted in
the browser with `localStorage`.

> **Sample data only.** Every resident, staff member and event in the demo
> is fictional and clearly labelled as such in the app. Nothing is sent to
> a server. This is a portfolio/learning project and is **not** suitable
> for real resident or health information.

## Overview

Aged care homes juggle a lot of moving parts: who lives where, what level
of care each resident needs, who is rostered on, what was observed on the
last shift, and which incidents still need follow-up. This app brings
those five jobs into one small, fast, mobile-friendly interface that runs
from a static file server — no framework, no build step, no dependencies.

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
  starts) correctly do *not* count as conflicts.
- **Care notes** — per-resident notes with author, category (mobility,
  nutrition, medication, behaviour, social/lifestyle, clinical, general)
  and timestamp; add and delete from the resident's page.
- **Incident log** — severity (Low / Medium / High / Critical), status
  (Open / In Progress / Resolved), resident or facility-wide, description
  and action taken; filter by status/severity; one-click resolve/reopen.
- **Persistence** — everything is saved to `localStorage` under a
  versioned key and reloaded on refresh. First run seeds fictional sample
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

## Architecture

![Architecture diagram](assets/architecture.svg)

```text
index.html                 Page shell: header, tab nav, modal, toast
css/styles.css             All styling, responsive + print rules
js/
  app.js                   Entry point: hash router, event delegation,
                           modal/form handling, owns the state object
  store.js                 Data layer: load/save/reset, CRUD,
                           cascading deletes, JSON export
  seed.js                  Fictional sample data (dates relative to today)
  utils.js                 Pure logic: overlap detection, stats,
                           filtering, validation, date helpers
  views/
    dashboard.js           Stats cards, on-shift list, breakdowns
    residents.js           Resident list/filters, detail, care notes
    staff.js               Staff list, roles, on-today indicator
    roster.js              Weekly roster grid, shift form
    incidents.js           Incident log, filters, resolve/reopen
    components.js          Shared badges, avatars, form helpers
tests/
  utils.test.js            Node test suite (node --test)
assets/                    Banner, architecture diagram, UI mockups (SVG)
```

Design choices:

- **Views are pure functions** — `(state, ui) → HTML string`. They never
  touch the DOM or `localStorage`, which keeps rendering predictable and
  easy to reason about.
- **One mutable state object** lives in `app.js`; every change goes
  through `store.js` and is persisted immediately, then the active view
  re-renders.
- **Pure logic is isolated in `utils.js`** with no DOM access, so the
  exact code the browser runs is unit-tested in Node.
- **ES modules throughout** (`"type": "module"` in `package.json`), so
  the browser and Node share imports with no bundler or transpiler.

## Tech stack

- HTML5, CSS3 (custom properties, grid/flexbox, print stylesheet)
- Vanilla JavaScript (ES2022 modules) — no frameworks, no dependencies
- `localStorage` for persistence
- Node.js built-in test runner (`node --test`) for unit tests
- Inline SVG artwork for the banner, diagram and mockups

## Setup / run

Because the app uses ES modules, serve it over HTTP rather than opening
the file directly:

```bash
git clone <this-repo>
cd aged-care-roster
python3 -m http.server 8000
# then open http://localhost:8000
```

Any static server works (`npx serve .`, VS Code Live Server, GitHub
Pages, etc.). There is nothing to install and no build step.

## Data model

Stored as one versioned JSON object in `localStorage`
(key: `aged-care-roster.v1`):

```jsonc
{
  "version": 1,
  "seededAt": "2026-12-22",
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

Deleting a resident also deletes their care notes and unlinks (but keeps)
their incidents for audit history; deleting a staff member deletes their
shifts.

## Testing

```bash
npm test          # or: node --test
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
- store behaviour: upsert, cascading deletes, corrupt-storage recovery.

## Roadmap

- Overnight shifts (end time after midnight) and recurring shift patterns
- Staff availability, leave requests and award/penalty-rate hour summaries
- Medication chart and handover report views
- JSON import (export already exists) and CSV export of the roster
- Optional backend (e.g. Node + SQLite) with authentication and roles,
  so data can be shared safely across a team — with proper privacy and
  health-information safeguards before any real-world use
- Charts for incident trends and care-level mix over time

## What I learned

- **Separating pure logic pays off immediately.** Keeping overlap
  detection, stats and filtering in a DOM-free module meant the trickiest
  rules (especially "back-to-back is not a conflict") could be tested in
  Node in milliseconds, without a browser or a test framework.
- **Dates are the hardest part of small apps.** Using local
  `YYYY-MM-DD` strings and a Monday-start week helper avoided the classic
  UTC-midnight off-by-one bugs, and generating seed dates relative to
  today keeps the demo meaningful whenever it is opened.
- **Re-rendering whole views can be fine** at this scale — as long as
  search inputs restore focus and caret position after each render.
- **Escape everything.** Rendering with template strings is fast to write,
  but every interpolated value must go through an escaping helper.
- **Design for the domain.** Calm colours, large tap targets, clear
  severity badges and a print-friendly roster matter more in a care
  setting than visual flair.

## Author

Built by **Aryan Gupta** as part of a software development portfolio
focused on practical tools for Australian health and aged care settings.
