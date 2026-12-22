import { STAFF_ROLES, filterStaff, sortByName, todayOnly, escapeHtml as esc } from "../utils.js";
import { avatar, badge, emptyState, field, options } from "./components.js";

export function staffForm(member = {}) {
  const types = ["Full-time", "Part-time", "Casual"];
  return `
  <form id="staff-form" class="form-grid" data-id="${esc(member.id ?? "")}">
    ${field("Full name *", `<input name="name" required value="${esc(member.name ?? "")}" autocomplete="off">`)}
    ${field("Role *", `<select name="role">${options(STAFF_ROLES, member.role ?? "Personal Care Worker")}</select>`)}
    ${field("Employment type", `<select name="employmentType">${options(types, member.employmentType ?? "Full-time")}</select>`)}
    ${field("Email", `<input name="email" type="email" value="${esc(member.email ?? "")}" placeholder="name@example.com">`)}
    ${field("Phone", `<input name="phone" value="${esc(member.phone ?? "")}" placeholder="0400 000 000">`)}
    ${field("Qualifications", `<input name="qualifications" value="${esc(member.qualifications ?? "")}">`)}
    <div class="form-actions">
      <button type="button" class="btn" data-action="close-modal">Cancel</button>
      <button type="submit" class="btn btn-primary">${member.id ? "Save changes" : "Add staff member"}</button>
    </div>
  </form>`;
}

export function renderStaff(state, ui) {
  const filtered = sortByName(filterStaff(state.staff, ui.staffFilter), (s) => s.name);
  const today = todayOnly();
  const onToday = new Set(state.shifts.filter((s) => s.date === today).map((s) => s.staffId));
  const f = ui.staffFilter;
  return `
  <section class="view-head">
    <div><h2>Staff</h2><p class="muted">${filtered.length} of ${state.staff.length} shown · ${onToday.size} on today</p></div>
    <button type="button" class="btn btn-primary" data-action="add-staff">+ Add staff</button>
  </section>
  <div class="toolbar" role="search">
    <input id="staff-search" type="search" placeholder="Search name, role, email…" value="${esc(f.search)}" aria-label="Search staff">
    <select id="staff-role" aria-label="Filter by role">${options(STAFF_ROLES, f.role, true)}</select>
  </div>
  ${filtered.length ? `<div class="card-grid">${filtered.map((member) => {
    const weekShifts = state.shifts.filter((s) => s.staffId === member.id).length;
    return `
    <article class="card">
      <div class="card-top">${avatar(member.name)}
        <div><h3>${esc(member.name)}</h3><p class="muted">${esc(member.role)}</p></div>
      </div>
      <p>${badge(member.employmentType || "—", "tone-blue")}
        ${onToday.has(member.id) ? badge("On today", "tone-green") : badge("Not on today")}
        <span class="muted">${weekShifts} shifts rostered</span></p>
      <p class="muted small">${esc(member.qualifications || "")}<br>${esc(member.email || "")} ${member.phone ? `· ${esc(member.phone)}` : ""}</p>
      <div class="card-actions">
        <button type="button" class="btn btn-small" data-action="edit-staff" data-id="${esc(member.id)}">Edit</button>
        <button type="button" class="btn btn-small btn-danger" data-action="delete-staff" data-id="${esc(member.id)}">Delete</button>
      </div>
    </article>`;
  }).join("")}</div>`
  : emptyState("No staff match", "Try a different search or role filter.")}`;
}
