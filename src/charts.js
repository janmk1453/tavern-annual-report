// 2026 年度报告 - 图表（纯 SVG / HTML，无外部依赖）

import { esc, num, dayKey } from "./util.js";

const PALETTE = ["#7c5cff", "#22d3ee", "#f472b6", "#facc15", "#34d399", "#fb923c", "#a78bfa", "#60a5fa", "#f87171", "#2dd4bf"];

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
    stars.push("<circle cx=\"" + Math.abs(x).toFixed(1) + "\" cy=\"" + Math.abs(y).toFixed(1) + "\" r=\"" + (0.15 + (i % 3) * 0.12).toFixed(2) + "\" fill=\"#ffffff\" opacity=\"" + (0.25 + (i % 5) * 0.08).toFixed(2) + "\"></circle>");
  }
  for (let i = 0; i < n; i++) {
    const c = list[i];
    const angle = i * 2.399963 + 0.6;
    const radius = 8 + Math.sqrt(i / n) * 36;
    const cx = 50 + radius * Math.cos(angle);
    const cy = 50 + radius * Math.sin(angle);
    const r = 1.6 + Math.sqrt(c.messages / maxMsg) * 4.6;
    const color = colorFor(i);
    parts.push("<g class=\"ar-planet-g\" data-idx=\"" + i + "\"><circle class=\"ar-planet-glow\" cx=\"" + cx.toFixed(1) + "\" cy=\"" + cy.toFixed(1) + "\" r=\"" + (r * 1.9).toFixed(1) + "\" fill=\"" + color + "\" opacity=\"0.16\"></circle>");
    parts.push("<circle class=\"ar-planet\" data-idx=\"" + i + "\" cx=\"" + cx.toFixed(1) + "\" cy=\"" + cy.toFixed(1) + "\" r=\"" + r.toFixed(1) + "\" fill=\"" + color + "\"><title>" + esc(c.name) + " · " + c.messages + " 条</title></circle>");
    if (i < 8) parts.push("<text x=\"" + (cx + r + 1).toFixed(1) + "\" y=\"" + (cy + 0.8).toFixed(1) + "\" class=\"ar-planet-label\">" + esc(String(c.name).slice(0, 8)) + "</text>");
    parts.push("</g>");
  }
  return "<svg class=\"ar-galaxy\" viewBox=\"0 0 100 100\" role=\"img\" aria-label=\"角色卡星图\">" + stars.join("") + parts.join("") + "</svg>";
}

export function wordCloudHtml(words) {
  if (!words || !words.length) return "";
  const list = words.slice(0, 32);
  const max = list[0].count || 1;
  const min = list[list.length - 1].count || 1;
  return list.map((w, i) => {
    const t = max === min ? 0.5 : (w.count - min) / (max - min);
    const size = 12 + Math.round(t * 22);
    return "<span class=\"ar-word\" style=\"font-size:" + size + "px;color:" + colorFor(i) + "\" title=\"" + esc(w.word) + " · " + w.count + " 次\">" + esc(w.word) + "</span>";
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
    "<defs><linearGradient id=\"arGrad\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"#7c5cff\"></stop><stop offset=\"1\" stop-color=\"#22d3ee\"></stop></linearGradient></defs>" +
    "<text x=\"42\" y=\"47\" text-anchor=\"middle\" class=\"ar-ring-text\">" + Math.round(p * 100) + "%</text>" +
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
    "<polyline points=\"" + area + "\" fill=\"rgba(124,92,255,0.16)\" stroke=\"none\"></polyline>" +
    "<polyline points=\"" + pts.join(" ") + "\" fill=\"none\" stroke=\"#7c5cff\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\"></polyline>" +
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
  return "<svg class=\"ar-visual-svg ar-branches\" viewBox=\"0 0 100 100\" preserveAspectRatio=\"none\" aria-hidden=\"true\"><defs><linearGradient id=\"arBranch\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"0\"><stop offset=\"0\" stop-color=\"#f0abfc\" stop-opacity=\"0.15\"/><stop offset=\"0.55\" stop-color=\"#f0abfc\"/><stop offset=\"1\" stop-color=\"#5eead4\"/></linearGradient></defs>" + paths.join("") + "</svg>";
}
