import { test } from "node:test";
import assert from "node:assert/strict";

import {
  ageOn, computeStats, escapeHtml, filterIncidents, filterResidents,
  filterStaff, findAllConflicts, findShiftConflicts, groupShiftsByDate,
  initials, notesForResident, shiftDurationHours, shiftsOverlap,
  startOfWeek, timeToMinutes, validateResident, validateShift,
  weekDates,
} from "../js/utils.js";
import { buildSeed } from "../js/seed.js";
import { deleteResident, deleteStaff, loadState, upsert } from "../js/store.js";

const shift = (overrides = {}) => ({
  id: "s1", staffId: "staff-01", date: "2026-12-22",
  start: "07:00", end: "15:00", wing: "Wing A", ...overrides,
});

test("shiftsOverlap: same staff, same day, overlapping times", () => {
  assert.equal(shiftsOverlap(shift(), shift({ id: "s2", start: "14:00", end: "22:00" })), true);
  assert.equal(shiftsOverlap(shift(), shift({ id: "s2", start: "06:00", end: "07:30" })), true);
  assert.equal(shiftsOverlap(shift(), shift({ id: "s2", start: "08:00", end: "09:00" })), true);
});

test("shiftsOverlap: back-to-back handover is not a conflict", () => {
  assert.equal(shiftsOverlap(shift(), shift({ id: "s2", start: "15:00", end: "23:00" })), false);
  assert.equal(shiftsOverlap(shift({ start: "15:00", end: "23:00" }), shift({ id: "s2" })), false);
});

test("shiftsOverlap: different staff or different day never conflicts", () => {
  assert.equal(shiftsOverlap(shift(), shift({ id: "s2", staffId: "staff-02" })), false);
  assert.equal(shiftsOverlap(shift(), shift({ id: "s2", date: "2026-12-23" })), false);
  assert.equal(shiftsOverlap(shift(), shift({ id: "s2", start: "bad" })), false);
});

test("findShiftConflicts honours excludeId when editing", () => {
  const existing = [shift(), shift({ id: "s2", start: "16:00", end: "20:00" })];
  const candidate = shift({ start: "14:00", end: "17:00" });
  assert.equal(findShiftConflicts(candidate, existing).length, 2);
  assert.equal(findShiftConflicts(candidate, existing, "s1").length, 1);
  assert.equal(findShiftConflicts(shift({ start: "20:00", end: "22:00" }), existing).length, 0);
});

test("findAllConflicts reports each pair once", () => {
  const shifts = [shift(), shift({ id: "s2", start: "10:00", end: "12:00" }),
    shift({ id: "s3", staffId: "staff-02" })];
  assert.equal(findAllConflicts(shifts).length, 1);
  assert.equal(findAllConflicts([]).length, 0);
});

test("time and duration helpers", () => {
  assert.equal(timeToMinutes("07:30"), 450);
  assert.ok(Number.isNaN(timeToMinutes("25:00")));
  assert.ok(Number.isNaN(timeToMinutes("")));
  assert.equal(shiftDurationHours(shift()), 8);
  assert.equal(shiftDurationHours(shift({ end: "06:00" })), 0);
});

test("week helpers start on Monday", () => {
  // 22 Dec 2026 is a Tuesday; its week starts Mon 21 Dec 2026.
  assert.equal(startOfWeek("2026-12-22"), "2026-12-21");
  assert.equal(startOfWeek("2026-12-27"), "2026-12-21"); // Sunday
  assert.deepEqual(weekDates("2026-12-22"), [
    "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24",
    "2026-12-25", "2026-12-26", "2026-12-27",
  ]);
});

test("ageOn handles birthdays correctly", () => {
  assert.equal(ageOn("1938-04-12", "2026-12-22"), 88);
  assert.equal(ageOn("1938-12-25", "2026-12-22"), 87);
  assert.equal(ageOn("", "2026-12-22"), null);
});

const residents = [
  { id: "r1", firstName: "Margaret", lastName: "Ellis", wing: "Wing A", room: "A-04", careLevel: "High" },
  { id: "r2", firstName: "Arthur", lastName: "Nguyen", wing: "Wing A", room: "A-07", careLevel: "Low" },
  { id: "r3", firstName: "Rosa", lastName: "Deluca", wing: "Wing B", room: "B-02", careLevel: "High" },
];

test("filterResidents: search, wing and care level combine", () => {
  assert.equal(filterResidents(residents).length, 3);
  assert.deepEqual(filterResidents(residents, { search: "marg" }).map((r) => r.id), ["r1"]);
  assert.deepEqual(filterResidents(residents, { search: "B-02" }).map((r) => r.id), ["r3"]);
  assert.equal(filterResidents(residents, { wing: "Wing A" }).length, 2);
  assert.equal(filterResidents(residents, { careLevel: "High" }).length, 2);
  assert.deepEqual(
    filterResidents(residents, { wing: "Wing A", careLevel: "High" }).map((r) => r.id),
    ["r1"],
  );
  assert.equal(filterResidents(residents, { search: "nobody" }).length, 0);
});

test("filterStaff and filterIncidents", () => {
  const staff = [
    { id: "a", name: "Priya (demo)", role: "Registered Nurse", email: "p@example.invalid" },
    { id: "b", name: "Tom (demo)", role: "Personal Care Worker", email: "t@example.invalid" },
  ];
  assert.equal(filterStaff(staff, { role: "Registered Nurse" }).length, 1);
  assert.equal(filterStaff(staff, { search: "tom" }).length, 1);
  const incidents = [
    { id: "i1", status: "Open", severity: "High" },
    { id: "i2", status: "Resolved", severity: "High" },
    { id: "i3", status: "Open", severity: "Low" },
  ];
  assert.equal(filterIncidents(incidents, { status: "Open" }).length, 2);
  assert.equal(filterIncidents(incidents, { status: "Open", severity: "High" }).length, 1);
});

test("computeStats counts dashboard numbers for a fixed day", () => {
  const state = {
    residents,
    staff: [{ id: "staff-01" }, { id: "staff-02" }],
    shifts: [
      shift(), // Tue 22 Dec, staff-01
      shift({ id: "s2", staffId: "staff-02" }),
      shift({ id: "s3", date: "2026-12-25" }), // same week
      shift({ id: "s4", date: "2026-12-29" }), // next week
    ],
    careNotes: [{ id: "n1" }],
    incidents: [
      { id: "i1", status: "Open", severity: "High" },
      { id: "i2", status: "In Progress", severity: "Low" },
      { id: "i3", status: "Resolved", severity: "Critical" },
    ],
  };
  const stats = computeStats(state, "2026-12-22");
  assert.equal(stats.residentCount, 3);
  assert.equal(stats.staffOnToday, 2);
  assert.equal(stats.openIncidentCount, 2);
  assert.equal(stats.shiftsThisWeek, 3);
  assert.equal(stats.rosteredHoursThisWeek, 24);
  assert.equal(stats.byCareLevel.High, 2);
  assert.equal(stats.byWing["Wing B"], 1);
  assert.equal(stats.openBySeverity.High, 1);
  assert.equal(stats.conflictCount, 0);
});

test("groupShiftsByDate buckets and sorts by start time", () => {
  const dates = weekDates("2026-12-22");
  const grouped = groupShiftsByDate(
    [shift({ id: "late", start: "14:30", end: "22:30" }), shift({ id: "early" })],
    dates,
  );
  assert.deepEqual(grouped["2026-12-22"].map((s) => s.id), ["early", "late"]);
  assert.deepEqual(grouped["2026-12-23"], []);
});

test("notesForResident returns newest first, only theirs", () => {
  const notes = [
    { id: "n1", residentId: "r1", createdAt: "2026-12-20T09:00" },
    { id: "n2", residentId: "r1", createdAt: "2026-12-22T09:00" },
    { id: "n3", residentId: "r2", createdAt: "2026-12-22T10:00" },
  ];
  assert.deepEqual(notesForResident(notes, "r1").map((n) => n.id), ["n2", "n1"]);
});

test("validation rejects incomplete records", () => {
  assert.ok(validateResident({}).length >= 3);
  assert.deepEqual(validateResident(residents[0]), []);
  assert.ok(validateShift(shift({ end: "06:00" })).some((e) => e.includes("after start")));
  assert.deepEqual(validateShift(shift()), []);
});

test("escapeHtml and initials", () => {
  assert.equal(escapeHtml('<img src=x onerror="1">'), "&lt;img src=x onerror=&quot;1&quot;&gt;");
  assert.equal(initials("Margaret Ellis"), "ME");
  assert.equal(initials(""), "?");
});

test("seed data is coherent: no conflicts, staff on every day", () => {
  const seed = buildSeed("2026-12-22");
  assert.equal(seed.residents.length, 10);
  assert.equal(seed.staff.length, 8);
  assert.equal(findAllConflicts(seed.shifts).length, 0);
  const stats = computeStats(seed, "2026-12-22");
  assert.ok(stats.staffOnToday >= 2);
  assert.equal(stats.openIncidentCount, 3);
  const staffIds = new Set(seed.staff.map((s) => s.id));
  assert.ok(seed.shifts.every((s) => staffIds.has(s.staffId)));
});

test("store: upsert, cascading deletes, corrupt storage reseeds", () => {
  const state = buildSeed("2026-12-22");
  const created = upsert(state, "residents", { ...residents[0], id: undefined }, "res");
  assert.ok(created.id.startsWith("res-"));
  upsert(state, "residents", { id: "res-01", room: "A-99" });
  assert.equal(state.residents.find((r) => r.id === "res-01").room, "A-99");

  deleteResident(state, "res-01");
  assert.ok(!state.residents.some((r) => r.id === "res-01"));
  assert.ok(!state.careNotes.some((n) => n.residentId === "res-01"));

  deleteStaff(state, "staff-01");
  assert.ok(!state.shifts.some((s) => s.staffId === "staff-01"));

  const corrupt = { getItem: () => "{not json", setItem: () => {} };
  const loaded = loadState(corrupt);
  assert.equal(loaded.residents.length, 10);
});
