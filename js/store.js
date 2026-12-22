/**
 * store.js — data layer.
 *
 * Owns the in-memory state, localStorage persistence and CRUD.
 * Views never touch localStorage directly; they render from the
 * state object and call the mutations exported here (via app.js).
 *
 * Storage shape (versioned so a future schema change can migrate):
 *   { version, seededAt, residents[], staff[], shifts[],
 *     careNotes[], incidents[] }
 */
import { buildSeed } from "./seed.js";
import { createId, todayOnly } from "./utils.js";

export const STORAGE_KEY = "aged-care-roster.v1";

const COLLECTIONS = ["residents", "staff", "shifts", "careNotes", "incidents"];

function isValidState(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    COLLECTIONS.every((key) => Array.isArray(value[key]))
  );
}

/**
 * Load state from localStorage, seeding fictional demo data on
 * first run (or if stored data is corrupt / from an old schema).
 * `storage` is injectable so this can be exercised outside a browser.
 */
export function loadState(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (isValidState(parsed)) return parsed;
    }
  } catch {
    // Corrupt JSON or storage unavailable (private mode): fall
    // through to a fresh seed rather than crashing the app.
  }
  const seeded = buildSeed(todayOnly());
  saveState(seeded, storage);
  return seeded;
}

export function saveState(state, storage = globalThis.localStorage) {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false; // quota / unavailable — app keeps working in memory
  }
}

/** Replace everything with fresh fictional sample data. */
export function resetToSeed(storage = globalThis.localStorage) {
  const seeded = buildSeed(todayOnly());
  saveState(seeded, storage);
  return seeded;
}

/** Insert or update a record in a collection; returns the record. */
export function upsert(state, collection, record, idPrefix) {
  const list = state[collection];
  if (record.id) {
    const index = list.findIndex((item) => item.id === record.id);
    if (index >= 0) {
      list[index] = { ...list[index], ...record };
      return list[index];
    }
  }
  const created = { ...record, id: record.id || createId(idPrefix) };
  list.push(created);
  return created;
}

export function removeById(state, collection, id) {
  const before = state[collection].length;
  state[collection] = state[collection].filter((item) => item.id !== id);
  return state[collection].length < before;
}

/**
 * Delete a resident plus their care notes. Incidents keep their
 * history but are unlinked, so the log stays auditable.
 */
export function deleteResident(state, residentId) {
  const removed = removeById(state, "residents", residentId);
  if (removed) {
    state.careNotes = state.careNotes.filter((note) => note.residentId !== residentId);
    for (const incident of state.incidents) {
      if (incident.residentId === residentId) incident.residentId = null;
    }
  }
  return removed;
}

/** Delete a staff member plus their rostered shifts. */
export function deleteStaff(state, staffId) {
  const removed = removeById(state, "staff", staffId);
  if (removed) {
    state.shifts = state.shifts.filter((shift) => shift.staffId !== staffId);
  }
  return removed;
}

export function findById(state, collection, id) {
  return state[collection].find((item) => item.id === id) ?? null;
}

/** Serialise the whole dataset for the JSON export download. */
export function exportJson(state) {
  return JSON.stringify(
    { exportedAt: new Date().toISOString(), app: "aged-care-roster", ...state },
    null,
    2,
  );
}
