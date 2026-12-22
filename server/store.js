/**
 * store.js — in-memory data store for the API.
 *
 * Seeded with the same fictional sample data as the browser demo
 * (js/seed.js). The store is deliberately a small, replaceable layer:
 * route handlers only call these methods, so swapping this module for a
 * PostgreSQL-backed implementation (see db/schema.sql) does not change
 * the HTTP surface. Until that swap happens, data resets on restart and
 * must never hold real resident or health information.
 */
import { buildSeed } from "../js/seed.js";
import { createId, todayOnly } from "../js/utils.js";

export const COLLECTIONS = ["residents", "staff", "shifts", "careNotes", "incidents"];

const ID_PREFIXES = {
  residents: "res",
  staff: "staff",
  shifts: "shift",
  careNotes: "note",
  incidents: "inc",
};

/**
 * Create a store. `initialState` is injectable for tests; by default the
 * fictional seed for today is used.
 */
export function createStore(initialState = buildSeed(todayOnly())) {
  const state = structuredClone(initialState);

  function assertCollection(collection) {
    if (!COLLECTIONS.includes(collection)) {
      throw new Error(`Unknown collection: ${collection}`);
    }
  }

  return {
    /** Raw state (read-only by convention; used for counts/health). */
    get state() {
      return state;
    },

    list(collection) {
      assertCollection(collection);
      return state[collection].map((record) => ({ ...record }));
    },

    get(collection, id) {
      assertCollection(collection);
      const record = state[collection].find((item) => item.id === id);
      return record ? { ...record } : null;
    },

    create(collection, fields) {
      assertCollection(collection);
      const record = { ...fields, id: createId(ID_PREFIXES[collection]) };
      state[collection].push(record);
      return { ...record };
    },

    /** Merge `fields` into the record; returns null when id is unknown. */
    update(collection, id, fields) {
      assertCollection(collection);
      const index = state[collection].findIndex((item) => item.id === id);
      if (index === -1) return null;
      state[collection][index] = { ...state[collection][index], ...fields, id };
      return { ...state[collection][index] };
    },

    /**
     * Delete a record, applying the same cascading rules as the browser
     * app (js/store.js): deleting a resident removes their care notes
     * and unlinks (keeps) their incidents; deleting a staff member
     * removes their shifts. Returns false when id is unknown.
     */
    remove(collection, id) {
      assertCollection(collection);
      const before = state[collection].length;
      state[collection] = state[collection].filter((item) => item.id !== id);
      if (state[collection].length === before) return false;
      if (collection === "residents") {
        state.careNotes = state.careNotes.filter((note) => note.residentId !== id);
        state.incidents = state.incidents.map((incident) =>
          incident.residentId === id ? { ...incident, residentId: null } : incident,
        );
      }
      if (collection === "staff") {
        state.shifts = state.shifts.filter((shift) => shift.staffId !== id);
      }
      return true;
    },

    counts() {
      return Object.fromEntries(COLLECTIONS.map((name) => [name, state[name].length]));
    },
  };
}
