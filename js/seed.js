/**
 * seed.js — fictional sample/demo data.
 *
 * All people, rooms and events below are invented for demonstration.
 * Dates are generated relative to "today" so the dashboard, weekly
 * roster and open-incident counts always have something sensible to
 * show, whenever the demo is opened.
 */
import { addDays, startOfWeek } from "./utils.js";

export function buildSeed(todayStr) {
  const monday = startOfWeek(todayStr);

  const residents = [
    { id: "res-01", firstName: "Margaret", lastName: "Ellis", dob: "1938-04-12", wing: "Wing A", room: "A-04", careLevel: "High", mobility: "Wheelchair, 1-person assist", allergies: "Penicillin", gp: "Dr Sample (demo)", admissionDate: "2023-08-14", notes: "Prefers tea without sugar. Family visits Sundays." },
    { id: "res-02", firstName: "Arthur", lastName: "Nguyen", dob: "1941-11-03", wing: "Wing A", room: "A-07", careLevel: "Medium", mobility: "Walking frame", allergies: "None recorded", gp: "Dr Sample (demo)", admissionDate: "2024-02-01", notes: "Enjoys gardening group and morning walks." },
    { id: "res-03", firstName: "Rosa", lastName: "Deluca", dob: "1935-07-25", wing: "Wing B", room: "B-02", careLevel: "Complex", mobility: "Hoist transfer, 2-person assist", allergies: "Latex", gp: "Dr Sample (demo)", admissionDate: "2022-05-19", notes: "Italian-speaking; daughter is primary contact (demo)." },
    { id: "res-04", firstName: "Henry", lastName: "Okafor", dob: "1944-01-30", wing: "Wing B", room: "B-09", careLevel: "Low", mobility: "Independent", allergies: "None recorded", gp: "Dr Sample (demo)", admissionDate: "2025-01-10", notes: "Runs the residents' chess club." },
    { id: "res-05", firstName: "Elsie", lastName: "Thompson", dob: "1939-09-08", wing: "Wing B", room: "B-11", careLevel: "High", mobility: "Wheelchair, supervised transfers", allergies: "Sulfonamides", gp: "Dr Sample (demo)", admissionDate: "2023-11-27", notes: "Hearing aids — check batteries weekly." },
    { id: "res-06", firstName: "Viktor", lastName: "Petrov", dob: "1942-06-16", wing: "Wing C", room: "C-03", careLevel: "Medium", mobility: "Walking stick", allergies: "None recorded", gp: "Dr Sample (demo)", admissionDate: "2024-06-22", notes: "Former engineer; likes the workshop program." },
    { id: "res-07", firstName: "Grace", lastName: "Murphy", dob: "1937-03-19", wing: "Wing C", room: "C-06", careLevel: "Complex", mobility: "Bed/chair, 2-person assist", allergies: "Morphine (sensitivity)", gp: "Dr Sample (demo)", admissionDate: "2021-10-05", notes: "Palliative approach; comfort-focused care plan (demo)." },
    { id: "res-08", firstName: "Samuel", lastName: "Kim", dob: "1946-12-01", wing: "Wing A", room: "A-12", careLevel: "Low", mobility: "Independent", allergies: "Peanuts", gp: "Dr Sample (demo)", admissionDate: "2025-04-15", notes: "New to the home; settling in well (demo)." },
    { id: "res-09", firstName: "Ada", lastName: "Williams", dob: "1940-05-27", wing: "Wing C", room: "C-10", careLevel: "Medium", mobility: "Walking frame", allergies: "None recorded", gp: "Dr Sample (demo)", admissionDate: "2024-09-30", notes: "Keen painter; art group on Thursdays." },
    { id: "res-10", firstName: "George", lastName: "Haddad", dob: "1936-10-14", wing: "Wing A", room: "A-15", careLevel: "High", mobility: "Wheelchair, 1-person assist", allergies: "None recorded", gp: "Dr Sample (demo)", admissionDate: "2023-03-08", notes: "Diabetic diet; monitor at mealtimes (demo)." },
  ];

  const staff = [
    { id: "staff-01", name: "Priya Sharma (demo)", role: "Registered Nurse", employmentType: "Full-time", email: "priya.demo@example.invalid", phone: "0400 000 001", qualifications: "BN, AHPRA (demo record)" },
    { id: "staff-02", name: "Jack Miller (demo)", role: "Enrolled Nurse", employmentType: "Part-time", email: "jack.demo@example.invalid", phone: "0400 000 002", qualifications: "Diploma of Nursing (demo record)" },
    { id: "staff-03", name: "Aisha Khan (demo)", role: "Personal Care Worker", employmentType: "Full-time", email: "aisha.demo@example.invalid", phone: "0400 000 003", qualifications: "Cert III Individual Support (demo record)" },
    { id: "staff-04", name: "Tom Becker (demo)", role: "Personal Care Worker", employmentType: "Casual", email: "tom.demo@example.invalid", phone: "0400 000 004", qualifications: "Cert III Individual Support (demo record)" },
    { id: "staff-05", name: "Lena Rossi (demo)", role: "Lifestyle Assistant", employmentType: "Part-time", email: "lena.demo@example.invalid", phone: "0400 000 005", qualifications: "Cert IV Leisure & Health (demo record)" },
    { id: "staff-06", name: "David Chen (demo)", role: "Physiotherapist", employmentType: "Part-time", email: "david.demo@example.invalid", phone: "0400 000 006", qualifications: "BPhysio (demo record)" },
    { id: "staff-07", name: "Sarah O'Brien (demo)", role: "Care Manager", employmentType: "Full-time", email: "sarah.demo@example.invalid", phone: "0400 000 007", qualifications: "BN, Grad Cert Aged Care (demo record)" },
    { id: "staff-08", name: "Mia Thompson (demo)", role: "Personal Care Worker", employmentType: "Full-time", email: "mia.demo@example.invalid", phone: "0400 000 008", qualifications: "Cert III Individual Support (demo record)" },
  ];

  // A realistic week: early / late shifts across wings, Mon–Sun.
  const shiftPlan = [
    // [dayOffsetFromMonday, staffId, start, end, wing]
    [0, "staff-01", "07:00", "15:30", "Wing A"], [0, "staff-03", "07:00", "15:00", "Wing A"],
    [0, "staff-08", "07:00", "15:00", "Wing B"], [0, "staff-02", "14:30", "22:30", "Wing B"],
    [0, "staff-05", "09:00", "16:00", "Wing C"],
    [1, "staff-01", "07:00", "15:30", "Wing B"], [1, "staff-04", "07:00", "15:00", "Wing C"],
    [1, "staff-03", "14:30", "22:30", "Wing A"], [1, "staff-06", "09:00", "13:00", "Wing A"],
    [2, "staff-02", "07:00", "15:30", "Wing A"], [2, "staff-08", "07:00", "15:00", "Wing C"],
    [2, "staff-05", "09:00", "16:00", "Wing B"], [2, "staff-04", "14:30", "22:30", "Wing B"],
    [3, "staff-01", "07:00", "15:30", "Wing C"], [3, "staff-03", "07:00", "15:00", "Wing B"],
    [3, "staff-07", "08:30", "17:00", "Wing A"], [3, "staff-02", "14:30", "22:30", "Wing A"],
    [4, "staff-01", "07:00", "15:30", "Wing A"], [4, "staff-08", "07:00", "15:00", "Wing A"],
    [4, "staff-06", "09:00", "13:00", "Wing B"], [4, "staff-05", "09:00", "16:00", "Wing C"],
    [4, "staff-03", "14:30", "22:30", "Wing C"],
    [5, "staff-02", "07:00", "15:30", "Wing B"], [5, "staff-04", "07:00", "15:00", "Wing A"],
    [5, "staff-08", "14:30", "22:30", "Wing B"],
    [6, "staff-01", "07:00", "15:30", "Wing B"], [6, "staff-03", "07:00", "15:00", "Wing C"],
    [6, "staff-04", "14:30", "22:30", "Wing A"],
  ];
  const shifts = shiftPlan.map(([offset, staffId, start, end, wing], index) => ({
    id: `shift-${String(index + 1).padStart(2, "0")}`,
    staffId,
    date: addDays(monday, offset),
    start,
    end,
    wing,
    notes: "",
  }));

  // Guarantee at least two people are on today, whatever weekday it is:
  // if today's seeded shifts are thin, the plan above already covers
  // every day of the week, so no extra work is needed.

  const careNotes = [
    { id: "note-01", residentId: "res-01", author: "Priya Sharma (demo)", category: "Mobility", createdAt: `${addDays(todayStr, -1)}T10:15`, text: "Transferred with 1-person assist, no issues. Wheelchair brakes checked (demo note)." },
    { id: "note-02", residentId: "res-01", author: "Lena Rossi (demo)", category: "Social / Lifestyle", createdAt: `${addDays(todayStr, -2)}T14:00`, text: "Joined music group, sang along, mood bright (demo note)." },
    { id: "note-03", residentId: "res-03", author: "Aisha Khan (demo)", category: "Nutrition", createdAt: `${addDays(todayStr, -1)}T12:30`, text: "Ate ~75% of lunch, fluids encouraged (demo note)." },
    { id: "note-04", residentId: "res-04", author: "Lena Rossi (demo)", category: "Social / Lifestyle", createdAt: `${todayStr}T09:20`, text: "Hosted chess club, six residents attended (demo note)." },
    { id: "note-05", residentId: "res-07", author: "Priya Sharma (demo)", category: "Clinical", createdAt: `${todayStr}T08:05`, text: "Comfort round completed, repositioned, family updated by phone (demo note)." },
    { id: "note-06", residentId: "res-10", author: "Jack Miller (demo)", category: "Medication", createdAt: `${addDays(todayStr, -3)}T08:40`, text: "Morning medications administered as charted (demo note)." },
    { id: "note-07", residentId: "res-02", author: "David Chen (demo)", category: "Mobility", createdAt: `${addDays(todayStr, -4)}T11:00`, text: "Walked 120m with frame, steady gait, no rests needed (demo note)." },
  ];

  const incidents = [
    { id: "inc-01", residentId: "res-05", date: addDays(todayStr, -2), type: "Fall — no injury", severity: "Medium", status: "Open", reportedBy: "Mia Thompson (demo)", description: "Slipped from chair to floor in lounge; no injury observed, neuro obs commenced per protocol (demo incident).", actionTaken: "GP notified, family informed, falls review booked (demo)." },
    { id: "inc-02", residentId: "res-03", date: addDays(todayStr, -5), type: "Skin tear", severity: "Low", status: "In Progress", reportedBy: "Aisha Khan (demo)", description: "Small skin tear on forearm during transfer (demo incident).", actionTaken: "Dressed, wound chart started, manual-handling reminder at handover (demo)." },
    { id: "inc-03", residentId: null, date: addDays(todayStr, -9), type: "Equipment fault", severity: "High", status: "Resolved", reportedBy: "Sarah O'Brien (demo)", description: "Hoist battery failing to hold charge (demo incident).", actionTaken: "Removed from service, replacement battery fitted and tested (demo)." },
    { id: "inc-04", residentId: "res-08", date: addDays(todayStr, -1), type: "Near miss — allergy", severity: "High", status: "Open", reportedBy: "Jack Miller (demo)", description: "Peanut-containing snack offered in error; intercepted before eating (demo incident).", actionTaken: "Kitchen alerted, allergy signage rechecked (demo)." },
  ];

  return {
    version: 1,
    seededAt: todayStr,
    residents,
    staff,
    shifts,
    careNotes,
    incidents,
  };
}
