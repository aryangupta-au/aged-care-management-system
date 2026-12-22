/**
 * types.ts — shared domain types for the Aged Care Management System.
 *
 * These interfaces mirror the records used by the vanilla JavaScript app
 * (js/seed.js, js/store.js), the Node API (server/) and the PostgreSQL
 * schema (db/schema.sql), so one vocabulary is used across every layer.
 * Dates are ISO calendar dates ("2026-12-22") and times are 24-hour
 * "HH:MM" strings, matching the existing app and avoiding timezone bugs.
 */

export type Wing = "Wing A" | "Wing B" | "Wing C";

export type CareLevel = "Low" | "Medium" | "High" | "Complex";

export type StaffRole =
  | "Registered Nurse"
  | "Enrolled Nurse"
  | "Personal Care Worker"
  | "Lifestyle Assistant"
  | "Physiotherapist"
  | "Care Manager";

export type EmploymentType = "Full-time" | "Part-time" | "Casual";

export type Severity = "Low" | "Medium" | "High" | "Critical";

export type IncidentStatus = "Open" | "In Progress" | "Resolved";

export type NoteCategory =
  | "General"
  | "Mobility"
  | "Nutrition"
  | "Medication"
  | "Behaviour"
  | "Social / Lifestyle"
  | "Clinical";

/** A person living in the home. All demo records are fictional. */
export interface Resident {
  id: string;
  firstName: string;
  lastName: string;
  /** Date of birth, "YYYY-MM-DD". */
  dob: string;
  wing: Wing;
  room: string;
  careLevel: CareLevel;
  mobility: string;
  allergies: string;
  /** General practitioner, free text in the demo. */
  gp: string;
  /** "YYYY-MM-DD". */
  admissionDate: string;
  /** Care summary / preferences. */
  notes: string;
}

/** A staff member who can be rostered. */
export interface StaffMember {
  id: string;
  name: string;
  role: StaffRole;
  employmentType: EmploymentType;
  email: string;
  phone: string;
  qualifications: string;
}

/**
 * One rostered shift. Overnight shifts are not supported yet, so `end`
 * must be after `start` on the same `date` (enforced by validation in
 * the app, the API and a database CHECK constraint).
 */
export interface Shift {
  id: string;
  staffId: string;
  /** "YYYY-MM-DD". */
  date: string;
  /** "HH:MM", 24-hour. */
  start: string;
  /** "HH:MM", 24-hour, after `start`. */
  end: string;
  wing: Wing;
  notes: string;
}

/** A progress/care note recorded against one resident. */
export interface CareNote {
  id: string;
  residentId: string;
  author: string;
  category: NoteCategory;
  /** Local timestamp, "YYYY-MM-DDTHH:MM". */
  createdAt: string;
  text: string;
}

/**
 * An incident record. `residentId` is null for facility-wide incidents
 * (for example an equipment fault) and is unlinked, not deleted, when a
 * resident record is removed, so the audit history is kept.
 */
export interface Incident {
  id: string;
  residentId: string | null;
  /** "YYYY-MM-DD". */
  date: string;
  type: string;
  severity: Severity;
  status: IncidentStatus;
  reportedBy: string;
  description: string;
  actionTaken: string;
}

/** The whole application state, as held by js/store.js and the API. */
export interface AppState {
  version: number;
  seededAt: string;
  residents: Resident[];
  staff: StaffMember[];
  shifts: Shift[];
  careNotes: CareNote[];
  incidents: Incident[];
}

/** Headline numbers shown on the dashboard. */
export interface DashboardStats {
  residentCount: number;
  staffCount: number;
  staffOnToday: number;
  openIncidentCount: number;
  shiftsThisWeek: number;
  rosteredHoursThisWeek: number;
  careNoteCount: number;
  conflictCount: number;
  byCareLevel: Record<CareLevel, number>;
  byWing: Record<Wing, number>;
  openBySeverity: Record<Severity, number>;
  weekStart: string;
  weekEnd: string;
}

/** Payloads accepted by the API when creating records (server assigns id). */
export type NewResident = Omit<Resident, "id">;
export type NewStaffMember = Omit<StaffMember, "id">;
export type NewShift = Omit<Shift, "id">;
export type NewCareNote = Omit<CareNote, "id">;
export type NewIncident = Omit<Incident, "id">;

/** Standard JSON error envelope returned by the API. */
export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: string[];
  };
}

export const WINGS: readonly Wing[] = ["Wing A", "Wing B", "Wing C"];
export const CARE_LEVELS: readonly CareLevel[] = ["Low", "Medium", "High", "Complex"];
export const STAFF_ROLES: readonly StaffRole[] = [
  "Registered Nurse",
  "Enrolled Nurse",
  "Personal Care Worker",
  "Lifestyle Assistant",
  "Physiotherapist",
  "Care Manager",
];
export const SEVERITIES: readonly Severity[] = ["Low", "Medium", "High", "Critical"];
export const INCIDENT_STATUSES: readonly IncidentStatus[] = [
  "Open",
  "In Progress",
  "Resolved",
];
export const NOTE_CATEGORIES: readonly NoteCategory[] = [
  "General",
  "Mobility",
  "Nutrition",
  "Medication",
  "Behaviour",
  "Social / Lifestyle",
  "Clinical",
];
