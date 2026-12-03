/* =============================================================
   app.js — navigation, shared UI (modals, toasts, confirm) and boot
   ============================================================= */
(function (App) {
  "use strict";

  const U = App.Utils;
  const Store = App.Storage;
  const SIDEBAR_MOBILE = window.matchMedia("(max-width: 800px)");
  const SIDEBAR_KEY = "finora.sidebar.v1";

  const PAGES = {
    dashboard: { title: "Dashboard", subtitle: "A clear view of where your money goes." },
    expenses: { title: "Expenses", subtitle: "Search, filter and manage everything you spend." },
    income: { title: "Income", subtitle: "Keep track of all the money coming in." },
    categories: { title: "Categories", subtitle: "Organise spending in a way that makes sense to you." },
    reports: { title: "Reports & Analytics", subtitle: "Understand your habits with detailed insights." },
    profile: { title: "Profile", subtitle: "View and manage your personal information." }
  };

  let currentView = "dashboard";
  let onSubmitCallback = null;
  let onCloseCallback = null;
  let lastFocusedElement = null;

  /* ---------------- Modal helpers ---------------- */
  function closeModal(result) {
    const root = document.getElementById("modalRoot");
    if (!root || root.hidden) return;
    root.hidden = true;
    document.body.classList.remove("has-modal");
    const onClose = onCloseCallback;
    onSubmitCallback = null;
    onCloseCallback = null;
    if (onClose) onClose(result === true);
    if (lastFocusedElement && document.contains(lastFocusedElement)) lastFocusedElement.focus();
    lastFocusedElement = null;
  }

  function openModal(options) {
    const root = document.getElementById("modalRoot");
    if (!root) return;
    const form = document.getElementById("modalForm");

    lastFocusedElement = document.activeElement;
    onSubmitCallback = typeof options.onSubmit === "function" ? options.onSubmit : null;
    onCloseCallback = typeof options.onClose === "function" ? options.onClose : null;

    U.setText("modalTitle", options.title || "Dialog");
    U.setText("modalSubtitle", options.subtitle || "");
    U.setText("modalSubmit", options.submitLabel || "Save");
    const body = document.getElementById("modalBody");
    body.innerHTML = options.body || "";
    U.hydrateIcons(body);

    const submitButton = document.getElementById("modalSubmit");
    submitButton.classList.toggle("btn-danger", Boolean(options.danger));
    submitButton.classList.toggle("btn-primary", !options.danger);

    form.reset();
    form.onsubmit = async function (event) {
      event.preventDefault();
      if (submitButton.disabled) return;
      const callback = onSubmitCallback;
      if (!callback) {
        closeModal(true);
        return;
      }

      let result;
      try {
        result = callback(form);
      } catch (error) {
        toast(error && error.message ? error.message : "Could not save changes.", "error");
        return;
      }
      if (result === false) return;

      if (result && typeof result.then === "function") {
        const originalLabel = submitButton.textContent;
        submitButton.disabled = true;
        submitButton.textContent = "Saving…";
        try {
          const ok = await result;
          if (ok === false) return;
          closeModal(true);
        } catch (error) {
          toast(error && error.message ? error.message : "Could not save changes.", "error");
        } finally {
          submitButton.disabled = false;
          submitButton.textContent = originalLabel;
        }
      } else {
        closeModal(true);
      }
    };

    root.hidden = false;
    document.body.classList.add("has-modal");
    setTimeout(function () {
      const first = body.querySelector("input:not([type=hidden]), select, textarea");
      if (first) first.focus();
      else submitButton.focus();
    }, 30);
  }

  function confirm(options) {
    return new Promise(function (resolve) {
      openModal({
        title: options.title || "Are you sure?",
        subtitle: "",
        submitLabel: options.confirmLabel || "Confirm",
        danger: options.danger !== false,
        body: '<div class="confirm-box"><span class="confirm-icon">' + U.icon(options.danger === false ? "info" : "alert") +
          '</span><p>' + U.escapeHtml(options.message || "") + "</p></div>",
        onSubmit: function () { return true; },
        onClose: resolve
      });
    });
  }

  function toast(message, type) {
    const stack = document.getElementById("toastStack");
    if (!stack) return;
    const kind = type || "success";
    const item = document.createElement("div");
    item.className = "toast toast-" + kind;
    item.setAttribute("role", kind === "error" ? "alert" : "status");
    item.innerHTML = '<span class="toast-icon">' + U.icon(kind === "error" ? "alert" : "check") + "</span>" +
      '<span class="toast-text">' + U.escapeHtml(message) + "</span>";
    stack.appendChild(item);
    setTimeout(function () {
      item.classList.add("is-leaving");
      setTimeout(function () { if (item.parentNode) item.parentNode.removeChild(item); }, 260);
    }, 3400);
  }

  function setLoading(isLoading, message) {
    const overlay = document.getElementById("loadingOverlay");
    if (!overlay) return;
    if (message) U.setText("loadingText", message);
    overlay.hidden = !isLoading;
  }

  function setUser(user, userProfile) {
    const chip = document.getElementById("userChip");
    if (!chip) return;
    if (!user) {
      chip.hidden = true;
      return;
    }
    const name = (userProfile && userProfile.fullName) ||
      (user.user_metadata && user.user_metadata.full_name) ||
      String(user.email || "User").split("@")[0];
    U.setText("userDisplayName", name);
    U.setText("userEmail", user.email || "");

    const initialsEl = document.getElementById("userInitials");
    const avatarEl = document.getElementById("userAvatarImg");
    const avatarUrl = userProfile && userProfile.avatarUrl ? userProfile.avatarUrl : "";
    if (initialsEl) {
      U.setText("userInitials", U.initials(name));
      initialsEl.hidden = Boolean(avatarUrl);
    }
    if (avatarEl) {
      avatarEl.onload = function () {
        if (initialsEl) initialsEl.hidden = true;
        avatarEl.hidden = false;
      };
      avatarEl.onerror = function () {
        avatarEl.hidden = true;
        if (initialsEl) initialsEl.hidden = false;
      };
      if (avatarUrl) {
        avatarEl.src = avatarUrl;
        avatarEl.alt = name + "'s profile picture";
        avatarEl.hidden = false;
      } else {
        avatarEl.removeAttribute("src");
        avatarEl.alt = "";
        avatarEl.hidden = true;
      }
    }
    chip.hidden = false;
  }

  function initModalEvents() {
    const root = document.getElementById("modalRoot");
    if (root) {
      root.addEventListener("click", function (event) {
        if (event.target.closest("[data-modal-close]")) closeModal(false);
      });
    }
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        const rootEl = document.getElementById("modalRoot");
        if (rootEl && !rootEl.hidden) closeModal(false);
        else closeSidebar();
      }
    });
  }

  /* ---------------- Navigation ---------------- */
  function signedInName() {
    if (!App.Auth || !App.Auth.isAuthenticated()) return "";
    const profile = App.Auth.getProfile();
    const user = App.Auth.getUser();
    return (profile && profile.fullName) || (user && user.user_metadata && user.user_metadata.full_name) ||
      (user && user.email ? String(user.email).split("@")[0] : "");
  }

  function setView(name, updateHash) {
    /* Unauthenticated users never get access to the application views. */
    if (App.Auth && typeof App.Auth.isAuthenticated === "function" && !App.Auth.isAuthenticated()) return;
    if (!PAGES[name]) name = "dashboard";
    currentView = name;

    document.querySelectorAll("[data-nav]").forEach(function (button) {
      button.classList.toggle("is-active", button.dataset.nav === name);
    });
    document.querySelectorAll(".view").forEach(function (view) {
      view.classList.toggle("is-active", view.id === "view-" + name);
    });
    const userName = signedInName();
    U.setText("pageTitle", PAGES[name].title);
    U.setText("pageSubtitle", name === "dashboard" && userName
      ? "Welcome back, " + userName + ". Here's your money at a glance."
      : PAGES[name].subtitle);
    if (SIDEBAR_MOBILE.matches) closeMobileSidebar();
    window.scrollTo({ top: 0, behavior: "auto" });

    if (updateHash !== false && location.hash !== "#" + name) {
      history.replaceState(null, "", "#" + name);
    }
  }

  function sidebarPreference() {
    try { return localStorage.getItem(SIDEBAR_KEY) !== "closed"; } catch (error) { return true; }
  }

  function rememberSidebarPreference(open) {
    try { localStorage.setItem(SIDEBAR_KEY, open ? "open" : "closed"); } catch (error) { /* private mode */ }
  }

  function setSidebarA11y(open) {
    const sidebar = document.getElementById("sidebar");
    const menuButton = document.getElementById("menuBtn");
    if (sidebar) {
      if (open) {
        sidebar.removeAttribute("inert");
        sidebar.removeAttribute("aria-hidden");
      } else {
        sidebar.setAttribute("inert", "");
        sidebar.setAttribute("aria-hidden", "true");
      }
    }
    if (menuButton) {
      menuButton.setAttribute("aria-expanded", String(open));
      menuButton.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    }
  }

  function setDesktopSidebarOpen(open, remember) {
    const shell = document.getElementById("appShell");
    const sidebar = document.getElementById("sidebar");
    const menuButton = document.getElementById("menuBtn");
    if (!shell) return;
    if (!open && sidebar && sidebar.contains(document.activeElement) && menuButton) {
      menuButton.focus();
    }
    shell.classList.toggle("sidebar-collapsed", !open);
    setSidebarA11y(open);
    if (remember) rememberSidebarPreference(open);
  }

  function openMobileSidebar() {
    const sidebar = document.getElementById("sidebar");
    const overlay = document.getElementById("sidebarOverlay");
    if (!sidebar) return;
    sidebar.classList.add("is-open");
    if (overlay) overlay.hidden = false;
    document.body.classList.add("has-sidebar");
    setSidebarA11y(true);
    const target = sidebar.querySelector(".nav-item.is-active") || sidebar.querySelector(".nav-item");
    if (target) target.focus();
  }

  function closeMobileSidebar() {
    const sidebar = document.getElementById("sidebar");
    const overlay = document.getElementById("sidebarOverlay");
    const menuButton = document.getElementById("menuBtn");
    const hadFocus = sidebar ? sidebar.contains(document.activeElement) : false;
    if (sidebar) sidebar.classList.remove("is-open");
    if (overlay) overlay.hidden = true;
    document.body.classList.remove("has-sidebar");
    setSidebarA11y(false);
    if (hadFocus && menuButton) menuButton.focus();
  }

  function closeSidebar() {
    if (SIDEBAR_MOBILE.matches) {
      closeMobileSidebar();
      return;
    }
    const shell = document.getElementById("appShell");
    if (shell && !shell.classList.contains("sidebar-collapsed")) setDesktopSidebarOpen(false, true);
  }

  /* Applies the right sidebar mode after boot and when crossing the breakpoint. */
  function syncSidebar() {
    const shell = document.getElementById("appShell");
    const sidebar = document.getElementById("sidebar");
    const overlay = document.getElementById("sidebarOverlay");
    if (!shell || !sidebar) return;
    sidebar.classList.remove("is-open");
    if (overlay) overlay.hidden = true;
    document.body.classList.remove("has-sidebar");
    if (SIDEBAR_MOBILE.matches) {
      shell.classList.remove("sidebar-collapsed");
      setSidebarA11y(false);
    } else {
      setDesktopSidebarOpen(sidebarPreference(), false);
    }
  }

  function initNavigation() {
    document.querySelectorAll("[data-nav]").forEach(function (button) {
      button.addEventListener("click", function () { setView(button.dataset.nav); });
    });
    document.querySelectorAll("[data-goto]").forEach(function (button) {
      button.addEventListener("click", function () { setView(button.dataset.goto); });
    });

    const menuButton = document.getElementById("menuBtn");
    const overlay = document.getElementById("sidebarOverlay");
    const closeButton = document.getElementById("sidebarCloseBtn");

    if (menuButton) {
      menuButton.addEventListener("click", function () {
        const shell = document.getElementById("appShell");
        if (SIDEBAR_MOBILE.matches) {
          const sidebar = document.getElementById("sidebar");
          if (sidebar.classList.contains("is-open")) closeMobileSidebar();
          else openMobileSidebar();
        } else {
          setDesktopSidebarOpen(shell.classList.contains("sidebar-collapsed"), true);
        }
      });
    }
    if (overlay) overlay.addEventListener("click", closeMobileSidebar);
    if (closeButton) {
      closeButton.addEventListener("click", function () {
        if (SIDEBAR_MOBILE.matches) closeMobileSidebar();
        else setDesktopSidebarOpen(false, true);
      });
    }

    syncSidebar();
    if (SIDEBAR_MOBILE.addEventListener) SIDEBAR_MOBILE.addEventListener("change", syncSidebar);
    else if (SIDEBAR_MOBILE.addListener) SIDEBAR_MOBILE.addListener(syncSidebar);

    window.addEventListener("hashchange", function () {
      const name = location.hash.replace("#", "");
      if (PAGES[name] && name !== currentView) setView(name, false);
    });
  }

  /* ---------------- Refresh all views after any data change ---------------- */
  function refresh() {
    if (App.Dashboard) App.Dashboard.render();
    if (App.Expenses) App.Expenses.render();
    if (App.Income) App.Income.render();
    if (App.Categories) App.Categories.render();
    if (App.Reports) App.Reports.render();
    if (App.Profile) App.Profile.render();

    const counts = Store.count();
    U.setText("navExpenseCount", String(counts.expenses));
    U.setText("navIncomeCount", String(counts.incomes));

    const userName = signedInName();
    if (currentView === "dashboard" && userName) {
      U.setText("pageSubtitle", "Welcome back, " + userName + ". Here's your money at a glance.");
    }
  }

  function initQuickActions() {
    document.getElementById("quickAddExpense")?.addEventListener("click", function () { App.Expenses.openForm(null); });
    document.getElementById("quickAddIncome")?.addEventListener("click", function () { App.Income.openForm(null); });

    document.getElementById("resetDataBtn")?.addEventListener("click", async function () {
      const confirmed = await confirm({
        title: "Reset all data?",
        message: "This permanently deletes all of your expenses, income records and custom categories from Supabase. This cannot be undone.",
        confirmLabel: "Delete everything",
        danger: true
      });
      if (!confirmed) return;
      setLoading(true, "Resetting your data…");
      try {
        await Store.resetAll();
        toast("All data has been reset to defaults.", "success");
      } catch (error) {
        toast(error && error.message ? error.message : "Could not reset your data.", "error");
      } finally {
        setLoading(false);
      }
    });

    document.getElementById("userChipBtn")?.addEventListener("click", function () {
      App.setView("profile");
    });

    document.getElementById("logoutBtn")?.addEventListener("click", async function () {
      const confirmed = await confirm({
        title: "Log out?",
        message: "Do you want to log out of your account?",
        confirmLabel: "Log out",
        danger: false
      });
      if (!confirmed) return;
      if (App.Auth) App.Auth.signOut();
    });
  }

  function boot() {
    U.hydrateIcons();
    if (App.Theme) App.Theme.init();

    App.Categories.init();
    App.Expenses.init();
    App.Income.init();
    App.Reports.init();
    if (App.Profile) App.Profile.init();
    initModalEvents();
    initNavigation();
    initQuickActions();

    Store.subscribe(refresh);
    refresh();

    /* Auth.init() checks the Supabase session and only then loads user data. */
    if (App.Auth) App.Auth.init();
    else {
      setLoading(false);
      setView(location.hash.replace("#", "") || "dashboard", false);
    }
  }

  App.UI = {
    openModal: openModal,
    closeModal: closeModal,
    confirm: confirm,
    toast: toast,
    setLoading: setLoading,
    setUser: setUser
  };
  App.setView = setView;
  App.refresh = refresh;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(window.App = window.App || {});
