-- =====================================================================
-- Aged Care Management System — PostgreSQL schema (snapshot)
-- =====================================================================
-- Target: PostgreSQL 16. This file is the readable snapshot of the
-- current schema; db/migrations/001_initial.sql is the migration that
-- creates it. Keep the two in step when the schema changes.
--
-- Design notes:
--   * Text primary keys ("res-01", "staff-01", ...) match the ids used
--     by the browser demo, the Node API and the TypeScript types, so a
--     record keeps the same id in every layer.
--   * Enumerated values are CHECK constraints (not Postgres ENUM types)
--     so adding a care level or role later is a simple constraint swap.
--   * The same validation rules as js/utils.js / server/validation.js
--     are repeated here: the database is the last line of defence.
--   * All sample data is fictional. Never load real resident or health
--     information into a demo database.
-- =====================================================================

BEGIN;

-- Needed for the shift-overlap exclusion constraint below.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ---------------------------------------------------------------------
-- Shared trigger: keep updated_at current on every UPDATE.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------
-- staff — people who can be rostered (created before users/shifts,
-- which reference it).
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS staff (
    id              TEXT PRIMARY KEY,
    name            TEXT NOT NULL CHECK (btrim(name) <> ''),
    role            TEXT NOT NULL CHECK (role IN (
                        'Registered Nurse', 'Enrolled Nurse',
                        'Personal Care Worker', 'Lifestyle Assistant',
                        'Physiotherapist', 'Care Manager')),
    employment_type TEXT NOT NULL DEFAULT 'Casual'
                    CHECK (employment_type IN ('Full-time', 'Part-time', 'Casual')),
    email           TEXT NOT NULL DEFAULT ''
                    CHECK (email = '' OR email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
    phone           TEXT NOT NULL DEFAULT '',
    qualifications  TEXT NOT NULL DEFAULT '',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON TABLE staff IS 'Staff members who can be rostered. Demo rows are fictional.';
COMMENT ON COLUMN staff.role IS 'Clinical/support role; mirrors STAFF_ROLES in js/utils.js.';
CREATE INDEX IF NOT EXISTS idx_staff_role ON staff (role);

-- ---------------------------------------------------------------------
-- users — login accounts for a future authenticated deployment.
-- No account is seeded: there is deliberately no default password.
-- password_hash must only ever hold a strong password hash (for
-- example Argon2id or bcrypt), never a plain-text password.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    email         TEXT NOT NULL UNIQUE
                  CHECK (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
    password_hash TEXT NOT NULL CHECK (btrim(password_hash) <> ''),
    role          TEXT NOT NULL DEFAULT 'staff'
                  CHECK (role IN ('admin', 'manager', 'staff', 'viewer')),
    staff_id      TEXT REFERENCES staff (id) ON DELETE SET NULL,
    is_active     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON TABLE users IS 'Login accounts (future auth). No default/seeded credentials.';
COMMENT ON COLUMN users.password_hash IS 'Strong password hash only; never plain text.';
CREATE INDEX IF NOT EXISTS idx_users_staff_id ON users (staff_id);

-- ---------------------------------------------------------------------
-- residents — people living in the home.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS residents (
    id             TEXT PRIMARY KEY,
    first_name     TEXT NOT NULL CHECK (btrim(first_name) <> ''),
    last_name      TEXT NOT NULL CHECK (btrim(last_name) <> ''),
    dob            DATE,
    wing           TEXT NOT NULL CHECK (wing IN ('Wing A', 'Wing B', 'Wing C')),
    room           TEXT NOT NULL CHECK (btrim(room) <> ''),
    care_level     TEXT NOT NULL
                   CHECK (care_level IN ('Low', 'Medium', 'High', 'Complex')),
    mobility       TEXT NOT NULL DEFAULT '',
    allergies      TEXT NOT NULL DEFAULT '',
    gp             TEXT NOT NULL DEFAULT '',
    admission_date DATE,
    notes          TEXT NOT NULL DEFAULT '',
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (dob IS NULL OR admission_date IS NULL OR admission_date >= dob)
);
COMMENT ON TABLE residents IS 'Residents of the home. Demo rows are fictional.';
COMMENT ON COLUMN residents.care_level IS 'Low | Medium | High | Complex.';
CREATE INDEX IF NOT EXISTS idx_residents_wing ON residents (wing);
CREATE INDEX IF NOT EXISTS idx_residents_care_level ON residents (care_level);
CREATE INDEX IF NOT EXISTS idx_residents_name ON residents (last_name, first_name);

-- ---------------------------------------------------------------------
-- shifts — one rostered shift. Overnight shifts are not supported yet,
-- so end_time must be after start_time on the same shift_date. The
-- exclusion constraint makes overlapping shifts for one staff member
-- impossible at the database level; back-to-back handovers (end equals
-- the next start) are allowed because tsrange bounds are [start, end).
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS shifts (
    id         TEXT PRIMARY KEY,
    staff_id   TEXT NOT NULL REFERENCES staff (id) ON DELETE CASCADE,
    shift_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time   TIME NOT NULL,
    wing       TEXT NOT NULL CHECK (wing IN ('Wing A', 'Wing B', 'Wing C')),
    notes      TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (end_time > start_time),
    EXCLUDE USING gist (
        staff_id WITH =,
        tsrange(shift_date + start_time, shift_date + end_time) WITH &&
    )
);
COMMENT ON TABLE shifts IS 'Rostered shifts; overlaps per staff member are rejected.';
COMMENT ON COLUMN shifts.shift_date IS 'Calendar date of the shift (Australia/Sydney local).';
CREATE INDEX IF NOT EXISTS idx_shifts_staff_date ON shifts (staff_id, shift_date);
CREATE INDEX IF NOT EXISTS idx_shifts_date ON shifts (shift_date);

-- ---------------------------------------------------------------------
-- care_notes — progress notes against one resident. Deleting a
-- resident deletes their notes (same cascade as the app/API).
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS care_notes (
    id          TEXT PRIMARY KEY,
    resident_id TEXT NOT NULL REFERENCES residents (id) ON DELETE CASCADE,
    author      TEXT NOT NULL CHECK (btrim(author) <> ''),
    category    TEXT NOT NULL CHECK (category IN (
                    'General', 'Mobility', 'Nutrition', 'Medication',
                    'Behaviour', 'Social / Lifestyle', 'Clinical')),
    note_text   TEXT NOT NULL CHECK (btrim(note_text) <> ''),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON TABLE care_notes IS 'Per-resident care/progress notes. Demo rows are fictional.';
CREATE INDEX IF NOT EXISTS idx_care_notes_resident
    ON care_notes (resident_id, created_at DESC);

-- ---------------------------------------------------------------------
-- incidents — incident log. resident_id is NULL for facility-wide
-- incidents and is set to NULL (row kept for audit) if the resident
-- record is deleted.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS incidents (
    id            TEXT PRIMARY KEY,
    resident_id   TEXT REFERENCES residents (id) ON DELETE SET NULL,
    incident_date DATE NOT NULL,
    type          TEXT NOT NULL CHECK (btrim(type) <> ''),
    severity      TEXT NOT NULL
                  CHECK (severity IN ('Low', 'Medium', 'High', 'Critical')),
    status        TEXT NOT NULL DEFAULT 'Open'
                  CHECK (status IN ('Open', 'In Progress', 'Resolved')),
    reported_by   TEXT NOT NULL DEFAULT '',
    description   TEXT NOT NULL CHECK (btrim(description) <> ''),
    action_taken  TEXT NOT NULL DEFAULT '',
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON TABLE incidents IS 'Incident log; resident_id NULL means facility-wide.';
CREATE INDEX IF NOT EXISTS idx_incidents_status_severity
    ON incidents (status, severity);
CREATE INDEX IF NOT EXISTS idx_incidents_resident ON incidents (resident_id);
CREATE INDEX IF NOT EXISTS idx_incidents_date ON incidents (incident_date DESC);

-- ---------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_staff_updated_at ON staff;
CREATE TRIGGER trg_staff_updated_at BEFORE UPDATE ON staff
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_residents_updated_at ON residents;
CREATE TRIGGER trg_residents_updated_at BEFORE UPDATE ON residents
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_shifts_updated_at ON shifts;
CREATE TRIGGER trg_shifts_updated_at BEFORE UPDATE ON shifts
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_care_notes_updated_at ON care_notes;
CREATE TRIGGER trg_care_notes_updated_at BEFORE UPDATE ON care_notes
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_incidents_updated_at ON incidents;
CREATE TRIGGER trg_incidents_updated_at BEFORE UPDATE ON incidents
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMIT;
