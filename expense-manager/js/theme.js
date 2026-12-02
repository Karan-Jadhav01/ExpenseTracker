/* =============================================================
   theme.js — light/dark mode toggle.

   The initial theme is applied by a tiny inline script in index.html
   so there is no flash before CSS loads. This module wires the
   button and remembers an explicit user choice in localStorage.
   ============================================================= */
(function (App) {
  "use strict";

  const STORAGE_KEY = "finora.theme.v1";
  let theme = "light";
  let initialized = false;

  function readSavedTheme() {
    try {
      const value = window.localStorage.getItem(STORAGE_KEY);
      return value === "light" || value === "dark" ? value : "";
    } catch (error) {
      return "";
    }
  }

  function systemTheme() {
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark" : "light";
  }

  function updateButton() {
    const label = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
    document.querySelectorAll(".js-theme-toggle").forEach(function (button) {
      const iconHost = button.querySelector("[data-icon]");
      if (iconHost && App.Utils) {
        iconHost.dataset.icon = theme === "dark" ? "sun" : "moon";
        iconHost.innerHTML = App.Utils.icon(iconHost.dataset.icon);
        iconHost.dataset.iconHydrated = "true";
      }
      button.setAttribute("aria-label", label);
      button.title = label;
    });
  }

  function apply(nextTheme, persist) {
    theme = nextTheme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", theme);
    if (persist) {
      try { window.localStorage.setItem(STORAGE_KEY, theme); } catch (error) { /* storage disabled */ }
    }
    updateButton();
    return theme;
  }

  function toggle() {
    return apply(theme === "dark" ? "light" : "dark", true);
  }

  function init() {
    if (initialized) return;
    initialized = true;

    const saved = readSavedTheme();
    apply(saved || systemTheme(), false);

    document.querySelectorAll(".js-theme-toggle").forEach(function (button) {
      button.addEventListener("click", toggle);
    });

    /* Follow the OS only until the user makes an explicit choice. */
    if (!saved && window.matchMedia) {
      const media = window.matchMedia("(prefers-color-scheme: dark)");
      const onChange = function (event) {
        if (!readSavedTheme()) apply(event.matches ? "dark" : "light", false);
      };
      if (media.addEventListener) media.addEventListener("change", onChange);
      else if (media.addListener) media.addListener(onChange);
    }
  }

  App.Theme = {
    init: init,
    toggle: toggle,
    get: function () { return theme; },
    set: function (value) { return apply(value, true); }
  };
})(window.App = window.App || {});
