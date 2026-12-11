-- ==============================================================================
-- NIR-IKSHAN: DISTRICT NODAL OFFICERS TABLE & SEED (ALL 26 DISTRICTS)
-- ==============================================================================
-- Run this in Supabase Dashboard -> SQL Editor -> RUN.
-- Creates public.nodal_officers with username & password (<username>@neer).
-- Example: username = 'pintu', password = 'pintu@neer'
-- ==============================================================================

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
CREATE POLICY "Public can view nodal officers"
ON public.nodal_officers FOR SELECT
USING (true);

DROP POLICY IF EXISTS "Public can manage nodal officers" ON public.nodal_officers;
CREATE POLICY "Public can manage nodal officers"
ON public.nodal_officers FOR ALL
USING (true)
WITH CHECK (true);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'nodal_officers'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.nodal_officers;
  END IF;
END $$;

-- Seed all 26 Andhra Pradesh District Nodal Officers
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
