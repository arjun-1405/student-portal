(function () {
    "use strict";

    const client = window.studentPortalSupabase;
    const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const $ = (id) => document.getElementById(id);

    function message(element, text, type = "danger") {
        if (!element) return;
        element.textContent = text;
        element.className = `alert alert-${type}`;
        element.setAttribute("role", "alert");
    }

    // Remembered email is optional and must never interrupt authentication.
    function getRememberedEmail() {
        try {
            return localStorage.getItem("rememberedEmail");
        } catch (error) {
            console.warn("Could not read remembered email:", error);
            return null;
        }
    }

    function saveRememberedEmail(email) {
        try {
            localStorage.setItem("rememberedEmail", email);
        } catch (error) {
            console.warn("Could not save remembered email:", error);
        }
    }

    function clearRememberedEmail() {
        try {
            localStorage.removeItem("rememberedEmail");
        } catch (error) {
            console.warn("Could not clear remembered email:", error);
        }
    }
    function setBusy(button, label, busy) {
        if (!button) return;
        button.disabled = busy;
        const span = button.querySelector("span");
        if (span) {
            if (busy) {
                button.dataset.originalLabel = span.textContent;
                span.textContent = label;
            } else {
                span.textContent = button.dataset.originalLabel || label;
            }
        }
    }

    function friendlyError(error) {
        const text = String(error && error.message || "");
        if (/invalid login credentials/i.test(text)) return "Email or password is incorrect.";
        if (/email not confirmed/i.test(text)) return "Verify your email using the confirmation link before signing in.";
        if (/user already registered/i.test(text)) return "An account already exists for this email. Sign in or reset your password.";
        if (/password should be at least/i.test(text)) return "Choose a password with at least 8 characters.";
        if (/rate limit/i.test(text)) return "Too many attempts. Wait a little while and try again.";
        return text || "The request could not be completed. Check your connection and try again.";
    }

    function loadScript(src) {
        return new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = src;
            script.onload = resolve;
            script.onerror = () => reject(new Error(`Could not load ${src}`));
            document.body.appendChild(script);
        });
    }

    async function startDashboard() {
        document.documentElement.classList.add("supabase-dashboard-pending");
        document.body.style.visibility = "hidden";
        try {
            const { data, error } = await client.auth.getSession();
            if (error) throw error;
            const session = data.session;
            if (!session || !session.user) {
                window.location.replace("index.html");
                return;
            }

            const user = session.user;
            let { data: profile, error: profileError } = await client
                .from("student_profiles")
                .select("name,email,department,semester,register_number,date_of_birth,gender,phone,section,academic_year,address,guardian_name,guardian_phone,interests")
                .eq("id", user.id)
                .maybeSingle();
            if (profileError) throw profileError;
            if (!profile) {
                const { data: createdProfile, error: createProfileError } = await client
                    .from("student_profiles")
                    .upsert({
                        id: user.id,
                        name: user.user_metadata?.full_name || "Student",
                        email: user.email || ""
                    }, { onConflict: "id" })
                    .select("name,email,department,semester,register_number,date_of_birth,gender,phone,section,academic_year,address,guardian_name,guardian_phone,interests")
                    .single();
                if (createProfileError) throw createProfileError;
                profile = createdProfile;
            }

            // Cache profile fields for the legacy dashboard view. Supabase remains
            // authoritative; this cache is refreshed from the database at each load.
            const profileCache = {
                name: profile.name || user.user_metadata?.full_name || "Student",
                department: profile.department || "",
                semester: profile.semester || "",
                email: user.email || profile.email || "",
                registerNumber: profile.register_number || "",
                dateOfBirth: profile.date_of_birth || "",
                gender: profile.gender || "",
                phone: profile.phone || "",
                section: profile.section || "",
                academicYear: profile.academic_year || "",
                address: profile.address || "",
                guardianName: profile.guardian_name || "",
                guardianPhone: profile.guardian_phone || "",
                interests: profile.interests || ""
            };
            window.studentPortalProfile = profileCache;

            // Compatibility bridge for the existing dashboard renderer. This is not
            // used as authentication; the verified Supabase session above is authoritative.
            sessionStorage.setItem("studentLoggedIn", "true");
            sessionStorage.setItem("studentEmail", user.email || "");
            sessionStorage.setItem("studentName", (profile && profile.name) || user.user_metadata?.full_name || "Student");
            sessionStorage.setItem("studentDemoAuthType", "supabase");
            await loadScript("js/demo-auth.js");
            await loadScript("js/script.js");
            document.body.style.visibility = "visible";
            document.documentElement.classList.remove("supabase-dashboard-pending");
        } catch (error) {
            console.error("Dashboard initialization failed:", error);
            document.body.style.visibility = "visible";
            document.documentElement.classList.remove("supabase-dashboard-pending");
            document.body.innerHTML = '<main class="container py-5"><div class="alert alert-danger">We could not verify your session or load your student profile. Please return to the login page and try again.</div><a class="btn btn-primary" href="index.html">Return to login</a></main>';
        }
    }

    async function initLogin() {
        const form = $("loginForm");
        if (!form) return;

        if (new URLSearchParams(window.location.search).get("password-reset") === "1") {
            const statusHost = $("loginMessage");
            const resetForm = document.createElement("form");
            resetForm.className = "mt-3";
            resetForm.innerHTML = `
                <div class="mb-2"><label class="form-label" for="newPassword">New password</label><input class="form-control" id="newPassword" type="password" minlength="8" autocomplete="new-password" required></div>
                <div class="mb-3"><label class="form-label" for="confirmNewPassword">Confirm new password</label><input class="form-control" id="confirmNewPassword" type="password" minlength="8" autocomplete="new-password" required></div>
                <button class="btn btn-primary" type="submit">Update password</button>`;
            form.hidden = true;
            statusHost?.classList.add("d-none");
            form.parentElement?.appendChild(resetForm);
            resetForm.addEventListener("submit", async (event) => {
                event.preventDefault();
                const password = $("newPassword").value;
                if (password.length < 8) return message(statusHost, "Choose a password with at least 8 characters.");
                if (password !== $("confirmNewPassword").value) return message(statusHost, "The passwords do not match.");
                const button = resetForm.querySelector("button[type=submit]");
                button.disabled = true;
                try {
                    const { error } = await client.auth.updateUser({ password });
                    if (error) throw error;
                    resetForm.remove();
                    form.hidden = false;
                    message(statusHost, "Password updated. Sign in using your new password.", "success");
                    window.history.replaceState({}, document.title, window.location.pathname);
                } catch (error) {
                    message(statusHost, friendlyError(error));
                    button.disabled = false;
                }
            });
            return;
        }
        const emailInput = $("email");
        const passwordInput = $("password");
        const button = $("loginButton");
        const buttonText = $("loginButtonText");
        const status = $("loginMessage");
        const togglePassword = $("togglePassword");
        if (togglePassword && passwordInput) {
            togglePassword.addEventListener("click", () => {
                const visible = passwordInput.type === "password";
                passwordInput.type = visible ? "text" : "password";
                togglePassword.textContent = visible ? "Hide" : "Show";
                togglePassword.setAttribute("aria-label", visible ? "Hide password" : "Show password");
            });
        }

        form.addEventListener("submit", async (event) => {
            event.preventDefault();
            const email = emailInput.value.trim().toLowerCase();
            const password = passwordInput.value;
            if (!EMAIL_PATTERN.test(email)) return message(status, "Enter a valid email address.");
            if (password.length < 8) return message(status, "Password must contain at least 8 characters.");
            setBusy(button, "Signing in...", true);
            try {
                const { error } = await client.auth.signInWithPassword({ email, password });
                if (error) throw error;
                if ($("remember")?.checked) {
                    saveRememberedEmail(email);
                } else {
                    clearRememberedEmail();
                }
                if (buttonText) buttonText.textContent = "Opening dashboard...";
                window.location.assign("dashboard.html");
            } catch (error) {
                message(status, friendlyError(error));
                setBusy(button, "Sign in to dashboard", false);
            }
        });

        const remembered = getRememberedEmail();
        if (remembered && emailInput) {
            emailInput.value = remembered;
            if ($("remember")) $("remember").checked = true;
        }

        const forgot = $("forgotPassword");
        if (forgot) forgot.addEventListener("click", async (event) => {
            event.preventDefault();
            const email = emailInput.value.trim().toLowerCase();
            if (!EMAIL_PATTERN.test(email)) return message(status, "Enter your email address first, then select Forgot password.", "info");
            try {
                const { error } = await client.auth.resetPasswordForEmail(email, {
                    redirectTo: `${window.location.origin}/index.html?password-reset=1`
                });
                if (error) throw error;
                message(status, "If an account exists for that email, a password-reset link will be sent.", "success");
            } catch (error) {
                message(status, friendlyError(error));
            }
        });
    }

    async function initRegistration() {
        const form = $("registerForm");
        if (!form) return;
        const nameInput = $("registerName");
        const emailInput = $("registerEmail");
        const passwordInput = $("registerPassword");
        const confirmInput = $("confirmPassword");
        const button = $("registerButton");
        const status = $("registerMessage");

        form.addEventListener("submit", async (event) => {
            event.preventDefault();
            const name = nameInput.value.trim();
            const email = emailInput.value.trim().toLowerCase();
            const password = passwordInput.value;
            if (name.length < 2 || name.length > 80) return message(status, "Enter your name (2 to 80 characters).");
            if (!EMAIL_PATTERN.test(email)) return message(status, "Enter a valid email address.");
            if (password.length < 8) return message(status, "Choose a password with at least 8 characters.");
            if (password !== confirmInput.value) return message(status, "The passwords do not match.");

            setBusy(button, "Creating account...", true);
            try {
                const { data, error } = await client.auth.signUp({
                    email,
                    password,
                    options: {
                        data: { full_name: name },
                        emailRedirectTo: `${window.location.origin}/index.html`
                    }
                });
                if (error) throw error;
                form.reset();
                const confirmedImmediately = Boolean(data.session);
                message(status, confirmedImmediately
                    ? "Your account has been created. You can now sign in."
                    : "Account created. Check your email and confirm your address before signing in.", "success");
            } catch (error) {
                message(status, friendlyError(error));
            } finally {
                setBusy(button, "Create account", false);
            }
        });
    }

    if (!client) {
        console.error("Supabase client is unavailable. Check the CDN, project URL and publishable key.");
        if (window.location.pathname.toLowerCase().endsWith("dashboard.html")) {
            document.body.style.visibility = "visible";
            document.body.innerHTML = '<main class="container py-5"><div class="alert alert-danger">The secure account service could not load. Check your connection and try again.</div><a class="btn btn-primary" href="index.html">Return to login</a></main>';
        } else {
            const status = $("loginMessage") || $("registerMessage");
            message(status, "The secure account service could not load. Refresh the page and try again.");
        }
        return;
    }

    if (window.location.pathname.toLowerCase().endsWith("dashboard.html")) {
        startDashboard();
    } else {
        initLogin();
        initRegistration();
    }

    window.StudentPortalAuth = Object.freeze({
        logout: async function () { return client.auth.signOut(); },
        getSession: async function () { return client.auth.getSession(); },
        updatePassword: async function (password) { return client.auth.updateUser({ password }); }
    });
})();
