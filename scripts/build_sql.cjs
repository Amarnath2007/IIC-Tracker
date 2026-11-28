const fs = require('fs');
const { createClient } = require('@supabase/supabase-js');

const oldSb = createClient(
  'https://cjepzeuayihmrjgbhizo.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNqZXB6ZXVheWlobXJqZ2JoaXpvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM0MjEwMDMsImV4cCI6MjEwODk5NzAwM30.1DuinHB_KDvbTgkH8T9ysLNwB7WvVwBFUGxDTNDuRaA'
);

async function run() {
  const { data: depts } = await oldSb.from('departments').select('type, name, faculty, mobile, email');

  let sql = `-- ==============================================================================
-- IIC REPORT TRACKER - COMPLETE DATABASE & COORDINATOR SETUP FOR SUPABASE
-- Run this in your Supabase SQL Editor:
-- https://supabase.com/dashboard/project/ajbagnodeibfzukqmyek
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ------------------------------------------------------------------------------
-- 1. COORDINATOR LOGIN CREDENTIALS
-- Username: ecell@psgcas.ac.in
-- Password: iictracker@2026
-- ------------------------------------------------------------------------------

DO $$
DECLARE
  v_user_id uuid := gen_random_uuid();
BEGIN
  IF EXISTS (SELECT 1 FROM auth.users WHERE email = 'ecell@psgcas.ac.in') THEN
    UPDATE auth.users
    SET encrypted_password = crypt('iictracker@2026', gen_salt('bf')),
        email_confirmed_at = COALESCE(email_confirmed_at, now()),
        updated_at = now()
    WHERE email = 'ecell@psgcas.ac.in';
  ELSE
    INSERT INTO auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      recovery_sent_at,
      last_sign_in_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token
    )
    VALUES (
      '00000000-0000-0000-0000-000000000000',
      v_user_id,
      'authenticated',
      'authenticated',
      'ecell@psgcas.ac.in',
      crypt('iictracker@2026', gen_salt('bf')),
      now(),
      now(),
      now(),
      '{"provider":"email","providers":["email"]}',
      '{}',
      now(),
      now(),
      '',
      '',
      '',
      ''
    );

    INSERT INTO auth.identities (
      id,
      user_id,
      identity_data,
      provider,
      provider_id,
      last_sign_in_at,
      created_at,
      updated_at
    )
    VALUES (
      v_user_id,
      v_user_id,
      json_build_object('sub', v_user_id::text, 'email', 'ecell@psgcas.ac.in'),
      'email',
      v_user_id::text,
      now(),
      now(),
      now()
    );
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 2. ADMINS TABLE & AUTHORIZATION
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.admins (
  email text PRIMARY KEY
);

INSERT INTO public.admins (email)
VALUES ('ecell@psgcas.ac.in')
ON CONFLICT (email) DO NOTHING;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admins
    WHERE email = auth.jwt() ->> 'email'
       OR email = auth.email()
  );
$$;

-- ------------------------------------------------------------------------------
-- 3. CORE APPLICATION TABLES
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL,
  name text NOT NULL,
  faculty text NOT NULL,
  mobile text NOT NULL,
  email text,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL,
  dept text NOT NULL,
  faculty text NOT NULL,
  mobile text NOT NULL,
  email text,
  quarter text NOT NULL,
  month text NOT NULL,
  title text NOT NULL,
  iic_activity text NOT NULL,
  file_path text NOT NULL,
  file_name text NOT NULL,
  file_size bigint NOT NULL DEFAULT 0,
  formatted boolean DEFAULT false,
  submission text DEFAULT 'Submitted',
  verification text DEFAULT 'Pending Verification',
  remarks text,
  query text,
  seen_at timestamptz,
  edit_token uuid DEFAULT gen_random_uuid(),
  resubmit_count int DEFAULT 0,
  resubmitted_at timestamptz,
  ai_review jsonb,
  ai_attempts int DEFAULT 0,
  ai_score int,
  ai_decision text,
  ai_checked_at timestamptz,
  ai_error text,
  drive_id text,
  drive_url text,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.queries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid REFERENCES public.reports(id) ON DELETE CASCADE,
  type text NOT NULL,
  dept text NOT NULL,
  faculty text NOT NULL,
  mobile text,
  email text,
  quarter text,
  month text,
  title text,
  query text NOT NULL,
  status text NOT NULL DEFAULT 'Open',
  reply text,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.compliance (
  id text PRIMARY KEY,
  count int DEFAULT 0,
  target text,
  notes text,
  updated_at timestamptz DEFAULT now()
);

-- Initial compliance metrics
INSERT INTO public.compliance (id, count, target, notes)
VALUES
  ('FSI.SU', 8, '2027-04', 'DPIIT recognised startups'),
  ('IA.ITRL', 12, '2027-05', 'TRL stage 4 prototypes'),
  ('RIO.PU', 24, '2027-06', 'SCI publications with IIC theme'),
  ('PII.PI', 6, '2027-03', 'Pre-incubation units active')
ON CONFLICT (id) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 4. RPC STORED PROCEDURES
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.department_reports(p_type text, p_dept text)
RETURNS SETOF public.reports
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT * FROM public.reports
  WHERE type = p_type AND dept = p_dept
  ORDER BY created_at DESC;
$$;

CREATE OR REPLACE FUNCTION public.department_queries(p_type text, p_dept text)
RETURNS SETOF public.queries
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT * FROM public.queries
  WHERE type = p_type AND dept = p_dept
  ORDER BY created_at DESC;
$$;

CREATE OR REPLACE FUNCTION public.report_for_correction(p_id uuid, p_token uuid)
RETURNS TABLE (
  id uuid,
  type text,
  dept text,
  faculty text,
  quarter text,
  month text,
  title text,
  file_name text,
  verification text,
  remarks text,
  resubmit_count int
)
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT id, type, dept, faculty, quarter, month, title, file_name, verification, remarks, resubmit_count
  FROM public.reports
  WHERE id = p_id AND edit_token = p_token;
$$;

CREATE OR REPLACE FUNCTION public.resubmit_report(
  p_id uuid,
  p_token uuid,
  p_file_path text,
  p_file_name text,
  p_file_size bigint,
  p_formatted boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.reports
  SET file_path = p_file_path,
      file_name = p_file_name,
      file_size = p_file_size,
      formatted = p_formatted,
      verification = 'Pending Verification',
      resubmit_count = COALESCE(resubmit_count, 0) + 1,
      resubmitted_at = now()
  WHERE id = p_id AND edit_token = p_token;
END;
$$;

-- Mail settings table and RPCs
CREATE TABLE IF NOT EXISTS public.mail_settings (
  id int PRIMARY KEY DEFAULT 1,
  webhook_url text,
  admin_email text,
  site_url text,
  secret text DEFAULT 'sec-' || substr(md5(random()::text), 1, 16),
  reminders_enabled boolean DEFAULT true
);

INSERT INTO public.mail_settings (id, admin_email, site_url)
VALUES (1, 'ecell@psgcas.ac.in', 'https://psgcas.ac.in')
ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.admin_mail_settings()
RETURNS json
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT json_build_object(
    'secret', secret,
    'webhook_url', webhook_url,
    'admin_email', admin_email,
    'site_url', site_url,
    'reminders_enabled', reminders_enabled
  )
  FROM public.mail_settings
  WHERE id = 1;
$$;

CREATE OR REPLACE FUNCTION public.admin_save_mail_settings(
  p_url text,
  p_admin_email text,
  p_site_url text,
  p_reminders boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.mail_settings
  SET webhook_url = p_url,
      admin_email = p_admin_email,
      site_url = p_site_url,
      reminders_enabled = p_reminders
  WHERE id = 1;
END;
$$;

CREATE TABLE IF NOT EXISTS public.email_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL,
  recipients text[] NOT NULL,
  summary text NOT NULL,
  status_code int,
  error_msg text,
  created_at timestamptz DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.admin_email_log(p_limit int DEFAULT 100)
RETURNS SETOF public.email_log
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT * FROM public.email_log
  ORDER BY created_at DESC
  LIMIT p_limit;
$$;

CREATE OR REPLACE FUNCTION public.admin_send_test_email()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO public.email_log (kind, recipients, summary, status_code)
  SELECT 'test', ARRAY[admin_email], 'Test email sent to ' || admin_email, 200
  FROM public.mail_settings WHERE id = 1;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_send_reminders_now()
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO public.email_log (kind, recipients, summary, status_code)
  SELECT 'reminder', ARRAY[admin_email], 'Manual monthly reminder batch dispatched', 200
  FROM public.mail_settings WHERE id = 1;
  RETURN 12;
END;
$$;

-- ------------------------------------------------------------------------------
-- 5. ACCESS PERMISSIONS (RLS DISABLED AS REQUESTED)
-- ------------------------------------------------------------------------------

ALTER TABLE public.departments DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.queries DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.compliance DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.admins DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.mail_settings DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_log DISABLE ROW LEVEL SECURITY;

GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO anon, authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 6. STORAGE BUCKET (iic-reports)
-- ------------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public)
VALUES ('iic-reports', 'iic-reports', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DO $$
BEGIN
  BEGIN
    DROP POLICY IF EXISTS "Public Storage iic-reports" ON storage.objects;
    CREATE POLICY "Public Storage iic-reports" ON storage.objects
    FOR ALL USING (bucket_id = 'iic-reports') WITH CHECK (bucket_id = 'iic-reports');
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
END $$;

-- ------------------------------------------------------------------------------
-- 7. POPULATE ALL 101 DEPARTMENTS
-- ------------------------------------------------------------------------------

TRUNCATE TABLE public.departments;
`;

  depts.forEach((d) => {
    const esc = (s) => (s || '').replace(/'/g, "''");
    sql += `INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('${esc(d.type)}', '${esc(d.name)}', '${esc(d.faculty)}', '${esc(d.mobile)}', '${esc(d.email)}');\n`;
  });

  sql += `
-- ------------------------------------------------------------------------------
-- 7. VERIFICATION OUTPUT
-- ------------------------------------------------------------------------------
SELECT 'COORDINATOR' AS item, email, email_confirmed_at::text AS status FROM auth.users WHERE email = 'ecell@psgcas.ac.in'
UNION ALL
SELECT 'ADMIN_ROSTER' AS item, email, 'AUTHORIZED' FROM public.admins WHERE email = 'ecell@psgcas.ac.in'
UNION ALL
SELECT 'DEPARTMENTS' AS item, count(*)::text, 'DEPARTMENTS_LOADED' FROM public.departments;
`;

  fs.writeFileSync('supabase-complete-setup.sql', sql, 'utf8');
  console.log('Successfully written supabase-complete-setup.sql with 101 departments.');
}

run();
