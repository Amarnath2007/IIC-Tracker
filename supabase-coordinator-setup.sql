-- ========================================================================
-- SETUP COORDINATOR ACCOUNT FOR IIC REPORT TRACKER
-- Target Account: ecell@psgcas.ac.in
-- Target Password: iictracker@2026
--
-- Instructions:
-- 1. Open Supabase Dashboard: https://supabase.com/dashboard/project/cjepzeuayihmrjgbhizo
-- 2. Click "SQL Editor" on the left menu -> "New Query"
-- 3. Paste the code below and click "RUN" (or Ctrl+Enter)
-- ========================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Create or update user in auth.users with confirmed email and password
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
  gen_random_uuid(),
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
)
ON CONFLICT (email) DO UPDATE
SET encrypted_password = crypt('iictracker@2026', gen_salt('bf')),
    email_confirmed_at = now(),
    updated_at = now();

-- 2. Ensure identity is registered in auth.identities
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
SELECT
  id,
  id,
  json_build_object('sub', id::text, 'email', email),
  'email',
  id::text,
  now(),
  now(),
  now()
FROM auth.users
WHERE email = 'ecell@psgcas.ac.in'
ON CONFLICT (provider, id) DO NOTHING;

-- 3. Authorize ecell@psgcas.ac.in in public.admins so is_admin() passes
INSERT INTO public.admins (email)
SELECT 'ecell@psgcas.ac.in'
WHERE NOT EXISTS (
  SELECT 1 FROM public.admins WHERE email = 'ecell@psgcas.ac.in'
);

-- 4. Verify status
SELECT u.id, u.email, u.email_confirmed_at, a.email AS admin_whitelisted
FROM auth.users u
LEFT JOIN public.admins a ON a.email = u.email
WHERE u.email = 'ecell@psgcas.ac.in';
