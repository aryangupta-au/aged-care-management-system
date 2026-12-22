/**
 * utils.js — pure, dependency-free helpers.
 *
 * Every function here is deterministic and side-effect free (except
 * `createId`, which accepts an injectable random source for tests),
 * so the whole module can be unit-tested in Node with `node --test`
 * and imported unchanged in the browser as an ES module.
 */

export const WINGS = ["Wing A", "Wing B", "Wing C"];
export const CARE_LEVELS = ["Low", "Medium", "High", "Complex"];
export const STAFF_ROLES = [
  "Registered Nurse",
  "Enrolled Nurse",
  "Personal Care Worker",
  "Lifestyle Assistant",
  "Physiotherapist",
  "Care Manager",
];
export const SEVERITIES = ["Low", "Medium", "High", "Critical"];
export const INCIDENT_STATUSES = ["Open", "In Progress", "Resolved"];
export const NOTE_CATEGORIES = [
  "General",
  "Mobility",
  "Nutrition",
  "Medication",
  "Behaviour",
  "Social / Lifestyle",
  "Clinical",
];

/** Escape a value for safe interpolation into HTML. */
export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Create a short unique id. `random` is injectable for tests. */
export function createId(prefix = "id", random = Math.random) {
  const part = Math.floor(random() * 0xffffffff).toString(36).padStart(7, "0");
  return `${prefix}-${part}`;
}

/** "2026-12-22" -> Date at local midnight (avoids UTC shift bugs). */
export function parseDateOnly(dateStr) {
  const [y, m, d] = String(dateStr).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/** Date -> "2026-12-22" in local time. */
export function toDateOnly(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayOnly(now = new Date()) {
  return toDateOnly(now);
}

export function addDays(dateStr, days) {
  const date = parseDateOnly(dateStr);
  date.setDate(date.getDate() + days);
  return toDateOnly(date);
}

/** Monday of the week containing `dateStr` (weeks start Monday). */
export function startOfWeek(dateStr) {
  const date = parseDateOnly(dateStr);
  const day = date.getDay(); // 0 Sun … 6 Sat
  const offset = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + offset);
  return toDateOnly(date);
}

/** Seven date strings, Monday..Sunday, for the week of `dateStr`. */
export function weekDates(dateStr) {
  const monday = startOfWeek(dateStr);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function formatDate(dateStr) {
  if (!dateStr) return "—";
  return parseDateOnly(dateStr).toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDayLabel(dateStr) {
  return parseDateOnly(dateStr).toLocaleDateString("en-AU", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

/** Whole years between a date of birth and `onDateStr`. */
export function ageOn(dob, onDateStr) {
  if (!dob) return null;
  const birth = parseDateOnly(dob);
  const on = parseDateOnly(onDateStr);
  let age = on.getFullYear() - birth.getFullYear();
  const birthdayPassed =
    on.getMonth() > birth.getMonth() ||
    (on.getMonth() === birth.getMonth() && on.getDate() >= birth.getDate());
  if (!birthdayPassed) age -= 1;
  return age;
}

/** "07:30" -> 450. Returns NaN for malformed input. */
export function timeToMinutes(time) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(time ?? "").trim());
  if (!match) return NaN;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return NaN;
  return hours * 60 + minutes;
}

/**
 * Do two shifts for the same staff member overlap?
 * Back-to-back shifts (one ends exactly when the next starts) do
 * NOT count as overlapping — that is a normal handover.
 */
export function shiftsOverlap(a, b) {
  if (!a || !b) return false;
  if (a.staffId !== b.staffId) return false;
  if (a.date !== b.date) return false;
  const aStart = timeToMinutes(a.start);
  const aEnd = timeToMinutes(a.end);
  const bStart = timeToMinutes(b.start);
  const bEnd = timeToMinutes(b.end);
  if ([aStart, aEnd, bStart, bEnd].some(Number.isNaN)) return false;
  return aStart < bEnd && bStart < aEnd;
}

/**
 * Find existing shifts that conflict with a candidate shift.
 * `excludeId` lets an edit ignore the shift being edited.
 */
export function findShiftConflicts(candidate, shifts, excludeId = null) {
  return (shifts ?? []).filter(
    (shift) => shift.id !== excludeId && shiftsOverlap(candidate, shift),
  );
}

/** All conflicting pairs in a roster (each pair reported once). */
export function findAllConflicts(shifts) {
  const list = shifts ?? [];
  const pairs = [];
  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      if (shiftsOverlap(list[i], list[j])) pairs.push([list[i], list[j]]);
    }
  }
  return pairs;
}

export function shiftDurationHours(shift) {
  const start = timeToMinutes(shift?.start);
  const end = timeToMinutes(shift?.end);
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 0;
  return (end - start) / 60;
}

function includesText(haystack, needle) {
  return String(haystack ?? "").toLowerCase().includes(needle);
}

/**
 * Filter residents by free-text search, wing and care level.
 * Empty/"All" filter values match everything.
 */
export function filterResidents(residents, { search = "", wing = "All", careLevel = "All" } = {}) {
  const needle = search.trim().toLowerCase();
  return (residents ?? []).filter((resident) => {
    if (wing !== "All" && resident.wing !== wing) return false;
    if (careLevel !== "All" && resident.careLevel !== careLevel) return false;
    if (!needle) return true;
    const haystack = [
      resident.firstName,
      resident.lastName,
      `${resident.firstName} ${resident.lastName}`,
      resident.room,
      resident.wing,
      resident.careLevel,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(needle);
  });
}

export function filterStaff(staff, { search = "", role = "All" } = {}) {
  const needle = search.trim().toLowerCase();
  return (staff ?? []).filter((member) => {
    if (role !== "All" && member.role !== role) return false;
    if (!needle) return true;
    return (
      includesText(member.name, needle) ||
      includesText(member.role, needle) ||
      includesText(member.email, needle)
    );
  });
}

export function filterIncidents(incidents, { status = "All", severity = "All" } = {}) {
  return (incidents ?? []).filter((incident) => {
    if (status !== "All" && incident.status !== status) return false;
    if (severity !== "All" && incident.severity !== severity) return false;
    return true;
  });
}

export function isOpenIncident(incident) {
  return incident?.status !== "Resolved";
}

export function residentName(resident) {
  if (!resident) return "Unknown resident";
  return `${resident.firstName} ${resident.lastName}`.trim();
}

export function sortByName(items, getName) {
  return [...(items ?? [])].sort((a, b) => getName(a).localeCompare(getName(b)));
}

export function notesForResident(notes, residentId) {
  return (notes ?? [])
    .filter((note) => note.residentId === residentId)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export function incidentsForResident(incidents, residentId) {
  return (incidents ?? [])
    .filter((incident) => incident.residentId === residentId)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

export function groupShiftsByDate(shifts, dates) {
  const grouped = Object.fromEntries((dates ?? []).map((date) => [date, []]));
  for (const shift of shifts ?? []) {
    if (grouped[shift.date]) grouped[shift.date].push(shift);
  }
  for (const date of Object.keys(grouped)) {
    grouped[date].sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
  }
  return grouped;
}

/**
 * Headline numbers for the dashboard.
 * `todayStr` is injected so the calculation is testable.
 */
export function computeStats(state, todayStr) {
  const residents = state?.residents ?? [];
  const staff = state?.staff ?? [];
  const shifts = state?.shifts ?? [];
  const incidents = state?.incidents ?? [];
  const notes = state?.careNotes ?? [];

  const week = weekDates(todayStr);
  const weekSet = new Set(week);
  const shiftsThisWeek = shifts.filter((shift) => weekSet.has(shift.date));
  const staffOnToday = new Set(
    shifts.filter((shift) => shift.date === todayStr).map((shift) => shift.staffId),
  );
  const openIncidents = incidents.filter(isOpenIncident);

  const byCareLevel = Object.fromEntries(CARE_LEVELS.map((level) => [level, 0]));
  for (const resident of residents) {
    if (resident.careLevel in byCareLevel) byCareLevel[resident.careLevel] += 1;
  }

  const byWing = Object.fromEntries(WINGS.map((wing) => [wing, 0]));
  for (const resident of residents) {
    if (resident.wing in byWing) byWing[resident.wing] += 1;
  }

  const openBySeverity = Object.fromEntries(SEVERITIES.map((s) => [s, 0]));
  for (const incident of openIncidents) {
    if (incident.severity in openBySeverity) openBySeverity[incident.severity] += 1;
  }

  return {
    residentCount: residents.length,
    staffCount: staff.length,
    staffOnToday: staffOnToday.size,
    openIncidentCount: openIncidents.length,
    shiftsThisWeek: shiftsThisWeek.length,
    rosteredHoursThisWeek: shiftsThisWeek.reduce(
      (total, shift) => total + shiftDurationHours(shift),
      0,
    ),
    careNoteCount: notes.length,
    conflictCount: findAllConflicts(shifts).length,
    byCareLevel,
    byWing,
    openBySeverity,
    weekStart: week[0],
    weekEnd: week[6],
  };
}

/** Returns a list of human-readable problems; empty means valid. */
export function validateResident(resident) {
  const errors = [];
  if (!resident?.firstName?.trim()) errors.push("First name is required.");
  if (!resident?.lastName?.trim()) errors.push("Last name is required.");
  if (!WINGS.includes(resident?.wing)) errors.push("Choose a wing.");
  if (!CARE_LEVELS.includes(resident?.careLevel)) errors.push("Choose a care level.");
  if (!resident?.room?.trim()) errors.push("Room is required.");
  return errors;
}

export function validateStaff(member) {
  const errors = [];
  if (!member?.name?.trim()) errors.push("Name is required.");
  if (!STAFF_ROLES.includes(member?.role)) errors.push("Choose a role.");
  if (member?.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(member.email.trim())) {
    errors.push("Email looks invalid.");
  }
  return errors;
}

export function validateShift(shift) {
  const errors = [];
  if (!shift?.staffId) errors.push("Choose a staff member.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(shift?.date ?? "")) errors.push("Choose a date.");
  const start = timeToMinutes(shift?.start);
  const end = timeToMinutes(shift?.end);
  if (Number.isNaN(start)) errors.push("Start time is required.");
  if (Number.isNaN(end)) errors.push("End time is required.");
  if (!Number.isNaN(start) && !Number.isNaN(end) && end <= start) {
    errors.push("End time must be after start time (overnight shifts are not supported yet).");
  }
  return errors;
}

export function validateIncident(incident) {
  const errors = [];
  if (!incident?.type?.trim()) errors.push("Incident type is required.");
  if (!SEVERITIES.includes(incident?.severity)) errors.push("Choose a severity.");
  if (!INCIDENT_STATUSES.includes(incident?.status)) errors.push("Choose a status.");
  if (!incident?.description?.trim()) errors.push("Description is required.");
  return errors;
}

/** Initials for avatar chips, e.g. "Margaret Ellis" -> "ME". */
export function initials(name) {
  return String(name ?? "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "?";
}
