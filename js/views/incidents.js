import {
  INCIDENT_STATUSES, SEVERITIES, filterIncidents, formatDate,
  residentName, todayOnly, escapeHtml as esc,
} from "../utils.js";
import { emptyState, field, options, severityBadge, statusBadge } from "./components.js";

export function incidentForm(state, incident = {}) {
  const residentOptions = [`<option value="">Facility / no resident</option>`]
    .concat(
      [...state.residents]
        .sort((a, b) => residentName(a).localeCompare(residentName(b)))
        .map((r) => `<option value="${esc(r.id)}"${r.id === incident.residentId ? " selected" : ""}>${esc(residentName(r))} (${esc(r.room)})</option>`),
    )
    .join("");
  return `
  <form id="incident-form" class="form-grid" data-id="${esc(incident.id ?? "")}">
    ${field("Type *", `<input name="type" required value="${esc(incident.type ?? "")}" placeholder="Fall — no injury">`)}
    ${field("Resident", `<select name="residentId">${residentOptions}</select>`)}
    ${field("Date *", `<input name="date" type="date" required value="${esc(incident.date ?? todayOnly())}">`)}
    ${field("Severity *", `<select name="severity">${options(SEVERITIES, incident.severity ?? "Medium")}</select>`)}
    ${field("Status *", `<select name="status">${options(INCIDENT_STATUSES, incident.status ?? "Open")}</select>`)}
    ${field("Reported by", `<input name="reportedBy" value="${esc(incident.reportedBy ?? "")}">`)}
    <label class="field field-wide"><span>Description *</span>
      <textarea name="description" rows="3" required>${esc(incident.description ?? "")}</textarea></label>
    <label class="field field-wide"><span>Action taken</span>
      <textarea name="actionTaken" rows="2">${esc(incident.actionTaken ?? "")}</textarea></label>
    <div class="form-actions">
      <button type="button" class="btn" data-action="close-modal">Cancel</button>
      <button type="submit" class="btn btn-primary">${incident.id ? "Save changes" : "Log incident"}</button>
    </div>
  </form>`;
}

export function renderIncidents(state, ui) {
  const residentById = new Map(state.residents.map((r) => [r.id, r]));
  const filtered = filterIncidents(state.incidents, ui.incidentFilter)
    .sort((a, b) => b.date.localeCompare(a.date));
  const f = ui.incidentFilter;
  return `
  <section class="view-head">
    <div><h2>Incident log</h2><p class="muted">${filtered.length} of ${state.incidents.length} shown</p></div>
    <button type="button" class="btn btn-primary" data-action="add-incident">+ Log incident</button>
  </section>
  <div class="toolbar">
    <select id="incident-status" aria-label="Filter by status">${options(INCIDENT_STATUSES, f.status, true)}</select>
    <select id="incident-severity" aria-label="Filter by severity">${options(SEVERITIES, f.severity, true)}</select>
  </div>
  ${filtered.length ? `<div class="stack">${filtered.map((incident) => `
    <article class="card incident-card">
      <div class="card-top"><div>
        <h3>${esc(incident.type)}</h3>
        <p class="muted">${esc(formatDate(incident.date))} ·
          ${esc(incident.residentId ? residentName(residentById.get(incident.residentId)) : "Facility")} ·
          reported by ${esc(incident.reportedBy || "—")}</p>
      </div><div>${severityBadge(incident.severity)} ${statusBadge(incident.status)}</div></div>
      <p>${esc(incident.description)}</p>
      ${incident.actionTaken ? `<p class="muted"><strong>Action taken:</strong> ${esc(incident.actionTaken)}</p>` : ""}
      <div class="card-actions">
        ${incident.status !== "Resolved"
          ? `<button type="button" class="btn btn-small btn-primary" data-action="resolve-incident" data-id="${esc(incident.id)}">Mark resolved</button>`
          : `<button type="button" class="btn btn-small" data-action="reopen-incident" data-id="${esc(incident.id)}">Reopen</button>`}
        <button type="button" class="btn btn-small" data-action="edit-incident" data-id="${esc(incident.id)}">Edit</button>
        <button type="button" class="btn btn-small btn-danger" data-action="delete-incident" data-id="${esc(incident.id)}">Delete</button>
      </div>
    </article>`).join("")}</div>`
  : emptyState("No incidents match", "Try different filters, or log a new incident.")}`;
}
