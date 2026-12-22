import {
  WINGS, findAllConflicts, formatDayLabel, groupShiftsByDate,
  shiftDurationHours, todayOnly, weekDates, escapeHtml as esc,
} from "../utils.js";
import { badge, emptyState, field, options } from "./components.js";

export function shiftForm(state, shift = {}) {
  const staffOptions = [...state.staff]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((s) => `<option value="${esc(s.id)}"${s.id === shift.staffId ? " selected" : ""}>${esc(s.name)} — ${esc(s.role)}</option>`)
    .join("");
  return `
  <form id="shift-form" class="form-grid" data-id="${esc(shift.id ?? "")}">
    ${field("Staff member *", `<select name="staffId" required>${staffOptions}</select>`)}
    ${field("Date *", `<input name="date" type="date" required value="${esc(shift.date ?? todayOnly())}">`)}
    ${field("Start *", `<input name="start" type="time" required value="${esc(shift.start ?? "07:00")}">`)}
    ${field("End *", `<input name="end" type="time" required value="${esc(shift.end ?? "15:00")}">`)}
    ${field("Wing", `<select name="wing">${options(WINGS, shift.wing ?? "Wing A")}</select>`)}
    ${field("Notes", `<input name="notes" value="${esc(shift.notes ?? "")}" placeholder="Optional">`)}
    <div id="shift-conflict" class="field-wide" aria-live="polite"></div>
    <div class="form-actions">
      <button type="button" class="btn" data-action="close-modal">Cancel</button>
      <button type="submit" class="btn btn-primary">${shift.id ? "Save shift" : "Add shift"}</button>
    </div>
  </form>`;
}

export function renderRoster(state, ui) {
  const dates = weekDates(ui.weekAnchor);
  const grouped = groupShiftsByDate(state.shifts, dates);
  const staffById = new Map(state.staff.map((s) => [s.id, s]));
  const conflictIds = new Set(findAllConflicts(state.shifts).flatMap(([a, b]) => [a.id, b.id]));
  const today = todayOnly();
  const weekShifts = dates.flatMap((d) => grouped[d]);
  const hours = weekShifts.reduce((sum, s) => sum + shiftDurationHours(s), 0);

  return `
  <section class="view-head no-print">
    <div><h2>Roster</h2>
      <p class="muted">Week of ${esc(formatDayLabel(dates[0]))} – ${esc(formatDayLabel(dates[6]))}
      · ${weekShifts.length} shifts · ${hours.toFixed(1)} hours</p></div>
    <div class="head-actions">
      <button type="button" class="btn" data-action="week-prev">← Previous week</button>
      <button type="button" class="btn" data-action="week-today">This week</button>
      <button type="button" class="btn" data-action="week-next">Next week →</button>
      <button type="button" class="btn" data-action="print-roster">Print roster</button>
      <button type="button" class="btn btn-primary" data-action="add-shift">+ Add shift</button>
    </div>
  </section>
  ${conflictIds.size ? `<div class="alert alert-warn no-print" role="alert">
    ⚠ Overlapping shifts for the same staff member are highlighted below. Edit or delete one of each pair to resolve.</div>` : ""}
  <div class="roster-grid" id="roster-print-area">
    <h2 class="print-only">Weekly roster — ${esc(formatDayLabel(dates[0]))} to ${esc(formatDayLabel(dates[6]))}</h2>
    ${dates.map((date) => `
    <article class="card roster-day${date === today ? " is-today" : ""}">
      <h3>${esc(formatDayLabel(date))}${date === today ? ` ${badge("Today", "tone-green")}` : ""}</h3>
      ${grouped[date].length ? `<ul class="plain-list">${grouped[date].map((shift) => {
        const member = staffById.get(shift.staffId);
        return `<li class="shift${conflictIds.has(shift.id) ? " shift-conflict" : ""}">
          <strong>${esc(shift.start)}–${esc(shift.end)}</strong>
          ${esc(member?.name ?? "Unknown staff")}
          <span class="muted">· ${esc(member?.role ?? "")} · ${esc(shift.wing)}</span>
          ${conflictIds.has(shift.id) ? badge("Overlap", "tone-red") : ""}
          ${shift.notes ? `<br><span class="muted">${esc(shift.notes)}</span>` : ""}
          <span class="shift-actions no-print">
            <button type="button" class="btn btn-small" data-action="edit-shift" data-id="${esc(shift.id)}">Edit</button>
            <button type="button" class="btn btn-small btn-danger" data-action="delete-shift" data-id="${esc(shift.id)}">Delete</button>
          </span></li>`;
      }).join("")}</ul>`
      : emptyState("No shifts", "Nobody rostered this day.")}
      <button type="button" class="btn btn-small no-print" data-action="add-shift" data-date="${esc(date)}">+ Shift this day</button>
    </article>`).join("")}
  </div>`;
}
