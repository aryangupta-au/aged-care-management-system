import {
  WINGS, CARE_LEVELS, NOTE_CATEGORIES, ageOn, filterResidents, formatDate,
  incidentsForResident, notesForResident, residentName, sortByName,
  todayOnly, escapeHtml as esc,
} from "../utils.js";
import { avatar, careBadge, emptyState, field, options, severityBadge, statusBadge } from "./components.js";

export function residentForm(resident = {}) {
  const r = resident;
  return `
  <form id="resident-form" class="form-grid" data-id="${esc(r.id ?? "")}">
    ${field("First name *", `<input name="firstName" required value="${esc(r.firstName ?? "")}" autocomplete="off">`)}
    ${field("Last name *", `<input name="lastName" required value="${esc(r.lastName ?? "")}" autocomplete="off">`)}
    ${field("Date of birth", `<input name="dob" type="date" value="${esc(r.dob ?? "")}">`)}
    ${field("Room *", `<input name="room" required value="${esc(r.room ?? "")}" placeholder="A-04">`)}
    ${field("Wing *", `<select name="wing">${options(WINGS, r.wing ?? "Wing A")}</select>`)}
    ${field("Care level *", `<select name="careLevel">${options(CARE_LEVELS, r.careLevel ?? "Medium")}</select>`)}
    ${field("Mobility", `<input name="mobility" value="${esc(r.mobility ?? "")}" placeholder="Walking frame">`)}
    ${field("Allergies", `<input name="allergies" value="${esc(r.allergies ?? "")}" placeholder="None recorded">`)}
    ${field("GP", `<input name="gp" value="${esc(r.gp ?? "")}">`)}
    ${field("Admission date", `<input name="admissionDate" type="date" value="${esc(r.admissionDate ?? "")}">`)}
    <label class="field field-wide"><span>Care summary / preferences</span>
      <textarea name="notes" rows="3">${esc(r.notes ?? "")}</textarea></label>
    <div class="form-actions">
      <button type="button" class="btn" data-action="close-modal">Cancel</button>
      <button type="submit" class="btn btn-primary">${r.id ? "Save changes" : "Add resident"}</button>
    </div>
  </form>`;
}

export function renderResidents(state, ui) {
  const filtered = sortByName(
    filterResidents(state.residents, ui.residentFilter),
    residentName,
  );
  const f = ui.residentFilter;
  return `
  <section class="view-head">
    <div><h2>Residents</h2><p class="muted">${filtered.length} of ${state.residents.length} shown</p></div>
    <button type="button" class="btn btn-primary" data-action="add-resident">+ Add resident</button>
  </section>
  <div class="toolbar" role="search">
    <input id="resident-search" type="search" placeholder="Search name, room, wing…"
      value="${esc(f.search)}" aria-label="Search residents">
    <select id="resident-wing" aria-label="Filter by wing">${options(WINGS, f.wing, true)}</select>
    <select id="resident-care" aria-label="Filter by care level">${options(CARE_LEVELS, f.careLevel, true)}</select>
  </div>
  ${filtered.length ? `<div class="card-grid">${filtered.map((r) => `
    <article class="card resident-card">
      <div class="card-top">${avatar(residentName(r))}
        <div><h3>${esc(residentName(r))}</h3>
        <p class="muted">${esc(r.wing)} · Room ${esc(r.room)}${r.dob ? ` · Age ${ageOn(r.dob, todayOnly())}` : ""}</p></div>
      </div>
      <p>${careBadge(r.careLevel)} <span class="muted">${esc(r.mobility || "Mobility not recorded")}</span></p>
      <div class="card-actions">
        <button type="button" class="btn btn-small btn-primary" data-action="view-resident" data-id="${esc(r.id)}">Open</button>
        <button type="button" class="btn btn-small" data-action="edit-resident" data-id="${esc(r.id)}">Edit</button>
        <button type="button" class="btn btn-small btn-danger" data-action="delete-resident" data-id="${esc(r.id)}">Delete</button>
      </div>
    </article>`).join("")}</div>`
  : emptyState("No residents match", "Try a different search or clear the filters.")}`;
}

export function renderResidentDetail(state, residentId) {
  const resident = state.residents.find((r) => r.id === residentId);
  if (!resident) return emptyState("Resident not found", "They may have been deleted.");
  const notes = notesForResident(state.careNotes, residentId);
  const incidents = incidentsForResident(state.incidents, residentId);
  const rows = [
    ["Date of birth", resident.dob ? `${formatDate(resident.dob)} (age ${ageOn(resident.dob, todayOnly())})` : "—"],
    ["Wing / room", `${resident.wing} · Room ${resident.room}`],
    ["Care level", resident.careLevel],
    ["Mobility", resident.mobility || "—"],
    ["Allergies", resident.allergies || "—"],
    ["GP", resident.gp || "—"],
    ["Admitted", formatDate(resident.admissionDate)],
    ["Care summary", resident.notes || "—"],
  ];
  return `
  <section class="view-head">
    <div class="card-top">${avatar(residentName(resident))}
      <div><h2>${esc(residentName(resident))}</h2><p class="muted">${careBadge(resident.careLevel)}</p></div>
    </div>
    <div class="head-actions">
      <button type="button" class="btn" data-action="nav" data-view="residents">← All residents</button>
      <button type="button" class="btn" data-action="edit-resident" data-id="${esc(resident.id)}">Edit</button>
      <button type="button" class="btn btn-danger" data-action="delete-resident" data-id="${esc(resident.id)}">Delete</button>
    </div>
  </section>
  <div class="grid-2">
    <article class="card"><h3>Profile</h3>
      <dl class="detail-list">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
    </article>
    <article class="card"><h3>Incidents for this resident</h3>
      ${incidents.length ? `<ul class="plain-list">${incidents.map((i) => `
        <li>${severityBadge(i.severity)} ${statusBadge(i.status)} <strong>${esc(i.type)}</strong>
        <span class="muted">· ${esc(formatDate(i.date))}</span><br>${esc(i.description)}</li>`).join("")}</ul>`
      : emptyState("No incidents recorded", "Nothing logged for this resident.")}
    </article>
  </div>
  <article class="card mt">
    <h3>Care notes (${notes.length})</h3>
    <form id="note-form" class="form-grid" data-resident-id="${esc(resident.id)}">
      ${field("Author *", `<input name="author" required placeholder="Your name">`)}
      ${field("Category", `<select name="category">${options(NOTE_CATEGORIES, "General")}</select>`)}
      <label class="field field-wide"><span>Note *</span>
        <textarea name="text" rows="3" required placeholder="Observation, care provided, follow-up…"></textarea></label>
      <div class="form-actions"><button type="submit" class="btn btn-primary">Add care note</button></div>
    </form>
    ${notes.length ? `<ul class="plain-list notes-list">${notes.map((n) => `
      <li><strong>${esc(n.category)}</strong> <span class="muted">· ${esc(n.author)} · ${esc(String(n.createdAt).replace("T", " "))}</span>
      <br>${esc(n.text)}
      <button type="button" class="btn btn-small btn-danger" data-action="delete-note" data-id="${esc(n.id)}">Delete note</button></li>`).join("")}</ul>`
    : emptyState("No care notes yet", "Add the first note above.")}
  </article>`;
}
