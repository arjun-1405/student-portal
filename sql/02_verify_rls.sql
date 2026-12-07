-- Run this read-only query in Supabase SQL Editor to verify RLS is enabled.
select
  n.nspname as schema_name,
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in (
    'student_profiles',
    'student_marks',
    'student_attendance',
    'student_courses',
    'student_assignments'
  )
order by c.relname;

-- Inspect the actual policies attached to those tables.
select
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
from pg_policies
where schemaname = 'public'
  and tablename in (
    'student_profiles',
    'student_marks',
    'student_attendance',
    'student_courses',
    'student_assignments'
  )
order by tablename, policyname;
