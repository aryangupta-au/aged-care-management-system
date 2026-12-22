-- =====================================================================
-- Aged Care Management System — FICTIONAL sample data
-- =====================================================================
-- Every person, room and event below is invented for demonstration and
-- labelled "(demo)" where a name appears, matching js/seed.js. Dates
-- are relative to CURRENT_DATE so the roster always covers this week.
-- Safe to re-run: ON CONFLICT DO NOTHING.
-- No users are seeded — there is deliberately no default login.
-- =====================================================================

BEGIN;

INSERT INTO staff (id, name, role, employment_type, email, phone, qualifications) VALUES
    ('staff-01', 'Priya Sharma (demo)',  'Registered Nurse',     'Full-time', 'priya.demo@example.invalid', '0400 000 001', 'BN, AHPRA (demo record)'),
    ('staff-02', 'Jack Miller (demo)',   'Enrolled Nurse',       'Part-time', 'jack.demo@example.invalid',  '0400 000 002', 'Diploma of Nursing (demo record)'),
    ('staff-03', 'Aisha Khan (demo)',    'Personal Care Worker', 'Full-time', 'aisha.demo@example.invalid', '0400 000 003', 'Cert III Individual Support (demo record)'),
    ('staff-04', 'Tom Becker (demo)',    'Personal Care Worker', 'Casual',    'tom.demo@example.invalid',   '0400 000 004', 'Cert III Individual Support (demo record)'),
    ('staff-05', 'Lena Rossi (demo)',    'Lifestyle Assistant',  'Part-time', 'lena.demo@example.invalid',  '0400 000 005', 'Cert IV Leisure & Health (demo record)'),
    ('staff-06', 'David Chen (demo)',    'Physiotherapist',      'Part-time', 'david.demo@example.invalid', '0400 000 006', 'BPhysio (demo record)'),
    ('staff-07', 'Sarah O''Brien (demo)','Care Manager',         'Full-time', 'sarah.demo@example.invalid', '0400 000 007', 'BN, Grad Cert Aged Care (demo record)'),
    ('staff-08', 'Mia Thompson (demo)',  'Personal Care Worker', 'Full-time', 'mia.demo@example.invalid',   '0400 000 008', 'Cert III Individual Support (demo record)')
ON CONFLICT (id) DO NOTHING;

INSERT INTO residents (id, first_name, last_name, dob, wing, room, care_level,
                       mobility, allergies, gp, admission_date, notes) VALUES
    ('res-01', 'Margaret', 'Ellis',    '1938-04-12', 'Wing A', 'A-04', 'High',    'Wheelchair, 1-person assist',    'Penicillin',            'Dr Sample (demo)', '2023-08-14', 'Prefers tea without sugar. Family visits Sundays. (demo)'),
    ('res-02', 'Arthur',   'Nguyen',   '1941-11-03', 'Wing A', 'A-07', 'Medium',  'Walking frame',                  'None recorded',         'Dr Sample (demo)', '2024-02-01', 'Enjoys gardening group and morning walks. (demo)'),
    ('res-03', 'Rosa',     'Deluca',   '1935-07-25', 'Wing B', 'B-02', 'Complex', 'Hoist transfer, 2-person assist','Latex',                 'Dr Sample (demo)', '2022-05-19', 'Italian-speaking; daughter is primary contact (demo).'),
    ('res-04', 'Henry',    'Okafor',   '1944-01-30', 'Wing B', 'B-09', 'Low',     'Independent',                    'None recorded',         'Dr Sample (demo)', '2025-01-10', 'Runs the residents'' chess club. (demo)'),
    ('res-05', 'Elsie',    'Thompson', '1939-09-08', 'Wing B', 'B-11', 'High',    'Wheelchair, supervised transfers','Sulfonamides',         'Dr Sample (demo)', '2023-11-27', 'Hearing aids — check batteries weekly. (demo)'),
    ('res-06', 'Viktor',   'Petrov',   '1942-06-16', 'Wing C', 'C-03', 'Medium',  'Walking stick',                  'None recorded',         'Dr Sample (demo)', '2024-06-22', 'Former engineer; likes the workshop program. (demo)'),
    ('res-07', 'Grace',    'Murphy',   '1937-03-19', 'Wing C', 'C-06', 'Complex', 'Bed/chair, 2-person assist',     'Morphine (sensitivity)','Dr Sample (demo)', '2021-10-05', 'Comfort-focused care plan (demo).'),
    ('res-08', 'Samuel',   'Kim',      '1946-12-01', 'Wing A', 'A-12', 'Low',     'Independent',                    'Peanuts',               'Dr Sample (demo)', '2025-04-15', 'New to the home; settling in well (demo).'),
    ('res-09', 'Ada',      'Williams', '1940-05-27', 'Wing C', 'C-10', 'Medium',  'Walking frame',                  'None recorded',         'Dr Sample (demo)', '2024-09-30', 'Keen painter; art group on Thursdays. (demo)'),
    ('res-10', 'George',   'Haddad',   '1936-10-14', 'Wing A', 'A-15', 'High',    'Wheelchair, 1-person assist',    'None recorded',         'Dr Sample (demo)', '2023-03-08', 'Diabetic diet; monitor at mealtimes (demo).')
ON CONFLICT (id) DO NOTHING;

-- One week of shifts, Monday of the current week + offset (demo roster,
-- no overlaps). date_trunc('week', ...) returns Monday in PostgreSQL.
INSERT INTO shifts (id, staff_id, shift_date, start_time, end_time, wing) VALUES
    ('shift-01', 'staff-01', date_trunc('week', CURRENT_DATE)::date + 0, '07:00', '15:30', 'Wing A'),
    ('shift-02', 'staff-03', date_trunc('week', CURRENT_DATE)::date + 0, '07:00', '15:00', 'Wing A'),
    ('shift-03', 'staff-08', date_trunc('week', CURRENT_DATE)::date + 0, '07:00', '15:00', 'Wing B'),
    ('shift-04', 'staff-02', date_trunc('week', CURRENT_DATE)::date + 0, '14:30', '22:30', 'Wing B'),
    ('shift-05', 'staff-05', date_trunc('week', CURRENT_DATE)::date + 0, '09:00', '16:00', 'Wing C'),
    ('shift-06', 'staff-01', date_trunc('week', CURRENT_DATE)::date + 1, '07:00', '15:30', 'Wing B'),
    ('shift-07', 'staff-04', date_trunc('week', CURRENT_DATE)::date + 1, '07:00', '15:00', 'Wing C'),
    ('shift-08', 'staff-03', date_trunc('week', CURRENT_DATE)::date + 1, '14:30', '22:30', 'Wing A'),
    ('shift-09', 'staff-06', date_trunc('week', CURRENT_DATE)::date + 1, '09:00', '13:00', 'Wing A'),
    ('shift-10', 'staff-02', date_trunc('week', CURRENT_DATE)::date + 2, '07:00', '15:30', 'Wing A'),
    ('shift-11', 'staff-08', date_trunc('week', CURRENT_DATE)::date + 2, '07:00', '15:00', 'Wing C'),
    ('shift-12', 'staff-05', date_trunc('week', CURRENT_DATE)::date + 2, '09:00', '16:00', 'Wing B'),
    ('shift-13', 'staff-04', date_trunc('week', CURRENT_DATE)::date + 2, '14:30', '22:30', 'Wing B'),
    ('shift-14', 'staff-01', date_trunc('week', CURRENT_DATE)::date + 3, '07:00', '15:30', 'Wing C'),
    ('shift-15', 'staff-03', date_trunc('week', CURRENT_DATE)::date + 3, '07:00', '15:00', 'Wing B'),
    ('shift-16', 'staff-07', date_trunc('week', CURRENT_DATE)::date + 3, '08:30', '17:00', 'Wing A'),
    ('shift-17', 'staff-02', date_trunc('week', CURRENT_DATE)::date + 3, '14:30', '22:30', 'Wing A'),
    ('shift-18', 'staff-01', date_trunc('week', CURRENT_DATE)::date + 4, '07:00', '15:30', 'Wing A'),
    ('shift-19', 'staff-08', date_trunc('week', CURRENT_DATE)::date + 4, '07:00', '15:00', 'Wing A'),
    ('shift-20', 'staff-06', date_trunc('week', CURRENT_DATE)::date + 4, '09:00', '13:00', 'Wing B'),
    ('shift-21', 'staff-05', date_trunc('week', CURRENT_DATE)::date + 4, '09:00', '16:00', 'Wing C'),
    ('shift-22', 'staff-03', date_trunc('week', CURRENT_DATE)::date + 4, '14:30', '22:30', 'Wing C'),
    ('shift-23', 'staff-02', date_trunc('week', CURRENT_DATE)::date + 5, '07:00', '15:30', 'Wing B'),
    ('shift-24', 'staff-04', date_trunc('week', CURRENT_DATE)::date + 5, '07:00', '15:00', 'Wing A'),
    ('shift-25', 'staff-08', date_trunc('week', CURRENT_DATE)::date + 5, '14:30', '22:30', 'Wing B'),
    ('shift-26', 'staff-01', date_trunc('week', CURRENT_DATE)::date + 6, '07:00', '15:30', 'Wing B'),
    ('shift-27', 'staff-03', date_trunc('week', CURRENT_DATE)::date + 6, '07:00', '15:00', 'Wing C'),
    ('shift-28', 'staff-04', date_trunc('week', CURRENT_DATE)::date + 6, '14:30', '22:30', 'Wing A')
ON CONFLICT (id) DO NOTHING;

INSERT INTO care_notes (id, resident_id, author, category, note_text, created_at) VALUES
    ('note-01', 'res-01', 'Priya Sharma (demo)', 'Mobility',           'Transferred with 1-person assist, no issues. Wheelchair brakes checked (demo note).', now() - interval '1 day'),
    ('note-02', 'res-01', 'Lena Rossi (demo)',   'Social / Lifestyle', 'Joined music group, sang along, mood bright (demo note).',                            now() - interval '2 days'),
    ('note-03', 'res-03', 'Aisha Khan (demo)',   'Nutrition',          'Ate about 75% of lunch, fluids encouraged (demo note).',                              now() - interval '1 day'),
    ('note-04', 'res-04', 'Lena Rossi (demo)',   'Social / Lifestyle', 'Hosted chess club, six residents attended (demo note).',                              now() - interval '3 hours'),
    ('note-05', 'res-07', 'Priya Sharma (demo)', 'Clinical',           'Comfort round completed, repositioned, family updated by phone (demo note).',         now() - interval '4 hours'),
    ('note-06', 'res-10', 'Jack Miller (demo)',  'Medication',         'Morning medications administered as charted (demo note).',                            now() - interval '3 days'),
    ('note-07', 'res-02', 'David Chen (demo)',   'Mobility',           'Walked 120m with frame, steady gait, no rests needed (demo note).',                   now() - interval '4 days')
ON CONFLICT (id) DO NOTHING;

INSERT INTO incidents (id, resident_id, incident_date, type, severity, status,
                       reported_by, description, action_taken) VALUES
    ('inc-01', 'res-05', CURRENT_DATE - 2, 'Fall — no injury',     'Medium', 'Open',        'Mia Thompson (demo)',   'Slipped from chair to floor in lounge; no injury observed (demo incident).',       'GP notified, family informed, falls review booked (demo).'),
    ('inc-02', 'res-03', CURRENT_DATE - 5, 'Skin tear',            'Low',    'In Progress', 'Aisha Khan (demo)',     'Small skin tear on forearm during transfer (demo incident).',                      'Dressed, wound chart started (demo).'),
    ('inc-03', NULL,     CURRENT_DATE - 9, 'Equipment fault',      'High',   'Resolved',    'Sarah O''Brien (demo)', 'Hoist battery failing to hold charge (demo incident).',                            'Removed from service, replacement battery fitted and tested (demo).'),
    ('inc-04', 'res-08', CURRENT_DATE - 1, 'Near miss — allergy',  'High',   'Open',        'Jack Miller (demo)',    'Peanut-containing snack offered in error; intercepted before eating (demo incident).', 'Kitchen alerted, allergy signage rechecked (demo).')
ON CONFLICT (id) DO NOTHING;

COMMIT;
