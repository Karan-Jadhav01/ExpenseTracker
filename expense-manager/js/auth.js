/* =============================================================
   auth.js — Supabase Authentication, session handling and auth UI.

   Profiles, expenses, income and categories are only loaded for the
   user returned by Supabase Auth. No financial data is ever read
   before a valid session exists.
   ============================================================= */
(function (App) {
  "use strict";

  const U = App.Utils;
  let client = null;
  let currentUser = null;
  let profile = null;
  let initialized = false;
  let signingIn = false;
  let recoveryMode = false;

  const LOCAL_HOSTS = /^(localhost|127\.0\.0\.1|\[::1\])$/i;

  function redirectUrl() {
    const config = window.FINORA_CONFIG || {};
    const configured = String(config.redirectTo || "").trim();
    if (configured) return configured;

    /* GitHub Pages deployments use the canonical production URL so auth
       emails never fall back to a localhost address. Local development
       keeps the address it was opened from. */
    const production = String(config.productionRedirectTo || "").trim();
    const isGitHubPages = /\.github\.io$/i.test(window.location.hostname);
    if (production && (isGitHubPages || window.location.protocol === "file:")) return production;

    return window.location.href.split("#")[0];
  }

  function showMessage(id, message, kind) {
    const element = document.getElementById(id);
    if (!element) return;
    element.textContent = message;
    element.classList.toggle("is-success", kind === "success");
    element.classList.toggle("is-error", kind === "error");
    element.hidden = !message;
  }

  function clearMessages() {
    ["loginMessage", "registerMessage", "forgotMessage", "resetMessage"].forEach(function (id) {
      showMessage(id, "", "");
    });
    document.querySelectorAll(".auth-form .field-error").forEach(function (node) { node.textContent = ""; });
  }

  function setFieldError(form, fieldId, message) {
    const target = form.querySelector('[data-error-for="' + fieldId + '"]');
    if (target) target.textContent = message;
    return !message;
  }

  function setBusy(form, busy, label) {
    const button = form.querySelector('[type="submit"]');
    if (!button) return;
    button.disabled = busy;
    if (busy) {
      button.dataset.originalLabel = button.textContent;
      button.textContent = label || "Please wait…";
    } else if (button.dataset.originalLabel) {
      button.textContent = button.dataset.originalLabel;
      delete button.dataset.originalLabel;
    }
  }

  function showAuth(mode) {
    const appShell = document.getElementById("appShell");
    const authScreen = document.getElementById("authScreen");
    if (appShell) appShell.hidden = true;
    if (authScreen) authScreen.hidden = false;
    /* The auth screen is only ever shown once session checks are finished. */
    if (App.UI) App.UI.setLoading(false);

    const tabs = document.getElementById("authTabs");
    if (tabs) tabs.hidden = mode === "forgot" || mode === "reset";

    document.querySelectorAll("[data-auth-tab]").forEach(function (tab) {
      tab.classList.toggle("is-active", tab.dataset.authTab === mode);
    });
    ["login", "register", "forgot", "reset"].forEach(function (name) {
      const form = document.getElementById(name + "Form");
      if (form) form.hidden = name !== mode;
    });
    clearMessages();

    const activeForm = document.getElementById(mode + "Form");
    const firstInput = activeForm && activeForm.querySelector("input");
    if (firstInput) setTimeout(function () { firstInput.focus(); }, 30);
  }

  function showApp() {
    const authScreen = document.getElementById("authScreen");
    const appShell = document.getElementById("appShell");
    if (authScreen) authScreen.hidden = true;
    if (appShell) appShell.hidden = false;
  }

  function friendlyError(error) {
    const message = String((error && error.message) || error || "Something went wrong.");
    if (/invalid login credentials/i.test(message)) return "Invalid email or password.";
    if (/email not confirmed/i.test(message)) return "Please confirm your email address before signing in.";
    if (/user already registered/i.test(message)) return "An account with this email already exists. Try signing in.";
    if (/password should be at least/i.test(message)) return "Password is too short. Use at least 8 characters.";
    if (/failed to fetch|network|fetch failed/i.test(message)) {
      return "Could not reach Supabase. Check your connection and project URL.";
    }
    return message;
  }

  async function resolveProfile(user) {
    let result = null;
    try {
      result = await App.Database.fetchProfile(user.id);
      if (!result) {
        const name = (user.user_metadata && user.user_metadata.full_name) ||
          String(user.email || "").split("@")[0];
        result = await App.Database.upsertProfile(user.id, name, user.email || "");
      }
    } catch (error) {
      console.warn("Finora: profile could not be loaded", error);
      result = {
        id: user.id,
        fullName: (user.user_metadata && user.user_metadata.full_name) || String(user.email || "").split("@")[0],
        email: user.email || "",
        phoneNumber: "",
        dateOfBirth: "",
        gender: "",
        avatarUrl: "",
        createdAt: null,
        updatedAt: null
      };
    }
    return result;
  }

  async function handleSignedIn(user) {
    if (signingIn) return;
    if (currentUser && currentUser.id === user.id) return;
    signingIn = true;
    currentUser = user;
    App.UI.setLoading(true, "Loading your data…");

    try {
      profile = await resolveProfile(user);
      await App.Storage.loadForUser(user);
      App.UI.setUser(user, profile);
      showApp();

      if (!recoveryMode) {
        const hash = location.hash.replace("#", "");
        const validViews = ["dashboard", "expenses", "income", "categories", "reports", "profile"];
        const view = validViews.indexOf(hash) >= 0 ? hash : "dashboard";
        /* Keep a deep link such as #reports, but replace #login/# with #dashboard. */
        App.setView(view, hash === view ? false : true);
      }
      App.refresh();
      U.hydrateIcons();
    } catch (error) {
      console.error("Finora: sign-in data load failed", error);
      App.UI.toast(friendlyError(error), "error");
      currentUser = null;
      profile = null;
      App.Storage.clear();
      App.UI.setUser(null, null);
      showAuth("login");
      showMessage("loginMessage", "Signed in, but your data could not be loaded. Please try again.", "error");
    } finally {
      signingIn = false;
      recoveryMode = false;
      App.UI.setLoading(false);
    }
  }

  function handleSignedOut() {
    currentUser = null;
    profile = null;
    recoveryMode = false;
    App.Storage.clear();
    App.UI.setUser(null, null);
    showAuth("login");
    App.UI.setLoading(false);
    if (location.hash !== "#login") history.replaceState(null, "", "#login");
  }

  function initPasswordToggles() {
    document.querySelectorAll("[data-password-toggle]").forEach(function (button) {
      const input = document.getElementById(button.getAttribute("aria-controls"));
      if (!input) return;
      button.addEventListener("click", function (event) {
        event.preventDefault();
        const show = input.type === "password";
        input.type = show ? "text" : "password";
        button.setAttribute("aria-pressed", String(show));
        button.setAttribute("aria-label", show ? "Hide password" : "Show password");
        const icon = button.querySelector("[data-icon]");
        if (icon) {
          icon.dataset.icon = show ? "eye-off" : "eye";
          icon.removeAttribute("data-icon-hydrated");
          U.hydrateIcons(button);
        }
      });
    });
  }

  function wireForms() {
    initPasswordToggles();
    document.addEventListener("click", function (event) {
      const tab = event.target.closest("[data-auth-tab]");
      if (tab) showAuth(tab.dataset.authTab);
    });

    document.getElementById("loginForm")?.addEventListener("submit", async function (event) {
      event.preventDefault();
      const form = event.currentTarget;
      const email = document.getElementById("loginEmail").value.trim();
      const password = document.getElementById("loginPassword").value;
      let valid = true;
      valid = setFieldError(form, "loginEmail", U.isValidEmail(email) ? "" : "Enter a valid email address.") && valid;
      valid = setFieldError(form, "loginPassword", password ? "" : "Enter your password.") && valid;
      if (!valid) return;

      setBusy(form, true, "Signing in…");
      try {
        const { error } = await client.auth.signInWithPassword({ email: email, password: password });
        if (error) throw error;
        const { data } = await client.auth.getSession();
        if (data && data.session) await handleSignedIn(data.session.user);
      } catch (error) {
        const message = friendlyError(error);
        showMessage("loginMessage", message, "error");
        App.UI.toast(message, "error");
      } finally {
        setBusy(form, false);
      }
    });

    document.getElementById("registerForm")?.addEventListener("submit", async function (event) {
      event.preventDefault();
      const form = event.currentTarget;
      const name = document.getElementById("registerName").value.trim();
      const email = document.getElementById("registerEmail").value.trim();
      const password = document.getElementById("registerPassword").value;
      const confirm = document.getElementById("registerConfirm").value;
      let valid = true;
      valid = setFieldError(form, "registerName", name.length >= 2 ? "" : "Enter your full name.") && valid;
      valid = setFieldError(form, "registerEmail", U.isValidEmail(email) ? "" : "Enter a valid email address.") && valid;
      valid = setFieldError(form, "registerPassword", password.length >= 8 ? "" : "Use at least 8 characters.") && valid;
      valid = setFieldError(form, "registerConfirm", confirm === password && confirm ? "" : "Passwords do not match.") && valid;
      if (!valid) return;

      setBusy(form, true, "Creating account…");
      try {
        const { data, error } = await client.auth.signUp({
          email: email,
          password: password,
          options: { data: { full_name: name }, emailRedirectTo: redirectUrl() }
        });
        if (error) throw error;
        if (data && data.session) {
          await handleSignedIn(data.session.user);
          App.UI.toast("Welcome to Finora!", "success");
        } else {
          showAuth("login");
          showMessage("loginMessage", "Account created. Check your email to confirm it, then sign in.", "success");
          App.UI.toast("Registration successful. Please confirm your email.", "success");
        }
      } catch (error) {
        const message = friendlyError(error);
        showMessage("registerMessage", message, "error");
        App.UI.toast(message, "error");
      } finally {
        setBusy(form, false);
      }
    });

    document.getElementById("forgotForm")?.addEventListener("submit", async function (event) {
      event.preventDefault();
      const form = event.currentTarget;
      const email = document.getElementById("forgotEmail").value.trim();
      if (!setFieldError(form, "forgotEmail", U.isValidEmail(email) ? "" : "Enter a valid email address.")) return;

      setBusy(form, true, "Sending email…");
      try {
        const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: redirectUrl() });
        if (error) throw error;
        showMessage("forgotMessage", "Password reset link sent. Check your inbox.", "success");
        App.UI.toast("Reset link sent.", "success");
      } catch (error) {
        const message = friendlyError(error);
        showMessage("forgotMessage", message, "error");
        App.UI.toast(message, "error");
      } finally {
        setBusy(form, false);
      }
    });

    document.getElementById("resetForm")?.addEventListener("submit", async function (event) {
      event.preventDefault();
      const form = event.currentTarget;
      const password = document.getElementById("resetPassword").value;
      const confirm = document.getElementById("resetConfirm").value;
      let valid = true;
      valid = setFieldError(form, "resetPassword", password.length >= 8 ? "" : "Use at least 8 characters.") && valid;
      valid = setFieldError(form, "resetConfirm", confirm === password && confirm ? "" : "Passwords do not match.") && valid;
      if (!valid) return;

      setBusy(form, true, "Updating password…");
      try {
        const { error } = await client.auth.updateUser({ password: password });
        if (error) throw error;
        App.UI.toast("Password updated. Please sign in.", "success");
        await client.auth.signOut();
        showAuth("login");
        showMessage("loginMessage", "Password updated. Sign in with your new password.", "success");
      } catch (error) {
        const message = friendlyError(error);
        showMessage("resetMessage", message, "error");
        App.UI.toast(message, "error");
      } finally {
        setBusy(form, false);
      }
    });
  }

  function init() {
    if (initialized) return;
    initialized = true;

    client = App.SupabaseClient.getClient();
    wireForms();

    if (!client) {
      const notice = document.getElementById("authSetupNotice");
      if (notice) notice.hidden = false;
      showAuth("login");
      return;
    }

    client.auth.onAuthStateChange(function (event, session) {
      if (event === "PASSWORD_RECOVERY") {
        recoveryMode = true;
        showAuth("reset");
        return;
      }
      if (event === "SIGNED_OUT") {
        handleSignedOut();
        return;
      }
      if (session && session.user && (event === "SIGNED_IN" || event === "TOKEN_REFRESHED")) {
        if (!recoveryMode) handleSignedIn(session.user);
      }
    });

    /* Supabase puts reset tokens in the URL hash. Let its listener handle those. */
    const isRecoveryLink = /type=recovery/.test(location.href) || /access_token=/.test(location.href);
    if (isRecoveryLink) {
      showAuth("reset");
      return;
    }

    App.UI.setLoading(true, "Checking your session…");
    client.auth.getSession().then(function (response) {
      if (response && response.data && response.data.session) {
        handleSignedIn(response.data.session.user);
      } else {
        handleSignedOut();
      }
    }).catch(function (error) {
      console.warn("Finora: session check failed", error);
      handleSignedOut();
      App.UI.toast(friendlyError(error), "error");
    });
  }

  async function signOut() {
    if (!client) {
      handleSignedOut();
      return;
    }
    try {
      const { error } = await client.auth.signOut();
      if (error) throw error;
    } catch (error) {
      App.UI.toast(friendlyError(error), "error");
    }
    handleSignedOut();
    App.UI.toast("You have been signed out.", "success");
  }

  /* Called by the Profile page after a successful save so every view sees fresh data. */
  function setProfile(nextProfile) {
    profile = nextProfile;
    if (currentUser) App.UI.setUser(currentUser, profile);
  }

  App.Auth = {
    init: init,
    signOut: signOut,
    isAuthenticated: function () { return Boolean(currentUser); },
    getUser: function () { return currentUser; },
    getProfile: function () { return profile; },
    setProfile: setProfile
  };
})(window.App = window.App || {});
