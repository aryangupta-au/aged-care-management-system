import {
  computeStats, formatDate, residentName, todayOnly, escapeHtml as esc,
} from "../utils.js";
import { careBadge, severityBadge, statusBadge, emptyState } from "./components.js";

function statCard(label, value, sub, view) {
  return `
    <button type="button" class="stat-card" data-action="nav" data-view="${view}">
      <span class="stat-value">${esc(value)}</span>
      <span class="stat-label">${esc(label)}</span>
      <span class="stat-sub">${esc(sub)}</span>
    </button>`;
}

function barRows(counts, total) {
  return Object.entries(counts)
    .map(([label, count]) => {
      const pct = total ? Math.round((count / total) * 100) : 0;
      return `<div class="bar-row">
        <span class="bar-label">${esc(label)}</span>
        <span class="bar-track"><span class="bar-fill" style="width:${pct}%"></span></span>
        <span class="bar-count">${count}</span>
      </div>`;
    })
    .join("");
}

export function renderDashboard(state) {
  const today = todayOnly();
  const stats = computeStats(state, today);
  const staffById = new Map(state.staff.map((s) => [s.id, s]));
  const residentById = new Map(state.residents.map((r) => [r.id, r]));

  const todaysShifts = state.shifts
    .filter((shift) => shift.date === today)
    .sort((a, b) => a.start.localeCompare(b.start));

  const openIncidents = state.incidents
    .filter((incident) => incident.status !== "Resolved")
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  const recentNotes = [...state.careNotes]
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, 5);

  return `
  <section class="view-head">
    <div>
      <h2>Dashboard</h2>
      <p class="muted">${esc(formatDate(today))} · Week of ${esc(formatDate(stats.weekStart))} – ${esc(formatDate(stats.weekEnd))}</p>
    </div>
    <div class="head-actions">
      <button type="button" class="btn" data-action="export-json">Export JSON</button>
      <button type="button" class="btn btn-primary" data-action="nav" data-view="roster">View roster</button>
    </div>
  </section>

  ${stats.conflictCount ? `<div class="alert alert-warn" role="alert">
      ⚠ ${stats.conflictCount} roster conflict${stats.conflictCount === 1 ? "" : "s"} detected
      (same staff member, overlapping shifts).
      <button type="button" class="btn btn-small" data-action="nav" data-view="roster">Review roster</button>
    </div>` : ""}

  <div class="stat-grid">
    ${statCard("Residents", stats.residentCount, "across 3 wings", "residents")}
    ${statCard("Staff on today", stats.staffOnToday, `of ${stats.staffCount} staff`, "roster")}
    ${statCard("Open incidents", stats.openIncidentCount, "need follow-up", "incidents")}
    ${statCard("Shifts this week", stats.shiftsThisWeek, `${stats.rosteredHoursThisWeek.toFixed(1)} rostered hours`, "roster")}
  </div>

  <div class="grid-2">
    <article class="card">
      <h3>On shift today</h3>
      ${todaysShifts.length ? `<ul class="plain-list">${todaysShifts.map((shift) => `
        <li><strong>${esc(shift.start)}–${esc(shift.end)}</strong>
          ${esc(staffById.get(shift.staffId)?.name ?? "Unknown staff")}
          <span class="muted">· ${esc(staffById.get(shift.staffId)?.role ?? "")} · ${esc(shift.wing)}</span></li>`).join("")}
      </ul>` : emptyState("No shifts rostered today", "Add shifts from the Roster tab.")}
    </article>

    <article class="card">
      <h3>Open incidents</h3>
      ${openIncidents.length ? `<ul class="plain-list">${openIncidents.map((incident) => `
        <li>${severityBadge(incident.severity)} ${statusBadge(incident.status)}
          <strong>${esc(incident.type)}</strong>
          <span class="muted">· ${esc(incident.residentId ? residentName(residentById.get(incident.residentId)) : "Facility")} · ${esc(formatDate(incident.date))}</span></li>`).join("")}
      </ul>` : emptyState("No open incidents", "Everything is resolved. Nice work.")}
    </article>

    <article class="card">
      <h3>Residents by care level</h3>
      ${barRows(stats.byCareLevel, stats.residentCount)}
      <h3 class="mt">Residents by wing</h3>
      ${barRows(stats.byWing, stats.residentCount)}
    </article>

    <article class="card">
      <h3>Latest care notes</h3>
      ${recentNotes.length ? `<ul class="plain-list">${recentNotes.map((note) => `
        <li><strong>${esc(residentName(residentById.get(note.residentId)))}</strong>
          <span class="muted">· ${esc(note.category)} · ${esc(note.author)}</span>
          <br><span>${esc(note.text)}</span></li>`).join("")}
      </ul>` : emptyState("No care notes yet", "Open a resident to add the first note.")}
      <p class="muted small">${stats.careNoteCount} care notes recorded in total.
      ${state.residents[0] ? `Highest care: ${careBadge("Complex")} residents need 2-person assist.` : ""}</p>
    </article>
  </div>`;
}
