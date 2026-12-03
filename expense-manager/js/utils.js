/* =============================================================
   utils.js — small shared helpers used by every module
   ============================================================= */
(function (App) {
  "use strict";

  /* Inline SVG icons keep the app self-contained (no icon font / network). */
  const ICON_PATHS = {
    wallet: '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H18a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7.5Z"/><path d="M3 8h15a3 3 0 0 1 3 3v2h-5a2 2 0 0 0 0 4h5"/><circle cx="17" cy="14" r=".8" fill="currentColor" stroke="none"/>',
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    receipt: '<path d="M5 3h14v18l-3-2-4 2-4-2-3 2V3Z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    "trending-up": '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    "trending-down": '<path d="m3 7 6 6 4-4 8 8"/><path d="M15 17h6v-6"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.2 7.5 9.5 4.4-1.3 7.5-4.9 7.5-9.5V6L12 3Z"/><path d="m9 12 2 2 4-4"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 6.2"/><path d="M20 5v6h-6"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    scale: '<path d="M12 3v18M7 21h10M5 7h14l3 7H2l3-7Z"/><path d="M5 7 2 14a3 3 0 0 0 6 0L5 7ZM19 7l-3 7a3 3 0 0 0 6 0l-3-7Z"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
    close: '<path d="M6 6 18 18M18 6 6 18"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4 11.5-11.5Z"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/><path d="M10 11v6M14 11v6"/>',
    piggy: '<path d="M4 12a7 7 0 0 1 7-7h3a7 7 0 0 1 6.7 5l1.3.5v4l-2 .7A7 7 0 0 1 17 18v3h-3v-2h-4v2H7v-3a7 7 0 0 1-3-5.5V12Z"/><path d="M7 10h.01"/><path d="M15 5.5a5 5 0 0 0-4-2"/>',
    percent: '<path d="m19 5-14 14"/><circle cx="7.5" cy="7.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/>',
    award: '<circle cx="12" cy="9" r="6"/><path d="m8.5 14-1.5 7 5-3 5 3-1.5-7"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    check: '<path d="m5 12 5 5L20 7"/>',
    alert: '<path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 10v4M12 17h.01"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    tag: '<path d="M20 13 12 21 3 12V3h9l8 8a2 2 0 0 1 0 2Z"/><circle cx="7.5" cy="7.5" r="1.2"/>',
    "credit-card": '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    camera: '<path d="M4 8h3l1.4-2h7.2L17 8h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13.5" r="3.5"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m4 17 5-5 4 4 3-3 4 4"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9 2 2-2 2 2 2-3 3-2-2-2 2"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
    "eye-off": '<path d="M3 3 21 21"/><path d="M10.6 6.2A9.7 9.7 0 0 1 12 6c6 0 9.5 6 9.5 6a17.4 17.4 0 0 1-3.2 4.1M6.2 6.7A17.6 17.6 0 0 0 2.5 12S6 18 12 18a9.4 9.4 0 0 0 4-.9"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    logout: '<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4"/><path d="M15 16l4-4-4-4M19 12H9"/>',
    "arrow-left": '<path d="M19 12H5M11 18l-6-6 6-6"/>'
  };

  function icon(name) {
    const path = ICON_PATHS[name] || ICON_PATHS.info;
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + path + "</svg>";
  }

  function hydrateIcons(root) {
    (root || document).querySelectorAll("[data-icon]").forEach(function (node) {
      if (!node.dataset.iconHydrated) {
        node.innerHTML = icon(node.dataset.icon);
        node.dataset.iconHydrated = "true";
      }
    });
  }

  const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
  const dateFormatter = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "short", year: "numeric" });

  function money(value) {
    return currency.format(Number(value) || 0);
  }

  function compactMoney(value) {
    const n = Number(value) || 0;
    const abs = Math.abs(n);
    const sign = n < 0 ? "-" : "";
    if (abs >= 1000000) return sign + "$" + (abs / 1000000).toFixed(1).replace(/\.0$/, "") + "m";
    if (abs >= 1000) return sign + "$" + (abs / 1000).toFixed(1).replace(/\.0$/, "") + "k";
    return money(n);
  }

  function escapeHtml(value) {
    return String(value === null || value === undefined ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function uid(prefix) {
    return (prefix || "id") + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
  }

  /* Strict YYYY-MM-DD validation (rejects impossible dates like 2026-02-30). */
  function isValidEmail(value) {
    return typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
  }

  /* Phone numbers are optional; if provided, accept common formats with 7-15 digits. */
  function isValidPhone(value) {
    if (value === null || value === undefined) return true;
    const text = String(value).trim();
    if (!text) return true;
    if (!/^\+?[0-9()\s.-]+$/.test(text)) return false;
    const digits = text.replace(/\D/g, "");
    return digits.length >= 7 && digits.length <= 15;
  }

  /* Date of birth is optional; if provided it must be a real, non-future date. */
  function isValidDateOfBirth(value) {
    if (value === null || value === undefined || String(value).trim() === "") return true;
    const text = String(value).trim();
    if (!isValidDate(text)) return false;
    const dob = parseDate(text);
    const today = parseDate(todayISO());
    if (dob > today) return false;
    const minDate = new Date(today.getFullYear() - 120, today.getMonth(), today.getDate());
    return dob >= minDate;
  }

  function initials(name) {
    const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "?";
    return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
  }

  function isValidDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parts = value.split("-").map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    return d.getFullYear() === parts[0] && d.getMonth() === parts[1] - 1 && d.getDate() === parts[2];
  }

  function parseDate(value) {
    if (!isValidDate(value)) return null;
    const parts = value.split("-").map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function toISO(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + d;
  }

  function todayISO() {
    return toISO(new Date());
  }

  function formatDate(value) {
    const d = parseDate(value);
    return d ? dateFormatter.format(d) : "Invalid date";
  }

  function relativeDate(value) {
    const d = parseDate(value);
    if (!d) return "Invalid date";
    const today = parseDate(todayISO());
    const diff = Math.round((today - d) / 86400000);
    if (diff === 0) return "Today";
    if (diff === 1) return "Yesterday";
    if (diff > 1 && diff < 7) return diff + " days ago";
    return formatDate(value);
  }

  function monthKey(value) {
    return typeof value === "string" && value.length >= 7 ? value.slice(0, 7) : "";
  }

  function monthLabel(key, short) {
    const parts = String(key).split("-");
    if (parts.length !== 2) return String(key);
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, 1);
    const month = new Intl.DateTimeFormat("en-US", { month: short === false ? "long" : "short" }).format(d);
    const year = short === false ? String(d.getFullYear()) : String(d.getFullYear()).slice(2);
    return month + " " + year;
  }

  function shiftMonth(key, delta) {
    const parts = String(key).split("-");
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1 + delta, 1);
    return toISO(d).slice(0, 7);
  }

  function lastDayOfMonth(key) {
    const parts = String(key).split("-");
    return toISO(new Date(Number(parts[0]), Number(parts[1]), 0));
  }

  function rangeForPreset(preset) {
    const now = new Date();
    const thisMonth = toISO(now).slice(0, 7);

    switch (preset) {
      case "lastMonth": {
        const key = shiftMonth(thisMonth, -1);
        return { from: key + "-01", to: lastDayOfMonth(key), label: monthLabel(key, false) };
      }
      case "last3": {
        const key = shiftMonth(thisMonth, -2);
        return { from: key + "-01", to: lastDayOfMonth(thisMonth), label: "Last 3 months" };
      }
      case "thisYear":
        return { from: now.getFullYear() + "-01-01", to: now.getFullYear() + "-12-31", label: "Year " + now.getFullYear() };
      case "all":
        return { from: "2000-01-01", to: "2100-12-31", label: "All time" };
      case "custom":
        return null;
      case "thisMonth":
      default:
        return { from: thisMonth + "-01", to: lastDayOfMonth(thisMonth), label: monthLabel(thisMonth, false) };
    }
  }

  function sum(items, getter) {
    return (items || []).reduce(function (total, item) {
      return total + (Number(getter ? getter(item) : item) || 0);
    }, 0);
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function debounce(fn, wait) {
    let timer;
    return function () {
      const args = arguments;
      const self = this;
      clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(self, args); }, wait || 150);
    };
  }

  function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function plural(count, singular, pluralForm) {
    return count === 1 ? singular : (pluralForm || singular + "s");
  }

  App.Utils = {
    icon: icon,
    hydrateIcons: hydrateIcons,
    money: money,
    compactMoney: compactMoney,
    escapeHtml: escapeHtml,
    uid: uid,
    isValidEmail: isValidEmail,
    isValidPhone: isValidPhone,
    isValidDateOfBirth: isValidDateOfBirth,
    initials: initials,
    isValidDate: isValidDate,
    parseDate: parseDate,
    toISO: toISO,
    todayISO: todayISO,
    formatDate: formatDate,
    relativeDate: relativeDate,
    monthKey: monthKey,
    monthLabel: monthLabel,
    shiftMonth: shiftMonth,
    lastDayOfMonth: lastDayOfMonth,
    rangeForPreset: rangeForPreset,
    sum: sum,
    clamp: clamp,
    debounce: debounce,
    setText: setText,
    plural: plural
  };
})(window.App = window.App || {});
