// 2026 年度报告 - 图表（纯 SVG / HTML，无外部依赖）

import { esc, num, dayKey } from "./util.js";

const PALETTE = ["#ffb347", "#34d399", "#38bdf8", "#ff6b6b", "#fde047", "#f472b6", "#4ade80", "#fb923c", "#2dd4bf", "#f87171"];

export function colorFor(i) {
  return PALETTE[i % PALETTE.length];
}

export function heatmapHtml(report) {
  const year = report.year;
  const start = new Date(year, 0, 1).getTime();
  const end = new Date(year + 1, 0, 1).getTime();
  const days = Math.round((end - start) / 86400000);
  const offset = (new Date(year, 0, 1).getDay() + 6) % 7;
  const vals = Object.values(report.byDay || {});
  const max = Math.max(1, ...vals);
  let cells = "";
  for (let i = 0; i < offset; i++) cells += "<i class=\"ar-hm-cell ar-hm-void\"></i>";
  for (let i = 0; i < days; i++) {
    const key = dayKey(new Date(year, 0, 1 + i).getTime());
    const v = num((report.byDay || {})[key]);
    const lv = v === 0 ? 0 : v <= max * 0.12 ? 1 : v <= max * 0.3 ? 2 : v <= max * 0.6 ? 3 : 4;
    cells += "<i class=\"ar-hm-cell ar-hm-lv" + lv + "\" title=\"" + esc(key) + " · " + v + " 条\"></i>";
  }
  const weeks = Math.ceil((offset + days) / 7);
  return "<div class=\"ar-heatmap-wrap\"><div class=\"ar-heatmap\" style=\"--ar-weeks:" + weeks + "\">" + cells + "</div></div>";
}

export function hourBarsHtml(byHour) {
  const max = Math.max(1, ...byHour);
  let html = "";
  for (let i = 0; i < 24; i++) {
    const v = byHour[i] || 0;
    const h = Math.max(2, Math.round((v / max) * 100));
    const cls = i < 6 ? " ar-hour-night" : "";
    html += "<div class=\"ar-hour-col" + cls + "\" title=\"" + i + ":00 · " + v + " 条\"><b style=\"height:" + h + "%\"></b><span>" + i + "</span></div>";
  }
  return "<div class=\"ar-hourbars\">" + html + "</div>";
}

export function weekdayBarsHtml(byWeekday, names) {
  const max = Math.max(1, ...byWeekday);
  let html = "";
  for (let i = 0; i < 7; i++) {
    const v = byWeekday[i] || 0;
    html += "<div class=\"ar-wd-col\" title=\"" + names[i] + " · " + v + " 条\"><b style=\"height:" + Math.max(3, Math.round((v / max) * 100)) + "%\"></b><span>" + names[i] + "</span></div>";
  }
  return "<div class=\"ar-wdbars\">" + html + "</div>";
}

export function monthBarsHtml(byMonth) {
  const max = Math.max(1, ...byMonth);
  let html = "";
  for (let i = 0; i < 12; i++) {
    const v = byMonth[i] || 0;
    html += "<div class=\"ar-mo-col\" title=\"" + (i + 1) + " 月 · " + v + " 条\"><b style=\"height:" + Math.max(3, Math.round((v / max) * 100)) + "%\"></b><span>" + (i + 1) + "</span></div>";
  }
  return "<div class=\"ar-mobars\">" + html + "</div>";
}

export function galaxySvg(characters) {
  const list = characters.slice(0, 36);
  if (!list.length) return "";
  const maxMsg = Math.max(1, ...list.map((c) => c.messages));
  const n = list.length;
  const parts = [];
  const stars = [];
  for (let i = 0; i < 46; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 100;
    const y = (Math.sin(i * 78.233) * 12543.1234) % 100;
    stars.push('<circle class="ar-gstar" cx="' + Math.abs(x).toFixed(1) + '" cy="' + Math.abs(y).toFixed(1) + '" r="' + (0.15 + (i % 3) * 0.12).toFixed(2) + '" fill="#ffffff" opacity="' + (0.25 + (i % 5) * 0.08).toFixed(2) + '" style="animation-delay:' + ((i % 7) * -0.55).toFixed(2) + 's"></circle>');
  }
  for (let i = 0; i < n; i++) {
    const c = list[i];
    const angle = i * 2.399963 + 0.6;
    const radius = 8 + Math.sqrt(i / n) * 36;
    const cx = 50 + radius * Math.cos(angle);
    const cy = 50 + radius * Math.sin(angle);
    const r = 1.6 + Math.sqrt(c.messages / maxMsg) * 4.6;
    const color = colorFor(i);
    parts.push('<g class="ar-planet-g" data-idx="' + i + '" style="--i:' + i + ';--cx:' + cx.toFixed(1) + 'px;--cy:' + cy.toFixed(1) + 'px" role="button" tabindex="0" aria-label="' + esc(c.name) + '，' + c.messages + ' 条消息">');
    parts.push('<circle class="ar-planet-ring" cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + (r + 1.15).toFixed(1) + '" fill="none" stroke="#ffffff" stroke-width="0.3" stroke-dasharray="0.85 1.05" stroke-linecap="round"></circle>');
    parts.push('<circle class="ar-planet-glow" cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + (r * 1.9).toFixed(1) + '" fill="' + color + '" opacity="0.16"></circle>');
    parts.push('<circle class="ar-planet" data-idx="' + i + '" cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + r.toFixed(1) + '" fill="' + color + '"><title>' + esc(c.name) + ' · ' + c.messages + ' 条</title></circle>');
    const left = cx > 78;
    const lx = left ? cx - r - 2.2 : cx + r + 2.2;
    parts.push('<text x="' + lx.toFixed(1) + '" y="' + (cy + 0.8).toFixed(1) + '" class="ar-planet-label' + (i >= 8 ? " is-extra" : "") + '"' + (left ? ' text-anchor="end"' : "") + '>' + esc(String(c.name).slice(0, 8)) + '</text>');
    parts.push("</g>");
  }
  const orbits = '<g class="ar-galaxy-orbits" aria-hidden="true"><ellipse class="ar-galaxy-orbit" cx="50" cy="50" rx="37" ry="15" fill="none" stroke="rgba(255,224,180,0.16)" stroke-width="0.22" stroke-dasharray="0.9 1.2"/><ellipse class="ar-galaxy-orbit ar-galaxy-orbit-2" cx="50" cy="50" rx="28" ry="40" fill="none" stroke="rgba(120,220,255,0.12)" stroke-width="0.2" stroke-dasharray="0.6 1.4"/></g>';
  return '<svg class="ar-galaxy" viewBox="0 0 100 100" role="img" aria-label="角色卡星图">' + stars.join("") + orbits + parts.join("") + "</svg>";
}

export function wordCloudHtml(words) {
  if (!words || !words.length) return "";
  const list = words.slice(0, 30);
  const max = list[0].count || 1;
  const min = list[list.length - 1].count || 1;
  return list.map((w, i) => {
    const t = max === min ? 0.5 : (w.count - min) / (max - min);
    const size = 15 + Math.round(t * 30);
    return "<button type=\"button\" class=\"ar-word\" data-word=\"" + esc(w.word) + "\" data-count=\"" + w.count + "\" style=\"font-size:" + size + "px;color:" + colorFor(i) + "\" aria-label=\"" + esc(w.word) + "，" + w.count + " 次\">" + esc(w.word) + "</button>";
  }).join("");
}

export function ringHtml(rate) {
  const r = 34;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, num(rate)));
  const dash = (c * p).toFixed(1);
  return "<svg class=\"ar-ring\" viewBox=\"0 0 84 84\">" +
    "<circle cx=\"42\" cy=\"42\" r=\"" + r + "\" fill=\"none\" stroke=\"rgba(255,255,255,0.12)\" stroke-width=\"8\"></circle>" +
    "<circle cx=\"42\" cy=\"42\" r=\"" + r + "\" fill=\"none\" stroke=\"url(#arGrad)\" stroke-width=\"8\" stroke-linecap=\"round\" stroke-dasharray=\"" + dash + " " + c.toFixed(1) + "\" transform=\"rotate(-90 42 42)\"></circle>" +
    "<defs><linearGradient id=\"arGrad\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"#ffb347\"></stop><stop offset=\"1\" stop-color=\"#34d399\"></stop></linearGradient></defs>" +
    "<text x=\"42\" y=\"43\" text-anchor=\"middle\" class=\"ar-ring-text\">" + Math.round(p * 100) + "%</text>" +
    "<text x=\"42\" y=\"56\" text-anchor=\"middle\" class=\"ar-ring-sub\">缓存命中</text>" +
  "</svg>";
}

export function sparklineSvg(values, width, height) {
  const w = width || 240;
  const h = height || 56;
  const max = Math.max(1, ...values);
  const n = values.length;
  const pts = values.map((v, i) => {
    const x = n <= 1 ? 0 : (i / (n - 1)) * w;
    const y = h - (v / max) * (h - 6) - 3;
    return x.toFixed(1) + "," + y.toFixed(1);
  });
  const area = "0," + h + " " + pts.join(" ") + " " + w + "," + h;
  return "<svg class=\"ar-spark\" viewBox=\"0 0 " + w + " " + h + "\" preserveAspectRatio=\"none\">" +
    "<polyline points=\"" + area + "\" fill=\"rgba(255,179,71,0.16)\" stroke=\"none\"></polyline>" +
    "<polyline points=\"" + pts.join(" ") + "\" fill=\"none\" stroke=\"#ffb347\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\"></polyline>" +
  "</svg>";
}
export function branchSvg(count) {
  const n = Math.max(2, Math.min(26, count || 6));
  const paths = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const y = 12 + t * 76;
    const mid = 46 + Math.sin(i * 1.7) * 12;
    const power = 1 - Math.abs(t - 0.5) * 2;
    paths.push("<path d=\"M 2 50 C 20 50, 28 " + y.toFixed(1) + ", " + mid.toFixed(1) + " " + y.toFixed(1) + " S 74 " + y.toFixed(1) + ", 98 " + y.toFixed(1) + "\" fill=\"none\" stroke=\"url(#arBranch)\" stroke-width=\"" + (0.35 + power * 0.9).toFixed(2) + "\" opacity=\"" + (0.3 + power * 0.6).toFixed(2) + "\"/>");
  }
  return "<svg class=\"ar-visual-svg ar-branches\" viewBox=\"0 0 100 100\" preserveAspectRatio=\"none\" aria-hidden=\"true\"><defs><linearGradient id=\"arBranch\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"0\"><stop offset=\"0\" stop-color=\"#f472b6\" stop-opacity=\"0.15\"/><stop offset=\"0.55\" stop-color=\"#f472b6\"/><stop offset=\"1\" stop-color=\"#ffb347\"/></linearGradient></defs>" + paths.join("") + "</svg>";
}

/* ===== v4 视觉改版新增图形 ===== */

export function coverPlanetSvg() {
  const starDefs = [[26, 46, 1.2], [64, 26, 1.6], [244, 30, 1.3], [292, 92, 1.5], [32, 230, 1.3], [268, 262, 1.2], [148, 14, 1.1], [228, 296, 1.4], [92, 292, 1.1], [12, 136, 1.3], [300, 172, 1.1], [200, 60, 0.9]];
  const stars = starDefs.map((s, i) => '<circle class="ar-cov-star" cx="' + s[0] + '" cy="' + s[1] + '" r="' + s[2] + '" fill="#fff" style="animation-delay:' + (i * 0.37).toFixed(2) + 's"/>').join("");
  const sparkles = [[290, 24], [22, 92], [268, 232], [40, 300]].map((p, i) => '<path class="ar-cov-sparkle" d="M ' + p[0] + " " + (p[1] - 7) + " Q " + p[0] + " " + p[1] + " " + (p[0] + 7) + " " + p[1] + " Q " + p[0] + " " + p[1] + " " + p[0] + " " + (p[1] + 7) + " Q " + p[0] + " " + p[1] + " " + (p[0] - 7) + " " + p[1] + " Q " + p[0] + " " + p[1] + " " + p[0] + " " + (p[1] - 7) + ' Z" fill="#ffe9a8" style="animation-delay:' + (0.4 + i * 0.6).toFixed(2) + 's"/>').join("");
  return '<svg class="ar-cover-svg" viewBox="0 0 320 320" role="img" aria-label="Q 版星球">' +
    "<defs>" +
      '<radialGradient id="arPlanet" cx="34%" cy="28%" r="80%"><stop offset="0" stop-color="#fff6d5"/><stop offset="0.3" stop-color="#ffd166"/><stop offset="0.62" stop-color="#ff9f43"/><stop offset="0.86" stop-color="#ff6b6b"/><stop offset="1" stop-color="#c9365a"/></radialGradient>' +
      '<radialGradient id="arPlanetShade" cx="72%" cy="80%" r="62%"><stop offset="0" stop-color="#6d1338" stop-opacity="0.5"/><stop offset="1" stop-color="#6d1338" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="arSatRing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe066"/><stop offset="0.5" stop-color="#ff8fab"/><stop offset="1" stop-color="#4dd6c1"/></linearGradient>' +
      '<clipPath id="arRingFrontClip"><rect x="0" y="168" width="320" height="152"/></clipPath>' +
    "</defs>" +
    stars + sparkles +
    '<ellipse cx="160" cy="170" rx="132" ry="34" fill="none" stroke="url(#arSatRing)" stroke-width="7" opacity="0.38" transform="rotate(-16 160 170)"/>' +
    '<g class="ar-cov-bob">' +
      '<circle cx="160" cy="164" r="88" fill="url(#arPlanet)"/>' +
      '<circle cx="160" cy="164" r="88" fill="url(#arPlanetShade)"/>' +
      '<ellipse cx="118" cy="212" rx="26" ry="12" fill="#ffe9a8" opacity="0.35" transform="rotate(-18 118 212)"/>' +
      '<ellipse cx="212" cy="118" rx="18" ry="9" fill="#fff6d5" opacity="0.4" transform="rotate(24 212 118)"/>' +
      '<ellipse cx="104" cy="148" rx="11" ry="6" fill="#ffd9c2" opacity="0.5" transform="rotate(-30 104 148)"/>' +
      '<ellipse cx="216" cy="222" rx="15" ry="8" fill="#ffb199" opacity="0.42" transform="rotate(16 216 222)"/>' +
      '<ellipse cx="128" cy="116" rx="34" ry="17" fill="#ffffff" opacity="0.4" transform="rotate(-28 128 116)"/>' +
      '<ellipse cx="131" cy="160" rx="10" ry="12.5" fill="#3b1f2b"/>' +
      '<ellipse cx="189" cy="160" rx="10" ry="12.5" fill="#3b1f2b"/>' +
      '<circle cx="135" cy="155" r="3.6" fill="#fff"/>' +
      '<circle cx="193" cy="155" r="3.6" fill="#fff"/>' +
      '<ellipse cx="106" cy="186" rx="13" ry="7" fill="#ff5d7a" opacity="0.5"/>' +
      '<ellipse cx="214" cy="186" rx="13" ry="7" fill="#ff5d7a" opacity="0.5"/>' +
      '<path d="M146 182 Q160 197 174 182" fill="none" stroke="#3b1f2b" stroke-width="5" stroke-linecap="round"/>' +
    "</g>" +
    '<g clip-path="url(#arRingFrontClip)"><ellipse cx="160" cy="170" rx="132" ry="34" fill="none" stroke="url(#arSatRing)" stroke-width="7" transform="rotate(-16 160 170)"/></g>' +
    '<g class="ar-cov-moon"><circle cx="262" cy="124" r="10" fill="#4dd6c1"/><circle cx="258" cy="120" r="3.2" fill="#fff" opacity="0.7"/></g>' +
    '<g class="ar-cov-moon2"><circle cx="54" cy="206" r="7" fill="#ff8fab"/></g>' +
  "</svg>";
}

export function clockSvg(byHour, peakHour) {
  const max = Math.max(1, ...byHour);
  const cx = 120, cy = 120, r0 = 52, len = 54;
  let segs = "";
  for (let i = 0; i < 24; i++) {
    const v = byHour[i] || 0;
    const a = (i / 24) * Math.PI * 2 - Math.PI / 2;
    const L = 3 + Math.sqrt(v / max) * len;
    const x1 = cx + Math.cos(a) * r0, y1 = cy + Math.sin(a) * r0;
    const x2 = cx + Math.cos(a) * (r0 + L), y2 = cy + Math.sin(a) * (r0 + L);
    const op = v <= 0 ? 0.16 : (i === peakHour ? 1 : 0.5);
    segs += '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="var(--pg)" stroke-width="6" stroke-linecap="round" opacity="' + op + '"/>';
  }
  let ticks = "";
  [0, 6, 12, 18].forEach((h) => {
    const a = (h / 24) * Math.PI * 2 - Math.PI / 2;
    const tx = cx + Math.cos(a) * (r0 - 16), ty = cy + Math.sin(a) * (r0 - 16) + 3;
    ticks += '<text x="' + tx.toFixed(1) + '" y="' + ty.toFixed(1) + '" text-anchor="middle" class="ar-clock-tick">' + h + "</text>";
  });
  const ph = (peakHour < 10 ? "0" : "") + peakHour;
  return '<svg class="ar-clock" viewBox="0 0 240 240" role="img" aria-label="24 小时分布">' +
    '<circle cx="120" cy="120" r="' + (r0 + len + 8) + '" fill="none" stroke="rgba(255,255,255,0.08)"/>' +
    '<circle cx="120" cy="120" r="' + (r0 - 4) + '" fill="none" stroke="rgba(255,255,255,0.06)"/>' +
    segs + ticks +
    '<text x="120" y="116" text-anchor="middle" class="ar-clock-big">' + ph + ':00</text>' +
    '<text x="120" y="136" text-anchor="middle" class="ar-clock-sub">巅峰时段</text>' +
  "</svg>";
}

export function donutSvg(items, centerTop, centerSub) {
  const total = items.reduce((s, it) => s + num(it.value), 0) || 1;
  const r = 70, cx = 100, cy = 100, C = 2 * Math.PI * r, sw = 22;
  let off = 0;
  let arcs = "";
  items.forEach((it, i) => {
    const frac = num(it.value) / total;
    const len = frac * C;
    const gap = Math.min(3, len * 0.25);
    const col = it.color || colorFor(i);
    arcs += '<circle class="ar-donut-arc" data-idx="' + i + '" data-name="' + esc(String(it.name || it.label || "")) + '" data-color="' + col + '" data-pct="' + esc(String(it.pct || "")) + '" data-count="' + esc(String(it.count == null ? "" : it.count)) + '" cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + col + '" stroke-width="' + sw + '" stroke-dasharray="' + Math.max(0.5, len - gap).toFixed(2) + " " + C.toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 100 100)"/>';
    off += len;
  });
  return '<svg class="ar-donut" viewBox="0 0 200 200" role="img" aria-label="模型占比" data-total-top="' + esc(String(centerTop == null ? "" : centerTop)) + '" data-total-sub="' + esc(String(centerSub || "")) + '">' +
    '<circle class="ar-donut-track" cx="100" cy="100" r="' + r + '" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="' + sw + '"/>' + arcs +
    '<g class="ar-donut-center"><text x="100" y="104" class="ar-donut-big">' + esc(String(centerTop == null ? "" : centerTop)) + "</text>" +
    '<text x="100" y="124" class="ar-donut-sub">' + esc(String(centerSub || "")) + "</text></g>" +
  "</svg>";
}

export function gaugeSvg(value) {
  const v = Math.max(0, num(value));
  const scales = [10, 20, 30, 50, 80, 120, 200];
  const max = scales.find((s) => v <= s) || Math.ceil(v / 100) * 100;
  const ratio = Math.min(1, v / max);
  const cx = 110, cy = 104, r = 76;
  const a0 = -120, a1 = 120;
  const aEnd = a0 + (a1 - a0) * ratio;
  const pt = (deg) => { const rad = (deg - 90) * Math.PI / 180; return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)]; };
  const arc = (from, to) => { const p0 = pt(from), p1 = pt(to); const large = Math.abs(to - from) > 180 ? 1 : 0; return "M " + p0[0].toFixed(1) + " " + p0[1].toFixed(1) + " A " + r + " " + r + " 0 " + large + " 1 " + p1[0].toFixed(1) + " " + p1[1].toFixed(1); };
  return '<svg class="ar-gauge" viewBox="0 0 220 160" role="img" aria-label="输出速度">' +
    '<path d="' + arc(a0, a1) + '" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="16" stroke-linecap="round"/>' +
    '<path d="' + arc(a0, aEnd) + '" fill="none" stroke="url(#arGaugeGrad)" stroke-width="16" stroke-linecap="round"/>' +
    '<defs><linearGradient id="arGaugeGrad" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#ffd166"/><stop offset="0.55" stop-color="#fb923c"/><stop offset="1" stop-color="#ff6b6b"/></linearGradient></defs>' +
    '<text x="110" y="104" text-anchor="middle" class="ar-gauge-big">' + (v ? v.toFixed(1) : "0") + "</text>" +
    '<text x="110" y="126" text-anchor="middle" class="ar-gauge-sub">字 / 秒</text>' +
  "</svg>";
}

function shortNum(v) {
  const n = num(v);
  if (n >= 10000) return (n / 10000).toFixed(1) + "万";
  if (n >= 1000) return (n / 1000).toFixed(1) + "k";
  return String(Math.round(n));
}

export function stackSvg(sessions) {
  const list = (sessions || []).slice(0, 5);
  if (!list.length) return "";
  const max = Math.max(1, ...list.map((s) => s.messages));
  const n = list.length;
  const bw = 42, gap = 12;
  const totalW = n * bw + (n - 1) * gap;
  const x0 = (300 - totalW) / 2;
  const baseY = 162, maxH = 116;
  const dupCount = {};
  list.forEach((s) => { const k = String(s.charName || ""); dupCount[k] = (dupCount[k] || 0) + 1; });
  const dupSeen = {};
  const stackLabel = (s) => {
    const nm = String(s.charName || "");
    if (dupCount[nm] > 1) {
      dupSeen[nm] = (dupSeen[nm] || 0) + 1;
      return nm.slice(0, 3) + "#" + dupSeen[nm];
    }
    return nm.slice(0, 5);
  };
  let bars = "";
  list.forEach((s, i) => {
    const h = 24 + Math.sqrt(s.messages / max) * maxH;
    const x = x0 + i * (bw + gap);
    const y = baseY - h;
    const col = colorFor(i);
    bars += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw + '" height="' + h.toFixed(1) + '" rx="12" fill="' + col + '" opacity="0.92"/>' +
      '<rect x="' + (x + 6).toFixed(1) + '" y="' + (y + 6).toFixed(1) + '" width="10" height="' + Math.max(4, Math.min(h - 12, 30)).toFixed(1) + '" rx="5" fill="#ffffff" opacity="0.25"/>' +
      '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (y - 8).toFixed(1) + '" text-anchor="middle" class="ar-stack-val">' + esc(shortNum(s.messages)) + "</text>" +
      '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (baseY + 18) + '" text-anchor="middle" class="ar-stack-label">' + esc(stackLabel(s)) + "</text>";
  });
  return '<svg class="ar-stack" viewBox="0 0 300 190" role="img" aria-label="最长的世界线">' + bars + "</svg>";
}

export function clusterSvg(speakers) {
  const list = (speakers || []).slice(0, 12);
  if (!list.length) return "";
  const max = Math.max(1, ...list.map((s) => num(s.count)));
  const n = list.length;
  let out = '<circle cx="150" cy="150" r="118" fill="none" stroke="rgba(255,255,255,0.06)"/>';
  for (let i = 0; i < n; i++) {
    const ang = i * 2.399963 + 0.6;
    const rad = n <= 1 ? 0 : 26 + Math.sqrt((i + 0.4) / n) * 68;
    const x = 150 + Math.cos(ang) * rad;
    const y = 150 + Math.sin(ang) * rad * 0.92;
    const r = 10 + Math.sqrt(num(list[i].count) / max) * 24;
    const col = colorFor(i);
    out += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (r * 1.5).toFixed(1) + '" fill="' + col + '" opacity="0.14"/>';
    out += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r.toFixed(1) + '" fill="' + col + '"/>';
    if (r >= 17) out += '<text x="' + x.toFixed(1) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="middle" class="ar-cluster-label">' + esc(String(list[i].name || "").slice(0, 3)) + "</text>";
  }
  return '<svg class="ar-cluster" viewBox="0 0 300 300" role="img" aria-label="群聊成员">' + out + "</svg>";
}
