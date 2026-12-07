(function () {
    "use strict";
    const config = window.SUPABASE_CONFIG;
    if (!config || !config.url || !config.publishableKey) {
        console.error("Supabase configuration is missing.");
        return;
    }
    if (!window.supabase || typeof window.supabase.createClient !== "function") {
        console.error("Supabase JavaScript library failed to load.");
        return;
    }
    window.studentPortalSupabase = window.supabase.createClient(
        config.url,
        config.publishableKey,
        { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
    );
})();
