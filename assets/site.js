/* JY Payoff — shared formatting and lightweight SVG chart helpers */
(function () {
  "use strict";

  const nf0 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
  const nf2 = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const usd0 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  const usd2 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function num(v, fallback) {
    const n = Number(v);
    return Number.isFinite(n) ? n : (fallback || 0);
  }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function fmtUSD(n, decimals) { return (decimals === 2 ? usd2 : usd0).format(num(n)); }
  function fmtUSD2(n) { return usd2.format(num(n)); }
  function fmtNum(n, decimals) {
    if (decimals === 2) return nf2.format(num(n));
    return nf0.format(num(n));
  }
  function fmtPct(n, decimals) {
    const d = decimals === undefined ? 1 : decimals;
    return num(n).toFixed(d) + "%";
  }
  function fmtCompact(n) {
    n = num(n);
    if (Math.abs(n) >= 1e6) return "$" + (n / 1e6).toFixed(n >= 1e7 ? 1 : 2) + "M";
    if (Math.abs(n) >= 1e3) return "$" + (n / 1e3).toFixed(0) + "K";
    return "$" + Math.round(n);
  }
  function niceMax(v) {
    if (!(v > 0)) return 1;
    const exp = Math.pow(10, Math.floor(Math.log10(v)));
    const f = v / exp;
    let nf;
    if (f <= 1) nf = 1; else if (f <= 2) nf = 2; else if (f <= 2.5) nf = 2.5; else if (f <= 4) nf = 4; else if (f <= 5) nf = 5; else if (f <= 8) nf = 8; else nf = 10;
    return nf * exp;
  }

  /* Grouped vertical bars: labels + series[{name,color,values}] */
  function groupedBars(el, opts) {
    if (!el) return;
    const labels = opts.labels || [];
    const series = opts.series || [];
    const W = 720, H = 280, m = { l: 58, r: 14, t: 16, b: 40 };
    const pw = W - m.l - m.r, ph = H - m.t - m.b;
    const maxVal = Math.max.apply(null, [1].concat.apply([], series.map(s => s.values)));
    const yMax = niceMax(maxVal);
    const ticks = 4;
    let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opts.ariaLabel || "Bar chart") + '" preserveAspectRatio="xMidYMid meet">';
    for (let i = 0; i <= ticks; i++) {
      const y = m.t + ph - (ph * i / ticks);
      const val = yMax * i / ticks;
      svg += '<line x1="' + m.l + '" y1="' + y.toFixed(1) + '" x2="' + (W - m.r) + '" y2="' + y.toFixed(1) + '" stroke="#e7edf4" stroke-width="1"/>';
      svg += '<text x="' + (m.l - 8) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" font-size="12" fill="#718096" font-family="Inter,system-ui,sans-serif">' + esc(fmtCompact(val)) + '</text>';
    }
    const n = labels.length || 1;
    const slot = pw / n;
    const groupW = Math.min(slot * 0.68, 22 * series.length + 10);
    const gap = series.length > 1 ? 4 : 0;
    const barW = Math.max(2, Math.min(24, (groupW - gap * (series.length - 1)) / series.length));
    labels.forEach(function (lab, xi) {
      const cx = m.l + slot * xi + slot / 2;
      const totalW = barW * series.length + gap * (series.length - 1);
      series.forEach(function (s, si) {
        const v = num(s.values[xi]);
        const h = Math.max(0, (v / yMax) * ph);
        const x = cx - totalW / 2 + si * (barW + gap);
        const y = m.t + ph - h;
        svg += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="' + Math.min(4, barW / 2).toFixed(1) + '" fill="' + s.color + '"><title>' + esc(lab + " — " + s.name + ": " + fmtUSD(v)) + '</title></rect>';
      });
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (H - 16) + '" text-anchor="middle" font-size="12" fill="#5a6b82" font-family="Inter,system-ui,sans-serif">' + esc(lab) + '</text>';
    });
    svg += '<line x1="' + m.l + '" y1="' + (m.t + ph) + '" x2="' + (W - m.r) + '" y2="' + (m.t + ph) + '" stroke="#cbd6e2" stroke-width="1"/>';
    svg += '</svg>';
    el.innerHTML = svg;
  }

  /* Stacked vertical bars: series are drawn bottom-to-top in array order */
  function stackedBars(el, opts) {
    if (!el) return;
    const labels = opts.labels || [];
    const series = opts.series || [];
    const W = 720, H = 290, m = { l: 62, r: 14, t: 18, b: 40 };
    const pw = W - m.l - m.r, ph = H - m.t - m.b;
    const totals = labels.map(function (_, i) { return series.reduce(function (a, s) { return a + num(s.values[i]); }, 0); });
    const yMax = niceMax(Math.max.apply(null, totals.concat([1])));
    let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opts.ariaLabel || "Stacked bar chart") + '" preserveAspectRatio="xMidYMid meet">';
    const ticks = 4;
    for (let i = 0; i <= ticks; i++) {
      const y = m.t + ph - (ph * i / ticks);
      const val = yMax * i / ticks;
      svg += '<line x1="' + m.l + '" y1="' + y.toFixed(1) + '" x2="' + (W - m.r) + '" y2="' + y.toFixed(1) + '" stroke="#e7edf4" stroke-width="1"/>';
      svg += '<text x="' + (m.l - 8) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" font-size="12" fill="#718096" font-family="Inter,system-ui,sans-serif">' + esc(fmtCompact(val)) + '</text>';
    }
    const n = labels.length || 1;
    const slot = pw / n;
    const barW = Math.max(8, Math.min(40, slot * 0.52));
    labels.forEach(function (lab, xi) {
      const cx = m.l + slot * xi + slot / 2;
      let baseline = m.t + ph;
      series.forEach(function (s) {
        const v = num(s.values[xi]);
        const h = Math.max(0, (v / yMax) * ph);
        if (h <= 0) return;
        baseline -= h;
        svg += '<rect x="' + (cx - barW / 2).toFixed(1) + '" y="' + baseline.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="' + Math.min(3, barW / 3).toFixed(1) + '" fill="' + s.color + '"><title>' + esc(lab + " — " + s.name + ": " + fmtUSD(v)) + '</title></rect>';
      });
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (H - 16) + '" text-anchor="middle" font-size="12" fill="#5a6b82" font-family="Inter,system-ui,sans-serif">' + esc(lab) + '</text>';
    });
    svg += '<line x1="' + m.l + '" y1="' + (m.t + ph) + '" x2="' + (W - m.r) + '" y2="' + (m.t + ph) + '" stroke="#cbd6e2" stroke-width="1"/>';
    svg += '</svg>';
    el.innerHTML = svg;
  }

  /* Line chart: opts.series[{name,color,points:[{x,y}]}], opts.xMax, opts.xTicks[{x,label}] */
  function lineChart(el, opts) {
    if (!el) return;
    const series = opts.series || [];
    const W = 720, H = 290, m = { l: 60, r: 16, t: 18, b: 42 };
    const pw = W - m.l - m.r, ph = H - m.t - m.b;
    let allY = [1];
    series.forEach(s => s.points.forEach(p => allY.push(p.y)));
    const yMax = niceMax(Math.max.apply(null, allY));
    const xMax = Math.max(1, opts.xMax || 1);
    const X = x => m.l + (x / xMax) * pw;
    const Y = y => m.t + ph - (y / yMax) * ph;
    let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opts.ariaLabel || "Line chart") + '" preserveAspectRatio="xMidYMid meet">';
    const ticks = 4;
    for (let i = 0; i <= ticks; i++) {
      const y = m.t + ph - (ph * i / ticks);
      const val = yMax * i / ticks;
      svg += '<line x1="' + m.l + '" y1="' + y.toFixed(1) + '" x2="' + (W - m.r) + '" y2="' + y.toFixed(1) + '" stroke="#e7edf4" stroke-width="1"/>';
      svg += '<text x="' + (m.l - 8) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" font-size="12" fill="#718096" font-family="Inter,system-ui,sans-serif">' + esc(fmtCompact(val)) + '</text>';
    }
    (opts.xTicks || []).forEach(function (t) {
      const x = X(t.x);
      svg += '<line x1="' + x.toFixed(1) + '" y1="' + (m.t + ph) + '" x2="' + x.toFixed(1) + '" y2="' + (m.t + ph + 4) + '" stroke="#cbd6e2"/>';
      svg += '<text x="' + x.toFixed(1) + '" y="' + (H - 16) + '" text-anchor="middle" font-size="12" fill="#5a6b82" font-family="Inter,system-ui,sans-serif">' + esc(t.label) + '</text>';
    });
    series.forEach(function (s) {
      if (!s.points.length) return;
      const d = s.points.map(function (p, i) { return (i ? "L" : "M") + X(p.x).toFixed(1) + " " + Y(p.y).toFixed(1); }).join(" ");
      svg += '<path d="' + d + '" fill="none" stroke="' + s.color + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>';
      const last = s.points[s.points.length - 1];
      svg += '<circle cx="' + X(last.x).toFixed(1) + '" cy="' + Y(last.y).toFixed(1) + '" r="3.6" fill="' + s.color + '"><title>' + esc(s.name + ": " + fmtUSD(last.y) + " at " + last.x + " months") + '</title></circle>';
    });
    svg += '<line x1="' + m.l + '" y1="' + (m.t + ph) + '" x2="' + (W - m.r) + '" y2="' + (m.t + ph) + '" stroke="#cbd6e2" stroke-width="1"/>';
    svg += '</svg>';
    el.innerHTML = svg;
  }

  function downloadCSV(filename, rows) {
    const csv = rows.map(r => r.map(function (c) {
      const s = String(c == null ? "" : c);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }).join(",")).join("\r\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  function init() {
    document.querySelectorAll("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();

  window.JY = { esc, num, clamp, fmtUSD, fmtUSD2, fmtNum, fmtPct, fmtCompact, niceMax, groupedBars, stackedBars, lineChart, downloadCSV };
})();

/* Cloudflare Web Analytics (무료 방문자 통계) */
(function () {
  try {
    if (document.querySelector('script[data-cf-beacon]')) return;
    var s = document.createElement('script');
    s.type = 'module';
    s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    s.setAttribute('data-cf-beacon', JSON.stringify({ token: '398116b24231401b94f0855894196e9c' }));
    document.head.appendChild(s);
  } catch (e) {}
})();
