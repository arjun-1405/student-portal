# Student Portal

A responsive student dashboard built with HTML, CSS, JavaScript and Supabase.

## Features
- Supabase email/password authentication
- Email confirmation and password recovery
- Student profile management
- Marks, attendance, courses and assignments CRUD
- PostgreSQL Row Level Security (RLS)
- Responsive dashboard

## Technology
- HTML5, CSS3, JavaScript
- Supabase Authentication
- Supabase PostgreSQL

## Project Structure
- index.html, register.html, dashboard.html
- css/ - Stylesheets
- js/ - Application and Supabase modules
- sql/ - Database verification scripts
- tests/ - Automated tests

## Supabase Security
- Use only the browser publishable key in frontend code.
- Never expose service-role keys or database passwords.
- Maintain ownership-based RLS policies.
- Existing profile triggers have already been configured.
- Do not execute sql/01_profile_creation_trigger.sql.

## Local Development

Run:

    python -m http.server 5500

Open http://127.0.0.1:5500.

## Automated Tests

Run:

    node --test tests/auth-flow.test.cjs tests/supabase-phase1-static.test.cjs tests/demo-auth.test.cjs

## RLS Verification

sql/02_verify_rls.sql contains read-only queries for inspecting RLS and policies.

## Deployment

Deploy the project root to a static hosting provider. Configure the production domain in Supabase Auth and test registration, login, password recovery, CRUD and account-level data isolation.

## Validation

The integration review has reported 16 passing automated tests and zero failures.
