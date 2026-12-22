/** Shared rendering helpers for views. All user data is escaped. */
import { escapeHtml, initials } from "../utils.js";

export const esc = escapeHtml;

export function badge(text, tone = "") {
  return `<span class="badge ${tone}">${esc(text)}</span>`;
}

export function careBadge(level) {
  const tone = { Low: "tone-green", Medium: "tone-blue", High: "tone-amber", Complex: "tone-red" }[level] ?? "";
  return badge(`${level} care`, tone);
}

export function severityBadge(severity) {
  const tone = { Low: "tone-green", Medium: "tone-amber", High: "tone-orange", Critical: "tone-red" }[severity] ?? "";
  return badge(severity, tone);
}

export function statusBadge(status) {
  const tone = { Open: "tone-red", "In Progress": "tone-amber", Resolved: "tone-green" }[status] ?? "";
  return badge(status, tone);
}

export function avatar(name) {
  return `<span class="avatar" aria-hidden="true">${esc(initials(name))}</span>`;
}

export function emptyState(title, hint) {
  return `<div class="empty"><p class="empty-title">${esc(title)}</p><p>${esc(hint)}</p></div>`;
}

export function options(values, selected, includeAll = false) {
  const all = includeAll ? ["All", ...values] : values;
  return all
    .map(
      (value) =>
        `<option value="${esc(value)}"${value === selected ? " selected" : ""}>${esc(value)}</option>`,
    )
    .join("");
}

export function field(label, control, hint = "") {
  return `<label class="field"><span>${esc(label)}</span>${control}${
    hint ? `<small>${esc(hint)}</small>` : ""
  }</label>`;
}
