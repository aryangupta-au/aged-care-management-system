/**
 * RosterBoard.ts — typed component mirroring js/views/roster.js:
 * a Monday–Sunday weekly board with overlapping shifts highlighted.
 */
import type { Shift, StaffMember } from "../types.js";
import { shiftsOverlap, timeToMinutes, weekDates } from "./Dashboard.js";
import { escapeHtml } from "./ResidentCard.js";

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

/** Ids of every shift that overlaps another shift for the same person. */
export function conflictingShiftIds(shifts: readonly Shift[]): Set<string> {
  const ids = new Set<string>();
  for (let i = 0; i < shifts.length; i += 1) {
    for (let j = i + 1; j < shifts.length; j += 1) {
      const a = shifts[i];
      const b = shifts[j];
      if (a && b && shiftsOverlap(a, b)) {
        ids.add(a.id);
        ids.add(b.id);
      }
    }
  }
  return ids;
}

/** Shifts bucketed by date, each day sorted by start time. */
export function groupShiftsByDate(
  shifts: readonly Shift[],
  dates: readonly string[],
): Record<string, Shift[]> {
  const grouped: Record<string, Shift[]> = Object.fromEntries(dates.map((date) => [date, []]));
  for (const shift of shifts) {
    grouped[shift.date]?.push(shift);
  }
  for (const dayShifts of Object.values(grouped)) {
    dayShifts.sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
  }
  return grouped;
}

function shiftChip(shift: Shift, staffById: ReadonlyMap<string, StaffMember>, conflict: boolean): string {
  const member = staffById.get(shift.staffId);
  const name = member?.name ?? "Unknown staff member";
  const role = member?.role ?? "";
  return `<li class="shift-chip${conflict ? " shift-conflict" : ""}" data-shift-id="${escapeHtml(shift.id)}">
    <strong>${escapeHtml(shift.start)}–${escapeHtml(shift.end)}</strong>
    <span>${escapeHtml(name)}</span>
    <span class="muted">${escapeHtml(role)} · ${escapeHtml(shift.wing)}</span>
    ${conflict ? `<span class="badge tone-high">Overlap</span>` : ""}
  </li>`;
}

/**
 * Render the weekly roster board for the week containing `anchorDate`
 * ("YYYY-MM-DD"). Conflicting shifts get the `shift-conflict` class.
 */
export function RosterBoard(
  shifts: readonly Shift[],
  staff: readonly StaffMember[],
  anchorDate: string,
): string {
  const dates = weekDates(anchorDate);
  const grouped = groupShiftsByDate(shifts, dates);
  const conflicts = conflictingShiftIds(shifts);
  const staffById = new Map<string, StaffMember>(staff.map((member) => [member.id, member]));

  const columns = dates
    .map((date, index) => {
      const dayShifts = grouped[date] ?? [];
      const items = dayShifts
        .map((shift) => shiftChip(shift, staffById, conflicts.has(shift.id)))
        .join("\n");
      return `<section class="roster-day" aria-label="${DAY_NAMES[index]} ${escapeHtml(date)}">
        <h3>${DAY_NAMES[index]} <span class="muted">${escapeHtml(date)}</span></h3>
        ${items ? `<ul class="shift-list">${items}</ul>` : `<p class="muted">No shifts</p>`}
      </section>`;
    })
    .join("\n");

  return `<div class="roster-board">${columns}</div>`;
}
