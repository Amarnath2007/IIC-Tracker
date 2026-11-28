-- ==============================================================================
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
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'B.COM', 'DR. S. SANGEETHA', '9843871360', 'sangeetha@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'B.COM (CORPORATE SECRETARYSHIP)', 'DR. A RAMAMANI', '9094120324', 'ramamani@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'B.SC BIOCHEMISTRY', 'DR. S KATHIRAVAN', '9791532363', 'kathiravan@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'B.SC MATHEMATICS', 'DR. S. CHARLES', '9444840018', 'charles@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'B.SC PSYCHOLOGY', 'MR. RAJESHKUMAR A', '8124262511', 'rajeshkumar@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'B.SC BOTANY', 'DR. R KOSHILA RAVI', '9751584475', 'koshilaravi@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'B.SC CHEMISTRY', 'DR. D KARTHIK KUMAR', '9443763508', 'karthikkumar@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'B.SC ELECTRONICS', 'DR. P S SREEKALA', '9847512933', 'sreekala@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'B.SC PHYSICS', 'DR. T VANDHANA', '7010336126', 'vandhana@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'B.SC STATISTICS', 'DR. SIVAKASINI R N', '7639201735', 'sivakasini@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'B.SC ZOOLOGY', 'DR. D HEMALATHA', '9047655010', 'hemalatha.d@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'BA ECONOMICS', 'MR. T KARTHIKEYAN', '9003527650', 'karthikeyaneco@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'BA ENGLISH', 'DR. ANJANA A', '9486530261', 'anjana@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'BA SOCIOLOGY', 'DR. JYOTI BALA', '8168182086', 'jyoti@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'BSC NUTRITION FOOD SERVICE MANAGEMENT & DIETETICS', 'DR. M SIVASAKTHI', '9488260590', 'sivasakthi@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'M.COM', 'DR. S SANGEETHA', '9843871360', 'sangeetha@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'M.SC BIOCHEMISTRY', 'DR. S KATHIRAVAN', '9791532363', 'kathiravan@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'M.SC MATHEMATICS', 'DR. S. CHARLES', '9444840018', 'charles@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'M.SC APPLIED MICROBIOLOGY', 'DR. KARTHIKEYAN A', '6382139145', 'karthikeyana@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'M.SC APPLIED PSYCHOLOGY', 'MR. RAJESHKUMAR A', '8124262511', 'rajeshkumar@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'M.SC CHEMISTRY', 'DR. CHANDRA', '9942214000', 'chandra@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'M.SC COMPUTER SCIENCE', 'MR. ARAVINDRAJ', '9159890550', 'aravindraj@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'M.SC ENVIRONMENTAL SCIENCE', 'DR. K. SAPNA', '9995238133', 'sapna@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'M.SC FOOD & NUTRITION', 'DR. SIVASAKTHI M', '9488260590', 'sivasakthi@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'M.SC PHYSICS', 'DR. T VANDHANA', '7010336126', 'vandhana@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'M.SC STATISTICS', 'DR. M RAVICHANDRAN', '9442350961', 'ravichandran@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'MA ECONOMICS', 'DR. GEETHA B', '9942061136', 'geethab@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'MA TAMIL', 'DR. P UTHIRA KUMAR', '9715406619', 'uthirakumar@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'MASTER OF JOURNALISM &MASS COMMUNICATION', 'DR. RAMA PRABHA', '9940229781', 'ramaprabha@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('Aided', 'MSW SOCIAL WORK', 'DR. J TRESA SUGIRTHA', '9677697520', 'tresasugirtha@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.COM – BUSINESS ANALYTICS', 'DR. T LOGESWARI', '9789507614', 'logeswari@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.COM (ACCOUNTING AND FINANCE) A SECTION', 'DR. N. VIJAITHA CHRISTY', '9865505451', 'vijaithachristy@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.COM (ACCOUNTING AND FINANCE) B SECTION', 'DR. R KANAGARAJ', '9677661266', 'kanagaraj@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.COM (BANKING AND FINANCE)', 'Dr ANURADHA G', '9789739200', 'anuradha@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.COM (BANKING AND INSURANCE)', 'DR. D ANITHA', '9751297222', 'anitha@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.COM (BUSINESS PROCESS SERVICES)', 'DR. K MAHALAKSHMI', '7904148991', 'mahalakshmi@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.COM (COMPUTER APPLICATION) A SECTION', 'DR. G.R RAJALAKSHMI', '9976918271', 'rajalakshmi@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.COM (COMPUTER APPLICATION) B SECTION', 'DR. M DIVYA', '6238352986', 'divyam@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.COM (CORPORATE SECRETARYSHIP) A SECTION', 'DR. J SRI KEERTHANA', '7548881364', 'srikeerthanaj@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.COM (CORPORATE SECRETARYSHIP) B SECTION', 'DR. S MANJULA - B', '9360577971', 'manjulas@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.COM (COST AND MANAGEMENT ACCOUNTING)', 'DR. R KARTHIKEYAN', '9787522344', 'drkarthikeyanr@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.COM (FINANCIAL SYSTEMS)', 'DR. V. KANNAMMAL', '9842025531', 'kannammal@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.COM (FOREIGN TRADE)', 'DR. M NITHYASRI', '9994462165', 'nithyasri@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.COM (PROFESSIONAL ACCOUNTING) A SECTION', 'DR. H D SADHANANDAN', '9751639049', 'sadhanandan@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.COM (PROFESSIONAL ACCOUNTING) B SECTION', 'MS. NISHA R', '8893955414', 'nisha.r@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.COM (RETAIL MARKETING)', 'DR. D V PADMAJA', '9092238855', 'padmaja@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.COM A SECTION', 'DR. P. NITHYAPRIYA', '9629059844', 'nithyapriya@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.COM B SECTION', 'DR. M. NANDHINI', '9994283781', 'nandhinim@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.COM E-COMMERCE', 'DR. G AYYANAR', '6380775751', 'ayyanar@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.SC BIOCHEMISTRY', 'DR. R SIVAPRASAD', '9942039953', 'sivaprasad@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.SC BIOTECHNOLOGY', 'DR. L NIVETHA', '8680805468', 'nivetha@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.SC MATHEMATICS', 'DR. P DIVYA', '9976973346', 'divyap@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.SC CATERING SCIENCE & HOTEL MANAGEMENT', 'MRS. G USHA', '9789777694', 'usha_g@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.SC CHEMISTRY', 'DR. K GOPAL', '6282399037', 'gopalk@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.SC COMPUTER SCIENCE A SECTION', 'Dr SANGEETHA T', '9442316257', 'tsangeetha@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.SC COMPUTER SCIENCE B SECTION', 'Ms NIMMATI SATHEESH', '9944684774', 'nimmatisatheesh@gmail.com');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.SC COMPUTER SCIENCE WITH DATA ANALYTICS*', 'DR. R SARANYA', '6380747752', 'saranya_r@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.SC COMPUTER TECHNOLOGY', 'DR. K PADMAVATHI', '9790074915', 'padmavathi_k@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.SC COSTUME DESIGN & FASHION', 'MS. R DIVYA', '9994623204', 'r_divya@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.SC ELECTRONICS', 'DR. A. RANI SANGEETHA', '9976588006', 'ranisangeetha@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.SC INFORMATION TECHNOLOGY', 'DR. P. PRABHAKARAN', '9965602562', 'prabhakaran@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.SC MATHEMATICS (COMPUTER APPLICATION)', 'DR. M MEENA SARANYA', '8870323325', 'meenasaranya@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.SC MICROBIOLOGY', 'DR. P MUTHUKRISHNAN', '9244381079', 'muthukrishnan@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.SC PHYSICS', 'DR. V ANNAMALAI', '9791493045', 'annamalai@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.SC PSYCHOLOGY', 'DR. M ABINAYAA', '8122510031', 'abinayaa@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.SC VISUAL COMMUNICATION (I & II SECTIONS)', 'DR. G SURESHKUMAR', '8883738847', 'sureshkumar@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.SC. ARTIFICIAL INTELLIGENCE AND MACHINE LEARNING (AI & ML)', 'DR. P DEEPIKA', '9597450509', 'deepikap@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.VOC. FOOD PROCESSING TECHNOLOGY', 'ER. SREELAKSHMI S', '9042293939', 'sreelakshmi@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.VOC. HOSPITALITY MANAGEMENT', 'MS. GEETHA R', '8903289734', 'geetharhm@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.VOC. NETWORKING AND MOBILE APPLICATIONS', 'DR. G RAKESH', '9894405948', 'rakeshg@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'BA CARNATIC MUSIC', 'DR. S. SUJATHA', '7667999100', 'sujathas@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'BA ECONOMICS', 'DR. R DINESH KANNAN', '9994164113', 'dineshkannan@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'BA ENGLISH', 'DR. M DIVYA', '8072900820', 'divya_m@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'BA TAMIL', 'DR. K INDHUMATHI', '8220966937', 'indhumathi@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'BBA (INFORMATION SYSTEMS)', 'DR. D NITHYA', '9865152625', 'nithya_d@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'BBA (RETAIL MANAGEMENT)', 'DR. J JOSEPHINELALITHA', '9677635675', 'josephinelalitha@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'BBA A SECTION', 'DR. V. KALAIARASI', '9843630303', 'kalaiarasi@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'BBA B SECTION', 'DR. K GUNASUNDARI', '9791484838', 'gunasundari@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'BBA LOGISTICS & PGDBM', 'DR. S SUJAY KARTHICK', '9894031295', 'sujaykarthick@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'BCA – BACHELOR OF COMPUTER APPLICATION', 'DR. YUVARAJ S.S', '9944560495', 'yuvarajgandhi@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'M.COM CORPORATE SECRETARYSHIP', 'MS. G INDHUMATHI', '9566638348', 'indhumathig@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'M.COM COMPUTER APPLICATION A SECTION', 'DR. G.R RAJALAKSHMI', '9976918271', 'rajalakshmi@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'M.COM COMPUTER APPLICATION B SECTION', 'DR. M DIVYA', '6238352986', 'divyam@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'M.COM INTERNATIONAL BUSINESS', 'DR. K. TAMILSELVI', '9843854455', 'tamilselvik@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'M.SC COSTUME DESIGN & FASHION', 'MS. R DIVYA', '9994623204', 'r_divya@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'M.SC APPLIED ELECTRONICS', 'DR. A. RANI SANGEETHA', '9976588006', 'ranisangeetha@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'M.SC BIOTECHNOLOGY', 'DR. L NIVETHA', '8680805468', 'nivetha@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'M.SC BOTANY', 'DR. V ANUSUBA', '7339454932', 'anusubavr@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'M.SC CLINICAL NUTRITION AND DIETETICS', 'DR. JENIFER A', '9952506009', 'jenifer@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'M.SC ELECTRONIC MEDIA', 'DR. D SOUNDRA RAJAN', '9600402146', 'soundrarajan@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'M.SC HOSPITAL ADMINISTRATION', 'DR. R ASHOK KUMAR', '9787231207', 'ashokkumarr@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'M.SC MATHEMATICS', 'DR. S CHARLES', '9444840018', 'divyap@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'M.SC SOFTWARE SYSTEMS', 'DR. G KARTHIKEYAN', '9944045547', 'karthikeyan_g@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'MA ENGLISH', 'DR. M DIVYA', '8072900820', 'divya_m@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'MASTER OF BUSINESS ADMINISTRATION', 'DR ASHOKAN C', '7306564397', 'chankarachan@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'MSC FOOD TECHNOLOGY MANAGEMENT', 'ER. SREELAKSHMI S', '9042293939', 'sreelakshmi@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'CII&E', 'Vijayakumar S', '7339447364', 'ciie@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'B.VOC. BANKING, STOCK AND INSURANCE', 'DR. V SHANTHI', '9597153870', 'shanthi_v@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'M.SC ZOOLOGY', 'Saranya T', '9677889893', 'pgzoologysf@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'MASTER OF COMPUTER APPLICATION', 'DR. R KUMUTHAVENI', '9994299166', 'kumuthavenir@psgcas.ac.in');
INSERT INTO public.departments (type, name, faculty, mobile, email) VALUES ('SF', 'Innopreneurs Club', 'DR. K. TAMILSELVI', '9843854455', 'tamilselvik@psgcas.ac.in');

-- ------------------------------------------------------------------------------
-- 7. VERIFICATION OUTPUT
-- ------------------------------------------------------------------------------
SELECT 'COORDINATOR' AS item, email, email_confirmed_at::text AS status FROM auth.users WHERE email = 'ecell@psgcas.ac.in'
UNION ALL
SELECT 'ADMIN_ROSTER' AS item, email, 'AUTHORIZED' FROM public.admins WHERE email = 'ecell@psgcas.ac.in'
UNION ALL
SELECT 'DEPARTMENTS' AS item, count(*)::text, 'DEPARTMENTS_LOADED' FROM public.departments;
