/* =============================================================
   charts.js — tiny SVG chart helpers (no external libraries)
   ============================================================= */
(function (App) {
  "use strict";

  const U = App.Utils;
  const W = 680;
  const H = 260;
  const PAD = { top: 18, right: 16, bottom: 38, left: 54 };
  const PLOT_W = W - PAD.left - PAD.right;
  const PLOT_H = H - PAD.top - PAD.bottom;
  let gradientCounter = 0;

  function empty(message) {
    return '<div class="chart-empty"><span class="icon">' + U.icon("chart") +
      '</span><p>' + U.escapeHtml(message || "No data for this period") + "</p></div>";
  }

  function niceAxisMax(max) {
    if (!max || max <= 0) return 4;
    const rough = max / 4;
    const power = Math.pow(10, Math.floor(Math.log10(rough)));
    const n = rough / power;
    let step;
    if (n <= 1) step = 1;
    else if (n <= 2) step = 2;
    else if (n <= 2.5) step = 2.5;
    else if (n <= 5) step = 5;
    else step = 10;
    return step * power * 4;
  }

  function gridLines(axisMax) {
    let html = "";
    for (let i = 0; i <= 4; i++) {
      const value = (axisMax / 4) * i;
      const y = PAD.top + PLOT_H - (i / 4) * PLOT_H;
      html += '<line class="grid-line" x1="' + PAD.left + '" y1="' + y + '" x2="' + (W - PAD.right) + '" y2="' + y + '" />';
      html += '<text class="axis-label" x="' + (PAD.left - 8) + '" y="' + (y + 4) + '" text-anchor="end">' +
        U.escapeHtml(U.compactMoney(value)) + "</text>";
    }
    return html;
  }

  function xLabels(labels) {
    if (!labels.length) return "";
    const step = PLOT_W / labels.length;
    let html = "";
    labels.forEach(function (label, i) {
      const x = PAD.left + step * i + step / 2;
      html += '<text class="axis-label" x="' + x.toFixed(1) + '" y="' + (H - 14) + '" text-anchor="middle">' +
        U.escapeHtml(label) + "</text>";
    });
    return html;
  }

  function legend(series) {
    return '<div class="chart-legend">' + series.map(function (s) {
      return '<span><i style="background:' + U.escapeHtml(s.color) + '"></i>' + U.escapeHtml(s.name) + "</span>";
    }).join("") + "</div>";
  }

  function svgOpen(label) {
    return '<svg class="chart-svg" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="' +
      U.escapeHtml(label) + '">';
  }

  /* -------- Grouped bar chart: labels + series [{name, color, values}] -------- */
  function bars(labels, series, label) {
    if (!labels.length || !series.length) return empty();
    const max = Math.max.apply(null, series.reduce(function (all, s) { return all.concat(s.values); }, [0]));
    const axisMax = niceAxisMax(max);
    const groupW = PLOT_W / labels.length;
    const gap = 5;
    const slotW = groupW - 16;
    const barW = Math.max(5, (slotW - gap * (series.length - 1)) / series.length);
    let html = svgOpen(label || "Bar chart") + gridLines(axisMax);

    labels.forEach(function (labelText, i) {
      const groupX = PAD.left + groupW * i + (groupW - slotW) / 2;
      series.forEach(function (s, sIndex) {
        const value = Number(s.values[i]) || 0;
        const barH = Math.max(value > 0 ? 2 : 0, (value / axisMax) * PLOT_H);
        const x = groupX + sIndex * (barW + gap);
        const y = PAD.top + PLOT_H - barH;
        html += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + barW.toFixed(1) +
          '" height="' + barH.toFixed(1) + '" rx="4" fill="' + U.escapeHtml(s.color) + '">' +
          "<title>" + U.escapeHtml(s.name + " · " + labelText + ": " + U.money(value)) + "</title></rect>";
      });
    });

    html += xLabels(labels) + "</svg>" + legend(series);
    return html;
  }

  /* -------- Line chart: labels + series [{name, color, values}] -------- */
  function lines(labels, series, label) {
    if (!labels.length || !series.length) return empty();
    const max = Math.max.apply(null, series.reduce(function (all, s) { return all.concat(s.values); }, [0]));
    const axisMax = niceAxisMax(max);
    const step = labels.length > 1 ? PLOT_W / (labels.length - 1) : 0;
    let html = svgOpen(label || "Line chart") + gridLines(axisMax);

    series.forEach(function (s, sIndex) {
      const points = s.values.map(function (value, i) {
        const x = PAD.left + (labels.length > 1 ? step * i : PLOT_W / 2);
        const y = PAD.top + PLOT_H - ((Number(value) || 0) / axisMax) * PLOT_H;
        return { x: x, y: y, value: Number(value) || 0 };
      });
      const pointString = points.map(function (p) { return p.x.toFixed(1) + "," + p.y.toFixed(1); }).join(" ");

      if (sIndex === 0) {
        const gradientId = "chartGradient" + (++gradientCounter);
        html += '<defs><linearGradient id="' + gradientId + '" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0%" stop-color="' + U.escapeHtml(s.color) + '" stop-opacity="0.26"/>' +
          '<stop offset="100%" stop-color="' + U.escapeHtml(s.color) + '" stop-opacity="0"/>' +
          "</linearGradient></defs>";
        const baseline = PAD.top + PLOT_H;
        html += '<polygon points="' + pointString + " " + (PAD.left + (labels.length > 1 ? PLOT_W : PLOT_W / 2)).toFixed(1) +
          "," + baseline + " " + PAD.left + "," + baseline + '" fill="url(#' + gradientId + ')" />';
      }

      html += '<polyline points="' + pointString + '" fill="none" stroke="' + U.escapeHtml(s.color) +
        '" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" />';

      points.forEach(function (p, i) {
        html += '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="3.6" fill="' +
          U.escapeHtml(s.color) + '" stroke="#fff" stroke-width="2">' +
          "<title>" + U.escapeHtml(s.name + " · " + labels[i] + ": " + U.money(p.value)) + "</title></circle>";
      });
    });

    if (labels.length > 1) {
      let htmlLabels = "";
      labels.forEach(function (text, i) {
        const x = PAD.left + step * i;
        htmlLabels += '<text class="axis-label" x="' + x.toFixed(1) + '" y="' + (H - 14) + '" text-anchor="middle">' +
          U.escapeHtml(text) + "</text>";
      });
      html += htmlLabels;
    }
    html += "</svg>" + legend(series);
    return html;
  }

  /* -------- Donut chart. Returns {svg, legend} -------- */
  function donut(segments) {
    const list = (segments || []).filter(function (s) { return s.value > 0; });
    const total = U.sum(list, function (s) { return s.value; });
    if (!list.length || total <= 0) {
      return { svg: empty("No expenses to break down"), legend: "" };
    }

    const radius = 72;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;
    let circles = "";

    list.forEach(function (s) {
      const length = (s.value / total) * circumference;
      circles += '<circle cx="95" cy="95" r="' + radius + '" fill="none" stroke="' + U.escapeHtml(s.color) +
        '" stroke-width="20" stroke-dasharray="' + length.toFixed(2) + " " + (circumference - length).toFixed(2) +
        '" stroke-dashoffset="' + (-offset).toFixed(2) + '" transform="rotate(-90 95 95)">' +
        "<title>" + U.escapeHtml(s.label + ": " + U.money(s.value)) + "</title></circle>";
      offset += length;
    });

    const svg = '<svg class="donut-svg" viewBox="0 0 190 190" role="img" aria-label="Expense breakdown by category">' +
      '<circle cx="95" cy="95" r="' + radius + '" fill="none" stroke="var(--line)" stroke-width="20" />' +
      circles +
      '<text x="95" y="90" text-anchor="middle" class="donut-total">' + U.escapeHtml(U.compactMoney(total)) + "</text>" +
      '<text x="95" y="110" text-anchor="middle" class="donut-caption">total spent</text>' +
      "</svg>";

    const legendHtml = '<ul class="legend-list">' + list.map(function (s) {
      return '<li><span class="legend-dot" style="background:' + U.escapeHtml(s.color) + '"></span>' +
        '<span class="legend-name">' + U.escapeHtml(s.label) + "</span>" +
        '<span class="legend-value">' + U.money(s.value) + "</span>" +
        '<span class="legend-pct">' + Math.round((s.value / total) * 100) + "%</span></li>";
    }).join("") + "</ul>";

    return { svg: svg, legend: legendHtml };
  }

  /* -------- Simple horizontal bars with percentages -------- */
  function horizontalBars(items) {
    if (!items.length) return empty("No expenses to break down");
    const total = U.sum(items, function (i) { return i.value; });
    return items.map(function (item) {
      const percent = total > 0 ? (item.value / total) * 100 : 0;
      return '<div class="hbar-row">' +
        '<div class="hbar-head"><span><i style="background:' + U.escapeHtml(item.color) + '"></i>' +
        U.escapeHtml(item.label) + "</span><strong>" + U.money(item.value) + "</strong></div>" +
        '<div class="hbar-track"><div class="hbar-fill" style="width:' + percent.toFixed(1) + "%;background:" +
        U.escapeHtml(item.color) + '"></div></div>' +
        '<span class="hbar-pct">' + percent.toFixed(1) + "%</span></div>";
    }).join("");
  }

  App.Charts = {
    bars: bars,
    lines: lines,
    donut: donut,
    horizontalBars: horizontalBars,
    empty: empty
  };
})(window.App = window.App || {});
