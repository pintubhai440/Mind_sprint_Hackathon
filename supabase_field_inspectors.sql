-- ==============================================================================
-- NIR-IKSHAN: FIELD INSPECTORS AUTHENTICATION COLUMNS & SEED (EXACT 60 ROWS)
-- ==============================================================================
-- Run this in Supabase Dashboard -> SQL Editor -> RUN.
-- Adds username & password (<username>@neer) columns to public.field_inspectors
-- without overwriting your existing Supabase rows or custom edits.
-- ==============================================================================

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

CREATE INDEX IF NOT EXISTS idx_field_inspectors_district
  ON public.field_inspectors (district);

ALTER TABLE public.field_inspectors ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view field inspectors" ON public.field_inspectors;
CREATE POLICY "Public can view field inspectors"
ON public.field_inspectors FOR SELECT
USING (true);

DROP POLICY IF EXISTS "Public can manage field inspectors" ON public.field_inspectors;
CREATE POLICY "Public can manage field inspectors"
ON public.field_inspectors FOR ALL
USING (true)
WITH CHECK (true);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'field_inspectors'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.field_inspectors;
  END IF;
END $$;

INSERT INTO public.field_inspectors (
  inspector_id, username, password, full_name, phone, email, district, mandal, nodal_officer_id, languages, status, meter_id, meter_last_calibrated, open_inspections, overdue_inspections, joined_on, created_at
) VALUES
('INS-001', 'ravinaidu', 'ravinaidu@neer', 'Ravi Teja Naidu', '+91 90000 10001', 'ravi.naidu@example.org', 'Vizianagaram', 'Vizianagaram', 'NO-VZM-01', 'Telugu;English', 'Active', 'TDS-VZM-001', '2026-08-12', 4, 0, '2025-11-03', '2026-10-20 13:19:07.301627+00'),
('INS-002', 'lakshmip', 'lakshmip@neer', 'Lakshmi Prasanna', '+91 90000 10002', 'lakshmi.p@example.org', 'Vizianagaram', 'Bobbili', 'NO-VZM-01', 'Telugu;English', 'Active', 'TDS-VZM-002', '2026-07-30', 6, 1, '2025-11-03', '2026-10-20 13:19:07.301627+00'),
('INS-003', 'srinivasag', 'srinivasag@neer', 'Srinivasa Rao Gedela', '+91 90000 10003', 'srinivasa.g@example.org', 'Vizianagaram', 'Cheepurupalli', 'NO-VZM-01', 'Telugu', 'Active', 'TDS-VZM-003', '2026-09-05', 3, 0, '2025-12-15', '2026-10-20 13:19:07.301627+00'),
('INS-004', 'swathik', 'swathik@neer', 'Swathi Kumari', '+91 90000 10004', 'swathi.k@example.org', 'Vizianagaram', 'Nellimarla', 'NO-VZM-01', 'Telugu;Hindi', 'On leave', 'TDS-VZM-004', '2026-06-18', 0, 0, '2026-01-10', '2026-10-20 13:19:07.301627+00'),
('INS-005', 'appalab', 'appalab@neer', 'Appala Naidu Bodapati', '+91 90000 10005', 'appala.b@example.org', 'Vizianagaram', 'Gajapathinagaram', 'NO-VZM-01', 'Telugu', 'Active', 'TDS-VZM-005', '2026-02-20', 8, 3, '2025-11-20', '2026-10-20 13:19:07.301627+00'),
('INS-006', 'madhavil', 'madhavil@neer', 'Madhavi Latha', '+91 90000 10006', 'madhavi.l@example.org', 'Vizianagaram', 'Srungavarapukota', 'NO-VZM-01', 'Telugu;English', 'Active', null, null, 2, 0, '2026-03-02', '2026-10-20 13:19:07.301627+00'),
('INS-007', 'kirand', 'kirand@neer', 'Kiran Kumar Dola', '+91 90000 10007', 'kiran.d@example.org', 'Vizianagaram', 'Kothavalasa', 'NO-VZM-01', 'Telugu;English;Hindi', 'Active', 'TDS-VZM-006', '2026-09-22', 5, 1, '2026-02-14', '2026-10-20 13:19:07.301627+00'),
('INS-008', 'rameshg', 'rameshg@neer', 'Ramesh Babu Gummidi', '+91 90000 10008', 'ramesh.g@example.org', 'Parvathipuram Manyam', 'Parvathipuram', 'NO-PVM-01', 'Telugu;English', 'Active', 'TDS-PVM-001', '2026-08-28', 4, 0, '2025-12-01', '2026-10-20 13:19:07.301627+00'),
('INS-009', 'sunithar', 'sunithar@neer', 'Sunitha Rani', '+91 90000 10009', 'sunitha.r@example.org', 'Parvathipuram Manyam', 'Palakonda', 'NO-PVM-01', 'Telugu;Hindi;English', 'Active', 'TDS-PVM-002', '2026-09-10', 3, 2, '2026-01-18', '2026-10-20 13:19:07.301627+00'),
('INS-010', 'venkatap', 'venkatap@neer', 'Venkata Ramana Pydi', '+91 90000 10010', 'venkata.p@example.org', 'Parvathipuram Manyam', 'Salur', 'NO-PVM-01', 'Telugu', 'Inactive', 'TDS-PVM-003', '2026-04-05', 0, 0, '2025-12-01', '2026-10-20 13:19:07.301627+00'),
('INS-AKP-01', 'mappalaraju', 'mappalaraju@neer', 'M. Appalaraju', '+91 94403 10301', 'm.appalaraju@water.ap.gov.in', 'Anakapalli', 'Anakapalli', 'NO-AKP-01', 'Telugu/English', 'Active', 'TDS-AKP-001', '2026-04-09', 3, 0, '2025-11-12', '2026-11-01 19:13:01.678228+00'),
('INS-AKP-02', 'bvara', 'bvara@neer', 'B. Varalakshmi', '+91 94403 10302', 'b.vara@water.ap.gov.in', 'Anakapalli', 'Kasimkota', 'NO-AKP-01', 'Telugu', 'Active', 'TDS-AKP-002', '2026-03-22', 1, 0, '2025-12-05', '2026-11-01 19:13:01.678228+00'),
('INS-ANM-01', 'msurendra', 'msurendra@neer', 'M. Surendranath Reddy', '+91 94421 12101', 'm.surendra@water.ap.gov.in', 'Annamayya', 'Madanapalle', 'NO-ANM-01', 'Telugu/English', 'Active', 'TDS-ANM-001', '2026-04-08', 3, 0, '2025-11-04', '2026-11-01 19:22:13.827912+00'),
('INS-ANM-02', 'knagaraju', 'knagaraju@neer', 'K. Nagaraju', '+91 94421 12102', 'k.nagaraju@water.ap.gov.in', 'Annamayya', 'Rayachoti', 'NO-ANM-01', 'Telugu', 'Active', 'TDS-ANM-002', '2026-03-17', 1, 0, '2026-01-11', '2026-11-01 19:22:13.827912+00'),
('INS-ASR-01', 'vkrishna', 'vkrishna@neer', 'V. Krishna Murthy', '+91 94402 10201', 'v.krishna@water.ap.gov.in', 'Alluri Sitharama Raju', 'Paderu', 'NO-ASR-01', 'Telugu/Adivasi', 'Active', 'TDS-ASR-001', '2026-04-05', 2, 0, '2025-11-10', '2026-11-01 19:22:13.827912+00'),
('INS-ASR-02', 'ksomeswar', 'ksomeswar@neer', 'K. Someswara Rao', '+91 94402 10202', 'k.someswar@water.ap.gov.in', 'Alluri Sitharama Raju', 'Araku Valley', 'NO-ASR-01', 'Telugu/English', 'Active', 'TDS-ASR-002', '2026-03-28', 1, 0, '2025-12-15', '2026-11-01 19:22:13.827912+00'),
('INS-ATP-01', 'mprabhakar', 'mprabhakar@neer', 'M. Prabhakar Reddy', '+91 94418 11801', 'm.prabhakar@water.ap.gov.in', 'Ananthapuramu', 'Guntakal', 'NO-ATP-01', 'Telugu/Kannada', 'Active', 'TDS-ATP-001', '2026-04-11', 4, 0, '2025-10-24', '2026-11-01 19:22:13.827912+00'),
('INS-ATP-02', 'yobulesu', 'yobulesu@neer', 'Y. Obulesu', '+91 94418 11802', 'y.obulesu@water.ap.gov.in', 'Ananthapuramu', 'Tadipatri', 'NO-ATP-01', 'Telugu', 'Active', 'TDS-ATP-002', '2026-03-29', 2, 0, '2025-11-28', '2026-11-01 19:22:13.827912+00'),
('INS-BPT-01', 'ksrinivasreddy', 'ksrinivasreddy@neer', 'K. Srinivasa Reddy', '+91 94412 11201', 'k.srinivasreddy@water.ap.gov.in', 'Bapatla', 'Chirala', 'NO-BPT-01', 'Telugu/English', 'Active', 'TDS-BPT-001', '2026-04-07', 3, 0, '2025-11-14', '2026-11-01 19:22:13.827912+00'),
('INS-BPT-02', 'danjaneyulu', 'danjaneyulu@neer', 'D. Anjaneyulu', '+91 94412 11202', 'd.anjaneyulu@water.ap.gov.in', 'Bapatla', 'Repalle', 'NO-BPT-01', 'Telugu', 'Active', 'TDS-BPT-002', '2026-03-26', 1, 0, '2026-01-12', '2026-11-01 19:22:13.827912+00'),
('INS-CTR-01', 'dprabhakar', 'dprabhakar@neer', 'D. Prabhakara Naidu', '+91 94423 12301', 'd.prabhakar@water.ap.gov.in', 'Chittoor', 'Palamaner', 'NO-CTR-01', 'Telugu/Tamil', 'Active', 'TDS-CTR-001', '2026-04-09', 3, 0, '2025-11-07', '2026-11-01 19:22:13.827912+00'),
('INS-CTR-02', 'kchengal', 'kchengal@neer', 'K. Chengalrayan', '+91 94423 12302', 'k.chengal@water.ap.gov.in', 'Chittoor', 'Kuppam', 'NO-CTR-01', 'Telugu/Kannada/Tamil', 'Active', 'TDS-CTR-002', '2026-03-19', 2, 0, '2025-12-18', '2026-11-01 19:22:13.827912+00'),
('INS-EGD-01', 'gveerabhadra', 'gveerabhadra@neer', 'G. Veerabhadra Rao', '+91 94405 10501', 'g.veerabhadra@water.ap.gov.in', 'East Godavari', 'Rajahmundry Rural', 'NO-EGD-01', 'Telugu/English', 'Active', 'TDS-EGD-001', '2026-04-12', 5, 0, '2025-10-15', '2026-11-01 19:22:13.827912+00'),
('INS-EGD-02', 'yvsubbarao', 'yvsubbarao@neer', 'Y. V. Subba Rao', '+91 94405 10502', 'yv.subbarao@water.ap.gov.in', 'East Godavari', 'Kovvur', 'NO-EGD-01', 'Telugu', 'Active', 'TDS-EGD-002', '2026-03-22', 2, 0, '2025-11-20', '2026-11-01 19:22:13.827912+00'),
('INS-ELR-01', 'bjagadeesh', 'bjagadeesh@neer', 'B. Jagadeesh Kumar', '+91 94408 10801', 'b.jagadeesh@water.ap.gov.in', 'Eluru', 'Jangareddygudem', 'NO-ELR-01', 'Telugu/English', 'Active', 'TDS-ELR-001', '2026-04-08', 3, 0, '2025-11-18', '2026-11-01 19:22:13.827912+00'),
('INS-ELR-02', 'mpadma', 'mpadma@neer', 'M. Padmavathi', '+91 94408 10802', 'm.padma@water.ap.gov.in', 'Eluru', 'Nuzvid', 'NO-ELR-01', 'Telugu', 'Active', 'TDS-ELR-002', '2026-03-12', 1, 0, '2026-01-15', '2026-11-01 19:22:13.827912+00'),
('INS-GNT-01', 'msamba', 'msamba@neer', 'M. Sambasiva Rao', '+91 94411 11101', 'm.samba@water.ap.gov.in', 'Guntur', 'Mangalagiri', 'NO-GNT-01', 'Telugu/English', 'Active', 'TDS-GNT-001', '2026-04-12', 4, 0, '2025-10-22', '2026-11-01 19:22:13.827912+00'),
('INS-GNT-02', 'pradha', 'pradha@neer', 'P. Radhakrishna Murthy', '+91 94411 11102', 'p.radha@water.ap.gov.in', 'Guntur', 'Tenali', 'NO-GNT-01', 'Telugu', 'Active', 'TDS-GNT-002', '2026-03-19', 3, 0, '2025-12-02', '2026-11-01 19:22:13.827912+00'),
('INS-KDP-01', 'cramanjaneya', 'cramanjaneya@neer', 'C. Ramanjaneya Reddy', '+91 94420 12001', 'c.ramanjaneya@water.ap.gov.in', 'YSR Kadapa', 'Proddatur', 'NO-KDP-01', 'Telugu/English', 'Active', 'TDS-KDP-001', '2026-04-12', 3, 0, '2025-10-18', '2026-11-01 19:22:13.827912+00'),
('INS-KDP-02', 'gsivaprasad', 'gsivaprasad@neer', 'G. Sivaprasad Reddy', '+91 94420 12002', 'g.sivaprasad@water.ap.gov.in', 'YSR Kadapa', 'Pulivendula', 'NO-KDP-01', 'Telugu', 'Active', 'TDS-KDP-002', '2026-03-31', 2, 0, '2025-11-26', '2026-11-01 19:22:13.827912+00'),
('INS-KKD-01', 'tsubbu', 'tsubbu@neer', 'T. Subrahmanyam', '+91 94404 10401', 't.subbu@water.ap.gov.in', 'Kakinada', 'Samalkota', 'NO-KKD-01', 'Telugu/English', 'Active', 'TDS-KKD-001', '2026-04-09', 3, 0, '2025-11-05', '2026-11-01 19:22:13.827912+00'),
('INS-KKD-02', 'pbhavani', 'pbhavani@neer', 'P. Bhavani Prasad', '+91 94404 10402', 'p.bhavani@water.ap.gov.in', 'Kakinada', 'Pithapuram', 'NO-KKD-01', 'Telugu', 'Active', 'TDS-KKD-002', '2026-03-18', 2, 0, '2025-12-10', '2026-11-01 19:22:13.827912+00'),
('INS-KNL-01', 'ksomasekhar', 'ksomasekhar@neer', 'K. Somasekhara Reddy', '+91 94416 11601', 'k.somasekhar@water.ap.gov.in', 'Kurnool', 'Adoni', 'NO-KNL-01', 'Telugu/Kannada', 'Active', 'TDS-KNL-001', '2026-04-10', 3, 0, '2025-11-12', '2026-11-01 19:22:13.827912+00'),
('INS-KNL-02', 'braghu', 'braghu@neer', 'B. Raghunatha Reddy', '+91 94416 11602', 'b.raghu@water.ap.gov.in', 'Kurnool', 'Yemmiganur', 'NO-KNL-01', 'Telugu/English', 'Active', 'TDS-KNL-002', '2026-03-22', 2, 0, '2025-12-10', '2026-11-01 19:22:13.827912+00'),
('INS-KNM-01', 'msurya', 'msurya@neer', 'M. Surya Narayana', '+91 94406 10601', 'm.surya@water.ap.gov.in', 'Dr. B.R. Ambedkar Konaseema', 'Amalapuram', 'NO-KNM-01', 'Telugu/English', 'Active', 'TDS-KNM-001', '2026-04-06', 3, 0, '2025-11-12', '2026-11-01 19:22:13.827912+00'),
('INS-KNM-02', 'kdurga', 'kdurga@neer', 'K. Durga Prasad', '+91 94406 10602', 'k.durga@water.ap.gov.in', 'Dr. B.R. Ambedkar Konaseema', 'Ravulapalem', 'NO-KNM-01', 'Telugu', 'Active', 'TDS-KNM-002', '2026-03-15', 1, 0, '2026-01-08', '2026-11-01 19:22:13.827912+00'),
('INS-KRI-01', 'vsivaram', 'vsivaram@neer', 'V. Sivaramakrishna', '+91 94409 10901', 'v.sivaram@water.ap.gov.in', 'Krishna', 'Machilipatnam', 'NO-KRI-01', 'Telugu/English', 'Active', 'TDS-KRI-001', '2026-04-10', 4, 0, '2025-10-30', '2026-11-01 19:22:13.827912+00'),
('INS-KRI-02', 'rkamesh', 'rkamesh@neer', 'R. Kameswara Rao', '+91 94409 10902', 'r.kamesh@water.ap.gov.in', 'Krishna', 'Gudivada', 'NO-KRI-01', 'Telugu', 'Active', 'TDS-KRI-002', '2026-03-24', 2, 0, '2025-12-08', '2026-11-01 19:22:13.827912+00'),
('INS-NDL-01', 'sramakrishna', 'sramakrishna@neer', 'S. Ramakrishna Reddy', '+91 94417 11701', 's.ramakrishna@water.ap.gov.in', 'Nandyal', 'Allagadda', 'NO-NDL-01', 'Telugu/English', 'Active', 'TDS-NDL-001', '2026-04-09', 3, 0, '2025-11-05', '2026-11-01 19:22:13.827912+00'),
('INS-NDL-02', 'pchenna', 'pchenna@neer', 'P. Chenna Reddy', '+91 94417 11702', 'p.chenna@water.ap.gov.in', 'Nandyal', 'Banaganapalle', 'NO-NDL-01', 'Telugu', 'Active', 'TDS-NDL-002', '2026-03-18', 1, 0, '2026-01-09', '2026-11-01 19:22:13.827912+00'),
('INS-NLR-01', 'csrinivas', 'csrinivas@neer', 'C. Srinivasulu Reddy', '+91 94415 11501', 'c.srinivas@water.ap.gov.in', 'Sri Potti Sriramulu Nellore', 'Nellore Rural', 'NO-NLR-01', 'Telugu/English', 'Active', 'TDS-NLR-001', '2026-04-13', 4, 0, '2025-10-18', '2026-11-01 19:22:13.827912+00'),
('INS-NLR-02', 'mvenugopal', 'mvenugopal@neer', 'M. Venugopal Reddy', '+91 94415 11502', 'm.venugopal@water.ap.gov.in', 'Sri Potti Sriramulu Nellore', 'Kavali', 'NO-NLR-01', 'Telugu', 'Active', 'TDS-NLR-002', '2026-03-25', 2, 0, '2025-12-04', '2026-11-01 19:22:13.827912+00'),
('INS-NTR-01', 'chnarayana', 'chnarayana@neer', 'Ch. Venkata Narayana', '+91 94410 11001', 'ch.narayana@water.ap.gov.in', 'NTR', 'Vijayawada Urban', 'NO-NTR-01', 'Telugu/English', 'Active', 'TDS-NTR-001', '2026-04-14', 5, 0, '2025-10-10', '2026-11-01 19:22:13.827912+00'),
('INS-NTR-02', 'ksriman', 'ksriman@neer', 'K. Srimannarayana', '+91 94410 11002', 'k.sriman@water.ap.gov.in', 'NTR', 'Mylavaram', 'NO-NTR-01', 'Telugu', 'Active', 'TDS-NTR-002', '2026-03-28', 2, 0, '2025-11-25', '2026-11-01 19:22:13.827912+00'),
('INS-PLN-01', 'bvenkatreddy', 'bvenkatreddy@neer', 'B. Venkata Ramana Reddy', '+91 94413 11301', 'b.venkatreddy@water.ap.gov.in', 'Palnadu', 'Narasaraopet', 'NO-PLN-01', 'Telugu/English', 'Active', 'TDS-PLN-001', '2026-04-09', 3, 0, '2025-11-08', '2026-11-01 19:22:13.827912+00'),
('INS-PLN-02', 'tmalleswar', 'tmalleswar@neer', 'T. Nagamalleswara Rao', '+91 94413 11302', 't.malleswar@water.ap.gov.in', 'Palnadu', 'Sattenapalle', 'NO-PLN-01', 'Telugu', 'Active', 'TDS-PLN-002', '2026-03-21', 2, 0, '2025-12-16', '2026-11-01 19:22:13.827912+00'),
('INS-PRK-01', 'psubbareddy', 'psubbareddy@neer', 'P. Subba Reddy', '+91 94414 11401', 'p.subbareddy@water.ap.gov.in', 'Prakasam', 'Ongole', 'NO-PRK-01', 'Telugu/English', 'Active', 'TDS-PRK-001', '2026-04-11', 4, 0, '2025-10-28', '2026-11-01 19:22:13.827912+00'),
('INS-PRK-02', 'gmadhureddy', 'gmadhureddy@neer', 'G. Madhusudhan Reddy', '+91 94414 11402', 'g.madhureddy@water.ap.gov.in', 'Prakasam', 'Markapur', 'NO-PRK-01', 'Telugu', 'Active', 'TDS-PRK-002', '2026-03-27', 2, 0, '2025-11-24', '2026-11-01 19:22:13.827912+00'),
('INS-SRK-01', 'pjanardhan', 'pjanardhan@neer', 'P. Janardhana Rao', '+91 94401 10101', 'p.janardhan@water.ap.gov.in', 'Srikakulam', 'Srikakulam', 'NO-SRK-01', 'Telugu/English', 'Active', 'TDS-SRK-001', '2026-04-10', 3, 0, '2025-11-15', '2026-11-01 19:13:01.678228+00'),
('INS-SRK-02', 'klakshminarayana', 'klakshminarayana@neer', 'K. Lakshmi Narayana', '+91 94401 10102', 'k.narayana@water.ap.gov.in', 'Srikakulam', 'Amadalavalasa', 'NO-SRK-01', 'Telugu', 'Active', 'TDS-SRK-002', '2026-03-25', 2, 0, '2025-12-01', '2026-11-01 19:13:01.678228+00'),
('INS-SRK-03', 'bapparao', 'bapparao@neer', 'B. Appa Rao', '+91 94401 10103', 'b.apparao@water.ap.gov.in', 'Srikakulam', 'Narasannapeta', 'NO-SRK-01', 'Telugu/Odia', 'Active', 'TDS-SRK-003', '2026-04-02', 1, 0, '2026-01-10', '2026-11-01 19:22:13.827912+00'),
('INS-SSS-01', 'knarayana', 'knarayana@neer', 'K. Narayana Swamy', '+91 94419 11901', 'k.narayana@water.ap.gov.in', 'Sri Sathya Sai', 'Puttaparthi', 'NO-SSS-01', 'Telugu/English', 'Active', 'TDS-SSS-001', '2026-04-06', 2, 0, '2025-11-16', '2026-11-01 19:22:13.827912+00'),
('INS-SSS-02', 'schandra', 'schandra@neer', 'S. Chandrasekhar Reddy', '+91 94419 11902', 's.chandra@water.ap.gov.in', 'Sri Sathya Sai', 'Dharmavaram', 'NO-SSS-01', 'Telugu/Kannada', 'Active', 'TDS-SSS-002', '2026-03-23', 1, 0, '2025-12-14', '2026-11-01 19:22:13.827912+00'),
('INS-TPT-01', 'pbalaji', 'pbalaji@neer', 'P. Balaji Prasad', '+91 94422 12201', 'p.balaji@water.ap.gov.in', 'Tirupati', 'Srikalahasti', 'NO-TPT-01', 'Telugu/Tamil/English', 'Active', 'TDS-TPT-001', '2026-04-13', 4, 0, '2025-10-14', '2026-11-01 19:22:13.827912+00'),
('INS-TPT-02', 'tmuni', 'tmuni@neer', 'T. Munirathnam', '+91 94422 12202', 't.muni@water.ap.gov.in', 'Tirupati', 'Chandragiri', 'NO-TPT-01', 'Telugu', 'Active', 'TDS-TPT-002', '2026-03-24', 2, 0, '2025-11-20', '2026-11-01 19:22:13.827912+00'),
('INS-VSK-01', 'svenkat', 'svenkat@neer', 'S. Venkateswara Rao', '+91 94402 10201', 's.venkat@water.ap.gov.in', 'Visakhapatnam', 'Gajuwaka', 'NO-VSK-01', 'Telugu/English', 'Active', 'TDS-VSK-001', '2026-04-11', 4, 0, '2025-11-10', '2026-11-01 19:13:01.678228+00'),
('INS-VSK-02', 'dpadma', 'dpadma@neer', 'D. Padmavathi', '+91 94402 10202', 'd.padma@water.ap.gov.in', 'Visakhapatnam', 'Anandapuram', 'NO-VSK-01', 'Telugu/Hindi', 'Active', 'TDS-VSK-002', '2026-03-20', 2, 0, '2025-11-28', '2026-11-01 19:13:01.678228+00'),
('INS-VSK-03', 'mkishore', 'mkishore@neer', 'M. Kishore Kumar', '+91 94406 77891', 'm.kishore@water.ap.gov.in', 'Visakhapatnam', 'Bheemunipatnam', 'NO-VSK-01', 'Telugu/English', 'Active', 'TDS-VSK-003', '2026-04-08', 2, 0, '2026-01-05', '2026-11-01 19:22:13.827912+00'),
('INS-WGD-01', 'sramachandra', 'sramachandra@neer', 'S. Ramachandra Murthy', '+91 94407 10701', 's.ramachandra@water.ap.gov.in', 'West Godavari', 'Bhimavaram', 'NO-WGD-01', 'Telugu/English', 'Active', 'TDS-WGD-001', '2026-04-11', 4, 0, '2025-10-20', '2026-11-01 19:22:13.827912+00'),
('INS-WGD-02', 'dratnam', 'dratnam@neer', 'D. Venkata Ratnam', '+91 94407 10702', 'd.ratnam@water.ap.gov.in', 'West Godavari', 'Tanuku', 'NO-WGD-01', 'Telugu', 'Active', 'TDS-WGD-002', '2026-03-29', 2, 0, '2025-12-05', '2026-11-01 19:22:13.827912+00')
ON CONFLICT (inspector_id) DO UPDATE SET
  username = COALESCE(NULLIF(public.field_inspectors.username, ''), EXCLUDED.username),
  password = COALESCE(NULLIF(public.field_inspectors.password, ''), EXCLUDED.password);

-- Populate default username & <username>@neer password for any other custom rows already in DB
UPDATE public.field_inspectors
SET username = COALESCE(
  NULLIF(username, ''),
  lower(regexp_replace(inspector_id, '[^a-z0-9]', '', 'g'))
)
WHERE username IS NULL OR username = '';

UPDATE public.field_inspectors
SET password = username || '@neer'
WHERE (password IS NULL OR password = '') AND username IS NOT NULL AND username <> '';

CREATE UNIQUE INDEX IF NOT EXISTS idx_field_inspectors_username
  ON public.field_inspectors (lower(username))
  WHERE username IS NOT NULL;
