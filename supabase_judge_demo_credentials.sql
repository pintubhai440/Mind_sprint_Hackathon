-- ==============================================================================
-- NIR-IKSHAN: JUDGE DEMO LOGIN CREDENTIALS (CHITTOOR DISTRICT WORKFLOW)
-- ==============================================================================
-- Run this in Supabase Dashboard -> SQL Editor -> RUN.
-- Creates a dedicated table `public.judge_demo_credentials` containing the
-- 3 synchronized Chittoor roles for quick live demonstration to judges.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.judge_demo_credentials (
  id SERIAL PRIMARY KEY,
  role TEXT NOT NULL,
  officer_ref_id TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  designation TEXT NOT NULL,
  district TEXT NOT NULL,
  mandal_or_area TEXT,
  username TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  status TEXT NOT NULL DEFAULT 'Active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_judge_demo_username
  ON public.judge_demo_credentials (lower(username));

ALTER TABLE public.judge_demo_credentials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view judge demo credentials" ON public.judge_demo_credentials;
CREATE POLICY "Public can view judge demo credentials"
ON public.judge_demo_credentials FOR SELECT
USING (true);

DROP POLICY IF EXISTS "Public can manage judge demo credentials" ON public.judge_demo_credentials;
CREATE POLICY "Public can manage judge demo credentials"
ON public.judge_demo_credentials FOR ALL
USING (true)
WITH CHECK (true);

INSERT INTO public.judge_demo_credentials (
  role, officer_ref_id, full_name, designation, district, mandal_or_area, username, password, phone, email, status
) VALUES
(
  'Nodal Officer',
  'NO-CTR-01',
  'Er. V. Subramanyam',
  'EE Minor Irrigation Chittoor',
  'Chittoor',
  'Chittoor HQ (Palar, Neeva & Kuppam HNSS Canals)',
  'chittoor',
  'chittoor@neer',
  '+91 94901 84456',
  'chittoor.nodal@water.ap.gov.in',
  'Active'
),
(
  'Field Inspector',
  'INS-CTR-01',
  'D. Prabhakara Naidu',
  'Field Sanitation & Water Quality Inspector',
  'Chittoor',
  'Palamaner',
  'dprabhakar',
  'dprabhakar@neer',
  '+91 94423 12301',
  'd.prabhakar@water.ap.gov.in',
  'Active'
),
(
  'Action Worker',
  'MW-CTR-01',
  'Palar Basin Watershed Unit (D. Prabhakara Naidu)',
  'Remediation Crew Lead',
  'Chittoor',
  'Palamaner / Kuppam',
  'dprabhakaranaidu',
  'dprabhakaranaidu@neer',
  '+91 94923 22401',
  NULL,
  'Active'
)
ON CONFLICT (officer_ref_id) DO UPDATE SET
  role = EXCLUDED.role,
  full_name = EXCLUDED.full_name,
  designation = EXCLUDED.designation,
  district = EXCLUDED.district,
  mandal_or_area = EXCLUDED.mandal_or_area,
  username = EXCLUDED.username,
  password = EXCLUDED.password,
  phone = EXCLUDED.phone,
  email = EXCLUDED.email,
  status = EXCLUDED.status;

SELECT id, role, officer_ref_id, district, username, password, full_name
FROM public.judge_demo_credentials
ORDER BY id;
