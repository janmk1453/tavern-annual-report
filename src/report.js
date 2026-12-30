// 2026 年度报告 - 报告界面（13 页）

import { esc, fmtInt, fmtCompact, fmtDuration, fmtHours, dateLabel, clockLabel, pctText, percent, WEEKDAYS, snippet, num } from "./util.js";
import { heatmapHtml, galaxySvg, wordCloudHtml, ringHtml, colorFor, branchSvg, coverPlanetSvg, clockSvg, donutSvg, gaugeSvg, stackSvg, clusterSvg } from "./charts.js";
import { buildReport } from "./aggregate.js";

const YEAR = Number(globalThis.__AR2026_YEAR__) || 2026;
const CACHE_KEY = "ar2026:report:" + YEAR;
const CACHE_TTL = 1000 * 60 * 60 * 12;
const CACHE_VERSION = 3;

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
    if (ev.key === "Escape") { closeReport(); return; }
    if (!activePager) return;
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown" || ev.key === "PageDown") { ev.preventDefault(); activePager.next(); }
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp" || ev.key === "PageUp") { ev.preventDefault(); activePager.prev(); }
  };
  document.addEventListener("keydown", activeKeyHandler);
}

let activePager = null;

function closeReport() {
  const overlay = document.getElementById("ar2026-overlay");
  if (overlay) overlay.remove();
  document.body.classList.remove("ar2026-lock");
  if (activeKeyHandler) { document.removeEventListener("keydown", activeKeyHandler); activeKeyHandler = null; }
  activeOverlay = null;
  activePager = null;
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
        <div class="ar-brand"><span class="ar-brand-dot"></span><span>2026 · 年度报告</span></div>
        <div class="ar-dots" id="ar-dots"></div>
        <div class="ar-top-actions">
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
    const wordBtn = t.closest(".ar-word");
    if (wordBtn) { pickWord(overlay, wordBtn); return; }
    if (t.closest("#ar-share")) { shareCard(report); return; }
    if (t.closest("#ar-finish")) { closeReport(); return; }
  };

  goTo(0);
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
  overlay.querySelectorAll(".ar-planet").forEach((p) => p.classList.remove("is-on"));
  overlay.querySelectorAll(".ar-planet").forEach((p) => { if (Number(p.dataset.idx) === idx) p.classList.add("is-on"); });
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

const BADGE_EMOJI = { first: "🐣", night: "🌙", swiper: "🧵", swiper2: "🎰", models: "🔮", words: "📜", group: "🎭", streak: "🗓️", days: "🏠", loyal: "💞", collector: "🌌", cache: "♻️", slow: "🐢", thinker: "💭", sessions: "📚" };

function pCover(r) {
  const t = r.totals;
  return pageShell("cover", `
    <div class="ar-cover">
      <div class="ar-cover-art" aria-hidden="true">${coverPlanetSvg()}</div>
      <div class="ar-eyebrow">2026 · 平行世界通行报告</div>
      <h1 class="ar-h1">你在 <em>${fmtInt(t.characters)}</em> 个世界里<br>活过这一年</h1>
      <p class="ar-cover-sub">${r.firstTs < Infinity ? dateLabel(r.firstTs) + " — " + dateLabel(r.lastTs) : ""}</p>
      ${pills([fmtCompact(t.messages) + " 条消息", fmtInt(t.sessions) + " 条世界线", fmtHours(t.durationMs)])}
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
    <h2 class="ar-h2">${hero ? esc(hero.name) : ""}<small>这一年最亮的一颗星球</small></h2>
    ${hero ? pills([fmtInt(hero.messages) + " 条消息", pctText(percent(hero.messages, total)) + " 占比", hero.days + " 天活跃"]) : ""}
    ${rows.length ? rankRows(rows) : ""}
    ${tags ? `<div class="ar-tagcloud">${tags}</div>` : ""}
    ${newWorlds ? `<div class="ar-note">今年新诞生的世界 ${newWorlds} 个</div>` : ""}`);
}

function pSwipe(r) {
  const t = r.totals;
  const bySwipes = r.characters.slice().sort((a, b) => b.swipes - a.swipes).slice(0, 4).filter((c) => c.swipes > 0);
  const rows = bySwipes.slice(0, 3).map((c) => ({ label: c.name, value: c.swipes, display: fmtInt(c.swipes) + " 次", sub: esc("重选率 " + pctText(percent(c.swipes, c.messages))) }));
  const branches = branchSvg(Math.max(8, Math.min(24, Math.round(Math.log10(Math.max(10, t.swipes)) * 9))));
  return pageShell("swipe", `
    <h2 class="ar-h2">你重选了 <em>${fmtInt(t.swipes)}</em> 次世界线</h2>
    <div class="ar-visual ar-visual-branches">${branches}</div>
    ${pills([pctText(percent(t.swipeMessages, t.charMessages)) + " 的回复被重选过", bySwipes[0] ? esc(bySwipes[0].name) + " 被重选最多" : ""])}
    ${rows.length ? rankRows(rows) : emptyCard("这一年你一次都没有重选过世界线，真是从一而终。")}
    ${r.topSwipe ? `<blockquote class="ar-quote">同一条回复被你重选了 ${r.topSwipe.swipes} 遍：「${esc(r.topSwipe.text)}」</blockquote>` : ""}`);
}

function pTime(r) {
  return pageShell("time", `
    <h2 class="ar-h2">你活跃了 <em>${fmtInt(r.activeDays)}</em> 天</h2>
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
  const list = r.models.slice(0, 5);
  const total = r.models.reduce((s, m) => s + m.messages, 0) || 1;
  const items = list.map((m, i) => ({ label: m.name, value: m.messages, color: colorFor(i) }));
  const rows = list.slice(0, 3).map((m) => ({ label: m.name, value: m.messages, display: pctText(percent(m.messages, total)), sub: esc(fmtInt(m.messages) + " 条") }));
  const apiPills = r.apis.slice(0, 4).map((a) => `<span class="ar-pill">${esc(a.name)}</span>`).join("");
  return pageShell("models", `
    <h2 class="ar-h2">你召唤过 <em>${fmtInt(r.models.length)}</em> 位造物主引擎</h2>
    ${list.length ? `<div class="ar-visual ar-visual-donut">${donutSvg(items, fmtInt(r.models.length), "种模型")}</div>` : ""}
    ${pills(["模型信息覆盖 " + pctText(r.coverage.model * 100), r.apis.length ? "接入来源 " + r.apis.length + " 个" : ""])}
    ${rows.length ? rankRows(rows) : emptyCard("这些聊天记录里没有留下模型信息。开启酒馆的「保存模型信息」后，下一次报告会更完整。")}
    ${apiPills ? `<div class="ar-pills">${apiPills}</div>` : ""}`);
}

function pTokens(r) {
  const t = r.totals;
  const avg = t.tokenMessages ? Math.round(t.tokens / t.tokenMessages) : 0;
  const cacheOk = t.promptTokens > 0;
  return pageShell("tokens", `
    <h2 class="ar-h2">你消耗了 <em>${fmtCompact(t.tokens)}</em> 点世界能量</h2>
    <div class="ar-visual ar-visual-ring">${cacheOk ? ringHtml(r.cacheRate) : `<div class="ar-ring ar-ring-empty">—</div>`}</div>
    ${pills(["平均 " + fmtInt(avg) + " / 条回复", "token 覆盖 " + pctText(percent(t.tokenMessages, t.messages)), cacheOk ? "缓存命中 " + pctText(r.cacheRate * 100) : ""])}
    <p class="ar-lead">世界能量就是 token：酒馆替你记下的上下文读写量估算（每条回复的 extra.token_count），不是电费，也不是真实账单。${cacheOk ? fmtCompact(t.cachedTokens) + " / " + fmtCompact(t.promptTokens) + " 输入 tokens 走的是缓存——同样的上下文，第二次读几乎是免费的。" : "没有 prompt_cache 数据（仅 TauriTavern 会写入），所以能量回收率无从计算。"}</p>`);
}

function pSpeed(r) {
  const t = r.totals;
  const avg = t.durationCount ? t.durationMs / t.durationCount : 0;
  const ttft = t.ttftCount ? t.ttftMs / t.ttftCount : 0;
  const outPerSec = t.durationMs > 0 ? ((t.durationChars || t.charChars) / (t.durationMs / 1000)) : 0;
  return pageShell("speed", `
    <h2 class="ar-h2">尘世闲游，共用了 <em>${fmtHours(t.durationMs)}</em></h2>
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
    <p class="ar-lead">每一条世界线就是一个聊天会话：你和角色一层楼一层楼聊出来的记忆，都被酒馆存成了聊天记录。</p>
    <div class="ar-visual ar-visual-stack">${stackSvg(top)}</div>
    ${pills(["平均每条 " + fmtInt(avgFloor) + " 条消息", longest ? "最长 " + esc(longest.charName) + " " + fmtInt(longest.messages) + " 条" : "", fmtInt(t.characters) + " 个世界"])}
    ${rows.length ? rankRows(rows) : `<div class="ar-note">还没有可用的会话。</div>`}`);
}

function pUser(r) {
  const t = r.totals;
  const emojis = r.emojis.slice(0, 12).map((e) => `<span class="ar-emoji">${esc(e.emoji)}<i>${e.count}</i></span>`).join("");
  return pageShell("user", `
    <h2 class="ar-h2">你说了 <em>${fmtCompact(t.userChars)}</em> 个字</h2>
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
  return pageShell("char", `
    <h2 class="ar-h2">角色们说了 <em>${fmtCompact(t.charChars)}</em> 个字</h2>
    ${pills([fmtInt(t.charMessages) + " 条回复", "平均 " + Math.round(r.avgCharChars) + " 字", hasReasoning ? "内心戏 " + fmtCompact(t.reasoningChars) + " 字" : "无内心戏数据"])}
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
  const badges = r.badges.map((b, i) => `<div class="ar-medal" style="--mc:${colorFor(i)}"><i>${BADGE_EMOJI[b.id] || "🏅"}</i><b>${esc(b.name)}</b><span>${esc(b.desc)}</span></div>`).join("");
  const milestones = r.milestones.map((m) => `<li><span>第 ${fmtInt(m.count)} 条</span><b>${esc(m.name || "你")}：${esc(m.text)}</b></li>`).join("");
  return pageShell("badges", `
    <h2 class="ar-h2">你的年度珍宝柜</h2>
    ${badges ? `<div class="ar-medal-grid">${badges}</div>` : emptyCard("今年的数据还不足以解锁徽章。")}
    ${milestones ? `<ul class="ar-timeline">${milestones}</ul>` : ""}`);
}

function pFinal(r) {
  const t = r.totals;
  const keywords = r.words.slice(0, 6).map((w) => esc(w.word));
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
      <button class="ar-chip ar-chip-strong" id="ar-share">保存分享卡</button>
      <button class="ar-chip" id="ar-finish">回到酒馆</button>
    </div>
    <ul class="ar-notes">
      <li>模型覆盖 ${pctText(r.coverage.model * 100)} · token 覆盖 ${pctText(r.coverage.token * 100)} · 耗时覆盖 ${pctText(r.coverage.duration * 100)}</li>
      <li>token 为酒馆记录的估算值，不代表真实账单。</li>
      <li>全部在本地生成，不联网、不上传。</li>
    </ul>`);
}

function buildPages(r) {
  const pages = [pCover(r), pUniverse(r), pSwipe(r), pTime(r), pModels(r), pTokens(r), pSpeed(r), pMemory(r), pUser(r), pChar(r), pGroup(r), pBadges(r), pFinal(r)];
  return { pages };
}

function shareCard(r) {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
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
    const y = rnd() * H;
    const s = rnd() * 2.4 + 0.6;
    ctx.beginPath();
    ctx.arc(x, y, s, 0, Math.PI * 2);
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
  ctx.fillStyle = "#ffb347";
  ctx.font = "bold 36px system-ui, -apple-system, sans-serif";
  ctx.fillText("2026 · 平行世界通行报告", 80, 130);
  let titleSize = 112;
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 ${titleSize}px system-ui, -apple-system, sans-serif`;
  while (titleSize > 56 && ctx.measureText(r.identity.title).width > 740) {
    titleSize -= 6;
    ctx.font = `900 ${titleSize}px system-ui, -apple-system, sans-serif`;
  }
  ctx.fillText(r.identity.title, 80, 300);
  ctx.fillStyle = "#ffd9a3";
  ctx.font = "40px system-ui, -apple-system, sans-serif";
  ctx.fillText(r.identity.why, 80, 380);
  const t = r.totals;
  const stats = [
    [fmtInt(t.characters), "个世界"],
    [fmtInt(t.messages), "条消息"],
    [fmtInt(t.swipes), "次重选世界线"],
    [fmtInt(t.sessions), "条世界线"]
  ];
  const baseY = 620;
  for (let i = 0; i < stats.length; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 80 + col * 500;
    const y = baseY + row * 250;
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 96px system-ui, -apple-system, sans-serif";
    ctx.fillText(stats[i][0], x, y);
    ctx.fillStyle = "#f0c98a";
    ctx.font = "36px system-ui, -apple-system, sans-serif";
    ctx.fillText(stats[i][1], x, y + 56);
  }
  ctx.fillStyle = "#f3ead9";
  ctx.font = "44px system-ui, -apple-system, sans-serif";
  ctx.fillText(`这一年，你在 ${fmtInt(t.characters)} 个世界里活过。`, 80, 1180);
  ctx.fillStyle = "#34d399";
  ctx.font = "34px system-ui, -apple-system, sans-serif";
  ctx.fillText("2027，世界线继续。", 80, 1250);
  ctx.fillStyle = "#8a8478";
  ctx.font = "24px system-ui, -apple-system, sans-serif";
  ctx.fillText("SillyTavern / TauriTavern · 年度报告 · 本地生成", 80, 1310);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "2026-年度报告-分享卡.png";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }, "image/png");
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
