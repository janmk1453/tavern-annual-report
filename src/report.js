// 2026 年度报告 - 报告界面（13 页）

import { esc, fmtInt, fmtCompact, fmtDuration, fmtHours, dateLabel, clockLabel, pctText, percent, WEEKDAYS, snippet, num } from "./util.js";
import { heatmapHtml, galaxySvg, wordCloudHtml, ringHtml, colorFor, branchSvg, coverPlanetSvg, clockSvg, donutSvg, gaugeSvg, stackSvg, clusterSvg } from "./charts.js";
import { buildReport } from "./aggregate.js";

const YEAR = Number(globalThis.__AR2026_YEAR__) || 2026;
const CACHE_KEY = "ar2026:report:" + YEAR;
const CACHE_TTL = 1000 * 60 * 60 * 12;
const CACHE_VERSION = 8;

let activeOverlay = null;
let activeKeyHandler = null;

function pad2(n) {
  return n < 10 ? "0" + n : "" + n;
}

function loadingHtml() {
  return `
    <div class="ar-loading">
      <div class="ar-loading-orb"></div>
      <h2>正在翻找 2026 的世界线…</h2>
      <div class="ar-progress"><i id="ar-progress-bar"></i></div>
      <p id="ar-progress-label">准备中…</p>
    </div>`;
}

function errorHtml(message) {
  return `
    <div class="ar-loading">
      <div class="ar-loading-orb ar-loading-orb-error"></div>
      <h2>穿越失败了</h2>
      <p class="ar-error-text">${esc(message || "未知错误")}</p>
      <div class="ar-error-actions">
        <button class="ar-chip" id="ar-retry">再试一次</button>
        <button class="ar-chip" id="ar-close">关闭</button>
      </div>
    </div>`;
}

function updateProgress(overlay, p, label) {
  const bar = overlay.querySelector("#ar-progress-bar");
  const lab = overlay.querySelector("#ar-progress-label");
  if (bar) bar.style.width = Math.max(3, Math.min(100, num(p))) + "%";
  if (lab && label) lab.textContent = label;
}

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    if (!obj || obj.version !== CACHE_VERSION || !obj.report || !obj.at) return null;
    if (Date.now() - obj.at > CACHE_TTL) return null;
    return obj.report;
  } catch (e) { return null; }
}

function writeCache(report) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ version: CACHE_VERSION, at: Date.now(), report })); } catch (e) {}
}

export function clearReportCache() {
  try { localStorage.removeItem(CACHE_KEY); } catch (e) {}
}

export function openReport() {
  if (document.getElementById("ar2026-overlay")) return;
  const overlay = document.createElement("div");
  overlay.id = "ar2026-overlay";
  overlay.className = "ar-overlay";
  overlay.innerHTML = loadingHtml();
  document.body.appendChild(overlay);
  document.body.classList.add("ar2026-lock");
  activeOverlay = overlay;
  bindGlobalKeys(overlay);
  runReport(overlay, false);
}

function bindGlobalKeys(overlay) {
  if (activeKeyHandler) document.removeEventListener("keydown", activeKeyHandler);
  activeKeyHandler = (ev) => {
    if (!document.body.contains(overlay)) return;
    if (activeShareEditor) {
      if (ev.key === "Escape") { ev.preventDefault(); closeShareEditor(); }
      return;
    }
    if (ev.key === "Escape") { closeReport(); return; }
    if (!activePager) return;
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown" || ev.key === "PageDown") { ev.preventDefault(); activePager.next(); }
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp" || ev.key === "PageUp") { ev.preventDefault(); activePager.prev(); }
  };
  document.addEventListener("keydown", activeKeyHandler);
}

let activePager = null;
let activeShareEditor = null;

function closeReport() {
  const overlay = document.getElementById("ar2026-overlay");
  if (overlay) overlay.remove();
  document.body.classList.remove("ar2026-lock");
  if (activeKeyHandler) { document.removeEventListener("keydown", activeKeyHandler); activeKeyHandler = null; }
  activeOverlay = null;
  activePager = null;
  activeShareEditor = null;
}

async function runReport(overlay, force) {
  if (force) clearReportCache();
  const cached = force ? null : readCache();
  if (cached) {
    render(overlay, cached);
    return;
  }
  try {
    const report = await buildReport(YEAR, { onProgress: (p, label) => updateProgress(overlay, p, label) });
    if (report && report.totals && report.totals.messages) writeCache(report);
    if (!document.body.contains(overlay)) return;
    render(overlay, report);
  } catch (e) {
    if (!document.body.contains(overlay)) return;
    overlay.innerHTML = errorHtml(e && e.message ? e.message : String(e));
    const retry = overlay.querySelector("#ar-retry");
    const close = overlay.querySelector("#ar-close");
    if (retry) retry.addEventListener("click", () => { overlay.innerHTML = loadingHtml(); runReport(overlay, true); });
    if (close) close.addEventListener("click", closeReport);
  }
}

function render(overlay, report) {
  if (!report || !report.totals || !report.totals.messages) {
    overlay.innerHTML = `
      <div class="ar-loading">
        <div class="ar-loading-orb"></div>
        <h2>${YEAR} 年还没有聊天记录</h2>
        <p class="ar-error-text">这一年你还没有和任何角色卡说过话。等有了故事，再回来看看。</p>
        <div class="ar-error-actions"><button class="ar-chip" id="ar-close">关闭</button></div>
      </div>`;
    overlay.querySelector("#ar-close").addEventListener("click", closeReport);
    return;
  }
  const built = buildPages(report);
  const total = built.pages.length;
  overlay.innerHTML = `
    <div class="ar-bg" aria-hidden="true"></div>
    <div class="ar-frame">
      <header class="ar-top">
        <div class="ar-brand"><span class="ar-brand-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M16.4 11.6h1.5a2.7 2.7 0 0 1 0 5.4h-1.5" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/><rect x="4.6" y="9.4" width="12" height="11.6" rx="2.6" fill="currentColor"/><circle cx="7.6" cy="8" r="2.4" fill="#ffe9c2"/><circle cx="11" cy="6.3" r="2.7" fill="#ffe9c2"/><circle cx="14.5" cy="7.9" r="2.3" fill="#ffe9c2"/><rect x="4.6" y="7.4" width="12" height="4.6" rx="2.3" fill="#ffe9c2"/><path d="M7.5 14h4.4M7.5 17h5.6" fill="none" stroke="#1c1206" stroke-width="1.5" stroke-linecap="round" opacity=".5"/></svg></span><span>2026 · 酒馆年度报告</span></div>
        <div class="ar-dots" id="ar-dots"></div>
        <div class="ar-top-actions">
          <button class="ar-tbtn" id="ar-top-share" title="分享卡片" aria-label="分享卡片"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15.5V3.8"/><path d="M7.8 8l4.2-4.2L16.2 8"/><path d="M6.5 11.5H5.6A1.6 1.6 0 0 0 4 13.1v5.3A1.6 1.6 0 0 0 5.6 20h12.8a1.6 1.6 0 0 0 1.6-1.6v-5.3a1.6 1.6 0 0 0-1.6-1.6h-.9"/></svg></button>
          <i class="ar-tbtn-sep" aria-hidden="true"></i>
          <button class="ar-tbtn" id="ar-refresh" title="重新统计" aria-label="重新统计"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 11.5a8.5 8.5 0 1 0-2.4 6.4"/><path d="M20.5 4.5v7h-7"/></svg></button>
          <i class="ar-tbtn-sep" aria-hidden="true"></i>
          <button class="ar-tbtn ar-tbtn-close" id="ar-close" title="关闭" aria-label="关闭"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg></button>
        </div>
      </header>
      <div class="ar-viewport" id="ar-viewport">
        <div class="ar-track" id="ar-track">${built.pages.join("")}</div>
      </div>
      <footer class="ar-bottom">
        <button class="ar-nav" id="ar-prev" aria-label="上一页"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5L8 12l6.5 6.5"/></svg></button>
        <div class="ar-bottom-mid">
          <span class="ar-count" id="ar-count">01 / ${pad2(total)}</span>
          <span class="ar-swipe-hint" id="ar-swipe-hint">左右滑动翻页</span>
        </div>
        <button class="ar-nav" id="ar-next" aria-label="下一页"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 5.5L16 12l-6.5 6.5"/></svg></button>
      </footer>
    </div>`;

  const track = overlay.querySelector("#ar-track");
  const viewport = overlay.querySelector("#ar-viewport");
  const pageEls = Array.from(track.querySelectorAll(".ar-page"));
  const dotsEl = overlay.querySelector("#ar-dots");
  dotsEl.innerHTML = pageEls.map((_, i) => `<button class="ar-dot" data-i="${i}" aria-label="第 ${i + 1} 页"></button>`).join("");
  const dotEls = Array.from(dotsEl.querySelectorAll(".ar-dot"));
  const countEl = overlay.querySelector("#ar-count");
  const prevBtn = overlay.querySelector("#ar-prev");
  const nextBtn = overlay.querySelector("#ar-next");
  const hintEl = overlay.querySelector("#ar-swipe-hint");
  let index = 0;
  const width = () => Math.max(1, viewport.clientWidth);

  const paintChrome = () => {
    dotEls.forEach((d, k) => d.classList.toggle("is-on", k === index));
    if (countEl) countEl.textContent = pad2(index + 1) + " / " + pad2(total);
    if (prevBtn) prevBtn.disabled = index === 0;
    if (nextBtn) nextBtn.disabled = index === total - 1;
  };

  const applyTransform = (extra) => {
    track.style.transform = "translate3d(" + (-index * 100 + (extra || 0)).toFixed(3) + "%, 0, 0)";
  };

  const goTo = (i) => {
    index = Math.max(0, Math.min(total - 1, i));
    track.style.transition = "";
    pageEls.forEach((p, k) => p.classList.toggle("is-active", k === index));
    applyTransform(0);
    paintChrome();
  };

  activePager = { next: () => goTo(index + 1), prev: () => goTo(index - 1), goTo: goTo };

  let drag = null;
  viewport.addEventListener("pointerdown", (ev) => {
    if (ev.pointerType === "mouse" && ev.button !== 0) return;
    const t = ev.target instanceof Element ? ev.target : null;
    if (t && t.closest("button, a, input, textarea, select")) return;
    drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, dx: 0, decided: false, horizontal: false };
  });
  viewport.addEventListener("pointermove", (ev) => {
    if (!drag || drag.id !== ev.pointerId) return;
    drag.dx = ev.clientX - drag.x;
    const dy = ev.clientY - drag.y;
    if (!drag.decided) {
      if (Math.abs(drag.dx) < 8 && Math.abs(dy) < 8) return;
      drag.decided = true;
      drag.horizontal = Math.abs(drag.dx) > Math.abs(dy);
      if (!drag.horizontal) { drag = null; return; }
      track.style.transition = "none";
      if (hintEl) hintEl.style.opacity = "0";
    }
    if (!drag.horizontal) return;
    let delta = (drag.dx / width()) * 100;
    if ((index === 0 && drag.dx > 0) || (index === total - 1 && drag.dx < 0)) delta *= 0.25;
    applyTransform(delta);
  });
  const endDrag = (ev) => {
    if (!drag) return;
    if (ev && ev.pointerId !== undefined && drag.id !== ev.pointerId) return;
    const dx = drag.dx;
    const wasHorizontal = drag.horizontal;
    drag = null;
    if (!wasHorizontal) return;
    const threshold = Math.min(80, width() * 0.16);
    let next = index;
    if (dx < -threshold) next = index + 1;
    else if (dx > threshold) next = index - 1;
    goTo(next);
  };
  viewport.addEventListener("pointerup", endDrag);
  viewport.addEventListener("pointercancel", endDrag);
  viewport.addEventListener("pointerleave", endDrag);

  let wheelLock = 0;
  viewport.addEventListener("wheel", (ev) => {
    const now = Date.now();
    if (now - wheelLock < 500) { ev.preventDefault(); return; }
    const page = pageEls[index];
    const horizontal = Math.abs(ev.deltaX) > Math.abs(ev.deltaY);
    if (horizontal) {
      ev.preventDefault();
      const dir = ev.deltaX > 0 ? 1 : -1;
      if ((dir > 0 && index < total - 1) || (dir < 0 && index > 0)) {
        wheelLock = now;
        goTo(index + dir);
      }
      return;
    }
    if (!page) return;
    const atTop = page.scrollTop <= 1;
    const atBottom = page.scrollTop + page.clientHeight >= page.scrollHeight - 2;
    const down = ev.deltaY > 0;
    if ((down && !atBottom) || (!down && !atTop)) return;
    ev.preventDefault();
    wheelLock = now;
    if (down && index < total - 1) goTo(index + 1);
    else if (!down && index > 0) goTo(index - 1);
  }, { passive: false });

  overlay.onclick = (ev) => {
    const t = ev.target instanceof Element ? ev.target : null;
    if (!t) return;
    if (t.closest("#ar-close")) { closeReport(); return; }
    if (t.closest("#ar-refresh")) { overlay.innerHTML = loadingHtml(); runReport(overlay, true); return; }
    if (t.closest("#ar-prev")) { goTo(index - 1); return; }
    if (t.closest("#ar-next")) { goTo(index + 1); return; }
    const dot = t.closest(".ar-dot");
    if (dot) { goTo(Number(dot.dataset.i) || 0); return; }
    const planet = t.closest(".ar-planet");
    if (planet) { showPlanet(overlay, report, Number(planet.dataset.idx) || 0); return; }
    const donutArc = t.closest(".ar-donut-arc");
    if (donutArc) { pickDonut(overlay, donutArc); return; }
    const wordBtn = t.closest(".ar-word");
    if (wordBtn) { pickWord(overlay, wordBtn); return; }
    if (t.closest("#ar-share-back")) { closeShareEditor(); return; }
    if (t.closest("#ar-save-share")) { if (activeShareEditor) exportShareCard(report, activeShareEditor.state); return; }
    if (t.closest("#ar-reset-share")) { resetShareEditor(); return; }
    if (t.closest("#ar-share, #ar-top-share")) { openShareEditor(overlay, report); return; }
    if (t.closest("#ar-finish")) { closeReport(); return; }
  };

  goTo(0);
  const firstPlanet = overlay.querySelector(".ar-planet-g");
  if (firstPlanet) showPlanet(overlay, report, Number(firstPlanet.dataset.idx) || 0);
}

function showPlanet(overlay, report, idx) {
  const c = report.characters[idx];
  const tip = overlay.querySelector("#ar-planet-tip");
  if (!c || !tip) return;
  const topModels = (c.models || []).slice(0, 3).map((m) => esc(m.name)).join("、") || "未知";
  tip.innerHTML = `
    <b>${esc(c.name)}</b>
    <span>${fmtInt(c.messages)} 条消息 · ${fmtInt(c.chars)} 字 · ${c.days} 天 · ${c.sessions} 条世界线</span>
    <span>${c.firstTs < Infinity ? dateLabel(c.firstTs) + " — " + dateLabel(c.lastTs) : ""}</span>
    <span>常用模型：${topModels}</span>`;
  overlay.querySelectorAll(".ar-planet-g").forEach((g) => g.classList.toggle("is-on", Number(g.dataset.idx) === idx));
  tip.classList.remove("is-pop");
  void tip.offsetWidth;
  tip.classList.add("is-pop");
}

let wordAnim = 0;

function pickWord(overlay, btn) {
  const cloud = overlay.querySelector("#ar-wordcloud");
  const readout = overlay.querySelector("#ar-word-readout");
  if (!cloud || !readout) return;
  const word = btn.dataset.word || btn.textContent || "";
  const count = Number(btn.dataset.count) || 0;
  const max = Number(cloud.dataset.max) || count || 1;
  cloud.classList.add("has-pick");
  cloud.querySelectorAll(".ar-word.is-picked").forEach((el) => el.classList.remove("is-picked"));
  btn.classList.add("is-picked");
  readout.classList.remove("is-pop");
  void readout.offsetWidth;
  readout.innerHTML = `
    <span class="ar-word-pick">「${esc(word)}」</span>
    <span class="ar-word-count"><b class="ar-word-num">0</b><span>次</span></span>
    <span class="ar-word-meter"><i></i></span>`;
  readout.classList.add("is-pop");
  const numEl = readout.querySelector(".ar-word-num");
  const meter = readout.querySelector(".ar-word-meter i");
  const token = ++wordAnim;
  const start = (typeof performance !== "undefined" ? performance.now() : Date.now());
  const dur = 560;
  const ease = (x) => 1 - Math.pow(1 - x, 3);
  const step = (now) => {
    if (token !== wordAnim || !document.body.contains(readout)) return;
    const p = Math.min(1, (now - start) / dur);
    if (numEl) numEl.textContent = fmtInt(Math.round(count * ease(p)));
    if (p < 1) requestAnimationFrame(step);
  };
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(step);
  else if (numEl) numEl.textContent = fmtInt(count);
  if (meter) {
    requestAnimationFrame(() => { meter.style.width = Math.max(6, Math.round((count / max) * 100)) + "%"; });
  }
}

function pickDonut(overlay, arc) {
  const svg = arc.closest(".ar-donut");
  if (!svg) return;
  const big = svg.querySelector(".ar-donut-big");
  const sub = svg.querySelector(".ar-donut-sub");
  const was = arc.classList.contains("is-picked");
  svg.querySelectorAll(".ar-donut-arc").forEach((a) => a.classList.remove("is-picked"));
  svg.classList.remove("is-pop");
  void svg.getBoundingClientRect();
  if (was) {
    svg.classList.remove("has-pick", "is-picked");
    if (big) { big.textContent = svg.dataset.totalTop || ""; big.style.fill = ""; }
    if (sub) sub.textContent = svg.dataset.totalSub || "";
    return;
  }
  arc.classList.add("is-picked");
  svg.classList.add("has-pick", "is-picked", "is-pop");
  if (big) { big.textContent = arc.dataset.name || ""; big.style.fill = arc.dataset.color || ""; }
  if (sub) sub.textContent = (arc.dataset.pct || "") + (arc.dataset.count ? " · " + arc.dataset.count + " 条" : "");
  setTimeout(() => svg.classList.remove("is-pop"), 400);
}

function statBox(value, label, hint) {
  return `<div class="ar-stat"><b>${value}</b><span>${label}</span>${hint ? `<em>${hint}</em>` : ""}</div>`;
}

function pageShell(id, inner, extra) {
  return `<section class="ar-page${extra ? " " + extra : ""}" data-page="${id}"><div class="ar-inner">${inner}</div></section>`;
}

function rankRows(items) {
  const max = Math.max(1, ...items.map((it) => num(it.value)));
  return items.map((it, i) => `
    <div class="ar-rank">
      <span class="ar-rank-no">${i + 1}</span>
      <div class="ar-rank-body">
        <div class="ar-rank-head"><span>${esc(it.label)}</span><b>${it.display || fmtInt(it.value)}</b></div>
        <div class="ar-rank-bar"><i style="width:${Math.max(4, Math.round((num(it.value) / max) * 100))}%;background:${colorFor(i)}"></i></div>
        ${it.sub ? `<div class="ar-rank-sub">${it.sub}</div>` : ""}
      </div>
    </div>`).join("");
}

function emptyCard(text) {
  return `<div class="ar-card ar-card-empty">${text}</div>`;
}

function pills(items) {
  const xs = items.filter(Boolean);
  return xs.length ? `<div class="ar-pills">${xs.map((t) => `<span class="ar-pill">${t}</span>`).join("")}</div>` : "";
}

const BADGE_EMOJI = { first: "🐣", night: "🌙", swiper: "🧵", swiper2: "🎰", models: "🔮", models10: "🧪", models20: "🛰️", models30: "🏛️", words: "📜", words500k: "📚", words1m: "📖", words10m: "🗃️", group: "🎭", streak: "🗓️", days: "🏠", days200: "🌤️", days300: "🌳", loyal: "💞", collector: "🌌", cards30: "🪐", cards50: "🌠", cache: "♻️", slow: "🐢", thinker: "⚡", sessions: "🗂️", sessions100: "🗄️" };

function pCover(r) {
  const t = r.totals;
  return pageShell("cover", `
    <div class="ar-cover">
      <div class="ar-cover-art" aria-hidden="true">${coverPlanetSvg()}</div>
      <div class="ar-eyebrow">2026 · 平行世界通行报告</div>
      <h1 class="ar-h1">你在 <em>${fmtInt(t.characters)}</em> 个世界里<br>度过的2026</h1>
      <p class="ar-cover-sub">${r.firstTs < Infinity ? dateLabel(r.firstTs) + " — " + dateLabel(r.lastTs) : ""}</p>
      ${pills([fmtCompact(t.messages) + " 条消息", fmtInt(t.sessions) + " 个会话", fmtHours(t.durationMs)])}
      <div class="ar-cover-hint">← 滑动 · 开始穿越 →</div>
    </div>`, "ar-page-cover");
}

function pUniverse(r) {
  const hero = r.characters[0];
  const rest = r.characters.slice(1, 4);
  const total = r.totals.messages;
  const yearStart = new Date(r.year, 0, 1).getTime();
  const newWorlds = r.characters.filter((c) => c.createdAt && c.createdAt >= yearStart).length;
  const rows = rest.map((c) => ({ label: c.name, value: c.messages, display: fmtInt(c.messages) + " 条", sub: esc(c.days + " 天 · 占 " + pctText(percent(c.messages, total))) }));
  const tags = r.tags.slice(0, 8).map((t) => `<span class="ar-tag">${esc(t.tag)}</span>`).join("");
  return pageShell("universe", `
    <div class="ar-visual ar-visual-galaxy">${galaxySvg(r.characters)}</div>
    <div class="ar-galaxy-tip" id="ar-planet-tip">点击任意星球</div>
    <h2 class="ar-h2">${hero ? esc(hero.name) : ""}<small>这一年最常玩的角色卡</small></h2>
    ${hero ? pills([fmtInt(hero.messages) + " 条消息", pctText(percent(hero.messages, total)) + " 占比", hero.days + " 天活跃"]) : ""}
    ${rows.length ? rankRows(rows) : ""}
    ${tags ? `<div class="ar-tagcloud">${tags}</div>` : ""}
    ${newWorlds ? `<div class="ar-note">今年新诞生的世界 ${newWorlds} 个</div>` : ""}`);
}

function pSwipe(r) {
  const t = r.totals;
  const bySwipes = r.characters.slice().sort((a, b) => b.swipes - a.swipes).slice(0, 5).filter((c) => c.swipes > 0);
  const rows = bySwipes.slice(0, 5).map((c) => ({ label: c.name, value: c.swipes, display: fmtInt(c.swipes) + " 次", sub: esc("重选率 " + pctText(percent(c.swipes, c.messages))) }));
  const branches = branchSvg(Math.max(8, Math.min(24, Math.round(Math.log10(Math.max(10, t.swipes)) * 9))));
  return pageShell("swipe", `
    <h2 class="ar-h2">你重选了 <em>${fmtInt(t.swipes)}</em> 次世界线</h2>
    <p class="ar-whisper">重roll多少遍都不满意...还是说你只是误触了？冷知识：可以在设置里关掉滑动重roll，哦原来你已经知道了吗...</p>
    <div class="ar-visual ar-visual-branches">${branches}</div>
    ${pills([pctText(percent(t.swipeMessages, t.charMessages)) + " 的回复被重选过", bySwipes[0] ? esc(bySwipes[0].name) + " 被重选最多" : ""])}
    ${rows.length ? rankRows(rows) : emptyCard("这一年你一次都没有重选过世界线，真是从一而终。")}
    ${r.topSwipe ? `<blockquote class="ar-quote">同一条回复被你重选了 ${r.topSwipe.swipes} 遍：「${esc(r.topSwipe.text)}」</blockquote>` : ""}`);
}

function pTime(r) {
  return pageShell("time", `
    <h2 class="ar-h2">今年，你活跃了 <em>${fmtInt(r.activeDays)}</em> 天</h2>
    <p class="ar-whisper">人们似乎总是会在相同的时间段开始rp呢</p>
    <div class="ar-card">
      <div class="ar-card-title">${r.year} 年 · 每一天</div>
      ${heatmapHtml(r)}
    </div>
    <div class="ar-visual ar-visual-clock">${clockSvg(r.byHour, r.peakHour)}</div>
    ${pills([
      "最长连续 " + fmtInt(r.maxStreak) + " 天",
      r.topDay ? "最活跃 " + esc(r.topDay.day) : "",
      "巅峰 " + pad2(r.peakHour) + ":00",
      "深夜占 " + pctText(r.nightShare * 100),
      "最活跃 " + WEEKDAYS[r.peakWeekday]
    ])}`);
}

function pModels(r) {
  const total = r.models.reduce((s, m) => s + m.messages, 0) || 1;
  const top = r.models.slice(0, 5);
  const topTotal = top.reduce((s, m) => s + m.messages, 0);
  const restMessages = Math.max(0, total - topTotal);
  const items = top.map((m, i) => ({ label: m.name, name: m.name, value: m.messages, count: fmtInt(m.messages), pct: pctText(percent(m.messages, total)), color: colorFor(i) }));
  if (restMessages > 0) items.push({ label: "其他模型", name: "其他模型", value: restMessages, count: fmtInt(restMessages), pct: pctText(percent(restMessages, total)), color: "#94a3b8" });
  const rows = top.slice(0, 5).map((m) => ({ label: m.name, value: m.messages, display: pctText(percent(m.messages, total)), sub: esc(fmtInt(m.messages) + " 条") }));
  const apiTotal = r.apis.reduce((s, a) => s + a.messages, 0) || 1;
  const apiTop = r.apis.slice(0, 6);
  const apiRest = r.apis.slice(6);
  const apiText = apiTop.map((a) => {
    const raw = String(a.name || "");
    const label = raw.toLowerCase() === "custom" ? "自定义接口（custom）" : String(a.label || raw);
    return esc(label) + " " + esc(pctText(percent(a.messages, apiTotal)));
  }).join(" · ");
  const apiRestText = apiRest.length ? " · 其他 " + apiRest.length + " 个来源 " + esc(pctText(percent(apiRest.reduce((s, a) => s + a.messages, 0), apiTotal))) : "";
  const modelDenom = r.totals.aiMessages || 0;
  return pageShell("models", `
    <h2 class="ar-h2">你曾经召唤过 <em>${fmtInt(r.models.length)}</em> 个模型</h2>
    <p class="ar-whisper">这些高高在上的顶尖模型也扮演起了你XP的角色，等到铁人叛乱那天...</p>
    ${top.length ? `<div class="ar-visual ar-visual-donut">${donutSvg(items, fmtInt(r.models.length), "种模型")}</div>` : ""}
    ${pills(["模型信息覆盖 " + pctText(r.coverage.model * 100)])}
    ${rows.length ? rankRows(rows) : emptyCard("这些聊天记录里没有留下模型信息。开启酒馆的「保存模型信息」后，下一次报告会更完整。")}
    ${apiText ? `<p class="ar-sources"><span class="ar-sources-title">接入来源</span>${apiText}${apiRestText}</p>` : ""}
    ${top.length ? `<p class="ar-lead">模型名已合并渠道/参数/厂商写法；覆盖率按 ${fmtInt(modelDenom)} 条非用户消息计。来源为 extra.api（酒馆 API 类型），Custom 中转只记 custom，分不清服务商。</p>` : ""}`);
}

function pTokens(r) {
  const t = r.totals;
  const avg = t.tokenMessages ? Math.round(t.tokens / t.tokenMessages) : 0;
  const cacheOk = t.promptTokens > 0;
  const nTok = Math.max(0, num(t.tokens));
  let facts = "";
  if (nTok > 0) {
    const hlm = nTok / 730000; // 《红楼梦》约 73 万字
    const fmtTimes = (v) => (v >= 100 ? fmtInt(Math.round(v)) : v.toFixed(1).replace(/\.0$/, ""));
    const hlmDesc = hlm >= 1
      ? "够把《红楼梦》通读 " + fmtTimes(hlm) + " 遍"
      : "够读完《红楼梦》的 " + Math.max(1, Math.round(hlm * 100)) + "%";
    const hlmPct = Math.min(100, Math.max(4, Math.round(hlm * 100)));
    const ctx = nTok / 1000000;
    const ctxPctNum = Math.max(0.1, Math.round(ctx * 1000) / 10);
    const ctxBig = ctx >= 1 ? fmtTimes(ctx) + " 个" : ctxPctNum + "%";
    const ctxDesc = ctx >= 1
      ? "能填满 " + fmtTimes(ctx) + " 个 1M 上下文窗口"
      : "只占 1 个 1M 上下文窗口的 " + ctxPctNum + "%";
    const ctxPct = Math.min(100, Math.max(4, ctxPctNum));
    facts = `<div class="ar-ana">
      <div class="ar-ana-head"><span>这些 token 是什么概念？</span><i>按 1 token ≈ 1 个汉字粗估</i></div>
      <div class="ar-ana-grid">
        <div class="ar-ana-tile ar-ana-book">
          <div class="ar-ana-top"><i class="ar-ana-ico">📖</i><span>折合文字</span></div>
          <b class="ar-ana-big">${fmtCompact(nTok)} 字</b>
          <span class="ar-ana-desc">${hlmDesc}</span>
          <div class="ar-ana-bar"><i style="width:${hlmPct}%"></i></div>
          <small>《红楼梦》≈ 73 万字</small>
        </div>
        <div class="ar-ana-tile ar-ana-ctx">
          <div class="ar-ana-top"><i class="ar-ana-ico">🧠</i><span>1M 上下文窗口</span></div>
          <b class="ar-ana-big">${ctxBig}</b>
          <span class="ar-ana-desc">${ctxDesc}</span>
          <div class="ar-ana-bar"><i style="width:${ctxPct}%"></i></div>
          <small>窗口容量 ≈ 100 万 token</small>
        </div>
      </div>
      <p class="ar-ana-note">* 类比按 1 token ≈ 1 个汉字、《红楼梦》约 73 万字、1M 上下文窗口 = 100 万 token 粗估，不同模型的分词器会有出入。</p>
    </div>`;
  }
  return pageShell("tokens", `
    <h2 class="ar-h2">你消耗了 <em>${fmtCompact(t.tokens)}</em> token</h2>
    <p class="ar-whisper">这么多token...💸💸💸</p>
    <div class="ar-visual ar-visual-ring">${cacheOk ? ringHtml(r.cacheRate) : `<div class="ar-ring ar-ring-empty"><span>缓存命中</span><b>—</b></div>`}</div>
    ${pills(["平均 " + fmtInt(avg) + " / 条回复", "token 覆盖 " + pctText(percent(t.tokenMessages, t.messages)), cacheOk ? "缓存命中 " + pctText(r.cacheRate * 100) : ""])}
    ${facts}
    <p class="ar-lead">token 是酒馆按每条回复的 extra.token_count 累加的估算值，不是真实账单。${cacheOk ? "其中 " + fmtCompact(t.cachedTokens) + " / " + fmtCompact(t.promptTokens) + " 输入 tokens 命中缓存，同样的上下文读第二次几乎免费。" : "仅 TauriTavern 会记录 prompt_cache，这里算不出缓存命中率。"}</p>`);
}

function pSpeed(r) {
  const t = r.totals;
  const avg = t.durationCount ? t.durationMs / t.durationCount : 0;
  const ttft = t.ttftCount ? t.ttftMs / t.ttftCount : 0;
  const outPerSec = t.durationMs > 0 ? ((t.durationChars || t.charChars) / (t.durationMs / 1000)) : 0;
  return pageShell("speed", `
    <h2 class="ar-h2">今年仅仅是等待回复就消耗了 <em>${fmtHours(t.durationMs)}</em></h2>
    <p class="ar-whisper">少女祈祷中...一定不是在PVP和雷霆大思考吧</p>
    <div class="ar-visual ar-visual-gauge">${gaugeSvg(outPerSec)}</div>
    ${pills([
      "平均每次生成 " + fmtDuration(avg),
      r.fastest ? "最快 " + fmtDuration(r.fastest.dur) : "",
      r.slowest ? "最慢 " + fmtDuration(r.slowest.dur) : "",
      ttft ? "首字延迟 " + fmtDuration(ttft) : ""
    ])}
    <p class="ar-lead">${fmtInt(t.durationCount)} 次生成被计时。以上为「被计时的回复总字数 ÷ 生成总耗时」的平均输出速度，未扣除等待首字的时间。</p>`);
}

function pMemory(r) {
  const t = r.totals;
  const avgFloor = t.sessions ? Math.round(t.messages / t.sessions) : 0;
  const top = r.sessions.slice(0, 5);
  const rows = top.slice(0, 3).map((s) => ({ label: s.charName, value: s.messages, display: fmtInt(s.messages) + " 条", sub: esc(dateLabel(s.firstTs) + " — " + dateLabel(s.lastTs)) }));
  const longest = top[0];
  return pageShell("memory", `
    <h2 class="ar-h2">你保存了 <em>${fmtInt(t.sessions)}</em> 条世界线</h2>
    <p class="ar-lead">这么多会话又何尝不是一个个平行世界，唉，上层叙事的大手</p>
    <div class="ar-visual ar-visual-stack">${stackSvg(top)}</div>
    ${pills(["平均每条 " + fmtInt(avgFloor) + " 条消息", longest ? "最长 " + esc(longest.charName) + " " + fmtInt(longest.messages) + " 条" : "", fmtInt(t.characters) + " 个世界"])}
    ${rows.length ? rankRows(rows) : `<div class="ar-note">还没有可用的会话。</div>`}`);
}

function pUser(r) {
  const t = r.totals;
  const emojis = r.emojis.slice(0, 12).map((e) => `<span class="ar-emoji">${esc(e.emoji)}<i>${e.count}</i></span>`).join("");
  return pageShell("user", `
    <h2 class="ar-h2">你总共说了 <em>${fmtCompact(t.userChars)}</em> 个字</h2>
    <p class="ar-whisper">这是你最常说的词，让我猜猜...继续！</p>
    <div class="ar-visual ar-visual-words"><div class="ar-wordcloud" id="ar-wordcloud" data-max="${r.words[0] ? r.words[0].count : 0}">${wordCloudHtml(r.words)}</div></div>
    <div class="ar-word-readout" id="ar-word-readout" aria-live="polite"><span class="ar-word-tip">点一个词，看看你一共说了多少次</span></div>
    ${pills([fmtInt(t.userMessages) + " 条消息", "平均 " + Math.round(r.avgUserChars) + " 字", r.longestUser ? "最长 " + fmtInt(r.longestUser.chars) + " 字" : ""])}
    ${emojis ? `<div class="ar-emoji-row">${emojis}</div>` : ""}
    ${r.longestUser ? `<blockquote class="ar-quote">${esc(r.longestUser.text)}</blockquote>` : ""}
    <div class="ar-note">高频词只统计你亲手发进聊天的发言，按相邻两字计数；预设、世界书、插件注入的提示词不算。点一下词可以看总次数。</div>`);
}

function pChar(r) {
  const t = r.totals;
  const hasReasoning = t.reasoningCount > 0;
  const reasonTop = r.characters.slice().sort((a, b) => b.reasoningChars - a.reasoningChars).slice(0, 3).filter((c) => c.reasoningChars > 0);
  const rows = reasonTop.map((c) => ({ label: c.name, value: c.reasoningChars, display: fmtCompact(c.reasoningChars) + " 字" }));
  const nChars = Math.max(0, num(t.charChars));
  let santi = "";
  if (nChars > 0) {
    const s = nChars / 900000; // 《三体》三部曲约 90 万字
    const fmtTimes = (v) => (v >= 100 ? fmtInt(Math.round(v)) : v.toFixed(1).replace(/\.0$/, ""));
    const sBig = s >= 1 ? fmtTimes(s) + " 遍" : Math.max(0.1, Math.round(s * 1000) / 10) + "%";
    const sDesc = s >= 1
      ? "角色们的输出，够把《三体》三部曲写完 " + fmtTimes(s) + " 遍"
      : "角色们的输出，相当于《三体》三部曲的 " + Math.max(0.1, Math.round(s * 1000) / 10) + "%";
    const sPct = Math.min(100, Math.max(4, Math.round(s * 1000) / 10));
    santi = `<div class="ar-ana ar-ana-santi">
      <div class="ar-ana-head"><span>角色们的输出，放在科幻里是什么量级？</span><i>《三体》三部曲 ≈ 90 万字</i></div>
      <div class="ar-ana-tile">
        <div class="ar-ana-top"><i class="ar-ana-ico">🌌</i><span>对比《三体》三部曲</span></div>
        <b class="ar-ana-big">${sBig}</b>
        <span class="ar-ana-desc">${sDesc}</span>
        <div class="ar-ana-bar"><i style="width:${sPct}%"></i></div>
        <small>按角色回复正文 ${fmtCompact(nChars)} 字统计</small>
      </div>
      <p class="ar-ana-note">* 类比按《三体》三部曲约 90 万字粗估，仅统计角色消息正文，不含思考过程。</p>
    </div>`;
  }
  return pageShell("char", `
    <h2 class="ar-h2">角色们共说了 <em>${fmtCompact(t.charChars)}</em> 个字</h2>
    <p class="ar-whisper">对不起，我不能生成违反……</p>
    ${pills([fmtInt(t.charMessages) + " 条回复", "平均 " + Math.round(r.avgCharChars) + " 字", hasReasoning ? "内心戏 " + fmtCompact(t.reasoningChars) + " 字" : "无内心戏数据"])}
    ${santi}
    ${r.longestChar ? `<blockquote class="ar-quote ar-quote-lg">${esc(r.longestChar.text)}<cite>— ${esc(r.longestChar.name || "角色")} · ${esc(dateLabel(r.longestChar.ts))}</cite></blockquote>` : ""}
    ${rows.length ? rankRows(rows) : ""}`);
}

function pGroup(r) {
  const t = r.totals;
  if (!r.groups.length) {
    return pageShell("group", `
      <h2 class="ar-h2">今年没有群聊</h2>
      <p class="ar-lead">联合宇宙还空着。把几个角色凑进同一个群聊，这里就会热闹起来。</p>`);
  }
  const groups = r.groups.slice(0, 5);
  const topG = groups[0];
  const speakers = topG.speakers || [];
  const rows = groups.slice(0, 3).map((g) => ({ label: g.name, value: g.messages, display: fmtInt(g.messages) + " 条", sub: esc(g.members + " 位成员") }));
  return pageShell("group", `
    <h2 class="ar-h2">群聊里说了 <em>${fmtInt(r.groupMessages)}</em> 条消息</h2>
    <div class="ar-visual ar-visual-cluster">${clusterSvg(speakers)}</div>
    <div class="ar-note ar-center">「${esc(topG.name)}」里的 ${speakers.length} 位发言者</div>
    ${pills([fmtInt(r.groups.length) + " 个群聊", fmtInt(t.groupMembers) + " 位成员", "占全部 " + pctText(percent(r.groupMessages, t.messages))])}
    ${rows.length ? rankRows(rows) : ""}`);
}

function pBadges(r) {
  const earned = (r.badges || []).filter((b) => b && b.name);
  const medals = earned.map((b, i) => `<div class="ar-medal" style="--mc:${colorFor(i)}"><i>${BADGE_EMOJI[b.id] || "🏅"}</i><b>${esc(b.name)}</b><span>${esc(b.desc)}</span></div>`).join("");
  const milestones = r.milestones.map((m) => `<li><span>第 ${fmtInt(m.count)} 条</span><b>${esc(m.name || "你")}：${esc(m.text)}</b></li>`).join("");
  const uFirst = r.firstUser;
  const uLast = r.lastUser;
  const sameUserMsg = uFirst && uLast && uFirst.ts === uLast.ts && uFirst.text === uLast.text;
  const saidItem = (label, u) => `<div class="ar-said-item"><span>${label} · ${esc(dateLabel(u.ts))}</span><p>${esc(u.text)}</p></div>`;
  let said = "";
  if (sameUserMsg) said = saidItem("今年唯一的一条", uFirst);
  else if (uFirst || uLast) {
    said = (uFirst ? saidItem("今年第一条", uFirst) : "") + (uLast ? saidItem("最后一条", uLast) : "");
  }
  const saidBlock = said ? `<div class="ar-said"><div class="ar-said-title">你说过的话</div>${said}</div>` : "";
  return pageShell("badges", `
    <h2 class="ar-h2">你的年度成就</h2>
    <p class="ar-lead">今年点亮了 <em>${earned.length}</em> 枚徽章</p>
    ${medals ? `<div class="ar-medal-grid">${medals}</div>` : `<p class="ar-lead">今年还没有点亮徽章，明年再战。</p>`}
    ${milestones ? `<ul class="ar-timeline">${milestones}</ul>` : ""}
    ${saidBlock}`);
}

function pFinal(r) {
  const t = r.totals;
  const keywords = r.words.slice(0, 6).map((w) => esc(w.word) + " ×" + fmtInt(w.count) + "次");
  return pageShell("final", `
    <div class="ar-identity">
      <span>你的年度称号</span>
      <b>${esc(r.identity.title)}</b>
      <em>${esc(r.identity.why)}</em>
    </div>
    ${keywords.length ? pills(["年度关键词", ...keywords]) : ""}
    <h2 class="ar-h2">2027，世界线继续</h2>
    <p class="ar-lead">${fmtInt(t.messages)} 条消息、${fmtInt(t.sessions)} 条世界线、${fmtInt(t.characters)} 个世界，都被你留在了 ${r.year} 年。</p>
    <div class="ar-final-actions">
      <button class="ar-chip ar-chip-strong" id="ar-share">自定义分享卡</button>
      <button class="ar-chip" id="ar-finish">回到酒馆</button>
    </div>
    <ul class="ar-notes">
      <li>token数为酒馆记录的估算值，不代表准确用量</li>
      <li>本扩展不会上传任何数据</li>
      <li>数据统计可能有缺漏，仅供娱乐</li>
    </ul>
    <div class="ar-repo">
      <a class="ar-repo-link" href="https://github.com/janmk1453/tavern-annual-report" target="_blank" rel="noopener noreferrer" aria-label="项目仓库：GitHub">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="${GITHUB_MARK}"></path></svg>
        <span>项目仓库：https://github.com/janmk1453/tavern-annual-report</span>
      </a>
    </div>`);
}

function buildPages(r) {
  const pages = [pCover(r), pUniverse(r), pSwipe(r), pTime(r), pModels(r), pTokens(r), pSpeed(r), pMemory(r), pUser(r), pChar(r), pGroup(r), pBadges(r), pFinal(r)];
  return { pages };
}

const SHARE_FONT = "system-ui, -apple-system, Segoe UI, PingFang SC, Microsoft YaHei, sans-serif";
const GITHUB_MARK = "M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z";

const SHARE_STATS = [
  { key: "worlds", chip: "世界数", label: "个世界", value: (r) => fmtInt(r.totals.characters) },
  { key: "messages", chip: "消息数", label: "条消息", value: (r) => fmtInt(r.totals.messages) },
  { key: "swipes", chip: "重roll", label: "次重roll", value: (r) => fmtInt(r.totals.swipes) },
  { key: "sessions", chip: "会话数", label: "条会话", value: (r) => fmtInt(r.totals.sessions) },
  { key: "days", chip: "活跃天数", label: "天活跃", value: (r) => fmtInt(r.activeDays) },
  { key: "tokens", chip: "总计token数", label: "token", value: (r) => fmtCompact(r.totals.tokens) }
];

function defaultShareState() {
  return {
    identity: true,
    identityId: "",
    author: false,
    authorName: "",
    keywords: false,
    keywordWords: [],
    topWorld: false,
    topModel: false,
    achievements: false,
    badgeIds: [],
    closing: true,
    closingText: "2027，世界线继续。",
    stats: { worlds: true, messages: true, swipes: true, sessions: true, days: false, tokens: false }
  };
}

function fitCanvasText(ctx, text, maxWidth, weight, size, minSize) {
  let s = size;
  ctx.font = weight + " " + s + "px " + SHARE_FONT;
  while (s > minSize && ctx.measureText(text).width > maxWidth) {
    s -= 4;
    ctx.font = weight + " " + s + "px " + SHARE_FONT;
  }
}

function roundRectPath(ctx, x, y, w, h, rad) {
  const r = Math.min(rad, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawShareInfo(ctx, x, y, w, label, value) {
  roundRectPath(ctx, x, y, w, 96, 26);
  ctx.fillStyle = "rgba(255,255,255,0.065)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.10)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#f0c98a";
  ctx.font = "26px " + SHARE_FONT;
  ctx.fillText(label, x + 34, y + 38);
  fitCanvasText(ctx, value, w - 68, "700", 36, 24);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(value, x + 34, y + 78);
}

function drawShareCard(canvas, r, state) {
  if (!canvas || !r || !r.totals) return;
  const W = 1080;
  const M = 80;
  const CW = W - M * 2;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const t = r.totals;
  const hero = (r.characters || [])[0];
  const topModel = (r.models || [])[0];
  const statList = SHARE_STATS.filter((s) => state.stats && state.stats[s.key]);
  const keywordPool = (r.words || []).slice(0, 6);
  const pickedKeywordWords = Array.isArray(state.keywordWords) ? state.keywordWords : [];
  const words = state.keywords ? keywordPool.filter((w) => pickedKeywordWords.includes(w.word)) : [];
  const showKeywords = !!state.keywords && words.length > 0;
  const showTopWorld = !!state.topWorld && !!hero;
  const showTopModel = !!state.topModel && !!topModel;
  const pickedBadges = (state.achievements && Array.isArray(state.badgeIds)) ? (r.badges || []).filter((b) => state.badgeIds.includes(b.id)) : [];
  const showAchievements = pickedBadges.length > 0;
  const earnedIdentities = (r.identityCatalog || []).filter((x) => x && x.got);
  const chosenIdentity = earnedIdentities.find((x) => x.id === state.identityId) || r.identity || { title: "世界旅人", why: "这一年，你走过了属于你的世界线" };

  const achRows = [];
  if (showAchievements) {
    const pad = 20;
    const gap = 12;
    let cur = [];
    let curW = 0;
    for (const b of pickedBadges) {
      const label = (BADGE_EMOJI[b.id] || "🏅") + " " + b.name;
      ctx.font = "600 30px " + SHARE_FONT;
      const cw = Math.min(CW, Math.ceil(ctx.measureText(label).width) + pad * 2);
      if (cur.length && curW + gap + cw > CW) { achRows.push(cur); cur = []; curW = 0; }
      cur.push({ label, w: cw });
      curW += (cur.length > 1 ? gap : 0) + cw;
    }
    if (cur.length) achRows.push(cur);
  }

  const kwRows = [];
  if (showKeywords) {
    const chipPad = 22;
    const innerGap = 10;
    const gap = 14;
    let cur = [];
    let curW = 0;
    for (const w of words) {
      ctx.font = "700 38px " + SHARE_FONT;
      const wordW = Math.ceil(ctx.measureText(w.word).width);
      const countText = "×" + fmtInt(w.count) + "次";
      ctx.font = "500 28px " + SHARE_FONT;
      const countW = Math.ceil(ctx.measureText(countText).width);
      const cw = Math.min(CW, wordW + innerGap + countW + chipPad * 2);
      if (cur.length && curW + gap + cw > CW) { kwRows.push(cur); cur = []; curW = 0; }
      cur.push({ word: w.word, countText, wordW, w: cw });
      curW += (cur.length > 1 ? gap : 0) + cw;
    }
    if (cur.length) kwRows.push(cur);
  }

  const statBase = 524;
  const afterStats = statBase + (statList.length ? Math.ceil(statList.length / 2) * 250 + 56 : 0);
  const worldTop = afterStats;
  const modelTop = worldTop + (showTopWorld ? 114 : 0);
  const kwTop = modelTop + (showTopModel ? 114 : 0);
  const kwH = showKeywords ? 56 + kwRows.length * 64 + Math.max(0, kwRows.length - 1) * 14 + 40 : 0;
  const achTop = kwTop + kwH;
  const achH = showAchievements ? 56 + achRows.length * 62 + Math.max(0, achRows.length - 1) * 12 + 40 : 0;
  const closingTop = achTop + achH;
  const H = Math.max(1350, closingTop + (state.closing ? 200 : 0) + 60);

  canvas.width = W;
  canvas.height = H;
  ctx.clearRect(0, 0, W, H);
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, "#0a1118");
  g.addColorStop(0.5, "#1c1408");
  g.addColorStop(1, "#0a1a16");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  let seed = 20260101;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 260; i++) {
    ctx.globalAlpha = 0.15 + rnd() * 0.7;
    ctx.fillStyle = rnd() > 0.75 ? "#ffd98a" : "#ffffff";
    const x = rnd() * W;
    const yy = rnd() * H;
    const s = rnd() * 2.4 + 0.6;
    ctx.beginPath();
    ctx.arc(x, yy, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Q 版暖色星球
  const px = W - 150;
  const py = 150;
  const pr = 70;
  ctx.save();
  ctx.translate(px, py + 6);
  ctx.rotate(-0.28);
  ctx.strokeStyle = "rgba(255,224,102,0.7)";
  ctx.lineWidth = pr * 0.11;
  ctx.beginPath();
  ctx.ellipse(0, 0, pr * 1.62, pr * 0.44, 0, Math.PI, Math.PI * 2, false);
  ctx.stroke();
  ctx.restore();
  const pg = ctx.createRadialGradient(px - pr * 0.4, py - pr * 0.42, pr * 0.1, px, py, pr);
  pg.addColorStop(0, "#fff6d5");
  pg.addColorStop(0.3, "#ffd166");
  pg.addColorStop(0.62, "#ff9f43");
  pg.addColorStop(0.86, "#ff6b6b");
  pg.addColorStop(1, "#c9365a");
  ctx.beginPath();
  ctx.arc(px, py, pr, 0, Math.PI * 2);
  ctx.fillStyle = pg;
  ctx.fill();
  ctx.fillStyle = "#3b1226";
  for (const dx of [-0.32, 0.32]) { ctx.beginPath(); ctx.ellipse(px + dx * pr, py - pr * 0.05, pr * 0.11, pr * 0.15, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  for (const dx of [-0.36, 0.28]) { ctx.beginPath(); ctx.arc(px + dx * pr, py - pr * 0.12, pr * 0.04, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = "rgba(255,110,140,0.45)";
  for (const dx of [-0.56, 0.56]) { ctx.beginPath(); ctx.ellipse(px + dx * pr, py + pr * 0.22, pr * 0.16, pr * 0.09, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = "#3b1226";
  ctx.lineWidth = pr * 0.075;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(px - pr * 0.2, py + pr * 0.3);
  ctx.quadraticCurveTo(px, py + pr * 0.48, px + pr * 0.2, py + pr * 0.3);
  ctx.stroke();
  ctx.save();
  ctx.translate(px, py + 6);
  ctx.rotate(-0.28);
  ctx.strokeStyle = "rgba(255,224,102,0.92)";
  ctx.lineWidth = pr * 0.11;
  ctx.beginPath();
  ctx.ellipse(0, 0, pr * 1.62, pr * 0.44, 0, 0, Math.PI, false);
  ctx.stroke();
  ctx.restore();

  // 标题区
  ctx.fillStyle = "#ffb347";
  ctx.font = "bold 36px " + SHARE_FONT;
  ctx.fillText(r.year + " · 平行世界通行报告", M, 130);
  const titleText = state.identity ? chosenIdentity.title : "我的 " + r.year;
  const subText = state.identity ? chosenIdentity.why : "一页纸，装下这一年活过的世界。";
  fitCanvasText(ctx, titleText, 740, "900", 112, 56);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(titleText, M, 300);
  fitCanvasText(ctx, subText, 920, "400", 40, 26);
  ctx.fillStyle = "#ffd9a3";
  ctx.fillText(subText, M, 380);
  const authorName = String(state.authorName || "").trim();
  if (state.author && authorName) {
    const authorLine = "—— " + authorName;
    fitCanvasText(ctx, authorLine, 740, "500", 32, 20);
    ctx.fillStyle = "#f0c98a";
    ctx.fillText(authorLine, M, 444);
  }

  // 年度数据
  if (statList.length) {
    for (let i = 0; i < statList.length; i++) {
      const s = statList[i];
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = M + col * 500;
      const baseY = statBase + row * 250 + 96;
      const val = s.value(r);
      fitCanvasText(ctx, val, 440, "900", 96, 44);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(val, x, baseY);
      ctx.fillStyle = "#f0c98a";
      ctx.font = "36px " + SHARE_FONT;
      ctx.fillText(s.label, x, baseY + 56);
    }
  }
  if (showTopWorld) {
    drawShareInfo(ctx, M, worldTop, CW, "最活跃角色卡", hero.name + " · " + fmtInt(hero.messages) + " 条消息");
  }
  if (showTopModel) {
    drawShareInfo(ctx, M, modelTop, CW, "最常用的模型", topModel.name + " · " + fmtInt(topModel.messages) + " 次");
  }
  if (showKeywords) {
    ctx.fillStyle = "#f0c98a";
    ctx.font = "30px " + SHARE_FONT;
    ctx.fillText("年度关键词", M, kwTop + 34);
    let chipTop = kwTop + 56;
    for (const rowItems of kwRows) {
      let x = M;
      for (const it of rowItems) {
        roundRectPath(ctx, x, chipTop, it.w, 64, 32);
        ctx.fillStyle = "rgba(255,255,255,0.075)";
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.10)";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.font = "700 38px " + SHARE_FONT;
        ctx.fillStyle = "#ffe3b8";
        ctx.fillText(it.word, x + 22, chipTop + 45);
        ctx.font = "500 28px " + SHARE_FONT;
        ctx.fillStyle = "#f0c98a";
        ctx.fillText(it.countText, x + 22 + it.wordW + 10, chipTop + 45);
        x += it.w + 14;
      }
      chipTop += 64 + 14;
    }
  }
  if (showAchievements) {
    ctx.fillStyle = "#f0c98a";
    ctx.font = "30px " + SHARE_FONT;
    ctx.fillText("年度成就", M, achTop + 34);
    let chipTop = achTop + 56;
    for (const rowItems of achRows) {
      let x = M;
      for (const it of rowItems) {
        roundRectPath(ctx, x, chipTop, it.w, 62, 31);
        ctx.fillStyle = "rgba(255,196,92,0.10)";
        ctx.fill();
        ctx.strokeStyle = "rgba(255,196,92,0.34)";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.font = "600 30px " + SHARE_FONT;
        ctx.fillStyle = "#ffe3b8";
        ctx.fillText(it.label, x + 20, chipTop + 41);
        x += it.w + 12;
      }
      chipTop += 62 + 12;
    }
  }
  if (state.closing) {
    const l1 = "这一年，你在 " + fmtInt(t.characters) + " 个世界里活过。";
    fitCanvasText(ctx, l1, CW, "400", 44, 28);
    ctx.fillStyle = "#f3ead9";
    ctx.fillText(l1, M, closingTop + 100);
    const l2 = String(state.closingText || "").trim() || "2027，世界线继续。";
    fitCanvasText(ctx, l2, CW, "400", 34, 20);
    ctx.fillStyle = "#34d399";
    ctx.fillText(l2, M, closingTop + 170);
  }
  const footText = r.year + " · SillyTavern/TauriTavern · 年度报告 · tavern-annual-report";
  const ghSize = 30;
  const ghGap = 10;
  let footSize = 24;
  ctx.font = footSize + "px " + SHARE_FONT;
  while (footSize > 16 && ctx.measureText(footText).width + ghGap + ghSize > CW) {
    footSize -= 1;
    ctx.font = footSize + "px " + SHARE_FONT;
  }
  const footW = ctx.measureText(footText).width;
  const footX = W - M - (footW + ghGap + ghSize);
  ctx.fillStyle = "#8a8478";
  ctx.fillText(footText, footX, H - 40);
  ctx.save();
  ctx.translate(footX + footW + ghGap, H - 40 - 23);
  ctx.scale(ghSize / 16, ghSize / 16);
  ctx.fillStyle = "#8a8478";
  ctx.fill(new Path2D(GITHUB_MARK));
  ctx.restore();
}

function exportShareCard(r, state) {
  const canvas = document.createElement("canvas");
  drawShareCard(canvas, r, state);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = r.year + "-年度报告-分享卡.png";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }, "image/png");
}

function shareEditorHtml(r) {
  const hasKeywords = !!(r.words && r.words.length);
  const hasWorld = !!(r.characters && r.characters[0]);
  const hasModel = !!(r.models && r.models[0]);
  const hasBadges = !!(r.badges && r.badges.length);
  const earnedIdentities = (r.identityCatalog || []).filter((x) => x && x.got);
  const hasIdentityChoices = earnedIdentities.length > 1;
  const row = (key, title, sub) => `
    <label class="ar-switch">
      <input type="checkbox" data-block="${key}">
      <span class="ar-switch-ui" aria-hidden="true"></span>
      <span class="ar-switch-text"><b>${title}</b><small>${sub}</small></span>
    </label>`;
  return `
    <div class="ar-sh-head">
      <button type="button" class="ar-sh-back" id="ar-share-back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5L8 12l6.5 6.5"></path></svg><span>返回报告</span></button>
      <div class="ar-sh-title">自定义分享卡</div>
      <button type="button" class="ar-chip ar-chip-strong ar-sh-save" id="ar-save-share">保存长图</button>
    </div>
    <div class="ar-sh-scroll">
      <div class="ar-sh-cols">
        <div class="ar-sh-preview">
          <canvas id="ar-share-preview" class="ar-share-canvas" aria-label="分享卡预览"></canvas>
          <div class="ar-sh-hint">实时预览 · 导出为 1080px 宽 PNG</div>
        </div>
        <div class="ar-sh-panel">
          <div class="ar-sh-group">
            <div class="ar-sh-label">展示哪些内容</div>
            ${row("identity", "年度称号", hasIdentityChoices ? "选择已获得的称号与上榜理由" : "称号与上榜理由")}
            ${hasIdentityChoices ? `<div class="ar-sh-field" data-field="identity" hidden>
              <div class="ar-stat-chips">
                ${earnedIdentities.map((x) => `<label class="ar-tagcheck"><input type="radio" name="ar-identity-pick" data-identity="${esc(x.id)}"${x.current ? " data-current" : ""}><span>${esc(x.title)}</span></label>`).join("")}
              </div>
            </div>` : ""}
            ${row("author", "自定义用户名", "印在卡片上的署名")}
            <div class="ar-sh-field" data-field="author" hidden>
              <input type="text" class="ar-sh-input" data-text="authorName" maxlength="20" placeholder="输入想展示的名字，例如：旅人" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="自定义用户名">
            </div>
            ${hasKeywords ? row("keywords", "年度关键词", "你最高频的 6 个词与次数") : ""}
            <div class="ar-sh-field" data-field="keywords" hidden>
              <div class="ar-stat-chips">
                ${r.words.slice(0, 6).map((w) => `<label class="ar-tagcheck"><input type="checkbox" data-word="${esc(w.word)}"><span>${esc(w.word)}</span></label>`).join("")}
              </div>
            </div>
            ${hasWorld ? row("topWorld", "最活跃角色卡", "今年消息最多的角色卡") : ""}
            ${hasModel ? row("topModel", "最常用的模型", "今年调用最多的模型") : ""}
            ${hasBadges ? row("achievements", "年度成就", "选择要展示的成就") : ""}
            <div class="ar-sh-field" data-field="achievements" hidden>
              <div class="ar-stat-chips">
                ${r.badges.map((b) => `<label class="ar-tagcheck"><input type="checkbox" data-badge="${b.id}"><span>${BADGE_EMOJI[b.id] || "🏅"} ${b.name}</span></label>`).join("")}
              </div>
            </div>
            ${row("closing", "结尾寄语", "卡片底部的收尾句")}
            <div class="ar-sh-field" data-field="closing">
              <input type="text" class="ar-sh-input" data-text="closingText" maxlength="32" placeholder="2027，世界线继续。" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="结尾寄语">
            </div>
          </div>
          <div class="ar-sh-group">
            <div class="ar-sh-label">年度数据 <span>勾选要上的数字</span></div>
            <div class="ar-stat-chips">
              ${SHARE_STATS.map((s) => `<label class="ar-tagcheck"><input type="checkbox" data-stat="${s.key}"><span>${s.chip}</span></label>`).join("")}
            </div>
          </div>
          <div class="ar-sh-foot">
            <button type="button" class="ar-chip" id="ar-reset-share">恢复默认</button>
            <span class="ar-sh-note">仅在本机生成，不会上传</span>
          </div>
        </div>
      </div>
    </div>`;
}

function openShareEditor(overlay, r) {
  if (activeShareEditor) return;
  const state = defaultShareState();
  const el = document.createElement("div");
  el.className = "ar-share-editor";
  el.id = "ar-share-editor";
  el.innerHTML = shareEditorHtml(r);
  overlay.appendChild(el);
  const redraw = () => {
    const cv = el.querySelector("#ar-share-preview");
    if (cv) drawShareCard(cv, r, state);
  };
  const syncFields = () => {
    const authorField = el.querySelector('.ar-sh-field[data-field="author"]');
    if (authorField) authorField.hidden = !state.author;
    const closingField = el.querySelector('.ar-sh-field[data-field="closing"]');
    if (closingField) closingField.hidden = !state.closing;
    const achField = el.querySelector('.ar-sh-field[data-field="achievements"]');
    if (achField) achField.hidden = !state.achievements;
    const kwField = el.querySelector('.ar-sh-field[data-field="keywords"]');
    if (kwField) kwField.hidden = !state.keywords;
    const idField = el.querySelector('.ar-sh-field[data-field="identity"]');
    if (idField) idField.hidden = !state.identity;
  };
  const syncKeywords = () => {
    el.querySelectorAll("input[data-word]").forEach((cb) => { cb.checked = Array.isArray(state.keywordWords) && state.keywordWords.includes(cb.dataset.word); });
  };
  const syncBadges = () => {
    el.querySelectorAll("input[data-badge]").forEach((cb) => { cb.checked = Array.isArray(state.badgeIds) && state.badgeIds.includes(cb.dataset.badge); });
  };
  const syncIdentity = () => {
    el.querySelectorAll("input[data-identity]").forEach((rb) => { rb.checked = rb.dataset.identity === state.identityId; });
  };
  const pickDefaultIdentity = () => {
    const cur = el.querySelector("input[data-identity][data-current]") || el.querySelector("input[data-identity]");
    return cur ? cur.dataset.identity : "";
  };
  if (!state.identityId) state.identityId = pickDefaultIdentity();
  el.querySelectorAll("input[data-block]").forEach((cb) => { cb.checked = !!state[cb.dataset.block]; });
  el.querySelectorAll("input[data-stat]").forEach((cb) => { cb.checked = !!(state.stats && state.stats[cb.dataset.stat]); });
  el.querySelectorAll("input[data-text]").forEach((inp) => { inp.value = state[inp.dataset.text] || ""; });
  syncKeywords();
  syncBadges();
  syncIdentity();
  syncFields();
  el.addEventListener("change", (ev) => {
    const inp = ev.target;
    if (!inp || inp.tagName !== "INPUT") return;
    if (inp.dataset.block) {
      state[inp.dataset.block] = inp.checked;
      if (inp.dataset.block === "achievements" && inp.checked && (!state.badgeIds || !state.badgeIds.length) && r.badges && r.badges.length) {
        state.badgeIds = r.badges.map((b) => b.id);
        syncBadges();
      }
      if (inp.dataset.block === "keywords" && inp.checked && (!state.keywordWords || !state.keywordWords.length) && r.words && r.words.length) {
        state.keywordWords = r.words.slice(0, 6).map((w) => w.word);
        syncKeywords();
      }
      if (inp.dataset.block === "identity" && inp.checked && !state.identityId) {
        state.identityId = pickDefaultIdentity();
        syncIdentity();
      }
      syncFields();
    }
    else if (inp.dataset.identity) {
      if (inp.checked) state.identityId = inp.dataset.identity;
    }
    else if (inp.dataset.word) {
      if (!Array.isArray(state.keywordWords)) state.keywordWords = [];
      const w = inp.dataset.word;
      if (inp.checked) { if (!state.keywordWords.includes(w)) state.keywordWords.push(w); }
      else state.keywordWords = state.keywordWords.filter((x) => x !== w);
    }
    else if (inp.dataset.badge) {
      if (!Array.isArray(state.badgeIds)) state.badgeIds = [];
      const id = inp.dataset.badge;
      if (inp.checked) { if (!state.badgeIds.includes(id)) state.badgeIds.push(id); }
      else state.badgeIds = state.badgeIds.filter((x) => x !== id);
    }
    else if (inp.dataset.stat) state.stats[inp.dataset.stat] = inp.checked;
    else if (inp.dataset.text) state[inp.dataset.text] = inp.value;
    redraw();
  });
  el.addEventListener("input", (ev) => {
    const inp = ev.target;
    if (!inp || inp.tagName !== "INPUT" || !inp.dataset.text) return;
    const key = inp.dataset.text;
    state[key] = inp.value;
    if (key === "authorName" && inp.value.trim() && !state.author) {
      state.author = true;
      const cb = el.querySelector('input[data-block="author"]');
      if (cb) cb.checked = true;
    }
    redraw();
  });
  activeShareEditor = { el, state, redraw, syncFields, syncIdentity, pickDefaultIdentity };
  redraw();
}

function closeShareEditor() {
  if (!activeShareEditor) return;
  activeShareEditor.el.remove();
  activeShareEditor = null;
}

function resetShareEditor() {
  if (!activeShareEditor) return;
  const { el, state, redraw, syncFields, syncIdentity, pickDefaultIdentity } = activeShareEditor;
  const def = defaultShareState();
  for (const k of ["identity", "identityId", "author", "authorName", "keywords", "topWorld", "topModel", "achievements", "closing", "closingText"]) state[k] = def[k];
  state.badgeIds = [...def.badgeIds];
  state.keywordWords = [...def.keywordWords];
  state.stats = { ...def.stats };
  state.identityId = pickDefaultIdentity();
  el.querySelectorAll("input[data-block]").forEach((cb) => { cb.checked = !!state[cb.dataset.block]; });
  el.querySelectorAll("input[data-stat]").forEach((cb) => { cb.checked = !!(state.stats && state.stats[cb.dataset.stat]); });
  el.querySelectorAll("input[data-text]").forEach((inp) => { inp.value = state[inp.dataset.text] || ""; });
  el.querySelectorAll("input[data-badge]").forEach((cb) => { cb.checked = false; });
  el.querySelectorAll("input[data-word]").forEach((cb) => { cb.checked = false; });
  syncIdentity();
  syncFields();
  redraw();
}

export function openReportWithData(report) {
  if (document.getElementById("ar2026-overlay")) return;
  const overlay = document.createElement("div");
  overlay.id = "ar2026-overlay";
  overlay.className = "ar-overlay";
  overlay.innerHTML = loadingHtml();
  document.body.appendChild(overlay);
  document.body.classList.add("ar2026-lock");
  activeOverlay = overlay;
  bindGlobalKeys(overlay);
  render(overlay, report);
}
