-- ==============================================================================
-- NIR-IKSHAN: ACTION WORKERS AUTHENTICATION COLUMNS & SEED (ALL 26 DISTRICTS)
-- ==============================================================================
-- Run this in Supabase Dashboard -> SQL Editor -> RUN.
-- Adds username & password (<username>@neer) columns to public.action_workers
-- without overwriting your existing Supabase rows or custom edits.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.action_workers (
  worker_id TEXT PRIMARY KEY,
  username TEXT UNIQUE,
  password TEXT,
  name_or_crew TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'Crew',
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
ALTER TABLE public.action_workers ADD COLUMN IF NOT EXISTS nodal_officer_id TEXT DEFAULT 'NO-VZM-01';

CREATE INDEX IF NOT EXISTS idx_action_workers_district
  ON public.action_workers (district);

ALTER TABLE public.action_workers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view action workers" ON public.action_workers;
CREATE POLICY "Public can view action workers"
ON public.action_workers FOR SELECT
USING (true);

DROP POLICY IF EXISTS "Public can manage action workers" ON public.action_workers;
CREATE POLICY "Public can manage action workers"
ON public.action_workers FOR ALL
USING (true)
WITH CHECK (true);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'action_workers'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.action_workers;
  END IF;
END $$;

INSERT INTO public.action_workers (
  worker_id, username, password, name_or_crew, type, contact_person, phone, skills, service_areas, district, nodal_officer_id, availability, languages, status, open_tasks, tasks_declined, no_response, added_on
) VALUES
('MW-SRK-01', 'pappalaraju', 'pappalaraju@neer', 'Vamsadhara Earthworks Crew', 'Crew', 'P. Appala Raju', '+91 94901 20101', 'waste cleaning/desilting, heavy excavation', 'Tekkali/Narasannapeta', 'Srikakulam', 'NO-SRK-01', 'Available', 'Telugu', 'Active', 2, 0, 0, '2025-11-10'),
('MW-SRK-02', 'kdhanunjayarao', 'kdhanunjayarao@neer', 'Er. K. Dhanunjaya Rao', 'Engineer', 'K. Dhanunjaya Rao', '+91 94901 20102', 'structural repair/reinforcing, spillway masonry', 'Srikakulam/Amadalavalasa', 'Srikakulam', 'NO-SRK-01', 'Available', 'Telugu/English', 'Active', 1, 0, 0, '2025-11-20'),
('MW-SRK-03', 'gjagannadham', 'gjagannadham@neer', 'Nagavali Coastal Desilting Co.', 'Contractor', 'G. Jagannadham', '+91 94901 20103', 'desilting,bund repair,stone pitching', 'Gara/Polaki', 'Srikakulam', 'NO-SRK-01', 'Busy', 'Telugu', 'Active', 3, 1, 0, '2025-10-25'),
('MW-SRK-04', 'bvarahalu', 'bvarahalu@neer', 'Srikakulam Sanitation Taskforce', 'Crew', 'B. Varahalu', '+91 94901 20104', 'waste cleaning,plastic removal,weed dredging', 'Palasa/Sompeta', 'Srikakulam', 'NO-SRK-01', 'Available', 'Telugu/Odia', 'Active', 1, 0, 0, '2025-12-15'),
('MW-SRK-05', 'tlatchanna', 'tlatchanna@neer', 'T. Latchanna', 'Individual', 'T. Latchanna', '+91 94901 20105', 'plumbing/structural repair, valve greasing', 'Srikakulam', 'Srikakulam', 'NO-SRK-01', 'Available', 'Telugu', 'Active', 0, 0, 0, '2026-01-05'),
('MW-008', 'gangulu', 'gangulu@neer', 'Hill Area Cleaners', 'Crew', 'Gangulu', '+91 90000 20008', 'waste cleaning', 'Parvathipuram;Salur', 'Parvathipuram Manyam', 'NO-PVM-01', 'Available', 'Telugu', 'Active', 1, 0, 0, '2025-12-10'),
('MW-009', 'sureshbabu', 'sureshbabu@neer', 'Eng. Suresh Babu', 'Engineer', 'Suresh Babu', '+91 90000 20009', 'structural repair;desilting', 'Parvathipuram;Palakonda;Salur', 'Parvathipuram Manyam', 'NO-PVM-01', 'Busy', 'Telugu;English;Hindi', 'Active', 4, 0, 0, '2025-12-18'),
('MW-010', 'dhanalakshmi', 'dhanalakshmi@neer', 'Palakonda Works Co', 'Contractor', 'Dhana Lakshmi', '+91 90000 20010', 'fencing;plumbing;waste cleaning', 'Palakonda', 'Parvathipuram Manyam', 'NO-PVM-01', 'Available', 'Telugu', 'Active', 0, 1, 2, '2026-02-20'),
('MW-011', 'rajesh', 'rajesh@neer', 'Rajesh', 'Individual', 'Rajesh', '+91 90000 20011', 'waste cleaning;fencing', 'Salur', 'Parvathipuram Manyam', 'NO-PVM-01', 'Available', 'Telugu', 'Inactive', 0, 0, 0, '2026-03-01'),
('MW-012', 'kondalarao', 'kondalarao@neer', 'Seethampeta Rapid Crew', 'Crew', 'Kondala Rao', '+91 90000 20012', 'desilting;waste cleaning;structural repair', 'Parvathipuram;Palakonda', 'Parvathipuram Manyam', 'NO-PVM-01', 'Available', 'Telugu;English', 'Active', 1, 3, 0, '2026-03-12'),
('wrk-vzm-01', 'tvenkataramana', 'tvenkataramana@neer', 'Er. T. Venkata Ramana', 'Engineer', 'Er. T. Venkata Ramana', '+91 94402 33445', 'desilting;heavy earthmoving;sluice gate repair;weir channel clearing', 'Bhogapuram;Denkada;Bobbili;Vizianagaram', 'Vizianagaram', 'NO-VZM-01', 'Available', 'Telugu;English', 'Active', 2, 0, 0, '2025-11-10'),
('MW-001', 'ramunaidu', 'ramunaidu@neer', 'Sri Sai Cleaning Crew', 'Crew', 'Ramu Naidu', '+91 90000 20001', 'waste cleaning;desilting', 'Vizianagaram;Kothavalasa', 'Vizianagaram', 'NO-VZM-01', 'Available', 'Telugu', 'Active', 1, 0, 0, '2025-11-10'),
('MW-002', 'appalaraju', 'appalaraju@neer', 'Appalaraju', 'Individual', 'Appalaraju', '+91 90000 20002', 'waste cleaning', 'Bobbili', 'Vizianagaram', 'NO-VZM-01', 'Available', 'Telugu', 'Active', 2, 1, 0, '2025-11-12'),
('MW-003', 'satyaprasad', 'satyaprasad@neer', 'Godavari Earthworks', 'Contractor', 'Satya Prasad', '+91 90000 20003', 'desilting;structural repair;fencing', 'Bobbili;Cheepurupalli;Gajapathinagaram', 'Vizianagaram', 'NO-VZM-01', 'Busy', 'Telugu;English', 'Active', 1, 0, 1, '2025-11-20'),
('MW-004', 'padmavathirao', 'padmavathirao@neer', 'Eng. Padmavathi Rao', 'Engineer', 'Padmavathi Rao', '+91 90000 20004', 'structural repair;plumbing', 'Vizianagaram;Nellimarla;Srungavarapukota', 'Vizianagaram', 'NO-VZM-01', 'Available', 'Telugu;English', 'Active', 1, 0, 0, '2025-12-05'),
('MW-005', 'narayanamurthy', 'narayanamurthy@neer', 'Tirumala Fencing Team', 'Crew', 'Narayana Murthy', '+91 90000 20005', 'fencing', 'Gajapathinagaram;Cheepurupalli', 'Vizianagaram', 'NO-VZM-01', 'Available', 'Telugu', 'Active', 0, 0, 0, '2026-01-08'),
('MW-006', 'bhaskarrao', 'bhaskarrao@neer', 'Bhaskar Rao', 'Individual', 'Bhaskar Rao', '+91 90000 20006', 'plumbing;structural repair', 'Kothavalasa;Vizianagaram', 'Vizianagaram', 'NO-VZM-01', 'On leave', 'Telugu;Hindi', 'Active', 0, 0, 0, '2026-01-15'),
('MW-007', 'chandrasekhar', 'chandrasekhar@neer', 'Nagavali Desilting Services', 'Contractor', 'Chandra Sekhar', '+91 90000 20007', 'desilting;waste cleaning', 'Nellimarla;Srungavarapukota;Vizianagaram', 'Vizianagaram', 'NO-VZM-01', 'Available', 'Telugu;English', 'Active', 2, 2, 1, '2026-02-02'),
('MW-VSK-01', 'kvsatyanarayana', 'kvsatyanarayana@neer', 'GVMC Eco-Restoration Taskforce', 'Crew', 'K. V. Satyanarayana', '+91 94407 20201', 'floating trash skimmer, plastic dredging', 'Visakhapatnam Urban/Gajuwaka', 'Visakhapatnam', 'NO-VSK-01', 'Available', 'Telugu/English', 'Active', 3, 0, 0, '2025-10-12'),
('MW-VSK-02', 'pramachandrarao', 'pramachandrarao@neer', 'Er. P. Ramachandra Rao', 'Engineer', 'P. Ramachandra Rao', '+91 94407 20202', 'dam masonry sluice repairs, concrete grouting', 'Pendurthi/Anandapuram', 'Visakhapatnam', 'NO-VSK-01', 'Available', 'Telugu/English', 'Active', 2, 0, 0, '2025-11-05'),
('MW-VSK-03', 'bjagannadhareddy', 'bjagannadhareddy@neer', 'Coastal Marina Earthmovers', 'Contractor', 'B. Jagannadha Reddy', '+91 94407 20203', 'hydraulic excavator, heavy sediment removal', 'Bheemunipatnam/Padmanabham', 'Visakhapatnam', 'NO-VSK-01', 'Busy', 'Telugu', 'Active', 4, 0, 0, '2025-11-18'),
('MW-VSK-04', 'chvenkatarao', 'chvenkatarao@neer', 'Gosthani Channel Cleaners', 'Crew', 'Ch. Venkata Rao', '+91 94407 20204', 'canal unchoking, aquatic weed harvester', 'Anandapuram/Pendurthi', 'Visakhapatnam', 'NO-VSK-01', 'Available', 'Telugu', 'Active', 1, 0, 0, '2025-12-08'),
('MW-VSK-05', 'skoteswararaovsk', 'skoteswararaovsk@neer', 'S. Koteswara Rao', 'Individual', 'S. Koteswara Rao', '+91 94407 20205', 'high-pressure suction jetting, pipe plumbing', 'Visakhapatnam Urban', 'Visakhapatnam', 'NO-VSK-01', 'Available', 'Telugu/Hindi', 'Active', 0, 0, 0, '2026-01-20'),
('MW-ASR-01', 'gpandudora', 'gpandudora@neer', 'Agency Hills Water Squad', 'Crew', 'G. Pandu Dora', '+91 94902 20301', 'mountain check-dam clearing, boulder clearing', 'Paderu/Araku Valley', 'Alluri Sitharama Raju', 'NO-ASR-01', 'Available', 'Telugu/Adivasi', 'Active', 2, 0, 0, '2025-10-18'),
('MW-ASR-02', 'vdharmarao', 'vdharmarao@neer', 'Er. V. Dharma Rao', 'Engineer', 'V. Dharma Rao', '+91 94902 20302', 'gravity feeder repair, spring shed rehabilitation', 'Araku Valley/Ananthagiri', 'Alluri Sitharama Raju', 'NO-ASR-01', 'Available', 'Telugu/English', 'Active', 1, 0, 0, '2025-11-14'),
('MW-ASR-03', 'ksomanna', 'ksomanna@neer', 'Eastern Ghats Earthmovers', 'Contractor', 'K. Somanna', '+91 94902 20303', 'hill trench excavation, check-dam desilting', 'Chintapalli/Rampachodavaram', 'Alluri Sitharama Raju', 'NO-ASR-01', 'Busy', 'Telugu', 'Active', 3, 0, 0, '2025-11-28'),
('MW-ASR-04', 'mkondalrao', 'mkondalrao@neer', 'Rampachodavaram Forest Stream Squad', 'Crew', 'M. Kondal Rao', '+91 94902 20304', 'debris extraction, filter bed replacement', 'Maredumilli/Addateegala', 'Alluri Sitharama Raju', 'NO-ASR-01', 'Available', 'Telugu', 'Active', 1, 0, 0, '2025-12-10'),
('MW-ASR-05', 'bchinnadora', 'bchinnadora@neer', 'B. Chinna Dora', 'Individual', 'B. Chinna Dora', '+91 94902 20305', 'pipe masonry, check-dam shutter sealing', 'Paderu', 'Alluri Sitharama Raju', 'NO-ASR-01', 'Available', 'Telugu', 'Active', 0, 0, 0, '2026-01-15'),
('MW-AKP-01', 'chkrishnamurthy', 'chkrishnamurthy@neer', 'Sarada River Basin Crew', 'Crew', 'Ch. Krishna Murthy', '+91 94903 20401', 'weir desilting, sugarcane runoff filtration', 'Chodavaram/Kasimkota', 'Anakapalli', 'NO-AKP-01', 'Available', 'Telugu', 'Active', 2, 0, 0, '2025-10-20'),
('MW-AKP-02', 'bappalanaidu', 'bappalanaidu@neer', 'Er. B. Appala Naidu', 'Engineer', 'B. Appala Naidu', '+91 94903 20402', 'culvert masonry repair, industrial canal sluice repair', 'Parawada/Atchutapuram', 'Anakapalli', 'NO-AKP-01', 'Available', 'Telugu/English', 'Active', 2, 0, 0, '2025-11-12'),
('MW-AKP-03', 'ksominaidu', 'ksominaidu@neer', 'Anakapalli Industrial Earthworks', 'Contractor', 'K. Somi Naidu', '+91 94903 20403', 'heavy excavator, pond deepening, bund stone lining', 'Elamanchili/Nakkapalli', 'Anakapalli', 'NO-AKP-01', 'Busy', 'Telugu', 'Active', 3, 0, 0, '2025-11-25'),
('MW-AKP-04', 'pdemudu', 'pdemudu@neer', 'Payakaraopeta Coastal Drainage Unit', 'Crew', 'P. Demudu', '+91 94903 20404', 'drain de-choking, sand silt barrier flushing', 'Payakaraopeta/S.Rayavaram', 'Anakapalli', 'NO-AKP-01', 'Available', 'Telugu', 'Active', 1, 0, 0, '2025-12-18'),
('MW-AKP-05', 'msanyasirao', 'msanyasirao@neer', 'M. Sanyasi Rao', 'Individual', 'M. Sanyasi Rao', '+91 94903 20405', 'sluice gear alignment, rubber flange maintenance', 'Anakapalli Urban', 'Anakapalli', 'NO-AKP-01', 'Available', 'Telugu', 'Active', 0, 0, 0, '2026-01-10'),
('MW-KKD-01', 'pveerabhadrarao', 'pveerabhadrarao@neer', 'Godavari Delta Desilting Crew', 'Crew', 'P. Veerabhadra Rao', '+91 94904 20501', 'hydraulic canal dredging, mangrove sluice maintenance', 'Samalkota/Kakinada Rural', 'Kakinada', 'NO-KKD-01', 'Available', 'Telugu', 'Active', 2, 0, 0, '2025-11-20'),
('MW-KKD-02', 'ksuryanarayana', 'ksuryanarayana@neer', 'Er. K. Suryanarayana', 'Engineer', 'K. Suryanarayana', '+91 94904 20502', 'saltwater regulator repair, concrete shutter grouting', 'Pithapuram/Kakinada Urban', 'Kakinada', 'NO-KKD-01', 'Available', 'Telugu/English', 'Active', 1, 0, 0, '2025-11-20'),
('MW-KKD-03', 'msubrahmanyam', 'msubrahmanyam@neer', 'Kakinada Coastline Marine Works', 'Contractor', 'M. Subrahmanyam', '+91 94904 20503', 'heavy dragline excavation, revetment stone packing', 'Kakinada Port/Thallarevu', 'Kakinada', 'NO-KKD-01', 'Busy', 'Telugu', 'Active', 3, 0, 0, '2025-11-20'),
('MW-KKD-04', 'bnageswararao', 'bnageswararao@neer', 'Samalkota Drainage Squad', 'Crew', 'B. Nageswara Rao', '+91 94904 20504', 'weed dredging, plastic barrier installation', 'Samalkota/Peddapuram', 'Kakinada', 'NO-KKD-01', 'Available', 'Telugu', 'Active', 1, 0, 0, '2025-11-20'),
('MW-KKD-05', 'tvenkanna', 'tvenkanna@neer', 'T. Venkanna', 'Individual', 'T. Venkanna', '+91 94904 20505', 'canal check-gate lubrication, pump packing', 'Kakinada Rural', 'Kakinada', 'NO-KKD-01', 'Available', 'Telugu', 'Active', 0, 0, 0, '2025-11-20'),
('MW-EGD-01', 'vrambabu', 'vrambabu@neer', 'Rajahmundry Barrage Maintenance Squad', 'Crew', 'V. Rambabu', '+91 94905 20601', 'sluice gate hydraulic servicing, silt flushing', 'Rajahmundry Rural/Kateru', 'East Godavari', 'NO-EGD-01', 'Available', 'Telugu/English', 'Active', 3, 0, 0, '2025-11-20'),
('MW-EGD-02', 'ysatyanarayana', 'ysatyanarayana@neer', 'Er. Y. Satya Narayana', 'Engineer', 'Y. Satya Narayana', '+91 94905 20602', 'embankment stability testing, barrage telemetry repair', 'Kovvur/Rajahmundry Urban', 'East Godavari', 'NO-EGD-01', 'Available', 'Telugu/English', 'Active', 1, 0, 0, '2025-11-20'),
('MW-EGD-03', 'gvenkateswararao', 'gvenkateswararao@neer', 'Akhanda Godavari Earthmovers', 'Contractor', 'G. Venkateswara Rao', '+91 94905 20603', 'amphibious excavator desilting, rip-rap protection', 'Korukonda/Rajanagaram', 'East Godavari', 'NO-EGD-01', 'Busy', 'Telugu', 'Active', 4, 0, 0, '2025-11-20'),
('MW-EGD-04', 'kapparaoegd', 'kapparaoegd@neer', 'Godavari Green Canal Team', 'Crew', 'K. Appa Rao', '+91 94905 20604', 'water hyacinth clearing, drainage canal scouring', 'Gokavaram/Seethanagaram', 'East Godavari', 'NO-EGD-01', 'Available', 'Telugu', 'Active', 2, 0, 0, '2025-11-20'),
('MW-EGD-05', 'psubbarao', 'psubbarao@neer', 'P. Subba Rao', 'Individual', 'P. Subba Rao', '+91 94905 20605', 'inflow sensor calibration, wire rope hoist repair', 'Rajahmundry Rural', 'East Godavari', 'NO-EGD-01', 'Available', 'Telugu', 'Active', 0, 0, 0, '2025-11-20'),
('MW-KNM-01', 'chbulliabbayi', 'chbulliabbayi@neer', 'Konaseema Island Canals Squad', 'Crew', 'Ch. Bulli Abbayi', '+91 94906 20701', 'coconut frond extraction, aquatic weed harvesting', 'Amalapuram/Ravulapalem', 'Dr. B.R. Ambedkar Konaseema', 'NO-KNM-01', 'Available', 'Telugu', 'Active', 2, 0, 0, '2025-11-20'),
('MW-KNM-02', 'kvenkataramana', 'kvenkataramana@neer', 'Er. K. Venkata Ramana', 'Engineer', 'K. Venkata Ramana', '+91 94906 20702', 'tidal lock gate repair, saltwater intrusion barriers', 'Razole/Mummidivaram', 'Dr. B.R. Ambedkar Konaseema', 'NO-KNM-01', 'Available', 'Telugu/English', 'Active', 2, 0, 0, '2025-11-20'),
('MW-KNM-03', 'msomaraju', 'msomaraju@neer', 'Delta Coastal Marine Drainage Ltd.', 'Contractor', 'M. Somaraju', '+91 94906 20703', 'pontoons with backhoe, sea outlet clearance', 'Allavaram/Uppalaguptam', 'Dr. B.R. Ambedkar Konaseema', 'NO-KNM-01', 'Busy', 'Telugu', 'Active', 3, 0, 0, '2025-11-20'),
('MW-KNM-04', 'bsatyanarayana', 'bsatyanarayana@neer', 'Vashista Godavari De-choking Team', 'Crew', 'B. Satyanarayana', '+91 94906 20704', 'drainage outfall cleaning, culvert pipe flushing', 'Kothapeta/Atreyapuram', 'Dr. B.R. Ambedkar Konaseema', 'NO-KNM-01', 'Available', 'Telugu', 'Active', 1, 0, 0, '2025-11-20'),
('MW-KNM-05', 'dsuryanarayana', 'dsuryanarayana@neer', 'D. Suryanarayana', 'Individual', 'D. Suryanarayana', '+91 94906 20705', 'flap gate sealing, masonry pointing', 'Amalapuram', 'Dr. B.R. Ambedkar Konaseema', 'NO-KNM-01', 'Available', 'Telugu', 'Active', 0, 0, 0, '2025-11-20'),
('MW-WGD-01', 'kpattabhiramaiah', 'kpattabhiramaiah@neer', 'Tadepalligudem Aqua-Canal Squad', 'Crew', 'K. Pattabhi Ramaiah', '+91 94907 20801', 'aquaculture runoff desilting, channel bank leveling', 'Bhimavaram/Tanuku', 'West Godavari', 'NO-WGD-01', 'Available', 'Telugu', 'Active', 2, 0, 0, '2025-11-20'),
('MW-WGD-02', 'dsrinivasamurthy', 'dsrinivasamurthy@neer', 'Er. D. Srinivasa Murthy', 'Engineer', 'D. Srinivasa Murthy', '+91 94907 20802', 'hydraulic regulator overhauling, spillway slab lining', 'Palakollu/Narasapuram', 'West Godavari', 'NO-WGD-01', 'Available', 'Telugu/English', 'Active', 1, 0, 0, '2025-11-20'),
('MW-WGD-03', 'vkrishnamraju', 'vkrishnamraju@neer', 'Bhimavaram Delta Excavators', 'Contractor', 'V. Krishnam Raju', '+91 94907 20803', 'long boom excavator desilting, canal bund strengthening', 'Undi/Akividu', 'West Godavari', 'NO-WGD-01', 'Busy', 'Telugu', 'Active', 3, 0, 0, '2025-11-20'),
('MW-WGD-04', 'prangarao', 'prangarao@neer', 'Yenamadurru Drain Remediation Unit', 'Crew', 'P. Ranga Rao', '+91 94907 20804', 'industrial effluent channel dredging, biological filtering', 'Tanuku/Bhimavaram Urban', 'West Godavari', 'NO-WGD-01', 'Available', 'Telugu', 'Active', 1, 0, 0, '2025-11-20'),
('MW-WGD-05', 'bvenkanna', 'bvenkanna@neer', 'B. Venkanna', 'Individual', 'B. Venkanna', '+91 94907 20805', 'sluice gear wheel lubrication, water meter mounting', 'Bhimavaram', 'West Godavari', 'NO-WGD-01', 'Available', 'Telugu', 'Active', 0, 0, 0, '2025-11-20'),
('MW-ELR-01', 'gvenkateswarluelr', 'gvenkateswarluelr@neer', 'Kolleru Lake Eco-Clearance Team', 'Crew', 'G. Venkateswarlu', '+91 94908 20901', 'lake inlet unchoking, water hyacinth biomass disposal', 'Eluru Urban/Denduluru', 'Eluru', 'NO-ELR-01', 'Available', 'Telugu', 'Active', 3, 0, 0, '2025-11-20'),
('MW-ELR-02', 'mradhakrishna', 'mradhakrishna@neer', 'Er. M. Radha Krishna', 'Engineer', 'M. Radha Krishna', '+91 94908 20902', 'upland check-dam restoration, canal intake inspection', 'Jangareddygudem/Nuzvid', 'Eluru', 'NO-ELR-01', 'Available', 'Telugu/English', 'Active', 2, 0, 0, '2025-11-20'),
('MW-ELR-03', 'chramamohanarao', 'chramamohanarao@neer', 'Polavaram Right Canal Earthworks', 'Contractor', 'Ch. Rama Mohana Rao', '+91 94908 20903', 'heavy earth compaction, canal bed desilting', 'Chintalapudi/Kamavarapukota', 'Eluru', 'NO-ELR-01', 'Busy', 'Telugu', 'Active', 4, 0, 0, '2025-11-20'),
('MW-ELR-04', 'skoteswararao', 'skoteswararao@neer', 'Tammileru Basin Drainage Squad', 'Crew', 'S. Koteswara Rao', '+91 94908 20904', 'torrential silt removal, sandbag revetment', 'Eluru Rural/Pedapadu', 'Eluru', 'NO-ELR-01', 'Available', 'Telugu', 'Active', 1, 0, 0, '2025-11-20'),
('MW-ELR-05', 'kapparao', 'kapparao@neer', 'K. Appa Rao', 'Individual', 'K. Appa Rao', '+91 94908 20905', 'valve spindle straightening, borehole pipe fitting', 'Jangareddygudem', 'Eluru', 'NO-ELR-01', 'Available', 'Telugu', 'Active', 0, 0, 0, '2025-11-20'),
('MW-KRI-01', 'tsambasivarao', 'tsambasivarao@neer', 'Machilipatnam Coastal Sluice Unit', 'Crew', 'T. Sambasiva Rao', '+91 94909 21001', 'coastal check-gate de-rusting, sand bar dredging', 'Machilipatnam/Pedana', 'Krishna', 'NO-KRI-01', 'Available', 'Telugu', 'Active', 2, 0, 0, '2025-11-20'),
('MW-KRI-02', 'vlakshminarayana', 'vlakshminarayana@neer', 'Er. V. Lakshminarayana', 'Engineer', 'V. Lakshminarayana', '+91 94909 21002', 'delta canal bifurcation maintenance, discharge weir gating', 'Gudivada/Vuyyuru', 'Krishna', 'NO-KRI-01', 'Available', 'Telugu/English', 'Active', 1, 0, 0, '2025-11-20'),
('MW-KRI-03', 'praghavarao', 'praghavarao@neer', 'Krishna Delta Heavy Movers', 'Contractor', 'P. Raghava Rao', '+91 94909 21003', 'hydraulic cutter suction dredging, bund stone packing', 'Avanigadda/Nagayalanka', 'Krishna', 'NO-KRI-01', 'Busy', 'Telugu', 'Active', 3, 0, 0, '2025-11-20'),
('MW-KRI-04', 'dprasad', 'dprasad@neer', 'Ryves & Eluru Canal Cleaning Squad', 'Crew', 'D. Prasad', '+91 94909 21004', 'solid waste interception, mesh screen cleaning', 'Pamarru/Gudivada', 'Krishna', 'NO-KRI-01', 'Available', 'Telugu', 'Active', 1, 0, 0, '2025-11-20'),
('MW-KRI-05', 'yramarao', 'yramarao@neer', 'Y. Rama Rao', 'Individual', 'Y. Rama Rao', '+91 94909 21005', 'culvert seal replacement, water meter bracket repair', 'Machilipatnam', 'Krishna', 'NO-KRI-01', 'Available', 'Telugu', 'Active', 0, 0, 0, '2025-11-20'),
('MW-NTR-01', 'msrinivasareddy', 'msrinivasareddy@neer', 'Prakasam Barrage Inflow Taskforce', 'Crew', 'M. Srinivasa Reddy', '+91 94910 21101', 'high-volume sediment flushing, boom barrier clearing', 'Vijayawada Urban/Rural', 'NTR', 'NO-NTR-01', 'Available', 'Telugu/English', 'Active', 3, 0, 0, '2025-11-20'),
('MW-NTR-02', 'ksivaramakrishna', 'ksivaramakrishna@neer', 'Er. K. Sivaramakrishna', 'Engineer', 'K. Sivaramakrishna', '+91 94910 21102', 'hydraulic regulator sensors, automated gate actuators', 'Ibrahimpatnam/Mylavaram', 'NTR', 'NO-NTR-01', 'Available', 'Telugu/English', 'Active', 2, 0, 0, '2025-11-20'),
('MW-NTR-03', 'gvenkateswarlu', 'gvenkateswarlu@neer', 'Budameru Diversion Channel Earthworks', 'Contractor', 'G. Venkateswarlu', '+91 94910 21103', 'flood breach emergency response, heavy canal excavation', 'Kondapalli/G.Konduru', 'NTR', 'NO-NTR-01', 'Busy', 'Telugu', 'Active', 4, 0, 0, '2025-11-20'),
('MW-NTR-04', 'chanjaneyuluntr', 'chanjaneyuluntr@neer', 'Vijayawada City Canals Sanitation Crew', 'Crew', 'Ch. Anjaneyulu', '+91 94910 21104', 'floating trash barriers, urban storm drain de-choking', 'Vijayawada Central/East', 'NTR', 'NO-NTR-01', 'Available', 'Telugu', 'Active', 2, 0, 0, '2025-11-20'),
('MW-NTR-05', 'bvenkatesh', 'bvenkatesh@neer', 'B. Venkatesh', 'Individual', 'B. Venkatesh', '+91 94910 21105', 'submersible pump servicing, telemetric sensor brackets', 'Vijayawada Urban', 'NTR', 'NO-NTR-01', 'Available', 'Telugu', 'Active', 0, 0, 0, '2025-11-20'),
('MW-GNT-01', 'pvenkatasubbaiah', 'pvenkatasubbaiah@neer', 'Guntur Urban Drainage Rapid Squad', 'Crew', 'P. Venkata Subbaiah', '+91 94911 21201', 'stormwater channel desilting, culvert clearing', 'Guntur Urban/Tenali', 'Guntur', 'NO-GNT-01', 'Available', 'Telugu', 'Active', 2, 0, 0, '2025-11-20'),
('MW-GNT-02', 'bhanumareddy', 'bhanumareddy@neer', 'Er. B. Hanuma Reddy', 'Engineer', 'B. Hanuma Reddy', '+91 94911 21202', 'irrigation masonry maintenance, spillway crest repair', 'Mangalagiri/Tadikonda', 'Guntur', 'NO-GNT-01', 'Available', 'Telugu/English', 'Active', 1, 0, 0, '2025-11-20'),
('MW-GNT-03', 'ksambasivarao', 'ksambasivarao@neer', 'Krishna Western Delta Earthworks', 'Contractor', 'K. Sambasiva Rao', '+91 94911 21203', 'heavy dragline silt excavation, bund revetment', 'Prathipadu/Ponnur', 'Guntur', 'NO-GNT-01', 'Busy', 'Telugu', 'Active', 3, 0, 0, '2025-11-20'),
('MW-GNT-04', 'vnageswararao', 'vnageswararao@neer', 'Tenali Agricultural Canal Cleaning Team', 'Crew', 'V. Nageswara Rao', '+91 94911 21204', 'water hyacinth extraction, farm outlet de-weeding', 'Tenali/Chebrolu', 'Guntur', 'NO-GNT-01', 'Available', 'Telugu', 'Active', 1, 0, 0, '2025-11-20'),
('MW-GNT-05', 'msrinivasarao', 'msrinivasarao@neer', 'M. Srinivasa Rao', 'Individual', 'M. Srinivasa Rao', '+91 94911 21205', 'pipe valve greasing, level gauge calibration', 'Guntur Urban', 'Guntur', 'NO-GNT-01', 'Available', 'Telugu', 'Active', 0, 0, 0, '2025-11-20'),
('MW-BPT-01', 'chanjaneyulu', 'chanjaneyulu@neer', 'Bapatla Coastal Salinity Barrier Crew', 'Crew', 'Ch. Anjaneyulu', '+91 94912 21301', 'sea surge sand bunding, regulator clearing', 'Repalle/Bapatla Coastal', 'Bapatla', 'NO-BPT-01', 'Available', 'Telugu', 'Active', 2, 0, 0, '2025-11-20'),
('MW-BPT-02', 'psrinivasarao', 'psrinivasarao@neer', 'Er. P. Srinivasa Rao', 'Engineer', 'P. Srinivasa Rao', '+91 94912 21302', 'coastal outfall gate repair, salt-resistant masonry', 'Chirala/Vettapalem', 'Bapatla', 'NO-BPT-01', 'Available', 'Telugu/English', 'Active', 1, 0, 0, '2025-11-20'),
('MW-BPT-03', 'dveeraiah', 'dveeraiah@neer', 'Romperu Drain Earthworks Co.', 'Contractor', 'D. Veeraiah', '+91 94912 21303', 'swamp backhoe excavation, major drain desilting', 'Bapatla Rural/Karamchedu', 'Bapatla', 'NO-BPT-01', 'Busy', 'Telugu', 'Active', 3, 0, 0, '2025-11-20'),
('MW-BPT-04', 'ksubbarao', 'ksubbarao@neer', 'Chirala Marine Outfall Clearing Squad', 'Crew', 'K. Subba Rao', '+91 94912 21304', 'plastic fishing net removal, sand bar clearing', 'Chirala/Karlapalem', 'Bapatla', 'NO-BPT-01', 'Available', 'Telugu', 'Active', 1, 0, 0, '2025-11-20'),
('MW-BPT-05', 'bvenkateswarlubpt', 'bvenkateswarlubpt@neer', 'B. Venkateswarlu', 'Individual', 'B. Venkateswarlu', '+91 94912 21305', 'manual sluice screw threading, check-valve repair', 'Repalle', 'Bapatla', 'NO-BPT-01', 'Available', 'Telugu', 'Active', 0, 0, 0, '2025-11-20'),
('MW-PLN-01', 'vkotireddy', 'vkotireddy@neer', 'Nagarjuna Sagar Right Canal Squad', 'Crew', 'V. Kotireddy', '+91 94913 21401', 'rockfall debris clearing, high-discharge canal lining', 'Macherla/Rentachintala', 'Palnadu', 'NO-PLN-01', 'Available', 'Telugu', 'Active', 3, 0, 0, '2025-11-20'),
('MW-PLN-02', 'tvenkatareddy', 'tvenkatareddy@neer', 'Er. T. Venkata Reddy', 'Engineer', 'T. Venkata Reddy', '+91 94913 21402', 'tunnel intake structural repair, aqueduct inspection', 'Narasaraopet/Sattenapalle', 'Palnadu', 'NO-PLN-01', 'Available', 'Telugu/English', 'Active', 2, 0, 0, '2025-11-20'),
('MW-PLN-03', 'gbrahmaiah', 'gbrahmaiah@neer', 'Palnadu Hill Tract Excavators', 'Contractor', 'G. Brahmaiah', '+91 94913 21403', 'rock breaker excavator, tank bed desilting', 'Vinukonda/Gurazala', 'Palnadu', 'NO-PLN-01', 'Busy', 'Telugu', 'Active', 4, 0, 0, '2025-11-20'),
('MW-PLN-04', 'pguravaiah', 'pguravaiah@neer', 'Guntur Branch Canal Maintenance Team', 'Crew', 'P. Guravaiah', '+91 94913 21404', 'silt trap cleaning, masonry joint sealing', 'Sattenapalle/Pedakurapadu', 'Palnadu', 'NO-PLN-01', 'Available', 'Telugu', 'Active', 1, 0, 0, '2025-11-20'),
('MW-PLN-05', 'ksrinivasulu', 'ksrinivasulu@neer', 'K. Srinivasulu', 'Individual', 'K. Srinivasulu', '+91 94913 21405', 'shutter rubber seal fitting, manual winch maintenance', 'Narasaraopet', 'Palnadu', 'NO-PLN-01', 'Available', 'Telugu', 'Active', 0, 0, 0, '2025-11-20'),
('MW-PRK-01', 'mchennaiah', 'mchennaiah@neer', 'Gundlakamma Basin Desilting Unit', 'Crew', 'M. Chennaiah', '+91 94914 21501', 'riverbed silt extraction, check-dam clearing', 'Ongole/Markapur', 'Prakasam', 'NO-PRK-01', 'Available', 'Telugu', 'Active', 2, 0, 0, '2025-11-20'),
('MW-PRK-02', 'gsubbaramaiah', 'gsubbaramaiah@neer', 'Er. G. Subbaramaiah', 'Engineer', 'G. Subbaramaiah', '+91 94914 21502', 'weir crest masonry repair, reservoir sluice gate overhauling', 'Giddalur/Cumbum', 'Prakasam', 'NO-PRK-01', 'Available', 'Telugu/English', 'Active', 1, 0, 0, '2025-11-20'),
('MW-PRK-03', 'bvenkateswarlu', 'bvenkateswarlu@neer', 'Prakasam Drought Relief Earthmovers', 'Contractor', 'B. Venkateswarlu', '+91 94914 21503', 'deep recharge pond digging, bund rock pitching', 'Kanigiri/Podili', 'Prakasam', 'NO-PRK-01', 'Busy', 'Telugu', 'Active', 3, 0, 0, '2025-11-20'),
('MW-PRK-04', 'dramarao', 'dramarao@neer', 'Cumbum Historical Tank Restorers', 'Crew', 'D. Rama Rao', '+91 94914 21504', 'heritage weir stone clearing, weed eradication', 'Cumbum/Markapur Rural', 'Prakasam', 'NO-PRK-01', 'Available', 'Telugu', 'Active', 1, 0, 0, '2025-11-20'),
('MW-PRK-05', 'pvenkataiah', 'pvenkataiah@neer', 'P. Venkataiah', 'Individual', 'P. Venkataiah', '+91 94914 21505', 'well bore piping, check-dam spillway clearing', 'Ongole', 'Prakasam', 'NO-PRK-01', 'Available', 'Telugu', 'Active', 0, 0, 0, '2025-11-20'),
('MW-NLR-01', 'spenchalaiah', 'spenchalaiah@neer', 'Pennar River Basin Dredging Squad', 'Crew', 'S. Penchalaiah', '+91 94915 21601', 'river mouth sandbar clearing, flood bank patrolling', 'Nellore Rural/Kavali', 'SPSR Nellore', 'NO-NLR-01', 'Available', 'Telugu', 'Active', 3, 0, 0, '2025-11-20'),
('MW-NLR-02', 'cvenkateswarlu', 'cvenkateswarlu@neer', 'Er. C. Venkateswarlu', 'Engineer', 'C. Venkateswarlu', '+91 94915 21602', 'saltwater barrier repair, barrage gate calibration', 'Gudur/Sullurpeta', 'SPSR Nellore', 'NO-NLR-01', 'Available', 'Telugu/English', 'Active', 2, 0, 0, '2025-11-20'),
('MW-NLR-03', 'kraghunathareddy', 'kraghunathareddy@neer', 'Nellore Tank Restoration Contractors', 'Contractor', 'K. Raghunatha Reddy', '+91 94915 21603', 'heavy amphibious excavator, ayacut bund packing', 'Atmakur/Rapur', 'SPSR Nellore', 'NO-NLR-01', 'Busy', 'Telugu', 'Active', 4, 0, 0, '2025-11-20'),
('MW-NLR-04', 'psubbaramaiah', 'psubbaramaiah@neer', 'Kanigiri Reservoir Outfall Team', 'Crew', 'P. Subbaramaiah', '+91 94915 21604', 'feeder channel unchoking, plastic debris skimming', 'Kavali/Kovur', 'SPSR Nellore', 'NO-NLR-01', 'Available', 'Telugu', 'Active', 1, 0, 0, '2025-11-20'),
('MW-NLR-05', 'tsrinivasulu', 'tsrinivasulu@neer', 'T. Srinivasulu', 'Individual', 'T. Srinivasulu', '+91 94915 21605', 'irrigation sluice greasing, level transducer sensor bracket repair', 'Nellore Urban', 'SPSR Nellore', 'NO-NLR-01', 'Available', 'Telugu', 'Active', 0, 0, 0, '2025-11-20'),
('MW-KRN-01', 'bramudu', 'bramudu@neer', 'Tungabhadra Basin Remediation Crew', 'Crew', 'B. Ramudu', '+91 94916 21701', 'riverbed de-silting, stone apron strengthening', 'Kurnool Urban/Adoni', 'Kurnool', 'NO-KRN-01', 'Available', 'Telugu/Kannada', 'Active', 3, 0, 0, '2025-11-20'),
('MW-KRN-02', 'msomanna', 'msomanna@neer', 'Er. M. Somanna', 'Engineer', 'M. Somanna', '+91 94916 21702', 'aqueduct structural repair, KC canal regulator servicing', 'Yemmiganur/Mantralayam', 'Kurnool', 'NO-KRN-01', 'Available', 'Telugu/English', 'Active', 1, 0, 0, '2025-11-20'),
('MW-KRN-03', 'vthimmappa', 'vthimmappa@neer', 'Rayalaseema Heavy Earthmovers', 'Contractor', 'V. Thimmappa', '+91 94916 21703', 'hydraulic rock breakers, deep tank desilting', 'Pattikonda/Alur', 'Kurnool', 'NO-KRN-01', 'Busy', 'Telugu', 'Active', 4, 0, 0, '2025-11-20'),
('MW-KRN-04', 'ghussainappa', 'ghussainappa@neer', 'KC Canal Silt Extraction Team', 'Crew', 'G. Hussainappa', '+91 94916 21704', 'debris dragging, masonry weed clearing', 'Kurnool Rural/Gudur', 'Kurnool', 'NO-KRN-01', 'Available', 'Telugu/Urdu', 'Active', 2, 0, 0, '2025-11-20'),
('MW-KRN-05', 'kbasappa', 'kbasappa@neer', 'K. Basappa', 'Individual', 'K. Basappa', '+91 94916 21705', 'shutter chain hoisting, valve flange repair', 'Adoni', 'Kurnool', 'NO-KRN-01', 'Available', 'Telugu', 'Active', 0, 0, 0, '2025-11-20'),
('MW-NDL-01', 'dsivaramireddy', 'dsivaramireddy@neer', 'Kundur River Desilting Unit', 'Crew', 'D. Sivaramireddy', '+91 94917 21801', 'channel silt clearing, black soil bund compaction', 'Allagadda/Nandyal Urban', 'Nandyal', 'NO-NDL-01', 'Available', 'Telugu', 'Active', 2, 0, 0, '2025-11-20'),
('MW-NDL-02', 'schandrasekhar', 'schandrasekhar@neer', 'Er. S. Chandrasekhar', 'Engineer', 'S. Chandrasekhar', '+91 94917 21802', 'Srisailam Right Bank canal repair, intake structural inspection', 'Dhone/Banaganapalle', 'Nandyal', 'NO-NDL-01', 'Available', 'Telugu/English', 'Active', 2, 0, 0, '2025-11-20'),
('MW-NDL-03', 'pmaddileti', 'pmaddileti@neer', 'Nallamala Watershed Heavy Contractors', 'Contractor', 'P. Maddileti', '+91 94917 21803', 'forest stream weir desilting, check-dam repair', 'Atmakur/Srisailam', 'Nandyal', 'NO-NDL-01', 'Busy', 'Telugu', 'Active', 3, 0, 0, '2025-11-20'),
('MW-NDL-04', 'yvenkataramudu', 'yvenkataramudu@neer', 'Nandyal Urban Storm Channel Team', 'Crew', 'Y. Venkataramudu', '+91 94917 21804', 'plastic waste filtering, drainage unblocking', 'Nandyal Town/Panyam', 'Nandyal', 'NO-NDL-01', 'Available', 'Telugu', 'Active', 1, 0, 0, '2025-11-20'),
('MW-NDL-05', 'chpeddaiah', 'chpeddaiah@neer', 'Ch. Peddaiah', 'Individual', 'Ch. Peddaiah', '+91 94917 21805', 'sluice gear box oiling, check-dam shutter rubber lining', 'Allagadda', 'Nandyal', 'NO-NDL-01', 'Available', 'Telugu', 'Active', 0, 0, 0, '2025-11-20'),
('MW-ATP-01', 'kobulesu', 'kobulesu@neer', 'Pennar Drought Aquifer Squad', 'Crew', 'K. Obulesu', '+91 94918 21901', 'recharge shaft clearing, filter gravel replacement', 'Guntakal/Tadipatri', 'Anantapur', 'NO-ATP-01', 'Available', 'Telugu/Kannada', 'Active', 3, 0, 0, '2025-11-20'),
('MW-ATP-02', 'yramachandrareddy', 'yramachandrareddy@neer', 'Er. Y. Ramachandra Reddy', 'Engineer', 'Y. Ramachandra Reddy', '+91 94918 21902', 'HLC canal siphon repair, drop structure masonry', 'Ananthapuramu Rural/Uravakonda', 'Anantapur', 'NO-ATP-01', 'Available', 'Telugu/English', 'Active', 1, 0, 0, '2025-11-20'),
('MW-ATP-03', 'mgangappa', 'mgangappa@neer', 'Anantha Drought Mitigation Earthworks', 'Contractor', 'M. Gangappa', '+91 94918 21903', 'percolation tank deepening, heavy rock trenching', 'Singanamala/Kalyandurg', 'Anantapur', 'NO-ATP-01', 'Busy', 'Telugu', 'Active', 4, 0, 0, '2025-11-20'),
('MW-ATP-04', 'snagappa', 'snagappa@neer', 'Tadpatri Canal Cleaning Unit', 'Crew', 'S. Nagappa', '+91 94918 21904', 'sediment scooping, weeds dredging', 'Tadipatri/Yadiki', 'Anantapur', 'NO-ATP-01', 'Available', 'Telugu', 'Active', 1, 0, 0, '2025-11-20'),
('MW-ATP-05', 'bsanjeevappa', 'bsanjeevappa@neer', 'B. Sanjeevappa', 'Individual', 'B. Sanjeevappa', '+91 94918 21905', 'piezometer tube casing cleaning, borehole valve repair', 'Ananthapuramu Urban', 'Anantapur', 'NO-ATP-01', 'Available', 'Telugu', 'Active', 0, 0, 0, '2025-11-20'),
('MW-SSS-01', 'bvenkataramana', 'bvenkataramana@neer', 'Chitravathi Basin Watershed Crew', 'Crew', 'B. Venkataramana', '+91 94919 22001', 'check-dam silt scooping, sand recharge bunding', 'Puttaparthi/Dharmavaram', 'Sri Sathya Sai', 'NO-SSS-01', 'Available', 'Telugu/Kannada', 'Active', 2, 0, 0, '2025-11-20'),
('MW-SSS-02', 'mlakshminarayana', 'mlakshminarayana@neer', 'Er. M. Lakshminarayana', 'Engineer', 'M. Lakshminarayana', '+91 94919 22002', 'groundwater recharge shaft structure, pipeline telemetry', 'Kadiri/Penukonda', 'Sri Sathya Sai', 'NO-SSS-01', 'Available', 'Telugu/English', 'Active', 1, 0, 0, '2025-11-20'),
('MW-SSS-03', 'knarasimhamurthy', 'knarasimhamurthy@neer', 'Puttaparthi Aquifer Restoration Co.', 'Contractor', 'K. Narasimha Murthy', '+91 94919 22003', 'deep tank desilting, rock check-dam construction', 'Bukkapatnam/Kothacheruvu', 'Sri Sathya Sai', 'NO-SSS-01', 'Busy', 'Telugu', 'Active', 3, 0, 0, '2025-11-20'),
('MW-SSS-04', 'chanjinappa', 'chanjinappa@neer', 'Dharmavaram Tank Maintenance Team', 'Crew', 'Ch. Anjinappa', '+91 94919 22004', 'water weed removal, feeder channel clearing', 'Dharmavaram/Mudigubba', 'Sri Sathya Sai', 'NO-SSS-01', 'Available', 'Telugu', 'Active', 1, 0, 0, '2025-11-20'),
('MW-SSS-05', 'phanumanthappa', 'phanumanthappa@neer', 'P. Hanumanthappa', 'Individual', 'P. Hanumanthappa', '+91 94919 22005', 'manual valve greasing, telemetry post mounting', 'Puttaparthi', 'Sri Sathya Sai', 'NO-SSS-01', 'Available', 'Telugu', 'Active', 0, 0, 0, '2025-11-20'),
('MW-KDP-01', 'csivaprasadreddy', 'csivaprasadreddy@neer', 'Mylavaram Dam Canal Squad', 'Crew', 'C. Sivaprasad Reddy', '+91 94920 22101', 'canal masonry desilting, culvert de-choking', 'Proddatur/Jammalamadugu', 'Y.S.R. (Kadapa)', 'NO-KDP-01', 'Available', 'Telugu', 'Active', 3, 0, 0, '2025-11-20'),
('MW-KDP-02', 'gramachandrareddy', 'gramachandrareddy@neer', 'Er. G. Ramachandra Reddy', 'Engineer', 'G. Ramachandra Reddy', '+91 94920 22102', 'hydraulic lift irrigation maintenance, spillway crack injection', 'Pulivendula/Vempalli', 'Y.S.R. (Kadapa)', 'NO-KDP-01', 'Available', 'Telugu/English', 'Active', 2, 0, 0, '2025-11-20'),
('MW-KDP-03', 'ynarayanareddy', 'ynarayanareddy@neer', 'Kadapa Basin Heavy Earthworks', 'Contractor', 'Y. Narayana Reddy', '+91 94920 22103', 'heavy ripper excavator, percolation pond digging', 'Kamalapuram/Yerraguntla', 'Y.S.R. (Kadapa)', 'NO-KDP-01', 'Busy', 'Telugu', 'Active', 4, 0, 0, '2025-11-20'),
('MW-KDP-04', 'pobulareddy', 'pobulareddy@neer', 'Bugga Vanka Restoration Unit', 'Crew', 'P. Obula Reddy', '+91 94920 22104', 'flood protection wall clearing, silt debris extraction', 'Kadapa Urban/Vallur', 'Y.S.R. (Kadapa)', 'NO-KDP-01', 'Available', 'Telugu', 'Active', 1, 0, 0, '2025-11-20'),
('MW-KDP-05', 'kchennareddy', 'kchennareddy@neer', 'K. Chenna Reddy', 'Individual', 'K. Chenna Reddy', '+91 94920 22105', 'sluice screw jack maintenance, pipe joint flange repair', 'Proddatur', 'Y.S.R. (Kadapa)', 'NO-KDP-01', 'Available', 'Telugu', 'Active', 0, 0, 0, '2025-11-20'),
('MW-ANM-01', 'knagaraju', 'knagaraju@neer', 'Bahuda River Basin Squad', 'Crew', 'K. Nagaraju', '+91 94921 22201', 'flash-flood weir clearing, check-dam desilting', 'Madanapalle/Rayachoti', 'Annamayya', 'NO-ANM-01', 'Available', 'Telugu', 'Active', 2, 0, 0, '2025-11-20'),
('MW-ANM-02', 'psurendranathreddy', 'psurendranathreddy@neer', 'Er. P. Surendranath Reddy', 'Engineer', 'P. Surendranath Reddy', '+91 94921 22202', 'spillway concrete restoration, gravity aqueduct repair', 'Rajampet/Pullampeta', 'Annamayya', 'NO-ANM-01', 'Available', 'Telugu/English', 'Active', 1, 0, 0, '2025-11-20'),
('MW-ANM-03', 'bsudhakar', 'bsudhakar@neer', 'Annamayya Watershed Earthworks Ltd.', 'Contractor', 'B. Sudhakar', '+91 94921 22203', 'deep excavator tank deepening, boulder bund pitching', 'Thamballapalle/Valmikipuram', 'Annamayya', 'NO-ANM-01', 'Busy', 'Telugu', 'Active', 3, 0, 0, '2025-11-20'),
('MW-ANM-04', 'mreddappa', 'mreddappa@neer', 'Pincha Project Rapid Response Team', 'Crew', 'M. Reddappa', '+91 94921 22204', 'breach prevention sandbagging, feeder ditch clearing', 'Rayachoti/Lakkireddipalli', 'Annamayya', 'NO-ANM-01', 'Available', 'Telugu', 'Active', 1, 0, 0, '2025-11-20'),
('MW-ANM-05', 'svenkatadri', 'svenkatadri@neer', 'S. Venkatadri', 'Individual', 'S. Venkatadri', '+91 94921 22205', 'valve spindle greasing, water monitoring post bracket fixing', 'Madanapalle', 'Annamayya', 'NO-ANM-01', 'Available', 'Telugu', 'Active', 0, 0, 0, '2025-11-20'),
('MW-TPT-01', 'tmunirathnam', 'tmunirathnam@neer', 'Swarnamukhi River Channel Taskforce', 'Crew', 'T. Munirathnam', '+91 94922 22301', 'temple tank inlet unchoking, sand bar silt flushing', 'Srikalahasti/Chandragiri', 'Tirupati', 'NO-TPT-01', 'Available', 'Telugu/Tamil', 'Active', 3, 0, 0, '2025-11-20'),
('MW-TPT-02', 'pbalajinaidu', 'pbalajinaidu@neer', 'Er. P. Balaji Naidu', 'Engineer', 'P. Balaji Naidu', '+91 94922 22302', 'pilgrim ghat sluice automation, reservoir bund grouting', 'Tirupati Urban/Tirumala Foothills', 'Tirupati', 'NO-TPT-01', 'Available', 'Telugu/English', 'Active', 2, 0, 0, '2025-11-20'),
('MW-TPT-03', 'kdoraswamynaidu', 'kdoraswamynaidu@neer', 'Tirupati Eco-Earthmovers', 'Contractor', 'K. Doraswamy Naidu', '+91 94922 22303', 'heavy hydraulic dredging, feeder channel excavation', 'Venkatagiri/Satyavedu', 'Tirupati', 'NO-TPT-01', 'Busy', 'Telugu', 'Active', 4, 0, 0, '2025-11-20'),
('MW-TPT-04', 'msubramanyam', 'msubramanyam@neer', 'Kalyani Dam Watershed Care Squad', 'Crew', 'M. Subramanyam', '+91 94922 22304', 'hill catchment debris clearing, filter bed gravel renewal', 'Chandragiri/Renigunta', 'Tirupati', 'NO-TPT-01', 'Available', 'Telugu', 'Active', 1, 0, 0, '2025-11-20'),
('MW-TPT-05', 'chchengalrayachetty', 'chchengalrayachetty@neer', 'Ch. Chengalraya Chetty', 'Individual', 'Ch. Chengalraya Chetty', '+91 94922 22305', 'submersible telemetry pump repairs, water gauge bracket alignment', 'Tirupati Urban', 'Tirupati', 'NO-TPT-01', 'Available', 'Telugu', 'Active', 0, 0, 0, '2025-11-20'),
('MW-CTR-01', 'dprabhakaranaidu', 'dprabhakaranaidu@neer', 'Palar Basin Watershed Unit', 'Crew', 'D. Prabhakara Naidu', '+91 94923 22401', 'check-dam silt removal, contour trench rehabilitation', 'Palamaner/Kuppam', 'Chittoor', 'NO-CTR-01', 'Available', 'Telugu/Tamil/Kannada', 'Active', 2, 0, 0, '2025-11-20'),
('MW-CTR-02', 'kchengalrayan', 'kchengalrayan@neer', 'Er. K. Chengalrayan', 'Engineer', 'K. Chengalrayan', '+91 94923 22402', 'inter-state river regulator masonry, spillway sill replacement', 'Chittoor Urban/Bangarupalem', 'Chittoor', 'NO-CTR-01', 'Available', 'Telugu/English', 'Active', 1, 0, 0, '2025-11-20'),
('MW-CTR-03', 'vgovindarajulu', 'vgovindarajulu@neer', 'Chittoor Border Earthmovers', 'Contractor', 'V. Govindarajulu', '+91 94923 22403', 'rock trench excavators, minor tank deepening', 'Nagari/Puttur', 'Chittoor', 'NO-CTR-01', 'Busy', 'Telugu', 'Active', 3, 0, 0, '2025-11-20'),
('MW-CTR-04', 'prajagopalnaidu', 'prajagopalnaidu@neer', 'Kuppam Micro-Basin Restoration Squad', 'Crew', 'P. Rajagopal Naidu', '+91 94923 22404', 'rainwater harvesting structure clearing, bio-fencing', 'Kuppam/Santhipuram', 'Chittoor', 'NO-CTR-01', 'Available', 'Telugu/Kannada', 'Active', 1, 0, 0, '2025-11-20'),
('MW-CTR-05', 'mdevarajulu', 'mdevarajulu@neer', 'M. Devarajulu', 'Individual', 'M. Devarajulu', '+91 94923 22405', 'check-dam stop-log maintenance, hand-pump repair', 'Palamaner', 'Chittoor', 'NO-CTR-01', 'Available', 'Telugu', 'Active', 0, 0, 0, '2025-11-20')
ON CONFLICT (worker_id) DO UPDATE SET
  username = COALESCE(NULLIF(public.action_workers.username, ''), EXCLUDED.username),
  password = COALESCE(NULLIF(public.action_workers.password, ''), EXCLUDED.password);

-- Populate default username & <username>@neer password for any other custom rows already in DB
UPDATE public.action_workers
SET username = COALESCE(
  NULLIF(username, ''),
  lower(regexp_replace(worker_id, '[^a-z0-9]', '', 'g'))
)
WHERE username IS NULL OR username = '';

UPDATE public.action_workers
SET password = username || '@neer'
WHERE (password IS NULL OR password = '') AND username IS NOT NULL AND username <> '';

CREATE UNIQUE INDEX IF NOT EXISTS idx_action_workers_username
  ON public.action_workers (lower(username))
  WHERE username IS NOT NULL;
