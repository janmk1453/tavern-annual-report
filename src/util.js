// 2026 年度报告 - 通用工具函数

export function esc(v) {
  const s = String(v == null ? "" : v);
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/\u0027/g, "&#39;");
}

export function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function fmtInt(n) {
  return Math.round(num(n)).toLocaleString("en-US");
}

export function fmtCompact(n) {
  const v = num(n);
  const abs = Math.abs(v);
  if (abs >= 100000000) return (v / 100000000).toFixed(2).replace(/\.?0+$/, "") + " 亿";
  if (abs >= 10000) return (v / 10000).toFixed(1).replace(/\.0$/, "") + " 万";
  return fmtInt(v);
}

export function fmtDuration(ms) {
  const v = Math.max(0, num(ms));
  if (v < 1000) return Math.round(v) + " 毫秒";
  const s = v / 1000;
  if (s < 60) return s.toFixed(s < 10 ? 1 : 0) + " 秒";
  if (s < 3600) {
    const m = Math.floor(s / 60);
    const sec = Math.round(s - m * 60);
    return m + " 分 " + sec + " 秒";
  }
  const h = Math.floor(s / 3600);
  const m = Math.round((s - h * 3600) / 60);
  return h + " 小时 " + m + " 分";
}

export function fmtHours(ms) {
  const h = num(ms) / 3600000;
  if (h >= 100) return h.toFixed(0) + " 小时";
  return h.toFixed(1) + " 小时";
}

export function parseDate(value) {
  if (value == null) return null;
  if (typeof value === "number" && Number.isFinite(value)) {
    if (value <= 0) return null;
    return value < 1e12 ? value * 1000 : value;
  }
  if (value instanceof Date) return value.getTime();
  const s = String(value).trim();
  if (!s) return null;
  if (/^\d{9,13}$/.test(s)) {
    const n = Number(s);
    return n < 1e12 ? n * 1000 : n;
  }
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})\s*@?\s*(\d{1,2})h(\d{1,2})m(\d{1,2})s(?:(\d{1,3})ms)?$/i);
  if (m) {
    return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6], m[7] ? +m[7] : 0).getTime();
  }
  // ISO 8601 带时区（如 ST 新消息的 toISOString() 结果）：必须按真实偏移解析，
  // 不能把 UTC 墙钟时间误当成本地时间，否则跨年/跨日边界会算错。
  if (/^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}[ T]/.test(s) && /(?:Z|[+-]\d{2}:?\d{2})$/i.test(s)) {
    const t = Date.parse(s);
    if (!Number.isNaN(t)) return t;
  }
  m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})[ T](\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0), m[7] ? +m[7].padEnd(3, "0") : 0).getTime();
  // ST 旧版/迁移数据里的美式本地时间 MM/DD/YYYY HH:mm:ss：显式按本地时间构造。
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (m) return new Date(+m[3], +m[1] - 1, +m[2], +m[4], +m[5], +(m[6] || 0)).getTime();
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : t;
}

function pad2(n) {
  return n < 10 ? "0" + n : "" + n;
}

export function dayKey(ts) {
  const d = new Date(ts);
  return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
}

export function dateLabel(ts) {
  const d = new Date(ts);
  return d.getFullYear() + " 年 " + (d.getMonth() + 1) + " 月 " + d.getDate() + " 日";
}

export function clockLabel(ts) {
  const d = new Date(ts);
  return pad2(d.getHours()) + ":" + pad2(d.getMinutes());
}

export function stripHtml(s) {
  return String(s == null ? "" : s)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6])>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/\s+/g, " ")
    .trim();
}

export function countChars(s) {
  const t = String(s == null ? "" : s).replace(/\s+/g, "");
  return Array.from(t).length;
}

export function snippet(s, max) {
  const t = String(s == null ? "" : s).trim();
  const arr = Array.from(t);
  if (arr.length <= max) return t;
  return arr.slice(0, max).join("") + "…";
}

// 从长消息的中间取一段（尽量对齐到句子边界），比从开头截更容易摘到金句。
export function middleSnippet(s, max) {
  const t = String(s == null ? "" : s).trim();
  const arr = Array.from(t);
  const n = arr.length;
  const m = Math.max(6, Math.floor(num(max)) || 70);
  if (n <= m) return t;
  let start = Math.floor((n - m) / 2);
  let end = start + m;
  const cuts = "。！？!?…\n，,；;：:";
  const firstCut = Math.min(start + Math.floor(m * 0.35), end - 1);
  for (let i = start; i <= firstCut; i++) {
    if (cuts.includes(arr[i])) { start = i + 1; break; }
  }
  const lowEnd = start + Math.ceil((end - start) * 0.55);
  for (let i = end - 1; i >= lowEnd; i--) {
    if (cuts.includes(arr[i])) { end = i + 1; break; }
  }
  const body = arr.slice(start, end).join("").trim();
  return (start > 0 ? "…" : "") + body + (end < n ? "…" : "");
}

export function percent(part, total) {
  if (!total) return 0;
  return Math.round((num(part) / num(total)) * 1000) / 10;
}

export const WEEKDAYS = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];

export function weekdayIndex(ts) {
  const w = new Date(ts).getDay();
  return (w + 6) % 7;
}

export function pctText(v) {
  return num(v).toFixed(1).replace(/\.0$/, "") + "%";
}
