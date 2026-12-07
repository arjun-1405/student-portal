# Student Portal — Supabase Phase 1

This package is a separate integration copy. It does not overwrite the original project or deploy anything.

## Included in this phase
- Supabase email/password sign-in and sign-up.
- Email confirmation messaging.
- Password reset email request.
- Session validation before the dashboard scripts are loaded or the dashboard is shown.
- Student profile retrieval/initialization on dashboard load.
- Profile updates through `student_profiles` and Supabase Auth metadata.
- Supabase sign-out.
- Existing academic CRUD remains browser-local in this phase; Phase 2 must migrate marks, attendance, courses and assignments to their tables.

## Required Supabase setup
1. Open the intended Supabase project and verify the URL/project reference matches `js/supabase-config.js`.
2. Verify that the `student_profiles` table has the columns referenced by `sql/01_profile_creation_trigger.sql` and that RLS allows an authenticated user to select/insert/update only the row where `id = auth.uid()`.
3. Inspect existing triggers before running the SQL. The script replaces only the two specifically named triggers and functions.
4. Run `sql/01_profile_creation_trigger.sql` in Supabase SQL Editor.
5. In Supabase Auth URL Configuration, set the Site URL to the production origin and add both local and production redirect URL patterns used by the project.
6. Keep email confirmation enabled for production. Verify the email confirmation and password recovery templates and sender limits before rollout.

## Local test
Serve this folder over localhost (not `file://`). Example:

```powershell
python -m http.server 5500
```

Open `http://127.0.0.1:5500`. Use a new test email account. Confirm signup email, verify it, then sign in. Do not test with real student data until Phase 2 and isolation tests are complete.

## Security notes
- The browser publishable key is intended to be public. Never add a `service_role` key or database password to frontend files.
- RLS policies are the security boundary; hiding UI is not authorization.
- Academic records are not yet stored in Supabase in this phase.
- Do not deploy until the manual verification checklist is complete.
