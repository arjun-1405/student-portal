const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const auth = read('js/supabase-auth.js');
const index = read('index.html');
const register = read('register.html');
const dashboard = read('dashboard.html');
const script = read('js/script.js');

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

assert(index.includes('js/supabase-auth.js') && !index.includes('js/demo-auth.js'), 'Login page must use Supabase auth, not local demo auth.');
assert(register.includes('js/supabase-auth.js') && !register.includes('js/demo-auth.js'), 'Registration page must use Supabase auth, not local demo auth.');
assert(dashboard.includes('js/supabase-auth.js') && !dashboard.includes('js/script.js'), 'Dashboard must defer dashboard scripts until session verification.');
assert(auth.includes('client.auth.getSession()'), 'Dashboard must verify the Supabase session.');
assert(auth.includes('signInWithPassword'), 'Login must call Supabase password authentication.');
assert(auth.includes('client.auth.signUp'), 'Registration must call Supabase signup.');
assert(auth.includes('resetPasswordForEmail'), 'Password recovery must request a Supabase reset email.');
assert(auth.includes('student_profiles'), 'Dashboard must retrieve/create the authenticated student profile.');
assert(script.includes('window.StudentPortalAuth.logout()'), 'Dashboard logout must sign out through Supabase.');
assert(script.includes('.from("student_profiles")'), 'Profile editor must persist to Supabase.');
console.log('Supabase Phase 1 static checks passed.');
