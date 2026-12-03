/* =============================================================
   config.js — PUBLIC Supabase settings.

   Replace the two placeholders below with values from your
   Supabase project: Project Settings -> API.

   The anon / publishable key is safe to use in the browser ONLY
   when Row Level Security (RLS) is enabled (see supabase/schema.sql).
   NEVER put a service_role / secret key in this file.
   ============================================================= */
window.FINORA_CONFIG = {
  supabaseUrl: "https://giaidnijhzafsgtvhztj.supabase.co",
  supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdpYWlkbmlqaHphZnNndHZoenRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI1OTgyNzEsImV4cCI6MjEwODE3NDI3MX0.DWVZ_Ewf25MZyUNnmhn_QsC0MKpdQzEs6SbMn43bUR4",

  /* Optional: explicit auth redirect URL. Leave empty to use the
     current page address automatically (recommended).
     When the app is served from GitHub Pages, this URL is used for
     email-confirmation and password-reset links. Localhost keeps
     using its own address so local development still works. */
  redirectTo: "",
  productionRedirectTo: "https://karan-jadhav01.github.io/ExpenseTracker/"
};

window.FINORA_CONFIG.isConfigured = function () {
  return Boolean(
    this.supabaseUrl &&
    this.supabaseAnonKey &&
    this.supabaseUrl.indexOf("YOUR_SUPABASE") === -1 &&
    this.supabaseAnonKey.indexOf("YOUR_SUPABASE") === -1
  );
};
