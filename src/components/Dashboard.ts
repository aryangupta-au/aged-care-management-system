/**
 * Dashboard.ts — typed component mirroring js/views/dashboard.js.
 * Pure functions only: compute the headline stats, then render them.
 */
import type {
  AppState,
  CareLevel,
  DashboardStats,
  Incident,
  Severity,
  Shift,
  StaffMember,
  Wing,
} from "../types.js";
import { CARE_LEVELS, SEVERITIES, WINGS } from "../types.js";
import { escapeHtml } from "./ResidentCard.js";

/** "07:30" -> 450. Returns NaN for malformed input. */
export function timeToMinutes(time: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) return NaN;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return NaN;
  return hours * 60 + minutes;
}

/**
 * Do two shifts for the same staff member overlap? Back-to-back shifts
 * (one ends exactly when the next starts) do NOT count — that is a
 * normal handover. Same rule as js/utils.js and the API.
 */
export function shiftsOverlap(a: Shift, b: Shift): boolean {
  if (a.staffId !== b.staffId || a.date !== b.date) return false;
  const aStart = timeToMinutes(a.start);
  const aEnd = timeToMinutes(a.end);
  const bStart = timeToMinutes(b.start);
  const bEnd = timeToMinutes(b.end);
  if ([aStart, aEnd, bStart, bEnd].some(Number.isNaN)) return false;
  return aStart < bEnd && bStart < aEnd;
}

export function shiftDurationHours(shift: Shift): number {
  const start = timeToMinutes(shift.start);
  const end = timeToMinutes(shift.end);
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 0;
  return (end - start) / 60;
}

function parseDateOnly(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

function toDateOnly(date: Date): string {
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Seven date strings, Monday..Sunday, for the week of `dateStr`. */
export function weekDates(dateStr: string): string[] {
  const monday = parseDateOnly(dateStr);
  const day = monday.getDay(); // 0 Sun … 6 Sat
  monday.setDate(monday.getDate() + (day === 0 ? -6 : 1 - day));
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    return toDateOnly(date);
  });
}

function countBy<T extends string>(keys: readonly T[], values: readonly T[]): Record<T, number> {
  const counts = Object.fromEntries(keys.map((key) => [key, 0])) as Record<T, number>;
  for (const value of values) {
    if (value in counts) counts[value] += 1;
  }
  return counts;
}

/** Headline numbers for the dashboard. `todayStr` is injected for tests. */
export function computeStats(state: AppState, todayStr: string): DashboardStats {
  const week = weekDates(todayStr);
  const weekSet = new Set(week);
  const shiftsThisWeek = state.shifts.filter((shift) => weekSet.has(shift.date));
  const staffOnToday = new Set(
    state.shifts.filter((shift) => shift.date === todayStr).map((shift) => shift.staffId),
  );
  const openIncidents = state.incidents.filter((incident) => incident.status !== "Resolved");

  let conflictCount = 0;
  for (let i = 0; i < state.shifts.length; i += 1) {
    for (let j = i + 1; j < state.shifts.length; j += 1) {
      const a = state.shifts[i];
      const b = state.shifts[j];
      if (a && b && shiftsOverlap(a, b)) conflictCount += 1;
    }
  }

  return {
    residentCount: state.residents.length,
    staffCount: state.staff.length,
    staffOnToday: staffOnToday.size,
    openIncidentCount: openIncidents.length,
    shiftsThisWeek: shiftsThisWeek.length,
    rosteredHoursThisWeek: shiftsThisWeek.reduce(
      (total, shift) => total + shiftDurationHours(shift),
      0,
    ),
    careNoteCount: state.careNotes.length,
    conflictCount,
    byCareLevel: countBy<CareLevel>(
      CARE_LEVELS,
      state.residents.map((r) => r.careLevel),
    ),
    byWing: countBy<Wing>(
      WINGS,
      state.residents.map((r) => r.wing),
    ),
    openBySeverity: countBy<Severity>(
      SEVERITIES,
      openIncidents.map((incident: Incident) => incident.severity),
    ),
    weekStart: week[0] ?? todayStr,
    weekEnd: week[6] ?? todayStr,
  };
}

function statCard(label: string, value: string | number, hint: string): string {
  return `<article class="card stat-card">
    <p class="stat-value">${escapeHtml(value)}</p>
    <h3>${escapeHtml(label)}</h3>
    <p class="muted">${escapeHtml(hint)}</p>
  </article>`;
}

/** Render the dashboard stat cards and the conflict banner, if any. */
export function Dashboard(state: AppState, todayStr: string): string {
  const stats = computeStats(state, todayStr);
  const staffById = new Map<string, StaffMember>(state.staff.map((m) => [m.id, m]));
  const onToday = state.shifts
    .filter((shift) => shift.date === todayStr)
    .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start))
    .map((shift) => {
      const member = staffById.get(shift.staffId);
      const label = member ? `${member.name} (${member.role})` : "Unknown staff member";
      return `<li>${escapeHtml(shift.start)}–${escapeHtml(shift.end)} · ${escapeHtml(label)} · ${escapeHtml(shift.wing)}</li>`;
    })
    .join("\n");
  const conflictBanner =
    stats.conflictCount > 0
      ? `<p class="banner banner-warning" role="alert">${stats.conflictCount} roster conflict${
          stats.conflictCount === 1 ? "" : "s"
        } need attention.</p>`
      : "";

  return `
    <section class="dashboard">
      ${conflictBanner}
      <div class="stat-grid">
        ${statCard("Residents", stats.residentCount, "Across all wings")}
        ${statCard("Staff on today", stats.staffOnToday, `Of ${stats.staffCount} staff`)}
        ${statCard("Open incidents", stats.openIncidentCount, "Needing follow-up")}
        ${statCard("Shifts this week", stats.shiftsThisWeek, `${stats.rosteredHoursThisWeek} rostered hours`)}
      </div>
      <article class="card">
        <h3>On shift today</h3>
        ${onToday ? `<ul>${onToday}</ul>` : `<p class="muted">No shifts rostered today.</p>`}
      </article>
    </section>`;
}
