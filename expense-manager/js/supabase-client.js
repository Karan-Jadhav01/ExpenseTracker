/* =============================================================
   supabase-client.js — creates ONE shared Supabase client.
   The UMD script from the CDN must be loaded before this file.
   ============================================================= */
(function (App) {
  "use strict";

  let client = null;
  let attempted = false;

  function getClient() {
    if (attempted) return client;
    attempted = true;

    const config = window.FINORA_CONFIG || {};
    if (typeof config.isConfigured !== "function" || !config.isConfigured()) {
      console.warn("Finora: Supabase is not configured. Open js/config.js and add your project URL and anon key.");
      return null;
    }
    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      console.error("Finora: the Supabase JavaScript client failed to load. Check your internet connection and the CDN script tag.");
      return null;
    }

    client = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey, {
      auth: {
        persistSession: true,       // session survives a browser refresh
        autoRefreshToken: true,     // keeps the session alive
        detectSessionInUrl: true    // needed for password-reset links
      }
    });
    return client;
  }

  App.SupabaseClient = { getClient: getClient };
})(window.App = window.App || {});
