/**
 * validation.js — request validation and field whitelisting for the API.
 *
 * Reuses the exact validators the browser app runs (js/utils.js) so the
 * client and server can never disagree about what a valid record is,
 * and adds the checks only a server can do (referenced records exist,
 * roster overlaps). Every validator returns a list of human-readable
 * problems; an empty list means valid.
 */
import {
  NOTE_CATEGORIES,
  WINGS,
  findShiftConflicts,
  validateIncident,
  validateResident,
  validateShift,
  validateStaff,
} from "../js/utils.js";

/** Fields a client may set per collection; anything else is dropped. */
export const ALLOWED_FIELDS = {
  residents: [
    "firstName", "lastName", "dob", "wing", "room", "careLevel",
    "mobility", "allergies", "gp", "admissionDate", "notes",
  ],
  staff: ["name", "role", "employmentType", "email", "phone", "qualifications"],
  shifts: ["staffId", "date", "start", "end", "wing", "notes"],
  careNotes: ["residentId", "author", "category", "createdAt", "text"],
  incidents: [
    "residentId", "date", "type", "severity", "status",
    "reportedBy", "description", "actionTaken",
  ],
};

const EMPLOYMENT_TYPES = ["Full-time", "Part-time", "Casual"];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Keep only whitelisted fields; trim strings. */
export function sanitise(collection, body) {
  const clean = {};
  for (const field of ALLOWED_FIELDS[collection] ?? []) {
    if (body && Object.hasOwn(body, field)) {
      const value = body[field];
      clean[field] = typeof value === "string" ? value.trim() : value;
    }
  }
  return clean;
}

export function validateCareNote(note) {
  const errors = [];
  if (!note?.residentId) errors.push("Choose a resident.");
  if (!note?.author?.trim()) errors.push("Author is required.");
  if (!NOTE_CATEGORIES.includes(note?.category)) errors.push("Choose a category.");
  if (!note?.text?.trim()) errors.push("Note text is required.");
  return errors;
}

function validateDates(record, fields, errors) {
  for (const field of fields) {
    if (record[field] && !DATE_RE.test(record[field])) {
      errors.push(`${field} must be a date in YYYY-MM-DD format.`);
    }
  }
}

/**
 * Validate a full record for `collection` against the current store.
 * `excludeId` is the record being updated (ignored for overlap checks).
 * Returns { errors, conflicts } — conflicts are overlapping shifts and
 * are reported separately so the API can answer 409 for them.
 */
export function validateRecord(collection, record, store, excludeId = null) {
  const errors = [];
  let conflicts = [];

  switch (collection) {
    case "residents":
      errors.push(...validateResident(record));
      validateDates(record, ["dob", "admissionDate"], errors);
      break;
    case "staff":
      errors.push(...validateStaff(record));
      if (record.employmentType && !EMPLOYMENT_TYPES.includes(record.employmentType)) {
        errors.push("Choose an employment type.");
      }
      break;
    case "shifts": {
      errors.push(...validateShift(record));
      if (record.wing && !WINGS.includes(record.wing)) errors.push("Choose a wing.");
      if (record.staffId && !store.get("staff", record.staffId)) {
        errors.push("Staff member does not exist.");
      }
      if (errors.length === 0) {
        conflicts = findShiftConflicts(record, store.list("shifts"), excludeId);
      }
      break;
    }
    case "careNotes":
      errors.push(...validateCareNote(record));
      if (record.residentId && !store.get("residents", record.residentId)) {
        errors.push("Resident does not exist.");
      }
      break;
    case "incidents":
      errors.push(...validateIncident(record));
      validateDates(record, ["date"], errors);
      if (record.residentId && !store.get("residents", record.residentId)) {
        errors.push("Resident does not exist.");
      }
      break;
    default:
      errors.push(`Unknown collection: ${collection}`);
  }

  return { errors, conflicts };
}

/** Defaults applied on create so stored records are always complete. */
export function withDefaults(collection, fields) {
  const record = { ...fields };
  const defaults = {
    residents: { dob: "", mobility: "", allergies: "", gp: "", admissionDate: "", notes: "" },
    staff: { employmentType: "Casual", email: "", phone: "", qualifications: "" },
    shifts: { wing: "Wing A", notes: "" },
    careNotes: { createdAt: new Date().toISOString().slice(0, 16) },
    incidents: { residentId: null, reportedBy: "", actionTaken: "" },
  }[collection] ?? {};
  for (const [key, value] of Object.entries(defaults)) {
    if (record[key] === undefined || record[key] === "") {
      if (key !== "residentId" || record[key] === undefined) record[key] = value;
    }
  }
  if (collection === "incidents" && record.residentId === "") record.residentId = null;
  return record;
}
