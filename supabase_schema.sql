-- ==============================================================================
-- NIR-IKSHAN: CITIZEN WATER COMPLAINTS PERMANENT SUPABASE DATABASE TABLE SCHEMA
-- ==============================================================================
-- Paste this script into your Supabase Dashboard > SQL Editor and click RUN.
-- This ensures all citizen complaints are permanently preserved in PostgreSQL
-- and synced in real-time across all mobile and web users worldwide.
-- ==============================================================================

-- 1. Create citizen_complaints table
CREATE TABLE IF NOT EXISTS public.citizen_complaints (
  id TEXT PRIMARY KEY,
  citizen_name TEXT NOT NULL DEFAULT 'Verified Citizen',
  citizen_age INTEGER DEFAULT 30,
  citizen_gender TEXT DEFAULT 'Other',
  citizen_phone TEXT,
  state TEXT DEFAULT 'Andhra Pradesh',
  district TEXT NOT NULL DEFAULT 'Vizianagaram',
  mandal TEXT NOT NULL DEFAULT '',
  village TEXT NOT NULL DEFAULT '',
  location_landmark TEXT DEFAULT '',
  coordinates JSONB NOT NULL DEFAULT '{"lat": 18.1124, "lng": 83.4022}'::jsonb,
  waste_type TEXT,
  short_description TEXT NOT NULL DEFAULT '',
  photo_url TEXT,
  submitted_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'SUBMITTED',
  assigned_nodal_officer TEXT DEFAULT 'District Nodal Officer',
  assigned_inspector TEXT,
  assigned_inspector_phone TEXT,
  assigned_engineer TEXT,
  assigned_engineer_phone TEXT,
  inspection_report JSONB,
  work_execution JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2. Create indices for instant spatial and district searches
CREATE INDEX IF NOT EXISTS idx_citizen_complaints_district ON public.citizen_complaints(district);
CREATE INDEX IF NOT EXISTS idx_citizen_complaints_status ON public.citizen_complaints(status);
CREATE INDEX IF NOT EXISTS idx_citizen_complaints_created ON public.citizen_complaints(created_at DESC);

-- 3. Enable Row Level Security (RLS)
ALTER TABLE public.citizen_complaints ENABLE ROW LEVEL SECURITY;

-- 4. Setup RLS policies so public citizens can lodge complaints and view status without restrictions
DROP POLICY IF EXISTS "Public can view all complaints" ON public.citizen_complaints;
CREATE POLICY "Public can view all complaints" 
ON public.citizen_complaints FOR SELECT 
USING (true);

DROP POLICY IF EXISTS "Public can insert complaints" ON public.citizen_complaints;
CREATE POLICY "Public can insert complaints" 
ON public.citizen_complaints FOR INSERT 
WITH CHECK (true);

DROP POLICY IF EXISTS "Public can update complaint status" ON public.citizen_complaints;
CREATE POLICY "Public can update complaint status" 
ON public.citizen_complaints FOR UPDATE 
USING (true)
WITH CHECK (true);

-- 5. Enable Supabase Realtime for instant live updates across all connected dashboards
ALTER PUBLICATION supabase_realtime ADD TABLE public.citizen_complaints;

-- 6. Insert default seed data so tables are never empty
INSERT INTO public.citizen_complaints (
  id, citizen_name, citizen_age, citizen_gender, citizen_phone, district, mandal, village, location_landmark, 
  coordinates, waste_type, short_description, photo_url, submitted_at, status, assigned_nodal_officer
) VALUES 
(
  'CMP-AP-2026-101', 'Ramesh Varma', 42, 'Male', '9848012345', 'Vizianagaram', 'Bhogapuram', 'Kavulavada', 
  'Near Beach Road culvert check dam', '{"lat": 18.0245, "lng": 83.4912}'::jsonb, 'Plastic & Polythene Waste (Bottles & Bags)', 
  'Heavy single-use plastic dumping choking the culvert inlet and causing stagnant black water.',
  'https://images.unsplash.com/photo-1611284446314-60a58ac0deb9?auto=format&fit=crop&w=800&q=80',
  '2026-10-16 09:30:00', 'SUBMITTED', 'Er. N. Subba Rao'
),
(
  'CMP-AP-2026-102', 'Sujatha Reddy', 36, 'Female', '9440156789', 'Visakhapatnam', 'Pendurthi', 'Chintagatla', 
  'Meghadrigedda reservoir upper inlet stream', '{"lat": 17.7845, "lng": 83.1892}'::jsonb, 'Industrial Chemical Effluent / Factory Dye Discharge', 
  'Toxic colored wastewater discharging into upstream reservoir feeder from industrial cluster.',
  'https://images.unsplash.com/photo-1590486803833-1c5dc8ddd4c8?auto=format&fit=crop&w=800&q=80',
  '2026-10-15 14:15:00', 'INSPECTION_COMPLETED', 'Er. S. Satyanarayana'
)
ON CONFLICT (id) DO NOTHING;

-- 7. Create departmental_roster table (Nodal Officers, Field Inspectors, Action Workers)
CREATE TABLE IF NOT EXISTS public.departmental_roster (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL, -- 'Nodal Officer', 'Field Inspector', 'Action Worker'
  badge_id TEXT,
  phone TEXT NOT NULL,
  email TEXT,
  district TEXT NOT NULL,
  specialization_or_machinery TEXT,
  status TEXT DEFAULT 'Active',
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.departmental_roster ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view departmental roster" ON public.departmental_roster;
CREATE POLICY "Public can view departmental roster" 
ON public.departmental_roster FOR SELECT 
USING (true);

DROP POLICY IF EXISTS "Public can manage departmental roster" ON public.departmental_roster;
CREATE POLICY "Public can manage departmental roster" 
ON public.departmental_roster FOR ALL 
USING (true)
WITH CHECK (true);

ALTER PUBLICATION supabase_realtime ADD TABLE public.departmental_roster;

-- 8. Insert initial real AP departmental roster for Nodal Officers, Inspectors, and Action Workers
INSERT INTO public.departmental_roster (
  id, name, role, badge_id, phone, email, district, specialization_or_machinery, status
) VALUES
('usr-nodal-01', 'Er. N. Subba Rao', 'Nodal Officer', 'NO-VZM-01', '+91 94901 82210', 'vizianagaram.nodal@water.ap.gov.in', 'Vizianagaram', 'Tatipudi Reservoir & Champavathi Basin Command Cell', 'Active'),
('usr-nodal-02', 'Er. S. Satyanarayana', 'Nodal Officer', 'NO-VSK-01', '+91 94901 82345', 'visakhapatnam.nodal@water.ap.gov.in', 'Visakhapatnam', 'Meghadrigedda & Mudasarlova Basin Command', 'Active'),
('usr-nodal-03', 'Smt. P. Hemalatha', 'Nodal Officer', 'NO-PVM-01', '+91 94902 44321', 'parvathipuram.nodal@water.ap.gov.in', 'Parvathipuram Manyam', 'Thotapalli Barrage & Janjhavathi River Basin', 'Active')
ON CONFLICT (id) DO NOTHING;

-- 9. Create field_inspectors table (Directly matching Supabase video + login credentials)
CREATE TABLE IF NOT EXISTS public.field_inspectors (
  inspector_id TEXT PRIMARY KEY,
  username TEXT UNIQUE,
  password TEXT,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  district TEXT NOT NULL,
  mandal TEXT NOT NULL,
  nodal_officer_id TEXT NOT NULL,
  languages TEXT DEFAULT 'Telugu/English',
  status TEXT DEFAULT 'Active',
  meter_id TEXT,
  meter_last_calibrated DATE,
  open_inspections INTEGER DEFAULT 0,
  overdue_inspections INTEGER DEFAULT 0,
  joined_on DATE DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.field_inspectors ADD COLUMN IF NOT EXISTS username TEXT;
ALTER TABLE public.field_inspectors ADD COLUMN IF NOT EXISTS password TEXT;

ALTER TABLE public.field_inspectors ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public can view field inspectors" ON public.field_inspectors;
CREATE POLICY "Public can view field inspectors" ON public.field_inspectors FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public can manage field inspectors" ON public.field_inspectors;
CREATE POLICY "Public can manage field inspectors" ON public.field_inspectors FOR ALL USING (true) WITH CHECK (true);
ALTER PUBLICATION supabase_realtime ADD TABLE public.field_inspectors;

-- Seed field_inspectors
INSERT INTO public.field_inspectors (
  inspector_id, username, password, full_name, phone, email, district, mandal, nodal_officer_id, languages, status, meter_id, meter_last_calibrated, open_inspections, overdue_inspections, joined_on
) VALUES
('INS-001', 'ravinaidu', 'ravinaidu@neer', 'Ravi Teja Naidu', '+91 90000 10001', 'ravi.naidu@example.org', 'Vizianagaram', 'Vizianagaram', 'NO-VZM-01', 'Telugu;English', 'Active', 'TDS-VZM-001', '2026-08-12', 4, 0, '2025-11-03'),
('INS-002', 'lakshmip', 'lakshmip@neer', 'Lakshmi Prasanna', '+91 90000 10002', 'lakshmi.p@example.org', 'Vizianagaram', 'Bobbili', 'NO-VZM-01', 'Telugu;English', 'Active', 'TDS-VZM-002', '2026-07-30', 6, 1, '2025-11-03'),
('INS-003', 'srinivasag', 'srinivasag@neer', 'Srinivasa Rao Gedela', '+91 90000 10003', 'srinivasa.g@example.org', 'Vizianagaram', 'Cheepurupalli', 'NO-VZM-01', 'Telugu', 'Active', 'TDS-VZM-003', '2026-09-05', 3, 0, '2025-12-15'),
('INS-004', 'swathik', 'swathik@neer', 'Swathi Kumari', '+91 90000 10004', 'swathi.k@example.org', 'Vizianagaram', 'Nellimarla', 'NO-VZM-01', 'Telugu;Hindi', 'On leave', 'TDS-VZM-004', '2026-06-18', 0, 0, '2026-01-10'),
('INS-005', 'appalab', 'appalab@neer', 'Appala Naidu Bodapati', '+91 90000 10005', 'appala.b@example.org', 'Vizianagaram', 'Gajapathinagaram', 'NO-VZM-01', 'Telugu', 'Active', 'TDS-VZM-005', '2026-02-20', 8, 3, '2025-11-20'),
('INS-006', 'madhavil', 'madhavil@neer', 'Madhavi Latha', '+91 90000 10006', 'madhavi.l@example.org', 'Vizianagaram', 'Srungavarapukota', 'NO-VZM-01', 'Telugu;English', 'Active', NULL, NULL, 2, 0, '2026-03-02'),
('INS-007', 'kirand', 'kirand@neer', 'Kiran Kumar Dola', '+91 90000 10007', 'kiran.d@example.org', 'Vizianagaram', 'Kothavalasa', 'NO-VZM-01', 'Telugu;English;Hindi', 'Active', 'TDS-VZM-006', '2026-09-22', 5, 1, '2026-02-14'),
('INS-008', 'rameshg', 'rameshg@neer', 'Ramesh Babu Gummidi', '+91 90000 10008', 'ramesh.g@example.org', 'Parvathipuram Manyam', 'Parvathipuram', 'NO-PVM-01', 'Telugu;English', 'Active', 'TDS-PVM-001', '2026-08-28', 4, 0, '2025-12-01'),
('INS-009', 'sunithar', 'sunithar@neer', 'Sunitha Rani', '+91 90000 10009', 'sunitha.r@example.org', 'Parvathipuram Manyam', 'Palakonda', 'NO-PVM-01', 'Telugu;Hindi;English', 'Active', 'TDS-PVM-002', '2026-09-10', 3, 2, '2026-01-18'),
('INS-010', 'venkatap', 'venkatap@neer', 'Venkata Ramana Pydi', '+91 90000 10010', 'venkata.p@example.org', 'Parvathipuram Manyam', 'Salur', 'NO-PVM-01', 'Telugu', 'Inactive', 'TDS-PVM-003', '2026-04-05', 0, 0, '2025-12-01')
ON CONFLICT (inspector_id) DO NOTHING;

-- 10. Create action_workers table (Directly matching Supabase video)
CREATE TABLE IF NOT EXISTS public.action_workers (
  worker_id TEXT PRIMARY KEY,
  username TEXT UNIQUE,
  password TEXT,
  name_or_crew TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'Crew', -- 'Crew', 'Contractor', 'Engineer', 'Individual'
  contact_person TEXT NOT NULL,
  phone TEXT NOT NULL,
  skills TEXT NOT NULL,
  service_areas TEXT NOT NULL,
  district TEXT NOT NULL,
  nodal_officer_id TEXT DEFAULT 'NO-VZM-01',
  availability TEXT DEFAULT 'Available',
  languages TEXT DEFAULT 'Telugu',
  status TEXT DEFAULT 'Active',
  open_tasks INTEGER DEFAULT 0,
  tasks_declined INTEGER DEFAULT 0,
  no_response INTEGER DEFAULT 0,
  added_on DATE DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.action_workers ADD COLUMN IF NOT EXISTS username TEXT;
ALTER TABLE public.action_workers ADD COLUMN IF NOT EXISTS password TEXT;

ALTER TABLE public.action_workers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public can view action workers" ON public.action_workers;
CREATE POLICY "Public can view action workers" ON public.action_workers FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public can manage action workers" ON public.action_workers;
CREATE POLICY "Public can manage action workers" ON public.action_workers FOR ALL USING (true) WITH CHECK (true);
ALTER PUBLICATION supabase_realtime ADD TABLE public.action_workers;

-- Seed action_workers (Matched to exact name_or_crew column)
INSERT INTO public.action_workers (
  worker_id, username, password, name_or_crew, type, contact_person, phone, skills, service_areas, district, nodal_officer_id, availability, languages, status, open_tasks, tasks_declined, no_response, added_on
) VALUES
('MW-001', 'ramunaidu', 'ramunaidu@neer', 'Sri Sai Cleaning Crew', 'Crew', 'Ramu Naidu', '+91 90000 20001', 'waste cleaning;desilting', 'Vizianagaram;Kothavalasa', 'Vizianagaram', 'NO-VZM-01', 'Available', 'Telugu', 'Active', 1, 0, 0, '2025-11-10'),
('MW-002', 'appalaraju', 'appalaraju@neer', 'Appalaraju', 'Individual', 'Appalaraju', '+91 90000 20002', 'waste cleaning', 'Bobbili', 'Vizianagaram', 'NO-VZM-01', 'Available', 'Telugu', 'Active', 2, 1, 0, '2025-11-12'),
('MW-003', 'satyaprasad', 'satyaprasad@neer', 'Godavari Earthworks', 'Contractor', 'Satya Prasad', '+91 90000 20003', 'desilting;structural repair;fencing', 'Bobbili;Cheepurupalli;Gajapathinagaram', 'Vizianagaram', 'NO-VZM-01', 'Busy', 'Telugu;English', 'Active', 5, 0, 1, '2025-11-20'),
('MW-004', 'padmavathirao', 'padmavathirao@neer', 'Eng. Padmavathi Rao', 'Engineer', 'Padmavathi Rao', '+91 90000 20004', 'structural repair;plumbing', 'Vizianagaram;Nellimarla;Srungavarapukota', 'Vizianagaram', 'NO-VZM-01', 'Available', 'Telugu;English', 'Active', 1, 0, 0, '2025-12-05'),
('MW-005', 'narayanamurthy', 'narayanamurthy@neer', 'Tirumala Fencing Team', 'Crew', 'Narayana Murthy', '+91 90000 20005', 'fencing', 'Gajapathinagaram;Cheepurupalli', 'Vizianagaram', 'NO-VZM-01', 'Available', 'Telugu', 'Active', 0, 0, 0, '2026-01-08'),
('MW-006', 'bhaskarrao', 'bhaskarrao@neer', 'Bhaskar Rao', 'Individual', 'Bhaskar Rao', '+91 90000 20006', 'plumbing;structural repair', 'Kothavalasa;Vizianagaram', 'Vizianagaram', 'NO-VZM-01', 'On leave', 'Telugu;Hindi', 'Active', 0, 0, 0, '2026-01-15'),
('MW-007', 'chandrasekhar', 'chandrasekhar@neer', 'Nagavali Desilting Services', 'Contractor', 'Chandra Sekhar', '+91 90000 20007', 'desilting;waste cleaning', 'Nellimarla;Srungavarapukota;Vizianagaram', 'Vizianagaram', 'NO-VZM-01', 'Available', 'Telugu;English', 'Active', 2, 2, 1, '2026-02-02'),
('MW-008', 'gangulu', 'gangulu@neer', 'Hill Area Cleaners', 'Crew', 'Gangulu', '+91 90000 20008', 'waste cleaning', 'Parvathipuram;Salur', 'Parvathipuram Manyam', 'NO-PVM-01', 'Available', 'Telugu', 'Active', 1, 0, 0, '2025-12-10'),
('MW-009', 'sureshbabu', 'sureshbabu@neer', 'Eng. Suresh Babu', 'Engineer', 'Suresh Babu', '+91 90000 20009', 'structural repair;desilting', 'Parvathipuram;Palakonda;Salur', 'Parvathipuram Manyam', 'NO-PVM-01', 'Busy', 'Telugu;English;Hindi', 'Active', 4, 0, 0, '2025-12-18'),
('MW-010', 'dhanalakshmi', 'dhanalakshmi@neer', 'Palakonda Works Co', 'Contractor', 'Dhana Lakshmi', '+91 90000 20010', 'fencing;plumbing;waste cleaning', 'Palakonda', 'Parvathipuram Manyam', 'NO-PVM-01', 'Available', 'Telugu', 'Active', 0, 1, 2, '2026-02-20'),
('MW-011', 'rajesh', 'rajesh@neer', 'Rajesh', 'Individual', 'Rajesh', '+91 90000 20011', 'waste cleaning;fencing', 'Salur', 'Parvathipuram Manyam', 'NO-PVM-01', 'Available', 'Telugu', 'Inactive', 0, 0, 0, '2026-03-01'),
('MW-012', 'kondalarao', 'kondalarao@neer', 'Seethampeta Rapid Crew', 'Crew', 'Kondala Rao', '+91 90000 20012', 'desilting;waste cleaning;structural repair', 'Parvathipuram;Palakonda', 'Parvathipuram Manyam', 'NO-PVM-01', 'Available', 'Telugu;English', 'Active', 1, 3, 0, '2026-03-12')
ON CONFLICT (worker_id) DO NOTHING;

-- 11. Create nodal_officers table (26 AP District Nodal Officers with username & password)
CREATE TABLE IF NOT EXISTS public.nodal_officers (
  nodal_officer_id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  full_name TEXT NOT NULL,
  designation TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  district TEXT UNIQUE NOT NULL,
  headquarter TEXT,
  region TEXT,
  jurisdiction_sub_basin TEXT,
  status TEXT NOT NULL DEFAULT 'Active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_nodal_officers_username ON public.nodal_officers (lower(username));
CREATE INDEX IF NOT EXISTS idx_nodal_officers_district ON public.nodal_officers (district);

ALTER TABLE public.nodal_officers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public can view nodal officers" ON public.nodal_officers;
CREATE POLICY "Public can view nodal officers" ON public.nodal_officers FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public can manage nodal officers" ON public.nodal_officers;
CREATE POLICY "Public can manage nodal officers" ON public.nodal_officers FOR ALL USING (true) WITH CHECK (true);
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'nodal_officers'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.nodal_officers;
  END IF;
END $$;

INSERT INTO public.nodal_officers (
  nodal_officer_id, username, password, full_name, designation, email, phone, district, headquarter, region, jurisdiction_sub_basin, status
) VALUES
('NO-SRK-01', 'srikakulam', 'srikakulam@neer', 'Er. K. V. Ramanamurthy', 'SE Minor Irrigation Srikakulam', 'srikakulam.nodal@water.ap.gov.in', '+91 94901 82110', 'Srikakulam', 'Srikakulam', 'North Coastal', 'Vamsadhara Stage II & Gotta Barrage Command', 'Active'),
('NO-PVM-01', 'parvathipuram', 'parvathipuram@neer', 'Smt. P. Hemalatha', 'EE Water Resources Parvathipuram', 'parvathipuram.nodal@water.ap.gov.in', '+91 94902 44321', 'Parvathipuram Manyam', 'Parvathipuram', 'North Coastal', 'Thotapalli Barrage & Janjhavathi River Basin', 'Active'),
('NO-VZM-01', 'vizianagaram', 'vizianagaram@neer', 'Er. N. Subba Rao', 'Nodal Officer & SE Irrigation Vizianagaram', 'vizianagaram.nodal@water.ap.gov.in', '+91 94901 82210', 'Vizianagaram', 'Vizianagaram', 'North Coastal', 'Tatipudi Reservoir & Champavathi Basin Command Cell', 'Active'),
('NO-VSK-01', 'visakhapatnam', 'visakhapatnam@neer', 'Er. S. Satyanarayana', 'Chief Engineer Visakhapatnam Circle', 'visakhapatnam.nodal@water.ap.gov.in', '+91 94901 82345', 'Visakhapatnam', 'Visakhapatnam', 'North Coastal', 'Meghadrigedda & Mudasarlova Basin Command', 'Active'),
('NO-ASR-01', 'asr', 'asr@neer', 'Er. V. Dharma Rao', 'EE Tribal Hydrology Paderu', 'asr.nodal@water.ap.gov.in', '+91 94901 82456', 'Alluri Sitharama Raju', 'Paderu', 'North Coastal', 'Eastern Ghats Catchment & Paderu Sub-basin Command', 'Active'),
('NO-AKP-01', 'anakapalli', 'anakapalli@neer', 'Er. B. Appala Naidu', 'EE Irrigation Anakapalli', 'anakapalli.nodal@water.ap.gov.in', '+91 94901 82567', 'Anakapalli', 'Anakapalli', 'North Coastal', 'Raiwada Reservoir & Sarada River Inflow Corridor', 'Active'),
('NO-KKD-01', 'kakinada', 'kakinada@neer', 'Er. M. Venkateswara Rao', 'SE Godavari Eastern Delta Kakinada', 'kakinada.nodal@water.ap.gov.in', '+91 94901 82678', 'Kakinada', 'Kakinada', 'Coastal Andhra', 'Yeleru Reservoir Left Main Canal & Coastal Delta Network', 'Active'),
('NO-EGD-01', 'eastgodavari', 'eastgodavari@neer', 'Er. G. Srinivasa Murthy', 'Chief Engineer Dowleswaram Barrage', 'eastgodavari.nodal@water.ap.gov.in', '+91 94901 82789', 'East Godavari', 'Rajamahendravaram', 'Coastal Andhra', 'Sir Arthur Cotton Barrage & Rajahmundry Canal Command', 'Active'),
('NO-KNM-01', 'konaseema', 'konaseema@neer', 'Er. T. Ramana', 'EE Central Delta Amalapuram', 'konaseema.nodal@water.ap.gov.in', '+91 94901 82890', 'Dr. B.R. Ambedkar Konaseema', 'Amalapuram', 'Coastal Andhra', 'Gannavaram Aqueduct & Gautami Godavari Distributaries', 'Active'),
('NO-ELR-01', 'eluru', 'eluru@neer', 'Er. C. H. Prasad', 'SE Tammileru Basin Eluru', 'eluru.nodal@water.ap.gov.in', '+91 94901 82901', 'Eluru', 'Eluru', 'Coastal Andhra', 'Tammileru & Kolleru Lake Upland Catchment', 'Active'),
('NO-WGD-01', 'westgodavari', 'westgodavari@neer', 'Er. P. Suryanarayana', 'EE Delta Drainage Bhimavaram', 'westgodavari.nodal@water.ap.gov.in', '+91 94901 83012', 'West Godavari', 'Bhimavaram', 'Coastal Andhra', 'Western Godavari Delta & Yenamadurru Drain', 'Active'),
('NO-NTR-01', 'ntr', 'ntr@neer', 'Er. K. Ramesh Babu', 'SE Krishna Central Circle Vijayawada', 'ntr.nodal@water.ap.gov.in', '+91 94901 83123', 'NTR', 'Vijayawada', 'Coastal Andhra', 'Prakasam Barrage & Budameru Basin Command', 'Active'),
('NO-KRI-01', 'krishna', 'krishna@neer', 'Er. N. V. Krishna Rao', 'EE Irrigation Machilipatnam', 'krishna.nodal@water.ap.gov.in', '+91 94901 83234', 'Krishna', 'Machilipatnam', 'Coastal Andhra', 'Krishna Eastern Delta & Bandar Canal Network', 'Active'),
('NO-GNT-01', 'guntur', 'guntur@neer', 'Er. D. Mallikarjuna Rao', 'SE Irrigation Guntur', 'guntur.nodal@water.ap.gov.in', '+91 94901 83345', 'Guntur', 'Guntur', 'Coastal Andhra', 'Krishna Western Delta & Guntur Channel System', 'Active'),
('NO-PLN-01', 'palnadu', 'palnadu@neer', 'Er. Y. Srinivasa Reddy', 'EE Minor Irrigation Narasaraopet', 'palnadu.nodal@water.ap.gov.in', '+91 94901 83456', 'Palnadu', 'Narasaraopet', 'Coastal Andhra', 'Nagarjuna Sagar Right Main Canal & Pulichintala', 'Active'),
('NO-BPT-01', 'bapatla', 'bapatla@neer', 'Er. K. Venkataramaiah', 'EE Irrigation Bapatla', 'bapatla.nodal@water.ap.gov.in', '+91 94901 83567', 'Bapatla', 'Bapatla', 'Coastal Andhra', 'Kommamur Canal & Nizampatnam Coastal Drainage', 'Active'),
('NO-PRK-01', 'prakasam', 'prakasam@neer', 'Er. R. Sudhakar Rao', 'SE Gundlakamma Project Ongole', 'prakasam.nodal@water.ap.gov.in', '+91 94901 83678', 'Prakasam', 'Ongole', 'Coastal Andhra', 'Gundlakamma Reservoir & Veligonda Canal Command', 'Active'),
('NO-NLR-01', 'nellore', 'nellore@neer', 'Er. C. Narayana Reddy', 'Chief Engineer Somasila Project Nellore', 'nellore.nodal@water.ap.gov.in', '+91 94901 83789', 'Sri Potti Sriramulu Nellore', 'Nellore', 'Coastal Andhra', 'Somasila Reservoir & Pennar Delta Command', 'Active'),
('NO-KNL-01', 'kurnool', 'kurnool@neer', 'Er. B. Venkataramana', 'SE Srisailam Project Kurnool', 'kurnool.nodal@water.ap.gov.in', '+91 94901 83890', 'Kurnool', 'Kurnool', 'Rayalaseema', 'Tungabhadra Low Level Canal & Handri-Neeva', 'Active'),
('NO-NDL-01', 'nandyal', 'nandyal@neer', 'Er. M. Somasekhar Reddy', 'EE Veligodu Project Nandyal', 'nandyal.nodal@water.ap.gov.in', '+91 94901 83901', 'Nandyal', 'Nandyal', 'Rayalaseema', 'Srisailam Right Branch Canal & Veligodu Reservoir', 'Active'),
('NO-ATP-01', 'ananthapuramu', 'ananthapuramu@neer', 'Er. K. Venkataswamy', 'Project Director DWMA & SE Anantapur', 'ananthapuramu.nodal@water.ap.gov.in', '+91 94902 33110', 'Ananthapuramu', 'Ananthapuramu', 'Rayalaseema', 'Tungabhadra High Level Canal & PABR Command', 'Active'),
('NO-SSS-01', 'sathyasai', 'sathyasai@neer', 'Er. T. Chandrasekhar', 'EE Irrigation Puttaparthi', 'sathyasai.nodal@water.ap.gov.in', '+91 94901 84012', 'Sri Sathya Sai', 'Puttaparthi', 'Rayalaseema', 'Chitravathi Balancing Reservoir & HNSS Phase II', 'Active'),
('NO-KDP-01', 'kadapa', 'kadapa@neer', 'Er. S. Jayarama Reddy', 'SE Irrigation Kadapa', 'kadapa.nodal@water.ap.gov.in', '+91 94901 84123', 'YSR Kadapa', 'Kadapa', 'Rayalaseema', 'Gandikota Reservoir & Pennar Basin Command', 'Active'),
('NO-ANM-01', 'annamayya', 'annamayya@neer', 'Er. P. Ramachandra Murthy', 'EE Irrigation Rayachoti', 'annamayya.nodal@water.ap.gov.in', '+91 94901 84234', 'Annamayya', 'Rayachoti', 'Rayalaseema', 'Pincha, Bahuda & Annamayya Reservoir Catchments', 'Active'),
('NO-TPT-01', 'tirupati', 'tirupati@neer', 'Er. G. Ravindra', 'SE Irrigation Tirupati Circle', 'tirupati.nodal@water.ap.gov.in', '+91 94901 84345', 'Tirupati', 'Tirupati', 'Rayalaseema', 'Kandaleru-Poondi Telugu Ganga & Swarnamukhi Basin', 'Active'),
('NO-CTR-01', 'chittoor', 'chittoor@neer', 'Er. V. Subramanyam', 'EE Minor Irrigation Chittoor', 'chittoor.nodal@water.ap.gov.in', '+91 94901 84456', 'Chittoor', 'Chittoor', 'Rayalaseema', 'Palar, Neeva & Kuppam HNSS Branch Canals', 'Active')
ON CONFLICT (nodal_officer_id) DO NOTHING;

-- 12. Create state_admins table (State Admin login credentials stored in DB)
CREATE TABLE IF NOT EXISTS public.state_admins (
  admin_id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  full_name TEXT NOT NULL,
  designation TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  department TEXT,
  status TEXT NOT NULL DEFAULT 'Active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_state_admins_username ON public.state_admins (lower(username));

ALTER TABLE public.state_admins ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public can view state admins" ON public.state_admins;
CREATE POLICY "Public can view state admins" ON public.state_admins FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public can manage state admins" ON public.state_admins;
CREATE POLICY "Public can manage state admins" ON public.state_admins FOR ALL USING (true) WITH CHECK (true);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'state_admins'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.state_admins;
  END IF;
END $$;

INSERT INTO public.state_admins (
  admin_id, username, password, full_name, designation, email, phone, department, status
) VALUES
('SA-AP-01', 'admin', 'admin@neer', 'State Water Administrator', 'Commissioner & State Admin (AP Water Resources)', 'admin@water.ap.gov.in', '+91 94400 10001', 'Govt. of Andhra Pradesh • Water Resources Department', 'Active'),
('SA-AP-02', 'admin@nir.com', '1234', 'State Water Administrator (Primary)', 'State Administrator (AP Water Resources)', 'admin@nir.com', '+91 94400 10002', 'Govt. of Andhra Pradesh • Water Resources Department', 'Active')
ON CONFLICT (admin_id) DO NOTHING;
