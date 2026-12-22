/**
 * ResidentCard.ts — typed component mirroring the resident cards rendered
 * by js/views/residents.js. Like the JavaScript views it is a pure
 * function: data in, escaped HTML string out, no DOM access.
 */
import type { CareLevel, Resident } from "../types.js";

/** Escape a value for safe interpolation into HTML. */
export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** "Margaret Ellis" -> "ME". */
export function initials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}

const CARE_TONES: Record<CareLevel, string> = {
  Low: "tone-low",
  Medium: "tone-medium",
  High: "tone-high",
  Complex: "tone-complex",
};

export function careBadge(level: CareLevel): string {
  return `<span class="badge ${CARE_TONES[level]}">${escapeHtml(level)} care</span>`;
}

export interface ResidentCardOptions {
  /** Open incidents for this resident, shown as a warning chip when > 0. */
  openIncidents?: number;
  /** Age in whole years, when the caller has computed it. */
  age?: number | null;
}

/** Render one resident as a summary card. */
export function ResidentCard(resident: Resident, options: ResidentCardOptions = {}): string {
  const name = `${resident.firstName} ${resident.lastName}`.trim();
  const age = options.age == null ? "" : ` · ${options.age} yrs`;
  const incidentChip =
    options.openIncidents && options.openIncidents > 0
      ? `<span class="badge tone-high">${options.openIncidents} open incident${
          options.openIncidents === 1 ? "" : "s"
        }</span>`
      : "";
  return `
    <article class="card resident-card" data-resident-id="${escapeHtml(resident.id)}">
      <header>
        <span class="avatar" aria-hidden="true">${escapeHtml(initials(name))}</span>
        <div>
          <h3>${escapeHtml(name)}</h3>
          <p class="muted">${escapeHtml(resident.wing)} · Room ${escapeHtml(resident.room)}${age}</p>
        </div>
      </header>
      <p>${careBadge(resident.careLevel)} ${incidentChip}</p>
      <p class="muted">${escapeHtml(resident.mobility)}</p>
    </article>`;
}

/** Render a list of residents, or an empty state when there are none. */
export function ResidentList(
  residents: readonly Resident[],
  openIncidentsByResident: ReadonlyMap<string, number> = new Map(),
): string {
  if (residents.length === 0) {
    return `<div class="empty-state"><h3>No residents match</h3>
      <p>Try a different search or filter.</p></div>`;
  }
  return residents
    .map((resident) =>
      ResidentCard(resident, { openIncidents: openIncidentsByResident.get(resident.id) ?? 0 }),
    )
    .join("\n");
}
