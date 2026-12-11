-- ==============================================================================
-- NIR-IKSHAN: STATE ADMINISTRATORS TABLE & SEED
-- ==============================================================================
-- Run this in Supabase Dashboard -> SQL Editor -> RUN.
-- Creates public.state_admins with the official State Admin credentials.
-- ==============================================================================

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
CREATE POLICY "Public can view state admins"
ON public.state_admins FOR SELECT
USING (true);

DROP POLICY IF EXISTS "Public can manage state admins" ON public.state_admins;
CREATE POLICY "Public can manage state admins"
ON public.state_admins FOR ALL
USING (true)
WITH CHECK (true);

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
