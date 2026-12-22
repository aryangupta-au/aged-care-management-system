/**
 * api.test.js — real HTTP tests against server/index.js.
 *
 * Starts the actual server on an ephemeral port with a freshly seeded
 * store and exercises it with fetch, exactly as a client would.
 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

import { createAppServer } from "../server/index.js";
import { createStore } from "../server/store.js";
import { buildSeed } from "../js/seed.js";

let server;
let base;

before(async () => {
  server = createAppServer(createStore(buildSeed("2026-12-22")));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

async function api(path, options = {}) {
  const response = await fetch(`${base}${path}`, {
    headers: { "content-type": "application/json" },
    ...options,
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

test("health reports ok and seeded counts", async () => {
  const { status, body } = await api("/api/health");
  assert.equal(status, 200);
  assert.equal(body.status, "ok");
  assert.equal(body.counts.residents, 10);
  assert.equal(body.counts.staff, 8);
});

test("static demo app is served at / and server files are not exposed", async () => {
  const home = await fetch(`${base}/`);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /<html/i);
  const secret = await fetch(`${base}/server/index.js`);
  assert.equal(secret.status, 404);
  const traversal = await fetch(`${base}/js/../server/index.js`);
  assert.equal(traversal.status, 404);
});

test("residents: list, filter, create, read, update, delete", async () => {
  const list = await api("/api/residents");
  assert.equal(list.status, 200);
  assert.equal(list.body.length, 10);

  const wingA = await api("/api/residents?wing=Wing%20A&careLevel=High");
  assert.ok(wingA.body.every((r) => r.wing === "Wing A" && r.careLevel === "High"));
  assert.ok(wingA.body.length >= 1);

  const created = await api("/api/residents", {
    method: "POST",
    body: JSON.stringify({
      firstName: "Test", lastName: "Resident (demo)", wing: "Wing B",
      room: "B-99", careLevel: "Low", unexpectedField: "dropped",
    }),
  });
  assert.equal(created.status, 201);
  assert.ok(created.body.id.startsWith("res-"));
  assert.equal(created.body.unexpectedField, undefined);

  const fetched = await api(`/api/residents/${created.body.id}`);
  assert.equal(fetched.body.room, "B-99");

  const updated = await api(`/api/residents/${created.body.id}`, {
    method: "PUT",
    body: JSON.stringify({ room: "B-98" }),
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.room, "B-98");
  assert.equal(updated.body.firstName, "Test"); // partial update keeps the rest

  const removed = await api(`/api/residents/${created.body.id}`, { method: "DELETE" });
  assert.equal(removed.status, 204);
  assert.equal((await api(`/api/residents/${created.body.id}`)).status, 404);
});

test("validation failures return 400 with a JSON error envelope", async () => {
  const { status, body } = await api("/api/residents", {
    method: "POST",
    body: JSON.stringify({ firstName: "", wing: "Wing Z" }),
  });
  assert.equal(status, 400);
  assert.equal(body.error.code, "validation_failed");
  assert.ok(body.error.details.length >= 3);

  const badJson = await fetch(`${base}/api/residents`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{not json",
  });
  assert.equal(badJson.status, 400);
  assert.equal((await badJson.json()).error.code, "invalid_json");
});

test("unknown routes and methods return JSON 404/405", async () => {
  assert.equal((await api("/api/nope")).status, 404);
  assert.equal((await api("/api/residents/res-missing")).status, 404);
  const wrongMethod = await api("/api/residents", { method: "DELETE" });
  assert.equal(wrongMethod.status, 405);
});

test("staff: CRUD and role filter", async () => {
  const nurses = await api("/api/staff?role=Registered%20Nurse");
  assert.ok(nurses.body.length >= 1);
  assert.ok(nurses.body.every((m) => m.role === "Registered Nurse"));

  const created = await api("/api/staff", {
    method: "POST",
    body: JSON.stringify({
      name: "New Person (demo)", role: "Lifestyle Assistant",
      employmentType: "Casual", email: "new.demo@example.invalid",
    }),
  });
  assert.equal(created.status, 201);
  assert.equal((await api(`/api/staff/${created.body.id}`, { method: "DELETE" })).status, 204);
});

test("shifts: overlap is a 409, back-to-back handover is allowed", async () => {
  // staff-01 is seeded Mon 2026-12-21 07:00–15:30.
  const overlap = await api("/api/shifts", {
    method: "POST",
    body: JSON.stringify({
      staffId: "staff-01", date: "2026-12-21", start: "15:00", end: "20:00", wing: "Wing A",
    }),
  });
  assert.equal(overlap.status, 409);
  assert.equal(overlap.body.error.code, "shift_conflict");

  const handover = await api("/api/shifts", {
    method: "POST",
    body: JSON.stringify({
      staffId: "staff-01", date: "2026-12-21", start: "15:30", end: "20:00", wing: "Wing A",
    }),
  });
  assert.equal(handover.status, 201);
  assert.equal((await api(`/api/shifts/${handover.body.id}`, { method: "DELETE" })).status, 204);

  const ghost = await api("/api/shifts", {
    method: "POST",
    body: JSON.stringify({
      staffId: "staff-missing", date: "2026-12-21", start: "07:00", end: "15:00", wing: "Wing A",
    }),
  });
  assert.equal(ghost.status, 400);

  const week = await api("/api/shifts?from=2026-12-21&to=2026-12-27&staffId=staff-01");
  assert.ok(week.body.length >= 1);
  assert.ok(week.body.every((s) => s.staffId === "staff-01"));
});

test("care notes: create for a resident, list filtered, reject ghost resident", async () => {
  const created = await api("/api/care-notes", {
    method: "POST",
    body: JSON.stringify({
      residentId: "res-01", author: "Priya Sharma (demo)",
      category: "Mobility", text: "Walked to dining room with frame (demo note).",
    }),
  });
  assert.equal(created.status, 201);
  assert.ok(created.body.createdAt);

  const notes = await api("/api/care-notes?residentId=res-01");
  assert.ok(notes.body.some((note) => note.id === created.body.id));
  assert.ok(notes.body.every((note) => note.residentId === "res-01"));

  const ghost = await api("/api/care-notes", {
    method: "POST",
    body: JSON.stringify({
      residentId: "res-missing", author: "Demo", category: "General", text: "Hello",
    }),
  });
  assert.equal(ghost.status, 400);
});

test("incidents: create, filter by status, resolve via update", async () => {
  const created = await api("/api/incidents", {
    method: "POST",
    body: JSON.stringify({
      residentId: null, date: "2026-12-22", type: "Equipment fault",
      severity: "Low", status: "Open", reportedBy: "Demo",
      description: "Call bell battery flat (demo incident).", actionTaken: "",
    }),
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.residentId, null);

  const open = await api("/api/incidents?status=Open&severity=Low");
  assert.ok(open.body.some((incident) => incident.id === created.body.id));

  const resolved = await api(`/api/incidents/${created.body.id}`, {
    method: "PATCH",
    body: JSON.stringify({ status: "Resolved", actionTaken: "Battery replaced (demo)." }),
  });
  assert.equal(resolved.status, 200);
  assert.equal(resolved.body.status, "Resolved");
});

test("deleting a resident cascades care notes and unlinks incidents", async () => {
  // res-05 has seeded incident inc-01; add a note, then delete res-05.
  const note = await api("/api/care-notes", {
    method: "POST",
    body: JSON.stringify({
      residentId: "res-05", author: "Demo", category: "General", text: "Demo note.",
    }),
  });
  assert.equal(note.status, 201);
  assert.equal((await api("/api/residents/res-05", { method: "DELETE" })).status, 204);

  const notes = await api("/api/care-notes?residentId=res-05");
  assert.equal(notes.body.length, 0);
  const incident = await api("/api/incidents/inc-01");
  assert.equal(incident.status, 200);
  assert.equal(incident.body.residentId, null);
});
