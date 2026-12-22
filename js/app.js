/**
 * app.js — entry point: tiny hash router, event delegation, modals.
 *
 * Views are pure render functions (state + ui -> HTML string).
 * This module owns the single mutable `state`, persists every
 * change through store.js, and re-renders the active view.
 */
import {
  addDays, findShiftConflicts, todayOnly, validateIncident,
  validateResident, validateShift, validateStaff, escapeHtml as esc,
} from "./utils.js";
import {
  deleteResident, deleteStaff, exportJson, findById, loadState,
  removeById, resetToSeed, saveState, upsert,
} from "./store.js";
import { renderDashboard } from "./views/dashboard.js";
import { renderResidentDetail, renderResidents, residentForm } from "./views/residents.js";
import { renderStaff, staffForm } from "./views/staff.js";
import { renderRoster, shiftForm } from "./views/roster.js";
import { incidentForm, renderIncidents } from "./views/incidents.js";

let state = loadState();

const ui = {
  view: "dashboard",
  selectedResidentId: null,
  weekAnchor: todayOnly(),
  residentFilter: { search: "", wing: "All", careLevel: "All" },
  staffFilter: { search: "", role: "All" },
  incidentFilter: { status: "All", severity: "All" },
};

const appEl = document.querySelector("#app");
const toastEl = document.querySelector("#toast");
const modalEl = document.querySelector("#modal");
const modalTitleEl = document.querySelector("#modal-title");
const modalBodyEl = document.querySelector("#modal-body");

function persist() {
  if (!saveState(state)) toast("Could not save to localStorage — changes kept for this session only.");
}

function toast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  window.clearTimeout(toast.timer);
  toast.timer = window.setTimeout(() => toastEl.classList.remove("show"), 3200);
}

function navigate(view, residentId = null) {
  ui.view = view;
  ui.selectedResidentId = residentId;
  const hash = view === "resident-detail" ? `#residents/${residentId}` : `#${view}`;
  if (location.hash !== hash) history.replaceState(null, "", hash);
  render();
}

function render() {
  document.querySelectorAll("[data-nav]").forEach((link) => {
    const active = link.dataset.nav === ui.view ||
      (ui.view === "resident-detail" && link.dataset.nav === "residents");
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  const renderers = {
    dashboard: () => renderDashboard(state),
    residents: () => renderResidents(state, ui),
    "resident-detail": () => renderResidentDetail(state, ui.selectedResidentId),
    staff: () => renderStaff(state, ui),
    roster: () => renderRoster(state, ui),
    incidents: () => renderIncidents(state, ui),
  };
  appEl.innerHTML = (renderers[ui.view] ?? renderers.dashboard)();
  bindToolbar();
}

function openModal(title, html) {
  modalTitleEl.textContent = title;
  modalBodyEl.innerHTML = html;
  modalEl.hidden = false;
  modalBodyEl.querySelector("input, select, textarea")?.focus();
}

function closeModal() {
  modalEl.hidden = true;
  modalBodyEl.innerHTML = "";
}

function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function showErrors(errors) {
  toast(errors[0]);
  const box = document.createElement("div");
  box.className = "alert alert-error";
  box.setAttribute("role", "alert");
  box.innerHTML = errors.map((e) => `<div>${esc(e)}</div>`).join("");
  modalBodyEl.prepend(box);
}

/** Live overlap warning inside the shift form. */
function bindShiftConflictCheck(form) {
  const check = () => {
    const data = formData(form);
    const candidate = { ...data, id: form.dataset.id || undefined };
    const conflicts = findShiftConflicts(candidate, state.shifts, form.dataset.id || null);
    const box = form.querySelector("#shift-conflict");
    if (!box) return;
    if (conflicts.length) {
      const names = conflicts.map((c) => `${c.start}–${c.end} (${c.wing})`).join(", ");
      box.innerHTML = `<div class="alert alert-warn" role="alert">
        ⚠ Overlap warning: this staff member already has a shift then — ${esc(names)}.
        You can still save, but the roster will flag the conflict.</div>`;
    } else {
      box.innerHTML = "";
    }
  };
  form.addEventListener("input", check);
  form.addEventListener("change", check);
  check();
}

function bindToolbar() {
  const on = (selector, event, handler) => {
    const el = appEl.querySelector(selector);
    if (el) el.addEventListener(event, handler);
  };
  // Search inputs re-render the list but must keep focus + caret.
  const search = (selector, apply) => on(selector, "input", (e) => {
    apply(e.target.value);
    const { selectionStart } = e.target;
    render();
    const next = appEl.querySelector(selector);
    next?.focus();
    next?.setSelectionRange(selectionStart, selectionStart);
  });
  search("#resident-search", (v) => { ui.residentFilter.search = v; });
  on("#resident-wing", "change", (e) => { ui.residentFilter.wing = e.target.value; render(); });
  on("#resident-care", "change", (e) => { ui.residentFilter.careLevel = e.target.value; render(); });
  search("#staff-search", (v) => { ui.staffFilter.search = v; });
  on("#staff-role", "change", (e) => { ui.staffFilter.role = e.target.value; render(); });
  on("#incident-status", "change", (e) => { ui.incidentFilter.status = e.target.value; render(); });
  on("#incident-severity", "change", (e) => { ui.incidentFilter.severity = e.target.value; render(); });
}

function downloadJson() {
  const blob = new Blob([exportJson(state)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `aged-care-roster-export-${todayOnly()}.json`;
  link.click();
  URL.revokeObjectURL(url);
  toast("JSON export downloaded.");
}

const actions = {
  nav: (el) => navigate(el.dataset.view),
  "close-modal": () => closeModal(),
  "export-json": () => downloadJson(),
  "print-roster": () => window.print(),
  "week-prev": () => { ui.weekAnchor = addDays(ui.weekAnchor, -7); render(); },
  "week-next": () => { ui.weekAnchor = addDays(ui.weekAnchor, 7); render(); },
  "week-today": () => { ui.weekAnchor = todayOnly(); render(); },

  "add-resident": () => openModal("Add resident", residentForm()),
  "edit-resident": (el) => openModal("Edit resident", residentForm(findById(state, "residents", el.dataset.id) ?? {})),
  "view-resident": (el) => navigate("resident-detail", el.dataset.id),
  "delete-resident": (el) => {
    const resident = findById(state, "residents", el.dataset.id);
    if (resident && confirm(`Delete ${resident.firstName} ${resident.lastName} and their care notes?`)) {
      deleteResident(state, el.dataset.id);
      persist();
      toast("Resident deleted.");
      navigate("residents");
    }
  },
  "delete-note": (el) => {
    removeById(state, "careNotes", el.dataset.id);
    persist();
    toast("Care note deleted.");
    render();
  },

  "add-staff": () => openModal("Add staff member", staffForm()),
  "edit-staff": (el) => openModal("Edit staff member", staffForm(findById(state, "staff", el.dataset.id) ?? {})),
  "delete-staff": (el) => {
    const member = findById(state, "staff", el.dataset.id);
    if (member && confirm(`Delete ${member.name} and their rostered shifts?`)) {
      deleteStaff(state, el.dataset.id);
      persist();
      toast("Staff member deleted.");
      render();
    }
  },

  "add-shift": (el) => {
    if (!state.staff.length) return toast("Add a staff member first.");
    openModal("Add shift", shiftForm(state, { date: el.dataset.date ?? todayOnly() }));
    bindShiftConflictCheck(modalBodyEl.querySelector("#shift-form"));
  },
  "edit-shift": (el) => {
    openModal("Edit shift", shiftForm(state, findById(state, "shifts", el.dataset.id) ?? {}));
    bindShiftConflictCheck(modalBodyEl.querySelector("#shift-form"));
  },
  "delete-shift": (el) => {
    if (confirm("Delete this shift?")) {
      removeById(state, "shifts", el.dataset.id);
      persist();
      toast("Shift deleted.");
      render();
    }
  },

  "add-incident": () => openModal("Log incident", incidentForm(state)),
  "edit-incident": (el) => openModal("Edit incident", incidentForm(state, findById(state, "incidents", el.dataset.id) ?? {})),
  "delete-incident": (el) => {
    if (confirm("Delete this incident record?")) {
      removeById(state, "incidents", el.dataset.id);
      persist();
      toast("Incident deleted.");
      render();
    }
  },
  "resolve-incident": (el) => {
    upsert(state, "incidents", { id: el.dataset.id, status: "Resolved" });
    persist();
    toast("Incident marked resolved.");
    render();
  },
  "reopen-incident": (el) => {
    upsert(state, "incidents", { id: el.dataset.id, status: "Open" });
    persist();
    toast("Incident reopened.");
    render();
  },

  "reset-demo": () => {
    if (confirm("Replace all data with fresh fictional sample data? Your changes will be lost.")) {
      state = resetToSeed();
      ui.weekAnchor = todayOnly();
      toast("Sample data restored.");
      navigate("dashboard");
    }
  },
};

document.addEventListener("click", (event) => {
  const nav = event.target.closest("[data-nav]");
  if (nav) {
    event.preventDefault();
    navigate(nav.dataset.nav);
    return;
  }
  const el = event.target.closest("[data-action]");
  if (el && actions[el.dataset.action]) actions[el.dataset.action](el, event);
});

modalEl.addEventListener("click", (event) => {
  if (event.target === modalEl) closeModal();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !modalEl.hidden) closeModal();
});

document.addEventListener("submit", (event) => {
  const form = event.target;
  event.preventDefault();
  const data = formData(form);

  if (form.id === "resident-form") {
    const errors = validateResident(data);
    if (errors.length) return showErrors(errors);
    upsert(state, "residents", { ...data, id: form.dataset.id || undefined }, "res");
    persist(); closeModal(); toast("Resident saved."); render();
  } else if (form.id === "staff-form") {
    const errors = validateStaff(data);
    if (errors.length) return showErrors(errors);
    upsert(state, "staff", { ...data, id: form.dataset.id || undefined }, "staff");
    persist(); closeModal(); toast("Staff member saved."); render();
  } else if (form.id === "shift-form") {
    const errors = validateShift(data);
    if (errors.length) return showErrors(errors);
    const conflicts = findShiftConflicts(data, state.shifts, form.dataset.id || null);
    upsert(state, "shifts", { ...data, id: form.dataset.id || undefined }, "shift");
    persist(); closeModal();
    toast(conflicts.length ? "Shift saved — note the overlap conflict on the roster." : "Shift saved.");
    ui.weekAnchor = data.date;
    navigate("roster");
  } else if (form.id === "incident-form") {
    const errors = validateIncident(data);
    if (errors.length) return showErrors(errors);
    upsert(state, "incidents", { ...data, residentId: data.residentId || null, id: form.dataset.id || undefined }, "inc");
    persist(); closeModal(); toast("Incident saved."); render();
  } else if (form.id === "note-form") {
    if (!data.author?.trim() || !data.text?.trim()) return toast("Author and note text are required.");
    upsert(state, "careNotes", {
      residentId: form.dataset.residentId,
      author: data.author.trim(),
      category: data.category,
      text: data.text.trim(),
      createdAt: new Date().toISOString().slice(0, 16),
    }, "note");
    persist(); toast("Care note added."); render();
  }
});

function routeFromHash() {
  const hash = location.hash.replace(/^#/, "");
  const [view, param] = hash.split("/");
  if (view === "residents" && param) {
    ui.view = "resident-detail";
    ui.selectedResidentId = param;
  } else if (["dashboard", "residents", "staff", "roster", "incidents"].includes(view)) {
    ui.view = view;
  }
  render();
}

window.addEventListener("hashchange", routeFromHash);
routeFromHash();
